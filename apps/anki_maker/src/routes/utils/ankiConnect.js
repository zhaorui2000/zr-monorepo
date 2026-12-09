/**
 * AnkiConnect RPC 调用
 * @param {string} url AnkiConnect 地址
 * @param {string} action
 * @param {Record<string, any>} [params]
 */
export default async function ankiInvoke(url, action, params = {}) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, version: 6, params }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data.error !== null) throw new Error(data.error);
  return data.result;
}

/**
 * 扫描 Anki 中的模型（含字段）与牌组
 * @param {string} url
 * @returns {Promise<{ models: { name: string, fields: string[] }[], decks: string[] }>}
 */
export async function scanAnki(url) {
  const [modelNames, decks] = await Promise.all([
    ankiInvoke(url, "modelNames"),
    ankiInvoke(url, "deckNames"),
  ]);
  const models = [];
  for (const name of modelNames) {
    const fields = await ankiInvoke(url, "modelFieldNames", { modelName: name });
    models.push({ name, fields });
  }
  return { models, decks };
}
