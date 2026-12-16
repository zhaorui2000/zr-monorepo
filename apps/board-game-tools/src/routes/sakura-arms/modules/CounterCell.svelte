<script>
  import Button from "@zr/ui/Button";
  import { dragState, beginResourceDrag } from "./dragState.svelte.js";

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
   * @property {string} [resourceKey] 拖拽用全局资源 key（如 p0.life / shared.void），传入后数字可按住拖出、格子可接收拖入
   * @property {string} [accessibleLabel] 稳定的按钮无障碍名（不随视觉副标题状态变化）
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
    resourceKey = "",
    accessibleLabel = "",
  } = $props();

  /** 加减按钮的稳定无障碍名称 */
  const controlName = $derived(accessibleLabel || fullLabel || label);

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

  // --------------------- [ 拖拽高亮派生 ] ---------------------
  const isDragSource = $derived(
    resourceKey !== "" && dragState.active && dragState.fromKey === resourceKey,
  );
  const isDropTarget = $derived(
    resourceKey !== "" && dragState.active && dragState.overKey === resourceKey,
  );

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
  class="counter-cell relative flex h-full min-h-[92px] flex-col justify-between rounded-2xl border-2 bg-base-100/90 p-1.5 shadow-sm transition-[transform,box-shadow,border-color,opacity] duration-100 sm:min-h-[104px] sm:p-2 {isDropTarget
    ? dragState.overValid
      ? 'scale-[1.04] border-success ring-4 ring-success/30'
      : 'border-error ring-4 ring-error/25'
    : 'border-base-300/70'} {isDragSource ? 'opacity-40' : ''}"
  data-resource-key={resourceKey || undefined}
>
  <div class="counter-label-row flex items-baseline justify-center gap-1 leading-none">
    <span class="counter-label text-base font-black tracking-wide sm:text-lg">{label}</span>
    {#if fullLabel}
      <span class="max-w-[6em] truncate text-[10px] font-medium opacity-55 sm:text-xs"
        >{fullLabel}</span
      >
    {/if}
  </div>

  <div class="counter-main flex flex-1 items-center justify-between gap-1">
    <Button
      type="button"
      square
      size="lg"
      color={tone === "neutral" ? undefined : tone}
      className="counter-btn h-11 w-11 min-h-11 shrink-0 rounded-xl text-[1.6rem] font-black sm:h-14 sm:w-14 sm:min-h-14 sm:text-4xl"
      disabled={minusDisabled}
      aria-label="{controlName}减一"
      onclick={() => handleClick(-1)}
      onpointerdown={() => startHold(-1)}
      onpointerup={clearHoldTimers}
      onpointercancel={clearHoldTimers}
      onpointerleave={clearHoldTimers}
      oncontextmenu={preventContextMenu}
    >
      <span class="counter-glyph" aria-hidden="true">−</span>
    </Button>

    <!-- 数字本身是增强型拖拽手柄；所有增减均有等效的 ± 按钮，键盘/读屏可走按钮 -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="counter-value min-w-[1.5em] cursor-grab text-center text-4xl font-black tabular-nums leading-none active:cursor-grabbing sm:text-5xl {valueToneClass[
        tone
      ] ?? valueToneClass.neutral}"
      class:resource-drag-handle={resourceKey !== ""}
      title={resourceKey !== "" ? "按住数字可拖到其他资源格（源 −1，目标 +1）" : undefined}
      onpointerdown={(event) => {
        if (resourceKey) beginResourceDrag(event, resourceKey, fullLabel || label);
      }}
      oncontextmenu={preventContextMenu}
    >
      {value}
    </div>

    <Button
      type="button"
      square
      size="lg"
      color={tone === "neutral" ? undefined : tone}
      className="counter-btn h-11 w-11 min-h-11 shrink-0 rounded-xl text-[1.6rem] font-black sm:h-14 sm:w-14 sm:min-h-14 sm:text-4xl"
      disabled={plusDisabled}
      aria-label="{controlName}加一"
      onclick={() => handleClick(1)}
      onpointerdown={() => startHold(1)}
      onpointerup={clearHoldTimers}
      onpointercancel={clearHoldTimers}
      onpointerleave={clearHoldTimers}
      oncontextmenu={preventContextMenu}
    >
      <span class="counter-glyph" aria-hidden="true">+</span>
    </Button>
  </div>
