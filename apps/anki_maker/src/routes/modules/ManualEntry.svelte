<script>
  import { tick } from "svelte";
  import Button from "@zr/ui/Button";
  import TextArea from "@zr/ui/TextArea";
  import {
    deckName,
    editRequest,
    fields,
    log,
    mediaLib,
    rows,
  } from "../store/index.js";

  /** @type {Record<string, string>} */
  let values = $state({});
  let status = $state("");
  /** 最近聚焦的输入区（媒体文件名插入的目标） */
  /** @type {HTMLTextAreaElement | null} */
  let lastEl = null;
  let lastField = "";

  // 从预览「编辑」载入一行数据
  $effect(() => {
    const req = $editRequest;
    if (!req) return;
    /** @type {Record<string, string>} */
    const next = {};
    for (const f of fields.get()) next[f] = req.row[f] ?? "";
    values = next;
    status = "已载入该行数据，修改后点「添加到预览」重新加入";
  });

  /**
   * 生成记录聚焦输入区的处理函数（媒体文件名插入的目标）
   * @param {string} name
   */
  function createFocusHandler(name) {
    return (/** @type {FocusEvent} */ e) => {
      lastField = name;
      lastEl = /** @type {HTMLTextAreaElement} */ (e.target);
    };
  }

  /**
   * 生成字段输入处理函数
   * @param {string} name
   */
  function createInputHandler(name) {
    return (/** @type {Event} */ e) => {
      values[name] = /** @type {HTMLTextAreaElement} */ (
        e.currentTarget
      ).value;
    };
  }

  /**
   * 把媒体文件名插入最近聚焦的字段（光标处）
   * @param {string} name
   */
  async function insertMedia(name) {
    const el = lastEl;
    const field = lastField;
    if (!el || !field) return;
    const value = values[field] ?? "";
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const before = value.slice(0, start);
    const after = value.slice(end);
    const sep = before && !/\s$/.test(before) ? " " : "";
    const insert = sep + name + " ";
    values[field] = before + insert + after;
    await tick();
    el.focus();
    const pos = (before + insert).length;
    el.setSelectionRange(pos, pos);
  }

  function addCard() {
    /** @type {Record<string, string>} */
    const row = { 牌组: $deckName };
    let hasContent = false;
    for (const f of $fields) {
      const v = (values[f] ?? "").trim();
      row[f] = v;
      if (v) hasContent = true;
    }
    if (!hasContent) {
      status = "请至少填写一个字段";
      return;
    }
    const total = rows.get().length + 1;
    rows.set([...rows.get(), row]);
    status = `已加入预览，当前共 ${total} 张（可继续录入）`;
    log(`手动录入第 ${total} 张（牌组：${$deckName}）`, "ok");
    clear();
  }

  function clear() {
    for (const f of $fields) values[f] = "";
    editRequest.set(null);
    status = "";
  }
</script>

{#if $fields.length}
  <div class="grid gap-3">
    <div class="text-sm opacity-70">
      本页录入的卡片都会写入当前牌组：<strong class="opacity-100"
        >{$deckName}</strong
      >
      （换牌组请在左侧「默认牌组」里选）
    </div>
    {#each $fields as f (f)}
      <TextArea
        legend={f}
        rows={2}
        value={values[f] ?? ""}
        oninput={createInputHandler(f)}
        onfocus={createFocusHandler(f)}
      />
    {/each}
    {#if $mediaLib.size}
      <div class="flex flex-wrap items-center gap-2 text-sm opacity-70">
        点击插入图片名：
        {#each [...$mediaLib.keys()] as name (name)}
          <button
            type="button"
            class="cursor-pointer rounded-full border border-base-300 px-2 py-0.5 text-xs hover:bg-base-200"
            onclick={() => insertMedia(name)}
          >
            {name}
          </button>
        {/each}
      </div>
    {/if}
    <div class="flex gap-2">
      <Button onclick={addCard}>添加到预览</Button>
      <Button ghost onclick={clear}>清空</Button>
    </div>
    {#if status}
      <div class="text-sm text-success">{status}</div>
    {/if}
  </div>
{:else}
  <div class="py-10 text-center text-sm opacity-70">
    请先在左侧选择卡片模型（或填写字段）
  </div>
{/if}
