# 图表引擎与数据绘制

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

让几何计算依赖数据与实际尺寸，减少全量绘制，保留键盘、导出和描述关系。

## 前置与顺序

不引入新图表框架。先修基准、Tooltip 与空绘图区边界，再看各图更新；稀疏表格、SVG 定义与帧时间分开测。

## 任务表

| 编号 | 波次 | 端   | 任务                                                                | 来源    | 可观察验收                                                       |
| ---- | ---- | ---- | ------------------------------------------------------------------- | ------- | ---------------------------------------------------------------- |
| O043 | W1   | Core | 带填充的线图和面积图在同一次布局重复生成同一条 SVG 曲线             | K07-F01 | 同曲线带填充只生成一次顶边；SVG d 与堆叠闭合一致。               |
| O044 | W1   | 双端 | Vue ChartTooltip 省略 id 时浮层没有可引用的 ID                      | K07-F02 | Vue 未传 id 时 tooltip 有稳定且能被引用的 ID。                   |
| O045 | W1   | 双端 | 双端 ChartCanvas 各自维护 Core 已提供的 SVG 角色和空绘图区检查      | K07-F03 | 相同 plot 面积与显式 role 产生相同 SVG，空区按已定回调契约处理。 |
| O046 | W1   | 双端 | Line 和 Area 向两端坐标 hook 传入四个从未读取的 pointClickable 参数 | K07-F04 | 移除未读参数后点的键盘、指针激活行为保持。                       |
| O047 | W1   | Core | W9 图表绑定保留两个无调用方的内部转发                               | K07-F05 | 旧转发零引用；真实 W9 图表绑定与 SVG 导出仍工作。                |
| O048 | W5   | 测试 | Core 与 React 的图表交互 spec 可合并六条重复准备或断言              | K07-F06 | 合并六次重复准备/断言，保留图例、交互和独有边界。                |
| O201 | W3   | 双端 | 键盘焦点打开的 Line 与 Area 提示没有描述关联                        | C26-F01 | 键盘聚焦的 Line/Area 点通过 aria-describedby 引到实际提示。      |
| O202 | W3   | 双端 | 图例隐藏的柱、散点和 Vue 折线点仍暴露为可访问按钮                   | C26-F02 | 隐藏系列不再提供可聚焦的按钮，恢复后可导航。                     |
| O203 | W3   | 双端 | Line 与 Scatter 没有把显式无障碍名称传到 SVG                        | C26-F03 | 显式可访问名称传到 Line/Scatter 的 SVG。                         |
| O204 | W3   | 双端 | 分类 Line、Area 与 Bar 在布局时为每点扫描轴域                       | C26-F05 | 分类轴以索引查找替代逐点扫域，重复/混合输入仍对齐。              |
| O205 | W3   | 双端 | 悬停切换会重跑四种图表的全量几何                                    | C26-F06 | 切换悬停仅改提示，四图不重算稳定几何。                           |
| O206 | W3   | 双端 | Bar bind 为每个类别重复扫描稳定系列                                 | C26-F07 | 每个类别复用稳定系列索引，输出次序和值一致。                     |
| O207 | W3   | 双端 | Bar 与 Scatter 为同色标记重复发出渐变 defs                          | C26-F08 | 同色标记共享渐变定义；视觉与导出 SVG 引用正确。                  |
| O208 | W3   | 双端 | 超大 Waterfall 与尺寸编码 Scatter 在展开求极值时抛错                | C26-F09 | 超大 Waterfall 与尺寸编码 Scatter 能计算有限极值。               |
| O209 | W5   | 测试 | Scatter 图例存在性可并入现有本地化用例                              | C26-F10 | 图例存在性并入本地化用例，保留切换、名称与独立 axe。             |
| O210 | W3   | 双端 | Vue Gauge 关掉进行中的动画后仍更新指针                              | C27-F01 | 运行中关闭 animated 后指针立即到目标且无待执行帧。               |
| O211 | W3   | 双端 | 更新桑基图标题会重新计算同一份流量布局                              | C27-F02 | 只改 Sankey 标题不重算布局，数据/尺寸/方向变化会重算。           |
| O212 | W3   | 双端 | 热图在同一格更新提示坐标时重建辅助表                                | C27-F03 | 同格只更新提示坐标时不重建辅助表、重复格式化各格。               |
| O213 | W3   | 双端 | 热图 canvas 每次鼠标命中都重新扫描行列                              | C27-F04 | canvas 指针命中不逐次扫网格，间距与边界结果相同。                |
| O214 | W3   | 双端 | 稀疏热图为每个空格反复读取同一 CSS token                            | C27-F05 | 一次稀疏绘制复用空格 token，下轮主题变化正常。                   |
| O215 | W3   | 双端 | TreeMap 仍为没有标签的节点生成裁剪定义                              | C27-F06 | 无可见标签的 TreeMap 节点不生成未引用裁剪定义。                  |
| O216 | W5   | 测试 | Sankey 的节点命名和画布参数可共用同一次 DOM 与 SSR 渲染             | C27-F07 | Sankey 节点名称与画布参数共用一次 DOM/SSR 渲染。                 |
| O217 | W3   | 双端 | 横向 RTL 组织图为每条连线重复线性搜索节点                           | C28-F01 | 横向 RTL 每条连线由索引找端点，SVG 与原图相同。                  |
| O218 | W3   | 双端 | Vue OrgChart 在不可用节点开头的列表中重复寻找 Tab 入口              | C28-F02 | 禁用节点开头时每次渲染只求一次 Tab 入口。                        |
| O219 | W3   | 双端 | 组织图为每张等尺寸卡片生成相同的 SVG 裁剪定义                       | C28-F03 | 同实例等尺寸卡片共享裁剪定义，同应用多实例保持 ID 隔离。         |
| O220 | W3   | 双端 | 甘特图在任务条内的同一个 pointermove 被处理两次                     | C28-F04 | 一个条内 pointermove 只更新一次，最终松开坐标准确。              |
| O221 | W3   | 双端 | 甘特图响应式 SVG 变窄后仍按旧宽度绘制时间轴                         | C28-F05 | 响应式 Gantt 变窄后，轴与任务按实际绘图区对齐。                  |
| O222 | W3   | 双端 | 甘特图去掉重复 id 后仍以过滤前的行号定位                            | C28-F06 | 去掉重复 id 后任务条按真实可见行号绘制和裁剪。                   |
| O223 | W3   | 双端 | 大批甘特任务的时间范围推断会触发调用参数上限                        | C28-F07 | 大样本时间范围不抛参数上限异常，小样本几何相同。                 |
| O224 | W5   | 测试 | 合并组织图的横向冒烟挂载并修正甘特图的进度断言                      | C28-F08 | 共享横向挂载；Gantt 进度开、关分别能命中与排除真实节点。         |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

### O043 带填充的线图和面积图在同一次布局重复生成同一条 SVG 曲线

- **现状**　`packages/core/src/utils/chart/layout.ts:470–492` 同时生成 Line 描边和填充，`:616–650` 的 Area 非堆叠分支两次使用同一组点，堆叠分支将同一组顶边点分别交给 `createStackedAreaPath` 和描边。`packages/core/src/utils/chart/path.ts:446–487` 显示 `createAreaPath` 先调用 `createLinePath`，再追加两段到基线和 `Z`。6 种曲线 × 5 个点数（0、1、100、500、1,000）× 4 种布局，120 次完整布局结果深比较相等。
- **实施**　由 Core 布局生成一次顶边 `linePath`。基线闭合共用一段内部逻辑，给已生成的路径附加原坐标和 `Z`。堆叠闭合继续生成并反向连接底边。现有公开路径函数保留原参数和返回值，由内部闭合逻辑承接。少一次完整序列化及对应曲线计算，带填充的非堆叠与堆叠场景分别少 50% 和 33% 的 `createLinePath` 调用。B00 的 1,000 点 unit 中位数为 0.045041 ms（`linear` Line）与 0.195583 ms（`monotone` Area）。约 4.3 倍包含曲线计算与闭合差异，堆叠也在该基准之外，故实际可省毫秒待测。 `benchmarks/chart-svg-generation.bench.ts:33` · `BASELINE.md:7137`
- **收益（估算依据）**　每个带填充的系列少生成一条曲线。调用次数和 SVG 输出已做同曲线对照，实际 render、update 帧耗时待测。 复核补充（2026-12-11）：隔离微基准里 1,000 点同曲线布局均值为非堆叠 1.0882→0.5819 ms、堆叠 2.6027→2.0593 ms，双端 18 对页面夹具在首挂、更新和缩放的路径哈希一致；夹具帧采样每组 5 次，区间重叠，不能据此宣称页面提速。`benchmarks/core-utils.bench.ts:85` 的线性比例尺用例把返回对象当函数调用，没有计时；隔离基准逐值调用 `.map` 的 1,000 次映射中位数为 0.001375 ms，仅作比例尺参照。
- **消费方与回归**　两端 Line 在 React `LineChart.tsx:245`、Vue `LineChart.ts:384` 调用，Area 在 React `AreaChart.tsx:247`、Vue `AreaChart.ts:375` 调用，用 LineChart 与 AreaChart 的实际组件和 Demo 按 V-K07-01、V-C26-01 复测绘制。保留每系列 `showArea` 覆盖、SVG `d`、渐变、SSR 输出、空值、单点和退化曲线行为，以及堆叠缺失类目的补零几何和真实交互点。两个路径工具均是 Core 根公开导出。 `api-reports/public-api-baseline.json`
- **本地验证**　`pnpm test:group:charts`、`pnpm exec vitest run tests/core/chart-{layout,utils}.spec.ts`、`pnpm api:baseline:check`。

