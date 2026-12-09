<script>
  import Button from "@zr/ui/Button";
  import Card from "@zr/ui/Card";
  import LogView from "./LogView.svelte";
  import {
    ankiUrl,
    deckName,
    decks,
    fields,
    log,
    mediaFields,
    mediaLib,
    modelName,
    online,
    rows,
  } from "../store/index.js";
  import exportOffline from "../utils/exportOffline.js";
  import writeToAnki from "../utils/writeToAnki.js";

  let running = $state(false);

  const hasData = $derived($rows.length > 0);
  const canRun = $derived($online && hasData && !!$modelName);
  const canExport = $derived(hasData && $fields.length > 0);

  async function run() {
    if (running) return;
    running = true;
    log("── 开始在线写入 ──", "info");
    try {
      const res = await writeToAnki({
        url: $ankiUrl,
        modelName: $modelName,
        fields: $fields,
        rows: $rows,
        mediaFields: $mediaFields,
        mediaLib: $mediaLib,
        defaultDeck: $deckName,
        decks: $decks,
        log,
      });
      if (res.createdDecks.length) {
        decks.set([...$decks, ...res.createdDecks]);
      }
    } catch (e) {
      log(`写入失败：${/** @type {Error} */ (e).message}`, "err");
    } finally {
      running = false;
    }
  }

  async function runExport() {
    try {
      await exportOffline({
        fields: $fields,
        rows: $rows,
        mediaFields: $mediaFields,
        mediaLib: $mediaLib,
        modelName: $modelName,
        defaultDeck: $deckName,
        log,
      });
    } catch (e) {
      log(`导出失败：${/** @type {Error} */ (e).message}`, "err");
    }
  }
</script>

<Card title="⑥ 执行" border>
  <div class="flex flex-wrap gap-2">
    <Button
      disabled={!canRun || running}
      loading={running}
      onclick={run}
    >
      {#if $online}
        写入 Anki（{$rows.length} 行）
      {:else}
        在线模式未连接
      {/if}
    </Button>
    <Button ghost disabled={!canExport} onclick={runExport}>
      离线导出 (txt + media zip)
    </Button>
  </div>
  <LogView />
</Card>
