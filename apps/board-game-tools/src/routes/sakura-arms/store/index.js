import { atom } from "nanostores";
import { persistentAtom } from "@nanostores/persistent";
import { produce } from "immer";

// --------------------- [ 常量：新幕官方默认值 ] ---------------------
export const CHERRY_TOTAL = 36; // 樱花结晶总数（默认 setup 守恒）
export const LIFE_INIT = 10; // 命初始 10
export const EQUIP_INIT = 3; // 装初始 3，上限 5
export const EQUIP_MAX = 5;
export const FOCUS_INIT_FIRST = 0; // 先手集中力 0
export const FOCUS_INIT_SECOND = 1; // 后手集中力 1
export const FOCUS_MAX = 2; // 集中力上限 2
export const DISTANCE_INIT = 10; // 距初始/上限 10
export const DISTANCE_MAX = 10;
export const CLOSE_DISTANCE = 2; // 近身距离：距 <= 2 时前进被脱离替代
export const HISTORY_LIMIT = 100;
export const STORAGE_KEY = "sakura-arms-game-v1";

// --------------------- [ 类型 ] ---------------------
/**
 * @typedef {Object} PlayerState
 * @property {number} life 命（生命，归 0 败北）
 * @property {number} equip 装（护甲区樱花结晶）
 * @property {number} aura 气（王牌费用区樱花结晶）
 * @property {number} focus 集中力（0~2）
 * @property {Record<string, boolean>} statuses 状态标记表（畏缩等，可扩展）
 *
 * @typedef {Object} GameState
 * @property {[PlayerState, PlayerState]} players 座位 0=屏幕下端玩家，1=屏幕上端玩家
 * @property {number} distance 距（双方共享）
 * @property {number} void 虚（双方共享的废弃结晶区）
 * @property {number} closeDistance 达人距（近身距离阈值，默认 2，可被卡牌效果临时调整）
 * @property {0|1} activePlayer 当前回合玩家座位
 * @property {0|1} firstPlayer 本局先手座位
 * @property {number} turnCount 全局回合序号（先手第 1 回合=1，每次切换 +1）
 * @property {[number, number]} turnsPlayed 两位玩家各自已进入的个人回合序号（含当前回合，初始 1/0 或 0/1）
 * @property {[number | null, number | null]} focusResolvedTurns 按座位记录集中开始步骤已结算的全局回合号（向导重开幂等用；切回合后旧号自然不匹配）
 */

/**
 * 己方四项资源格定义，顺序即「气、集中力、命、装」四方格顺序。
 * max 同时用于 + 按钮的硬上限；特殊卡牌造成的超额可由后续扩展放开。
 */
export const PLAYER_RESOURCES = /** @type {const} */ ([
  { key: "aura", label: "气", fullLabel: "蓄气", max: CHERRY_TOTAL, tone: "accent" },
  { key: "focus", label: "集中", fullLabel: "集中力", max: FOCUS_MAX, tone: "warning" },
  { key: "life", label: "命", fullLabel: "生命", max: LIFE_INIT, tone: "error" },
  { key: "equip", label: "装", fullLabel: "装备", max: EQUIP_MAX, tone: "primary" },
]);

/** 中央共享资源格定义 */
export const SHARED_RESOURCES = /** @type {const} */ ([
  { key: "distance", label: "距", fullLabel: "双方距离", max: DISTANCE_MAX, tone: "info" },
  { key: "void", label: "虚", fullLabel: "废弃结晶", max: CHERRY_TOTAL, tone: "neutral" },
]);

/**
 * 可切换状态定义。以后需要新增状态时，只需在此追加一项，
 * 右下角状态区会自动渲染对应按钮（状态值存于 player.statuses[id]）。
 */
export const STATUS_DEFS = /** @type {const} */ ([
  {
    id: "fear",
    label: "畏缩",
    tone: "warning",
    description: "畏缩状态下获得集中力时，不增加集中力，改为解除畏缩",
  },
]);

/** 各樱花结晶区域的容量上限（集中力不属于樱花结晶） */
const AREA_MAX = {
  life: LIFE_INIT,
  equip: EQUIP_MAX,
  aura: CHERRY_TOTAL,
  distance: DISTANCE_MAX,
  void: CHERRY_TOTAL,
};

