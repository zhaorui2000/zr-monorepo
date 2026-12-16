// 回合开始流程向导的跨组件响应式状态（模块级单例）。
// 第 0/2/3 步由 TurnFlowModal 以弹窗呈现；第 1 步「付与标记结算」改为
// TokenSettlementBar 内联在中央操作行，弹窗在该步整体让位，避免遮挡命/距/虚等数值与操作。
// 权威资源值仍只存于 store；movedCount 仅用于本次清点反馈与撤销流水。
import {
  game,
  FOCUS_MAX,
  gainConcentration,
  changeSharedResource,
  changePlayerResource,
} from "../store/index.js";

export const flow = $state({
  /** 向导是否处于打开流程（付与步时弹窗关闭但流程仍在进行） */
  open: false,
  /** 回合流程弹窗（集中/重铸/抽牌三步）的显隐，直接 bind 给 Model；付与步为 false */
  modalOpen: false,
  /** 0 集中 / 1 付与（内联结算条）/ 2 重铸 / 3 抽牌（末步） */
  step: 0,
  /** 集中步结算结果，用于在后续步骤展示完成反馈 */
  lastResultKind: /** @type {null | "gained" | "fear-cleared" | "capped" | "already"} */ (null),
  /** 本次打开向导后成功移入虚的标记数（不再区分玩家） */
  movedCount: 0,
});

/**
 * 打开向导。按 store 中的幂等标记决定起点：
 * 本回合集中步若已结算（含面板按钮/上次向导），直接落到付与步（内联条，不弹窗）。
 */
export function openFlow() {
  const s = game.get();
  const done = s.focusResolvedTurns[s.activePlayer] === s.turnCount;
  flow.open = true;
  flow.step = done ? 1 : 0;
  flow.modalOpen = !done;
  flow.lastResultKind = done ? "already" : null;
  flow.movedCount = 0;
}

/** 完成/取消：关闭流程与弹窗并复位到第一步（下次打开由 openFlow 重新判定起点） */
export function closeFlow() {
  flow.open = false;
  flow.modalOpen = false;
  flow.step = 0;
  flow.lastResultKind = null;
  flow.movedCount = 0;
}

/** 付与结算条「完成」：进入重铸步并重新打开弹窗 */
export function goToReshuffle() {
  flow.step = 2;
  flow.modalOpen = true;
}

/** 第 1 步：实际结算集中力，完成后收起弹窗、进入内联付与结算条 */
export function handleGainFocus() {
  flow.lastResultKind = gainConcentration(game.get().activePlayer);
  flow.step = 1;
  flow.modalOpen = false;
}

/**
 * 付与步：把 1 个付与标记移入虚（不分玩家）。
 * 虚达到上限时 store 返回 false，本地计数不增加（权威值以 store 为准）。
 */
export function moveTokenToVoid() {
  if (changeSharedResource("void", 1)) flow.movedCount += 1;
}

/** 撤销最近一次移入：虚 −1 并回退本次计数 */
export function undoLastTokenMove() {
  if (flow.movedCount === 0) return;
  if (changeSharedResource("void", -1)) flow.movedCount -= 1;
}

/**
 * 重铸步：选择是否付出 1 命重铸，随后进入抽牌步。
 * @param {boolean} withLifeCost
 */
export function handleReshuffle(withLifeCost) {
  if (withLifeCost) changePlayerResource(game.get().activePlayer, "life", -1);
  flow.step = 3;
}

/**
 * 集中结果的中文反馈文案。
 * @param {null | "gained" | "fear-cleared" | "capped" | "already"} kind
 * @returns {string}
 */
export function focusResultText(kind) {
  const seat = game.get().activePlayer;
  if (kind === "gained") {
    return `集中力 +1，当前为 ${game.get().players[seat].focus}/${FOCUS_MAX}`;
  }
  if (kind === "fear-cleared") return "畏缩已解除（按规则本回合不获得集中力）";
  if (kind === "capped") return `集中力已满 ${FOCUS_MAX} 点，本次未增加`;
  if (kind === "already") return "本回合集中力已结算，无需重复获得";
  return "";
}