| 布局        | 原实现 | 复用对照 |
| ----------- | -----: | -------: |
| Line 无填充 |      1 |        1 |
| Line 有填充 |      2 |        1 |
| Area 非堆叠 |      2 |        1 |
| Area 堆叠   |      3 |        2 |

### O044 Vue ChartTooltip 省略 id 时浮层没有可引用的 ID

- **现状**　`packages/react/src/components/ChartTooltip.tsx:50–51,129–139` 先调用 `useId()` 取得 `generatedId`，再将 `id ?? generatedId` 写入 `role="tooltip"` 节点。`packages/vue/src/components/ChartTooltip.ts:60–65,169–191` 仅写 `props.id`。
- **实施**　Vue 用现有 `useId()` 在 setup 中生成回退 ID，实际赋值采用 `props.id ?? generatedId`。稳定跨渲染且优先采用调用方 ID，改动约 3 行。组合调用方需要给触发器使用的提示 ID 时，继续传入一个已知 ID。O201 在两端 LineChart 与 AreaChart 验证触发点的 `aria-describedby` 与可见提示的 ID 配对。
- **收益（实测依据）**　补齐 1 个 Vue 公开原语无显式 `id` 时的 DOM 绑定行为。数据点自动关联涉及完整图表的接线。
- **消费方与回归**　两端根和 `./ChartTooltip` 子路径、公开 `id` prop、Vue 类型 spec、两端 `ChartSubComponents` 的首屏 SSR、空内容、位置和 Escape、两端 `use-chart-interaction/01`、`/02` Demo。完整图的 Line、Area、Bar、Scatter、Pie、Radar、Funnel、Gauge、Heatmap、Sunburst、TreeMap 在两端都要核对各自的提示触发点与目标节点。跨同源 iframe 的 portal 可把提示放入另一个 document，源触发器的 `ownerDocument.getElementById` 无法解析另一文档的节点，验收需区分 portal 文档。 `skills/tigercat/references/shared/props/chart-tooltip.md:25` · `tests/types/chart-vue-props.ts:5`
- **本地验证**　`pnpm exec vitest run tests/vue/ChartSubComponents.spec.ts tests/react/ChartSubComponents.spec.tsx`、`pnpm types:check`、`pnpm docs:links`、`pnpm docs:api:check`。

### O045 双端 ChartCanvas 各自维护 Core 已提供的 SVG 角色和空绘图区检查

- **现状**　`packages/core/src/utils/chart/a11y.ts:11,71–73` 的 `CHART_SVG_ROLE` 为 `group`，`isChartPlotEmpty` 在宽或高小于等于 0 或不可比较时返回真。`packages/react/src/components/ChartCanvas.tsx:55–58,103–113`、`packages/vue/src/components/ChartCanvas.ts:125–129,147–164` 采用相同 role 与等价宽高判定。
- **实施**　仅将两端 role 和 `plotReady` 表达式分别接到现有常量和 `!isChartPlotEmpty(rect)`。替换四处并增加导入，源码净行数接近零。名称优先级与描述引用沿用原绑定。
- **收益（实测依据）**　两端共四个重复绑定或判定改为读取两项 Core 定义，收益是单处维护语义。
- **消费方与回归**　Vue 和 React 图表、组合原语 Demo、`./ChartCanvas`、SSR 中 title 和 desc 的 ID 及可访问名称的优先级、`aria-labelledby` 和 `aria-describedby` 透传、ResizeObserver 和插槽或 render prop 的生命周期。现状 React 即使为空 plot 仍计算 render prop，Vue 只在 ready 时求值 slot。此次替换使用原条件，保留这一调用时机。 `packages/react/src/components/ChartCanvas.tsx:86` · `packages/vue/src/components/ChartCanvas.ts:158` 复核补充（2026-12-11）：以 Sankey 为消费者，空区时 React 仍执行 1 次 `layoutSankey`、Vue 0 次，尺寸恢复后两端都绘出节点。
- **本地验证**　`pnpm test:group:charts`、`pnpm exec vitest run tests/core/chart-utils.spec.ts`、`pnpm api:baseline:check`。

### O046 Line 和 Area 向两端坐标 hook 传入四个从未读取的 pointClickable 参数

- **现状**　`packages/react/src/hooks/useCartesianSeriesPoints.ts:24–38` 声明 `pointClickable`，解构略过此字段。`packages/vue/src/composables/useCartesianSeriesPoints.ts:32–35,128–154` 也仅在类型声明。
- **实施**　删内部选项和四个实参。点是否可聚焦、单击和按键能否触发保持由组件标记接线和 `onPointActivate` 决定，约 6 行候选。
- **收益（实测依据）**　可删两个内部选项声明和四个实参约 6 行，其中 Vue 每实例少创建一个无读取方的 getter。
- **消费方与回归**　仅 Line、Area 各两端的内部接线。当前 hoverable、selectable、仅带点击回调或仅 tooltip 的路径各自承担不同的焦点与回调契约。类型、Demo 和 SSR 的公开 props 可沿用。
- **本地验证**　`pnpm exec vitest run tests/react/{LineChart,AreaChart}.spec.tsx tests/vue/{LineChart,AreaChart}.spec.ts`、`pnpm types:check`。

### O047 W9 图表绑定保留两个无调用方的内部转发

- **现状**　`packages/react/src/components/w9-chart-bind.tsx:3,231` 只导入并再导出 `downloadChartSvg`。React `LineChart.tsx:635–660` 将从 Core 导入的下载函数包为 `onExport`，Vue `LineChart.ts:818–841` 传 `exportSvg`，由 `w9-chart-bind.ts:72–81` 绑定同一 Core 下载函数和同名 `chart.svg`。
- **实施**　删除 React 的再导出及对应 import、Vue 的同义转发及对应 import。现有 bind 的调用、Core 导出与文件名语义照旧，约 6 行，应用字节未计。
- **收益（实测依据）**　两个未发布的转发及其 import 可删，约 6 行。
- **消费方与回归**　Line 及 Heatmap 的 `bind`、双端 W9 spec、图表示例及其 SSR、Core 的 SVG 序列化，以及 Gantt 和 OrgChart 的图表绑定。两端 `w9-chart-bind` 均无 package exports 子路径。B00 两端 W9 branches 都是 14/28。Vue 的下载点击闭包命中 0，属于有效但未测的分支。
- **本地验证**　`pnpm exec vitest run tests/react/{w9-bind,LineChart,HeatmapChart}.spec.tsx tests/vue/{w9-bind,LineChart,HeatmapChart}.spec.ts`、`pnpm api:baseline:check`。

### O048 Core 与 React 的图表交互 spec 可合并六条重复准备或断言

- **现状**　`tests/core/chart-interaction-utils.spec.ts:16–25` 的选中和激活键用例，由主 spec 以相同输入验证。`tests/react/useChartInteraction.spec.tsx:52–56,77–89,240–251,352–362` 各自重复挂载同一 hook 测初始坐标、enter 位置、首次选择和 legend hover。B00 默认模式文件用例窗口分别为小 Core spec 4.661 ms、主 Core spec 9.105 ms、React hook 27.554 ms、Vue hook 15.669 ms。
- **实施**　把小 Core spec 的受控索引（覆盖 `undefined`、`null`）和普通对象坐标读取两条独有用例原样移入主 spec。四组 React 的去重方案如下。
- **收益（估算依据）**　Core 27 例减到 25 例并少收集一个文件，React 25 例减到 21 例，Vue 7 例保留。B00 六条拟删除 case 的用例历时合计约 3.237 ms，含移入保留 case 的少量断言。进程墙钟变化待测。
- **消费方与回归**　两端公开 `useChartInteraction` 的生命周期、同步受控状态、成帧合并与取消、独立键盘分支、Vue `MaybeRefOrGetter`、ChartLegend 的 focusout/blur、双端组件 ARIA 与 axe 和 E2E 各有现有覆盖。两端 `useResponsiveChartSize` 各 2 例，React 有实际 `renderHook/act`，Vue 读 computed，均手工发尺寸。现有测试保存框架之间的接线边界。源码、发布入口和文档无需迁移。
- **本地验证**　`pnpm exec vitest run tests/core/chart-interaction.spec.ts tests/react/useChartInteraction.spec.tsx tests/vue/useChartInteraction.spec.ts`、`pnpm test:coverage:report`。

| 层与行为                    | 保留的回归断言                                                                                                                                             |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core 同索引选中与清空       | `chart-interaction.spec.ts:57–62` 保留 `(null,1) → 1`、`(1,1) → null` 的两个直接断言。                                                                     |
| Core Enter、Space、忽略 Tab | `chart-interaction.spec.ts:198–225` 仍经 `chart-interaction.ts:170–181` 的同一个 `isChartActivationKey` 判定，并检验选择结果与 Enter 的 `preventDefault`。 |
| React 初始值与 enter        | 将 `:52–56` 的初始坐标断言并入 `:44–50`。把 `:77–89` 的坐标断言加到 `:60–75` 的同一次 enter，沿用该事件坐标，同时检查索引和回调。                          |
| React 首次点击与重复点击    | 把 `:240–251` 的首次选中和点击回调断言加到 `:253–267` 已有的首次点击，再维持二次点击清空。                                                                 |
| React 图例悬停与离开        | 将 `:352–362` 的 `onHoveredIndexChange(1)` 断言移入 `:364–378` 的 hover 阶段，照跑原 leave 与状态断言。                                                    |

### O201 键盘焦点打开的 Line 与 Area 提示没有描述关联

