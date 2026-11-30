import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { compressImageToBase64 } from "../utils/imageCompressor";
import { formatEventTimeRange } from "./PublicEventPage";
import {
  IdCard, Plus, Trash2, Printer, Save, Check, Users,
  Sparkles, QrCode, Image as ImageIcon, FileSpreadsheet,
  Type, RotateCcw, Move, AlignCenter, Upload, X
} from "lucide-react";

const DEFAULT_STAFF_SAMPLES = [
  { id: "st_1", code: "01", name: "陳冠宇", department: "總召組", role: "活動總召", note: "無線電 CH-1" },
  { id: "st_2", code: "02", name: "林佳穎", department: "活動組", role: "舞台場控", note: "無線電 CH-2" },
  { id: "st_3", code: "03", name: "張哲維", department: "場器組", role: "音響燈光", note: "無線電 CH-3" },
  { id: "st_4", code: "04", name: "黃怡君", department: "接待組", role: "報到核銷", note: "無線電 CH-1" }
];

const FIELD_META = {
  title: { label: "活動標題" },
  department: { label: "組別標籤" },
  name: { label: "工作人員姓名" },
  role: { label: "職稱" },
  note: { label: "頻道 / 備註" }
};

function createDefaultLayouts(primaryColor, secondaryColor) {
  return {
    portrait: {
      title: { x: 38, y: 13.5, fontSize: 13, color: "#ffffff" },
      department: { x: 50, y: 36, fontSize: 12, color: primaryColor },
      name: { x: 50, y: 50, fontSize: 28, color: "#1c1917" },
      role: { x: 50, y: 63, fontSize: 13, color: "#57534e" },
      note: { x: 50, y: 73, fontSize: 11, color: "#57534e" }
    },
    landscape: {
      title: { x: 35, y: 11, fontSize: 13, color: "#ffffff" },
      department: { x: 33, y: 34, fontSize: 11, color: "#ffffff" },
      name: { x: 33, y: 51, fontSize: 24, color: "#1c1917" },
      role: { x: 33, y: 67, fontSize: 12, color: "#57534e" },
      note: { x: 33, y: 77, fontSize: 10, color: "#78716c" }
    }
  };
}

