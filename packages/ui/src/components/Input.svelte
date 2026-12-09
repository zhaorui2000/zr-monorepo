<script>
  import { cva } from "class-variance-authority";
  import { cn } from "./common/cn.js";
  import { colorVariants, sizeVariants } from "./common/variants.js";

  let {
    placeholder = "",
    legend = "",
    label = "",
    disabled = false,
    readonly = false,
    type = "text",
    color = "",
    size = "",
    ghost = false,
    value = $bindable(""),
    className = "",
    ...restProps
  } = $props();

  const inputVariants = cva("input", {
    variants: {
      ghost: {
        true: "input-ghost",
      },
      color: colorVariants.input,
      size: sizeVariants.input,
    },
  });
</script>

<fieldset class={cn("fieldset", className)}>
  {#if legend}
    <legend class="fieldset-legend">{legend}</legend>
  {/if}
  <input
    {type}
    {disabled}
    {readonly}
    {placeholder}
    class={cn(inputVariants({ color, size, ghost }), "w-full")}
    bind:value
    {...restProps} />
  {#if label}
    <div class="fieldset-label">{label}</div>
  {/if}
</fieldset>