- **现状**　React Line `packages/react/src/components/LineChart.tsx:518–562,576–609`、Area `packages/react/src/components/AreaChart.tsx:534–625`，Vue Line `packages/vue/src/components/LineChart.ts:703–741,753–789`、Area `packages/vue/src/components/AreaChart.ts:716–770,792–797` 均在点获得焦点时调用共同的 `showPointTooltipFromElement`，标记没有 `aria-describedby`。浏览器用 Alpha/Beta 各两点，Tab 到 Alpha 第一项，ArrowRight 到第二项，四组都显示两行可见 tooltip，四组均无描述引用。
- **实施**　两端各用组件已有的稳定实例 ID 给 `ChartTooltip` 配对。提示有内容、已开放且该可见点正持有实际键盘焦点时，在该点挂描述引用，焦点离开或 Escape 移除。在四组键盘路径补上可解析 ID，复用现有点焦点接线和 primitive 的 ID prop。鼠标定位逻辑沿用现有接线。只有提示在同文档时才直接引用其 ID。跨文档是否需要本地的描述文本，待按实际 portal 配置复核。
- **收益（实测依据）**　两框架的两个系列图可让读屏在保留点名的同时取得多系列、同横坐标的提示内容。
- **消费方与回归**　Line/Area 的数据点、受控 hover、最近点 tooltip、i18n formatter、禁用提示、图例隐藏、SSR/hydration、多个实例及 iframe/portal。需确认已有 `aria-label` 与 tooltip 明细并读时的重复度、焦点换点时的指代和空文案。Demo 的键盘/提示示例及 skill 两个 prop 页为消费者。
- **本地验证**　`pnpm exec vitest run tests/react/{LineChart,AreaChart,ChartSubComponents}.spec.tsx tests/vue/{LineChart,AreaChart,ChartSubComponents}.spec.ts`、`pnpm test:group:charts`。

### O202 图例隐藏的柱、散点和 Vue 折线点仍暴露为可访问按钮

- **现状**　Vue Line 在 `packages/vue/src/components/LineChart.ts:703–704,722–740` 由 `pointInteractive` 写 role/名字，仅 tabindex 检查隐藏。React Line `packages/react/src/components/LineChart.tsx:518–520,541–561`、React Area `packages/react/src/components/AreaChart.tsx:534–536,557–575`、Vue Area `packages/vue/src/components/AreaChart.ts:716–718,736–751` 先合并可见与可交互条件。Chromium 用 Enter 切换首个图例项，Vue Line 仍在 SVG 的无障碍树列出 2 个隐藏点，四个 Bar/Scatter 样本均还能按隐藏标记名取到 1 个 button。
- **实施**　五处使用现有 visible/hidden 条件计算每标记的可交互性，并在隐藏时赋予 `aria-hidden=true`。Bar 的隐藏柱值标签也应与该柱遵循同一可见性。复用 Line/Area 已有条件形式，约五处局部绑定。继续保留输入序号、绘制范围、动画、退出指针事件和图例本身。
- **收益（实测依据）**　影响 Vue Line 与两端 Bar、Scatter 五条路径，读屏能跳过已经隐藏的数据。
- **消费方与回归**　逐点点击、键盘 roving focus、受控选中、动画类、Bar 的值标签与 Scatter 的圆/菱形快路径。已有隐藏用例聚焦 pointer、点击、焦点及 tooltip，须保留这些独立断言。打开图例后恢复原有标记名与可读值。Demo 为交互图例。
- **本地验证**　`pnpm test:group:charts`。

### O203 Line 与 Scatter 没有把显式无障碍名称传到 SVG

- **现状**　Line 的 React `packages/react/src/components/LineChart.tsx:356–365`、Vue `packages/vue/src/components/LineChart.ts:478–490` 与 Scatter 的 React `packages/react/src/components/ScatterChart.tsx:301–310`、Vue `packages/vue/src/components/ScatterChart.ts:327–337` 都从 title 或本地化默认值选择。Area 和 Bar 的双端接线已经先用传入名。
- **实施**　四处跟随已有 Area/Bar 传参。显式非空值交给 `ChartCanvas`，缺省按 title 与 locale 处理。保持 SVG `title`、`desc` 和消费者传入属性在 root 的现有接线。共享责任继续由 Canvas 生成标题和描述 ID。
- **收益（实测依据）**　两图组件双端共四处能一致采用调用方明确提供的画布名称。
- **消费方与回归**　使用 root `aria-label`、描述节点、`title` 或 zh-CN 名字的 Demo 与 SSR。消费者若直接查 SVG group 名，显式传入名称将成为可见结果。空格字符串的 trim 策略属于 Canvas 契约核对。
- **本地验证**　`pnpm exec vitest run tests/react/{LineChart,ScatterChart}.spec.tsx tests/vue/{LineChart,ScatterChart}.spec.ts`。

### O204 分类 Line、Area 与 Bar 在布局时为每点扫描轴域

- **现状**　`packages/core/src/utils/chart/scale.ts:26–32` 用 `domain.some` 对分类值作字符串比较，调用在 `packages/core/src/utils/chart/layout.ts:283–314,342–376,470–483,640–645`。point/band 的实际 map 已用索引（`scale.ts:109–124,144–160`）。1,000 个不同类别均命中时，原检查每系列做 500,500 次匹配比较，双系列 1,001,000 次，另有轴/grid 查域。
- **实施**　单次非 linear 布局从同一个 `domain` 用 `new Set(domain.map(String))` 建一份局部索引，传给 Line/Area 数据过滤并用于 Bar 的检查。标准分类输入由每系列 O(n²) 字符串对比降为 O(n) 建索引与 O(m) 探测，约增加 n 个 key 引用。没有修改公开 `ChartScale` 的必要。夹具 1,000 点更新节省约 2.05–3.85 ms commit。小数据和可配置自定义 scale 需复跑。
- **收益（实测依据）**　Core 只读内存对照已降低长分类数据更新的提交时间。产品页的实际显示收益待测。
- **消费方与回归**　Core 图表布局、刻度、调用方自定义 domain、混合键、缺类/重复类诊断、数据原始索引、Bar 分组与标签。用局部索引避免调用者原地更新 scale 对象后留下错域。实际应用样式、绘制与 React/Vue 调度噪声均影响页面收益。
- **本地验证**　`pnpm test:group:charts`。

### O205 悬停切换会重跑四种图表的全量几何

- **现状**　React Line/Area/Bar/Scatter 的 memo 依次在 `packages/react/src/components/LineChart.tsx:244–280`、`packages/react/src/components/AreaChart.tsx:246–281`、`packages/react/src/components/BarChart.tsx:214–235`、`packages/react/src/components/ScatterChart.tsx:222–252` 依赖 activeIndex，Vue 的对应 computed 在 `packages/vue/src/components/LineChart.ts:383–407`、`packages/vue/src/components/AreaChart.ts:374–401`、`packages/vue/src/components/BarChart.ts:343–353`、`packages/vue/src/components/ScatterChart.ts:237–251`。启用 hoverable、固定数据/尺寸、关闭 tooltip，1,000 点触发一次真实渲染中的合成进入事件，双端各重跑一次当前图表的 layout，Line/Area 调用 createLinePath 4 次，堆叠 Area 为 6 次，分类 Bar 做 1,000 次达域检查。
- **实施**　先在 Line/Area 将原始 path、坐标、点映射和不透明度分开，hover 时仅在绘制层求呈现值，省一次全布局和该布局的曲线路径调用。Bar 复用位置与外形，Scatter 只在变更的点重求 hover 半径/轮廓。候选上限为每次 activeIndex 变更少一遍 n 点几何，DOM 的不透明度或绘制可能仍逐项更新。1,000 点原版到可观察 rAF 中位数约 9.35–10.05 ms，包含帧调度，不能作为可省时间。
- **收益（估算依据）**　已证实多余工作的触发与调用次数，独立重构后的时间仍待测。
- **消费方与回归**　四图的受控 hover/selection 优先关系、绘制顺序、点/图例高亮、动画、点击 payload、SSR 初始帧和 resize。Scatter 必须保留扩大后的实际 SVG 命中形状。Line/Area 同一索引只动提示的路径用作对照。
- **本地验证**　`pnpm test:group:charts`。

### O206 Bar bind 为每个类别重复扫描稳定系列

- **现状**　双端内联 `layoutGroupedOrStackedBars`，React `packages/react/src/components/BarChart.tsx:451–455`，Vue `packages/vue/src/components/BarChart.ts:594–598`。Core `packages/core/src/utils/w9-data.ts:457–508` 从全部系列求类别，再逐类别对可见系列作 `find`。固定 2×1,000 类别的 stacked bind 与 1,000 柱图，首次挂载双端各调 2 次 helper，更新主数据、resize 和 hover 各调 1 次，虽未更换 bind。
- **实施**　Core 在同一次调用中一次索引每个可见系列的第一个 `String(x)` 项。分类顺序继续由全部系列决定。对于正常不可变传参，组件用现有 memo/computed 按 bind.series 和 mode 缓存当前绑定输出。试作只替换索引，减少 2.65–3.50 ms 更新 commit。缓存收益有调用次数上限，以实现后重新采样为准。
- **收益（实测依据）**　适用于使用 grouped/stacked `bind.series` 且类别较多的消费者。
- **消费方与回归**　公开 Core 函数、两端 Bar bind 标签/组合 line、既有 Demo 和 W9 契约 spec。保持 grouped slot、stacked 负数 running total、重复 x 的首项、首项非有限时跳过、数值/字符串相等、隐藏系列参与类别域和声明中的线值传递。React memo 须按现有 data 引用约定复核原地更新。
- **本地验证**　`pnpm exec vitest run tests/core/w9-data.spec.ts tests/react/{BarChart,w9-data-components,w9-bind}.spec.tsx tests/vue/{BarChart,w9-data-components,w9-bind}.spec.ts`。