// --------------------- [ 纯工具 ] ---------------------
/**
 * @param {number} value
 * @param {number} min
 * @param {number} max
 */
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * @param {unknown} value
 * @param {number} fallback
 * @param {number} min
 * @param {number} max
 */
function clampNumber(value, fallback, min, max) {
  return typeof value === "number" && Number.isFinite(value)
    ? clamp(Math.trunc(value), min, max)
    : fallback;
}

/**
 * @param {0|1} firstPlayer
 * @param {number} seat
 * @returns {PlayerState}
 */
function createPlayer(firstPlayer, seat) {
  const isFirst = firstPlayer === seat;
  return {
    life: LIFE_INIT,
    equip: EQUIP_INIT,
    aura: 0,
    focus: isFirst ? FOCUS_INIT_FIRST : FOCUS_INIT_SECOND,
    statuses: Object.fromEntries(STATUS_DEFS.map((s) => [s.id, false])),
  };
}

/**
 * 初始局面：命 10 / 装 3 / 气 0 / 距 10 / 虚 0，
 * 先手集中力 0、后手集中力 1。
 * @param {0|1} [firstPlayer]
 * @returns {GameState}
 */
export function createInitialState(firstPlayer = 0) {
  const first = firstPlayer === 1 ? 1 : 0;
  return {
    players: [createPlayer(first, 0), createPlayer(first, 1)],
    distance: DISTANCE_INIT,
    void: 0,
    closeDistance: CLOSE_DISTANCE,
    activePlayer: first,
    firstPlayer: first,
    turnCount: 1,
    // 先手正处于自己的第 1 回合，后手尚未进入（切换后变为 1）
    turnsPlayed: first === 0 ? [1, 0] : [0, 1],
    focusResolvedTurns: [null, null],
  };
}

/**
 * 合并/校验 localStorage 读回的存档，缺字段时回退默认值，
 * 避免旧版本或脏数据导致页面崩溃。
 * @param {unknown} raw
 * @returns {GameState}
 */
function normalizeState(raw) {
  const fallback = createInitialState(0);
  if (!raw) return fallback;
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== "object") return fallback;
    const first = parsed.firstPlayer === 1 ? 1 : 0;
    const init = createInitialState(first);
    if (Array.isArray(parsed.players) && parsed.players.length === 2) {
      init.players = parsed.players.map(
        (/** @type {any} */ rawPlayer, /** @type {number} */ seat) => {
        const base = init.players[seat];
        const p = rawPlayer && typeof rawPlayer === "object" ? rawPlayer : {};
        const statuses = { ...base.statuses };
        if (p.statuses && typeof p.statuses === "object") {
          for (const def of STATUS_DEFS) {
            statuses[def.id] = Boolean(p.statuses[def.id]);
          }
        }
        return {
          life: clampNumber(p.life, base.life, 0, AREA_MAX.life),
          equip: clampNumber(p.equip, base.equip, 0, AREA_MAX.equip),
          aura: clampNumber(p.aura, base.aura, 0, AREA_MAX.aura),
          focus: clampNumber(p.focus, base.focus, 0, FOCUS_MAX),
          statuses,
        };
      });
    }
    init.distance = clampNumber(parsed.distance, init.distance, 0, DISTANCE_MAX);
    init.void = clampNumber(parsed.void, init.void, 0, CHERRY_TOTAL);
    init.closeDistance = clampNumber(
      parsed.closeDistance,
      init.closeDistance,
      0,
      DISTANCE_MAX,
    );
    init.activePlayer = parsed.activePlayer === 1 ? 1 : 0;
    init.turnCount = clampNumber(parsed.turnCount, init.turnCount, 1, 9999);
    if (Array.isArray(parsed.turnsPlayed) && parsed.turnsPlayed.length === 2) {
      init.turnsPlayed = [
        clampNumber(parsed.turnsPlayed[0], init.turnsPlayed[0], 0, 9999),
        clampNumber(parsed.turnsPlayed[1], init.turnsPlayed[1], 0, 9999),
      ];
    }
    // 一致性兜底：当前行动玩家必然已进入自己的当前回合（序号至少为 1）
    if (init.turnsPlayed[init.activePlayer] < 1) {
      init.turnsPlayed[init.activePlayer] = 1;
    }
    // 集中步结算标记按座位分别校验；兼容旧版单值 focusResolvedTurn（迁移给当时的行动玩家）
    const frt = parsed.focusResolvedTurns;
    if (Array.isArray(frt) && frt.length === 2) {
      // 显式两元素字面量，保证推断为 [number | null, number | null] 元组
      init.focusResolvedTurns = [
        typeof frt[0] === "number" && frt[0] >= 1 && frt[0] <= init.turnCount
          ? Math.floor(frt[0])
          : null,
        typeof frt[1] === "number" && frt[1] >= 1 && frt[1] <= init.turnCount
          ? Math.floor(frt[1])
          : null,
      ];
    } else if (
      typeof parsed.focusResolvedTurn === "number" &&
      parsed.focusResolvedTurn >= 1 &&
      parsed.focusResolvedTurn <= init.turnCount
    ) {
      init.focusResolvedTurns[init.activePlayer] = Math.floor(parsed.focusResolvedTurn);
    }
    return init;
  } catch {
    return fallback;
  }
}

