import { atom, computed } from "nanostores";
import { persistentAtom } from "@nanostores/persistent";

// --------------------- [ 连接配置 ] ---------------------
export const ankiUrl = persistentAtom(
  "ankiMaker-ankiUrl",
  "http://localhost:8765",
  { encode: String, decode: String },
);
export const online = atom(false);
export const ankiVersion = atom(0);

// --------------------- [ 模型 & 牌组 ] ---------------------
export const models = atom(
  /** @type {{ name: string, fields: string[] }[]} */ ([]),
);
export const decks = atom(/** @type {string[]} */ ([]));
/** 在线模式选中的模型名（持久化，下次打开恢复） */
export const selModel = persistentAtom("ankiMaker-selModel", "", {
  encode: String,
  decode: String,
});
/** 在线模式选中的默认牌组（持久化，下次打开恢复） */
export const selDeck = persistentAtom("ankiMaker-selDeck", "", {
  encode: String,
  decode: String,
});

// 离线配置（持久化）
export const offModel = persistentAtom("ankiMaker-offModel", "", {
  encode: String,
  decode: String,
});
export const offFieldsText = persistentAtom("ankiMaker-offFieldsText", "", {
  encode: String,
  decode: String,
});
export const offDeck = persistentAtom("ankiMaker-offDeck", "", {
  encode: String,
  decode: String,
});

// --------------------- [ 卡片数据 ] ---------------------
/**
 * 当前生效字段：在线=所选模型字段，离线=手动填写的字段名
 */
export const fields = computed(
  [online, models, selModel, offFieldsText],
  (online, models, selModel, offFieldsText) =>
    online
      ? (models.find((m) => m.name === selModel)?.fields ?? [])
      : offFieldsText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
);

/** 当前生效模型名（用于导出文件名 / 导入 txt 的 model 列） */
export const modelName = computed(
  [online, selModel, offModel],
  (online, selModel, offModel) =>
    online ? selModel : offModel.trim() || "Generic",
);

/** 当前生效默认牌组 */
export const deckName = computed(
  [online, selDeck, offDeck],
  (online, selDeck, offDeck) =>
    online ? selDeck || "未分类" : offDeck.trim() || "未分类",
);

/** 标记为附件字段的字段名（持久化，下次打开恢复） */
export const mediaFields = persistentAtom(
  "ankiMaker-mediaFields",
  /** @type {Set<string>} */ (new Set()),
  {
    encode: (v) => JSON.stringify([...v]),
    decode: (s) => {
      try {
        const arr = JSON.parse(s);
        return new Set(
          Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [],
        );
      } catch {
        return new Set();
      }
    },
  },
);
/** 解析后的数据行 */
export const rows = atom(/** @type {Record<string, string>[]} */ ([]));
/** 待编辑行：预览「编辑」送入手动录入页的数据（seq 区分连续编辑） */
export const editRequest = atom(
  /** @type {{ row: Record<string, string>, seq: number } | null} */ (null),
);
let editSeq = 0;
/**
 * 请求编辑一行：数据送入手动录入页
 * @param {Record<string, string>} row
 */
export function requestEdit(row) {
  editRequest.set({ row, seq: ++editSeq });
}
/** 最近一次数据来源文件名 */
export const fileName = atom("");
/** 媒体库：文件名 -> File */
export const mediaLib = atom(/** @type {Map<string, File>} */ (new Map()));

// --------------------- [ 日志 ] ---------------------
export const logs = atom(
  /** @type {{ msg: string, level: "info" | "ok" | "warn" | "err" }[]} */ ([]),
);

/**
 * 追加一条日志
 * @param {string} msg
 * @param {"info" | "ok" | "warn" | "err"} [level]
 */
export function log(msg, level = "info") {
  logs.set([...logs.get(), { msg, level }]);
}
