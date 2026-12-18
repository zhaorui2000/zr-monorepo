import fileToBase64 from "@zr/utils/File/fileToBase64.js";

const IMG_EXTS = ["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg"];
const AUD_EXTS = ["mp3", "wav", "ogg", "m4a", "flac", "aac", "wma"];
const MEDIA_EXTS = new Set([...IMG_EXTS, ...AUD_EXTS]);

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
 * 判断字符是否属于旧规则覆盖的中文区间
 * @param {string} char
 */
function isCjkChar(char) {
  return /[\u4e00-\u9fa5]/.test(char);
}

/**
 * 构造媒体文件名匹配正则。
 * ASCII 文件名紧邻中文时，中文是自然边界（如“旋转q2_sol_img1.png，”）；
 * 只有文件名自身以中文开头/结尾时，才把相邻中文视为潜在文件名的一部分，避免误伤。
 * @param {string} name
 * @param {boolean} global
 */
function buildMediaNameRegExp(name, global = false) {
  const first = Array.from(name)[0] ?? "";
  const last = Array.from(name).at(-1) ?? "";
  const leftInvalid = isCjkChar(first) ? "\\w\\u4e00-\\u9fa5.\\-" : "\\w.\\-";
  const rightInvalid = isCjkChar(last) ? "\\w\\u4e00-\\u9fa5.\\-" : "\\w.\\-";
  const flags = global ? "g" : "";
  return new RegExp(
    `(^|[^${leftInvalid}])${escapeReg(name)}(?=$|[^${rightInvalid}])`,
    flags,
  );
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
    // 文件名边界：前后不能紧邻 ASCII 文件名字符（避免 a.jpg 命中 bba.jpg）
    if (!buildMediaNameRegExp(name).test(out)) continue;
    out = out.replace(
      buildMediaNameRegExp(name, true),
      (m, p1) => p1 + mediaRef(name),
    );
    usedSet.add(name);
  }
  return out;
}

/**
 * 清洗媒体文件名：去掉零宽字符/BOM/不间断空格、首尾引号，取 basename
 * （数据来源常混入肉眼不可见的字符，直接精确匹配会漏）
 * @param {string} s
 */
export function normalizeMediaName(s) {
  let v = String(s ?? "")
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, "")
    .trim();
  v = v
    .replace(/^[\"'`“”‘’「」『』]+/, "")
    .replace(/[\"'`“”‘’「」『』]+$/, "")
    .trim();
  return (v.split(/[\/\\]/).pop() ?? v).trim();
}

/**
 * 是否是已知媒体扩展名的文件名
 * @param {string} name
 */
export function isMediaName(name) {
  return MEDIA_EXTS.has((name.split(".").pop() || "").toLowerCase());
}

/**
 * 在媒体库中查找文件：精确匹配优先，其次忽略大小写
 * @param {string} name 已清洗的文件名
 * @param {Map<string, File>} mediaLib
 * @returns {string | null} 命中的媒体库键名（用它取文件/生成引用）
 */
export function resolveMediaName(name, mediaLib) {
  if (!name) return null;
  if (mediaLib.has(name)) return name;
  const lower = name.toLowerCase();
  for (const k of mediaLib.keys()) {
    if (k.toLowerCase() === lower) return k;
  }
  return null;
}

/**
 * 从媒体库取文件并转 base64（清洗后按 basename 匹配，忽略大小写）
 * @param {string} filename
 * @param {Map<string, File>} mediaLib
 * @returns {Promise<string | null>}
 */
export async function getMediaBase64(filename, mediaLib) {
  const key = resolveMediaName(normalizeMediaName(filename), mediaLib);
  if (!key) return null;
  return await fileToBase64(/** @type {File} */ (mediaLib.get(key)));
}
