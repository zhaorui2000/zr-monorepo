import downloadBlob from "@zr/utils/DOM/downloadBlob.js";
import sanitize from "./sanitize.js";

const EXCEL_FONT = "霞鹜文楷等宽 GB";

/**
 * 下载 Excel 模板（带样式、冻结首行、牌组列下拉）
 * @param {{ fields: readonly string[], decks: readonly string[], modelName: string, online: boolean, log: (msg: string, level?: "info" | "ok" | "warn" | "err") => void }} opts
 */
export async function downloadExcelTemplate({
  fields,
  decks,
  modelName,
  online,
  log,
}) {
  const ExcelJS = (await import("exceljs")).default;
  const headers = [...fields];
  if (online && !headers.includes("牌组")) headers.push("牌组");

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Cards");
  ws.columns = headers.map((h) => ({ header: h, key: h, width: 34 }));

  // 表头行样式
  const headerRow = ws.getRow(1);
  headerRow.height = 44;
  headerRow.font = {
    name: EXCEL_FONT,
    size: 20,
    bold: true,
    color: { argb: "FFFFFFFF" },
  };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF4472C4" },
  };
  headerRow.alignment = { vertical: "middle", horizontal: "center" };
  headerRow.eachCell((cell) => {
    cell.border = {
      top: { style: "medium" },
      bottom: { style: "medium" },
      left: { style: "thin" },
      right: { style: "thin" },
    };
  });

  // 数据区（100 行预留）样式
  /** @type {any} */
  const thinBorder = {
    top: { style: "thin", color: { argb: "FFC8C8C8" } },
    bottom: { style: "thin", color: { argb: "FFC8C8C8" } },
    left: { style: "thin", color: { argb: "FFC8C8C8" } },
    right: { style: "thin", color: { argb: "FFC8C8C8" } },
  };
  for (let i = 2; i <= 101; i++) {
    const row = ws.getRow(i);
    row.height = 30;
    row.font = { name: EXCEL_FONT, size: 14 };
    row.alignment = { vertical: "middle", wrapText: true };
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.border = thinBorder;
    });
  }
  ws.getRow(101).eachCell((cell) => {
    cell.border.bottom = { style: "medium" };
  });

  // 牌组列下拉选
  const deckIdx = headers.indexOf("牌组");
  if (deckIdx >= 0) {
    const colLetter = ws.getColumn(deckIdx + 1).letter;
    if (decks.length > 0) {
      const list = `"${decks.join(",")}"`;
      for (let i = 2; i <= 101; i++) {
        ws.getCell(`${colLetter}${i}`).dataValidation = {
          type: "list",
          allowBlank: true,
          formulae: [list],
          showInputMessage: true,
          promptTitle: "选择牌组",
          prompt: "点击下拉箭头选择；也可直接输入新牌组名",
        };
      }
      log(`牌组列已加入 ${decks.length} 个选项的下拉选`, "ok");
    } else {
      log("离线模式未扫描牌组，牌组列无下拉，请手动填写", "info");
    }
  }

  // 冻结首行
  ws.views = [{ state: "frozen", ySplit: 1, activeCell: "A2" }];

  const fname = `${sanitize(modelName || "anki")}-template.xlsx`;
  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buf], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    fname,
  );
  log(`已下载模板：${fname}`, "ok");
}

/**
 * 下载 CSV 模板（仅表头）
 * @param {{ fields: readonly string[], modelName: string, online: boolean, log: (msg: string, level?: "info" | "ok" | "warn" | "err") => void }} opts
 */
export function downloadCsvTemplate({ fields, modelName, online, log }) {
  const headers = [...fields];
  if (online && !headers.includes("牌组")) headers.push("牌组");
  const csv = headers.join(",") + "\n";
  const fname = `${sanitize(modelName || "anki")}-template.csv`;
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), fname);
  log("已下载 CSV 模板", "ok");
}

/**
 * 下载 JSONL 模板（两条示例 + 格式说明写入日志）
 * @param {{ fields: readonly string[], modelName: string, deckName: string, log: (msg: string, level?: "info" | "ok" | "warn" | "err") => void }} opts
 */
export function downloadJsonlTemplate({ fields, modelName, deckName, log }) {
  /** @param {number} idx */
  const makeRow = (idx) => {
    /** @type {Record<string, string>} */
    const obj = {};
    for (const f of fields) obj[f] = `示例${idx}·${f}的内容`;
    obj["牌组"] = deckName || "我的牌组";
    return obj;
  };
  const lines = [makeRow(1), makeRow(2)];
  const content = lines.map((l) => JSON.stringify(l, null, 0)).join("\n");

  const fname = `${sanitize(modelName || "anki")}-template.jsonl`;
  downloadBlob(new Blob([content], { type: "application/json" }), fname);
  log(`已下载 JSONL 模板：${fname}`, "ok");
  log(
    `
═══ JSONL 格式说明 ═══
✓ 每行一个完整 JSON 对象（不是数组，不要用逗号分隔多行）
✓ 字段名必须和下方完全一致（大小写敏感）
✓ 换行用 \\n（JSON 字符串里的转义）
✓ 支持 Markdown 原样写入，进 Anki 后就是纯文本
✓ 牌组字段可选，值用 :: 分隔父子，比如 刷题本::刑法

当前模型「${modelName}」的字段：
${fields.map((f, i) => `  ${i + 1}. ${f}`).join("\n")}
  * 牌组（可选，每行可覆盖默认牌组）

示例结构：
${Object.keys(lines[0])
  .map(
    (k) =>
      `  "${k}": "${k === "牌组" ? "父牌组::子牌组" : "...内容..."}"`,
  )
  .join(",\n")}
`,
    "info",
  );
}
