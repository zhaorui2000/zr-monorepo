<script>
  import Button from "@zr/ui/Button";
  import Badge from "@zr/ui/Badge";
  import CounterCell from "./CounterCell.svelte";
  import StatusBar from "./StatusBar.svelte";
  import BasicActionBar from "./BasicActionBar.svelte";
  import {
    game,
    PLAYER_RESOURCES,
    changePlayerResource,
    gainConcentration,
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
  const fearActive = $derived(player.statuses.fear === true);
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
  <div class="grid min-h-0 grid-cols-2 grid-rows-2 gap-1.5 sm:gap-2">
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

  <!-- 中：玩家身份 + 开始阶段集中力 + 五种基本动作 -->
  <div class="flex min-w-0 flex-col justify-center gap-1.5 sm:gap-2">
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

    <Button
      color="warning"
      size="lg"
      block
      className="concentrate-btn min-h-14 rounded-2xl text-lg font-black sm:min-h-16 sm:text-2xl"
      outline={!isActive}
      onclick={() => gainConcentration(seat)}
      title="开始阶段规定处理：获得 1 点集中力（上限 2）；畏缩时改为解除畏缩"
    >
      {fearActive ? "畏缩中 · 点按解除（不获得集中力）" : "开始阶段 · 获得集中力"}
    </Button>

    <BasicActionBar {seat} />
  </div>

  <!-- 右（玩家自身视角）：状态区，当前为畏缩，后续可扩展 -->
  <StatusBar {seat} />
</section>