// --------------------- [ 持久化状态 ] ---------------------
/** 当前对局完整状态（自动持久化到 localStorage） */
export const game = persistentAtom(STORAGE_KEY, createInitialState(0), {
  encode: (value) => JSON.stringify(value),
  decode: (raw) => normalizeState(raw),
});

/** 撤销快照栈（仅会话内保留，与 azul 工具一致不持久化） @type {import("nanostores").WritableAtom<GameState[]>} */
export const history = atom([]);

// --------------------- [ 历史与提交 ] ---------------------
/** @returns {GameState} */
function snapshot() {
  return /** @type {GameState} */ (structuredClone(game.get()));
}

/**
 * 所有变更的唯一入口：先压入变更前快照，再以 immer 不可变更新。
 * @param {(draft: GameState) => void | GameState} updater
 */
function commit(updater) {
  history.set([...history.get().slice(-(HISTORY_LIMIT - 1)), snapshot()]);
  game.set(produce(game.get(), updater));
}

/** 撤销一步，无历史时返回 false */
export function undo() {
  const stack = history.get();
  if (stack.length === 0) return false;
  game.set(stack[stack.length - 1]);
  history.set(stack.slice(0, -1));
  return true;
}

// --------------------- [ 樱花区域读写 ] ---------------------
/**
 * @param {GameState} s
 * @param {keyof typeof AREA_MAX | "focus"} area
 * @param {number} seat
 */
function getArea(s, area, seat) {
  if (area === "distance") return s.distance;
  if (area === "void") return s.void;
  if (area === "focus") return s.players[seat].focus;
  return s.players[seat][/** @type {"life"|"equip"|"aura"} */ (area)];
}

/**
 * @param {GameState} d
 * @param {keyof typeof AREA_MAX | "focus"} area
 * @param {number} seat
 * @param {number} value
 */
function setArea(d, area, seat, value) {
  if (area === "distance") d.distance = value;
  else if (area === "void") d.void = value;
  else if (area === "focus") d.players[seat].focus = value;
  else d.players[seat][/** @type {"life"|"equip"|"aura"} */ (area)] = value;
}

/**
 * 在两个樱花区域间移动 1 枚结晶（用于官方基本动作）。
 * @param {GameState} draft
 * @param {keyof typeof AREA_MAX} from
 * @param {keyof typeof AREA_MAX} to
 * @param {number} seat
 */
function moveOne(draft, from, to, seat) {
  setArea(draft, from, seat, getArea(draft, from, seat) - 1);
  setArea(draft, to, seat, getArea(draft, to, seat) + 1);
}

// --------------------- [ 基础动作定义 ] ---------------------
/**
 * @typedef {Object} BasicActionDef
 * @property {string} id
 * @property {string} label
 * @property {string} hint
 * @property {(s: GameState, seat: number) => boolean} canRun
 * @property {(draft: GameState, seat: number) => void} run
 */

/**
 * 源区域是否有结晶可移、目标区域是否未到上限。
 * @param {GameState} s
 * @param {keyof typeof AREA_MAX} from
 * @param {keyof typeof AREA_MAX} to
 * @param {number} seat
 */
function canMove(s, from, to, seat) {
  return getArea(s, from, seat) > 0 && getArea(s, to, seat) < AREA_MAX[to];
}

