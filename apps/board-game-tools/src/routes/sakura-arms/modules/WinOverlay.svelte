<script>
  import Button from "@zr/ui/Button";
  import Icon from "@zr/ui/Icon";

  /**
   * @type {{
   *   winner: number;
   *   canUndo?: boolean;
   *   onundo?: () => void;
   *   onreset?: () => void;
   *   onclose?: () => void;
   * }}
   */
  let {
    winner, // 0 | 1
    canUndo = false,
    onundo,
    onreset,
    onclose,
  } = $props();
</script>

<div
  class="win-overlay fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-sm"
  role="dialog"
  aria-modal="true"
  aria-label="胜负提示"
>
  <div
    class="w-full max-w-md rounded-[2rem] border border-warning/40 bg-base-100 p-6 text-center shadow-2xl sm:p-10"
  >
    <div class="mb-2 flex justify-center">
      <Icon
        iconClass="icon-[material-symbols--trophy-rounded] text-7xl text-warning drop-shadow"
      ></Icon>
    </div>
    <h2 class="mb-1 text-4xl font-black tracking-wide sm:text-5xl">
      玩家 {winner + 1} 获胜
    </h2>
    <p class="mb-6 text-sm font-medium opacity-60 sm:text-base">
      对手的「命」已归零，决斗结束
    </p>
    <div class="flex flex-col justify-center gap-2 sm:flex-row">
      <Button
        size="lg"
        className="rounded-2xl font-black"
        disabled={!canUndo}
        onclick={onundo}
      >
        <Icon iconClass="icon-[material-symbols--undo-rounded] text-xl"></Icon>
        撤销一步
      </Button>
      <Button
        size="lg"
        color="primary"
        className="rounded-2xl font-black"
        onclick={onreset}
      >
        <Icon iconClass="icon-[material-symbols--restart-alt-rounded] text-xl"></Icon>
        重新开局
      </Button>
      <Button size="lg" ghost className="rounded-2xl" onclick={onclose}>查看棋盘</Button>
    </div>
  </div>
</div>
