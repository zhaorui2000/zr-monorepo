<script>
  import Button from "@zr/ui/Button";
  import Icon from "@zr/ui/Icon";
  import CounterCell from "./CounterCell.svelte";
  import ResetModal from "./ResetModal.svelte";
  import TurnFlowModal from "./TurnFlowModal.svelte";
  import TokenSettlementBar from "./TokenSettlementBar.svelte";
  import { flow, openFlow } from "./flowWizard.svelte.js";
  import {
    game,
    history,
    SHARED_RESOURCES,
    CHERRY_TOTAL,
    changeSharedResource,
    changeCloseDistance,
    switchActivePlayer,
    undo,
  } from "../store/index.js";

  /** @type {{ resetOpen?: boolean }} */
  let { resetOpen = $bindable(false) } = $props();

  const cherryTotal = $derived(
    $game.players.reduce((sum, p) => sum + p.life + p.equip + p.aura, 0) +
      $game.distance +
      $game.void,
  );
  const isClose = $derived($game.distance <= $game.closeDistance);
  const nextSeat = $derived($game.activePlayer === 0 ? 1 : 0);
  /** 当前行动玩家是否已进入自己的第 2 个及以后回合（第 1 回合按官方规则无开始阶段） */
  const hasStartPhase = $derived($game.turnsPlayed[$game.activePlayer] > 1);

  /**
   * 切换回合。仅当切换后的行动玩家不是第一次行动（个人回合序号 > 1）时，
   * 才逐个弹出回合开始流程向导；前两个全局回合（双方各自的第 1 回合）完全不弹。
   */
  function handleSwitchTurn() {
    switchActivePlayer();
    const s = game.get();
    if (s.turnsPlayed[s.activePlayer] > 1) openFlow();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="center-board flex flex-wrap items-stretch justify-center gap-2 rounded-3xl border border-base-300/60 bg-base-200/70 p-2 shadow-sm [&_button]:touch-manipulation [&_button]:select-none sm:gap-3 sm:p-3"
  class:is-facing-top={$game.activePlayer === 1}
  data-active-seat={$game.activePlayer}
  oncontextmenu={(event) => event.preventDefault()}
>
  {#if flow.open && flow.step === 1}
    <!-- 付与结算步：顶部插入精简内联条；下方「距 / 全局操作 / 虚」原数值行保持不变，
         结算时可直接点原计数器（条在旋转容器内，朝向自动跟随当前玩家） -->
    <TokenSettlementBar />
  {/if}

  <!-- 共享：距 -->
  <div class="w-[46%] min-w-[150px] max-w-[230px] flex-1 sm:w-auto">
    {#each SHARED_RESOURCES.filter((r) => r.key === "distance") as meta (meta.key)}
      <CounterCell
        label={meta.label}
        fullLabel={isClose ? "近身距离" : meta.fullLabel}
        tone={meta.tone}
        value={$game.distance}
        min={0}
        max={meta.max}
        resourceKey="shared.distance"
        accessibleLabel="双方距离"
        onstep={(delta) => changeSharedResource("distance", delta)}
      />
    {/each}
  </div>

  <!-- 中央全局操作 -->
  <div
    class="flex min-w-[240px] flex-1 flex-col items-center justify-center gap-1.5 rounded-2xl bg-base-100/70 px-2 py-1.5 sm:gap-2 sm:py-2"
  >
    <div class="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
      <Button
        size="md"
        className="rounded-xl text-sm font-bold sm:text-base"
        disabled={$history.length === 0}
        title="撤销上一步（最多保留 100 步）"
        onclick={() => undo()}
      >
        <Icon iconClass="icon-[material-symbols--undo-rounded] text-xl sm:text-2xl"></Icon>
        撤销{#if $history.length > 0}<span class="opacity-60">({$history.length})</span>{/if}
      </Button>

      <Button
        color="primary"
        size="md"
        className="switch-turn-btn rounded-xl text-sm font-black sm:text-lg"
        title="切换给另一位玩家；从每位玩家的第 2 个回合起，会逐个弹出回合开始流程"
        onclick={handleSwitchTurn}
      >
        <Icon iconClass="icon-[material-symbols--swap-horiz-rounded] text-xl sm:text-2xl"></Icon>
        切换回合 → 玩家{nextSeat + 1}
      </Button>

      {#if hasStartPhase}
        <Button
          size="md"
          className="rounded-xl text-sm font-bold sm:text-base"
          title="重新打开当前回合的开始流程向导（已结算的集中步会自动跳过）"
          onclick={openFlow}
        >
          <Icon
            iconClass="icon-[material-symbols--checklist-rounded] text-xl sm:text-2xl"
          ></Icon>
          回合流程
        </Button>
      {/if}

      <Button
        color="error"
        outline
        size="md"
        className="rounded-xl text-sm font-bold sm:text-base"
        title="恢复官方初始布置（可撤销）"
        onclick={() => (resetOpen = true)}
      >
        <Icon iconClass="icon-[material-symbols--restart-alt-rounded] text-xl sm:text-2xl"></Icon>
        重置
      </Button>
    </div>

    <div
      class="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium sm:text-sm"
    >
      <span class="rounded-full bg-primary/10 px-2.5 py-0.5 font-black text-primary">
        第 {$game.turnCount} 回合
      </span>
      <span>
        当前：<b class="text-primary">玩家 {$game.activePlayer + 1}</b> 行动
      </span>
      <span class={cherryTotal === CHERRY_TOTAL ? "" : "font-black text-warning"}>
        樱花结晶 {cherryTotal}/{CHERRY_TOTAL}
      </span>
      <span
        class="inline-flex items-center gap-1 rounded-full border border-secondary/40 bg-secondary/10 px-2 py-0.5 font-bold"
        title="达人距＝近身距离阈值，默认 2；部分卡牌效果会使其 ±1，前进/脱离的切换跟随此值"
      >
        达人距
        <button
          type="button"
          class="close-step grid h-6 w-6 place-items-center rounded-md bg-base-100 text-base font-black leading-none shadow-sm active:scale-90 sm:h-7 sm:w-7 sm:text-lg"
          aria-label="达人距离减一"
          onclick={() => changeCloseDistance(-1)}
        >
          −
        </button>
        <b class="min-w-[1.2em] text-center text-base tabular-nums text-secondary sm:text-lg"
          >{$game.closeDistance}</b
        >
        <button
          type="button"
          class="close-step grid h-6 w-6 place-items-center rounded-md bg-base-100 text-base font-black leading-none shadow-sm active:scale-90 sm:h-7 sm:w-7 sm:text-lg"
          aria-label="达人距离加一"
          onclick={() => changeCloseDistance(1)}
        >
          +
        </button>
      </span>
      {#if isClose}
        <span class="font-black text-error">
          近身（距≤{$game.closeDistance}）：前进已被「脱离」替代
        </span>
      {/if}
    </div>
  </div>

  <!-- 共享：虚 -->
  <div class="w-[46%] min-w-[150px] max-w-[230px] flex-1 sm:w-auto">
    {#each SHARED_RESOURCES.filter((r) => r.key === "void") as meta (meta.key)}
      <CounterCell
        label={meta.label}
        fullLabel={meta.fullLabel}
        tone={meta.tone}
        value={$game.void}
        min={0}
        max={meta.max}
        resourceKey="shared.void"
        accessibleLabel="废弃结晶"
        onstep={(delta) => changeSharedResource("void", delta)}
      />
    {/each}
  </div>
</div>

<ResetModal bind:open={resetOpen} />
<TurnFlowModal />

<style>
  /* 中央「距 / 全局操作 / 虚」整行随当前行动玩家转向：
     seat 0＝屏下玩家 1 时正向；seat 1＝屏上玩家 2 时整体旋转 180°，与上端面板朝向一致。
     两个弹窗组件是 .center-board 之外的兄弟节点，朝向由 TurnFlowModal 自行绑定，不会被二次旋转。 */
  .center-board {
    transform-origin: 50% 50%;
    transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .center-board.is-facing-top {
    transform: rotate(180deg);
  }

  @media (prefers-reduced-motion: reduce) {
    .center-board {
      transition: none;
    }
  }

  /* 横屏矮视口：压缩中央区内边距/间距，配合 CounterCell 紧凑档给上下面板让出高度 */
  @media (orientation: landscape) and (max-height: 800px) {
    .center-board {
      gap: 0.375rem;
      padding: 0.375rem;
      border-radius: 1.25rem;
    }
  }
</style>