export default function StaffBadgesTab({
  eventId,
  formData,
  posterBase64,
  primaryColor,
  secondaryColor
}) {
  const [staffList, setStaffList] = useState(DEFAULT_STAFF_SAMPLES);
  const [orientation, setOrientation] = useState("portrait"); // "portrait" | "landscape"
  const [layouts, setLayouts] = useState(() => createDefaultLayouts(primaryColor, secondaryColor));
  const [posterMaxHeight, setPosterMaxHeight] = useState(52);
  const [showPoster, setShowPoster] = useState(true);
  const [showQr, setShowQr] = useState(true);
  const [footerNotice, setFooterNotice] = useState("工作人員識別證 • 活動期間請全程配戴");

  // 自訂識別證底圖狀態（選用）
  const [customBgBase64, setCustomBgBase64] = useState("");
  const [useCustomBg, setUseCustomBg] = useState(false);
  const [customBgFit, setCustomBgFit] = useState("cover"); // "cover" | "contain"

  // 直接拖移與縮放狀態
  const [selectedField, setSelectedField] = useState("name");
  const [activeInteraction, setActiveInteraction] = useState(null); // "move" | "resize" | null
  const [snapGuides, setSnapGuides] = useState({ x: false, y: false });
  const dragSessionRef = useRef(null);

  const [showBatchImport, setShowBatchImport] = useState(false);
  const [batchText, setBatchText] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // 載入該活動已儲存的工作人員名單、拖移座標與自訂底圖
  useEffect(() => {
    if (!eventId) return;
    const loadStaff = async () => {
      try {
        const snap = await getDoc(doc(db, "events", eventId));
        if (snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data.staffList) && data.staffList.length > 0) {
            setStaffList(data.staffList);
          } else {
            setStaffList(DEFAULT_STAFF_SAMPLES);
          }
          if (data.badgeLayouts) {
            const base = createDefaultLayouts(primaryColor, secondaryColor);
            setLayouts({
              portrait: { ...base.portrait, ...(data.badgeLayouts.portrait || {}) },
              landscape: { ...base.landscape, ...(data.badgeLayouts.landscape || {}) }
            });
          } else {
            setLayouts(createDefaultLayouts(primaryColor, secondaryColor));
          }
          if (data.badgePosterMaxHeight) {
            setPosterMaxHeight(data.badgePosterMaxHeight);
          }
          if (data.badgeCustomBgBase64) {
            setCustomBgBase64(data.badgeCustomBgBase64);
            setUseCustomBg(data.badgeUseCustomBg !== false);
          } else {
            setCustomBgBase64("");
            setUseCustomBg(false);
          }
          if (data.badgeCustomBgFit) {
            setCustomBgFit(data.badgeCustomBgFit);
          }
        }
      } catch (err) {
        console.error("讀取識別證資料失敗:", err);
      }
    };
    loadStaff();
  }, [eventId]);

  // 支援方向鍵微調目前選取的文字位置
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!selectedField) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const step = e.shiftKey ? 2 : 0.5;
      let dx = 0;
      let dy = 0;
      if (e.key === "ArrowLeft") dx = -step;
      else if (e.key === "ArrowRight") dx = step;
      else if (e.key === "ArrowUp") dy = -step;
      else if (e.key === "ArrowDown") dy = step;
      else return;

      e.preventDefault();
      setLayouts((prev) => {
        const cur = prev[orientation][selectedField];
        return {
          ...prev,
          [orientation]: {
            ...prev[orientation],
            [selectedField]: {
              ...cur,
              x: Math.max(5, Math.min(95, Number((cur.x + dx).toFixed(1)))),
              y: Math.max(4, Math.min(96, Number((cur.y + dy).toFixed(1))))
            }
          }
        };
      });
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedField, orientation]);

  const handleSaveStaffList = async (listToSave = staffList, layoutsToSave = layouts) => {
    if (!eventId) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, "events", eventId), {
        staffList: listToSave,
        badgeLayouts: layoutsToSave,
        badgePosterMaxHeight: posterMaxHeight,
        badgeCustomBgBase64: customBgBase64,
        badgeUseCustomBg: useCustomBg,
        badgeCustomBgFit: customBgFit
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2200);
    } catch (err) {
      alert("儲存失敗（若底圖檔案過大請改用較小圖片）：" + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCustomBgUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToBase64(file);
      setCustomBgBase64(compressed);
      setUseCustomBg(true);
    } catch (err) {
      alert("讀取底圖失敗：" + err.message);
    } finally {
      e.target.value = "";
    }
  };

  const handleRemoveCustomBg = () => {
    setCustomBgBase64("");
    setUseCustomBg(false);
  };

  const handleBatchImport = () => {
    const lines = batchText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) return;

    const startIdx = staffList.length;
    const imported = lines.map((line, i) => {
      const parts = line.split(/[,，\t/|]+|\s{2,}/).map((s) => s.trim()).filter(Boolean);
      const num = String(startIdx + i + 1).padStart(2, "0");
      return {
        id: `st_${Date.now()}_${i}`,
        code: num,
        name: parts[0] || `工作人員 ${num}`,
        department: parts[1] || "機動組",
        role: parts[2] || "工作人員",
        note: parts[3] || "無線電 CH-1"
      };
    });

    const merged = [...staffList, ...imported];
    setStaffList(merged);
    setBatchText("");
    setShowBatchImport(false);
    handleSaveStaffList(merged, layouts);
  };

  const handleAutoRenumber = () => {
    const renumbered = staffList.map((item, idx) => ({
      ...item,
      code: String(idx + 1).padStart(2, "0")
    }));
    setStaffList(renumbered);
  };

  const updateCurrentFieldStyle = (fieldKey, patch) => {
    setLayouts((prev) => ({
      ...prev,
      [orientation]: {
        ...prev[orientation],
        [fieldKey]: {
          ...prev[orientation][fieldKey],
          ...patch
        }
      }
    }));
  };

  // 開始拖移文字位置
  const handleStartMove = (e, fieldKey) => {
    e.stopPropagation();
    setSelectedField(fieldKey);
    const cardEl = e.currentTarget.closest("[data-badge-canvas]");
    if (!cardEl) return;
    const rect = cardEl.getBoundingClientRect();
    const currentItem = layouts[orientation][fieldKey];

    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveInteraction("move");
    dragSessionRef.current = {
      mode: "move",
      fieldKey,
      startX: e.clientX,
      startY: e.clientY,
      origX: currentItem.x,
      origY: currentItem.y,
      cardW: rect.width,
      cardH: rect.height
    };
  };

  // 開始拖拉角落縮放字體大小
  const handleStartResize = (e, fieldKey) => {
    e.stopPropagation();
    setSelectedField(fieldKey);
    const currentItem = layouts[orientation][fieldKey];

    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveInteraction("resize");
    dragSessionRef.current = {
      mode: "resize",
      fieldKey,
      startX: e.clientX,
      startY: e.clientY,
      origFontSize: currentItem.fontSize
    };
  };

  const handlePointerMove = (e) => {
    const session = dragSessionRef.current;
    if (!session) return;

    if (session.mode === "move") {
      const dxPct = ((e.clientX - session.startX) / session.cardW) * 100;
      const dyPct = ((e.clientY - session.startY) / session.cardH) * 100;
      let nextX = Math.max(6, Math.min(94, Number((session.origX + dxPct).toFixed(1))));
      let nextY = Math.max(4, Math.min(96, Number((session.origY + dyPct).toFixed(1))));

      const snapX = Math.abs(nextX - 50) <= 1.5;
      const snapY = Math.abs(nextY - 50) <= 1.5;
      if (snapX) nextX = 50;
      if (snapY) nextY = 50;
      setSnapGuides({ x: snapX, y: snapY });

      updateCurrentFieldStyle(session.fieldKey, { x: nextX, y: nextY });
    } else if (session.mode === "resize") {
      const delta = (e.clientX - session.startX) + (e.clientY - session.startY);
      const nextSize = Math.max(9, Math.min(54, Math.round(session.origFontSize + delta / 4)));
      updateCurrentFieldStyle(session.fieldKey, { fontSize: nextSize });
    }
  };

  const handlePointerUp = () => {
    dragSessionRef.current = null;
    setActiveInteraction(null);
    setSnapGuides({ x: false, y: false });
  };

  const publicEventUrl = eventId ? `${window.location.origin}/?event=${eventId}` : "https://event-copilot.app";
  const currentLayout = layouts[orientation];
  const activeFieldStyle = currentLayout[selectedField] || currentLayout.name;
  const hasActiveCustomBg = Boolean(useCustomBg && customBgBase64);

  // 渲染單一可自由定位的文字圖層（預覽模式可拖移縮放；列印模式為純淨輸出）
  const renderPositionedTextLayer = (fieldKey, content, isInteractive) => {
    if (!content) return null;
    const cfg = currentLayout[fieldKey];
    const isSelected = isInteractive && selectedField === fieldKey;

    let innerContent = null;
    if (fieldKey === "title") {
      innerContent = (
        <span
          style={{ fontSize: `${cfg.fontSize}px`, color: cfg.color }}
          className="font-bold leading-snug block max-w-[210px] text-center whitespace-pre-wrap"
        >
          {content}
        </span>
      );
    } else if (fieldKey === "department") {
      const isSolid = orientation === "landscape" && !hasActiveCustomBg;
      innerContent = (
        <span
          style={
            isSolid
              ? { backgroundColor: secondaryColor, color: cfg.color, fontSize: `${cfg.fontSize}px` }
              : { color: cfg.color, borderColor: cfg.color, fontSize: `${cfg.fontSize}px` }
          }
          className={`px-3 py-0.5 rounded-full font-bold leading-tight inline-block whitespace-nowrap ${
            isSolid ? "" : "border bg-white/85"
          }`}
        >
          {content}
        </span>
      );
    } else if (fieldKey === "name") {
      innerContent = (
        <span
          style={{ fontSize: `${cfg.fontSize}px`, color: cfg.color }}
          className="font-extrabold tracking-wider leading-tight block whitespace-nowrap"
        >
          {content}
        </span>
      );
    } else if (fieldKey === "role") {
      innerContent = (
        <span
          style={{ fontSize: `${cfg.fontSize}px`, color: cfg.color }}
          className="font-bold leading-tight block whitespace-nowrap"
        >
          {content}
        </span>
      );
    } else if (fieldKey === "note") {
      innerContent = (
        <span
          style={{ fontSize: `${cfg.fontSize}px`, color: cfg.color }}
          className="px-2.5 py-0.5 rounded bg-white/85 font-mono leading-tight inline-block whitespace-nowrap"
        >
          {content}
        </span>
      );
    }

    return (
      <div
        key={fieldKey}
        onPointerDown={isInteractive ? (e) => handleStartMove(e, fieldKey) : undefined}
        onPointerMove={isInteractive ? handlePointerMove : undefined}
        onPointerUp={isInteractive ? handlePointerUp : undefined}
        style={{
          position: "absolute",
          left: `${cfg.x}%`,
          top: `${cfg.y}%`,
          transform: "translate(-50%, -50%)",
          zIndex: isSelected ? 30 : 20,
          touchAction: "none"
        }}
        className={
          isInteractive
            ? `select-none cursor-grab active:cursor-grabbing px-1.5 py-0.5 rounded transition-shadow ${
                isSelected
                  ? "ring-2 ring-blue-500 bg-blue-500/10"
                  : "hover:ring-1 hover:ring-dashed hover:ring-blue-400"
              }`
            : ""
        }
      >
        {innerContent}

        {/* 選取時顯示即時字級標籤與右下角縮放控制點 */}
        {isSelected && (
          <>
            <span className="absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.2 bg-blue-600 text-white text-[10px] font-mono rounded whitespace-nowrap pointer-events-none shadow-xs">
              {FIELD_META[fieldKey].label} · {cfg.fontSize}px
            </span>
            <div
              onPointerDown={(e) => handleStartResize(e, fieldKey)}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              title="拖拉此角落控制點即可放大或縮小字體"
              className="absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow cursor-nwse-resize flex items-center justify-center"
            >
              <span className="w-1.5 h-1.5 bg-white rounded-full" />
            </div>
          </>
        )}
      </div>
    );
  };

  // 共用單張識別證渲染元件（畫面預覽與 A4 列印輸出完全一致）
  const renderBadgeCard = (staff, isInteractive = true, keyPrefix = "preview") => {
    const isPortrait = orientation === "portrait";

    return (
      <div
        key={`${keyPrefix}_${staff.id}`}
        data-badge-canvas="true"
        style={{
          width: isPortrait ? "90mm" : "100mm",
          height: isPortrait ? "125mm" : "70mm",
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact"
        }}
        className="badge-card-item bg-white border border-dashed border-stone-400 rounded-xl overflow-hidden flex flex-col justify-between shadow-xs relative"
      >
        {/* 拖移對齊中心時顯示的智慧輔助線（僅預覽模式顯示） */}
        {isInteractive && activeInteraction === "move" && snapGuides.x && (
          <div className="absolute inset-y-0 left-1/2 w-px bg-rose-500/80 z-40 pointer-events-none" />
        )}
        {isInteractive && activeInteraction === "move" && snapGuides.y && (
          <div className="absolute inset-x-0 top-1/2 h-px bg-rose-500/80 z-40 pointer-events-none" />
        )}

        {/* 模式 A：使用自訂上傳的識別證設計底圖 */}
        {hasActiveCustomBg ? (
          <>
            <img
              src={customBgBase64}
              alt="自訂識別證底圖"
              style={{ objectFit: customBgFit }}
              className="absolute inset-0 w-full h-full pointer-events-none z-0"
            />
            {showQr && (
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(publicEventUrl)}`}
                alt="QR"
                className="w-10 h-10 absolute bottom-2.5 right-2.5 z-10 border border-stone-200 rounded bg-white/95 p-0.5 shadow-2xs"
              />
            )}
          </>
        ) : isPortrait ? (
          /* 模式 B1：系統直式標準版型 */
          <>
            <div
              style={{ backgroundColor: primaryColor, height: "27mm" }}
              className="p-3 text-white relative shrink-0 flex items-start justify-between"
            >
              <p className="text-[10px] uppercase tracking-wider text-white/75 truncate max-w-[140px]">
                {formData.organizer}
              </p>

              {/* 吊繩孔示意 */}
              <div className="w-7 h-1.5 rounded-full bg-white/30 absolute top-2 left-1/2 -translate-x-1/2" />

              {showPoster && posterBase64 && (
                <div className="shrink-0 bg-white/10 p-0.5 rounded border border-white/25 flex items-center justify-center">
                  <img
                    src={posterBase64}
                    alt="活動主視覺"
                    style={{
                      maxHeight: `${posterMaxHeight}px`,
                      maxWidth: "74px",
                      width: "auto",
                      height: "auto",
                      objectFit: "contain"
                    }}
                    className="rounded-xs block"
                  />
                </div>
              )}
            </div>

            {/* 強調色識別身份橫條 */}
            <div
              style={{ backgroundColor: secondaryColor }}
              className="px-4 py-1 text-white flex items-center justify-between text-[11px] font-extrabold tracking-widest shrink-0"
            >
              <span>STAFF｜工作人員證</span>
              <span className="font-mono">NO.{staff.code}</span>
            </div>

            {/* 中央留白區 */}
            <div className="flex-1 bg-white" />

            {/* 底部活動時間地點與 QR Code */}
            <div className="px-3.5 py-2.5 bg-stone-50 border-t border-stone-200 flex items-center justify-between gap-2 shrink-0 z-10">
              <div className="text-[10px] text-stone-500 leading-tight space-y-0.5 min-w-0">
                <p className="truncate font-medium text-stone-700">{formatEventTimeRange(formData)}</p>
                <p className="truncate">地點：{formData.location}</p>
                <p className="truncate text-[9px] text-stone-400 pt-0.5">{footerNotice}</p>
              </div>
              {showQr && (
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(publicEventUrl)}`}
                  alt="QR"
                  className="w-10 h-10 shrink-0 border border-stone-200 rounded bg-white p-0.5"
                />
              )}
            </div>
          </>
        ) : (
          /* 模式 B2：系統橫式標準版型 */
          <>
            <div
              style={{ backgroundColor: primaryColor, height: "14mm" }}
              className="px-4 py-1.5 text-white flex items-start justify-between shrink-0"
            >
              <p className="text-[9px] text-white/75 truncate max-w-[160px]">{formData.organizer}</p>
              <span
                style={{ backgroundColor: secondaryColor }}
                className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider shrink-0"
              >
                STAFF #{staff.code}
              </span>
            </div>

            <div className="flex-1 px-4 py-2 flex items-center justify-end gap-2 bg-white">
              {showPoster && posterBase64 && (
                <img
                  src={posterBase64}
                  alt="活動主視覺"
                  style={{
                    maxHeight: `${Math.min(58, posterMaxHeight)}px`,
                    maxWidth: "66px",
                    width: "auto",
                    height: "auto",
                    objectFit: "contain"
                  }}
                  className="rounded border border-stone-200 block shrink-0 z-10"
                />
              )}
              {showQr && (
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(publicEventUrl)}`}
                  alt="QR"
                  className="w-11 h-11 border border-stone-200 rounded p-0.5 shrink-0 z-10"
                />
              )}
            </div>

            <div className="px-4 py-1.5 bg-stone-50 border-t border-stone-200 flex items-center justify-between text-[9px] text-stone-500 shrink-0 z-10">
              <span className="truncate">{formData.location} • {formatEventTimeRange(formData)}</span>
              <span className="shrink-0 ml-2 text-stone-400">{footerNotice}</span>
            </div>
          </>
        )}

        {/* 五大可自由拖移與縮放的文字圖層（同步套用至所有人員卡片） */}
        {renderPositionedTextLayer("title", formData.title, isInteractive)}
        {renderPositionedTextLayer("department", staff.department, isInteractive)}
        {renderPositionedTextLayer("name", staff.name, isInteractive)}
        {renderPositionedTextLayer("role", staff.role, isInteractive)}
        {renderPositionedTextLayer("note", staff.note, isInteractive)}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* 列印專用樣式 */}
      <style>{`
        #badge-print-portal {
          display: none;
        }
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            height: auto !important;
            overflow: visible !important;
          }
          body > *:not(#badge-print-portal) {
            display: none !important;
          }
          #badge-print-portal {
            display: flex !important;
            flex-wrap: wrap !important;
            gap: 6mm !important;
            justify-content: flex-start !important;
            align-items: flex-start !important;
            width: 100% !important;
            background: #ffffff !important;
          }
          .badge-card-item {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            box-shadow: none !important;
          }
        }
      `}</style>

      {/* 純淨列印畫布（無藍色選取框，與畫面座標 100% 同步） */}
      {typeof document !== "undefined" &&
        createPortal(
          <div id="badge-print-portal">
            {staffList.map((staff) => renderBadgeCard(staff, false, "print"))}
          </div>,
          document.body
        )}

      {/* 上半部：版型設定與工作人員名單編輯 */}
      <div className="space-y-5">
        <div className="bg-white p-5 rounded-xl border border-stone-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-base flex items-center gap-2" style={{ color: primaryColor }}>
                <IdCard className="w-5 h-5" style={{ color: secondaryColor }} /> 工作人員識別證批量生成器
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                直接在下方識別證預覽圖上<strong>按住文字拖移位置</strong>、<strong>拖拉右下角藍點縮放字體大小</strong>，會自動同步套用至全部人員！
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleSaveStaffList(staffList, layouts)}
                disabled={saving}
                className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
              >
                {savedSuccess ? <><Check className="w-4 h-4 text-emerald-600" /> 已儲存名單與排版</> : <><Save className="w-4 h-4" /> 儲存名單與排版</>}
              </button>
              <button
                onClick={() => window.print()}
                style={{ backgroundColor: primaryColor }}
                className="px-4 py-2 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow hover:opacity-90 transition"
              >
                <Printer className="w-4 h-4" /> 列印 / 另存 A4 PDF（共 {staffList.length} 張）
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4 pt-3 border-t border-stone-100 text-xs">
            {/* 左側：尺寸版型 ＋ 自訂識別證底圖上傳（選用） */}
            <div className="space-y-2.5">
              <label className="font-bold text-stone-600 block">識別證卡套尺寸版型</label>
              <div className="flex gap-2">
                <button
                  onClick={() => setOrientation("portrait")}
                  className={`flex-1 py-2 px-3 rounded-lg border font-medium transition ${
                    orientation === "portrait"
                      ? "bg-stone-900 text-white border-stone-900"
                      : "bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100"
                  }`}
                >
                  直式標準卡套（90 × 125 mm）
                </button>
                <button
                  onClick={() => setOrientation("landscape")}
                  className={`flex-1 py-2 px-3 rounded-lg border font-medium transition ${
                    orientation === "landscape"
                      ? "bg-stone-900 text-white border-stone-900"
                      : "bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100"
                  }`}
                >
                  橫式標準卡套（100 × 70 mm）
                </button>
              </div>

              {/* 自訂識別證設計底圖上傳區 */}
              <div className="pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-stone-50 border border-stone-200">
                  <div className="flex items-center gap-2">
                    <label className="px-2.5 py-1.5 bg-white hover:bg-stone-100 border border-stone-300 rounded-lg font-bold text-stone-700 cursor-pointer flex items-center gap-1.5 transition">
                      <Upload className="w-3.5 h-3.5 text-stone-500" />
                      <span>{customBgBase64 ? "更換自訂底圖" : "上傳自訂底圖（選用）"}</span>
                      <input type="file" accept="image/*" onChange={handleCustomBgUpload} className="hidden" />
                    </label>

                    {customBgBase64 && (
                      <label className="flex items-center gap-1 cursor-pointer text-stone-700 font-medium">
                        <input
                          type="checkbox"
                          checked={useCustomBg}
                          onChange={(e) => setUseCustomBg(e.target.checked)}
                        />
                        <span>啟用底圖</span>
                      </label>
                    )}
                  </div>

                  {customBgBase64 ? (
                    <div className="flex items-center gap-1.5">
                      {useCustomBg && (
                        <div className="flex items-center gap-0.5 bg-stone-200/80 p-0.5 rounded-md">
                          <button
                            type="button"
                            onClick={() => setCustomBgFit("cover")}
                            className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${
                              customBgFit === "cover" ? "bg-white text-stone-900 shadow-2xs" : "text-stone-600"
                            }`}
                          >
                            鋪滿
                          </button>
                          <button
                            type="button"
                            onClick={() => setCustomBgFit("contain")}
                            className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${
                              customBgFit === "contain" ? "bg-white text-stone-900 shadow-2xs" : "text-stone-600"
                            }`}
                          >
                            原比例
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={handleRemoveCustomBg}
                        title="移除自訂底圖並恢復系統預設色塊"
                        className="p-1 text-stone-400 hover:text-red-600 rounded"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] text-stone-400">可上傳美宣設計稿作為卡片背景</span>
                  )}
                </div>
              </div>
            </div>

            {/* 右側：主視覺、QR Code 與底部標語 */}
            <div className="space-y-2">
              <label className="font-bold text-stone-600 block">
                {hasActiveCustomBg ? "自訂底圖疊加元素設定" : "主視覺原比例縮圖、QR Code 與底部標語"}
              </label>
              <div className="flex flex-wrap items-center gap-3">
                {!hasActiveCustomBg && (
                  <>
                    <label className="flex items-center gap-1.5 cursor-pointer text-stone-700">
                      <input
                        type="checkbox"
                        checked={showPoster}
                        onChange={(e) => setShowPoster(e.target.checked)}
                        disabled={!posterBase64}
                      />
                      <ImageIcon className="w-3.5 h-3.5 text-stone-400" />
                      <span>主視覺（原比例）</span>
                    </label>

                    {showPoster && posterBase64 && (
                      <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-lg">
                        {[
                          { label: "小", val: 38 },
                          { label: "中", val: 52 },
                          { label: "大", val: 66 }
                        ].map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => setPosterMaxHeight(opt.val)}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                              posterMaxHeight === opt.val
                                ? "bg-white text-stone-900 shadow-2xs"
                                : "text-stone-500 hover:text-stone-800"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}

                <label className="flex items-center gap-1.5 cursor-pointer text-stone-700">
                  <input
                    type="checkbox"
                    checked={showQr}
                    onChange={(e) => setShowQr(e.target.checked)}
                  />
                  <QrCode className="w-3.5 h-3.5 text-stone-400" />
                  <span>官網 QR Code</span>
                </label>
              </div>

              {hasActiveCustomBg ? (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 leading-relaxed">
                  已啟用自訂底圖（系統預設色塊已隱藏）。請在下方畫布點選文字，自由拖移至底圖對應位置並調整字體顏色！
                </p>
              ) : (
                <input
                  type="text"
                  value={footerNotice}
                  onChange={(e) => setFooterNotice(e.target.value)}
                  placeholder="識別證底部標語..."
                  className="w-full px-3 py-1.5 border border-stone-200 rounded-lg text-xs"
                />
              )}
            </div>
          </div>
        </div>

        {/* 工作人員名單編輯器 */}
        <div className="bg-white p-5 rounded-xl border border-stone-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-bold text-sm flex items-center gap-1.5" style={{ color: primaryColor }}>
              <Users className="w-4 h-4" /> 工作人員名單編輯（即時同步下方預覽）
            </h4>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleAutoRenumber}
                className="px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 rounded-lg text-xs text-stone-600"
              >
                重新依序編號
              </button>
              <button
                onClick={() => setShowBatchImport(!showBatchImport)}
                className="px-3 py-1.5 bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 rounded-lg text-xs font-medium flex items-center gap-1"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> 批量貼上匯入
              </button>
              <button
                onClick={() => {
                  const nextNum = String(staffList.length + 1).padStart(2, "0");
                  setStaffList([
                    ...staffList,
                    { id: `st_${Date.now()}`, code: nextNum, name: "新成員", department: "機動組", role: "工作人員", note: "無線電 CH-1" }
                  ]);
                }}
                className="px-3 py-1.5 bg-stone-900 text-white hover:bg-stone-800 rounded-lg text-xs font-medium flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> 新增人員
              </button>
            </div>
          </div>

          {showBatchImport && (
            <div className="p-3.5 bg-amber-50/60 border border-amber-200 rounded-xl space-y-2">
              <p className="text-xs text-amber-900 font-medium">
                每行輸入一位工作人員，使用逗號分隔「姓名, 組別, 職稱, 備註/頻道」：
              </p>
              <textarea
                rows={4}
                value={batchText}
                onChange={(e) => setBatchText(e.target.value)}
                placeholder={"王小明, 活動組, 主持人, 無線電 CH-1\n李美華, 攝影組, 平面紀錄, 無線電 CH-2\n周子軒, 總務組, 器材支援, 無線電 CH-3"}
                className="w-full p-2.5 text-xs bg-white border border-amber-200 rounded-lg font-mono"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowBatchImport(false)}
                  className="px-3 py-1 text-xs text-stone-500 hover:text-stone-800"
                >
                  取消
                </button>
                <button
                  onClick={handleBatchImport}
                  className="px-3.5 py-1 bg-amber-700 text-white rounded-lg text-xs font-bold hover:bg-amber-800"
                >
                  確認匯入名單
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {staffList.map((staff, idx) => (
              <div key={staff.id} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={staff.code}
                  onChange={(e) => {
                    const updated = [...staffList];
                    updated[idx] = { ...staff, code: e.target.value };
                    setStaffList(updated);
                  }}
                  placeholder="編號"
                  className="col-span-2 sm:col-span-1 px-2 py-1.5 text-xs font-mono text-center border border-stone-200 rounded-lg"
                />
                <input
                  type="text"
                  value={staff.name}
                  onChange={(e) => {
                    const updated = [...staffList];
                    updated[idx] = { ...staff, name: e.target.value };
                    setStaffList(updated);
                  }}
                  placeholder="姓名"
                  className="col-span-3 px-2.5 py-1.5 text-xs font-bold border border-stone-200 rounded-lg"
                />
                <input
                  type="text"
                  value={staff.department}
                  onChange={(e) => {
                    const updated = [...staffList];
                    updated[idx] = { ...staff, department: e.target.value };
                    setStaffList(updated);
                  }}
                  placeholder="組別（如：活動組）"
                  className="col-span-3 px-2.5 py-1.5 text-xs border border-stone-200 rounded-lg"
                />
                <input
                  type="text"
                  value={staff.role}
                  onChange={(e) => {
                    const updated = [...staffList];
                    updated[idx] = { ...staff, role: e.target.value };
                    setStaffList(updated);
                  }}
                  placeholder="職稱（如：總召）"
                  className="col-span-2 px-2.5 py-1.5 text-xs border border-stone-200 rounded-lg"
                />
                <input
                  type="text"
                  value={staff.note}
                  onChange={(e) => {
                    const updated = [...staffList];
                    updated[idx] = { ...staff, note: e.target.value };
                    setStaffList(updated);
                  }}
                  placeholder="頻道/電話"
                  className="col-span-2 px-2.5 py-1.5 text-xs text-stone-500 border border-stone-200 rounded-lg"
                />
                <button
                  onClick={() => {
                    if (staffList.length <= 1) return alert("至少需保留一張識別證");
                    setStaffList(staffList.filter((_, i) => i !== idx));
                  }}
                  className="col-span-1 flex justify-center text-stone-400 hover:text-red-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 下半部：可直接在卡片上拖移與縮放的即時識別證畫布 */}
      <div className="bg-stone-200/70 p-6 rounded-2xl border border-stone-300 space-y-4">
        {/* 畫布頂部選取元素精準微調列 */}
        <div className="bg-white px-4 py-2.5 rounded-xl border border-stone-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg flex items-center gap-1">
              <Move className="w-3.5 h-3.5" /> 目前選取：{FIELD_META[selectedField]?.label}
            </span>
            <span className="text-stone-400 hidden sm:inline">
              （可直接拖移卡片上的文字，或拖拉右下角藍點縮放大小）
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* 字體大小精準數值 */}
            <div className="flex items-center gap-1 bg-stone-100 px-2 py-1 rounded-lg">
              <Type className="w-3.5 h-3.5 text-stone-500" />
              <button
                type="button"
                onClick={() => updateCurrentFieldStyle(selectedField, { fontSize: Math.max(9, activeFieldStyle.fontSize - 1) })}
                className="px-1.5 font-bold hover:bg-white rounded"
              >
                -
              </button>
              <span className="font-mono font-bold w-10 text-center">{activeFieldStyle.fontSize}px</span>
              <button
                type="button"
                onClick={() => updateCurrentFieldStyle(selectedField, { fontSize: Math.min(54, activeFieldStyle.fontSize + 1) })}
                className="px-1.5 font-bold hover:bg-white rounded"
              >
                +
              </button>
            </div>

            {/* 文字顏色快選 ＋ 自訂取色器 */}
            <div className="flex items-center gap-1.5 bg-stone-100 px-2 py-1 rounded-lg">
              <span className="text-stone-500">字色：</span>
              {[
                { label: "深黑", val: "#1c1917" },
                { label: "純白", val: "#ffffff" },
                { label: "主色", val: primaryColor },
                { label: "強調色", val: secondaryColor }
              ].map((c) => (
                <button
                  key={c.val}
                  type="button"
                  title={c.label}
                  onClick={() => updateCurrentFieldStyle(selectedField, { color: c.val })}
                  style={{ backgroundColor: c.val }}
                  className={`w-4 h-4 rounded-full border shadow-2xs ${
                    activeFieldStyle.color === c.val ? "ring-2 ring-blue-500 border-white" : "border-stone-300"
                  }`}
                />
              ))}
              <input
                type="color"
                value={activeFieldStyle.color}
                onChange={(e) => updateCurrentFieldStyle(selectedField, { color: e.target.value })}
                title="自訂任意文字顏色"
                className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer"
              />
            </div>

            {/* 一鍵水平置中 */}
            <button
              type="button"
              onClick={() => updateCurrentFieldStyle(selectedField, { x: 50 })}
              className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 rounded-lg font-medium flex items-center gap-1 text-stone-700"
            >
              <AlignCenter className="w-3.5 h-3.5" /> 水平置中
            </button>

            {/* 恢復預設排版 */}
            <button
              type="button"
              onClick={() => setLayouts(createDefaultLayouts(primaryColor, secondaryColor))}
              className="px-2.5 py-1 text-stone-500 hover:text-stone-900 flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> 恢復預設
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-stone-600 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            即時識別證畫布（任選一張卡片拖移或縮放文字，全部卡片同步更新；列印時自動隱藏藍色選取框）
          </span>
        </div>

        <div className="flex flex-wrap gap-5 justify-center md:justify-start">
          {staffList.map((staff) => renderBadgeCard(staff, true, "preview"))}
        </div>
      </div>
    </div>
  );
}