import * as XLSX from "xlsx";
import { collection, query, where, getDocs, doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { formatEventTimeRange } from "../components/PublicEventPage";
import { maskEmail, maskPhone } from "./securityService";

function formatTimestamp(ts) {
  if (!ts) return "-";
  try {
    const dateObj = typeof ts.toDate === "function" ? ts.toDate() : new Date(ts);
    if (Number.isNaN(dateObj.getTime())) return "-";
    return dateObj.toLocaleString("zh-TW", { hour12: false });
  } catch {
    return "-";
  }
}

/**
 * 即時讀取雲端最新報名名單、報到狀態與抽獎紀錄，並匯出獨立 Excel (.xlsx) 檔案
 */
export async function exportAttendanceAndRaffleExcel({
  eventId,
  formData,
  aiResult,
  fallbackRegistrations = [],
  maskSensitive = false
}) {
  let latestRegs = [...fallbackRegistrations];
  let eventDocData = null;

  // 1. 向 Firestore 抓取最新報名與抽獎資料，確保與網頁最新狀態同步
  if (eventId) {
    try {
      const regSnap = await getDocs(
        query(collection(db, "registrations"), where("eventId", "==", eventId))
      );
      latestRegs = regSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      latestRegs.sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
    } catch (err) {
      console.warn("讀取最新報名資料失敗，改用畫面快取資料:", err);
    }

    try {
      const evSnap = await getDoc(doc(db, "events", eventId));
      if (evSnap.exists()) {
        eventDocData = evSnap.data();
      }
    } catch (err) {
      console.warn("讀取活動抽獎紀錄失敗:", err);
    }
  }

  // 2. 彙整抽獎中獎名單（相容活動文件內的 raffleWinners 陣列，以及報名資料上的中獎欄位）
  const winnerMapByRegId = new Map();
  const normalizedWinners = [];

  const docWinners =
    eventDocData?.raffleWinners ||
    eventDocData?.winners ||
    eventDocData?.raffleResults ||
    [];

  if (Array.isArray(docWinners)) {
    docWinners.forEach((w, idx) => {
      const regId = w.regId || w.registrationId || w.ticketId || w.id || "";
      const prizeName = w.prize || w.prizeName || w.award || "現場抽獎獎項";
      if (regId) {
        const prev = winnerMapByRegId.get(regId);
        winnerMapByRegId.set(regId, prev ? `${prev}、${prizeName}` : prizeName);
      }
      normalizedWinners.push({
        order: idx + 1,
        prize: prizeName,
        name: w.name || w.winnerName || "未具名",
        ticketId: regId || "-",
        email: w.email || "-",
        phone: w.phone || "-",
        checkedIn: w.checkedIn
      });
    });
  }

  // 檢查個別報名紀錄上是否也有標記中獎欄位
  latestRegs.forEach((reg) => {
    const regPrize = reg.wonPrize || reg.prizeName || reg.prize || reg.rafflePrize;
    if (regPrize && !winnerMapByRegId.has(reg.id)) {
      winnerMapByRegId.set(reg.id, regPrize);
      normalizedWinners.push({
        order: normalizedWinners.length + 1,
        prize: regPrize,
        name: reg.name || "-",
        ticketId: reg.id,
        email: reg.email || "-",
        phone: reg.phone || "-",
        checkedIn: reg.checkedIn
      });
    }
  });

  // 補齊中獎名單中缺少的聯絡方式與最新報到狀態
  const regLookup = new Map(latestRegs.map((r) => [r.id, r]));
  const enrichedWinners = normalizedWinners.map((w, idx) => {
    const matchedReg = regLookup.get(w.ticketId);
    const rawEmail = matchedReg?.email || w.email || "-";
    const rawPhone = matchedReg?.phone || w.phone || "-";
    const isChecked = matchedReg ? Boolean(matchedReg.checkedIn) : Boolean(w.checkedIn);
    return {
      中獎序號: idx + 1,
      獎項名稱: w.prize,
      中獎人姓名: matchedReg?.name || w.name,
      票券編號: w.ticketId,
      電子信箱: maskSensitive && rawEmail !== "-" ? maskEmail(rawEmail) : rawEmail,
      聯絡手機: maskSensitive && rawPhone !== "-" ? maskPhone(rawPhone) : rawPhone,
      報到狀態: isChecked ? "已報到" : "未報到"
    };
  });

  // 3. 建立工作表 1：報名與抽獎總覽統計
  const totalCount = latestRegs.length;
  const checkedInCount = latestRegs.filter((r) => r.checkedIn).length;
  const uncheckedCount = Math.max(0, totalCount - checkedInCount);
  const targetHeadcount = Number(formData?.headcount) || 0;
  const checkInRate = totalCount > 0 ? `${((checkedInCount / totalCount) * 100).toFixed(1)}%` : "0.0%";
  const regFillRate = targetHeadcount > 0 ? `${((totalCount / targetHeadcount) * 100).toFixed(1)}%` : "-";

  const summaryRows = [
    { 統計項目: "活動名稱", 數值與內容: formData?.title || "未命名活動" },
    { 統計項目: "活動時間", 數值與內容: formatEventTimeRange(formData) },
    { 統計項目: "活動地點", 數值與內容: formData?.location || "-" },
    { 統計項目: "主辦單位", 數值與內容: formData?.organizer || "-" },
    { 統計項目: "名冊匯出時間", 數值與內容: new Date().toLocaleString("zh-TW", { hour12: false }) },
    { 統計項目: "個資保護狀態", 數值與內容: maskSensitive ? "已啟用隱碼遮罩" : "完整聯絡資訊" },
    { 統計項目: "預估目標人數", 數值與內容: targetHeadcount ? `${targetHeadcount} 人` : "-" },
    { 統計項目: "實際線上報名總人數", 數值與內容: `${totalCount} 人` },
    { 統計項目: "報名達成率", 數值與內容: regFillRate },
    { 統計項目: "現場已報到人數", 數值與內容: `${checkedInCount} 人` },
    { 統計項目: "尚未報到人數", 數值與內容: `${uncheckedCount} 人` },
    { 統計項目: "現場報到率", 數值與內容: checkInRate },
    { 統計項目: "抽獎累計中獎人次", 數值與內容: `${enrichedWinners.length} 人次` }
  ];

  // 4. 建立工作表 2：線上報名與報到明細（動態展開客製表單欄位）
  const customFieldLabels = Array.from(
    new Set([
      ...(aiResult?.registrationFields || []).map((f) => f.label).filter(Boolean),
      ...latestRegs.flatMap((r) => Object.keys(r.customAnswers || {}))
    ])
  );

  const detailRows = latestRegs.map((reg, idx) => {
    const baseRow = {
      序號: idx + 1,
      票券編號: reg.id,
      姓名: reg.name || "",
      電子信箱: maskSensitive ? maskEmail(reg.email || "") : (reg.email || ""),
      聯絡手機: maskSensitive ? maskPhone(reg.phone || "") : (reg.phone || ""),
      報名時間: formatTimestamp(reg.createdAt),
      報到狀態: reg.checkedIn ? "已報到" : "未報到",
      報到時間: reg.checkedIn ? formatTimestamp(reg.checkedInAt) : "-",
      抽獎中獎紀錄: winnerMapByRegId.get(reg.id) || "-"
    };

    customFieldLabels.forEach((label) => {
      baseRow[label] = maskSensitive
        ? "🔒 [隱碼保護]"
        : (reg.customAnswers?.[label] ?? "");
    });

    return baseRow;
  });

  // 5. 組裝並下載獨立 Excel (.xlsx) 檔案
  const wb = XLSX.utils.book_new();

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary["!cols"] = [{ wch: 24 }, { wch: 42 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, "報名與抽獎總覽");

  const wsDetails = XLSX.utils.json_to_sheet(
    detailRows.length > 0
      ? detailRows
      : [{ 提示: "目前尚無線上報名紀錄" }]
  );
  wsDetails["!cols"] = [
    { wch: 8 },
    { wch: 22 },
    { wch: 14 },
    { wch: 28 },
    { wch: 16 },
    { wch: 22 },
    { wch: 12 },
    { wch: 22 },
    { wch: 22 },
    ...customFieldLabels.map(() => ({ wch: 20 }))
  ];
  XLSX.utils.book_append_sheet(wb, wsDetails, "線上報名與報到明細");

  const wsWinners = XLSX.utils.json_to_sheet(
    enrichedWinners.length > 0
      ? enrichedWinners
      : [{ 提示: "目前尚無現場抽獎中獎紀錄" }]
  );
  wsWinners["!cols"] = [
    { wch: 10 },
    { wch: 22 },
    { wch: 16 },
    { wch: 22 },
    { wch: 28 },
    { wch: 16 },
    { wch: 12 }
  ];
  XLSX.utils.book_append_sheet(wb, wsWinners, "現場抽獎中獎名單");

  const safeTitle = (formData?.title || "活動名冊").replace(/[\\/:*?"<>|]/g, "_");
  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `【報名與抽獎名冊】${safeTitle}_${dateTag}.xlsx`);
}