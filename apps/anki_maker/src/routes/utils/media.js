import fileToBase64 from "@zr/utils/File/fileToBase64.js";

const IMG_EXTS = ["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg"];
const AUD_EXTS = ["mp3", "wav", "ogg", "m4a", "flac", "aac", "wma"];

/**
 * 根据扩展名生成 Anki 媒体引用
 * @param {string} filename
 */
export function mediaRef(filename) {
  const ext = (filename.split(".").pop() || "").toLowerCase();
  if (IMG_EXTS.includes(ext)) return `<img src="${filename}">`;
  return `[sound:${filename}]`;
}

/**
 * 转义正则特殊字符
 * @param {string} s
 */
export function escapeReg(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * 把文本中出现的媒体文件名自动替换成 Anki 引用
 * @param {string} text
 * @param {readonly string[]} names 媒体库中的文件名列表
 * @param {Set<string>} usedSet 记录本次用到的文件名
 */
export function applyAutoMedia(text, names, usedSet) {
  let out = String(text ?? "");
  if (!out || !names.length) return out;
  // 从长到短处理，避免短文件名污染长文件名
  const sorted = [...names].sort((a, b) => b.length - a.length);
  for (const name of sorted) {
    if (!out.includes(name)) continue;
    // 已经是 Anki 引用 → 只记录，不重复替换
    const imgRe = new RegExp(`src\\s*=\\s*["']${escapeReg(name)}["']`, "i");
    const sndRe = new RegExp(`\\[sound:${escapeReg(name)}\\]`, "i");
    if (imgRe.test(out) || sndRe.test(out)) {
      usedSet.add(name);
      continue;
    }
    // 文件名边界：前后不能紧邻文件名字符（避免 a.jpg 命中 bba.jpg）
    const testRe = new RegExp(
      `(^|[^\\w\\u4e00-\\u9fa5.\\-])${escapeReg(name)}(?=$|[^\\w\\u4e00-\\u9fa5.\\-])`,
    );
    if (!testRe.test(out)) continue;
    const gRe = new RegExp(
      `(^|[^\\w\\u4e00-\\u9fa5.\\-])${escapeReg(name)}(?=$|[^\\w\\u4e00-\\u9fa5.\\-])`,
      "g",
    );
    out = out.replace(gRe, (m, p1) => p1 + mediaRef(name));
    usedSet.add(name);
  }
  return out;
}

/**
 * 从媒体库取文件并转 base64（按 basename 匹配）
 * @param {string} filename
 * @param {Map<string, File>} mediaLib
 * @returns {Promise<string | null>}
 */
export async function getMediaBase64(filename, mediaLib) {
  const base = (filename.split(/[\/\\]/).pop() ?? filename).trim();
  const file = mediaLib.get(base);
  if (!file) return null;
  return await fileToBase64(file);
}
