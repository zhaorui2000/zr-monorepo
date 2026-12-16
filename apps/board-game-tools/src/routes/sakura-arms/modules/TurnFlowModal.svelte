<script>
  import Model from "@zr/ui/Model";
  import Button from "@zr/ui/Button";
  import Icon from "@zr/ui/Icon";
  import { game, FOCUS_MAX, gainConcentration, changeSharedResource, changePlayerResource } from "../store/index.js";

  /** @type {{ open?: boolean }} */
  let { open = $bindable(false) } = $props();

  const seat = $derived($game.activePlayer);
  const player = $derived($game.players[seat]);
  const voidValue = $derived($game.void);

  /** 当前向导步骤：0 集中 / 1 付与 / 2 重铸 / 3 抽牌 / 4 行动结束 */
  let step = $state(0);
  /** 集中步结算结果，用于进入下一步后展示完成反馈；null 表示本会话尚未结算 */
  let lastResultKind = $state(
    /** @type {null | "gained" | "fear-cleared" | "capped" | "already"} */ (null),
  );
  /** 本次向导内两位玩家各自成功移入虚的付与标记数（仅操作反馈，权威值是 $game.void） */
  let moved = $state([0, 0]);
  /** 移入操作的座位流水，用于按顺序撤销误点 */
  let moveLog = $state(/** @type {number[]} */ ([]));
  /** 打开向导时的虚值，用于展示本次净移入数量 */
  let voidAtOpen = $state(0);

  // 每次打开都按 store 中的幂等标记决定起点：
  // 本回合集中步若已结算（含面板按钮/上次向导），直接从第 2 步开始。
  // 注意只读取 open 作为响应式依赖，game.get() 不建立追踪，避免结算后 effect 重跑覆盖反馈。
  $effect(() => {
    if (open) {
      const s = game.get();
      const done = s.focusResolvedTurns[s.activePlayer] === s.turnCount;
      step = done ? 1 : 0;
      lastResultKind = done ? "already" : null;
      moved = [0, 0];
      moveLog = [];
      voidAtOpen = s.void;
    } else {
      step = 0;
      lastResultKind = null;
      moved = [0, 0];
      moveLog = [];
      voidAtOpen = 0;
    }
  });

  /** 本次向导净移入虚的标记数 */
  const movedTotal = $derived(moved[0] + moved[1]);

  const STEP_META = [
    {
      key: "focus",
      title: "获得 1 点集中力",
      icon: "icon-[material-symbols--center-focus-strong-rounded]",
      desc: "回合开始阶段的第一项处理。集中力上限 2 点；若当前处于畏缩状态，本处理改为解除畏缩（即使集中已满）。",
    },
    {
      key: "tokens",
      title: "付与标记移入虚",
      icon: "icon-[material-symbols--token-rounded]",
      desc: "每张付与牌上的 1 个标记移入虚。按玩家清点，有几张就点几次下方按钮，中央「虚」同步 +1；点错可撤销。",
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
      desc: "从牌库抽 2 张。牌库为空时，每抽 1 张改为承受 1 点焦躁伤害，可在「命」或「装」中扣减。",
    },
    {
      key: "main",
      title: "主要阶段行动结束",
      icon: "icon-[material-symbols--swords-rounded]",
      desc: "完成 1 次普通行动或贯穿行动后确认。确认后本回合开始流程全部结束，可切换回合给对手。",
    },
  ];

  /**
   * @param {NonNullable<typeof lastResultKind>} kind
   * @returns {string}
   */
  function resultText(kind) {
    if (kind === "gained") return `集中力 +1，当前为 ${game.get().players[seat].focus}/${FOCUS_MAX}`;
    if (kind === "fear-cleared") return "畏缩已解除（按规则本回合不获得集中力）";
    if (kind === "capped") return `集中力已满 ${FOCUS_MAX} 点，本次未增加`;
    return "本回合集中力已结算，无需重复获得";
  }

  /** 第 1 步：实际结算集中力，完成后自动弹出下一步 */
  function handleGainFocus() {
    const kind = gainConcentration(seat);
    lastResultKind = /** @type {typeof lastResultKind} */ (kind);
    step = 1;
  }

  /**
   * 第 2 步：把某玩家 1 张付与牌上的标记移入虚。
   * 虚达到上限时 store 返回 false，本地计数不增加（权威值以 store 为准）。
   * @param {number} tokenSeat
   */
  function moveTokenToVoid(tokenSeat) {
    if (changeSharedResource("void", 1)) {
      moved[tokenSeat] += 1;
      moveLog.push(tokenSeat);
    }
  }

  /** 撤销最近一次移入：虚 −1 并回退对应玩家的计数 */
  function undoLastMove() {
    const lastSeat = moveLog.pop();
    if (lastSeat === undefined) return;
    if (changeSharedResource("void", -1)) {
      moved[lastSeat] = Math.max(0, moved[lastSeat] - 1);
    } else {
      // 理论不可达（刚刚 +1 成功）；若 store 拒绝回退则恢复流水
      moveLog.push(lastSeat);
    }
  }

  /**
   * 第 3 步：选择是否付出 1 命重铸，随后自动弹出抽牌步。
   * @param {boolean} withLifeCost
   */
  function handleReshuffle(withLifeCost) {
    if (withLifeCost) changePlayerResource(seat, "life", -1);
    step = 3;
  }

  function goNext() {
    if (step < STEP_META.length - 1) step += 1;
  }

  function finish() {
    open = false;
  }
