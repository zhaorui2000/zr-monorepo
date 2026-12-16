<script>
  import Model from "@zr/ui/Model";
  import Button from "@zr/ui/Button";
  import Icon from "@zr/ui/Icon";
  import { resetGame } from "../store/index.js";

  // 双向绑定弹窗开关，供中央工具栏与胜利弹窗共同调用
  /** @type {{ open?: boolean }} */
  let { open = $bindable(false) } = $props();

  // --------------------- [ 随机先手动画 ] ---------------------
  /** @type {"idle"|"rolling"|"done"} */
  let phase = $state("idle");
  /** 滚动过程中当前高亮的座位 */
  let candidate = $state(0);
  /** @type {0|1|null} 最终随机结果 */
  let result = $state(/** @type {0|1|null} */ (null));
  /** @type {ReturnType<typeof setTimeout>[]} */
  let timers = [];

  function clearTimers() {
    timers.forEach((id) => clearTimeout(id));
    timers = [];
  }

  // 弹窗关闭（点「取消」或选定先手后）时清理定时器并复位动画状态
  $effect(() => {
    if (!open) {
      clearTimers();
      phase = "idle";
      result = null;
      candidate = 0;
    }
  });

  /**
   * 按累计延迟安排一次高亮切换。
   * @param {() => void} fn
   * @param {number} ms
   */
  function later(fn, ms) {
    timers.push(setTimeout(fn, ms));
  }

  function randomFirst() {
    if (phase === "rolling") return;
    clearTimers();
    phase = "rolling";
    result = null;
    candidate = 0;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // 节奏前快后慢，制造「滚动后定格」的抽签名感
    const delays = reduced ? [50, 50, 80] : [70, 80, 90, 110, 130, 160, 200, 260];
    let elapsed = 0;
    delays.forEach((delay, i) => {
      elapsed += delay;
      later(() => {
        candidate = i % 2;
      }, elapsed);
    });

    later(() => {
      const picked = /** @type {0|1} */ (Math.random() < 0.5 ? 0 : 1);
      result = picked;
      candidate = picked;
      phase = "done";
      // 定格展示结果后真正重置
      later(
        () => {
          resetGame(picked);
          open = false;
        },
        reduced ? 300 : 900,
      );
    }, elapsed + 120);
  }
</script>

<Model bind:isShow={open} fullScreenCloseAble={false} className="w-11/12 max-w-lg">
  {#snippet title()}
    重新开局
  {/snippet}

  <div class="flex flex-col gap-3 py-1 text-sm leading-relaxed sm:text-base">
    <p>
      将恢复为官方初始布置：<b>命 10 / 装 3 / 气 0 / 距 10 / 虚 0</b
      >，集中力按先后手重置（先手 0、后手 1），回合数回到第 1 回合，并清空畏缩状态。
    </p>
    <p class="opacity-60">
      重置前的局面会先存入撤销记录，若为误操作，开局后点「撤销」即可恢复。
    </p>
    <div class="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
      <Button
        color="primary"
        size="lg"
        className="rounded-xl text-base font-black sm:text-lg"
        onclick={() => {
          resetGame(0);
          open = false;
        }}
      >
        下方玩家为先手
      </Button>
      <Button
        color="primary"
        size="lg"
        outline
        className="rounded-xl text-base font-black sm:text-lg"
        onclick={() => {
          resetGame(1);
          open = false;
        }}
      >
        上方玩家为先手
      </Button>
    </div>

    <div class="flex items-center gap-3 py-0.5">
      <div class="h-px flex-1 bg-base-300"></div>
      <span class="text-xs font-black uppercase tracking-widest opacity-50">或</span>
      <div class="h-px flex-1 bg-base-300"></div>
    </div>

    <Button
      color="accent"
      size="lg"
      block
      className="random-first-btn rounded-2xl text-lg font-black sm:text-xl"
      disabled={phase === "rolling"}
      onclick={randomFirst}
    >
      <Icon
        iconClass="icon-[material-symbols--casino-rounded] text-2xl sm:text-3xl {phase ===
        'rolling'
          ? 'animate-spin'
          : ''}"
      ></Icon>
      {phase === "rolling" ? "随机决定中…" : "随机决定先手（抽签动画）"}
    </Button>

    <!-- 随机抽签动画舞台：两个玩家席位交替高亮，最后定格胜者 -->
    <div
      class="random-stage grid grid-cols-2 gap-2"
      data-random-phase={phase}
      aria-live="polite"
    >
      {#each [0, 1] as seat (seat)}
        {@const isCandidate = candidate === seat}
        {@const isWinner = phase === "done" && result === seat}
        <div
          class="flex min-h-[64px] flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-2 py-2 text-center transition-all duration-150 sm:min-h-[76px] {isWinner
            ? 'random-winner border-warning bg-warning text-warning-content shadow-lg shadow-warning/40'
            : isCandidate && phase === 'rolling'
              ? 'scale-[1.04] border-primary bg-primary text-primary-content shadow-md shadow-primary/30'
              : 'border-base-300 bg-base-100/70 text-base-content/55'}"
          data-random-seat={seat}
        >
          <span class="text-xl font-black leading-tight sm:text-2xl">玩家 {seat + 1}</span>
          {#if isWinner}
            <span class="flex items-center gap-1 text-xs font-black sm:text-sm">
              <Icon iconClass="icon-[material-symbols--trophy-rounded] text-base"></Icon>
              随机先手！
            </span>
          {:else if isCandidate && phase === "rolling"}
            <span class="text-xs font-bold opacity-80">候选中…</span>
          {:else}
            <span class="text-xs font-medium opacity-60">
              {seat === 0 ? "屏幕下方" : "屏幕上方"}
            </span>
          {/if}
        </div>
      {/each}
    </div>

    <!-- 遮罩点击已禁用（防误触），这里是唯一的放弃重置出口 -->
    <Button
      ghost
      block
      className="mt-1 rounded-xl text-base font-bold"
      onclick={() => (open = false)}
    >
      取消，继续当前对局
    </Button>
  </div>
</Model>

<style>
  /* 定格胜者时的弹跳小动画（只播放一次） */
  .random-winner {
    animation: sakura-random-pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }
  @keyframes sakura-random-pop {
    0% {
      transform: scale(0.8);
    }
    60% {
      transform: scale(1.12);
    }
    100% {
      transform: scale(1.06);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .random-winner {
      animation: none;
    }
  }
</style>
