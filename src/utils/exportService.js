import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, AlignmentType, HeadingLevel, BorderStyle, ShadingType
} from "docx";
import * as XLSX from "xlsx";
import pptxgen from "pptxgenjs";
import { formatEventTimeRange } from "../components/PublicEventPage";

// 清理 Hex 色碼（移除 # 並確保為 6 碼大寫英數字，避免套件報錯）
function cleanHex(hex, fallback = "1E293B") {
  if (!hex || typeof hex !== "string") return fallback;
  const stripped = hex.replace("#", "").trim().toUpperCase();
  return /^[0-9A-F]{6}$/.test(stripped) ? stripped : fallback;
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ==========================================
// 1. 匯出 Word 活動企劃書 (.docx)
// ==========================================
export async function exportToWord({ formData, aiResult }) {
  const primaryHex = cleanHex(aiResult?.themeColors?.primary, "1E293B");
  const secondaryHex = cleanHex(aiResult?.themeColors?.secondary, "D97706");
  const timeRange = formatEventTimeRange(formData);

  const cellBorders = {
    top: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
    bottom: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
    left: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
    right: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" }
  };

  const makeHeaderCell = (text, widthPct) =>
    new TableCell({
      width: { size: widthPct, type: WidthType.PERCENTAGE },
      shading: { type: ShadingType.CLEAR, fill: primaryHex },
      borders: cellBorders,
      children: [
        new Paragraph({
          children: [new TextRun({ text, bold: true, color: "FFFFFF", font: "Microsoft JhengHei", size: 20 })]
        })
      ]
    });

  const makeBodyCell = (text, widthPct, bold = false) =>
    new TableCell({
      width: { size: widthPct, type: WidthType.PERCENTAGE },
      borders: cellBorders,
      children: [
        new Paragraph({
          children: [new TextRun({ text: String(text || "-"), bold, color: "1E293B", font: "Microsoft JhengHei", size: 20 })]
        })
      ]
    });

  const sectionHeading = (title) =>
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 320, after: 140 },
      children: [
        new TextRun({ text: `■ ${title}`, bold: true, color: primaryHex, font: "Microsoft JhengHei", size: 26 })
      ]
    });

  // 基本資訊表
  const infoTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ children: [makeHeaderCell("項目", 25), makeHeaderCell("活動規劃內容", 75)] }),
      new TableRow({ children: [makeBodyCell("活動名稱", 25, true), makeBodyCell(formData.title, 75, true)] }),
      new TableRow({ children: [makeBodyCell("主辦單位", 25, true), makeBodyCell(formData.organizer, 75)] }),
      new TableRow({ children: [makeBodyCell("活動時間", 25, true), makeBodyCell(timeRange, 75)] }),
      new TableRow({ children: [makeBodyCell("活動地點", 25, true), makeBodyCell(formData.location, 75)] }),
      new TableRow({ children: [makeBodyCell("目標受眾與人數", 25, true), makeBodyCell(`${formData.audience}（預計 ${formData.headcount} 人）`, 75)] })
    ]
  });

  // 細流表
  const rundownRows = [
    new TableRow({
      children: [makeHeaderCell("時間", 24), makeHeaderCell("流程項目", 44), makeHeaderCell("場控備註", 32)]
    }),
    ...(aiResult.proposal?.rundown || []).map(
      (r) =>
        new TableRow({
          children: [makeBodyCell(r.time, 24), makeBodyCell(r.item, 44, true), makeBodyCell(r.note, 32)]
        })
    )
  ];

  // 籌備進度表
  const prepRows = [
    new TableRow({ children: [makeHeaderCell("籌備階段", 28), makeHeaderCell("核心工作項目", 72)] }),
    ...(aiResult.proposal?.prepTimeline || []).map(
      (t) => new TableRow({ children: [makeBodyCell(t.phase, 28, true), makeBodyCell(t.task, 72)] })
    )
  ];

  // 預算表
  const budgetList = aiResult.budget || [];
  const totalBudget = budgetList.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  const budgetRows = [
    new TableRow({
      children: [
        makeHeaderCell("類別", 22),
        makeHeaderCell("預算品項", 36),
        makeHeaderCell("預估金額 (NT$)", 20),
        makeHeaderCell("備註", 22)
      ]
    }),
    ...budgetList.map(
      (b) =>
        new TableRow({
          children: [
            makeBodyCell(b.category, 22),
            makeBodyCell(b.item, 36),
            makeBodyCell(`NT$ ${Number(b.amount || 0).toLocaleString()}`, 20),
            makeBodyCell(b.note, 22)
          ]
        })
    ),
    new TableRow({
      children: [
        makeBodyCell("合計", 22, true),
        makeBodyCell("預估總支出", 36, true),
        makeBodyCell(`NT$ ${totalBudget.toLocaleString()}`, 20, true),
        makeBodyCell("", 22)
      ]
    })
  ];

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            children: [
              new TextRun({ text: formData.organizer, bold: true, color: secondaryHex, font: "Microsoft JhengHei", size: 24 })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 300 },
            children: [
              new TextRun({ text: `《${formData.title}》活動企劃書`, bold: true, color: primaryHex, font: "Microsoft JhengHei", size: 36 })
            ]
          }),
          infoTable,

          sectionHeading("一、活動宗旨與核心亮點"),
          ...(aiResult.proposal?.goals || []).map(
            (g, idx) =>
              new Paragraph({
                spacing: { after: 80 },
                children: [new TextRun({ text: `${idx + 1}. ${g}`, font: "Microsoft JhengHei", size: 22 })]
              })
          ),
          new Paragraph({
            spacing: { before: 120, after: 160 },
            children: [new TextRun({ text: aiResult.proposal?.highlights || "", font: "Microsoft JhengHei", size: 21 })]
          }),

          sectionHeading("二、活動當日流程表（Run-down）"),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: rundownRows }),

          sectionHeading("三、倒推籌備進度排程"),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: prepRows }),

          sectionHeading("四、預估經費預算表"),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: budgetRows }),

          sectionHeading("五、雨天備案規劃"),
          new Paragraph({
            spacing: { after: 160 },
            children: [new TextRun({ text: aiResult.proposal?.rainPlan || "", font: "Microsoft JhengHei", size: 21 })]
          }),

          sectionHeading("六、社群宣傳文案與短影音腳本"),
          new Paragraph({
            spacing: { after: 80 },
            children: [new TextRun({ text: "【Instagram 宣傳貼文】", bold: true, color: secondaryHex, font: "Microsoft JhengHei", size: 22 })]
          }),
          new Paragraph({
            spacing: { after: 160 },
            children: [new TextRun({ text: aiResult.marketing?.igPost || "", font: "Microsoft JhengHei", size: 20 })]
          }),
          new Paragraph({
            spacing: { after: 80 },
            children: [new TextRun({ text: "【短影音分鏡腳本】", bold: true, color: secondaryHex, font: "Microsoft JhengHei", size: 22 })]
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `開場 Hook：${aiResult.marketing?.shortVideo?.hook || ""}\n運鏡建議：${aiResult.marketing?.shortVideo?.shots || ""}\n口播台詞：${aiResult.marketing?.shortVideo?.voiceover || ""}`,
                font: "Microsoft JhengHei",
                size: 20
              })
            ]
          })
        ]
      }
    ]
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `${formData.title}_活動企劃書.docx`);
}