### O207 Bar 与 Scatter 为同色标记重复发出渐变 defs

- **现状**　Bar React `packages/react/src/components/BarChart.tsx:297–310,357`、Vue `packages/vue/src/components/BarChart.ts:400–428,527` 用下标区分同线性渐变。Scatter React `packages/react/src/components/ScatterChart.tsx:311–325`、Vue `packages/vue/src/components/ScatterChart.ts:292–324` 为每点生成同一参数模板的径向渐变，只由 point.color 决定 stops 差异。首帧 rAF React/Vue 20.35/19.30 ms，关闭 gradient 的对照为 12.40/12.65 ms。
- **实施**　各图在实例内以完整解析后的渐变参数去重，标记 fill 引用该实例的共享渐变。默认 objectBoundingBox 渐变继续按每个柱/点自身边界绘制。若 n=1,000、唯一配色 k=1，Bar 预计少 2,997 个节点，Scatter 少 3,996 个，按每个定义 2/3 个 stops 加自身计算。配色全部不同时为 0。优先只改重复量大且模板固定的两图。
- **收益（估算依据）**　标记多而配色少时可减少 SVG 节点与重建。真实像素和绘制收益待复核。
- **消费方与回归**　自定义色、CSS 变量、两种点形、隐藏/显隐、按点的 fill、SSR ID 稳定性、同页多张图以及导出的 SVG 引用完整。若调用方 CSS 选中了内部 ID 或 defs 的层次，需核对可见效果。保留已测的实例前缀，不跨图表共享 defs。
- **本地验证**　`pnpm exec vitest run tests/react/{BarChart,ScatterChart}.spec.tsx tests/vue/{BarChart,ScatterChart}.spec.ts tests/core/chart-export-utils.spec.ts`。

### O208 超大 Waterfall 与尺寸编码 Scatter 在展开求极值时抛错

- **现状**　Waterfall 双端 `packages/react/src/components/WaterfallChart.tsx:43–47`、`packages/vue/src/components/WaterfallChart.ts:56–60` 扁平化两个端点再展开给 `Math.min/max`。Scatter 的 `packages/core/src/utils/chart/layout.ts:736–747` 汇总所有有限且大于零的尺寸再展开。
- **实施**　Waterfall 从已算出的区间就地遍历并更新 min/max，沿用 0/1 界限。Scatter 遍历数据时只纳入有限且大于零的 size，沿用无尺寸的默认边界与最小/最大相等的映射。避免 Waterfall 2n、Scatter n 个扁平数值的临时数组和可变参数展开，时间复杂度仍为 O(n)。
- **收益（实测依据）**　去掉线性数据在极值阶段触发的栈故障，适用范围是显著大于常用 Demo 的输入。
- **消费方与回归**　Waterfall total/reset、全负段、非法 y 的历史输出、Scatter size 0/负数/同值/未指定的折算、Core 布局、SSR、导出图、Demo 默认。循环要保持边界和既有非有限值处理。验证首个故障消失后再估算超大 SVG 的可用性。
- **本地验证**　`pnpm exec vitest run tests/core/{chart-layout,w9-data}.spec.ts tests/react/{ScatterChart,WaterfallChart}.spec.tsx tests/vue/{ScatterChart,WaterfallChart}.spec.ts`。

### O209 Scatter 图例存在性可并入现有本地化用例

- **现状**　React `tests/react/ScatterChart.spec.tsx:53–64` 的名称译文断言已要求图例存在，`:93–101` 再单测存在。:53 标题说点与图例但正文只断言图例。B00 用例内时间 React/Vue 的存在性挂载为 11.014/8.318 ms。
- **实施**　两端本地化用例改用同一个图例角色/标签定位后保留现有断言，可删除两条裸存在断言及重复 mount。把 React 文案改成实际所测名称，或在 O202 已有可见点用例内增加点译名断言。一轮用例时间预算约 13.33–19.33 ms 来自两次现有记录的删减上限，worker 并行时不可视为实际墙钟收益。
- **收益（估算依据）**　可删双端各一次组件挂载，实际删后覆盖率与墙钟时间需重测。
- **消费方与回归**　保留双端胶水、点和图例交互、焦点、ARIA、SSR/resize、梯度、独立 axe、已有组件 axe。Core 的纯算法保留各自边界。既有两点不同自定义 label 或 formatter 的独立测试保留。B00 全局 branches 76.59%，下限 76%。
- **本地验证**　`pnpm exec vitest run tests/react/ScatterChart.spec.tsx tests/vue/ScatterChart.spec.ts`、`pnpm test:coverage:report`、`pnpm test:a11y`。

### O210 Vue Gauge 关掉进行中的动画后仍更新指针

- **现状**　`packages/vue/src/components/GaugeChart.ts:104–127` 的 watch 只订阅目标角度，回调内才读 `props.animated`。React `packages/react/src/components/GaugeChart.tsx:108–125` 的 effect 订阅目标角度和 `animated`，重跑时取消帧并跳到目标。浏览器用固定尺寸、允许动效、`value` 20→80，触发 t=1000 和 t=1100 的两帧后只更新 `animated=false`。
- **实施**　Vue watch 同时订阅目标角度和 `props.animated`，沿用 `controller.stop()` 和即时赋值分支。该场景少一次未取消的排队帧，之后的剩余插值帧也随之消失。Core 600 ms 调度、钳制、缩减动效、变值和卸载行为继续由现有实现处理。
- **收益（实测依据）**　修复两端 `animated` 在运行中切换的行为差异，影响动态关闭动画的仪表。
- **消费方与回归**　两端 Gauge 根和子路径、`gauge-chart` Demo、`GaugeChartProps.animated`、Core `createGaugeAnimation` 消费者。核对静态 SSR、`true→false→true` 且数值不变、实际变值和已有 `prefersReducedMotion` 分支。 `packages/core/src/utils/gauge-chart-utils.ts:43`
- **本地验证**　`pnpm exec vitest run tests/core/gauge-chart-utils.spec.ts tests/react/GaugeChart.spec.tsx tests/vue/GaugeChart.spec.ts`。

### O211 更新桑基图标题会重新计算同一份流量布局

- **现状**　`packages/react/src/components/SankeyChart.tsx:56–100` 与 `packages/vue/src/components/SankeyChart.ts:74–123` 在 ChartCanvas render prop / slot 里直接以 nodes、links、内绘图区宽高、方向调用 `layoutSankey`。浏览器初挂 2 节点、1 条边，复用同一组数据，只改标题 Before→After，两端各额外调 1 次，标题按预期更新，链接 path 完全相同。同尺寸自适应首挂两端各 2 次，固定尺寸对照各 1 次。
- **实施**　把几何留在 Sankey 组件边界，缓存以两份数据、实际宽高和方向为依赖。React 可让接收尺寸的内部子组件对几何做 `useMemo`，Vue 用跟踪数据读取和实际尺寸的 `computed`。标题样本的布局调用由 1 降至 0。当前 Node 对 500 节点 / 250 边纯布局中位数 0.474 ms，1,500 / 750 为 2.817 ms，页面节省还取决于 SVG 调和及数据引用是否稳定。Core `layoutSankey` 逐节点查找的单次成本单独计数，两个收益从同一调用窗口取值，不能相加。
- **收益（估算依据）**　每次无关的标题更新可少一次全量布局。当前重算次数已测，页面时间收益待改后测。
- **消费方与回归**　两端 `SankeyChart` 根和子路径、示例 `sankey-chart/01`、Core `layoutSankey` 与 SVG 下载。真实 resize、数据更新和方向变化须重新计算。Vue 要跟踪响应式数组内的字段，React 以引用为缓存键时要核对父级重渲染与数组原地更新的行为。保留节点可访问名、标题与 desc、SSR 首次几何、导出 SVG 的路径和方向。 `examples/example/react/src/examples/sankey-chart/01/App.tsx` · `examples/example/vue3/src/examples/sankey-chart/01/App.vue`
- **本地验证**　`pnpm exec vitest run tests/core/w9-data.spec.ts tests/react/SankeyChart.spec.tsx tests/vue/SankeyChart.spec.ts`。

### O212 热图在同一格更新提示坐标时重建辅助表

- **现状**　React `packages/react/src/components/HeatmapChart.tsx:454–477` 与 Vue `packages/vue/src/components/HeatmapChart.ts:263–291,483` 均在主渲染中逐格调用 `formatValue`。浏览器渲染 50×50 满格 canvas，保持数据、坐标轴和 formatter 引用，`showValues=false`，给提示单用 `tooltipFormatter`。同格移指针，React 调用 `valueFormatter` 2,501 次，Vue 5,002 次。
- **实施**　在 React 按轴标签、格子和 formatter 缓存表结构，在 Vue 将表结构移入只依赖布局数据和格式化的 computed。保留 `scope`、表数据和 canvas 名称。50×50 样本预计每次仅提示位置变化的组件提交可省 2,500 次格式化与相应表格 VNode 创建，真实帧时间待用稠密数据复测。
- **收益（估算依据）**　密集热图的指针事件可从渲染路径去掉整张表的格式化和 VNode 创建。现状次数已测。
- **消费方与回归**　两端 Heatmap 的 canvas、SVG 及 SSR、`valueFormatter`、轴名称、双模式 Tab 和方向键、`heatmap-chart` 示例。重复标签和空格要照旧输出。Vue formatter 内读的响应式值也须能触发更新。React 切换 formatter 引用、数据或轴顺序须刷新表。
- **本地验证**　`pnpm exec vitest run tests/core/heatmap-chart-utils.spec.ts tests/react/HeatmapChart.spec.tsx tests/vue/HeatmapChart.spec.ts`。

