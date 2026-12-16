<script>
  import Button from "@zr/ui/Button";
  import Icon from "@zr/ui/Icon";
  import CounterCell from "./CounterCell.svelte";
  import ResetModal from "./ResetModal.svelte";
  import {
    game,
    history,
    SHARED_RESOURCES,
    CHERRY_TOTAL,
    CLOSE_DISTANCE,
    changeSharedResource,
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
  const isClose = $derived($game.distance <= CLOSE_DISTANCE);
  const nextSeat = $derived($game.activePlayer === 0 ? 1 : 0);
</script>

<div
  class="center-board flex flex-wrap items-stretch justify-center gap-2 rounded-3xl border border-base-300/60 bg-base-200/70 p-2 shadow-sm [&_button]:touch-manipulation [&_button]:select-none sm:flex-nowrap sm:gap-3 sm:p-3"
>
  <!-- 共享：距 -->
  <div class="w-[46%] min-w-[150px] max-w-[220px] flex-1 sm:w-auto">
    {#each SHARED_RESOURCES.filter((r) => r.key === "distance") as meta (meta.key)}
      <CounterCell
        label={meta.label}
        fullLabel={isClose ? "近身距离" : meta.fullLabel}
        tone={meta.tone}
        value={$game.distance}
        min={0}
        max={meta.max}
        onstep={(delta) => changeSharedResource("distance", delta)}
      />
    {/each}
  </div>

  <!-- 中央全局操作 -->
  <div
    class="flex min-w-[220px] flex-1 flex-col items-center justify-center gap-1.5 rounded-2xl bg-base-100/70 px-2 py-1.5 sm:gap-2 sm:py-2"
  >
    <div class="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
      <Button
        size="md"
        className="rounded-xl font-bold"
        disabled={$history.length === 0}
        title="撤销上一步（最多保留 100 步）"
        onclick={() => undo()}
      >
        <Icon iconClass="icon-[material-symbols--undo-rounded] text-xl"></Icon>
        撤销{#if $history.length > 0}<span class="opacity-60">({$history.length})</span>{/if}
      </Button>

      <Button
        color="primary"
        size="md"
        className="rounded-xl font-black"
        title="把当前回合切换给另一位玩家（不会自动结算阶段效果）"
        onclick={switchActivePlayer}
      >
        <Icon iconClass="icon-[material-symbols--swap-horiz-rounded] text-xl"></Icon>
        切换回合 → 玩家{nextSeat + 1}
      </Button>

      <Button
        color="error"
        outline
        size="md"
        className="rounded-xl font-bold"
        title="恢复官方初始布置（可撤销）"
        onclick={() => (resetOpen = true)}
      >
        <Icon iconClass="icon-[material-symbols--restart-alt-rounded] text-xl"></Icon>
        重置
      </Button>
    </div>

    <div class="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[11px] font-medium opacity-70 sm:text-xs">
      <span>
        当前：<b class="text-primary">玩家 {$game.activePlayer + 1}</b> 回合
      </span>
      <span class={cherryTotal === CHERRY_TOTAL ? "" : "font-black text-warning"}>
        樱花结晶 {cherryTotal}/{CHERRY_TOTAL}
      </span>
      {#if isClose}
        <span class="font-black text-error">近身距离 ≤{CLOSE_DISTANCE}：前进已被「脱离」替代</span>
      {/if}
    </div>
  </div>

  <!-- 共享：虚 -->
  <div class="w-[46%] min-w-[150px] max-w-[220px] flex-1 sm:w-auto">
    {#each SHARED_RESOURCES.filter((r) => r.key === "void") as meta (meta.key)}
      <CounterCell
        label={meta.label}
        fullLabel={meta.fullLabel}
        tone={meta.tone}
        value={$game.void}
        min={0}
        max={meta.max}
        onstep={(delta) => changeSharedResource("void", delta)}
      />
    {/each}
  </div>
</div>

<ResetModal bind:open={resetOpen} />