/** @type {BasicActionDef[]} */
export const BASIC_ACTIONS = [
  {
    id: "forward",
    label: "前进",
    hint: "距 → 我方装；仅非近身（距 > 达人距）时可用，近身距离下由「脱离」替代",
    canRun: (s, seat) => s.distance > s.closeDistance && canMove(s, "distance", "equip", seat),
    run: (d, seat) => moveOne(d, "distance", "equip", seat),
  },
  {
    id: "back",
    label: "后退",
    hint: "我方装 → 距",
    canRun: (s, seat) => canMove(s, "equip", "distance", seat),
    run: (d, seat) => moveOne(d, "equip", "distance", seat),
  },
  {
    id: "attach",
    label: "装附",
    hint: "虚 → 我方装",
    canRun: (s, seat) => canMove(s, "void", "equip", seat),
    run: (d, seat) => moveOne(d, "void", "equip", seat),
  },
  {
    id: "gather",
    label: "聚气",
    hint: "我方装 → 我方气",
    canRun: (s, seat) => canMove(s, "equip", "aura", seat),
    run: (d, seat) => moveOne(d, "equip", "aura", seat),
  },
  {
    id: "withdraw",
    label: "脱离",
    hint: "虚 → 距；近身距离（距 ≤ 达人距，默认 2）时代替「前进」",
    canRun: (s, seat) => s.distance <= s.closeDistance && canMove(s, "void", "distance", seat),
    run: (d, seat) => moveOne(d, "void", "distance", seat),
  },
];

// --------------------- [ 对外动作 ] ---------------------
/**
 * 自由增减己方资源格。到达 0/上限时不写入历史。
 * @param {number} seat
 * @param {"aura"|"focus"|"life"|"equip"} key
 * @param {number} delta
 */
export function changePlayerResource(seat, key, delta) {
  const current = game.get().players[seat][key];
  const max = key === "focus" ? FOCUS_MAX : AREA_MAX[key];
  const next = clamp(current + delta, 0, max);
  if (next === current) return false;
  commit((d) => {
    d.players[seat][key] = next;
  });
  return true;
}

/**
 * 自由增减共享资源格（距/虚）。
 * @param {"distance"|"void"} key
 * @param {number} delta
 */
export function changeSharedResource(key, delta) {
  const current = game.get()[key];
  const next = clamp(current + delta, 0, AREA_MAX[key]);
  if (next === current) return false;
  commit((d) => {
    d[key] = next;
  });
  return true;
}

/**
 * 调整达人距（近身阈值，默认 2；卡牌效果可能使其 ±1）。
 * @param {number} delta
 */
export function changeCloseDistance(delta) {
  const current = game.get().closeDistance;
  const next = clamp(current + delta, 0, DISTANCE_MAX);
  if (next === current) return false;
  commit((d) => {
    d.closeDistance = next;
  });
  return true;
}

// --------------------- [ 跨区域拖拽转移 ] ---------------------
/**
 * 资源格全局 key 编码：
 * - 玩家区域：`p0.aura` / `p1.focus` / `p0.life` / `p0.equip`
 * - 共享区域：`shared.distance` / `shared.void`
 * @param {string} key
 * @returns {{ scope: "player"; seat: 0|1; resource: "aura"|"focus"|"life"|"equip" } | { scope: "shared"; seat: -1; resource: "distance"|"void" } | null}
 */
export function parseResourceKey(key) {
  if (typeof key !== "string") return null;
  const [area, resource] = key.split(".");
  if (area === "shared") {
    if (resource === "distance" || resource === "void") {
      return { scope: "shared", seat: -1, resource };
    }
    return null;
  }
  if (area === "p0" || area === "p1") {
    if (
      resource === "aura" ||
      resource === "focus" ||
      resource === "life" ||
      resource === "equip"
    ) {
      return { scope: "player", seat: area === "p0" ? 0 : 1, resource };
    }
  }
  return null;
}

/**
 * 拖拽转移是否合法：源区域有至少 1 个单位、目标区域未到上限；
 * 两位玩家的私有区域之间不允许跨玩家拖拽（共享的距/虚可与任意区域互通）。
 * @param {string} fromKey
 * @param {string} toKey
 */
