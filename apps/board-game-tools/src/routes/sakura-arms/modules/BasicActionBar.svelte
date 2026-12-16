<script>
  import Button from "@zr/ui/Button";
  import { game, BASIC_ACTIONS, runBasicAction } from "../store/index.js";

  /** @type {{ seat: number }} */
  let { seat } = $props();

  /** 屏蔽平板长按系统菜单 */
  function preventContextMenu(/** @type {MouseEvent} */ event) {
    event.preventDefault();
  }

  /** 动作下方的樱花移动方向提示（独立映射，避免模板里 && 表达式渲染出 false） */
  const ACTION_HINTS = /** @type {Record<string, string>} */ ({
    forward: "距→装",
    back: "装→距",
    attach: "虚→装",
    gather: "装→气",
    withdraw: "虚→距",
  });
</script>

<div class="grid grid-cols-5 gap-1 sm:gap-1.5">
  {#each BASIC_ACTIONS as action (action.id)}
    {@const available = action.canRun($game, seat)}
    <Button
      size="sm"
      className="h-auto min-h-14 touch-manipulation select-none flex-col gap-0 rounded-xl px-0 py-1 sm:min-h-16"
      color={available ? "neutral" : undefined}
      outline={!available}
      disabled={!available}
      title={action.hint}
      aria-label={action.label}
      onclick={() => runBasicAction(seat, action.id)}
      oncontextmenu={preventContextMenu}
    >
      <span class="text-lg font-black leading-tight sm:text-xl">{action.label}</span>
      <span class="hidden text-[10px] leading-tight opacity-60 sm:block sm:text-xs">
        {ACTION_HINTS[action.id] ?? ""}
      </span>
    </Button>
  {/each}
</div>
