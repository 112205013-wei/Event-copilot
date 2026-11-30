// src/components/PublicEventPage.jsx
import { useState, useEffect } from "react";
import { doc, getDoc, collection, addDoc, serverTimestamp } from "firebase/firestore";
import emailjs from "@emailjs/browser";
import { db } from "../firebase";
import { hashSecurityCredential } from "../utils/securityService";
import {
  Calendar, MapPin, Users, Sparkles, CheckCircle2,
  HelpCircle, Clock, ArrowLeft, Mail, CalendarPlus, Lock
} from "lucide-react";

export function formatEventTimeRange(formData) {
  if (!formData) return "";
  const { startDateTime, endDateTime, date } = formData;
  if (!startDateTime) return date || "";

  const [startDate, startTime = ""] = startDateTime.split("T");
  const [endDate, endTime = ""] = (endDateTime || "").split("T");

  const sDateFmt = startDate.replace(/-/g, "/");
  const eDateFmt = endDate ? endDate.replace(/-/g, "/") : "";

  if (!endDate || startDate === endDate) {
    return endTime ? `${sDateFmt} ${startTime} - ${endTime}` : `${sDateFmt} ${startTime}`;
  }
  return `${sDateFmt} ${startTime} 至 ${eDateFmt} ${endTime}`;
}