</script>

<!--
  朝向契约：seat 0＝屏幕下端玩家1（正向阅读）；seat 1＝屏幕上端玩家2（其面板整体 rotate-180）。
  弹窗渲染在 overlay 层、不在玩家面板 DOM 内，因此方向必须显式绑到 modal-box：
  玩家2 行动时整个向导（标题/进度/步骤/按钮）旋转 180°，与其对坐视角一致。
-->
<Model
  bind:isShow={open}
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
    data-step={step}
  >
    <!-- 步骤进度：5 段圆点 -->
    <div class="flex items-center justify-between gap-1" aria-hidden="true">
      {#each STEP_META as meta, i (meta.key)}
        <div class="flex flex-1 items-center gap-1 last:flex-none">
          <div
            class="grid h-9 w-9 shrink-0 place-items-center rounded-full text-base font-black transition-colors sm:h-10 sm:w-10 sm:text-lg {i <
            step
              ? 'bg-success text-success-content'
              : i === step
                ? 'bg-primary text-primary-content ring-4 ring-primary/20'
                : 'bg-base-200 text-base-content/45'}"
            data-flow-dot={i}
            data-state={i < step ? "done" : i === step ? "active" : "todo"}
          >
            {i < step ? "✓" : i + 1}
          </div>
          {#if i < STEP_META.length - 1}
            <div class="h-1.5 flex-1 rounded-full {i < step ? "bg-success" : "bg-base-200"}"></div>
          {/if}
        </div>
      {/each}
    </div>

    <!-- 集中步完成反馈（进入后续步骤后保留在顶部） -->
    {#if lastResultKind && step >= 1}
      <div
        class="rounded-2xl border-2 border-success/50 bg-success/10 px-3 py-2 text-sm font-black text-success sm:text-base"
        data-focus-result={lastResultKind}
      >
        ✓ {resultText(lastResultKind)}
      </div>
    {/if}

    <!-- 当前步骤卡片：切换时滑入，呈现「完成一个弹下一个」的向导感 -->
    {#key step}
      {@const meta = STEP_META[step]}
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
              第 {step + 1} / 5 步
            </div>
            <h3 class="text-xl font-black leading-tight sm:text-2xl">{meta.title}</h3>
          </div>
        </div>

        <p class="text-sm leading-relaxed text-base-content/75 sm:text-base">
          {meta.desc}
        </p>

        <div class="mt-auto flex flex-col gap-2.5 pt-2">
          {#if step === 0}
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
          {:else if step === 1}
            <!-- 虚的权威总量（与中央虚格是同一个 store 值）+ 本次净移入反馈 -->
            <div
              class="flex items-center justify-between gap-2 rounded-2xl border-2 border-secondary/40 bg-secondary/10 px-3 py-2"
              data-flow-void-bar
            >
              <span class="flex items-center gap-2 text-base font-black sm:text-lg">
                <Icon
                  iconClass="icon-[material-symbols--delete-outline-rounded] text-2xl text-secondary sm:text-3xl"
                ></Icon>
                虚（废弃结晶）
              </span>
              <span class="flex items-baseline gap-2">
                <b
                  class="text-3xl tabular-nums text-secondary sm:text-4xl"
                  data-flow-void-value>{voidValue}</b
                >
                {#if movedTotal > 0}
                  <span
                    class="rounded-full bg-success px-2 py-0.5 text-sm font-black text-success-content"
                    data-flow-moved-total
                  >
                    本次 +{movedTotal}
                  </span>
                {/if}
              </span>
            </div>

            <!-- 两位玩家各自清点自己的付与牌：每张点一次，虚同步 +1（紧凑横排，压低弹窗高度） -->
            <div class="grid grid-cols-2 gap-2 sm:gap-2.5">
              {#each [0, 1] as tokenSeat (tokenSeat)}
                <div
                  class="flex flex-col gap-1.5 rounded-2xl border-2 border-base-300 bg-base-100 p-2 shadow-sm sm:gap-2 sm:p-2.5"
                  data-token-player={tokenSeat}
                >
                  <div class="flex items-center justify-between gap-1">
                    <div class="truncate text-sm font-black opacity-80 sm:text-base">
                      玩家 {tokenSeat + 1}
                      <span class="font-bold opacity-60">{tokenSeat === 0 ? "·下方" : "·上方"}</span>
                    </div>
                    <div class="flex shrink-0 items-baseline gap-0.5">
                      {#key moved[tokenSeat]}
                        <span
                          class="moved-bump inline-block text-2xl font-black tabular-nums text-primary sm:text-3xl"
                          data-moved-count={tokenSeat}>{moved[tokenSeat]}</span
                        >
                      {/key}
                      <span class="text-[11px] font-bold opacity-60 sm:text-xs">个</span>
                    </div>
                  </div>
                  <Button
                    color={tokenSeat === 0 ? "primary" : "secondary"}
                    size="md"
                    className="token-move-btn min-h-11 w-full rounded-xl text-base font-black sm:min-h-12 sm:text-lg"
                    aria-label="玩家{tokenSeat + 1} 付与标记移入虚"
                    onclick={() => moveTokenToVoid(tokenSeat)}
                  >
                    <Icon iconClass="icon-[material-symbols--add-rounded] text-xl sm:text-2xl"></Icon>
                    移入 1 个
                  </Button>
                </div>
              {/each}
            </div>

            <button
              type="button"
              class="flex min-h-11 items-center justify-center gap-1.5 self-center rounded-xl px-4 py-2 text-sm font-bold opacity-70 underline-offset-2 transition active:scale-95 enabled:hover:opacity-100 enabled:hover:underline disabled:opacity-35 sm:text-base"
              onclick={undoLastMove}
              disabled={moveLog.length === 0}
              aria-label="撤销上一个付与标记移入"
            >
              <Icon iconClass="icon-[material-symbols--undo-rounded] text-xl"></Icon>
              撤销上一个移入
              {#if moveLog.length > 0}
                （玩家 {moveLog[moveLog.length - 1] + 1}）
              {/if}
            </button>

            <Button
              color="primary"
              size="lg"
              className="flow-next-btn min-h-12 rounded-2xl text-base font-black sm:min-h-14 sm:text-xl"
              onclick={goNext}
            >
              付与标记已全部移入虚，下一步
              <Icon iconClass="icon-[material-symbols--arrow-forward-rounded] text-2xl sm:text-3xl"></Icon>
            </Button>
          {:else if step === 2}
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
          {:else if step === 3}
            <Button
              color="primary"
              size="lg"
              className="flow-next-btn min-h-12 rounded-2xl text-base font-black sm:min-h-14 sm:text-xl"
              onclick={goNext}
            >
              已抽 2 张牌，下一步
              <Icon iconClass="icon-[material-symbols--arrow-forward-rounded] text-2xl sm:text-3xl"></Icon>
            </Button>
          {:else}
            <Button
              color="success"
              size="lg"
              className="min-h-12 rounded-2xl text-base font-black sm:min-h-14 sm:text-xl"
              onclick={finish}
            >
              <Icon iconClass="icon-[material-symbols--check-circle-rounded] text-2xl sm:text-3xl"></Icon>
              完成回合开始流程
            </Button>
          {/if}
        </div>
      </div>
    {/key}

    <div class="flex items-center justify-between gap-3 border-t border-base-300/70 pt-2">
      <button
        type="button"
        class="rounded-xl px-3 py-2 text-sm font-bold opacity-60 underline-offset-2 hover:opacity-100 hover:underline sm:text-base"
        onclick={finish}
      >
        取消（稍后可点「回合流程」重开）
      </button>
      <span class="text-sm font-black text-primary sm:text-base">{step + 1} / 5</span>
    </div>
  </div>
</Model>

<style>
  .step-card {
    animation: sakura-flow-step-in 200ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  .moved-bump {
    animation: sakura-moved-bump 280ms cubic-bezier(0.22, 1, 0.36, 1) both;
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

  @keyframes sakura-moved-bump {
    0% {
      transform: scale(1);
    }
    40% {
      transform: scale(1.45);
    }
    100% {
      transform: scale(1);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .step-card,
    .moved-bump {
      animation: none;
    }
  }
</style>
