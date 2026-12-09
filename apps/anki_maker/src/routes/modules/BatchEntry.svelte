<script>
  import Button from "@zr/ui/Button";
  import TextArea from "@zr/ui/TextArea";
  import {
    deckName,
    decks,
    fields,
    fileName,
    log,
    modelName,
    online,
    rows,
  } from "../store/index.js";
  import fieldAlign from "../utils/fieldAlign.js";
  import parseExcel from "../utils/parseExcel.js";
  import parseJsonl from "../utils/parseJsonl.js";
  import {
    downloadCsvTemplate,
    downloadExcelTemplate,
    downloadJsonlTemplate,
  } from "../utils/templates.js";

  let dragging = $state(false);
  let pasteOpen = $state(false);
  let pasteText = $state("");
  /** @type {HTMLInputElement | undefined} */
  let fileInput = $state();

  const hasFields = $derived($fields.length > 0);

  /**
   * 新数据行追加进预览，并输出字段对齐报告
   * @param {Record<string, string>[]} newRows
   */
  function appendRows(newRows) {
    rows.set([...$rows, ...newRows]);
    log(`解析到 ${newRows.length} 条记录，已加入预览（当前共 ${$rows.length} 条）`, "ok");
    if (!$fields.length) {
      log("未选模型，暂不校验字段", "info");
      return;
    }
    const { matched, total, missing, extra } = fieldAlign($fields, newRows);
    if (matched === total) {
      log(`字段名全部对齐（${matched}/${total}）`, "ok");
    } else {
      log(`字段对齐：匹配 ${matched}/${total}`, "warn");
      if (missing.length)
        log(`  模型有但数据缺的字段：${missing.join(", ")}`, "warn");
      if (extra.length)
        log(`  数据有但模型没有的字段（会被忽略）：${extra.join(", ")}`, "warn");
    }
  }

  /** @param {File} file */
  async function handleFile(file) {
    fileName.set(file.name);
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    try {
      if (ext === "jsonl" || ext === "json") {
        const { rows: parsed, errors } = parseJsonl(await file.text());
        reportErrors(errors);
        if (!parsed.length) {
          log("JSONL 为空或全部解析失败", "err");
          return;
        }
        appendRows(parsed);
      } else {
        const parsed = await parseExcel(await file.arrayBuffer());
        if (!parsed.length) {
          log("Excel 为空", "err");
          return;
        }
        appendRows(parsed);
      }
    } catch (err) {
      log(`解析失败：${/** @type {Error} */ (err).message}`, "err");
    }
  }

  /** @param {string[]} errors */
  function reportErrors(errors) {
    if (!errors.length) return;
    log(`${errors.length} 行解析失败：`, "warn");
    errors.slice(0, 5).forEach((e) => log(`  ${e}`, "warn"));
    if (errors.length > 5) log(`  ...还有 ${errors.length - 5} 条`, "warn");
  }

  /** @param {DragEvent} e */
  function onDrop(e) {
    e.preventDefault();
    dragging = false;
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  }

  function parsePasted() {
    if (!pasteText.trim()) {
      log("粘贴框是空的", "warn");
      return;
    }
    fileName.set("[剪贴板粘贴]");
    const { rows: parsed, errors } = parseJsonl(pasteText);
    reportErrors(errors);
    if (!parsed.length) {
      log("粘贴内容为空或全部解析失败", "err");
      return;
    }
    appendRows(parsed);
  }

  function fillExample() {
    pasteText =
      '{"题目":"【单选】关于行政处罚的说法，正确的是（ ）","答案":"B","解析":"### 答案速览\\nB。考点＝行政处罚设定权限。\\n\\n### 逐项拆解\\n- A. ❌ 坑在...\\n- B. ✅ ..."}\n' +
      '{"题目":"另一条示例题","答案":"C","解析":"简单解析内容"}';
  }

  function downloadExcel() {
    downloadExcelTemplate({
      fields: $fields,
      decks: $decks,
      modelName: $modelName,
      online: $online,
      log,
    }).catch((e) => log(`模板生成失败：${e.message}`, "err"));
  }
</script>

<div class="grid gap-3">
  <div class="flex flex-wrap gap-2">
    <Button disabled={!hasFields} onclick={downloadExcel}>下载 Excel 模板</Button>
    <Button
      ghost
      disabled={!hasFields}
      onclick={() =>
        downloadJsonlTemplate({
          fields: $fields,
          modelName: $modelName,
          deckName: $deckName,
          log,
        })}>下载 JSONL 模板</Button
    >
    <Button
      ghost
      disabled={!hasFields}
      onclick={() =>
        downloadCsvTemplate({
          fields: $fields,
          modelName: $modelName,
          online: $online,
          log,
        })}>CSV</Button
    >
  </div>

  <!-- 拖放上传 -->
  <div
    role="button"
    tabindex="0"
    class="cursor-pointer rounded-lg border-2 border-dashed px-6 py-7 text-center transition-colors {dragging
      ? 'border-primary bg-primary/10'
      : 'border-base-300 bg-base-200'}"
    onclick={() => fileInput?.click()}
    onkeydown={(e) => e.key === "Enter" && fileInput?.click()}
    ondragenter={(e) => {
      e.preventDefault();
      dragging = true;
    }}
    ondragover={(e) => {
      e.preventDefault();
      dragging = true;
    }}
    ondragleave={() => (dragging = false)}
    ondrop={onDrop}
  >
    <div><strong>拖 文件到这里</strong></div>
    <div class="mt-1 text-xs opacity-70">
      支持 .xlsx .xls .csv .jsonl .json，也可以点选
    </div>
    <input
      type="file"
      accept=".xlsx,.xls,.csv,.jsonl,.json"
      class="hidden"
      bind:this={fileInput}
      onchange={(e) => {
        const file = e.currentTarget.files?.[0];
        if (file) handleFile(file);
        e.currentTarget.value = "";
      }}
    />
  </div>
  {#if $fileName}
    <div class="rounded bg-base-200 px-2 py-1 text-xs opacity-70">
      当前数据来源：{$fileName}
    </div>
  {/if}

  <!-- 粘贴 JSONL -->
  <div>
    <Button ghost onclick={() => (pasteOpen = !pasteOpen)}>
      直接粘贴 JSONL 文本
    </Button>
    {#if pasteOpen}
      <div class="mt-2 grid gap-2">
        <div class="flex items-center justify-between text-xs opacity-70">
          <span>每行一个 JSON 对象，字段名要和模型字段一致。</span>
          <Button ghost size="xs" onclick={() => (pasteText = "")}>清空</Button>
        </div>
        <TextArea
          rows={6}
          placeholder={'{"题目":"...","答案":"B","解析":"..."}\n{"题目":"...","答案":"C","解析":"..."}'}
          bind:value={pasteText}
        />
        <div class="flex gap-2">
          <Button onclick={parsePasted}>解析并加入预览</Button>
          <Button ghost onclick={fillExample}>填一条示例</Button>
        </div>
      </div>
    {/if}
  </div>
</div>
