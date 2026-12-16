<script>
  import Badge from "@zr/ui/Badge";
  import CounterCell from "./CounterCell.svelte";
  import StatusBar from "./StatusBar.svelte";
  import BasicActionBar from "./BasicActionBar.svelte";
  import {
    game,
    PLAYER_RESOURCES,
    changePlayerResource,
  } from "../store/index.js";

  // --------------------- [ Props ] ---------------------
  /** @type {{ seat: number; flipped?: boolean }} */
  let {
    seat, // 0 = 屏幕下端玩家，1 = 屏幕上端玩家
    flipped = false, // 上端玩家整体旋转 180°，方便面对面操作
  } = $props();

  // --------------------- [ 派生状态 ] ---------------------
  const player = $derived($game.players[seat]);
  const isActive = $derived($game.activePlayer === seat);
  const isFirst = $derived($game.firstPlayer === seat);
  const defeated = $derived(player.life <= 0);
</script>

<section
  class="player-panel grid min-h-[288px] flex-1 touch-manipulation grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(112px,0.42fr)] items-stretch gap-2 rounded-3xl border p-2 transition-all duration-200 sm:gap-3 sm:p-3 landscape:min-h-0 {flipped
    ? 'rotate-180'
    : ''} {isActive
    ? 'border-primary/60 bg-primary/5 shadow-lg shadow-primary/10 ring-2 ring-primary/40'
    : 'border-base-300/60 bg-base-200/40'} {defeated ? 'opacity-55 saturate-50' : ''}"
  aria-label="玩家{seat + 1}面板"
>
  <!-- 左（玩家自身视角）：气 / 集中力 / 命 / 装 四方格 -->
  <div class="resource-grid grid min-h-0 grid-cols-2 grid-rows-2 gap-1.5 sm:gap-2">
    {#each PLAYER_RESOURCES as meta (meta.key)}
      <CounterCell
        label={meta.label}
        fullLabel={meta.fullLabel}
        tone={meta.tone}
        value={player[meta.key]}
        min={0}
        max={meta.max}
        resourceKey="p{seat}.{meta.key}"
        onstep={(delta) => changePlayerResource(seat, meta.key, delta)}
      />
    {/each}
  </div>

  <!-- 中：玩家身份 + 五种基本动作。
       开始阶段的集中/畏缩结算不在此放重复大按钮：集中用左侧计数器步进，
       畏缩用右侧状态卡切换；第 3 回合起的规则化结算由回合流程向导承接。 -->
  <div class="panel-middle flex min-w-0 flex-col justify-center gap-1.5 sm:gap-2">
    <div class="flex flex-wrap items-center justify-center gap-1.5">
      <span class="text-xl font-black tracking-wide sm:text-[1.7rem] sm:leading-tight"
        >玩家 {seat + 1}</span
      >
      <Badge color={isFirst ? "secondary" : "neutral"} size="md">
        {isFirst ? "先手" : "后手"}
      </Badge>
      {#if isActive}
        <Badge color="primary" size="md" className="animate-pulse">当前回合</Badge>
      {/if}
    </div>

    <BasicActionBar {seat} />
  </div>

  <!-- 右（玩家自身视角）：状态区，当前为畏缩，后续可扩展 -->
  <StatusBar {seat} />
</section>

<style>
  /* 横屏矮视口（iPad 横屏 + Safari 工具栏，innerHeight ≤800）：
     与 CounterCell 的紧凑档联动，压缩面板内边距/网格间距/身份标题，
     保证上下两块面板的全部 ± 按钮都在视口内。 */
  @media (orientation: landscape) and (max-height: 800px) {
    .player-panel {
      gap: 0.5rem;
      padding: 0.5rem;
      border-radius: 1.25rem;
    }
    .player-panel .resource-grid {
      gap: 0.375rem;
    }
    .player-panel .panel-middle {
      gap: 0.375rem;
    }
    .player-panel .panel-middle :global(.text-xl) {
      font-size: 1.15rem;
    }
  }
</style>
