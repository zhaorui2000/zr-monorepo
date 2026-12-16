# @zr/rete — Rete.js 可视化编辑器（从 0 到掌握）

> 本项目是用 [rete-kit](https://retejs.org/docs/development/rete-kit) 生成的 **Svelte 版 Rete.js** 应用，已整合进 monorepo（pnpm 统一管理，工具链与 anki_maker 等兄弟项目一致）。
>
> 这份 README 假设你**第一次接触 Rete.js**：先跑起来 → 看懂核心概念 → 跟着代码走读 → 动手练习 → 知道以后去哪查。

---

## 目录

1. [Rete.js 是什么](#1-retejs-是什么)
2. [快速开始](#2-快速开始)
3. [核心概念（最重要的一章）](#3-核心概念)
4. [项目结构](#4-项目结构)
5. [代码走读：default.ts 逐段精讲](#5-代码走读defaultts-逐段精讲)
6. [动手练习（由浅入深）](#6-动手练习)
7. [其余模板速览](#7-其余模板速览)
8. [常见问题 FAQ](#8-常见问题-faq)
9. [从 0 到掌握的学习路径与资源](#9-学习路径与资源)

---

## 1. Rete.js 是什么

**Rete.js**（发音 /ˈriː.ti/，意大利语"网络"）是一个用来搭建**可视化节点编辑器**的框架——就是你在 Blender、Unreal Blueprint、各种低代码平台里见到的那种"方块 + 连线"界面。

它解决两件事（可以只用其中一件）：

| 能力 | 说明 | 相关包 |
|---|---|---|
| **可视化** | 把节点图渲染出来，支持 React / Vue / Angular / **Svelte** / Lit，UI 可以完全自定义 | `rete-svelte-plugin`、`rete-area-plugin`、`rete-connection-plugin` |
| **处理（计算）** | 让节点图"跑起来"：数据流（Dataflow）和控制流（Control flow）两种引擎，可混用 | `rete-engine` |

**架构特点**：核心 `rete` 包只管"图的数据"（节点、连线、增删查改），其余全是插件。想要什么功能就装什么插件（拖拽连线、缩放画布、右键菜单、撤销重做、小地图、自动布局……都是独立插件）。

**常见用途**：低代码平台、流程编排、材质/参数编辑器、规则引擎、数据管道可视化。

> 官方介绍：https://retejs.org/docs/

---

## 2. 快速开始

### 运行

```bash
# 在 monorepo 根目录安装一次依赖即可（pnpm 全仓库统一管理）
pnpm install

# 进入本项目并启动开发服务器
cd apps/rete
pnpm dev
```

打开 http://localhost:5173/ ，你会看到一个白色卡片里的节点图：两个 **Number** 节点连着一个 **Add** 节点。

其他常用命令：

```bash
pnpm build     # 生产构建（输出到 build/）
pnpm preview   # 本地预览构建产物
pnpm check     # svelte-check 类型与语法检查（0 错误 0 警告是提交标准）
```

### 五个官方示例模板

首页内容由 URL 参数 `?template=` 决定（见 [`src/rete/index.ts`](src/rete/index.ts) 的路由逻辑）：

| URL | 模板 | 演示什么 |
|---|---|---|
| http://localhost:5173/ | `default` | 经典节点图（Number → Add），本 README 的主教材 |
| http://localhost:5173/?template=perf | `perf` | 成千上万个节点的性能压测（可用 `&cols=` `&rows=` 调规模） |
| http://localhost:5173/?template=customization | `customization` | 完全自定义的节点 / 连线 / 插口外观 |
| http://localhost:5173/?template=3d | `3d` | three.js 3D 场景里嵌入编辑器 |
| http://localhost:5173/?template=scopes | `scopes` | 嵌套"作用域"（把一张子图折叠进一个节点里） |

另外 `?headless`（如 `/?headless=1`）会隐藏页面周边 UI，只留编辑器。

---

## 3. 核心概念

先记住这张表，看代码时随时回来对照：

| 概念 | 类比 | 在本项目里 |
|---|---|---|
| **Node（节点）** | 画布上的一个方块 | `NumberNode`、`AddNode` |
| **Input / Output（端口）** | 方块左右两侧的连接点，数据从 Output 流向 Input | `addInput('a', ...)`、`addOutput('value', ...)` |
| **Socket（插口）** | 端口的"类型标签"，决定哪些端口可以互连 | `new Classic.Socket('socket')` |
| **Control（控件）** | 节点内部的输入框等交互元素 | `new Classic.InputControl('number', {...})` |
| **Connection（连线）** | 从某节点的 Output 连到另一节点的 Input | `new Connection(a, 'value', add, 'a')` |
| **NodeEditor** | **数据层**：整张图的增删查改，不知道怎么显示 | `new NodeEditor<Schemes>()` |
| **Plugin / use()** | 功能以插件形式挂在编辑器上，分层装配 | `editor.use(area)` → `area.use(svelteRender)` |
| **AreaPlugin** | **画布层**：缩放、平移、每个节点的视图（位置） | `new AreaPlugin(container)` |
| **ConnectionPlugin** | 让用户能用鼠标**拖拽连线** | `new ConnectionPlugin()` |
| **SveltePlugin（渲染插件）** | 决定节点**长什么样**（用 Svelte 组件画） | `new SveltePlugin()` |
| **Preset（预设）** | 渲染插件/连线插件的"皮肤 + 行为"包，可替换可自定义 | `SveltePresets.classic.setup()` |
| **Schemes** | 泛型类型参数：告诉 TS 这张图允许哪些节点和连线 | `GetSchemes<Node, Conn>` |

三层装配结构（务必理解，所有 Rete 应用都是这个骨架）：

```
NodeEditor（数据：图里有哪些节点和连线）
   └── AreaPlugin（画布：显示、缩放、拖动）
          ├── SveltePlugin（渲染：节点长什么样）＋ Preset
          └── ConnectionPlugin（交互：拖拽连线）＋ Preset
```

> 进阶概念（用到再学）：`DataflowEngine`（让图**计算**，见练习 2）、`AreaExtensions`（框选、缩放对齐等能力包，见练习 3）、`ScopesPlugin`（嵌套子图）、`rete-area-3d-plugin`（3D 画布）。

---

## 4. 项目结构

```
apps/rete/
├── src/
│   ├── routes/
│   │   ├── +page.svelte        # 首页：挂载编辑器（onMount 里调 createEditor(el)）
│   │   └── +layout.svelte      # 全局布局（引用 app.css）
│   ├── rete/                   # ★ 全部 Rete 逻辑都在这里
│   │   ├── index.ts            # 模板路由：读 ?template= 参数分发到下面 5 个文件
│   │   ├── default.ts          # ★ 经典示例（本 README 第 5 章精讲）
│   │   ├── customization.ts    # 自定义外观示例（配 src/customization/ 的组件）
│   │   ├── perf.ts             # 大图性能示例
│   │   ├── 3d.ts               # three.js 3D 示例
│   │   └── scopes.ts           # 嵌套作用域示例
│   ├── customization/          # 自定义 Svelte 组件（节点/连线/插口的自绘 UI）
│   │   ├── CustomNode.svelte / CustomConnection.svelte / CustomSocket.svelte
│   │   ├── custom-background.ts / vars.sass / background.css
│   ├── headless.ts             # ?headless 参数的判断
│   ├── app.css / common.css    # 全局样式
│   └── app.html / app.d.ts     # SvelteKit 模板文件
├── vite.config.ts              # Vite + SvelteKit 3 配置（adapter/preprocess 都在这里）
├── package.json                # 业务依赖：rete 全家桶 + sass + three
└── tsconfig.json               # 继承 $app/tsconfig，strict 模式
```

依赖一览（业务相关）：

| 包 | 作用 |
|---|---|
| `rete` | 核心：NodeEditor、ClassicPreset（经典节点/控件/插口） |
| `rete-area-plugin` | 画布（缩放、平移、节点视图） |
| `rete-connection-plugin` | 拖拽连线交互 |
| `rete-svelte-plugin` | Svelte 渲染（本项目从 `rete-svelte-plugin/5` 导入，即 Svelte 5 专用入口） |
| `rete-render-utils` | 写自定义渲染组件时的工具 |
| `rete-engine` | 数据流/控制流引擎（练习 2 用） |
| `rete-scopes-plugin` | 嵌套作用域（scopes 模板用） |
| `rete-area-3d-plugin` + `three` | 3D 画布（3d 模板用） |
| `sass` | 自定义组件的样式预处理 |

---

## 5. 代码走读：default.ts 逐段精讲

> 完整文件：[`src/rete/default.ts`](src/rete/default.ts)。这是理解全项目的钥匙，读完它其他模板都是变体。

### 5.1 定义类型（这张图允许什么）

```ts
type Node = NumberNode | AddNode;
type Conn =
  | Connection<NumberNode, AddNode>
  | Connection<AddNode, AddNode>
  | Connection<AddNode, NumberNode>;
type Schemes = GetSchemes<Node, Conn>;
```

`Schemes` 只是**类型层面**的约定：这张图里只允许 `NumberNode`/`AddNode` 两种节点、以及它们之间的连线。写错类型 TS 会立刻报错——这是 Rete 用起来舒服的关键。

### 5.2 插口与节点类

```ts
const socket = new Classic.Socket('socket');

class NumberNode extends Classic.Node {
  constructor(initial: number, change?: (value: number) => void) {
    super('Number');                                   // 节点标题
    this.addOutput('value', new Classic.Output(socket, 'Number'));  // 一个输出端口
    this.addControl('value',
      new Classic.InputControl('number', { initial, change }));     // 一个数字输入框
  }
}
```

要点：
- `socket` 是模块级单例，所有端口共用它 → 任意端口都能互连（生产中常定义多种 socket 做**类型限制**，比如 `NumberSocket` 只能接 `NumberSocket`）；
- `addOutput` / `addInput` 的第一个参数是端口的 **key**（连线时用它寻址），第二个参数是端口本体；
- `Classic.InputControl('number', {...})` 是节点里的数字输入框，`change` 回调能在用户改值时拿到通知。

`AddNode` 同理：两个输入 `a`、`b`，一个输出 `value`，外加一个**只读**的 `result` 控件（注意：默认模板里它并不会真的计算，让它算起来是练习 2）。

### 5.3 装配（五件套）

```ts
const editor = new NodeEditor<Schemes>();
const area = new AreaPlugin<Schemes, AreaExtra>(container);
const connection = new ConnectionPlugin<Schemes, AreaExtra>();
const svelteRender = new SveltePlugin<Schemes, AreaExtra>();

editor.use(area);          // 画布挂在数据层上
area.use(svelteRender);    // 渲染挂在画布上
area.use(connection);      // 拖拽连线挂在画布上

connection.addPreset(ConnectionPresets.classic.setup());  // 经典连线交互
svelteRender.addPreset(SveltePresets.classic.setup());    // 经典节点外观
```

`AreaExtra = Area2D<Schemes> | SvelteArea2D<Schemes>`：告诉画布"除了节点和连线，还会有 Svelte 插件贡献的额外可显示元素"。照抄即可。

### 5.4 建图（节点 + 连线 + 位置）

```ts
const a = new NumberNode(1);
const b = new NumberNode(1);
const add = new AddNode();

await editor.addNode(a);      // 注意都是 async，必须 await
await editor.addNode(b);
await editor.addNode(add);

await editor.addConnection(new Connection(a, 'value', add, 'a'));
//                        ↑ 从 a 的 'value' 输出 连到 add 的 'a' 输入

await area.nodeViews.get(a.id)?.translate(100, 100);  // 摆放位置
```

`area.nodeViews.get(node.id)` 拿到该节点的**视图对象**，`translate(x, y)` 移动它。数据层（editor）与视图层（area）分工就是这么用的。

### 5.5 清理

```ts
return { destroy: () => area.destroy() };
```

组件卸载时调用，释放画布（定时器、监听器等）。

---

## 6. 动手练习

### 练习 1：加一个"乘法节点"（10 分钟）

在 [`src/rete/default.ts`](src/rete/default.ts) 里照着 `AddNode` 写一个 `MultiplyNode`：

```ts
class MultiplyNode extends Classic.Node {
  constructor() {
    super('Multiply');
    this.addInput('a', new Classic.Input(socket, 'A'));
    this.addInput('b', new Classic.Input(socket, 'B'));
    this.addOutput('value', new Classic.Output(socket, 'Number'));
    this.addControl('result', new Classic.InputControl('number', { initial: 0, readonly: true }));
  }
}
```

然后：① 把它加进 `Node` 联合类型；② 在 `createEditor` 里 `addNode` + 摆位置。刷新页面即可看到。

### 练习 2：让图真的算起来（Dataflow 引擎）

默认模板只是"画出来"。要让 `Add` 真正求和，需要 `rete-engine` 的 **DataflowEngine**（官方教程：https://retejs.org/docs/guides/processing/dataflow ）：

```ts
import { DataflowEngine } from 'rete-engine';

// 1. 装配引擎
const engine = new DataflowEngine<Schemes>();
editor.use(engine);

// 2. 给节点写 data()：输入是各端口传来的数据数组，返回输出数据
class AddNode extends Classic.Node {
  // ...
  data(inputs: { a?: number[]; b?: number[] }): { value: number } {
    const value = (inputs.a?.[0] || 0) + (inputs.b?.[0] || 0);
    return { value };
  }
}
class NumberNode extends Classic.Node {
  // ...
  data(): { value: number } {
    return { value: /* 当前控件里的数字 */ 0 };
  }
}

// 3. 触发计算
const result = await engine.fetch(add.id);   // { value: 2 }

// 4. 改了输入后要清缓存再算（引擎默认缓存每节点结果）
engine.reset();            // 或 engine.reset(a.id) 只重置指定节点
```

要点：`data()` 可以是 `async`，上游没算完下游会等；改了数据**必须 `engine.reset()`**，否则拿到的是缓存。

### 练习 3：视图能力（框选、对齐视图）

`AreaExtensions` 提供现成能力（官方 Basic 教程后半部分：https://retejs.org/docs/guides/basic ）：

```ts
import { AreaExtensions } from 'rete-area-plugin';

AreaExtensions.zoomAt(area, editor.getNodes());   // 一键缩放到全部节点
AreaExtensions.selectableNodes(area, AreaExtensions.selector(), {
  accumulating: AreaExtensions.accumulateOnCtrl() // Ctrl 多选
});
AreaExtensions.simpleNodesOrder(area);            // 选中的节点置顶显示
```

注意 `zoomAt` 依赖节点尺寸，如果节点没渲染完可以给节点类加 `width` / `height` 属性（scopes 模板的 `Node` 类就是这么做的）。

### 练习 4：保存 / 加载图

`NodeEditor` 提供 `toJSON()` / `fromJSON()` 做图的序列化。注意两件事：① **Control 的值**（比如数字输入框里的 1）需要自己在导出时带上、导入后回填；② `fromJSON` 前要先 `editor.clear()`。数据结构的官方说明：https://retejs.org/docs/guides/data-structures 。

### 练习 5：自定义节点外观

看 `?template=customization` 对应的 [`src/rete/customization.ts`](src/rete/customization.ts)：它把默认渲染换成了自己的 Svelte 组件——

```ts
import CustomNodeComponent from '../customization/CustomNode.svelte';
// ...
svelteRender.addPreset(
  SveltePresets.classic.setup({
    customize: {
      node() { return CustomNodeComponent; },          // 自定义节点
      connection() { return CustomConnectionComponent; },
      socket() { return CustomSocketComponent; },
    },
  })
);
```

自定义组件里有个关键小部件 `Ref`（来自 `rete-svelte-plugin/5`）：它在元素挂载/卸载时回调 `init` / `unmount`，把真实 DOM 元素交给编辑器登记（[`CustomNode.svelte`](src/customization/CustomNode.svelte) 里 `init={(element: HTMLElement) => emit({ type: 'render', ... })}` 就是在登记端口元素）。这就是"自绘 UI 但依然参与连线/布局"的原理。

---

## 7. 其余模板速览

| 文件 | 演示内容 | 看点 |
|---|---|---|
| [`perf.ts`](src/rete/perf.ts) | 批量生成大量节点 | 节点类只留输入/输出端口、不放控件，测渲染极限 |
| [`3d.ts`](src/rete/3d.ts) | three.js 场景 + `Area3DPlugin` | 编辑器作为 3D 世界的一部分，可与 3D 物体联动（官方 3D 指南：https://retejs.org/docs/guides/3d ） |
| [`scopes.ts`](src/rete/scopes.ts) | `ScopesPlugin` | 双击"作用域节点"进入子图，适合做分组/折叠 |
| [`headless.ts`](src/headless.ts) | `?headless` 参数 | 隐藏页面装饰，只显示编辑器（做演示/截图用） |

---

## 8. 常见问题 FAQ

**Q：启动时刷一堆黄色 Sass 弃用告警？**
来自 `rete-svelte-plugin` 内部样式用了旧的 `@import` 写法，上游问题，不影响运行和构建，可无视。

**Q：为什么导入路径是 `rete-svelte-plugin/5`？**
`/5` 是 Svelte 5 专用入口。本仓库 svelte 5，必须用它。

**Q：`addNode` / `addConnection` 为什么都要 `await`？**
它们是异步方法（内部会触发插件的一系列副作用，如生成视图）。漏掉 await 可能导致"先连线后建节点"之类的顺序问题。

**Q：改了输入值，`engine.fetch` 结果没变？**
引擎有缓存，先 `engine.reset()`（见练习 2）。

**Q：为什么两个节点的端口能随便互连？**
因为全图共用同一个 `socket` 实例。想要类型限制，就定义多个 socket（如 `NumberSocket`），只允许同种 socket 互连。

**Q：想要右键菜单 / 撤销重做 / 小地图 / 自动布局？**
这些在 Rete 里都是现成插件（context-menu、history、minimap、auto-arrange…）。两种加法：① 照官方指南装插件接进 `area.use(...)`；② 用 rete-kit 的**增量补丁**功能重新生成对应模板代码（本项目带 `.rete-patch` 描述文件，支持 `rete-kit app` 追加特性）。

**Q：类型检查报 `implicitly has an 'any' type`？**
本仓库 TypeScript 是 strict 模式，回调参数要显式标注类型（如 `(element: HTMLElement)`）。

---

## 9. 学习路径与资源

**建议路径（按天不算时间，按步走）：**
1. 跑起来 → 精读第 3 章概念表 + 第 5 章 default.ts；
2. 做练习 1（自定义节点）和练习 2（数据流）——这两步覆盖 80% 日常开发；
3. 需要自定义外观时做练习 5，需要性能/嵌套/3D 时看第 7 章；
4. 之后不用系统读文档，按需查下面的 Guides。

**官方资源（已逐个核对可用）：**

| 资源 | 链接 |
|---|---|
| 官方文档首页 | https://retejs.org/docs/ |
| Basic 编辑器教程（入门必读） | https://retejs.org/docs/guides/basic |
| Dataflow 数据流教程 | https://retejs.org/docs/guides/processing/dataflow |
| Control flow 控制流教程 | https://retejs.org/docs/guides/processing/control-flow |
| 引擎概念（Dataflow 是什么） | https://retejs.org/docs/concepts/engine |
| 数据结构（序列化相关） | https://retejs.org/docs/guides/data-structures |
| Svelte 渲染插件指南 | https://retejs.org/docs/guides/renderers/svelte |
| 官方示例库（可交互） | https://retejs.org/examples |
| rete-kit（本项目脚手架） | https://retejs.org/docs/development/rete-kit |
| 核心仓库 | https://github.com/retejs/rete |
| 引擎仓库 | https://github.com/retejs/engine |

**本项目约定：** 业务依赖写在本项目 `package.json`；`svelte` / `vite` / `@sveltejs/vite-plugin-svelte` 等通用工具链由 monorepo 根目录统一提供，不要重复声明。提交前跑 `pnpm check` 保持 0 错误 0 警告。
