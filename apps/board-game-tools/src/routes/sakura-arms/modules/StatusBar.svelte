<script>
  import { game, STATUS_DEFS, toggleStatus } from "../store/index.js";

  /** @type {{ seat: number }} */
  let { seat } = $props();
</script>

<div class="flex h-full w-full flex-col justify-center gap-1.5 sm:gap-2">
  <div class="text-center text-xs font-bold uppercase tracking-widest opacity-50 sm:text-sm">
    状态
  </div>
  {#each STATUS_DEFS as def (def.id)}
    {@const active = $game.players[seat].statuses[def.id] === true}
    <button
      type="button"
      class="status-chip flex min-h-16 w-full flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-2 py-2 transition-transform duration-100 active:scale-95 sm:min-h-20 {active
        ? 'border-warning bg-warning text-warning-content shadow-md shadow-warning/30'
        : 'border-base-300 bg-base-100/80 text-base-content/70'}"
      aria-pressed={active}
      title={def.description}
      onclick={() => toggleStatus(seat, def.id)}
      oncontextmenu={(e) => e.preventDefault()}
    >
      <span class="text-3xl font-black leading-tight sm:text-4xl">{def.label}</span>
      <span class="text-xs font-medium leading-tight opacity-75 sm:text-sm">
        {active ? "生效中 · 点按取消" : "点按切换"}
      </span>
    </button>
  {/each}
</div>

<style>
  .status-chip {
    touch-action: manipulation;
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
  }
</style>
