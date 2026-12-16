<script>
  // 回合开始流程第 2 步「付与标记结算」的内联形态：
  // 渲染在 .center-board 旋转容器内部、中央「距/操作/虚」原数值行的上方，
  // 随当前行动玩家自动朝向；不使用模态。
  // 这里只保留「付与标记 → 虚」的统一连点流水（含撤销/完成）；
  // 结算期间全部原始计数器（双方 命/装/气/集、共享 距/虚）都在原位可直接点按，
  // 不再在条内重复放一堆步进框。
  import Icon from "@zr/ui/Icon";
  import { game, CHERRY_TOTAL } from "../store/index.js";
  import {
    flow,
    moveTokenToVoid,
    undoLastTokenMove,
    goToReshuffle,
    closeFlow,
    focusResultText,
  } from "./flowWizard.svelte.js";

  const cherryTotal = $derived(
    $game.players.reduce((sum, p) => sum + p.life + p.equip + p.aura, 0) +
      $game.distance +
      $game.void,
  );
</script>

<div
  class="token-bar flex w-full flex-col gap-1 rounded-2xl border-2 border-primary/45 bg-base-100/90 px-2 py-1.5 shadow-md"
  data-token-bar
  data-step={flow.step}
>
  <!-- 唯一主行：步骤标识 + 超大「标记 → 虚」连点钮 + 虚总量/本次净增 + 撤销 + 完成 + 关闭 -->
  <div class="flex items-stretch gap-1.5">
    <div
      class="flex w-[64px] shrink-0 flex-col justify-center rounded-xl bg-primary/10 px-1.5 py-0.5 sm:w-[84px] sm:px-2"
    >
      <span
        class="text-[9px] font-black uppercase tracking-wider text-primary/70 sm:text-[10px]"
        >第 2 / 4 步</span
      >
      <span class="text-sm font-black leading-tight text-primary sm:text-lg">付与结算</span>
    </div>

    <button
      type="button"
      class="token-move-btn flex h-11 min-w-0 flex-1 touch-manipulation select-none items-center justify-center gap-1.5 rounded-xl bg-primary px-2 text-base font-black text-primary-content shadow-sm transition active:scale-[.98] enabled:hover:brightness-105 sm:h-12 sm:gap-2 sm:px-4 sm:text-xl"
      aria-label="付与标记移入虚"
      onclick={moveTokenToVoid}
    >
      <Icon iconClass="icon-[material-symbols--token-rounded] text-xl sm:text-2xl"></Icon>
      <span class="truncate">付与标记 → 虚</span>
      <span
        class="shrink-0 rounded-full bg-primary-content/25 px-1.5 py-0.5 text-xs leading-none sm:text-sm"
        >+1</span
      >
    </button>

    <div
      class="flex w-[52px] shrink-0 flex-col items-center justify-center rounded-xl border-2 border-secondary/40 bg-secondary/10 px-1 py-0.5 sm:w-[72px]"
    >
      <span class="text-[10px] font-black leading-none text-secondary">虚</span>
      <b
        class="text-xl font-black tabular-nums leading-tight text-secondary sm:text-3xl"
        data-token-void-value>{$game.void}</b
      >
      {#if flow.movedCount > 0}
        <span
          class="rounded-full bg-success px-1.5 text-[9px] font-black leading-tight text-success-content sm:text-[10px]"
          data-token-moved-total
          >本次 +{flow.movedCount}</span
        >
      {/if}
    </div>

    <button
      type="button"
      class="token-undo-btn flex w-[46px] shrink-0 touch-manipulation select-none flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-base-300 bg-base-100 px-1 text-[11px] font-black opacity-80 transition active:scale-95 enabled:hover:opacity-100 disabled:opacity-30 sm:w-[68px] sm:text-sm"
      aria-label="撤销上一个付与标记移入"
      disabled={flow.movedCount === 0}
      onclick={undoLastTokenMove}
    >
      <Icon iconClass="icon-[material-symbols--undo-rounded] text-lg sm:text-2xl"></Icon>
      撤销
    </button>

    <button
      type="button"
      class="token-done-btn flex h-11 w-[72px] shrink-0 touch-manipulation select-none flex-col items-center justify-center rounded-xl bg-success px-2 text-sm font-black leading-tight text-success-content shadow-sm transition active:scale-[.98] enabled:hover:brightness-105 sm:h-12 sm:w-auto sm:flex-row sm:gap-1.5 sm:px-5 sm:text-lg"
      onclick={goToReshuffle}
    >
      完成
      <Icon
        iconClass="icon-[material-symbols--arrow-forward-rounded] text-xl sm:text-2xl"
      ></Icon>
    </button>

    <button
      type="button"
      class="token-close-btn grid w-7 shrink-0 touch-manipulation select-none place-items-center self-start rounded-lg py-0.5 text-base-content/45 transition hover:bg-base-200 hover:text-base-content sm:w-9"
      aria-label="关闭付与结算条"
      title="关闭（稍后可点中央「回合流程」重开）"
      onclick={closeFlow}
    >
      <Icon iconClass="icon-[material-symbols--close-rounded] text-lg sm:text-2xl"></Icon>
    </button>
  </div>

  <!-- 反馈/提示行：集中步结果延续展示 + 操作说明 + 回合上下文（单行截断，不占纵向高度） -->
  <div
    class="flex min-h-[14px] items-center gap-2 px-0.5 text-[10px] font-bold leading-tight sm:text-[11px]"
  >
    {#if flow.lastResultKind}
      <span
        class="shrink-0 rounded-full bg-success/15 px-2 py-0.5 text-success"
        data-focus-result={flow.lastResultKind}
      >
        ✓ {focusResultText(flow.lastResultKind)}
      </span>
    {/if}
    <span class="min-w-0 flex-1 truncate opacity-65">
      直接在棋盘原数值上调整（双方命/装/气/集、距、虚）；误点移入虚可撤销。
    </span>
    <span class="hidden shrink-0 tabular-nums opacity-70 xl:inline">
      第 {$game.turnCount} 回合 · 玩家 {$game.activePlayer + 1} 行动 · 樱花 {cherryTotal}/{CHERRY_TOTAL}
    </span>
  </div>
</div>
