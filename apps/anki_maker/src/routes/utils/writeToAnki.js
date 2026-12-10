import ankiInvoke from "./ankiConnect.js";
import {
  applyAutoMedia,
  getMediaBase64,
  isMediaName,
  mediaRef,
  normalizeMediaName,
  resolveMediaName,
} from "./media.js";

/**
 * 将数据行在线写入 Anki（自动建牌组、上传媒体、逐行 addNote）
 * @param {{
 *   url: string,
 *   modelName: string,
 *   fields: readonly string[],
 *   rows: readonly Record<string, string>[],
 *   mediaFields: Set<string>,
 *   mediaLib: Map<string, File>,
 *   defaultDeck: string,
 *   decks: readonly string[],
 *   log: (msg: string, level?: "info" | "ok" | "warn" | "err") => void,
 * }} opts
 * @returns {Promise<{ ok: number, fail: number, createdDecks: string[] }>}
 */
export default async function writeToAnki({
  url,
  modelName,
  fields,
  rows,
  mediaFields,
  mediaLib,
  defaultDeck,
  decks,
  log,
}) {
  // 收集用到的牌组，自动创建不存在的
  const existingDecks = new Set(decks);
  /** @type {string[]} */
  const createdDecks = [];
  /** @type {Set<string>} */
  const usedDecks = new Set();
  for (const row of rows) {
    const d = (row["牌组"] && String(row["牌组"]).trim()) || defaultDeck;
    if (d) usedDecks.add(d);
  }
  for (const d of usedDecks) {
    if (existingDecks.has(d)) continue;
    try {
      await ankiInvoke(url, "createDeck", { deck: d });
      createdDecks.push(d);
      existingDecks.add(d);
      log(`已自动创建牌组：${d}`, "ok");
    } catch (e) {
      log(`创建牌组「${d}」失败：${/** @type {Error} */ (e).message}`, "warn");
    }
  }

  let ok = 0;
  let fail = 0;
  /** @type {Set<string>} */
  const uploaded = new Set();
  /** @type {Set<string>} */
  const warnedMedia = new Set();

  for (let idx = 0; idx < rows.length; idx++) {
    const row = rows[idx];
    const no = idx + 1;
    try {
      /** @type {Record<string, string>} */
      const noteFields = {};
      for (const f of fields) noteFields[f] = String(row[f] ?? "").trim();

      /** @type {{ filename: string, data: string }[]} */
      const mediaToStore = [];

      // ① 勾选的附件字段（Excel 场景）
      for (const f of mediaFields) {
        const raw = (noteFields[f] || "").trim();
        if (!raw) continue;
        const name = normalizeMediaName(raw);
        const key = resolveMediaName(name, mediaLib);
        if (key) {
          if (!uploaded.has(key)) {
            const b64 = await getMediaBase64(key, mediaLib);
            if (b64) mediaToStore.push({ filename: key, data: b64 });
          }
          noteFields[f] = mediaRef(key);
          continue;
        }
        // 值不是媒体文件名（如选项字母“C”、纯文本）→ 保留原文，交给②自动识别
        if (!isMediaName(name) || /\s/.test(name)) continue;
        if (!warnedMedia.has(name)) {
          log(
            `字段[${f}]的媒体 "${raw}" 未找到，请先在左侧上传该文件，暂跳过`,
            "warn",
          );
          warnedMedia.add(name);
        }
      }

      // ② 自动识别字段里出现的媒体文件名（手动录入场景，无需勾选）
      /** @type {Set<string>} */
      const usedHere = new Set();
      for (const f of fields) {
        noteFields[f] = applyAutoMedia(
          noteFields[f],
          [...mediaLib.keys()],
          usedHere,
        );
      }
      for (const name of usedHere) {
        if (uploaded.has(name)) continue;
        const b64 = await getMediaBase64(name, mediaLib);
        if (b64) {
          mediaToStore.push({ filename: name, data: b64 });
        } else if (!warnedMedia.has(name)) {
          log(`图片「${name}」未在左侧附件列表中找到，字段里保留原始文字`, "warn");
          warnedMedia.add(name);
        }
      }

      // 上传媒体（跨行去重）
      for (const m of mediaToStore) {
        if (uploaded.has(m.filename)) continue;
        uploaded.add(m.filename);
        await ankiInvoke(url, "storeMediaFile", {
          filename: m.filename,
          data: m.data,
        });
      }

      const deck = (row["牌组"] && String(row["牌组"]).trim()) || defaultDeck;
      if (!deck) {
        fail++;
        log(`第${no}行：没有指定牌组`, "err");
        continue;
      }

      const r = await ankiInvoke(url, "addNote", {
        note: {
          modelName,
          deckName: deck,
          fields: noteFields,
          options: { allowDuplicate: false, duplicateScope: "deck" },
        },
      });
      if (r === false) {
        fail++;
        log(`第${no}行：Anki 返回 false（可能是重复卡）`, "err");
      } else {
        ok++;
      }
    } catch (e) {
      fail++;
      log(`第${no}行：${/** @type {Error} */ (e).message}`, "err");
    }
    if (no % 50 === 0) log(`… 已处理 ${no} / ${rows.length}`, "info");
  }

  log(`完成：成功 ${ok}，失败 ${fail}`, fail ? "err" : "ok");
  return { ok, fail, createdDecks };
}
