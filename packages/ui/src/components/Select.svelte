<script>
  import { cva } from "class-variance-authority";
  import { cn } from "./common/cn.js";
  import { colorVariants, sizeVariants } from "./common/variants.js";

  let {
    legend = "",
    label = "",
    disabled = false,
    color = "",
    size = "",
    ghost = false,
    value = $bindable(""),
    className = "",
    children = undefined,
    ...restProps
  } = $props();

  const selectVariants = cva("select", {
    variants: {
      ghost: {
        true: "select-ghost",
      },
      color: colorVariants.select,
      size: sizeVariants.select,
    },
  });
</script>

<fieldset class={cn("fieldset", className)}>
  {#if legend}
    <legend class="fieldset-legend">{legend}</legend>
  {/if}
  <select
    {disabled}
    class={cn(selectVariants({ color, size, ghost }), "w-full")}
    bind:value
    {...restProps}>
    {@render children?.()}
  </select>
  {#if label}
    <div class="fieldset-label">{label}</div>
  {/if}
</fieldset>