### O213 热图 canvas 每次鼠标命中都重新扫描行列

- **现状**　`packages/core/src/utils/heatmap-chart-utils.ts:233–260` 每次从 cells 扫最大行列，再查相邻格求步长。布局已经产生 `cols/rows/cellW/cellH` 与行主序格子 `:313–342,431–474`。浏览器 50×50 的 4 次移动（含同格）和 1 次点击分别各命中调用 1 次。
- **实施**　组件消费已布局的网格，从布局中的第一行、第一列相邻格取实际两轴步长，在两端使用一次准备后的算术路径。沿用公开 `getHeatmapCellIndexAtPoint(cells,x,y)` 的任意输入契约。网格快速路径省整格扫描及两次查找。数值量级以 Node 微秒为界，页面仍需 `getBoundingClientRect()`，且格式化及 VNode 更新另算。
- **收益（实测依据）**　常规热图每事件节省很小，大网格可减少随格子数增长的扫描。
- **消费方与回归**　两端 Heatmap canvas、稀疏占位格、RTL、空布局及 1 行/列。两轴间距在尺寸压缩时可不同，不能用布局的一个 `cellGap` 代替两个有效步长。保持格边包含、间隙不命中、DPR/CSS 坐标换算、`onCellClick`（Vue `cell-click`）payload 和焦点规则。
- **本地验证**　`pnpm exec vitest run tests/core/heatmap-chart-utils.spec.ts tests/react/HeatmapChart.spec.tsx tests/vue/HeatmapChart.spec.ts`。

### O214 稀疏热图为每个空格反复读取同一 CSS token

- **现状**　`packages/core/src/utils/heatmap-chart-utils.ts:22,431–442,524–555` 给空格同一个 `var(--tiger-surface-muted)`，逐格调 `paintColor`，每次解析该变量都读 `getComputedStyle(document.documentElement)`。React `packages/react/src/components/HeatmapChart.tsx:206–236` 和 Vue `packages/vue/src/components/HeatmapChart.ts:188–217` 调同一 painter。50×50 只有第一格有值，逐框架观察首次绘制和更新选中项后的下一次绘制，两个窗口均各读样式 2,499 次。
- **实施**　在一次 `paintHeatmapCanvas` 内对重复空格填色做惰性复用，下次绘制重新求值。这个样本按 2,499 共享同值空格估计每轮少 2,498 次读取。保留实色与 token fallback、每次绘制读取当前主题、填充顺序和 DPR。若担心显示数值的 formatter 在绘制中改变 CSS，先限于无自定义绘制 formatter 的路径。
- **收益（估算依据）**　空格多的 canvas 每次绘制可少一批 DOM 样式读取，已实测调用次数。
- **消费方与回归**　所有 canvas Heatmap 和直接使用公开 painter 的调用方。保留 theme token 的 CSS 回落和无浏览器场景。重绘、读取样式与清屏仍各是不同成本。优先测稀疏网格，实色满格并无同样的重复 token 工作量。
- **本地验证**　`pnpm exec vitest run tests/core/heatmap-chart-utils.spec.ts tests/react/HeatmapChart.spec.tsx tests/vue/HeatmapChart.spec.ts`。

### O215 TreeMap 仍为没有标签的节点生成裁剪定义

- **现状**　React `packages/react/src/components/TreeMapChart.tsx:225–245,300–314`、Vue `packages/vue/src/components/TreeMapChart.ts:254–260,322–341` 都对每个节点无条件生成 `clipPath+rect`，唯一引用分支为 `showLabels && node.showLabel` 的文本。浏览器 640×360、144 个等权叶、gradient 关，两端均生成 144 个 clipPath 和 144 个子 rect。关标签时 0 个引用，开标签时 9 个引用且都可解析。
- **实施**　定义生成使用与文本相同的可绘制标签判断。相同样本关闭标签减少 288 个 SVG 元素，开启时减少 270 个。保留已用定义的坐标、ID 和分组。样本计的是可避免的元素，不把它推算为帧耗时。
- **收益（实测依据）**　节省 SVG 两个元素乘以无标签节点数，当前冗余定义数已测。
- **消费方与回归**　TreeMap 两端、SSR/SVG 导出、动态变更容器或标签阈值。隐藏图例分支仍会创建透明文本，先保留其引用。无标签节点的键盘、点击和图例由原 props 决定。独立 gradient 引用和同色 defs 在 O207。
- **本地验证**　`pnpm exec vitest run tests/core/treemap-chart-utils.spec.ts tests/react/TreeMapChart.spec.tsx tests/vue/TreeMapChart.spec.ts`。

### O216 Sankey 的节点命名和画布参数可共用同一次 DOM 与 SSR 渲染

- **现状**　`tests/react/SankeyChart.spec.tsx:9–44`、`tests/vue/SankeyChart.spec.ts:9–43` 两个 case 复用相同节点、链接、标题和固定尺寸。首例在 DOM 和 SSR 断言两个节点名并做一次 isolated axe。B00 两文件默认窗口 React 75.317 ms、Vue 23.205 ms。
- **实施**　每端用保留的节点命名和 axe 用例加 `padding`、`desc` 并对同一 DOM/SSR 复用现有 4 个行为断言，另保留原默认响应式和原生 attrs/class 用例。默认模式少 2 个 case，2 次 DOM 挂载、2 次 SSR，实际整轮省时需在实现后多次测。
- **收益（估算依据）**　少两端各 1 个 case、1 次 DOM 挂载和 1 次 SSR。
- **消费方与回归**　Vue `renderToString` 与 React `renderToStaticMarkup` 分开保留，不能由 Core 图算法代替。两个命名、desc、padding、每端一次 axe 都要留下。保留 React 原生事件透传、Vue 双 class 合并，Core 的路径、环和列断言照跑。
- **本地验证**　`pnpm exec vitest run tests/react/SankeyChart.spec.tsx tests/vue/SankeyChart.spec.ts`、`pnpm test:coverage:report`。

### O217 横向 RTL 组织图为每条连线重复线性搜索节点

- **现状**　`org-chart-utils.ts:236–277` 先生成节点和连线。`:279–291` 镜像节点后为每个边端点分别 `nodes.find`。星形输入 3,000 节点、2,999 条连线，原比较次数按端点顺序推得 4,504,498 次。 定位于 `packages/core/src/utils/org-chart-utils.ts:279`。
- **实施**　在原有镜像循环中建一次按原始 id 索引的 `Map`，连线循环用两次 `get`。星形 3,000 节点的端点查找由约 450 万次逐项比较变为 5,998 次按 id 取值，另有 3,000 次插入。保留既有坐标运算与 `path` 序列，试作该规模每次约省 6.07 ms，内存增加一个 O(节点数) 的临时索引。树遍历已按 `String(id)` 拒绝重复和环，索引跳过数值 `NaN`，以保留原严格比较对该值的行为。 `packages/core/src/utils/org-chart-utils.ts:378`
- **收益（实测依据）**　3,000 节点星形树的完整 Core 布局调用中位数由 6.821 ms 降到 0.753 ms。对照只在内存中替换 RTL 分支，结果范围是算法调用。
- **消费方与回归**　Core 根 `computeOrgChartLayout` 和 `layoutOrgChart`，Vue/React 公开 `./OrgChart`、横竖布局和 RTL 键盘、SSR 首帧、两端组织图 Demo 与 Props 文档。路径端点、节点顺序、重号父子、分数尺寸和多根都需保留。现有两端 LTR/RTL spec 检查节点位置，Core 水平测试核对 LTR 路径。 `tests/core/org-chart-utils.spec.ts:109` · `tests/react/OrgChart.spec.tsx:143` · `tests/vue/OrgChart.spec.ts:120`
- **本地验证**　`pnpm exec vitest run tests/core/org-chart-utils.spec.ts tests/react/OrgChart.spec.tsx tests/vue/OrgChart.spec.ts`。

### O218 Vue OrgChart 在不可用节点开头的列表中重复寻找 Tab 入口