function buildGoogleCalendarUrl(formData, description) {
  const formatCalDate = (dtStr) => {
    if (!dtStr) return "";
    return dtStr.replace(/[-:]/g, "") + "00";
  };
  const start = formatCalDate(formData.startDateTime);
  const end = formatCalDate(formData.endDateTime || formData.startDateTime);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: formData.title || "活動通知",
    location: formData.location || "",
    details: description || ""
  });
  if (start && end) {
    params.set("dates", `${start}/${end}`);
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export default function PublicEventPage({ eventId, demoData }) {
  const [eventData, setEventData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [ticketInfo, setTicketInfo] = useState(null);

  // 未公開活動加密解鎖狀態
  const [privateUnlocked, setPrivateUnlocked] = useState(false);
  const [unlockAcc, setUnlockAcc] = useState("");
  const [unlockPwd, setUnlockPwd] = useState("");
  const [unlockErr, setUnlockErr] = useState("");

  const [basicForm, setBasicForm] = useState({ name: "", email: "", phone: "" });
  const [customAnswers, setCustomAnswers] = useState({});

  useEffect(() => {
    // 示範專案模式：直接載入本機示範資料，不查詢 Firestore
    if (demoData) {
      setEventData({
        id: eventId,
        formData: demoData.formData,
        posterBase64: demoData.posterBase64,
        aiResult: demoData.aiResult,
        isPrivate: false,
        emailjsConfig: {}
      });
      setLoading(false);
      return;
    }

    const fetchEvent = async () => {
      try {
        const snap = await getDoc(doc(db, "events", eventId));
        if (snap.exists()) {
          setEventData({ id: snap.id, ...snap.data() });
        }
      } catch (err) {
        console.error("讀取活動失敗:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchEvent();
  }, [eventId, demoData]);

  const handleUnlockPrivateEvent = async (e) => {
    e.preventDefault();
    setUnlockErr("");
    try {
      if (!eventData?.uid || eventData.uid === "guest") {
        setUnlockErr("此活動未綁定安全金庫帳號，請主辦方於後台切換為「公開發布」。");
        return;
      }
      const secSnap = await getDoc(doc(db, "security_profiles", eventData.uid));
      if (!secSnap.exists()) {
        setUnlockErr("主辦方尚未設定安全帳號密碼。");
        return;
      }
      const inputHash = await hashSecurityCredential(unlockAcc, unlockPwd);
      if (inputHash === secSnap.data().credentialHash) {
        setPrivateUnlocked(true);
      } else {
        setUnlockErr("安全帳號或密碼錯誤，無法預覽未公開活動。");
      }
    } catch (err) {
      setUnlockErr("驗證發生錯誤：" + err.message);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!basicForm.name.trim() || !basicForm.email.trim()) return;
    setSubmitting(true);

    // 示範專案模式：直接模擬產生電子票券 QR Code，不寫入資料庫
    if (demoData) {
      const mockTicketId = `DEMO-${Date.now().toString().slice(-5)}`;
      const ticketPayload = `${eventId}_${mockTicketId}`;
      const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(ticketPayload)}`;

      setTicketInfo({
        ticketId: mockTicketId,
        name: basicForm.name.trim(),
        email: basicForm.email.trim(),
        qrCodeUrl,
        emailStatus: "unconfigured"
      });
      setSubmitting(false);
      return;
    }

    try {
      const regDoc = await addDoc(collection(db, "registrations"), {
        eventId,
        name: basicForm.name.trim(),
        email: basicForm.email.trim(),
        phone: basicForm.phone.trim(),
        customAnswers,
        checkedIn: false,
        createdAt: serverTimestamp()
      });

      const ticketPayload = `${eventId}_${regDoc.id}`;
      const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(ticketPayload)}`;

      // 檢查該活動主辦人是否有設定自己的 EmailJS 參數
      const ejs = eventData.emailjsConfig || {};
      const serviceId = (ejs.serviceId || "").trim();
      const templateId = (ejs.templateId || "").trim();
      const publicKey = (ejs.publicKey || "").trim();
      const hasEmailConfig = Boolean(serviceId && templateId && publicKey);

      let emailStatus = "unconfigured"; // "sent" | "unconfigured" | "failed"

      if (hasEmailConfig) {
        try {
          await emailjs.send(
            serviceId,
            templateId,
            {
              to_name: basicForm.name.trim(),
              to_email: basicForm.email.trim(),
              event_title: eventData.formData.title,
              event_time: formatEventTimeRange(eventData.formData),
              event_location: eventData.formData.location,
              organizer: eventData.formData.organizer,
              ticket_id: regDoc.id,
              qr_code_url: qrCodeUrl,
              custom_note: eventData.aiResult?.customEmailNote || "活動當天請出示此 QR Code 供工作人員掃描報到。"
            },
            publicKey
          );
          emailStatus = "sent";
        } catch (mailErr) {
          console.warn("EmailJS 寄信失敗（報名資料已成功寫入）:", mailErr);
          emailStatus = "failed";
        }
      }

      setTicketInfo({
        ticketId: regDoc.id,
        name: basicForm.name.trim(),
        email: basicForm.email.trim(),
        qrCodeUrl,
        emailStatus
      });
    } catch (err) {
      alert("報名送出失敗，請稍後再試：" + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 text-stone-500 text-sm">
        正在載入活動專屬頁面...
      </div>
    );
  }

  if (!eventData) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-stone-50 text-stone-600 p-6 text-center">
        <p className="text-lg font-bold mb-2">找不到此活動頁面</p>
        <p className="text-sm text-stone-400 mb-6">連結可能已失效，或活動尚未建立完成。</p>
        <a href="/" className="px-4 py-2 bg-stone-900 text-white rounded-lg text-sm">返回工作台</a>
      </div>
    );
  }

  if (eventData.isPrivate && !privateUnlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-100 p-6 font-sans">
        <div className="bg-white max-w-md w-full rounded-2xl p-8 shadow-sm border border-stone-200 space-y-5 text-center">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-stone-900">此活動尚在籌備規劃中</h1>
            <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">
              主辦單位已啟用「非公開加密保護」，目前暫不對外開放瀏覽與報名。<br />
              若您為籌備團隊成員，請輸入安全帳號與密碼進行內部預覽：
            </p>
          </div>

          {unlockErr && (
            <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs font-medium">
              {unlockErr}
            </div>
          )}

          <form onSubmit={handleUnlockPrivateEvent} className="space-y-3 text-left">
            <input
              type="text"
              required
              value={unlockAcc}
              onChange={(e) => setUnlockAcc(e.target.value)}
              placeholder="輸入安全帳號（英數）"
              className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-xl font-mono"
            />
            <input
              type="password"
              required
              value={unlockPwd}
              onChange={(e) => setUnlockPwd(e.target.value)}
              placeholder="輸入安全密碼（英數＋特殊符號）"
              className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-xl font-mono"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-stone-900 text-white rounded-xl text-sm font-bold hover:bg-stone-800 transition"
            >
              驗證並預覽活動官網
            </button>
          </form>

          <a href="/" className="inline-block text-xs text-stone-400 hover:text-stone-700 underline">
            返回主辦方工作台
          </a>
        </div>
      </div>
    );
  }

  const { formData, posterBase64, aiResult } = eventData;
  const primaryColor = aiResult?.themeColors?.primary || "#1e293b";
  const secondaryColor = aiResult?.themeColors?.secondary || "#d97706";
  const landing = aiResult?.landingPage || {};
  const rundown = aiResult?.proposal?.rundown || [];
  const fields = aiResult?.registrationFields || [];

  const calendarUrl = buildGoogleCalendarUrl(
    formData,
    `主辦單位：${formData.organizer}\n票券編號：${ticketInfo?.ticketId || ""}\n${aiResult?.customEmailNote || ""}`
  );

  return (
    <div className="min-h-screen bg-stone-50 text-stone-800 font-sans">
      {/* 頂部返回工作台提示條 */}
      <div className="bg-stone-900 text-white/80 text-xs py-2 px-4 flex items-center justify-between">
        <span>由 Event Copilot 自動生成之專屬活動頁面</span>
        <a href="/" className="flex items-center gap-1 hover:text-white underline">
          <ArrowLeft className="w-3.5 h-3.5" /> 返回主辦方工作台
        </a>
      </div>

      {/* Hero 主視覺區塊 */}
      <header style={{ backgroundColor: primaryColor }} className="text-white py-14 px-6">
        <div className="max-w-5xl mx-auto grid md:grid-cols-12 gap-8 items-center">
          <div className={posterBase64 ? "md:col-span-7 space-y-4" : "md:col-span-12 space-y-4"}>
            <span
              style={{ backgroundColor: secondaryColor }}
              className="inline-block px-3 py-1 rounded-full text-xs font-bold tracking-wider"
            >
              {formData.organizer} 主辦
            </span>
            <h1 className="text-3xl md:text-5xl font-extrabold leading-tight">
              {landing.heroHeadline || formData.title}
            </h1>
            <p className="text-base md:text-lg text-white/85 leading-relaxed">
              {landing.heroSubtitle || aiResult?.proposal?.highlights}
            </p>
            <div className="flex flex-wrap gap-4 pt-2 text-sm text-white/90">
              <span className="flex items-center gap-1.5 bg-white/10 px-3.5 py-2 rounded-xl">
                <Calendar className="w-4 h-4 text-amber-300" /> {formatEventTimeRange(formData)}
              </span>
              <span className="flex items-center gap-1.5 bg-white/10 px-3.5 py-2 rounded-xl">
                <MapPin className="w-4 h-4 text-amber-300" /> {formData.location}
              </span>
              <span className="flex items-center gap-1.5 bg-white/10 px-3.5 py-2 rounded-xl">
                <Users className="w-4 h-4 text-amber-300" /> 限額 {formData.headcount} 人
              </span>
            </div>
            <div className="pt-3">
              <a
                href="#register-section"
                style={{ backgroundColor: secondaryColor }}
                className="inline-block px-7 py-3.5 rounded-full font-bold text-sm text-white shadow-lg hover:opacity-95 transition"
              >
                立即線上報名卡位
              </a>
            </div>
          </div>

          {posterBase64 && (
            <div className="md:col-span-5 flex justify-center">
              <img
                src={posterBase64}
                alt={formData.title}
                className="max-h-96 w-auto rounded-2xl shadow-2xl border-4 border-white/15 object-contain bg-white/5"
              />
            </div>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-12 space-y-14">
        {/* 活動三大亮點 */}
        {(landing.featureCards || []).length > 0 && (
          <section className="space-y-6">
            <h2 className="text-2xl font-bold flex items-center gap-2" style={{ color: primaryColor }}>
              <Sparkles className="w-6 h-6" style={{ color: secondaryColor }} /> 活動核心亮點
            </h2>
            <div className="grid md:grid-cols-3 gap-5">
              {landing.featureCards.map((card, idx) => (
                <div key={idx} className="bg-white p-6 rounded-2xl border border-stone-200 shadow-2xs space-y-2">
                  <div
                    style={{ backgroundColor: secondaryColor }}
                    className="w-8 h-8 rounded-lg text-white font-bold text-sm flex items-center justify-center"
                  >
                    0{idx + 1}
                  </div>
                  <h3 className="font-bold text-lg text-stone-900">{card.title}</h3>
                  <p className="text-sm text-stone-600 leading-relaxed">{card.desc}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 活動流程表 */}
        {rundown.length > 0 && (
          <section className="space-y-5">
            <h2 className="text-2xl font-bold flex items-center gap-2" style={{ color: primaryColor }}>
              <Clock className="w-6 h-6" style={{ color: secondaryColor }} /> 活動流程安排
            </h2>
            <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
              {rundown.map((row, idx) => (
                <div
                  key={idx}
                  className="p-4 border-b last:border-b-0 border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-stone-100 text-stone-700 w-fit">
                    {row.time}
                  </span>
                  <span className="font-bold text-sm text-stone-900 flex-1 sm:px-4">{row.item}</span>
                  <span className="text-xs text-stone-500">{row.note}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 常見問題 FAQ */}
        {(landing.faqs || []).length > 0 && (
          <section className="space-y-5">
            <h2 className="text-2xl font-bold flex items-center gap-2" style={{ color: primaryColor }}>
              <HelpCircle className="w-6 h-6" style={{ color: secondaryColor }} /> 常見問題 FAQ
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              {landing.faqs.map((faq, idx) => (
                <div key={idx} className="bg-white p-5 rounded-2xl border border-stone-200 space-y-1.5">
                  <h3 className="font-bold text-sm text-stone-900">Q：{faq.q}</h3>
                  <p className="text-xs text-stone-600 leading-relaxed">A：{faq.a}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 線上報名表單與 QR Code 電子入場憑證 */}
        <section id="register-section" className="bg-white rounded-3xl border border-stone-200 p-8 shadow-sm">
          {ticketInfo ? (
            <div className="max-w-md mx-auto text-center space-y-5 py-4">
              <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
              <div>
                <h2 className="text-2xl font-bold text-stone-900">報名成功！期待與你相見</h2>
                <p className="text-sm text-stone-500 mt-1">
                  參加者：<strong>{ticketInfo.name}</strong>
                </p>
              </div>

              {/* 寄信狀態提示 */}
              {ticketInfo.emailStatus === "sent" && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-center gap-1.5">
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>電子入場 QR Code 已同步寄送至 <strong>{ticketInfo.email}</strong></span>
                </div>
              )}
              {ticketInfo.emailStatus === "unconfigured" && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  報名資料已登錄完成！主辦單位尚未開啟 Email 自動寄信功能，請<strong>直接截圖保存下方 QR Code</strong> 作為現場入場憑證。
                </div>
              )}
              {ticketInfo.emailStatus === "failed" && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  報名資料已成功寫入系統（確認信暫時無法寄達），請<strong>直接截圖保存下方 QR Code</strong> 作為入場憑證。
                </div>
              )}

              {/* 專屬入場 QR Code 票卡 */}
              <div className="p-6 rounded-2xl bg-stone-50 border-2 border-dashed border-stone-300 space-y-3">
                <img
                  src={ticketInfo.qrCodeUrl}
                  alt="專屬入場 QR Code"
                  className="w-44 h-44 mx-auto rounded-xl bg-white p-2 border border-stone-200 shadow-2xs"
                />
                <p className="text-xs font-mono text-stone-500">票券編號：{ticketInfo.ticketId}</p>
                <p className="text-xs text-stone-600 leading-relaxed">
                  {aiResult?.customEmailNote || "活動當天報到時，請出示此 QR Code 供工作人員掃描核銷入場。"}
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <a
                  href={calendarUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ backgroundColor: primaryColor }}
                  className="px-5 py-2.5 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 hover:opacity-90"
                >
                  <CalendarPlus className="w-4 h-4" /> 加入 Google 行事曆
                </a>
                <button
                  onClick={() => {
                    setTicketInfo(null);
                    setBasicForm({ name: "", email: "", phone: "" });
                    setCustomAnswers({});
                  }}
                  className="px-5 py-2.5 bg-stone-100 text-stone-700 rounded-xl text-xs font-medium hover:bg-stone-200"
                >
                  為下一位同行者報名
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-xl mx-auto space-y-6">
              <div className="text-center">
                <h2 className="text-2xl font-bold" style={{ color: primaryColor }}>立即線上報名</h2>
                <p className="text-xs text-stone-500 mt-1">填寫完成後將立即產出專屬 QR Code 電子入場憑證</p>
              </div>

              <form onSubmit={handleRegisterSubmit} className="space-y-4 text-sm">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">真實姓名 *</label>
                  <input
                    type="text"
                    required
                    value={basicForm.name}
                    onChange={(e) => setBasicForm({ ...basicForm, name: e.target.value })}
                    placeholder="請輸入您的姓名"
                    className="w-full px-3.5 py-2.5 border border-stone-300 rounded-xl"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">電子信箱 Email *</label>
                    <input
                      type="email"
                      required
                      value={basicForm.email}
                      onChange={(e) => setBasicForm({ ...basicForm, email: e.target.value })}
                      placeholder="name@example.com"
                      className="w-full px-3.5 py-2.5 border border-stone-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">聯絡手機 *</label>
                    <input
                      type="tel"
                      required
                      value={basicForm.phone}
                      onChange={(e) => setBasicForm({ ...basicForm, phone: e.target.value })}
                      placeholder="0912-345-678"
                      className="w-full px-3.5 py-2.5 border border-stone-300 rounded-xl"
                    />
                  </div>
                </div>

                {fields.map((field, idx) => (
                  <div key={field.id || idx}>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      {field.label} {field.required && "*"}
                    </label>
                    {field.type === "select" ? (
                      <select
                        required={field.required}
                        value={customAnswers[field.label] || ""}
                        onChange={(e) => setCustomAnswers({ ...customAnswers, [field.label]: e.target.value })}
                        className="w-full px-3.5 py-2.5 border border-stone-300 rounded-xl bg-white"
                      >
                        <option value="">請選擇...</option>
                        {(field.options || []).map((opt, i) => (
                          <option key={i} value={opt}>{opt}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        required={field.required}
                        value={customAnswers[field.label] || ""}
                        onChange={(e) => setCustomAnswers({ ...customAnswers, [field.label]: e.target.value })}
                        placeholder={field.placeholder || "請輸入回答"}
                        className="w-full px-3.5 py-2.5 border border-stone-300 rounded-xl"
                      />
                    )}
                  </div>
                ))}

                <button
                  type="submit"
                  disabled={submitting}
                  style={{ backgroundColor: secondaryColor }}
                  className="w-full py-3.5 text-white rounded-xl font-bold text-sm shadow-md hover:opacity-90 transition disabled:opacity-50"
                >
                  {submitting ? "正在產生專屬票券..." : "確認送出報名"}
                </button>
              </form>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}