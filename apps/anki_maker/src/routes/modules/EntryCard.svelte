<script>
  import Card from "@zr/ui/Card";
  import Tabs from "@zr/ui/Tabs";
  import BatchEntry from "./BatchEntry.svelte";
  import ManualEntry from "./ManualEntry.svelte";

  let active = $state("batch");
</script>

<Card title="④ 录入" border>
  <Tabs
    tabs={[
      { key: "batch", label: "批量录入（Excel / JSONL）" },
      { key: "manual", label: "手动录入" },
    ]}
    bind:active
  >
    {#snippet children()}
      <div class="mt-3">
        {#if active === "batch"}
          <BatchEntry />
        {:else}
          <ManualEntry />
        {/if}
      </div>
    {/snippet}
  </Tabs>
</Card>
