<script>
  // 回合开始流程第 2 步「付与标记结算」的内联形态：
  // 渲染在 .center-board 旋转容器内部，随当前行动玩家自动朝向；不使用模态，
  // 结算期间双方玩家面板与全部资源步进器都保持可见、可操作（对方攻击减命、
  // 「纳」掉到距/装/气等其他区域时可直接调整）。
  import Icon from "@zr/ui/Icon";
  import {
    game,
    PLAYER_RESOURCES,
    SHARED_RESOURCES,
    CHERRY_TOTAL,
    changePlayerResource,
    changeSharedResource,
  } from "../store/index.js";
  import {
    flow,
    moveTokenToVoid,
    undoLastTokenMove,
    goToReshuffle,
    closeFlow,
    focusResultText,
  } from "./flowWizard.svelte.js";

  const distanceMeta = /** @type {NonNullable<ReturnType<typeof SHARED_RESOURCES.find>>} */ (
    SHARED_RESOURCES.find((r) => r.key === "distance")
  );

  const cherryTotal = $derived(
    $game.players.reduce((sum, p) => sum + p.life + p.equip + p.aura, 0) +
      $game.distance +
      $game.void,
  );

  /** @type {Record<string, string>} */
  const toneTextClass = {
    neutral: "text-base-content",
    primary: "text-primary",
    accent: "text-accent",
    warning: "text-warning",
    error: "text-error",
    info: "text-info",
  };
</script>

<div
  class="token-bar flex w-full flex-col gap-1.5 rounded-3xl border-2 border-primary/45 bg-base-100/90 p-2 shadow-md"
  data-token-bar
  data-step={flow.step}
