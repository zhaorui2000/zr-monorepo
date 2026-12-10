<script>
  import Button from "@zr/ui/Button";
  import Card from "@zr/ui/Card";
  import Checkbox from "@zr/ui/Checkbox";
  import Icon from "@zr/ui/Icon";
  import { fields, mediaFields, mediaLib } from "../store/index.js";

  // 字段变化时裁剪已失效的附件标记（保留已录入数据）
  $effect(() => {
    // 字段列表为空（未扫描/未填字段）时不裁剪，避免清掉刚恢复的缓存勾选
    if (!$fields.length) return;
    const valid = new Set($fields);
    const current = $mediaFields;
    const pruned = new Set([...current].filter((f) => valid.has(f)));
    if (pruned.size !== current.size) mediaFields.set(pruned);
  });

  /**
   * @param {string} name
   * @param {boolean} on
   */
  function toggleField(name, on) {
    const next = new Set($mediaFields);
    if (on) next.add(name);
    else next.delete(name);
    mediaFields.set(next);
  }

  /** @param {Event} e */
  function onUpload(e) {
    const input = /** @type {HTMLInputElement} */ (e.target);
    const next = new Map($mediaLib);
    for (const file of input.files ?? []) next.set(file.name, file);
    mediaLib.set(next);
    input.value = "";
  }

  /** @param {string} name */
  function removeMedia(name) {
    const next = new Map($mediaLib);
    next.delete(name);
    mediaLib.set(next);
  }
</script>

<Card title="③ 附件字段标记" border>
  <div class="text-sm leading-relaxed opacity-70">
    下面这些字段里放的是本地文件路径（图片/音频），工具会自动拷贝并改写引用。<br />
    常见扩展名：<code class="rounded bg-base-200 px-1 text-xs">.jpg .png .gif .webp</code>
    和 <code class="rounded bg-base-200 px-1 text-xs">.mp3 .wav .ogg .m4a</code>
  </div>

  <div class="mt-3">
    {#if $fields.length}
      <div class="flex flex-wrap gap-2">
        {#each $fields as f (f)}
          <Checkbox
            size="sm"
            className="rounded-full border border-base-300 px-2 py-1"
            checked={$mediaFields.has(f)}
            onchange={() => toggleField(f, !$mediaFields.has(f))}
          >
            {f}
          </Checkbox>
        {/each}
      </div>
      <div class="mt-2 text-sm opacity-70">
        {#if $mediaFields.size === 0}
          当前没有标记任何附件字段。如果某一列放的是本地图片/音频路径，请勾选。
        {:else}
          已标记 {$mediaFields.size} 个附件字段：{[...$mediaFields].join(", ")}
        {/if}
      </div>
    {:else}
      <div class="text-sm opacity-70">先选择模型才能看到字段</div>
    {/if}
  </div>

  <div class="mt-4">
    <div class="flex items-center gap-2">
      <input
        type="file"
        multiple
        accept="image/*,audio/*,.mp3,.wav,.ogg,.m4a,.jpg,.jpeg,.png,.gif,.webp"
        class="hidden"
        id="anki-maker-media-upload"
        onchange={onUpload}
      />
      <Button
        ghost
        onclick={() =>
          document.getElementById("anki-maker-media-upload")?.click()}
      >
        <Icon iconClass="icon-[material-symbols--folder-open-rounded]" />
        上传媒体文件
      </Button>
      <span class="text-sm opacity-70">{$mediaLib.size} 个</span>
    </div>
    {#if $mediaLib.size}
      <div class="mt-2 flex flex-wrap gap-2">
        {#each [...$mediaLib.keys()] as name (name)}
          <span
            class="flex items-center gap-1 rounded-full border border-base-300 px-2 py-1 text-sm"
          >
            {name}
            <Button
              ghost
              circle
              size="xs"
              aria-label="移除 {name}"
              onclick={() => removeMedia(name)}
            >
              <Icon iconClass="icon-[material-symbols--close-rounded]" />
            </Button>
          </span>
        {/each}
      </div>
    {/if}
    <div class="mt-2 text-sm leading-relaxed opacity-70">
      Excel 的附件字段里填
      <code class="rounded bg-base-200 px-1 text-xs">文件名.jpg</code> 或
      <code class="rounded bg-base-200 px-1 text-xs">文件夹/文件名.mp3</code>
      的 basename 部分（不带路径）即可，工具自动匹配。
    </div>
  </div>
</Card>
