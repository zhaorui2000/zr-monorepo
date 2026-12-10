import JSZip from "jszip";
import downloadBlob from "@zr/utils/DOM/downloadBlob.js";
import sanitize from "./sanitize.js";
import {
  applyAutoMedia,
  isMediaName,
  mediaRef,
  normalizeMediaName,
  resolveMediaName,
} from "./media.js";

/**
 * 离线导出：生成 Anki 导入 txt；含媒体时打包 zip（txt + media/）
 * @param {{
 *   fields: readonly string[],
 *   rows: readonly Record<string, string>[],
 *   mediaFields: Set<string>,
 *   mediaLib: Map<string, File>,
 *   modelName: string,
 *   defaultDeck: string,
 *   log: (msg: string, level?: "info" | "ok" | "warn" | "err") => void,
 * }} opts
 */
export default async function exportOffline({
  fields,
  rows,
  mediaFields,
  mediaLib,
  modelName,
  defaultDeck,
  log,
}) {
  const txtLines = [
    "#separator:tab",
    "#html:true",
    `#columns:model<tab>deck<tab>${fields.join("<tab>")}`,
  ];

  /** @type {Set<string>} */
  const usedMedia = new Set();
  /** @type {Set<string>} */
  const warnedMedia = new Set();
  for (const row of rows) {
    /** @type {Set<string>} */
    const rowUsed = new Set();
    const fieldVals = fields.map((f) => {
      let v = String(row[f] ?? "").trim();
      // 勾选的附件字段：值为媒体文件名时改写为引用
      if (mediaFields.has(f) && v) {
        const name = normalizeMediaName(v);
        const key = resolveMediaName(name, mediaLib);
        if (key) {
          v = mediaRef(key);
          rowUsed.add(key);
        } else if (isMediaName(name) && !/\s/.test(name)) {
          if (!warnedMedia.has(name)) {
            log(
              `字段[${f}]的媒体 "${v}" 未在左侧附件列表中找到，已保留原文`,
              "warn",
            );
            warnedMedia.add(name);
          }
        }
        // 值不是媒体文件名（如选项字母“C”、纯文本）→ 保留原文
      }
      // 自动识别字段里的媒体文件名
      v = applyAutoMedia(v, [...mediaLib.keys()], rowUsed);
      return v.replace(/\t/g, " ").replace(/\r?\n/g, "<br>");
    });
    rowUsed.forEach((n) => usedMedia.add(n));
    // 逐行判断牌组（手动录入每行自带）
    const deck = (row["牌组"] && String(row["牌组"]).trim()) || defaultDeck;
    txtLines.push([modelName, deck, ...fieldVals].join("\t"));
  }

  const txtContent = txtLines.join("\n");
  const txtName = `${sanitize(modelName || "anki")}-import.txt`;

  if (!usedMedia.size) {
    downloadBlob(
      new Blob([txtContent], { type: "text/plain;charset=utf-8" }),
      txtName,
    );
    log(`已导出导入文件：${txtName}`, "ok");
    log(
      `导入方法：Anki → 文件 → 导入… → 选这个 txt → 模型选"${modelName}"`,
      "info",
    );
    return;
  }

  log("正在打包 txt + media 为 zip...", "info");
  const zip = new JSZip();
  zip.file(txtName, txtContent);
  const mediaFolder = zip.folder("media");
  for (const base of usedMedia) {
    const file = mediaLib.get(base);
    if (file && mediaFolder) mediaFolder.file(base, file);
  }
  const blob = await zip.generateAsync({ type: "blob" });
  const zipName = `${sanitize(modelName || "anki")}-bundle.zip`;
  downloadBlob(blob, zipName);
  log(`已导出：${zipName}`, "ok");
  log(
    `解压后：\n  1) media/ 目录里的文件 → 拷到 Anki collection.media\n     (Mac: ~/Library/Application Support/Anki2/<profile>/collection.media/)\n  2) import.txt → Anki → 文件 → 导入…`,
    "info",
  );
}
