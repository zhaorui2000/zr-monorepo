import ankiInvoke, { scanAnki } from "./ankiConnect.js";
import {
  ankiUrl,
  models,
  decks,
  selModel,
  selDeck,
  online,
  ankiVersion,
  log,
} from "../store/index.js";

/**
 * 检测 AnkiConnect 连接，成功则同步模型与牌组到 store
 * @returns {Promise<boolean>} 是否连接成功
 */
export async function testConnection() {
  try {
    const version = await ankiInvoke(ankiUrl.get(), "version");
    online.set(true);
    ankiVersion.set(version);
    await syncModels();
    log(`AnkiConnect 连接成功，版本 ${version}`, "ok");
    return true;
  } catch (e) {
    online.set(false);
    log(`连接失败：${/** @type {Error} */ (e).message}`, "warn");
    return false;
  }
}

/** 扫描 Anki 中的模型与牌组并写入 store */
export async function syncModels() {
  const { models: nextModels, decks: nextDecks } = await scanAnki(ankiUrl.get());
  models.set(nextModels);
  decks.set(nextDecks);
  // 保持已有选择，否则默认选第一个
  if (!nextModels.some((m) => m.name === selModel.get()) && nextModels.length) {
    selModel.set(nextModels[0].name);
  }
  if (!nextDecks.includes(selDeck.get()) && nextDecks.length) {
    selDeck.set(nextDecks[0]);
  }
  log(`扫描到 ${nextModels.length} 个模型，${nextDecks.length} 个牌组`, "info");
}