>
  <!-- 第一行：步骤标识 + 超大「标记 → 虚」连点钮 + 虚总量 + 撤销 + 完成 + 关闭 -->
  <div class="flex items-stretch gap-1.5">
    <div
      class="flex w-[72px] shrink-0 flex-col justify-center rounded-2xl bg-primary/10 px-2 py-1 sm:w-[96px]"
    >
      <span
        class="text-[9px] font-black uppercase tracking-wider text-primary/70 sm:text-[10px]"
        >第 2 / 4 步</span
      >
      <span class="text-base font-black leading-tight text-primary sm:text-xl">付与结算</span>
    </div>

    <button
      type="button"
      class="token-move-btn flex h-12 min-w-0 flex-1 touch-manipulation items-center justify-center gap-1.5 rounded-2xl bg-primary px-2 text-lg font-black text-primary-content shadow-sm transition active:scale-[.98] enabled:hover:brightness-105 sm:h-14 sm:gap-2 sm:px-4 sm:text-2xl"
      aria-label="付与标记移入虚"
      onclick={moveTokenToVoid}
    >
      <Icon iconClass="icon-[material-symbols--token-rounded] text-2xl sm:text-3xl"></Icon>
      <span class="truncate">付与标记 → 虚</span>
      <span
        class="shrink-0 rounded-full bg-primary-content/25 px-1.5 py-0.5 text-sm leading-none sm:text-base"
        >+1</span
      >
    </button>

    <div
      class="flex w-[58px] shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-secondary/40 bg-secondary/10 px-1 py-1 sm:w-[92px]"
    >
      <span class="text-[10px] font-black leading-none text-secondary sm:text-xs">虚</span>
      <b
        class="text-2xl font-black tabular-nums leading-tight text-secondary sm:text-4xl"
        data-token-void-value>{$game.void}</b
      >
      {#if flow.movedCount > 0}
        <span
          class="rounded-full bg-success px-1.5 text-[10px] font-black leading-tight text-success-content sm:text-xs"
          data-token-moved-total
          >本次 +{flow.movedCount}</span
        >
      {/if}
    </div>

    <button
      type="button"
      class="token-undo-btn flex w-[50px] shrink-0 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-2xl border-2 border-base-300 bg-base-100 px-1 text-[11px] font-black opacity-80 transition active:scale-95 enabled:hover:opacity-100 disabled:opacity-30 sm:w-[82px] sm:text-sm"
      aria-label="撤销上一个付与标记移入"
      disabled={flow.movedCount === 0}
      onclick={undoLastTokenMove}
    >
      <Icon iconClass="icon-[material-symbols--undo-rounded] text-xl sm:text-2xl"></Icon>
      撤销
    </button>

    <button
      type="button"
      class="token-done-btn flex h-12 w-[84px] shrink-0 touch-manipulation flex-col items-center justify-center rounded-2xl bg-success px-2 text-sm font-black leading-tight text-success-content shadow-sm transition active:scale-[.98] enabled:hover:brightness-105 sm:h-14 sm:w-auto sm:flex-row sm:gap-1.5 sm:px-5 sm:text-xl"
      onclick={goToReshuffle}
    >
      完成
      <Icon
        iconClass="icon-[material-symbols--arrow-forward-rounded] text-xl sm:text-3xl"
      ></Icon>
    </button>

    <button
      type="button"
      class="token-close-btn grid w-8 shrink-0 touch-manipulation place-items-center self-start rounded-xl py-1 text-base-content/45 transition hover:bg-base-200 hover:text-base-content sm:w-10"
      aria-label="关闭付与结算条"
      title="关闭（稍后可点中央「回合流程」重开）"
      onclick={closeFlow}
    >
      <Icon iconClass="icon-[material-symbols--close-rounded] text-xl sm:text-2xl"></Icon>
    </button>
  </div>

  <!-- 反馈/提示行：集中步结果延续展示 + 操作说明 + 回合上下文 -->
  <div
    class="flex min-h-[16px] items-center gap-2 px-0.5 text-[10px] font-bold leading-tight sm:text-xs"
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
      标记落到哪个区，就用下方对应步进器直接调整（如「距」）；误点移入虚可撤销。
    </span>
    <span class="hidden shrink-0 tabular-nums opacity-70 md:inline">
      第 {$game.turnCount} 回合 · 玩家 {$game.activePlayer + 1} 行动 · 樱花 {cherryTotal}/{CHERRY_TOTAL}
    </span>
  </div>

  <!-- 第二行：双方 命/装/气/集 ＋ 共享距 的紧凑快捷步进（不分玩家清点，仅按座位分组） -->
  <div class="grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-9">
    {#each [0, 1] as seat (seat)}
      {#each PLAYER_RESOURCES as meta (meta.key)}
        {@const value = $game.players[seat][meta.key]}
        <div
          class="flex flex-col items-center gap-0.5 rounded-xl border-2 border-base-300/70 bg-base-100/90 px-0.5 py-0.5 sm:py-1"
          data-token-resource="p{seat}.{meta.key}"
        >
          <span
            class="flex items-baseline gap-0.5 text-[10px] font-black leading-none opacity-75 sm:text-[11px]"
          >
            <span class="text-[8px] opacity-60 sm:text-[9px]">P{seat + 1}</span>{meta.label}
          </span>
          <div class="flex items-center gap-0.5">
            <button
              type="button"
              class="mini-step grid h-7 w-7 touch-manipulation place-items-center rounded-lg border border-base-300 bg-base-100 text-base font-black leading-none shadow-sm transition active:scale-90 disabled:opacity-30 sm:h-8 sm:w-8 sm:text-lg"
              aria-label="结算 玩家{seat + 1} {meta.fullLabel}减一"
              disabled={value <= 0}
              onclick={() => changePlayerResource(seat, meta.key, -1)}
            >
              −
            </button>
            <b
              class="min-w-[1.5em] text-center text-lg font-black tabular-nums leading-none sm:text-xl {toneTextClass[
                meta.tone
              ] ?? toneTextClass.neutral}"
              data-token-value>{value}</b
            >
            <button
              type="button"
              class="mini-step grid h-7 w-7 touch-manipulation place-items-center rounded-lg border border-base-300 bg-base-100 text-base font-black leading-none shadow-sm transition active:scale-90 disabled:opacity-30 sm:h-8 sm:w-8 sm:text-lg"
              aria-label="结算 玩家{seat + 1} {meta.fullLabel}加一"
              disabled={value >= meta.max}
              onclick={() => changePlayerResource(seat, meta.key, 1)}
            >
              +
            </button>
          </div>
        </div>
      {/each}
    {/each}

    <!-- 共享：距（付与的「纳」有时会直接落到距等区域） -->
    <div
      class="flex flex-col items-center gap-0.5 rounded-xl border-2 border-info/40 bg-info/5 px-0.5 py-0.5 sm:py-1"
      data-token-resource="shared.distance"
    >
      <span
        class="flex items-baseline gap-0.5 text-[10px] font-black leading-none text-info/80 sm:text-[11px]"
      >
        <span class="text-[8px] opacity-60 sm:text-[9px]">共享</span>{distanceMeta.label}
      </span>
      <div class="flex items-center gap-0.5">
        <button
          type="button"
          class="mini-step grid h-7 w-7 touch-manipulation place-items-center rounded-lg border border-base-300 bg-base-100 text-base font-black leading-none shadow-sm transition active:scale-90 disabled:opacity-30 sm:h-8 sm:w-8 sm:text-lg"
          aria-label="结算 {distanceMeta.fullLabel}减一"
          disabled={$game.distance <= 0}
          onclick={() => changeSharedResource("distance", -1)}
        >
          −
        </button>
        <b
          class="min-w-[1.5em] text-center text-lg font-black tabular-nums leading-none text-info sm:text-xl"
          data-token-value>{$game.distance}</b
        >
        <button
          type="button"
          class="mini-step grid h-7 w-7 touch-manipulation place-items-center rounded-lg border border-base-300 bg-base-100 text-base font-black leading-none shadow-sm transition active:scale-90 disabled:opacity-30 sm:h-8 sm:w-8 sm:text-lg"
          aria-label="结算 {distanceMeta.fullLabel}加一"
          disabled={$game.distance >= distanceMeta.max}
          onclick={() => changeSharedResource("distance", 1)}
        >
          +
        </button>
      </div>
    </div>
  </div>
</div>
