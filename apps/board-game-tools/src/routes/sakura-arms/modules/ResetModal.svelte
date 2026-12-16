<script>
  import Model from "@zr/ui/Model";
  import Button from "@zr/ui/Button";
  import { resetGame } from "../store/index.js";

  // 双向绑定弹窗开关，供中央工具栏与胜利弹窗共同调用
  /** @type {{ open?: boolean }} */
  let { open = $bindable(false) } = $props();
</script>

<Model bind:isShow={open} className="max-w-lg">
  {#snippet title()}
    重新开局
  {/snippet}

  <div class="flex flex-col gap-3 py-1 text-sm leading-relaxed">
    <p>
      将恢复为官方初始布置：<b>命 10 / 装 3 / 气 0 / 距 10 / 虚 0</b
      >，集中力按先后手重置（先手 0、后手 1），并清空畏缩与回合状态。
    </p>
    <p class="opacity-60">
      重置前的局面会先存入撤销记录，若为误操作，开局后点「撤销」即可恢复。
    </p>
    <div class="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
      <Button
        color="primary"
        size="lg"
        className="rounded-xl font-black"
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
        className="rounded-xl font-black"
        onclick={() => {
          resetGame(1);
          open = false;
        }}
      >
        上方玩家为先手
      </Button>
    </div>
  </div>
</Model>
