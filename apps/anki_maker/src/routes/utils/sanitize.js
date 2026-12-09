/**
 * 清洗出可用于文件名的字符串
 * @param {string} s
 */
export default function sanitize(s) {
  return String(s)
    .replace(/[^\w一-龥-]+/g, "_")
    .slice(0, 40);
}
