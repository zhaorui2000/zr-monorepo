// 资源格拖拽转移的全局交互状态（模块级单例）。
// 用 Pointer Events 同时服务鼠标与 iPad 触摸；源是 CounterCell 中央的数字区，
// 目标是任意带 data-resource-key 的资源格。实际转移调用 store.transferResource。
import { canTransferResource, transferResource } from "../store/index.js";

export const dragState = $state({
  /** 是否已经越过位移阈值、真正进入拖拽态 */
  active: false,
  /** 本次手势的 pointerId */
  pointerId: /** @type {number | null} */ (null),
  fromKey: /** @type {string | null} */ (null),
  fromLabel: "",
  x: 0,
  y: 0,
  overKey: /** @type {string | null} */ (null),
  /** 当前悬停目标是否为合法转移路径（用于红/绿高亮） */
  overValid: false,
});

const ACTIVATE_DISTANCE = 10; // 超过 10px 才判定为拖拽，避免与点按混淆

let startX = 0;
let startY = 0;
let pendingKey = /** @type {string | null} */ (null);
let pendingLabel = "";

/**
 * 在资源数字区的 pointerdown 上调用，开始监听整窗移动/抬手。
 * @param {PointerEvent} event
 * @param {string} key 源资源格 key（如 p0.life / shared.void）
 * @param {string} label 浮动幽灵显示名
 */
export function beginResourceDrag(event, key, label) {
  if (event.button !== 0 && event.pointerType === "mouse") return;
  // 从手势起点阻止浏览器原生划词/文本拖拽：部分 iPad WebView 仅靠 CSS user-select
  // 仍会在移动过程中框选页面文字。数字手柄本身没有 click 语义，拦截 pointerdown 默认行为安全。
  event.preventDefault();
  pendingKey = key;
  pendingLabel = label;
  startX = event.clientX;
  startY = event.clientY;
  dragState.pointerId = event.pointerId;
  window.addEventListener("pointermove", handleMove, { passive: false });
  window.addEventListener("pointerup", handleUp, { once: true });
  window.addEventListener("pointercancel", handleCancel, { once: true });
}

/** @param {PointerEvent} event */
function handleMove(event) {
  if (dragState.pointerId !== null && event.pointerId !== dragState.pointerId) return;
  if (!dragState.active) {
    if (Math.hypot(event.clientX - startX, event.clientY - startY) < ACTIVATE_DISTANCE) {
      return;
    }
    dragState.active = true;
    dragState.fromKey = pendingKey;
    dragState.fromLabel = pendingLabel;
    // 清掉越过阈值前浏览器可能已经建立的原生选区（双保险，配合全页 user-select:none）
    window.getSelection?.()?.removeAllRanges?.();
  }
  // 阻止触摸滚动/缩放手势接管本次拖拽
  event.preventDefault();
  dragState.x = event.clientX;
  dragState.y = event.clientY;

  const targetEl = /** @type {Element | null} */ (
    document.elementFromPoint(event.clientX, event.clientY)
  )?.closest("[data-resource-key]");
  const key = targetEl?.getAttribute("data-resource-key") ?? null;
  if (key && key !== dragState.fromKey) {
    dragState.overKey = key;
    dragState.overValid = canTransferResource(/** @type {string} */ (dragState.fromKey), key);
  } else {
    dragState.overKey = null;
    dragState.overValid = false;
  }
}

/** @param {PointerEvent} event */
function handleUp(event) {
  window.removeEventListener("pointermove", handleMove);
  if (dragState.active && dragState.overKey && dragState.overValid && dragState.fromKey) {
    transferResource(dragState.fromKey, dragState.overKey);
  }
  resetGesture();
}

function handleCancel() {
  window.removeEventListener("pointermove", handleMove);
  resetGesture();
}

function resetGesture() {
  dragState.active = false;
  dragState.pointerId = null;
  dragState.fromKey = null;
  dragState.fromLabel = "";
  dragState.overKey = null;
  dragState.overValid = false;
  pendingKey = null;
  pendingLabel = "";
}