// ==========================================
// 2. 匯出 Excel 多工作表總表 (.xlsx)
// ==========================================
export function exportToExcel({ formData, aiResult, registrations = [] }) {
  const wb = XLSX.utils.book_new();
  const timeRange = formatEventTimeRange(formData);

  // Sheet 1：活動基本資訊與細流表
  const rundownData = [
    ["活動名稱", formData.title],
    ["主辦單位", formData.organizer],
    ["活動時間", timeRange],
    ["活動地點", formData.location],
    ["預估人數", `${formData.headcount} 人`],
    [],
    ["時間", "流程項目", "場控備註"],
    ...(aiResult.proposal?.rundown || []).map((r) => [r.time, r.item, r.note])
  ];
  const wsRundown = XLSX.utils.aoa_to_sheet(rundownData);
  wsRundown["!cols"] = [{ wch: 22 }, { wch: 36 }, { wch: 32 }];
  XLSX.utils.book_append_sheet(wb, wsRundown, "活動細流表");

  // Sheet 2：籌備進度甘特表
  const prepData = [
    ["籌備階段", "工作項目", "負責組別", "完成狀態"],
    ...(aiResult.proposal?.prepTimeline || []).map((t) => [t.phase, t.task, "待指派", "未完成"])
  ];
  const wsPrep = XLSX.utils.aoa_to_sheet(prepData);
  wsPrep["!cols"] = [{ wch: 18 }, { wch: 42 }, { wch: 16 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, wsPrep, "籌備進度表");

  // Sheet 3：預估收支預算表
  const budgetList = aiResult.budget || [];
  const totalBudget = budgetList.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  const budgetData = [
    ["預算類別", "品項名稱", "預估金額 (NT$)", "備註"],
    ...budgetList.map((b) => [b.category, b.item, Number(b.amount) || 0, b.note]),
    ["合計", "預估總支出", totalBudget, ""]
  ];
  const wsBudget = XLSX.utils.aoa_to_sheet(budgetData);
  wsBudget["!cols"] = [{ wch: 18 }, { wch: 30 }, { wch: 18 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, wsBudget, "預估預算表");

  // Sheet 4：場地與活動器材清單
  const equipData = [
    ["器材名稱", "數量", "負責組別", "借用/購買備註"],
    ...(aiResult.equipment || []).map((eq) => [eq.name, eq.qty, eq.owner, eq.note])
  ];
  const wsEquip = XLSX.utils.aoa_to_sheet(equipData);
  wsEquip["!cols"] = [{ wch: 24 }, { wch: 14 }, { wch: 16 }, { wch: 32 }];
  XLSX.utils.book_append_sheet(wb, wsEquip, "器材清單");

  // Sheet 5：線上報名與報到名單
  const regData = [
    ["報名編號", "參加者姓名", "電子信箱", "聯絡手機", "報到狀態", "客製化欄位回答"],
    ...registrations.map((reg) => [
      reg.id,
      reg.name,
      reg.email,
      reg.phone,
      reg.checkedIn ? "已報到" : "未報到",
      Object.entries(reg.customAnswers || {}).map(([k, v]) => `${k}：${v}`).join("｜")
    ])
  ];
  const wsReg = XLSX.utils.aoa_to_sheet(regData);
  wsReg["!cols"] = [{ wch: 22 }, { wch: 16 }, { wch: 28 }, { wch: 16 }, { wch: 12 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(wb, wsReg, "線上報名名單");

  XLSX.writeFile(wb, `${formData.title}_活動籌備總表.xlsx`);
}

// ==========================================
// 3. 匯出主視覺配色 PowerPoint 提案簡報 (.pptx)
// ==========================================
// 讀取圖片原始像素尺寸，確保匯出 PPT 時維持 100% 原始比例不變形
function getImageDimensions(base64) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 1, height: img.naturalHeight || 1 });
    img.onerror = () => resolve({ width: 1, height: 1.414 });
    img.src = base64;
  });
}

