<script>
  import Button from "@zr/ui/Button";
  import Card from "@zr/ui/Card";
  import Table from "@zr/ui/Table";
  import { log, requestEdit, rows } from "../store/index.js";

  const MAX_DISPLAY = 200;

  const headers = $derived($rows.length ? Object.keys($rows[0]) : []);
  const displayRows = $derived($rows.slice(0, MAX_DISPLAY));

  /** @param {number} index */
  function deleteRow(index) {
    rows.set($rows.filter((_, i) => i !== index));
  }

  /**
   * 编辑一行：送入手动录入页，并从预览移除
   * @param {number} index
   */
  function editRow(index) {
    requestEdit($rows[index]);
    rows.set($rows.filter((_, i) => i !== index));
    log("已把该行送入「手动录入」，修改后点「添加到预览」重新加入", "info");
  }
</script>

<Card title="⑤ 预览" border>
  {#if !$rows.length}
    <div class="py-10 text-center text-sm opacity-70">
      还没有数据，请先在上方录入或导入
    </div>
  {:else}
    <Table size="sm" className="w-full">
      {#snippet thead()}
        <tr>
          {#each headers as h (h)}
            <th>{h}</th>
          {/each}
          <th class="w-28">操作</th>
        </tr>
      {/snippet}
      {#snippet tbody()}
        {#each displayRows as row, i (i)}
          <tr>
            {#each headers as h (h)}
              <td class="max-w-64 truncate" title={String(row[h] ?? "")}>
                {String(row[h] ?? "").replace(/\n/g, "⏎")}
              </td>
            {/each}
            <td>
              <div class="flex gap-1">
                <Button ghost size="xs" onclick={() => editRow(i)}>编辑</Button>
                <Button ghost size="xs" onclick={() => deleteRow(i)}>删除</Button>
              </div>
            </td>
          </tr>
        {/each}
      {/snippet}
    </Table>
    <div class="mt-2 text-xs opacity-70">
      {#if $rows.length > MAX_DISPLAY}
        只显示前 {MAX_DISPLAY} 行，共 {$rows.length} 行
      {:else}
        共 {$rows.length} 行
      {/if}
    </div>
  {/if}
</Card>