</div>

<style>
  /* 平板触控：去掉点按高亮与双击缩放延迟，按钮保持手感；
     同时在卡片根上禁选/禁呼叫，按钮自身在下方再显式加固一层。 */
  .counter-cell {
    touch-action: manipulation;
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
    /* 以卡片自身宽度作为容器查询基准：窄卡片（iPad 竖屏两列）时紧凑化，
       横屏宽卡片不命中，常规触控尺寸保持不变。 */
    container-type: inline-size;
    container-name: sakura-counter;
  }
  /* 数字本身是拖拽手柄：禁止浏览器触摸滚动/缩放抢占手势，禁止原生拖拽/复制 */
  .counter-value.resource-drag-handle {
    touch-action: none;
    -webkit-user-drag: none;
  }
  /* .counter-btn 落在 @zr/ui Button 根节点（不带本组件 scoped hash），需 :global 穿透。
     ± 按钮显式禁用文本选择、iOS 长按呼叫菜单、原生拖拽与双击缩放。 */
  .counter-cell :global(.counter-btn) {
    touch-action: manipulation;
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
    -webkit-user-drag: none;
  }
  .counter-cell :global(.counter-btn span) {
    line-height: 1;
  }
  /* 符号 span 由本组件模板渲染，带 scoped hash：不成为触摸/选择命中源 */
  .counter-glyph {
    pointer-events: none;
    -webkit-user-select: none;
    user-select: none;
  }

  /* 窄卡片（content-box ≤190px，实测竖屏 768/834 宽时为 143/159，
     横屏 1024+ 时 ≥205）：大钮 + 大数字会溢出并与相邻卡片叠压，
     收缩到 44px 触控钮 + 30px 数字。提高选择器特异性以稳定覆盖 sm: 工具类。 */
  @container sakura-counter (max-width: 190px) {
    .counter-cell .counter-main {
      gap: 0.125rem;
    }
    /* .counter-btn 落在 @zr/ui Button 根节点（不带本组件 scoped hash），需 :global 穿透 */
    .counter-cell :global(.counter-btn) {
      width: 2.75rem;
      height: 2.75rem;
      min-height: 2.75rem;
      border-radius: 0.75rem;
    }
    .counter-cell .counter-value {
      font-size: 1.875rem;
      min-width: 1.2em;
    }
    .counter-cell .counter-label {
      font-size: 0.95rem;
    }
  }

  /* 横屏矮视口（iPad 横屏带 Safari 工具栏时 innerHeight 约 700–780）：
     页面为同屏不滚动布局，进一步压缩计数器高度，避免下排 ± 被视口裁切。
     与窄卡片紧凑档使用同一组尺寸，保证两套断点视觉一致。 */
  @media (orientation: landscape) and (max-height: 800px) {
    .counter-cell {
      min-height: 0;
      padding: 0.375rem 0.5rem;
      border-radius: 1rem;
    }
    .counter-cell .counter-main {
      gap: 0.25rem;
    }
    .counter-cell :global(.counter-btn) {
      width: 2.75rem;
      height: 2.75rem;
      min-height: 2.75rem;
      border-radius: 0.75rem;
    }
    .counter-cell .counter-value {
      font-size: 2rem;
      min-width: 1.2em;
    }
    .counter-cell .counter-label {
      font-size: 0.95rem;
    }
    .counter-cell .counter-label-row {
      gap: 0.25rem;
    }
  }
</style>