// ==========================================
// 3. 匯出主視覺配色 PowerPoint 提案簡報 (.pptx)
// ==========================================
export async function exportToPPT({ formData, posterBase64, aiResult }) {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_16x9";
  pres.title = `${formData.title} - 活動提案簡報`;

  const primary = cleanHex(aiResult?.themeColors?.primary, "1E293B");
  const secondary = cleanHex(aiResult?.themeColors?.secondary, "D97706");
  const timeRange = formatEventTimeRange(formData);
  const fontFace = "Microsoft JhengHei";

  // --- Slide 1：主視覺封面頁 ---
  const slide1 = pres.addSlide();
  slide1.background = { color: primary };

  // 左側強調色裝飾條
  slide1.addShape(pres.ShapeType.rect, { x: 0.6, y: 0.8, w: 0.12, h: 3.9, fill: { color: secondary } });

  const textWidth = posterBase64 ? 5.6 : 8.5;
  slide1.addText(formData.organizer, {
    x: 0.9, y: 0.85, w: textWidth, h: 0.45,
    fontSize: 14, bold: true, color: "FFFFFF", fontFace
  });
  slide1.addText(formData.title, {
    x: 0.9, y: 1.4, w: textWidth, h: 1.3,
    fontSize: 32, bold: true, color: "FFFFFF", fontFace, valign: "top"
  });
  slide1.addText(aiResult.landingPage?.heroSubtitle || aiResult.proposal?.highlights || "", {
    x: 0.9, y: 2.8, w: textWidth, h: 1.0,
    fontSize: 13, color: "E2E8F0", fontFace, valign: "top"
  });
  slide1.addText(`時間：${timeRange}\n地點：${formData.location} ｜ 預計規模：${formData.headcount} 人`, {
    x: 0.9, y: 4.0, w: textWidth, h: 0.8,
    fontSize: 12, color: "CBD5E1", fontFace
  });

  if (posterBase64) {
    try {
      const { width: natW, height: natH } = await getImageDimensions(posterBase64);
      const boxX = 6.7;
      const boxY = 0.6;
      const maxW = 2.8;
      const maxH = 4.4;
      const ratio = Math.min(maxW / natW, maxH / natH);
      const finalW = natW * ratio;
      const finalH = natH * ratio;
      const finalX = boxX + (maxW - finalW) / 2;
      const finalY = boxY + (maxH - finalH) / 2;

      slide1.addImage({
        data: posterBase64,
        x: finalX,
        y: finalY,
        w: finalW,
        h: finalH
      });
    } catch (e) {
      console.warn("PPT 嵌入海報略過:", e);
    }
  }

  // --- Slide 2：活動宗旨與三大亮點 ---
  const slide2 = pres.addSlide();
  slide2.background = { color: "F8FAFC" };
  slide2.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: 10, h: 0.85, fill: { color: primary } });
  slide2.addText("01｜活動宗旨與核心亮點", {
    x: 0.6, y: 0.2, w: 8.8, h: 0.45, fontSize: 18, bold: true, color: "FFFFFF", fontFace
  });

  const goalsText = (aiResult.proposal?.goals || []).map((g, i) => `• 目標 ${i + 1}：${g}`).join("\n\n");
  slide2.addShape(pres.ShapeType.rect, { x: 0.6, y: 1.15, w: 4.2, h: 3.9, fill: { color: "FFFFFF" }, line: { color: "E2E8F0" } });
  slide2.addText("活動核心目標", { x: 0.8, y: 1.3, w: 3.8, h: 0.4, fontSize: 15, bold: true, color: primary, fontFace });
  slide2.addText(goalsText, { x: 0.8, y: 1.8, w: 3.8, h: 3.0, fontSize: 12, color: "334155", fontFace, valign: "top" });

  const cards = aiResult.landingPage?.featureCards || [];
  cards.slice(0, 3).forEach((card, idx) => {
    const yPos = 1.15 + idx * 1.35;
    slide2.addShape(pres.ShapeType.rect, { x: 5.1, y: yPos, w: 4.3, h: 1.2, fill: { color: "FFFFFF" }, line: { color: "E2E8F0" } });
    slide2.addShape(pres.ShapeType.rect, { x: 5.1, y: yPos, w: 0.1, h: 1.2, fill: { color: secondary } });
    slide2.addText(card.title, { x: 5.35, y: yPos + 0.12, w: 3.9, h: 0.35, fontSize: 13, bold: true, color: primary, fontFace });
    slide2.addText(card.desc, { x: 5.35, y: yPos + 0.48, w: 3.9, h: 0.6, fontSize: 11, color: "475569", fontFace, valign: "top" });
  });

  // --- Slide 3：活動流程時間表 (Run-down) ---
  const slide3 = pres.addSlide();
  slide3.background = { color: "F8FAFC" };
  slide3.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: 10, h: 0.85, fill: { color: primary } });
  slide3.addText("02｜活動流程規劃（Run-down）", {
    x: 0.6, y: 0.2, w: 8.8, h: 0.45, fontSize: 18, bold: true, color: "FFFFFF", fontFace
  });

  const rundownRows = [
    [
      { text: "時間", options: { bold: true, color: "FFFFFF", fill: { color: primary }, fontFace, fontSize: 11 } },
      { text: "流程項目", options: { bold: true, color: "FFFFFF", fill: { color: primary }, fontFace, fontSize: 11 } },
      { text: "場控備註", options: { bold: true, color: "FFFFFF", fill: { color: primary }, fontFace, fontSize: 11 } }
    ],
    ...(aiResult.proposal?.rundown || []).slice(0, 9).map((r, i) => [
      { text: r.time, options: { fill: { color: i % 2 === 0 ? "FFFFFF" : "F1F5F9" }, fontFace, fontSize: 10, color: "1E293B" } },
      { text: r.item, options: { bold: true, fill: { color: i % 2 === 0 ? "FFFFFF" : "F1F5F9" }, fontFace, fontSize: 10, color: "1E293B" } },
      { text: r.note || "-", options: { fill: { color: i % 2 === 0 ? "FFFFFF" : "F1F5F9" }, fontFace, fontSize: 10, color: "475569" } }
    ])
  ];
  slide3.addTable(rundownRows, { x: 0.6, y: 1.1, w: 8.8, colW: [2.2, 3.8, 2.8], border: { color: "CBD5E1", pt: 0.5 } });

  // --- Slide 4：籌備進度與預算概算 ---
  const slide4 = pres.addSlide();
  slide4.background = { color: "F8FAFC" };
  slide4.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: 10, h: 0.85, fill: { color: primary } });
  slide4.addText("03｜籌備排程與經費預算配置", {
    x: 0.6, y: 0.2, w: 8.8, h: 0.45, fontSize: 18, bold: true, color: "FFFFFF", fontFace
  });

  const prepText = (aiResult.proposal?.prepTimeline || [])
    .map((t) => `【${t.phase}】\n${t.task}`)
    .join("\n\n");
  slide4.addShape(pres.ShapeType.rect, { x: 0.6, y: 1.15, w: 4.2, h: 3.9, fill: { color: "FFFFFF" }, line: { color: "E2E8F0" } });
  slide4.addText("倒推籌備時程", { x: 0.8, y: 1.3, w: 3.8, h: 0.4, fontSize: 14, bold: true, color: primary, fontFace });
  slide4.addText(prepText, { x: 0.8, y: 1.75, w: 3.8, h: 3.1, fontSize: 11, color: "334155", fontFace, valign: "top" });

  const budgetList = aiResult.budget || [];
  const totalBudget = budgetList.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  const budgetRows = [
    [
      { text: "品項", options: { bold: true, color: "FFFFFF", fill: { color: secondary }, fontFace, fontSize: 10 } },
      { text: "預估金額", options: { bold: true, color: "FFFFFF", fill: { color: secondary }, fontFace, fontSize: 10 } }
    ],
    ...budgetList.slice(0, 6).map((b) => [
      { text: `${b.category} - ${b.item}`, options: { fill: { color: "FFFFFF" }, fontFace, fontSize: 10, color: "1E293B" } },
      { text: `NT$ ${Number(b.amount || 0).toLocaleString()}`, options: { fill: { color: "FFFFFF" }, fontFace, fontSize: 10, color: "1E293B" } }
    ]),
    [
      { text: "預估總支出", options: { bold: true, fill: { color: "F1F5F9" }, fontFace, fontSize: 10, color: primary } },
      { text: `NT$ ${totalBudget.toLocaleString()}`, options: { bold: true, fill: { color: "F1F5F9" }, fontFace, fontSize: 10, color: primary } }
    ]
  ];
  slide4.addTable(budgetRows, { x: 5.1, y: 1.15, w: 4.3, colW: [2.8, 1.5], border: { color: "CBD5E1", pt: 0.5 } });

  // --- Slide 5：雨天備案與宣傳推廣策略 ---
  const slide5 = pres.addSlide();
  slide5.background = { color: "F8FAFC" };
  slide5.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: 10, h: 0.85, fill: { color: primary } });
  slide5.addText("04｜雨天備案與社群宣傳規劃", {
    x: 0.6, y: 0.2, w: 8.8, h: 0.45, fontSize: 18, bold: true, color: "FFFFFF", fontFace
  });

  slide5.addShape(pres.ShapeType.rect, { x: 0.6, y: 1.15, w: 4.2, h: 3.9, fill: { color: "FFFFFF" }, line: { color: "E2E8F0" } });
  slide5.addText("場地與雨天備案措施", { x: 0.8, y: 1.3, w: 3.8, h: 0.4, fontSize: 14, bold: true, color: primary, fontFace });
  slide5.addText(aiResult.proposal?.rainPlan || "", { x: 0.8, y: 1.8, w: 3.8, h: 3.0, fontSize: 12, color: "334155", fontFace, valign: "top" });

  slide5.addShape(pres.ShapeType.rect, { x: 5.1, y: 1.15, w: 4.3, h: 3.9, fill: { color: "FFFFFF" }, line: { color: "E2E8F0" } });
  slide5.addText("短影音宣傳與數位報名閉環", { x: 5.3, y: 1.3, w: 3.9, h: 0.4, fontSize: 14, bold: true, color: secondary, fontFace });
  const mktSummary = `• 短影音黃金 3 秒：\n${aiResult.marketing?.shortVideo?.hook || ""}\n\n• 數位執行閉環：\n一頁式活動官網 → 線上報名表單 → 自動寄發專屬 QR Code 入場憑證`;
  slide5.addText(mktSummary, { x: 5.3, y: 1.8, w: 3.9, h: 3.0, fontSize: 11, color: "334155", fontFace, valign: "top" });

  await pres.writeFile({ fileName: `${formData.title}_提案簡報.pptx` });
}