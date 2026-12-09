<script>
  import ConnectionCard from "./modules/ConnectionCard.svelte";
  import ModelDeckCard from "./modules/ModelDeckCard.svelte";
  import MediaCard from "./modules/MediaCard.svelte";
  import EntryCard from "./modules/EntryCard.svelte";
  import PreviewCard from "./modules/PreviewCard.svelte";
  import ExecuteCard from "./modules/ExecuteCard.svelte";
</script>

<div class="grid h-full grid-rows-[auto_1fr] overflow-hidden">
  <header class="px-4 pt-3 pb-1">
    <h1 class="text-2xl font-bold">Anki 制卡工具</h1>
    <p class="text-sm opacity-70">
      Excel 批量导入 → Anki 卡片，支持在线直写（AnkiConnect）和离线导出两种模式
    </p>
  </header>
  <div
    class="grid min-h-0 grid-rows-2 gap-3 overflow-hidden p-3 lg:grid-cols-[22rem_1fr] lg:grid-rows-1"
  >
    <!-- 左栏：配置（独立滚动，卡片不压缩，由栏作为滚动容器） -->
    <div class="flex min-h-0 flex-col gap-3 overflow-y-auto [&>*]:shrink-0">
      <ConnectionCard />
      <ModelDeckCard />
      <MediaCard />
    </div>
    <!-- 右栏：操作（独立滚动，卡片不压缩，由栏作为滚动容器） -->
    <div class="flex min-h-0 flex-col gap-3 overflow-y-auto [&>*]:shrink-0">
      <EntryCard />
      <PreviewCard />
      <ExecuteCard />
    </div>
  </div>
</div>
