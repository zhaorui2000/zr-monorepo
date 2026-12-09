<script>
  import Button from "@zr/ui/Button";
  import Card from "@zr/ui/Card";
  import Icon from "@zr/ui/Icon";
  import Input from "@zr/ui/Input";
  import Select from "@zr/ui/Select";
  import Tabs from "@zr/ui/Tabs";
  import TextArea from "@zr/ui/TextArea";
  import {
    decks,
    fields,
    log,
    models,
    offDeck,
    offFieldsText,
    offModel,
    online,
    selDeck,
    selModel,
  } from "../store/index.js";
  import { syncModels } from "../utils/syncAnki.js";

  let scanning = $state(false);
  let offTab = $state("manual");

  async function scan() {
    scanning = true;
    await syncModels();
    scanning = false;
  }

  function loadApkg() {
    log(
      "apkg 解析功能暂未实现：建议用「手动填字段」；或装 AnkiConnect 后用在线模式自动扫描",
      "warn",
    );
  }
</script>

<Card title="② 选择模型 & 牌组" border>
  {#if $online}
    <Button block ghost loading={scanning} onclick={scan}>
      <Icon iconClass="icon-[material-symbols--search-rounded]" />
      扫描我的 Anki
    </Button>
    {#if $models.length}
      <div class="mt-3 grid gap-3">
        <Select legend="卡片模型（Model）" bind:value={$selModel}>
          {#each $models as m (m.name)}
            <option value={m.name}>{m.name}</option>
          {/each}
        </Select>
        <div class="flex flex-wrap items-center gap-1 text-sm opacity-70">
          字段：
          {#each $fields as f (f)}
            <code class="rounded bg-base-200 px-1 text-xs">{f}</code>
          {/each}
        </div>
        <Select legend="默认牌组（Deck）" bind:value={$selDeck}>
          {#each $decks as d (d)}
            <option value={d}>{d}</option>
          {/each}
        </Select>
        <div class="text-sm opacity-70">
          每行 Excel 也可以放一个「牌组」列，会覆盖这里的默认值
        </div>
      </div>
    {/if}
  {:else}
    <Tabs
      tabs={[
        { key: "manual", label: "手动填字段" },
        { key: "import", label: "从 Anki 导出导入" },
      ]}
      bind:active={offTab}
    >
      {#snippet children()}
        {#if offTab === "manual"}
          <div class="mt-3 grid gap-3">
            <Input
              legend="卡片模型名（可选，新建模型用）"
              placeholder="我的自定义模型"
              bind:value={$offModel}
            />
            <TextArea
              legend="字段名（每行一个，顺序即 Excel 列顺序）"
              placeholder={"正面\n背面\n例句"}
              rows={4}
              bind:value={$offFieldsText}
            />
            <Input
              legend="默认牌组"
              placeholder="默认牌组名"
              bind:value={$offDeck}
            />
          </div>
        {:else}
          <div class="mt-3 text-sm leading-relaxed opacity-70">
            1. 在 Anki 里选一个牌组 → 浏览<br />
            2. 菜单 编辑 → 选择全部<br />
            3. 文件 → 导出 → 选 Anki 卡片集合(.apkg)<br />
            4. 选择文件
            <div class="mt-2">
              <input
                type="file"
                accept=".apkg"
                class="file-input w-full"
                onchange={loadApkg}
              />
            </div>
          </div>
        {/if}
      {/snippet}
    </Tabs>
  {/if}
</Card>
