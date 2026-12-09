/**
 * 检查导入数据的字段名与当前模型字段的对齐情况
 * @param {readonly string[]} fields 模型字段
 * @param {readonly Record<string, string>[]} rows 导入的数据行
 * @returns {{ matched: number, total: number, missing: string[], extra: string[] }}
 */
export default function fieldAlign(fields, rows) {
  const allKeys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return {
    matched: fields.filter((f) => allKeys.includes(f)).length,
    total: fields.length,
    missing: fields.filter((f) => !allKeys.includes(f)),
    extra: allKeys.filter((k) => !fields.includes(k) && k !== "牌组"),
  };
}
