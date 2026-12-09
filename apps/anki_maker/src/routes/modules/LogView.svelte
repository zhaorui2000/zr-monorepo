<script>
  import { logs } from "../store/index.js";

  /** @type {HTMLDivElement | undefined} */
  let el = $state();

  // 新日志自动滚动到底部
  $effect(() => {
    $logs;
    if (el) el.scrollTop = el.scrollHeight;
  });

  /**
   * @param {"info" | "ok" | "warn" | "err"} level
   */
  function levelClass(level) {
    if (level === "ok") return "text-success";
    if (level === "warn") return "text-warning";
    if (level === "err") return "text-error";
    return "opacity-60";
  }
</script>

<div
  class="mt-3 max-h-[20rem] overflow-y-auto rounded-lg bg-base-200 p-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap"
  bind:this={el}
>
  {#if !$logs.length}
    <div class="opacity-60">等待执行...</div>
  {:else}
    {#each $logs as entry, i (i)}
      <div class={levelClass(entry.level)}>{entry.msg}</div>
    {/each}
  {/if}
</div>