- **现状**　Vue `OrgChart.ts:176–186,255–288` 在每个可交互节点上调用 `rovingIndex()`，未聚焦或原目标已不可交互时对同一布局执行 `findIndex`。React `OrgChart.tsx:151–162,205–228` 每轮先求一次 `tabStop`。200 节点 Vue/React 为 10,300/301 次，1,000 节点为 251,500/1,501 次。 定位于 `packages/vue/src/components/OrgChart.ts:176`、`packages/react/src/components/OrgChart.tsx:151`。
- **实施**　在 Vue 的节点绘制循环前求一次 `rovingIndex()`，卡片继续用现有比较。1,000 节点用例少 249,999 次 `disabled` 读取，复杂度从该输入的 O(n²) 降为 O(n)。按基线渲染求值，保留随布局或可用状态变化重新选择入口的时机。毫秒数待在真实焦点更新负载复测。
- **收益（估算依据）**　当前 Vue、React 的读取次数均已实测。预计 Vue 将同一轮求解从每个可交互节点一次降为一轮一次。
- **消费方与回归**　两端 OrgChart 与 `./OrgChart` 入口。Vue 保留首个可用节点、全部禁用、当前聚焦节点删除或禁用、RTL 导航、键盘选择、SVG 角色及 SSR 首帧 Tab 位。两端 `node-click`/`onNodeClick`、hover、受控 id、a11y 与 Demo 继续走现有接线。 `tests/vue/OrgChart.spec.ts:85` · `tests/react/OrgChart.spec.tsx:109`
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/vue/OrgChart.spec.ts tests/react/OrgChart.spec.tsx`。

### O219 组织图为每张等尺寸卡片生成相同的 SVG 裁剪定义

- **现状**　Core `org-chart-utils.ts:239–248` 为所有布局节点使用同一组 `nodeWidth/nodeHeight`，`:99–125` 的裁剪只由这两个值决定。React `OrgChart.tsx:205–263`、Vue `OrgChart.ts:255–325` 对每卡重复计算并创建 `defs > clipPath > rect`。 定位于 `packages/core/src/utils/org-chart-utils.ts:99`、`packages/react/src/components/OrgChart.tsx:205`、`packages/vue/src/components/OrgChart.ts:255`。
- **实施**　两端绘制层各算一次 marker 几何，每个非空图表用现成的 `getOrgChartNodeClipId(useId())` 建一组裁剪。各 marker 继续在节点局部用户坐标中引用它。1,000 卡少 2,997 个 SVG 元素和 999 次几何计算，空树保持零个裁剪定义。节点 DOM 减量可直接计数，首次绘制、重绘与内存节省待测。
- **收益（实测依据）**　节点数与裁剪 DOM 个数已实测，单实例共用定义的相同画面已作浏览器对照。
- **消费方与回归**　Core 几何和 ID helper 仍是活根导出。受影响的是 Vue/React 组织图和子路径、SSR/hydration 中的 ID、同应用多实例、marker 颜色/选中描边和尺寸换值。两端现有 `keeps every left accent inside` 每卡找本地定义，改为在该图的 SVG 按 marker 已引用的 id 解析，然后沿用裁剪几何和描边断言。保留禁用与焦点、头像和短卡片测试。 `tests/react/OrgChart.spec.tsx:169` · `tests/vue/OrgChart.spec.ts:145`
- **本地验证**　`pnpm exec vitest run tests/core/org-chart-utils.spec.ts tests/react/OrgChart.spec.tsx tests/vue/OrgChart.spec.ts`。

### O220 甘特图在任务条内的同一个 pointermove 被处理两次

- **现状**　React `Gantt.tsx:287–327,391–396,547–550`、Vue `Gantt.ts:255–297,342–355,568–571` 同时在任务条和 document 监听 move。两条路径都以 `data.find` 重查来源、归一化两个日期、运算限幅并创建 preview。300 条时两端各是 2/1 次、600/300 次 id 比较。 定位于 `packages/react/src/components/Gantt.tsx:308`、`packages/vue/src/components/Gantt.ts:278`。
- **实施**　保留每个任务条的 pointerdown 与 capture，令一次原生 move 只在一个入口推进。优先在当前 captureTarget 的文档上集中监听 move，配对清理并核对外层阻止冒泡的行为。若必须保留两条传递路径，按原生事件对象去重即可。先收敛 move，结束事件已有 session 清理保护。上述 300 条末行每个条内 move 预计少 300 次比较、两次日期归一化和一次 preview 对象分配。
- **收益（估算依据）**　已实测这条事件路径的重复扫描。预计能消掉任务条内每个冒泡 move 的一轮检查和一次预览对象构造，浏览器总耗时未计。
- **消费方与回归**　两端受控 tasks，React `onTaskChange/onDataChange`、Vue `task-change/update:data`，指针离开、右键、移动阈值、pointercancel、旧数据/原地 Date 改写、卸载与 SSR。两端 Demo `gantt/02` 按各自契约写回 dates。改冒泡阶段之前保持有 pointer capture 和捕获失败两条路径。内外多实例相同 pointer id 要让每个实例仅消费自己的活动 session。 `packages/core/src/types/gantt.ts:56`
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/react/Gantt.spec.tsx tests/vue/Gantt.spec.ts`。

### O221 甘特图响应式 SVG 变窄后仍按旧宽度绘制时间轴

- **现状**　React `Gantt.tsx:179–219,439–464`、Vue `Gantt.ts:161–181,429–471` 从传入 `width` 计算布局，同时允许 Canvas 尺寸随观察值变。双端 Canvas 已在观察尺寸后更新 SVG/viewBox，也有尺寸通知。Chromium 使用发货 JS 与现有 Demo CSS，`width=760`、默认 24 px padding、`responsive=true`、外层 `overflow:auto`。 定位于 `packages/react/src/components/ChartCanvas.tsx:46`、`packages/vue/src/components/ChartCanvas.ts:74`。
- **实施**　在现有布局处按响应式状态接入 Canvas 有效宽度，例如复用已在 BarChart 接线使用的两端 `useResponsiveChartSize`/`onResolvedSizeChange` 与 `innerRect.width`。首次渲染使用传入宽度，固定模式继续使用原来的输入。保持按全部任务行推定的内容高度。响应式轴的预期端点对齐内绘图区右边界，360 px 和 560 px 样例都可显示完整日期范围。坐标计算和布局失效合在一个宽度来源。
- **收益（实测依据）**　响应式模式在可滚动容器内丢失右侧时间轴，固定宽度对照可滚到末端。
- **消费方与回归**　两端根与 `./Gantt`、时间轴日期域与刻度、依赖线、进度、today、行高和父容器溢出。拖动 session 记录起始宽度和缩放，resize 中的指针开始/结束要保持已承诺的受控结果。保留首次 SSR、`responsive=false`、窄到只余标签区、显式 padding、动态行数及两端 Demo。 `packages/react/src/components/BarChart.tsx:173` · `packages/vue/src/components/BarChart.ts:300`
- **本地验证**　`pnpm exec vitest run tests/react/Gantt.spec.tsx tests/vue/Gantt.spec.ts tests/core/gantt-utils.spec.ts`。

### O222 甘特图去掉重复 id 后仍以过滤前的行号定位

- **现状**　`gantt-utils.ts:327–338,359–391,429` 先收集日期有效任务，`flatMap` 按当前数组下标得到视觉行号，然后按 `String(id)` 跳过重复。结尾按实际返回的任务数计算高度。Core 宽 760 px、默认 40/18/36 px 行高/条高/表头，任务 id 为 `[1, '1', 'b']` 且日期有效时，剩 2 项，`b.index=2`，条 y=127，布局高度为 116。 定位于 `packages/core/src/utils/gantt-utils.ts:359`、`packages/react/src/components/Gantt.tsx:451`、`packages/vue/src/components/Gantt.ts:455`。
- **实施**　通过重复检查后，以当前已接收 id 数作为绘制行号，再加入 id 并继续记录坐标。示例输出行号连续为 0/1，第二条 y=87、标签基线 y=100，二者都回到 116 px 的区域内。日期推断仍用现有的有效任务集合，保留 min/max、对无效日期的处理及依赖查找。一个纯计算位置决定所有使用该行号的渲染和键盘绑定。
- **收益（实测依据）**　布局高度与任务坐标可重现脱节，两个框架都出现最后一条的标签完全落在裁剪区域外的结果。
- **消费方与回归**　Core 根布局结果的 `index`、`y`、色板索引与依赖中心，React/Vue Gantt 的 `data-gantt-task-index`、键盘、标签、行底和拖拽。关注重复出现在首部/中间、区分无效日期、数字/字符串同键、最后项以及原始 id 的受控选中回调。发货根与子路径共用同一 Core 结果。
- **本地验证**　`pnpm exec vitest run tests/core/gantt-utils.spec.ts tests/react/Gantt.spec.tsx tests/vue/Gantt.spec.ts`。

### O223 大批甘特任务的时间范围推断会触发调用参数上限

- **现状**　`gantt-utils.ts:327–343` 先归一化再用 `Math.min(...taskRanges.map(...))` 和 `Math.max(...)`。发货 Core、Node 25.5.0，生成 100,000 条不同 id 且同样有效的日期字符串，返回 100,000 行；200,000 条在 Math.min 展开时抛出 RangeError: Maximum call stack size exceeded，实际阈值因运行环境而异。 定位于 `packages/core/src/utils/gantt-utils.ts:327`。
- **实施**　在收集已通过日期校验的范围时同步维护最小 `startMs`、最大 `endMs`。仍对空数组走现有分支，显式日期和日历闭区间覆盖照旧。省两次全量映射、合计 2N 个数字数组元素的暂存，并把参数数量降到常数。200,000 输入对应 400,000 个短时数组槽位，减量为结构推导。
- **收益（实测依据）**　Core 大输入从抛错转向可完成布局的路径已经定位，主要收益是消掉参数上限与两个大临时数组。组件渲染大数据的工作量仍需独立评估。
- **消费方与回归**　Core 根 `computeGanttLayout/layoutGantt`，双端 Gantt 固定和响应式宽度、显式日期范围、反向日期、无效日期和重复任务对域的现有影响。跨 DST 的本地日期加一天逻辑保留，并保持空无效集合的回退。
- **本地验证**　`pnpm exec vitest run tests/core/gantt-utils.spec.ts tests/react/Gantt.spec.tsx tests/vue/Gantt.spec.ts`。

### O224 合并组织图的横向冒烟挂载并修正甘特图的进度断言

