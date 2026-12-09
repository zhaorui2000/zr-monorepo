<script>
  import { onMount } from "svelte";
  import Badge from "@zr/ui/Badge";
  import Button from "@zr/ui/Button";
  import Card from "@zr/ui/Card";
  import Input from "@zr/ui/Input";
  import { ankiUrl, ankiVersion, online } from "../store/index.js";
  import { testConnection } from "../utils/syncAnki.js";

  let checking = $state(false);

  async function check() {
    checking = true;
    await testConnection();
    checking = false;
  }

  onMount(() => {
    check();
  });
</script>

<Card title="① 连接 & 模式" border>
  <div class="flex items-end gap-2">
    <Input
      className="flex-1"
      legend="AnkiConnect 地址"
      placeholder="http://localhost:8765"
      bind:value={$ankiUrl}
    />
    <Button ghost loading={checking} onclick={check}>检测</Button>
  </div>
  <div class="mt-2 flex items-center gap-2">
    {#if $online}
      <Badge color="success">在线 v{$ankiVersion}</Badge>
      <span class="text-sm opacity-70">已连接到 AnkiConnect</span>
    {:else}
      <Badge color="warning">离线模式</Badge>
      <span class="text-sm opacity-70">未检测到 AnkiConnect</span>
    {/if}
  </div>
  {#if !$online}
    <div class="mt-2 text-sm leading-relaxed opacity-70">
      装 AnkiConnect 后可直接写入 Anki，不用手动导入。<br />
      安装：Anki → 工具 → 插件 → 获取插件 → 代码
      <code class="rounded bg-base-200 px-1 text-xs">2055438279</code> → 重启
    </div>
  {/if}
</Card>
