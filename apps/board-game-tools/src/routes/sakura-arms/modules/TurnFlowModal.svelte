<script>
  import Model from "@zr/ui/Model";
  import Button from "@zr/ui/Button";
  import Icon from "@zr/ui/Icon";
  import { game, FOCUS_MAX } from "../store/index.js";
  import {
    flow,
    closeFlow,
    handleGainFocus,
    handleReshuffle,
    focusResultText,
  } from "./flowWizard.svelte.js";

  const seat = $derived($game.activePlayer);
  const player = $derived($game.players[seat]);

  // 防误触：Model 已传 fullScreenCloseAble={false}，不再渲染点击遮罩即切换 checkbox
  // 的 modal-backdrop label，点弹窗外空白不会关闭向导（只能走底部「取消」或步骤按钮）。
  // 此 effect 仅作兜底：若 flow.modalOpen 仍被其他路径写成 false 且流程停在弹窗步骤
  // （0/2/3），将其视为「取消」并复位整个流程；付与步（step===1）由内联结算条负责。
  $effect(() => {
    if (!flow.modalOpen && flow.open && flow.step !== 1) closeFlow();
  });

  const STEP_META = [
    {
      key: "focus",
      title: "获得 1 点集中力",
      icon: "icon-[material-symbols--center-focus-strong-rounded]",
      desc: "回合开始阶段的第一项处理。集中力上限 2 点；若当前处于畏缩状态，本处理改为解除畏缩（即使集中已满）。",
    },
    {
      key: "tokens",
      title: "付与标记结算",
      icon: "icon-[material-symbols--token-rounded]",
      desc: "付与步已改为中央内联结算条：标记移入虚、双方命/装/气/集与距离调整都可直接在棋盘中央完成，不再使用弹窗。",
    },
    {
      key: "reshuffle",
      title: "重铸牌库（可选）",
      icon: "icon-[material-symbols--shuffle-rounded]",
      desc: "把剩余牌库、弃牌堆、已用堆洗成新牌库。重铸需要承受 1 点命伤；不重铸可直接进入下一步。",
    },
    {
      key: "draw",
      title: "抽取 2 张牌",
      icon: "icon-[material-symbols--style-rounded]",
      desc: "从牌库抽 2 张。牌库为空时，每抽 1 张改为承受 1 点焦躁伤害，可在「命」或「装」中扣减。确认后回合开始流程即完成。",
    },
  ];
</script>

<!--
  朝向契约：seat 0＝屏幕下端玩家1（正向阅读）；seat 1＝屏幕上端玩家2（其面板整体 rotate-180）。
  弹窗渲染在 overlay 层、不在玩家面板 DOM 内，因此方向必须显式绑到 modal-box：
  玩家2 行动时整个向导（标题/进度/步骤/按钮）旋转 180°，与其对坐视角一致。
  第 2 步「付与结算」不在本弹窗内：flow.step===1 时 modalOpen=false，
  由 CenterBoard 中央的 TokenSettlementBar 内联承接（随中央行一起旋转，零遮挡）。
-->
<Model
  bind:isShow={flow.modalOpen}
  fullScreenCloseAble={false}
  className="w-11/12 max-w-lg {seat === 1 ? 'rotate-180' : ''}"