- **现状**　React `tests/react/OrgChart.spec.tsx:228–235`、Vue `tests/vue/OrgChart.spec.ts:201–208` 各挂一次默认尺寸横向图，检查序列、宽 160、高 72。两端同文件 `:143–167`、`:120–143` 已挂相同 LTR 输入与 RTL 对照。当前定向运行前一组用例 React 1.30 ms、Vue 1.13 ms，各一次，约 2.43 ms 只作现状大小参照。
- **实施**　把横向序列和默认卡片宽高断言放到现有双端 LTR 挂载上，每端少一用例。复用每端 Gantt 的可见性用例，在已知正进度任务内用两种 showProgress 值核对进度矩形是否显示，保留依赖线断言，沿用已有测试输入。Core 组织图与 Vue Gantt 的所有用例保留，后者换选择器后同时覆盖开与关，维持内容绘制、隐藏、按键与拖动分支，具体逐文件命中变化以同口径 coverage 复测。
- **收益（估算依据）**　预计省两个 OrgChart 测试和两次挂载，另原位修正两个 Gantt 用例，增加真实可见性的保护。未测修改后全量耗时和覆盖率。
- **消费方与回归**　倾向保留 Core 日期和组图算法，两个框架分别保留运行时 SVG 绑定、受控事件、禁用、焦点、可访问名称、SSR/头像、独立 axe，以及 W9 的另外绑定用例。四个主组件 spec 各有一个 `expectNoA11yViolationsIsolated` 接线。按下面的保护矩阵和覆盖记录复核，避免用 Core 几何代替两端可见性。
- **本地验证**　`pnpm test:a11y`、`pnpm test:coverage:report`。

## 测试空档与折并

Scatter 图例的存在性并入本地化，Sankey 的命名与画布参数复用 DOM/SSR；OrgChart 合并横向挂载，Gantt 的 `showProgress=false` 须与开启时确有命中的元素对照。保留 W9 的 GanttBind、OrgBind、HeatBind、PieBind、RadarBind、GaugeBind 实际组合和两端 axe。Line/Area 的键盘点与 tooltip 描述、隐藏图例点的 Tab 次序、Waterfall 的鼠标和键盘下载分别复验。

## 跨组件核对

共享尺寸所有者在 Vue `useResponsiveChartSize.ts:26–42`。同尺寸首挂四种直角图各两次布局，Funnel、Gauge、Heatmap、Pie、Radar、TreeMap 也各两次，固定尺寸均一次；先让有效尺寸引用稳定。空图区 React render prop 一次、Vue slot 零次。C26 的 18 对曲线路径页面帧区间重叠，不承诺帧时改善。Radar 单次布局每指标两次 find（`chart/polar.ts:278–305,515–531`，500 指标 Node p50 5.091→0.610 ms）；Sankey 单次布局逐节点 find（`w9-data.ts:848–879`，3,000 节点 11.313→1.529 ms）。按单次算法与减少布局调用的不同分母单计。TreeMap 未引用 clip 和 OrgChart 等尺寸 clip 独立；大样本极值按各图复验。Gantt 正常 up 先做 move，不能据此修改 OrgChart 卡宽。

## 待验证

每项的编号后列出受影响的任务或决策。探索性测量只挡对应的扩展或收益认定。

- **V-B00-01 · O043、O204、O205**　`benchmarks/core-utils.bench.ts:85` 的线性比例尺映射用例把返回对象当作函数，进程退出 0 仍缺少该项计时。对同一比例尺实例逐值调用 `.map(value)`，即 `createLinearScale(...).map(value)`，逐 case 检查异常，并确认 1,000 次映射实际有计时。此项只用于取得有效参照：O043 曲线路径、O204 分类轴查找和 O205 悬停布局只有使用线性映射耗时作对照时才受约束，各自独立测得的调用次数与不依赖此 case 的图表任务可照常验收。 **复核（2026-12-11）**　已验证。原基准仍将比例尺对象当函数；隔离基准逐值执行同一实例的 1,000 次 .map，360,248 个样本的中位数为 0.001375 ms，p99 为 0.001709 ms，未报 case 异常。此数字包含每次基准调用中的一次实例创建，仅作比例尺参照。

