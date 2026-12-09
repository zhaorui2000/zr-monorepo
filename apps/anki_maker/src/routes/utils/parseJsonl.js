/**
 * 解析 JSONL 文本（每行一个 JSON 对象；也兼容 JSON 数组）
 * @param {string} text
 * @returns {{ rows: Record<string, string>[], errors: string[] }}
 */
export default function parseJsonl(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { rows: [], errors: [] };

  // 兼容写成 JSON 数组的情况
  const firstNonComment =
    lines.find((l) => !l.startsWith("//") && !l.startsWith("#")) || "";
  if (firstNonComment.startsWith("[")) {
    try {
      const arr = JSON.parse(text);
      if (Array.isArray(arr)) {
        return {
          rows: arr.map((obj) => normalizeRow(obj)),
          errors: [],
        };
      }
    } catch {
      // 继续按 JSONL 逐行解析
    }
  }

  /** @type {Record<string, string>[]} */
  const rows = [];
  /** @type {string[]} */
  const errors = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("//") || line.startsWith("#")) continue;
    try {
      const obj = JSON.parse(line);
      if (typeof obj !== "object" || Array.isArray(obj)) {
        errors.push(`第${i + 1}行不是 JSON 对象`);
        continue;
      }
      rows.push(normalizeRow(obj));
    } catch (err) {
      errors.push(
        `第${i + 1}行解析失败：${/** @type {Error} */ (err).message}（${line.slice(0, 40)}...）`,
      );
    }
  }
  return { rows, errors };
}

/**
 * 字段值统一为字符串，key 去掉首尾空格
 * @param {Record<string, any>} obj
 */
function normalizeRow(obj) {
  /** @type {Record<string, string>} */
  const o = {};
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    o[k.trim()] = v === null || v === undefined ? "" : String(v);
  }
  return o;
}