>
  {#snippet title()}
    <span class="flex flex-wrap items-center gap-2 pr-8 text-xl sm:text-2xl">
      回合开始流程
      <span class="rounded-full bg-primary/10 px-2.5 py-0.5 text-sm font-black text-primary sm:text-base">
        第 {$game.turnCount} 回合 · 玩家 {seat + 1}
      </span>
    </span>
  {/snippet}

  <div
    class="flow-wizard flex flex-col gap-2.5 pb-1 sm:gap-3"
    data-flow-wizard
    data-step={flow.step}
  >
    <!-- 步骤进度：4 段圆点 -->
    <div class="flex items-center justify-between gap-1" aria-hidden="true">
      {#each STEP_META as meta, i (meta.key)}
        <div class="flex flex-1 items-center gap-1 last:flex-none">
          <div
            class="grid h-9 w-9 shrink-0 place-items-center rounded-full text-base font-black transition-colors sm:h-10 sm:w-10 sm:text-lg {i <
            flow.step
              ? 'bg-success text-success-content'
              : i === flow.step
                ? 'bg-primary text-primary-content ring-4 ring-primary/20'
                : 'bg-base-200 text-base-content/45'}"
            data-flow-dot={i}
            data-state={i < flow.step ? "done" : i === flow.step ? "active" : "todo"}
          >
            {i < flow.step ? "✓" : i + 1}
          </div>
          {#if i < STEP_META.length - 1}
            <div class="h-1.5 flex-1 rounded-full {i < flow.step ? "bg-success" : "bg-base-200"}"></div>
          {/if}
        </div>
      {/each}
    </div>

    <!-- 集中步完成反馈（进入后续弹窗步骤后保留在顶部；付与步在内联条内另有同款提示） -->
    {#if flow.lastResultKind && flow.step !== 1}
      <div
        class="rounded-2xl border-2 border-success/50 bg-success/10 px-3 py-2 text-sm font-black text-success sm:text-base"
        data-focus-result={flow.lastResultKind}
      >
        ✓ {focusResultText(flow.lastResultKind)}
      </div>
    {/if}

    <!-- 当前步骤卡片：切换时滑入，呈现「完成一个弹下一个」的向导感。
         step===1（付与）由内联结算条渲染，弹窗内不输出卡片。 -->
    {#key flow.step}
      {#if flow.step !== 1}
        {@const meta = STEP_META[flow.step]}
        <div
          class="step-card flex min-h-[260px] flex-col gap-2.5 rounded-3xl border-2 border-base-300/70 bg-base-100 p-4 shadow-sm sm:min-h-[280px] sm:gap-3 sm:p-5"
          data-flow-step={meta.key}
        >
          <div class="flex items-center gap-3">
            <div
              class="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary sm:h-14 sm:w-14"
            >
              <Icon iconClass="{meta.icon} text-2xl sm:text-3xl"></Icon>
            </div>
            <div class="min-w-0">
              <div class="text-xs font-black uppercase tracking-wider text-primary/70 sm:text-sm">
                第 {flow.step + 1} / {STEP_META.length} 步
              </div>
              <h3 class="text-xl font-black leading-tight sm:text-2xl">{meta.title}</h3>
            </div>
          </div>

          <p class="text-sm leading-relaxed text-base-content/75 sm:text-base">
            {meta.desc}
          </p>

          <div class="mt-auto flex flex-col gap-2.5 pt-2">
            {#if flow.step === 0}
              <div
                class="flex flex-wrap items-center gap-2 rounded-2xl bg-warning/10 px-3 py-2 text-sm font-bold sm:text-base"
              >
                <span>当前集中力：<b class="text-warning">{player.focus}/{FOCUS_MAX}</b></span>
                {#if player.statuses.fear}
                  <span class="rounded-full bg-warning px-2.5 py-0.5 text-warning-content">
                    畏缩中：点击将解除畏缩
                  </span>
                {/if}
              </div>
              <Button
                color="warning"
                size="lg"
                className="flow-focus-btn min-h-12 rounded-2xl text-base font-black sm:min-h-14 sm:text-xl"
                onclick={handleGainFocus}
              >
                <Icon
                  iconClass="icon-[material-symbols--center-focus-strong-rounded] text-2xl sm:text-3xl"
                ></Icon>
                获得集中力并继续
              </Button>
            {:else if flow.step === 2}
              <Button
                color="error"
                size="lg"
                className="min-h-12 rounded-2xl text-base font-black sm:min-h-14 sm:text-xl"
                onclick={() => handleReshuffle(true)}
              >
                <Icon iconClass="icon-[material-symbols--shuffle-rounded] text-2xl sm:text-3xl"></Icon>
                重铸并 −1 命
              </Button>
              <Button
                size="lg"
                className="flow-next-btn min-h-12 rounded-2xl text-base font-black sm:min-h-14 sm:text-xl"
                onclick={() => handleReshuffle(false)}
              >
                不重铸，下一步
                <Icon iconClass="icon-[material-symbols--arrow-forward-rounded] text-2xl sm:text-3xl"></Icon>
              </Button>
            {:else if flow.step === 3}
              <!-- 末步：抽牌确认即完成整个回合开始流程并关闭 -->
              <Button
                color="success"
                size="lg"
                className="flow-finish-btn min-h-12 rounded-2xl text-base font-black sm:min-h-14 sm:text-xl"
                onclick={closeFlow}
              >
                <Icon
                  iconClass="icon-[material-symbols--check-circle-rounded] text-2xl sm:text-3xl"
                ></Icon>
                已抽 2 张牌，完成回合开始流程
              </Button>
            {/if}
          </div>
        </div>
      {/if}
    {/key}

    <div class="flex items-center justify-between gap-3 border-t border-base-300/70 pt-2">
      <button
        type="button"
        class="rounded-xl px-3 py-2 text-sm font-bold opacity-60 underline-offset-2 hover:opacity-100 hover:underline sm:text-base"
        onclick={closeFlow}
      >
        取消（稍后可点「回合流程」重开）
      </button>
      <span class="text-sm font-black text-primary sm:text-base"
        >{flow.step + 1} / {STEP_META.length}</span
      >
    </div>
  </div>
</Model>

<style>
  .step-card {
    animation: sakura-flow-step-in 200ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  @keyframes sakura-flow-step-in {
    from {
      opacity: 0;
      transform: translateX(32px) scale(0.985);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .step-card {
      animation: none;
    }
  }
</style>