- **V-K07-01 · O043**　**页面级路径收益**　O043 的路径次数已经在内存同曲线对照成立。最低成本是把既有 `benchmarks/chart-svg-generation.bench.ts` 以同数据分别对照同一 `curve` 的原、改布局，保留非堆叠和堆叠各一项，然后在同一已构建页面用 100、500、1,000 点和固定系列数采集首次 render、更新数据和 resize，分开统计 SVG 计算及帧中位数与 p95。若曲线节省被节点绘制或布局淹没，页面帧收益为零或小于噪声。B00 Radar 的 80 轴样本走 `getRadarPoints` 加 `createPolygonPath`，不代表组件 `layoutRadar`。 **复核（2026-12-11）**　已验证。相同 monotone 输入的 1,000 点布局微基准，非堆叠均值为 1.0882→0.5819 ms，堆叠为 2.6027→2.0593 ms；18 对双端页面夹具在首挂、更新和缩放的路径哈希一致。以 React 堆叠缩放为例，下一帧 p50 为 19.3→19.3 ms、p95 为 20.8→21.3 ms；每组仅 5 次，不能据此宣称页面提速。
- **V-K07-02 · O205**　**密集指针事件的 DOM 读数**　`useCartesianSeriesPoints` 先找 `[data-plot-hit]` 并映射坐标，再把扫描交给一帧合并器。React `useCartesianSeriesPoints.ts:111–129`、Vue `useCartesianSeriesPoints.ts:112–130` 的查询和映射仍发生在输入事件时。最低成本是对双端同一图表以一帧内多个 mousemove 统计几何读取与最近点扫描，加入同帧 scroll/resize。只有可保持最终点与键盘/离开行为时才考虑将映射随最新样本推迟。现有数据也无法据此认定最近点线性扫描是页面热点。 **复核（2026-12-11）**　原文事实已核对。同帧 5 次 mousemove 均立即读几何，帧后只扫描一次并命中第二点；同点移动 4 次读几何、扫描一次，离开后 tooltip 消失，ArrowRight 可到第二点。延迟坐标映射需要候选实现，实施前在相同顺序和滚动、缩放下比较最终命中、离开取消与键盘行为。
- **V-K07-03 · D001**　**PNG 浏览器成功路径**　B00 逐函数记录 `exportChartPng` 5/18 branches、`downloadChartPng` 1/2、只供 PNG 调用的 `resolveSvgLength` 0/4，`loadImage`、`toBlob` 回调各 0 次。`chart-export-utils.spec.ts` 的 3 例保护 serialize、data URL、blob 下载名字。仓内无生产调用与缺成功覆盖是两个独立事实。若用户保留 PNG，最低成本在现有浏览器跑 1 个固定尺寸 SVG 比较 `image/png`、scale 后宽高与背景，再核对下载文件名。Canvas 成功或失败均以该真实路径为准。 **复核（2026-12-11）**　已验证。Chromium 将 40×20 SVG 以 scale 2 导出为 80×40 的 image/png，背景像素为 rgba(36,104,172,255)、前景为 rgba(255,0,0,255)；实际下载名为 verification.png 且无下载失败。该成功路径不决定是否收回公开导出。
- **V-K07-04 · O045**　空绘图区在 Chromium 已确认 React render prop 一次、Vue slot 零次。比较真实消费者副作用与尺寸恢复，先确认调用约定再统一。 **复核（2026-12-11）**　仓内事实已核对。以 Sankey 为消费者，空区 React 布局 1 次、Vue 0 次；恢复后分别累计 2 次和 1 次，均绘出 2 个节点。是否改变公开回调时机须由用户决定；O045 明确保留原时机，不构成该任务的前置门槛。
- **V-K07-05 · O048**　**测试耗时与覆盖变更**　两端 responsive hook spec 只手工报告尺寸，现有代码无 ResizeObserver 或等待计时器。B00 首例 React 9.917 ms、Vue 2.117 ms，整文件 10.738 ms 与 2.180 ms。尚未隔离测试挂载和进程首次执行开销。最低成本是同 runner 单文件重复、互换次序，并保持用例代码一致。O048 合并后的覆盖率需按同模式复测，当前没有合并后结果。 **复核（2026-12-11）**　原文事实已核对。React 单文件两次为 7.614 / 6.576 ms，Vue 为 2.159 / 2.161 ms；每端只有两次样本，不能分离启动、挂载及其他开销。responsive hook 的耗时不构成 O048 的前置门槛；折并后须按相同模式测交互 spec 及覆盖率，保持 statements 83%、functions 84%、branches 76%、lines 85% 和 a11y 保护。
- **V-C26-01 · O204、O205**　**完整 Demo 的绘制成本**。现有发布包夹具已记录 100/500/1,000 点及原生 ResizeObserver。下一次在 10 个已构建 Demo 路由里复用同规模数据，加载发布 CSS 和动画，比较同一设备下的提交、样式、布局、绘制和第二帧，带一份 trace。若复用同曲线路径后的样本范围仍重叠，按单次算法调用减少登记。 **复核（2026-12-11）**　原文事实已核对。本次发布包夹具取得 18 对同曲线路径几何和各阶段帧采样，18 对哈希一致；夹具未加载完整 Demo 样式与动画，也未采 10 个真实路由 trace。认定实际页面收益前仍需在这些路由复用同规模数据，采提交、样式、布局、绘制与第二帧。
- **V-C26-02 · O205**　**原生指针事件频率与 Vue 初次同尺寸通知**。当前多数布局只计一次 activeIndex 变动。最低成本是按 V-K07-02 的同帧测量方法用一帧连续坐标、同点移动和越界离开，校验最后命中、坐标读取和 Tooltip 导流。Vue 的 640×350 首挂第二次 layout 归 responsive composable，需先做同有效尺寸输出引用稳定的对照，比对不同实测尺寸、显式 props 改动和 responsive 切换。 **复核（2026-12-11）**　已验证。两端同帧 5 个程序触发的移动各读取几何 5 次、帧后扫描 1 次，最终 tooltip、离开和键盘结果一致。Vue 640×350 首挂同尺寸通知由 2 次布局降为 1 次；560 px 实测尺寸、显式宽改动及 responsive 开关各阶段的 SVG 宽和路径均与原版相同。计划里没有任务承接这次同尺寸的重复布局，不构成 O205 的前置门槛。
- **V-C26-03 · O207**　**同色渐变去重后的视觉与导出**。若采纳 O207，用同视觉的渐变原版/去重版对照像素、嵌入引用和真实浏览器下载事件。Line 和 Waterfall 的 SVG 下载已在基线分别验证。PNG 成功路径继续归 D001。 **复核（2026-12-11）**　原文事实已核对，两端对应图表仍按标记生成渐变定义。去重候选尚不存在；采纳之前须以相同颜色和数据比较渲染像素、SVG 内部 url 引用以及浏览器下载事件，实施后对正式产物再复测；PNG 成功路径已另行实测。
- **V-C26-04 · D059、O209、D001**　**测试删减与外部迁移**。尚未改测试，也未重跑删减后的逐分支覆盖率。收回 D001 前核查仓外具名调用，并在待发布包复跑 Vue 的 TypeScript 消费对照。D059 混合类型键兼容策略和 D001 的收回时间需用户决定。 **复核（2026-12-11）**　仓内事实已核对。发布包输入数字 1 的值 2 和字符串 1 的值 3 后，第二系列返回补零点 y0=2、y1=2；兼容策略、收回时间与仓外具名调用清单仍由用户决定。O209 删减后的分支覆盖须实施后复测，Vue TypeScript 消费对照须在待发布包上复测。
- **V-C27-01 · O212、O214**　**Vue Heatmap 延后绘制**　`HeatmapChart.ts:188–217` 在 `watchEffect` 回调内捕获布局和交互状态并经 `nextTick` 绘制，未登记 `onCleanup`。回调运行时才读 canvas ref 并检查 context，普通卸载会清空 ref。React `HeatmapChart.tsx:206–236` 是同步绘制的 effect。要确认异常需在已挂载画布上连续切 renderMode、改网格和卸载，记录每个回调见到的 canvas、最新数据版本和最终像素。若未见过期快照画到仍在使用的 canvas，则生命周期不构成单独问题。 **复核（2026-12-11）**　已验证。同一 tick 同步连续更新的 50 组均只画新版本；同一任务内跨 nextTick 的 50 组均先把旧版本画到连接中的 canvas，再在同一任务内由新版本覆盖，记录到的两次绘制之间有 nextTick 边界，均处于同一帧间隔。跨任务的 50 组中，旧版本绘制时仍是当前版本，随后在另一任务画入新版本。三类共读取 151 个 rAF 边界，0 帧是当前 props 已更新后的旧版本颜色；此结果限于所测调度。另一次探针在切换 renderMode 时记录到旧画入，卸载后无新增绘制。O212 和 O214 均不处理此调度，不构成该任务的前置门槛。
- **V-C27-02 · O211、O212、O214、O215**　**端到端成本**　Sankey 标题重复调用、Heatmap 表格与稀疏绘制、TreeMap clip 节点均已取计数。页面帧收益尚缺同数据上的实现对照。最低成本分别用 2 / 500 / 1,500 节点标题变化、50×50 / 100×100 平移与 144 叶标签切换，取长任务及输入到下一帧中位数与 p95。Node 纯计算与各窗口的节省不能累加为同一帧收益。 **复核（2026-12-11）**　原文事实已核对；空区 Sankey 的 React / Vue 布局次数分别为 1 / 0，尺寸恢复后均绘出节点。标题缓存、热图辅助表与 token 缓存、TreeMap 裁剪去重的候选尚不存在；认定页面收益前须按原定节点和网格规模对照输入到下一帧及长任务的中位数和 p95，各窗口不可累加。
- **V-C27-03 · D001**　**公开消费面**　5 个旧入口未见仓内组件生产调用。是否有仓外导入仍缺下游样本。需要恢复已发布版本行为时可先试迁移现有公开消费者，用户决定可接受的移除窗口。 **复核（2026-12-11）**　仓内事实已核对，五个旧入口在 React 和 Vue 组件源码中均无直接引用，替代项包括对应 layout 函数及标签填色函数。下游具名导入清单和可接受的移除窗口仍需用户提供或决定，不能仅凭仓内搜索认定无外部消费者。仓内其余引用只有 Core 的四个 spec 与 `benchmarks/core-utils.bench.ts` 的两个基准，Demo、Skill 与 MCP 快照没有引用。
- **V-C28-01 · O221**　**OrgChart 的响应式卡片容纳边界。** 公开 `responsive?` 继承 `BaseChartProps`，生成 Props 文档列默认 false。React `OrgChart.tsx:80,185–193` 解构成 `_responsive`，Vue `OrgChart.ts:55–92,210–231` 没声明该 prop，值可落进外层 attrs。两端 Canvas 接线都省略该参数，采用原语的默认 true，但外壳用 inline-block，布局偏移按固定/扩张的画布尺寸。Chromium 中，标准 `width=760` 的单卡案例里，360→560 px 父容器在传 true 与 false 时两端都保持 760 px SVG 和 300 px 卡片相对位置。先确定窄于树的真实产品要求是溢出滚动、保持卡片可见还是缩放，随后用 1 卡和超过父宽的完整树重复尺寸探针，分别记录默认、显式 true、false 的 SVG 宽、可滚动范围、卡片与键盘焦点。直接套用 Gantt 的按宽映射会改变固定宽卡片或较宽树的可达性。 `packages/core/src/types/chart-core.ts:55` · `skills/tigercat/references/shared/props/org-chart.md#remaining-props-complete-public-api` **复核（2026-12-11）**　仓内事实已核对。单卡重跑时父宽从 360 到 560 px，两端显式 true / false 均为 760 px SVG、卡片偏移 300 px，滚动余量由 400 降至 200 px。双端 9 节点树在默认、true、false 下均为 1,552 px SVG；360 / 560 px 父宽的横向滚动余量为 1,192 / 992 px。初始根卡左边为 696 px、末卡为 1,368 px，真实 Tab 首次进入根卡；手动滚到末端可完整看到末卡。方向键移向右缘外的卡片时，360 px 下 7 次中有 3 次自动滚动并完整显示、4 次仍部分可见；560 px 下为 4 次中的 3 次与 1 次。窄容器应滚动、保持卡片可见还是缩放仍由用户决定；O221 只改 Gantt，不构成该任务的前置门槛。
- **V-C28-02 · O218**　**OrgChart 大同层的按键耗时。** `nextOrgChartNodeIndex` 在每次箭头操作过滤子项和同层、排序同层再找目标，Core 同时供两端和根公开。最低成本在 O218 之后，以 1,000 同级节点实测单次 ArrowRight/Down 的同步按键脚本和焦点渲染，记录取样/中位数，并保留 RTL、禁用分支和可接受任意调用方排列的行为。只有这段达到可观察的延迟才考虑为稳定布局建邻接索引。 `packages/core/src/utils/org-chart-utils.ts:309` **复核（2026-12-11）**　原文事实已核对。1,000 节点重跑中两端各保留一个 Tab 入口，焦点可由 Member 500 移到 Member 501；该探针没有测按键耗时。须在 O218 之后以 1,000 同级节点采 ArrowRight / Down 的脚本和焦点渲染耗时及中位数，并保留 RTL、禁用分支和任意节点排列。
- **V-C28-03 · O220**　**Gantt 的大型滚动真实负载。** W9 window 目前是独立元数据，固定宽模式可由真实父容器滚动且所有条仍绘制。基线验证了改宽后坐标、可滚动性和单次冒泡事件的比较次数。是否需要切行绘制，要在现有长列表上测首帧、滚动和拖动分布，确定任务标签、离屏依赖线、视区外焦点与 SSR 的行为后才排期。 **复核（2026-12-11）**　仓内事实已核对。两端直接遍历全部 layout.tasks，300 行指针探针在条内移动对应两次扫描、600 次比较。发货 dist 加 Demo CSS、760×320 px 容器，每端预热 1 次后各采 8 次：从挂载到首个 rAF 回调的 p50 在 300、1,000、3,000 行为 React 4.85、9.50、24.45 ms，Vue 4.95、10.70、31.70 ms；3,000 行的 p95 为 26.10、31.80 ms，到第二个回调为 76.25/78.30、82.65/83.90 ms。一次任务内连续设置 20 次滚动位置后，到下一帧为 4.70/6.50、11.60/12.30 ms，逐次与帧后布局重算均为 0。末行 5 次拖动的同步耗时为 0.35/0.40、0.30/0.40 ms，到下一帧为 15.35/17.00、15.25/16.00 ms。两端各有 6,001 个 rect、3,004 个 text、1 条 path；3,000 行的标签和指向视区外任务的依赖线都在 DOM 里，聚焦末行时容器滚到 119,764 px，没有 window 和 document 的 Node SSR 都含 3,000 个任务条。标签、离屏连线、焦点和 SSR 的产品要求仍待用户决定；O220 只去重指针事件，不构成该任务的前置门槛。
- **V-C28-04 · O004**　比较同 props 与 slots 的 Vue 声明压缩前后编译结果。Gantt 与 OrgChart 的 DefineComponent 双重展开展示了来源，React 声明大小不能作为等价目标。 **复核（2026-12-11）**　原文事实已核对。Gantt / OrgChart 的 Vue 声明分别为 9,096 / 6,791 B，React 为 1,667 / 1,305 B；字节差不等于可安全压缩量。压缩候选尚不存在，实施前须以相同 props、slots 和消费者 TypeScript 编译结果对照；O004 只核对子路径，不构成该任务的前置门槛。
