/**
 * 解析 Excel / CSV 文件内容为数据行
 * @param {ArrayBuffer} buffer
 * @returns {Promise<Record<string, string>[]>}
 */
export default async function parseExcel(buffer) {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(new Uint8Array(buffer), { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });
  return rows.map((r) => {
    /** @type {Record<string, string>} */
    const obj = {};
    for (const k of Object.keys(r)) obj[k.trim()] = r[k];
    return obj;
  });
}
