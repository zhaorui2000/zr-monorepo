<script>
  import { onMount } from "svelte";
  import PlayerPanel from "./modules/PlayerPanel.svelte";
  import CenterBoard from "./modules/CenterBoard.svelte";
  import WinOverlay from "./modules/WinOverlay.svelte";
  import { dragState } from "./modules/dragState.svelte.js";
  import { game, history, undo } from "./store/index.js";

  // 客户端 hydration 完成标记，供端到端测试区分 SSR 静态 DOM 与可交互状态
  let hydrated = $state(false);
  onMount(() => {
    hydrated = true;
  });

  // 任一方命归 0 即分出胜负（命有 0 下限，不会出现负数）；
  // 注意 winner 是「获胜者」座位：玩家1(seat 0)败北时胜者为 seat 1
  let winner = $derived(
    $game.players[0].life <= 0 ? 1 : $game.players[1].life <= 0 ? 0 : null,
  );

  // 胜利弹窗可被「查看棋盘」临时关闭；新的败北出现时会再次弹出
  let showWin = $state(false);
  let resetOpen = $state(false);

  // 拖拽浮层文字的朝向跟随「被拖资源对应的角色」：
  // 从上端玩家(p1)面板发起的拖拽随该面板旋转 180°；下端玩家(p0)始终正向；
  // 中央共享资源（距/虚）随中央行朝向——当前行动玩家为 seat 1 时中央行整体翻转。
  let ghostFlipped = $derived(
    dragState.fromKey?.startsWith("p1.")
      ? true
      : dragState.fromKey?.startsWith("p0.")
        ? false
        : $game.activePlayer === 1,
  );

  $effect(() => {
    if (winner !== null) showWin = true;
  });

  function handleWinUndo() {
    undo();
  }
</script>

<svelte:head>
  <title>散樱乱武计分 · 桌游工具</title>
</svelte:head>

<h1 class="sr-only">散樱乱武双人计分工具</h1>

<div
  class="sa-page flex h-full w-full select-none flex-col gap-2 overflow-y-auto p-2 landscape:overflow-hidden sm:gap-3 sm:p-3"
  data-hydrated={hydrated ? "true" : "false"}
>
  <!-- 屏幕上端：玩家 2，整体旋转 180°，供面对面就坐的对面玩家操作 -->
  <PlayerPanel seat={1} flipped />

  <!-- 中央：双方共享的距 / 虚 与全局操作 -->
  <CenterBoard bind:resetOpen />

  <!-- 屏幕下端：玩家 1，正向 -->
  <PlayerPanel seat={0} />

  {#if showWin && winner !== null}
    <WinOverlay
      {winner}
      canUndo={$history.length > 0}
      onundo={handleWinUndo}
      onreset={() => {
        showWin = false;
        resetOpen = true;
      }}
      onclose={() => (showWin = false)}
    />
  {/if}

  <!-- 拖拽资源时跟随指针的浮动幽灵（不拦截命中检测）。
       外层 anchor 只负责指针定位与避让手指的偏移（翻转时偏移到手指另一侧），
       内层 .drag-ghost 只负责视觉与 180° 旋转，职责拆分避免 transform 互相覆盖。 -->
  {#if dragState.active}
    <div
      class="drag-ghost-anchor pointer-events-none fixed z-[80] -translate-x-1/2 {ghostFlipped
        ? 'translate-y-[35%]'
        : '-translate-y-[135%]'}"
      style="left: {dragState.x}px; top: {dragState.y}px;"
    >
      <div
        class="drag-ghost rounded-2xl border-2 bg-base-100/95 px-4 py-2 text-center shadow-2xl {ghostFlipped
          ? 'drag-ghost--flipped'
          : ''} {dragState.overKey && dragState.overValid
          ? 'border-success'
          : dragState.overKey
            ? 'border-error'
            : 'border-primary/60'}"
      >
        <div class="whitespace-nowrap text-lg font-black leading-tight">
          转移「{dragState.fromLabel}」
        </div>
        <div class="text-xs font-bold opacity-65">
          {dragState.overKey
            ? dragState.overValid
              ? "松手放入目标格"
              : "不能放到该区域（不可跨玩家或已到上限）"
            : "拖到目标资源格后松手"}
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  /* 平板同屏工具：页面内「所有」元素（含数字、弹窗、按钮文字）一律禁止文本选择，
     避免按住数字拖拽转移资源时浏览器原生划词、整页蓝框全选。
     直接命中每个元素而不是只靠根节点继承，兼容部分 iPad WebView 的 user-select 继承差异；
     同时屏蔽 iOS 长按呼叫菜单与点按高亮。 */
  .sa-page,
  .sa-page :global(*),
  .sa-page :global(*)::before,
  .sa-page :global(*)::after {
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }

  /* 横屏矮视口（iPad 横屏 + Safari 工具栏，innerHeight ≤800）：
     压缩页面级间距，把纵向空间让给上下玩家面板的计数器，避免下排 ± 被裁切。
     选择器带 scoped hash，特异性高于 Tailwind 的 sm:gap/p- 工具类。 */
  @media (orientation: landscape) and (max-height: 800px) {
    .sa-page {
      gap: 0.375rem;
      padding: 0.5rem;
    }
  }

  /* 拖拽浮层面向上端玩家（seat 1）时整体旋转 180°；
     定位/避让偏移在外层 .drag-ghost-anchor 上，旋转只作用于视觉卡片。 */
  .drag-ghost--flipped {
    transform: rotate(180deg);
  }
</style>