export function canTransferResource(fromKey, toKey) {
  const from = parseResourceKey(fromKey);
  const to = parseResourceKey(toKey);
  if (!from || !to || fromKey === toKey) return false;
  if (from.scope === "player" && to.scope === "player" && from.seat !== to.seat) {
    return false;
  }
  const s = game.get();
  const fromValue = getArea(s, from.resource, from.seat);
  const toValue = getArea(s, to.resource, to.seat);
  const toMax = to.resource === "focus" ? FOCUS_MAX : AREA_MAX[to.resource];
  return fromValue > 0 && toValue < toMax;
}

/**
 * 把 1 个单位从一个资源格拖到另一个资源格（源 −1、目标 +1）。
 * 一次提交完成，撤销时整体回滚。非法路径返回 false。
 * @param {string} fromKey
 * @param {string} toKey
 */
export function transferResource(fromKey, toKey) {
  if (!canTransferResource(fromKey, toKey)) return false;
  const from = /** @type {NonNullable<ReturnType<typeof parseResourceKey>>} */ (
    parseResourceKey(fromKey)
  );
  const to = /** @type {NonNullable<ReturnType<typeof parseResourceKey>>} */ (
    parseResourceKey(toKey)
  );
  commit((d) => {
    setArea(d, from.resource, from.seat, getArea(d, from.resource, from.seat) - 1);
    setArea(d, to.resource, to.seat, getArea(d, to.resource, to.seat) + 1);
  });
  return true;
}

/**
 * 切换某玩家的状态标记（当前为畏缩，未来支持 STATUS_DEFS 中全部状态）。
 * @param {number} seat
 * @param {string} statusId
 */
export function toggleStatus(seat, statusId) {
  if (!STATUS_DEFS.some((s) => s.id === statusId)) return;
  commit((d) => {
    const p = d.players[seat];
    p.statuses[statusId] = !p.statuses[statusId];
  });
}

/**
 * 开始阶段规定处理 ⅰ：回合玩家获得 1 点集中力。
 * 官方规则：若处于畏缩状态，获得集中力的处理被「解除畏缩」替代，
 * 即使集中力已满 2 也只解除畏缩。
 * 不做「本回合已结算」硬拦截：双人同屏工具允许自由手动调整；
 * 结算后按座位写入 focusResolvedTurns，供向导重开时幂等跳过。
 * @param {number} seat
 * @returns {"gained"|"fear-cleared"|"capped"}
 */
export function gainConcentration(seat) {
  const player = game.get().players[seat];
  if (player.statuses.fear) {
    commit((d) => {
      d.players[seat].statuses.fear = false;
      d.focusResolvedTurns[seat] = d.turnCount;
    });
    return "fear-cleared";
  }
  if (player.focus >= FOCUS_MAX) {
    // 满集中时本步处理仍视为完成（官方：获得被数量上限钳制），标记后向导不再重复出现按钮
    commit((d) => {
      d.focusResolvedTurns[seat] = d.turnCount;
    });
    return "capped";
  }
  commit((d) => {
    d.players[seat].focus = Math.min(FOCUS_MAX, d.players[seat].focus + 1);
    d.focusResolvedTurns[seat] = d.turnCount;
  });
  return "gained";
}

/**
 * 执行官方基本动作（带规则可用性校验）。
 * @param {number} seat
 * @param {string} actionId
 */
export function runBasicAction(seat, actionId) {
  const def = BASIC_ACTIONS.find((a) => a.id === actionId);
  if (!def || !def.canRun(game.get(), seat)) return false;
  commit((d) => def.run(d, seat));
  return true;
}

/**
 * 切换当前回合玩家并推进回合计数（不自动结算任何阶段效果；
 * 回合开始流程弹窗由 UI 层在切换后唤起）。
 */
export function switchActivePlayer() {
  commit((d) => {
    const next = d.activePlayer === 0 ? 1 : 0;
    d.activePlayer = /** @type {0|1} */ (next);
    d.turnCount += 1;
    d.turnsPlayed[next] += 1;
  });
}

/**
 * 重置整局为官方初始布置。重置前的局面会进入撤销栈，误重置可撤销恢复。
 * @param {0|1} [firstPlayer]
 */
export function resetGame(firstPlayer) {
  const first =
    firstPlayer === 0 || firstPlayer === 1 ? firstPlayer : game.get().firstPlayer;
  commit(() => createInitialState(first));
}
