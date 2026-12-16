<script>
  import Button from "@zr/ui/Button";

  // --------------------- [ Props ] ---------------------
  /**
   * @typedef {Object} CounterCellProps
   * @property {string} label 主标签（如「气」）
   * @property {string} [fullLabel] 辅助说明文字
   * @property {number} value 当前数值
   * @property {"neutral"|"primary"|"accent"|"warning"|"error"|"info"} [tone] 色调
   * @property {number} [min] 下限
   * @property {number} [max] 上限
   * @property {number} [step] 每次步进量
   * @property {(delta: number) => void} [onstep] 步进回调（delta 为带符号的原始方向值）
   */
  /** @type {CounterCellProps} */
  let {
    label,
    fullLabel = "",
    value,
    tone = "neutral",
    min = 0,
    max = Number.POSITIVE_INFINITY,
    step = 1,
    onstep,
  } = $props();

  /** 屏蔽平板长按弹出的系统菜单 */
  function preventContextMenu(/** @type {MouseEvent} */ event) {
    event.preventDefault();
  }

  // --------------------- [ 长按连续步进 ] ---------------------
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let holdDelayTimer;
  /** @type {ReturnType<typeof setInterval> | undefined} */
  let holdRepeatTimer;
  let repeated = false;

  function clearHoldTimers() {
    if (holdDelayTimer) clearTimeout(holdDelayTimer);
    if (holdRepeatTimer) clearInterval(holdRepeatTimer);
    holdDelayTimer = undefined;
    holdRepeatTimer = undefined;
  }

  /** @param {number} delta */
  function fireStep(delta) {
    onstep?.(delta * step);
  }

  /** @param {number} delta */
  function startHold(delta) {
    repeated = false;
    clearHoldTimers();
    holdDelayTimer = setTimeout(() => {
      repeated = true;
      fireStep(delta);
      holdRepeatTimer = setInterval(() => fireStep(delta), 90);
    }, 420);
  }

  /** 点按负责单次步进；若长按已连续触发，则吞掉抬手时的 click */
  function handleClick(/** @type {number} */ delta) {
    if (repeated) {
      repeated = false;
      return;
    }
    fireStep(delta);
  }

  $effect(() => clearHoldTimers);

  // --------------------- [ 色调映射（完整类名，保证 Tailwind 收录） ] ---------------------
  /** @type {Record<string, string>} */
  const valueToneClass = {
    neutral: "text-base-content",
    primary: "text-primary",
    accent: "text-accent",
    warning: "text-warning",
    error: "text-error",
    info: "text-info",
  };

  const minusDisabled = $derived(value <= min);
  const plusDisabled = $derived(value >= max);
</script>

<div
  class="counter-cell flex h-full min-h-[92px] flex-col justify-between rounded-2xl border border-base-300/70 bg-base-100/90 p-1.5 shadow-sm sm:min-h-[104px] sm:p-2"
>
  <div class="flex items-baseline justify-center gap-1 leading-none">
    <span class="text-base font-black tracking-wide sm:text-lg">{label}</span>
    {#if fullLabel}
      <span class="max-w-[5.5em] truncate text-[10px] font-medium opacity-55 sm:text-xs"
        >{fullLabel}</span
      >
    {/if}
  </div>

  <div class="flex flex-1 items-center justify-between gap-1">
    <Button
      square
      size="lg"
      color={tone === "neutral" ? undefined : tone}
      className="counter-btn h-11 w-11 min-h-11 shrink-0 rounded-xl text-3xl font-black sm:h-14 sm:w-14 sm:min-h-14"
      disabled={minusDisabled}
      aria-label="{fullLabel || label}减一"
      onclick={() => handleClick(-1)}
      onpointerdown={() => startHold(-1)}
      onpointerup={clearHoldTimers}
      onpointercancel={clearHoldTimers}
      onpointerleave={clearHoldTimers}
      oncontextmenu={preventContextMenu}
    >
      −
    </Button>

    <div
      class="counter-value min-w-[1.6em] text-center text-4xl font-black tabular-nums leading-none sm:text-5xl {valueToneClass[
        tone
      ] ?? valueToneClass.neutral}"
    >
      {value}
    </div>

    <Button
      square
      size="lg"
      color={tone === "neutral" ? undefined : tone}
      className="counter-btn h-11 w-11 min-h-11 shrink-0 rounded-xl text-3xl font-black sm:h-14 sm:w-14 sm:min-h-14"
      disabled={plusDisabled}
      aria-label="{fullLabel || label}加一"
      onclick={() => handleClick(1)}
      onpointerdown={() => startHold(1)}
      onpointerup={clearHoldTimers}
      onpointercancel={clearHoldTimers}
      onpointerleave={clearHoldTimers}
      oncontextmenu={preventContextMenu}
    >
      +
    </Button>
  </div>
</div>

<style>
  /* 平板触控：去掉点按高亮与双击缩放延迟，按钮保持手感 */
  .counter-cell {
    touch-action: manipulation;
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
  }
  .counter-btn :global(span) {
    line-height: 1;
  }
</style>
