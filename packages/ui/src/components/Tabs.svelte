<script>
  import { cva } from "class-variance-authority";
  import { cn } from "./common/cn.js";

  let {
    tabs = [],
    active = $bindable(""),
    variant = "border",
    className = "",
    /** @type {import("svelte").Snippet | undefined} */
    children = undefined,
    ...restProps
  } = $props();

  const tabListVariants = cva("tabs", {
    variants: {
      variant: {
        border: "tabs-border",
        box: "tabs-box",
        lift: "tabs-lift",
      },
    },
  });
</script>

<div class={cn("w-full", className)} {...restProps}>
  <div
    role="tablist"
    class={cn(tabListVariants({ variant: /** @type {any} */ (variant) }))}
  >
    {#each tabs as tab (tab.key)}
      <button
        type="button"
        role="tab"
        class={cn("tab", active === tab.key && "tab-active")}
        aria-selected={active === tab.key}
        onclick={() => (active = tab.key)}>{tab.label}</button>
      {/each}
  </div>
  {#if children}
    {@render children()}
  {/if}
</div>
