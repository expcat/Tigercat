# Tigercat 迁移指南

从 2.x 升级到 3.0 请先读 [3.0 迁移指南](MIGRATION-3.0.md)，再按下方版本补充调整。当前组件用法以 [Tigercat Skill](../skills/tigercat/SKILL.md) 为准；历史版本的兼容说明不适用于 3.0。

## v3.1.0-preview.1

3.1.0 的首个预览版，相对 3.0.3。本轮有多处破坏性变更：Core 根入口移除一批公开名（D001 系列，各段给出替代写法）、11 个内置语言子路径只保留具名导出（D002）、FileManager `onReorder` / `reorder` 的下标改为移动前源层下标（O348）、Table 卡片模式不再执行隐藏表格渲染（D049）。其余为非破坏性的行为修正与 DOM 结构说明，各段分别列出变化、不变的场景与迁移方式。从 2.x 改到 3.0 的调用点在 [MIGRATION-3.0.md](MIGRATION-3.0.md)。

### Core `get*Labels` 对纯空白文案统一回退非空默认文案（O349，非破坏性默认行为修正说明）

- **变化**　Core 各 `get*Labels`（`packages/core/src/utils/locale-utils.ts`）中，en-US 默认文案为非空白字符串的**全部**字段（73 个 section 共 718 个字符串字段中仅 `workflowTimeline.confirmApproveDescription` 默认为 `''` 不触发），现在传入纯空白字符串（如 `' '`、`'\t\n'`、`'\u00a0'`，`trim()` 后为空但长度大于 0）时，统一按 **`overrides`（第二参数覆盖）→ `locale` 对应 section 字段 → `en-US` 默认文案** 的顺序回退到非空白文案。非空白自定义文案（含首尾空格、换行等，例如 `' 撤回 '`）仍逐字原样保留。
  - 68 个原本直接返回 `resolveLocaleSection` 的普通 section resolver 统一获得该回退；`getDrawerLabels` 新增 `resizeAriaLabel` 回退；`getSignatureLabels` 新增 `hasStrokesText`、`redoText`、`invalidValueText` 回退；`getNumberKeyboardLabels` 新增 `ariaLabel`、`decimalAriaLabel`、`idCardXAriaLabel`、`invalidValueText` 回退；`getTourLabels` 的 `prevText`/`nextText`/`finishText`/`dialogAriaLabel`/`loadErrorText` 及纯空白 `closeAriaLabel` 同样回退。
- **不变的场景（契约边界）**
  - `''`（空串）合并语义不变：`deepMergeLocale` 与 `resolveLocaleSection` 仍将 `undefined` 与 `''` 视为「未设置而跳过」，对 `' '` 仍原样合并；本次回退只发生在各 `get*Labels` resolver 返回前的字段级解析，不改变 `mergeTigerLocale` / ConfigProvider 层的 locale 合并结果。
  - `en-US` 默认本身为空串 `''` 的字段不触发回退（目前仅 `workflowTimeline.confirmApproveDescription`），传 `''` 或 `' '` 保持原行为。
  - `getTourLabels.closeAriaLabel` 传 `''` 仍返回 `''`（基点既有行为，会使关闭按钮无可访问名称，仅为兼容保留，不建议依赖）；仅当输入为非空纯空白时回退到 `overrides` → `locale.tour.closeAriaLabel` → `locale.common.closeText` → 英文默认。
  - 已批准的例外与既有保护保持不变：Signature `clearText` 的 V-C13-06 / O108 回退链一字未动（不回退 `locale.common.clearText`；`clearText: ' '` 仍返回 `' '`，`''` 仍返回 `'Clear'`），Signature `ariaLabel`/`undoText` 保持 O344 行为；`getModalLabels` 四个字段与 `getDrawerLabels` 的 `closeAriaLabel`/`dialogAriaLabel` 继续使用原 `pickLocaleText` 候选链（含 `locale.common` 回退）；`getNumberKeyboardLabels` 的 `confirmText`/`deleteText` 原表达式未改。
  - `getTimePickerLabels`（`timepicker-utils.ts`）、`getUploadLabels`（`upload-labels.ts`）、`getDatePickerLabels`（`datepicker-i18n.ts`）未改动，纯空白值仍原样透传。
  - 公开导出、函数签名、返回类型 `Required<TigerLocaleXxx>` 均未改变。
- **迁移**　无需修改常规调用；仅当测试或业务代码此前依赖「给上述字段显式传纯空白 `' '`/`'\t\n'`/`'\u00a0'` 来渲染空白按钮、空 `aria-label` 或空播报节点」时，行为会变为回退到对应 locale 或英文默认文案。`getTourLabels.closeAriaLabel` 传 `''` 仍返回 `''`（基点既有行为，会使关闭按钮无可访问名称，仅为兼容保留，不建议依赖）；`timePicker`/`upload`/`datePicker` 三个未改动的 resolver 行为完全不变。

### OrgChart 卡片裁剪定义改为每图共享一份（O219，非破坏性内部 DOM 结构变更说明）

- **变化**　双端 `OrgChart` 对非空数据只生成一组 `<defs><clipPath>`，放在 `<g data-series-type="org-chart">` 顶部，所有卡片左侧 accent 条（`[data-org-node-part="marker"]`）的 `clip-path` 都引用这同一个 id；内部裁剪 ID 由按节点下标编号的 `tiger-org-node-<instanceId>-<index>` 改为每图一个的 `tiger-org-node-<instanceId>`（实例前缀来自 React `useId()` / Vue `useId`，本身不变）。marker 几何（`getOrgChartNodeMarkerGeometry(nodeWidth, nodeHeight)`）改为每个实例只算一次，`nodeWidth` / `nodeHeight` 变化时整图裁剪矩形同步更新。空数据（`data={[]}`）仍不渲染任何 `<defs>` / `<clipPath>`。
- **不变的场景**　公开 props、事件、类型、包导出签名与 Core 布局输出均未改变。`clipPathUnits="userSpaceOnUse"` 取引用元素所在节点局部坐标系，所有节点宽高相同，因此每个 marker 仍按 `0..nodeWidth × 0..nodeHeight` 内缩 2px 的同一矩形裁剪；基点与改后 Chromium 截图逐像素差异为 0。同页多实例仍各自使用独立的实例前缀，SSR 输出与客户端 hydrate 后的 id 一致。
- **迁移**　正常使用 `nodeWidth` / `nodeHeight` / 数据项 `color` 的调用方**无需修改**。仅当自定义 CSS、测试查询或 DOM 脚本依赖「每张卡片各有一个 `<clipPath>`」「`<defs>` 的数量等于卡片数」或旧的 `-<index>` 下标后缀 ID 时，请改为从目标 marker 的 `clip-path="url(#id)"` 读取 id，并在同一 `<svg>` 内查找定义：

```diff
 // 旧：按下标拼内部裁剪 ID，或假定 defs 位于卡片节点内部
-const clip = svg.querySelector('#tiger-org-node-v-0-3 rect')
-const defs = nodeGroup.querySelector('defs')
 // 新：从目标卡片的 marker 读取实际共享裁剪 ID，并在同一 SVG 内查找
const marker = svg.querySelector('[data-org-node-part="marker"]')
const match = /^url\\(#([^)]+)\\)$/.exec(marker?.getAttribute('clip-path') ?? '')
const clip = match ? svg.querySelector('#' + CSS.escape(match[1]) + ' rect') : null
```

### Bar / Scatter 渐变 defs 去重后的内部 ID 变更（O207，行为与 DOM 结构变更说明）

- **变化**　开启 `gradient`（默认开启）时，双端 `BarChart` 与 `ScatterChart` 在各自图表实例内部按完整解析后的渐变参数（渐变类型、坐标、`objectBoundingBox`、`pad` 及全部 stops 颜色与透明度）对 `<defs>` 去重：同色柱（`bar.color`）共享 1 个 `<linearGradient>`，同色点（`point.color`）共享 1 个 `<radialGradient>`。内部渐变 ID 后缀由按标记下标编号的 `${gradientPrefix}-${bar.index}` / `${gradientPrefix}-${point.index}`（如 `tiger-bar-grad-v-0-0`、`tiger-bar-grad-v-0-3`）改为按完整渐变参数首次出现顺序编号的 `${gradientPrefix}-g0`、`${gradientPrefix}-g1`…（实例前缀 `tiger-bar-grad-<id>` / `tiger-scatter-grad-<id>` 本身不变）。1,000 个同色标记时渐变定义数由 1,000 降为 1，`<defs>` 子树节点数分别减少 2,997（Bar）与 3,996（Scatter）；配色全不相同时定义数仍为标记数。各标记自身的 `fill="url(#…)"` 会自动指向对应的共享渐变 ID。
- **不变的场景**　公开 props、事件、类型、包导出签名与 Core 布局输出均未改变；`objectBoundingBox` 渐变仍按每根柱 / 每个点自身的边界绘制，正常画布视觉、hover/selection/图例隐藏恢复状态与 `serializeChartSvg` / `downloadChartSvg` 导出 SVG 的视觉均不变（实测逐像素差异为 0）。`gradient=false` 时不渲染渐变 `<defs>`，标记仍为纯色 `fill`。去重只在单个图表实例内进行，同页多张图之间仍使用各自的实例前缀。
- **迁移**　正常通过 `gradient`、`colors`、`barColor` 或数据项 `color` 控制外观的调用方**无需修改**。仅当自定义 CSS、测试快照或 DOM 脚本直接按「旧的下标渐变 ID」选择内部渐变，或依赖「`<defs>` 的渐变子节点数量等于标记数量 / 第 n 个子节点对应第 n 根柱」时，这些选择器将不再匹配对应标记。请改为读取标记自身的 `fill` 属性（`[data-bar-index]` / `[data-point-index]`）解析 `url(#id)` 定位定义，或直接用公开 props 覆盖外观：

```diff
 /* 旧：按标记下标 3 选择对应的内部渐变（多柱同色或重排后不再与下标一一对应） */
-#tiger-bar-grad-v-0-3 stop {
-  stop-opacity: 0.4;
-}
 /* 新：直接通过公开 prop / CSS 变量控制配色与填充，不依赖内部 defs ID */
+/* 或使用 .chart-bar svg [data-bar-index="3"] { fill: var(--my-fill); } 覆盖单柱填充 */
+
 /* 旧：依赖 defs 第 4 个子节点就是第 4 根柱的渐变 */
-svg > defs > linearGradient:nth-child(4) > stop:first-child {
-  stop-opacity: 0.4;
-}
```

```diff
 // 旧：用数据下标拼内部渐变 ID 查询定义
-const gradId = 'tiger-bar-grad-v-0-3'
-const grad = document.getElementById(gradId)
+// 新：从目标柱的 fill="url(#id)" 读取实际共享渐变 ID，并在同一 SVG 内查找
+const bar = svg.querySelector('[data-bar-index="3"]')
+const match = /^url\(#([^)]+)\)$/.exec(bar?.getAttribute('fill') ?? '')
+const grad = match ? svg.querySelector('#' + CSS.escape(match[1])) : null
```

### Table 稳定数据缓存边界与纯函数约定（O193，非破坏性缓存优化与使用约定说明）

- **变化**　Table 内部把稳定数据准备（筛选、排序、分组重排、显示列与行键）与投影（页切片、分页信息、组块、选择状态、固定列偏移）分开缓存（Core 新增包内内部模块 `internal/table-pipeline.ts`，不进公开导出；公开 `resolveTableView` 签名不变）。React 对 `mergeTablePagination(pagination)` 按 `pagination` 对象引用缓存。在源数据、筛选与排序引用不变时，选择行、翻页、测量列宽/容器宽度变化或父组件无关重渲染不再重跑稳定段的 `sortFn` 与筛选函数；替换数据引用、改变筛选、改变排序、改变 `groupBy` 或切换 `remote` / `localProcessing` 仍会完整重算。
- **不变的场景**　公开 props、事件名称、次数与顺序（含分页开启时触发筛选仍依次发出 `filter` → `page` → `change`）、分页/选择/分组/列固定结果、SSR 输出 HTML 与包导出签名均不变。Vue 对响应式（`ref` / `reactive`）`dataSource` 与 `pagination` 内部字段的深层修改仍通过响应式追踪正常生效。
- **迁移**　每次变更数据或分页配置时传入新数组/新对象引用，或使用 Vue 响应式状态的调用方无需修改。若此前依赖「保持引用不变、原地修改内部字段后靠无关 render 触发重算」，需调整：
  - **React 原地修改同一个 `pagination` 对象字段**：例如直接改 `pagination.pageSize` 或 `pagination.total` 后仅触发父组件重渲染，基点会每次重新 `mergeTablePagination` 得到新副本而采用新字段值；改后 `paginationMerged` 按引用缓存，仍使用旧配置，直到传入新的 `pagination` 对象引用。
  - **React 原地修改 `dataSource` / `filters` / `sort` 内部字段**：保持同一引用时，准备段 `useMemo` 不因无关 render 重跑（`dataSource` 同引用原地改字段在基点 D055 后已如此，本次缓存边界固定后不再依赖父 render 副作用触发）。请改为 `setData([...next])`、`setFilters({ ...next })`、传入新 `pagination={{ ...pagination, pageSize: 25 }}` 或显式更新受控 `sort` / `filters`。
  - **比较器与过滤器按纯函数约定**：`sortFn` 与 `filterFn` 须视为纯计算函数，不要在比较器内部写副作用或触发状态更新。依赖比较器/过滤器副作用的写法请迁移到 `onChange` / `onSortChange` / `onFilterChange` 等明确事件中。Vue 使用非响应式原始数组/对象原地修改时同样需替换引用。

### Tree 自定义 role 落在树容器而非外层包装 div（O338，非破坏性缺陷修复与选择器说明）

- **变化**　双端 `Tree` 通过 attrs / HTMLAttributes 传入自定义 `role`（例如 `role="treegrid"`）时，该 `role` 现在落在承载 `treeitem` 的树容器元素（`treeBody`，带 `data-tiger-tree-root`）上，不再落在外层包装 `<div>` 上；外层包装 div 不再带 `role`。原先「外层自定义 `role` 包裹内层硬编码 `role="tree"` 与搜索框」的结构修正为非破坏性缺陷修复。
- **不变的场景**　不传 `role` 时非空树容器仍为 `role="tree"`、外层包装 div 无 `role`；`id`、`data-*`、`class`、`style` 仍在外层包装 div 上；React `ref` 仍指向外层包装 div，Vue 组件实例 `ref` 的 `$el` 也仍是外层包装 div；`aria-label` / `aria-labelledby` / `aria-multiselectable` 仍与自定义 `role` 一起位于树容器上。空数据态原本不渲染树容器，现也不输出自定义 `role`（空态 div 与外层 div 均无 `role`）。公开 props、事件、类型与包导出签名均未改变。
- **迁移**　无需修改组件调用。若自定义 CSS、测试查询或脚本依赖「自定义 `role` 在外层包装元素上」（如 `.root[role="treegrid"]` 或 `root.matches('[role="treegrid"]')`），请改用 `[data-tiger-tree-root]` 或外层元素的后代/直接子选择器定位承载 `treeitem` 的树容器：

```css
/* 旧：匹配外层包装 div（含搜索框） */
/* .outer[role="treegrid"] */

/* 新：匹配承载 treeitem 的树容器 */
.outer > [data-tiger-tree-root] {
  outline-offset: 2px;
}
```

### Table 卡片窗口使用独立滚动容器并在参数非法或卡片不等高时完整渲染（O191，行为与 DOM 结构变更说明）

- **变化**　双端 `Table` 在 `responsiveMode="card"`（且处于卡片视口）、`cardItemHeight` 为正有限数、`virtualHeight` 为正有限数且已渲染卡片等高（高度差容差 2px）时，卡片窗口化放进独立滚动容器 `<div class="grid gap-3" data-tiger-card-scrollport="" tabindex="0" role="region" aria-label="..." style="height: <virtualHeight>px; overflow-y: auto; align-content: start">`（`aria-label` 取 `ariaLabel` 或 locale `tableAriaLabel`，与表格本体一致）。旧版仅按参数切片却没有自己的可滚动容器（30 行、`cardItemHeight=40`、`virtualHeight=120` 时基点 React 停在 `0-5`、Vue 停在 `0-8`，`row-29` 不可达），`cardItemHeight` 非正有限/缺省或 `virtualHeight` 非正有限时还可能切出 `0-0` 或异常窗口。改后按实测卡片间距（默认卡片 stride 66px）与稳定 key 上下垫片（`aria-hidden="true"`）维持总高 `count * stride - 12`，渲染提交后以 1px 容差对齐 DOM `scrollTop`，避免跳底回弹；`cardItemHeight` 非正有限/缺省、`virtualHeight` 非正有限或当前已挂载卡片高度差 >2px（如参差 custom `renderCard`、`expandable` 展开变高）时回退完整渲染全部当前页卡片（无 `data-tiger-card-window`、无 scrollport、无垫片、列表根无 inline style）。`data-tiger-card-window` 仍在外层 `div[data-tiger-table-mobile="card"]` 上，格式仍为 `start-end`（当前页切片 exclusive end）。全选 Checkbox 与排序 Select 仍在 scrollport 外上方。
- **不变的场景**　非卡片模式（默认/`table` 表格模式 DOM、虚拟行窗口、列窗口、垫片 `<td>` 与事件）不变；`rowSelection` 选择框 `aria-label` 仍按页内 `index + 1` 编号；公开 props 类型、事件与导出签名不变；未传 `cardItemHeight` 或回退分支的卡片结构与基点一致（卡片项外层新增 `data-tiger-card-item=""` 标识属性），卡片列表根 class `grid gap-3 p-3` 保留。
- **迁移**　props 无需改动。若自定义 CSS、DOM 查询或测试依赖「`[data-tiger-table-mobile="card"]` 的直接子节点就是卡片项」或依赖「旧死窗口只渲染前 5 / 8 行」，改用 `[data-tiger-card-item]`（或 `[data-tiger-card-scrollport] [data-tiger-card-item]`）后代选择器并按新窗口行为断言。启用窗口时新增一个命名的 `role="region"` 地标与 Tab 停靠点，键盘顺序为「全选 → Sort → scrollport（默认可访问名 `Data table`）→ 卡片内可聚焦控件」，页面若有 `role="region"` 计数断言需留意。外部代码直接写 scrollport 的 DOM `scrollTop` 时请同时派发 `scroll` 事件以同步组件滚动状态。

下一破坏性版本的迁移，按决策编号排列。

### FileManager onReorder / reorder 的 fromIndex、toIndex 改为移动前源层下标（O348，破坏性变更）

- **变化**　开启搜索过滤、排序（含默认 `sortField="name"` 且源数组本身未按名称排序）使可见层顺序与当前文件夹源层顺序不一致时，双端 FileManager 拖拽重排回调的第 2、3 个参数由**可见层下标**改为**移动前源层下标** `sourceFrom` / `sourceTo`：即被拖项与放置目标项在移动前当前文件夹源数组 `source = navigateToFolder(files, currentPath)`（Vue 非受控路径取当前解析后的路径 `resolvedPath`）中的下标。第 1 参 `items` 不变，仍是**重排后的当前文件夹源层数组**（不是过滤后的可见数组）。三个参数现统一使用源层坐标系：重排先移除 `sourceFrom` 处项再插入到 `sourceTo` 位置，因此重排后 `items[toIndex]`（即 `items[sourceTo]`）恰好是**被拖项**；而 `items[fromIndex]` **一般不是**目标项，原放置目标项在重排后 `items` 中的位置取决于方向（`sourceFrom > sourceTo` 时在 `toIndex + 1`，`sourceFrom < sourceTo` 时在 `toIndex - 1`），取目标项请用移动前源层 `source[toIndex]` 或按 `key` 在 `items` 中查找。旧版在过滤/排序时第 1 参是源层数组、第 2/3 参却是可见层下标（例如源层 120 项、可见 80 项时收到 `(layer, 6, 4)`，`layer[6]` 并不是被拖项），新版修正了这一坐标系错位。
- **不变的场景**　可见层与移动前源层顺序一致时（未过滤且 `sortField="none"`、或过滤/排序结果恰好与源层顺序一致），`sourceFrom === 原 fromIndex`、`sourceTo === 原 toIndex`，三个参数与旧版完全一致（向前拖与向后拖均如此）。第 1 参 `items` 仍为重排后的源层数组；`onFilesChange`（React）/ `update:files`（Vue）的新 `files` 树内容、触发时机与回调先后顺序均不变，新树当前目录的子项 key 顺序与 `items` 完全一致。Core `applyFileManagerReorder(files, path, fromIndex, toIndex, visibleLayer)` 的公开签名、入参含义（`fromIndex`/`toIndex` 仍为 `visibleLayer` 下标）与返回值 `{ files, layer }`（或 `null`）完全不变；公开导出集合、props/事件 TS 签名、`draggable` 默认值、disabled 项不触发、跨容器放下不触发均不变。
- **迁移**：
  1. 回调只使用第 1 参 `items`，或只通过 `onFilesChange` / `update:files` 接收新树更新状态的调用方**无需修改**。
  2. 原先按源层理解 `fromIndex`/`toIndex` 但在过滤/排序下拿到错位的值、或需要目标项 key 的调用方：被拖项改取 `items[toIndex]`（或 `source` 中第 `fromIndex` 项），目标项取移动前源层 `source[toIndex]`（也可在 `items` 中按移动前目标项 `key` 查找，不要直接用 `items[fromIndex]` 或 `items[toIndex]` 取目标项）。
  3. 若业务确实需要**可见层下标**，改用 `onFilesChange`（React）/ `update:files`（Vue）的新树，或自行在回调内按当前 `searchText` / `sortField` / `sortOrder` 计算移动前可见列表 `visibleBefore`（`filterFileItems` 后用 `sortFileItems`），再用 key 反查被拖项或目标项在 `visibleBefore` 中的下标，不再把回调第 2、3 参当作可见层下标。

以下示例统一使用同一输入：`currentPath=['docs']`，`docs.children`（移动前源层）key 顺序为 `['b', 'a', 'd', 'c', 'notes']`，名称依次为 `b.txt`、`a.txt`、`d.txt`、`c.txt`、`notes.md`。在 `searchText="txt"`、`sortField="name"`、`sortOrder="asc"` 下可见层为 `['a.txt', 'b.txt', 'c.txt', 'd.txt']`（可见下标 `0..3`）。把可见层第 3 项 `c.txt`（可见下标 `2`、源层下标 `3`）拖到可见层第 1 项 `a.txt`（可见下标 `0`、源层下标 `1`）：

- **旧版回调实参**：第 1 参 `items` 为重排后源层数组（key 顺序 `['b', 'c', 'a', 'd', 'notes']`，名称 `['b.txt', 'c.txt', 'a.txt', 'd.txt', 'notes.md']`，长度 `5`），第 2、3 参为可见层下标 `(2, 0)`。若调用方把第 2、3 参当作 `items` 的源层下标去取 `items[fromIndex]` / `items[toIndex]`，会错取为 `a.txt` 和 `b.txt`；若调用方用第 2、3 参去索引移动前可见列表 `visibleBefore`（旧版下拿到可见下标 `2`、`0`），旧版下能取到 `c.txt` 和 `a.txt`，但升级后不改会因收到 `(3, 1)` 错取为 `d.txt` 和 `b.txt`。
- **新版回调实参**：第 1 参 `items` 不变（key 顺序 `['b', 'c', 'a', 'd', 'notes']`，长度 `5`），第 2、3 参为移动前源层下标 `(3, 1)`。被拖项取 `items[toIndex]`（`items[1]` 即 `c.txt`），目标项取移动前源层 `sourceBefore[toIndex]`（`sourceBefore[1]` 即 `a.txt`）。`onFilesChange`（React）/ `update:files`（Vue）新树中 `docs.children` 的 key 顺序与 `items` 一致，均为 `['b', 'c', 'a', 'd', 'notes']`。

迁移前（旧写法：把第 2、3 参当可见层下标）：

React：

```tsx
import { useState } from 'react'
import { FileManager } from '@expcat/tigercat-react/FileManager'
import {
  filterFileItems,
  navigateToFolder,
  sortFileItems,
  type FileItem
} from '@expcat/tigercat-core'

export const initialFiles: FileItem[] = [
  {
    key: 'docs',
    name: 'docs',
    type: 'folder',
    children: [
      { key: 'b', name: 'b.txt', type: 'file' },
      { key: 'a', name: 'a.txt', type: 'file' },
      { key: 'd', name: 'd.txt', type: 'file' },
      { key: 'c', name: 'c.txt', type: 'file' },
      { key: 'notes', name: 'notes.md', type: 'file' }
    ]
  }
]

// 与组件内一致的移动前可见层（searchText="txt", sortField="name", sortOrder="asc"）
export function visibleBeforeOf(files: FileItem[]): FileItem[] {
  const source = navigateToFolder(files, ['docs'])
  return sortFileItems(filterFileItems(source, 'txt'), 'name', 'asc')
}

// 旧回调逻辑：假定 fromIndex / toIndex 是移动前可见层下标
export function runLegacyVisible(files: FileItem[], fromIndex: number, toIndex: number) {
  const visibleBefore = visibleBeforeOf(files)
  return {
    fromIndex,
    toIndex,
    movedKey: visibleBefore[fromIndex]?.key,
    targetKey: visibleBefore[toIndex]?.key
  }
}

export default function App() {
  const [files, setFiles] = useState<FileItem[]>(initialFiles)
  const [last, setLast] = useState<unknown>(null)

  return (
    <>
      <FileManager
        files={files}
        currentPath={['docs']}
        searchText="txt"
        sortField="name"
        sortOrder="asc"
        draggable
        onReorder={(_items, fromIndex, toIndex) =>
          setLast(runLegacyVisible(files, fromIndex, toIndex))
        }
        onFilesChange={setFiles}
      />
      <output data-testid="last">{JSON.stringify(last)}</output>
    </>
  )
}
```

Vue：

```vue
<script lang="ts">
import type { FileItem } from '@expcat/tigercat-core'
import { filterFileItems, navigateToFolder, sortFileItems } from '@expcat/tigercat-core'

export const initialFiles: FileItem[] = [
  {
    key: 'docs',
    name: 'docs',
    type: 'folder',
    children: [
      { key: 'b', name: 'b.txt', type: 'file' },
      { key: 'a', name: 'a.txt', type: 'file' },
      { key: 'd', name: 'd.txt', type: 'file' },
      { key: 'c', name: 'c.txt', type: 'file' },
      { key: 'notes', name: 'notes.md', type: 'file' }
    ]
  }
]

export function visibleBeforeOf(files: FileItem[]): FileItem[] {
  const source = navigateToFolder(files, ['docs'])
  return sortFileItems(filterFileItems(source, 'txt'), 'name', 'asc')
}

export function runLegacyVisible(files: FileItem[], fromIndex: number, toIndex: number) {
  const visibleBefore = visibleBeforeOf(files)
  return {
    fromIndex,
    toIndex,
    movedKey: visibleBefore[fromIndex]?.key,
    targetKey: visibleBefore[toIndex]?.key
  }
}
</script>

<script setup lang="ts">
import { ref } from 'vue'
import { FileManager } from '@expcat/tigercat-vue/FileManager'
import type { FileItem } from '@expcat/tigercat-core'

const files = ref<FileItem[]>(initialFiles)
const last = ref<unknown>(null)

function onReorder(_items: FileItem[], fromIndex: number, toIndex: number) {
  last.value = runLegacyVisible(files.value, fromIndex, toIndex)
}
</script>

<template>
  <FileManager
    :files="files"
    :current-path="['docs']"
    search-text="txt"
    sort-field="name"
    sort-order="asc"
    draggable
    @reorder="onReorder"
    @update:files="files = $event" />
  <output data-testid="last">{{ JSON.stringify(last) }}</output>
</template>
```

迁移后（新写法：按移动前源层坐标取值；若仍需可见层下标则自行映射）：

React：

```tsx
import { useState } from 'react'
import { FileManager } from '@expcat/tigercat-react/FileManager'
import {
  filterFileItems,
  navigateToFolder,
  sortFileItems,
  type FileItem
} from '@expcat/tigercat-core'

export const initialFiles: FileItem[] = [
  {
    key: 'docs',
    name: 'docs',
    type: 'folder',
    children: [
      { key: 'b', name: 'b.txt', type: 'file' },
      { key: 'a', name: 'a.txt', type: 'file' },
      { key: 'd', name: 'd.txt', type: 'file' },
      { key: 'c', name: 'c.txt', type: 'file' },
      { key: 'notes', name: 'notes.md', type: 'file' }
    ]
  }
]

// 新版回调坐标系：fromIndex / toIndex 是移动前源层下标，items 是重排后的源层数组
export function runSourceOrder(
  files: FileItem[],
  items: FileItem[],
  fromIndex: number,
  toIndex: number
) {
  const sourceBefore = navigateToFolder(files, ['docs'])
  const movedKey = items[toIndex]?.key
  const targetKey = sourceBefore[toIndex]?.key
  return {
    fromIndex,
    toIndex,
    movedKey,
    targetKey,
    // 目标项在重排后 items 里的下标随方向变化（sourceFrom<sourceTo 时为 toIndex-1），按 key 查找最稳
    targetIndexInItems: items.findIndex((item) => item.key === targetKey),
    layerKeys: items.map((item) => item.key),
    sourceKeys: sourceBefore.map((item) => item.key)
  }
}

// 若业务仍需要旧版那种「移动前可见层下标」，用移动前源层 key 反查可见列表
export function runVisibleMapped(files: FileItem[], fromIndex: number, toIndex: number) {
  const sourceBefore = navigateToFolder(files, ['docs'])
  const visibleBefore = sortFileItems(filterFileItems(sourceBefore, 'txt'), 'name', 'asc')
  const fromKey = sourceBefore[fromIndex]?.key
  const toKey = sourceBefore[toIndex]?.key
  return {
    visibleFrom: visibleBefore.findIndex((item) => item.key === fromKey),
    visibleTo: visibleBefore.findIndex((item) => item.key === toKey),
    movedKey: fromKey,
    targetKey: toKey
  }
}

export default function App() {
  const [files, setFiles] = useState<FileItem[]>(initialFiles)
  const [last, setLast] = useState<unknown>(null)

  return (
    <>
      <FileManager
        files={files}
        currentPath={['docs']}
        searchText="txt"
        sortField="name"
        sortOrder="asc"
        draggable
        onReorder={(items, fromIndex, toIndex) => {
          // 同步读取当次移动前 files（随后 onFilesChange 才会更新 setFiles）
          setLast(runSourceOrder(files, items, fromIndex, toIndex))
        }}
        onFilesChange={setFiles}
      />
      <output data-testid="last">{JSON.stringify(last)}</output>
    </>
  )
}
```

Vue：

```vue
<script lang="ts">
import type { FileItem } from '@expcat/tigercat-core'
import { filterFileItems, navigateToFolder, sortFileItems } from '@expcat/tigercat-core'

export const initialFiles: FileItem[] = [
  {
    key: 'docs',
    name: 'docs',
    type: 'folder',
    children: [
      { key: 'b', name: 'b.txt', type: 'file' },
      { key: 'a', name: 'a.txt', type: 'file' },
      { key: 'd', name: 'd.txt', type: 'file' },
      { key: 'c', name: 'c.txt', type: 'file' },
      { key: 'notes', name: 'notes.md', type: 'file' }
    ]
  }
]

// 新版回调坐标系：fromIndex / toIndex 是移动前源层下标，items 是重排后的源层数组
export function runSourceOrder(
  files: FileItem[],
  items: FileItem[],
  fromIndex: number,
  toIndex: number
) {
  const sourceBefore = navigateToFolder(files, ['docs'])
  const movedKey = items[toIndex]?.key
  const targetKey = sourceBefore[toIndex]?.key
  return {
    fromIndex,
    toIndex,
    movedKey,
    targetKey,
    targetIndexInItems: items.findIndex((item) => item.key === targetKey),
    layerKeys: items.map((item) => item.key),
    sourceKeys: sourceBefore.map((item) => item.key)
  }
}

// 若业务仍需要旧版那种「移动前可见层下标」，用移动前源层 key 反查可见列表
export function runVisibleMapped(files: FileItem[], fromIndex: number, toIndex: number) {
  const sourceBefore = navigateToFolder(files, ['docs'])
  const visibleBefore = sortFileItems(filterFileItems(sourceBefore, 'txt'), 'name', 'asc')
  const fromKey = sourceBefore[fromIndex]?.key
  const toKey = sourceBefore[toIndex]?.key
  return {
    visibleFrom: visibleBefore.findIndex((item) => item.key === fromKey),
    visibleTo: visibleBefore.findIndex((item) => item.key === toKey),
    movedKey: fromKey,
    targetKey: toKey
  }
}
</script>

<script setup lang="ts">
import { ref } from 'vue'
import { FileManager } from '@expcat/tigercat-vue/FileManager'
import type { FileItem } from '@expcat/tigercat-core'

const files = ref<FileItem[]>(initialFiles)
const last = ref<unknown>(null)

function onReorder(items: FileItem[], fromIndex: number, toIndex: number) {
  // 注意：这里读取的是本次渲染闭包内的移动前 files.value（emit 触发时尚未应用 update:files）
  last.value = runSourceOrder(files.value, items, fromIndex, toIndex)
}
</script>

<template>
  <FileManager
    :files="files"
    :current-path="['docs']"
    search-text="txt"
    sort-field="name"
    sort-order="asc"
    draggable
    @reorder="onReorder"
    @update:files="files = $event" />
  <output data-testid="last">{{ JSON.stringify(last) }}</output>
</template>
```

注意：在受控用法里若父级把 `onReorder` 的结果延迟一拍（如下一次 tick）才处理，此时 `files` 可能已被紧随的 `onFilesChange` / `update:files` 更新为重排后的树；因此需要「移动前源层 `source[toIndex]`」时应在回调触发当次同步读取，或用 `items[toIndex]`（被拖项）加 `key` 在当次 `items` 中定位目标项。

### Affix / Anchor / BackTop / ScrollSpy 滚动根自动迁移时机与 getter 调用（O317，行为变更）

- **变化**　Affix、Anchor、BackTop、ScrollSpy 在每次组件自身更新提交后，按与挂载绑定相同的规则（含宿主 `from` 与 ScrollSpy 标题 origin）重新解析一次 `target` / `getContainer`，与当前**实际已绑定的根**比较：根身份变化才迁移到新根，并对称移除旧根的 `scroll` / `resize` 监听、取消待执行帧并停止旧观察器；根未变时不解绑、不重挂（同根连续更新 0 重绑）。此前在 `target` / `getContainer` 引用不变（例如传入稳定的 getter 函数）时，修改 getter 闭包返回值或让祖先 CSS `overflow` 随断点切换后，Vue 四组件在重渲染时仍监听旧根，React 只在 render 期解析出的 key 变化时迁移（Affix render 期未传 `from`、部分 ScrollSpy 场景 key 恒为 window 时也会漏迁）。同时，稳定 getter / `getContainer` 回调现在在每次组件更新提交后都会被调用一次用于根身份比对（原先 Vue 在仅改 `class` 或 `activeKey` 时可能完全不调用它）。Vue Anchor 省略容器挂在 overflow 祖先内时挂载后 `nextTick` 的一次重复重挂也一并消除。
- **不变的场景**　不触发组件自身更新时均不自主迁移：稳定 getter 返回值变化或祖先 CSS `overflow` 断点变化后，仅派发 `scroll` / `resize` 事件不会迁移监听目标；Vue 父组件重渲染但子组件的 props / attrs / slots 均未变化时，Vue 不会重渲染该子组件，因此同样不迁移。显式更新 `target` / `getContainer` / `items` / `links` / `offset` / `bounds` 引用、卸载清理、O158 跨文档归属规则、挂载单次绑定、SSR HTML 与 hydrate 行为均保持（挂载更严格地为单次绑定）。公开 props、事件签名、类型与包导出均未改变。
- **迁移**　若你的 getter 依赖外部状态或 CSS 断点、希望根变化后生效：
  1. 保持 getter 为无副作用的纯读取函数（不要在 getter 内调用 `setState` 或修改 Vue 响应式 ref，避免额外更新循环）。
  2. 在需要切换根时触发**组件自身**一次更新：直接给组件传一个新的 `target` / `getContainer` 函数引用，或给组件传一个会变化的 prop / `class`（Vue 传透传 attr 如 `:data-root-rev` 或 `:class` 也可）。仅改 Vue 外层父组件 state、但传给组件的所有 props / attrs / slots 完全不变，不足以触发 Vue 子组件更新。

Vue：

```vue
<script setup>
import { ref } from 'vue'
import { BackTop } from '@expcat/tigercat-vue/BackTop'

const outerA = document.getElementById('scroller-a')
const outerB = document.getElementById('scroller-b')
let current = outerA
const stableGetter = () => current
const rev = ref(0)

function switchRoot() {
  current = outerB
  // 让 BackTop 自身的 attrs 发生变化，触发一次组件更新；若仅改 rev 而不传给 BackTop，子组件不会更新
  rev.value++
}
</script>

<template>
  <!-- 方式 A：传变化的透传 attr，提交后自动迁移；方式 B：也可改成 :target="() => current" 传新 getter 引用 -->
  <BackTop :target="stableGetter" :data-root-rev="rev" />
  <button type="button" @click="switchRoot">切换滚动根</button>
</template>
```

React：

```tsx
import { useState } from 'react'
import { BackTop } from '@expcat/tigercat-react/BackTop'

let currentId = 'scroller-a'
const stableGetter = () => document.getElementById(currentId)

export function Example() {
  const [rev, setRev] = useState(0)
  const switchRoot = () => {
    currentId = 'scroller-b'
    setRev((n) => n + 1)
  }
  return (
    <>
      {/* target 引用不变：切换 currentId 后由 className 更新触发一次提交并自动迁移 */}
      <BackTop target={stableGetter} className={`root-rev-${rev}`} />
      <button type="button" onClick={switchRoot}>
        切换滚动根
      </button>
    </>
  )
}
```

### 手写 Core `syncMarqueeClones` 的轨道直接子节点结构（O165）

- **变化**　Core `syncMarqueeClones(track)` 只查找并同步 `track` 的直接子元素：直接 source 为首个同时带 `data-marquee-content` 且不带 `data-marquee-clone` 的直接子元素，直接 clone 为所有带 `data-marquee-clone` 的直接子元素。此前它用后代选择器查找任意深度的 source 与 clone，嵌套 Marquee 时外层会把内层 Marquee 根节点写进内层克隆并触发外层观察器自触发；但代价是若手写调用方把 `data-marquee-content`（source）或 `data-marquee-clone`（克隆节点）包在 `track` 的中间包装 `<div>` 等元素里，旧版会同步、新版不再初始化复制也不再随 source 更新同步（节点保持原内容）。公开 JSDoc 与 `skills/` 文档原本只描述把 live subtree 复制进 inert clones 并观察 source，未承诺支持中间包装层级。
- **不变的场景**　React、Vue 的 `<Marquee>` 组件内部轨道本来就是 `track` 直接挂一份直接 source 和 `repeat - 1` 份直接 clone，本次完全不受影响（嵌套 `<Marquee>` 反而修复了互相污染），组件 props、事件、ARIA 与样式均不变。手写轨道只要保持 source 与 clone 为 `track` 的直接子元素，行为（包括 `inert` / `aria-hidden`、克隆内去 `[id]`、首次同步复制、source 子树内文字/属性/节点变更同步、观察首次 source 节点与返回的断开函数）与之前完全一致。
- **迁移**　若你直接调用 Core 的 `syncMarqueeClones(track)` 且曾用中间包装层包裹 clone 或 source，去掉这层中间包装，让 source 与 clone 直接作为 `track` 的子元素即可（内层若还要嵌套自己的 `<Marquee>`，它自己的轨道由其组件自行维护）：

```js
import { syncMarqueeClones } from '@expcat/tigercat-core'

// 迁移前（clone 被包在中间包装 div 里时不再同步）：
// track.innerHTML = '<div data-marquee-content><button type="button">Live</button></div><div><div data-marquee-content data-marquee-clone inert aria-hidden="true"></div></div>'

// 迁移后：source 与 clone 都是 track 的直接子元素
const source = document.createElement('div')
source.setAttribute('data-marquee-content', '')
source.innerHTML = '<button type="button">Live</button>'
const clone = document.createElement('div')
clone.setAttribute('data-marquee-content', '')
clone.setAttribute('data-marquee-clone', '')
clone.setAttribute('inert', '')
clone.setAttribute('aria-hidden', 'true')
track.replaceChildren(source, clone)

const stop = syncMarqueeClones(track)
// 停止同步时调用：
// stop()
```

### Affix、Anchor、BackTop、ScrollSpy 跨文档滚动根解析（O158）

- **变化**　传入另一份文档的 `Window`、滚动 `Element`、`Document`（或返回它们的 getter）作为 `target` / `getContainer` 时，Affix、Anchor（含 AnchorLink 点击）、BackTop、ScrollSpy 与 Core `resolveScrollRoot` 不再回退到应用窗口，而是解析并监听该所属文档的窗口（`defaultView`）或元素；事件目标、`innerHeight`、`scrollY`、标题 ID 查找、`scrollTo` 与 history/hash 写入也按该所属窗口和文档执行。同源 iframe 内省略 `target` / `getContainer` 且宿主不在任何 overflow 祖先内时，窗口根回退到所属 iframe 的 `Window` 而非父窗口（宿主在 overflow 祖先内时仍解析到该祖先，不变）。
- **不变的场景**　同文档的根解析、非法 / 空字符串 selector、`null`、跨域不可访问 `Window` 回退全局窗口（新增一次 devWarn）与 SSR 语义不变；`ScrollRootInput` 类型与包级导出清单不变；`createWindowScrollRoot` 等 Core helper 仅追加可选参数，不传时行为同前。
- **迁移**　正常跨文档用法无需修改代码，升级到修复后的解析行为即可。若业务代码或测试此前依赖「传入 iframe 的 Window / Document / Element 会监听应用窗口」这一旧回退行为，或断言 `isSameScrollRoot` 把父窗口根与 iframe 窗口根判为相同（现返回 `false`），请更新预期为目标 iframe 的窗口或元素。字符串 selector 在提供 `from` 时会在 `from.ownerDocument` 中查找；跨文档根建议直接传 Element / Window / Document 或其 getter。另注意：宿主在文档 A 而 Affix 滚动根在 iframe 文档 B 时，受 CSS `position: fixed` 相对宿主文档视口定位的限制，Affix 不会固定到 B 的视口（监听与根解析仍在 B）。

### 具名 FormItem 中的 Rate 字段绑定与表单关联（O315）

- **变化**　在带 `name` 的 `FormItem` 内使用 `Rate` 且未显式传 `modelValue` / `value` 时，两端都读取并回写该字段值：显示取字段的有限数字或数字字符串（`''`、`null`、`undefined` 或非数字字符串归 `0`，不再使用 `defaultValue`），键盘或指针选择后写回表单字段并参与 change / blur 校验与提交。此前 Vue Rate 完全不消费 FormItem 上下文，具名 FormItem 内仍是内部非受控状态（初值为 `defaultValue` 或 0），交互只发 `update:modelValue` 与 `change` 而不写字段。同时两端补齐（React 为新增，Vue 随本次一并接入）FormItem 表单关联：滑块 `id` 取 FormItem 控件 id 使 `label[for]` 可点击聚焦并建立 `aria-labelledby` 关联（有 `aria-labelledby` 时不再重复输出默认 `aria-label`）、`aria-describedby` 合并 `extra` 描述与校验错误文案、`required` 输出 `aria-required="true"`、FormItem 或 Form 的 `disabled` 使滑块 `aria-disabled="true"`、`tabindex="-1"` 并锁定键盘与指针改值、失焦触发字段 blur 校验（先调用调用方自己的 `onBlur`）。`status` 与 `shakeTrigger` 仍不接入。
- **不变的场景**　独立 `Rate`、`defaultValue` 非受控用法、显式 `value` / `modelValue`（含 `null`）的显示优先级均不变。无 `name` 的 `FormItem` 内 `Rate` 同样不读写字段值（其 label、描述、required、disabled 与上下文 `onBlur` 关联随后已由同一破坏性版本的 O320 补齐，见下方「无 name 的 FormItem 中 Rate 的关联行为（O320）」一节）。公开 props、事件签名与 O298 的受控去重（父级拒绝 0.5 时 R、R、L 只发 `[0.5, 0.5]`）不变。
- **迁移**　如果业务依赖旧版 Vue 具名 FormItem 内 Rate「不随字段初始化、只维护自己的内部评分」的非受控行为，请显式传 `v-model` / `modelValue`（React 传 `value`）自行管理显示值，或者去掉外层 `FormItem` 的 `name`。如果依赖旧版具名内 Vue Rate 不回写表单、提交值保持初始值，或测试断言具名内初值恒为 0、提交值不含 Rate 交互结果、报错时滑块 `aria-describedby` 不含错误 id，请更新测试预期或改用显式受控值 / 去掉 `name`。具名 FormItem 内显式传了 `modelValue` / `value` 时显示仍优先跟显式值（如 `value={2}` 字段为 3 时仍显示 2 颗星），但用户交互提交的提议值现在也会写入表单字段（与 Slider 一致），不需要写字段时请去掉 `name`。

Vue：

```vue
<!-- 随字段 score 显示与回写（推荐） -->
<FormItem name="score" label="Score" required>
  <Rate />
</FormItem>

<!-- 仍需保留组件自己的内部值、不读写字段：显式 v-model 或去掉 name -->
<FormItem label="内部评分展示">
  <Rate v-model="localScore" :default-value="2" />
</FormItem>
```

React：

```tsx
// 随字段 score 显示并回写（label / extra / required / disabled 自动关联；blur 校验需有 name）
<FormItem name="score" label="Score" required rules={[{ required: true }]}>
  <Rate />
</FormItem>

// 仍需由外部自行管理值：显式传 value（显示优先），或去掉 FormItem 的 name 完全脱离字段绑定
<FormItem label="内部评分展示">
  <Rate value={localScore} onChange={setLocalScore} />
</FormItem>
```

### 无 name 的 FormItem 中 Rate 的关联行为（O320）

- **变化**　进入下一破坏性版本的公开行为调整：两端 `Rate` 在**不带 `name`** 的 `FormItem` 内，不再以 `name` 为条件，直接关联外层 FormItem（含 Form）的表单上下文——滑块 `id` 取 FormItem 控件 id，使 `label[for]` 指向它并建立 label 点击聚焦；有 `aria-labelledby` 时（含自动取的 label id）不再重复输出默认 `aria-label="Rating"`；`aria-describedby` 在显式值之后合并 `extra` 描述 id；FormItem `required` 时输出 `aria-required="true"`；FormItem 或 Form 的 `disabled` 使滑块 `aria-disabled="true"`、`tabindex="-1"` 并锁定键盘与指针改值；失焦时先调调用方自己的 `onBlur` 再调上下文的 `onBlur`。此前只有带 `name` 的 FormItem 会接这些关联：无 `name` 时滑块 `id` 缺省、`aria-labelledby` 缺省（保留默认 `aria-label`）、`aria-describedby` 与 `aria-required` 缺省，且禁用 FormItem / Form 下 `tabindex="0"`、键盘与点击仍可改值。
- **字段值仍不读写（与 Slider 同规则）**　字段值的读取与 `onChange` 回写**仍只在带 `name` 的 FormItem 中发生**。无 `name` 的 FormItem 内 Rate 仍使用组件内部状态（含 `defaultValue`）或显式 `value` / `modelValue`，交互触发自身 `change` / `update:modelValue` 但不写表单模型、不触发 Form 级 `onChange`、不进 `FormData`。无 `name` 的 Slider 同为「关联上下文属性、不读写字段值」，两者关联行为已一致（注：Slider 自身契约不输出 `aria-required`）。另请注意：**无 `name` 时 FormItem 自身仍不执行字段级失焦校验、不显示必填错误文案**——两端 `FormItem` 的 `handleBlur` 有 `if (name && ctx)` 守卫，本任务未改 FormItem，实测无 `name` 的 Rate 与 Slider 失焦均不出现错误文案（需要字段级 blur 校验请给 FormItem 传 `name`）。
- **不变的场景**　独立 `Rate`（不在 `FormItem` 内）的渲染 HTML 与行为不变；带 `name` 的 FormItem 内 Rate 行为与 O298 / O315 一致；显式 `id`、`aria-labelledby`、`aria-describedby`（显式值在前、合并上下文描述 id）、`aria-required`（含 `false`）仍优先覆盖上下文。注意 `disabled` 与 Slider 一样是 OR 合并（`disabled || formItemControl.disabled`）：显式传 `disabled={false}` 不能解除外层禁用 FormItem / Form 的禁用。`status` 与 `shakeTrigger` 仍不接，公开 props、事件签名与包入口不变。
- **迁移**　常规需要关联 label / 描述 / required / disabled 的用法无需修改，升级后自动生效。若业务依赖旧版「无 `name` FormItem 内的 Rate 在 `disabled` 下仍可编辑」，请把 Rate 移出会传导 `disabled` 的 FormItem / Form（或在不禁用的容器内单独渲染；仅给 Rate 传 `disabled={false}` 无法覆盖外层禁用）。若依赖旧版保留默认 `aria-label="Rating"` 而不读 FormItem label，请给 Rate 显式传 `aria-label`（显式非空 `aria-labelledby` 同理优先）；若不希望关联 FormItem 的 label / required / extra，请去掉 FormItem 上对应的 `label` / `required` / `extra`，或去掉外层 `FormItem` 改用普通容器加 label。若测试断言无 `name` FormItem 内 Rate 的 `id` 为空、`aria-describedby` 不含 extra id、`aria-required` 缺省或禁用态 `tabindex="0"`，请同步更新预期。

### TagsInput 粘贴候选全部被拒且无末尾文本时的输入框内容（O314）

- **变化**　双端 `TagsInput` 粘贴的候选全部被拒（重复、`max` 已满或 `beforeAdd` 返回 `false`）且剪贴板没有末尾未完成文本时，输入框由清空改为保留最后一个被拒候选、光标在末尾，与逐字输入一致。例如已有标签 `a` 时粘贴 `a,`，输入框由 `''`（光标 0）变为 `'a'`（光标 1）；已有 `['a','b']` 时粘贴 `a,b,` 由 `''` 变为 `'b'`。公开 API、props、事件签名与 Core `commitTagCandidates` 返回值均未变。
- **不变的场景**　剪贴板有末尾未完成文本时仍保留该文本（如粘贴 `a,tail` 仍为 `'tail'`、粘贴 `a,b` 仍为 `'b'`）；部分有候选添加成功时仍保留末尾文本；只粘贴分隔符、纯文本无候选、逐字输入、Enter 提交、`addOnBlur`、拒绝提示文案以及 `onChange` / `update:modelValue` 与 `add` 的次数和参数均不变。
- **迁移**　无需调整常规用法。若测试断言依赖旧行为「粘贴全拒后输入框必为空串」，请把预期改为最后一个被拒候选（如 `'a'`）。若自动化脚本依赖输入框保持空串再继续输入，请在粘贴完成后的下一帧聚焦输入框并全选删除（触发原生 `input` 事件以同步组件内部状态），不要假定全拒粘贴后输入框为空。

### 受控 React Mentions 同步接受后的光标位置（O302）

- **变化**　受控 React `Mentions`（传了 `value`，或在带 `name` 的 `FormItem` 内使用）在父级**同步接受**提及插入并把新文本写回时，光标从「跳到正文末尾」改为「停在刚插入的提及之后」，与 Vue `Mentions` 一致。例如受控正文 `hello @a tail`、光标在 `@a` 后（位置 8）选择 `beta` 后，DOM 文本都是 `hello @beta  tail`，光标由 `[17,17]` 变为 `[12,12]`；正文开头、中间、其他前缀与指针点击选择同理。后续在该光标位置继续输入会紧接着刚插入的提及进行。
- **不变的场景**　父级拒绝更新时仍保留原正文与原选区；延迟回写 `value`（如稍后异步 `setState`）时不恢复旧光标，光标仍与之前一样落在回写文本末尾；非受控（`defaultValue`）的插入光标恢复、清空按钮、外部主动更新 `value`、只读与禁用、`change` / `select` 事件次序与 payload、原生表单提交值均不变。父级拒绝且不重渲染时重复提交同一提案，事件通知次数与之前一致（每次都会发出 `change` 与 `select`，与 Vue 一致）。
- **迁移**　如果你的业务依赖了旧行为「同步接受后光标停在正文末尾」（例如依赖用户紧接着在末尾输入后缀文本），需要自行在受控值回写完成后把光标移到末尾；若不依赖旧位置则无需调整。

React：

```tsx
const ref = useRef<HTMLTextAreaElement>(null)
const [value, setValue] = useState('hello @a tail')
// 仅在确有需要把光标放到正文末尾时，在受控 value 回写后的布局 effect 中显式设置：
useLayoutEffect(() => {
  const el = ref.current
  if (el && document.activeElement === el) {
    el.setSelectionRange(el.value.length, el.value.length)
  }
}, [value])

<Mentions ref={ref} value={value} onChange={setValue} options={options} />
```

### 受控 React MaskInput 同步接受后的光标位置（O301）

- **变化**　受控 React `MaskInput`（传了 `value`，或在带 `name` 的 `FormItem` 内使用）在父级**同步接受**编辑并把新值写回时，光标从「跳到格式化字符串末尾」改为「停在本次格式化结果的目标位置」，与 Vue `MaskInput` 一致。例如 `value="12/34"`、`mask="##/##"`、选中 `[1,3]` 粘贴 `9` 后，DOM 文本都是 `19/34`，光标由 `[5,5]` 变为 `[3,3]`；选区替换、中间插入、删除及连续输入同理。因光标位置修正，连续第二次输入、删除或退格会作用在正确光标处，后续显示文本与表单值随之与 Vue 一致（如 `12/34/56` 选中 `[1,4]` 连续输入 `8`、`7` 由 `18/47` 变为 `18/74`）。
- **不变的场景**　父级拒绝更新时仍保留原值与原选区；延迟一拍或更晚回写 `value` 时不恢复旧光标（光标与之前一样停在末尾）；非受控（`defaultValue`）、外部主动更新 `value`、只读与禁用、单次编辑的 `onChange` / `onComplete` 次数与 payload、隐藏 input 与原生表单提交值均不变。两处细节也与 Vue 对齐：同值粘贴（结果掩码串等于当前显示串，不触发 `onChange`）时光标移到格式化位置；合成 `compositionend` 时光标取本次掩码计算的目标位置。另在父级拒绝且完全不重渲染时连续提交完全相同的提案，改后每次都会发出 `onChange`（与 Vue 一致），旧版内部去重可能只发第一次。
- **迁移**　如果你的受控逻辑依赖了「同步接受后光标总在末尾」这一旧行为（例如紧接着在末尾继续输入下一个字符，或手动读取光标位置拼接字符串），请改为按格式化结果的位置处理；若业务确实需要把光标放到末尾或其他位置，请在受控状态更新后用 ref 显式调用 `input.setSelectionRange(pos, pos)`。注意遮罩输入的 `value` 支持传入 raw 数字字符串（如 `"1234"`）或带掩码字符串（如 `"12/34"`），两种写法的光标行为一致。

React：

```tsx
const inputRef = useRef<HTMLInputElement>(null)
// 若必须在同步接受后强制把光标放到末尾（长度按实际格式化字符串计算）：
// 在受控 value 更新后的 useLayoutEffect 中执行
inputRef.current?.setSelectionRange(inputRef.current.value.length, inputRef.current.value.length)
```

### 具名 FormItem 中的 Select 区分 null 与空串（O300）

- **变化**　在带 `name` 的 `FormItem` 内使用单选 `Select` 且未显式传 `modelValue` / `value` 时，Select 现在读取原始字段值：字段为 `null` 时显示占位符（表示未选择），即使选项里有 `value: ''` 也不会选中它；字段为 `''` 时仍正常选中 `value: ''` 的选项。此前 FormItem 会把 `null` 经 `?? ''` 转成空串再传给 Select，导致 `null` 与 `''` 都选中空串项。
- **不变的部分**　字段值为 `undefined`（未设置字段）时仍回退到原有路径，行为与之前一致；数字 `0`、字符串 `'null'`、多选（`''` 仍按既有约定归为 `[]`）、无 `name` 的 FormItem、独立 Select 与显式 `modelValue` / `value` 优先级均不变。原生表单序列化不变：字段为 `null` 时 Select 的隐藏 input 值与 `FormData` 中对应项仍为 `''`（如 `[['choice', '']]`），但 Form 模型与提交回调 `values` 中该字段保持 `null`（或 `''`）。`null` 状态下该字段的 SSR HTML 由渲染空串选项选中态改为渲染占位符，`''` 与有值时 SSR HTML 不变，hydrate 无警告。
- **迁移**　如果业务需要用空串选项表示一个有效选择，请把字段的初始值、接口默认值和 reset 目标值显式设为 `''`，不要依赖 `null` 去选中它；希望表示「未选择」时继续使用 `null`。

Vue：

```diff
 const form = reactive({
-  choice: null as string | null // 旧版会误选中 value: '' 的选项
+  choice: '' as string // 需要选中空串选项时显式给 ''
 })
// 只想表示未选择时保持：
// const form = reactive({ choice: null as string | null })
```

React：

```diff
-const [values, setValues] = useState({ choice: null as string | null })
+const [values, setValues] = useState({ choice: '' as string }) // 选中空串项；未选择用 null
```

### React Rate 受控去重基准与具名 FormItem 绑定（O298）

- **变化（受控去重基准）**　React `Rate` 在受控状态下，提交边界改为与**当前接受的外部值**按原值 `Object.is` 比较去重，不再由共享 `useControlledState` 按上一次提案去重。父级拒绝更新（保持 `value` 不变且不重渲染）时：
  - 未被接受的不同提案现在可以再次发出。例如 `<Rate value={0} allowHalf />` 下连续按 ArrowRight、ArrowRight，两次各发出一次 `onChange(0.5)`（累计 `[0.5, 0.5]`），第三次按 ArrowLeft 提案为 `0`，等于当前接受值 `0`，不再补发 `onChange(0)`（基点同一序列累计为 `[0.5, 0]`）。三步的 `aria-valuenow` 始终为 `'0'`。
  - 键盘和指针共用同一提交边界。父级拒绝时连续点击同一个未被接受的半星或整星位置，现在每次都会发出提案，而基点第二次起会被内部 ref 吞掉。
  - 比较的是外部传入的 `value` **原值**，不是按 `count`/`step` 归一化后的显示值。例如 `value={4.9}`、非半星（`step=1`）且父级拒绝更新时，显示（`aria-valuenow`）因归一化已经是 `5`，但提案 `5` 不等于原值 `4.9`，每次按 End 都会发出一次 `onChange(5)`（累计 `[5, 5]`；基点第二次按 End 不发出）。
- **FormItem 变化（新增的表单绑定）**　在 `<FormItem name="score">...</FormItem>` 内使用 React `Rate`：
  - **之前**：React `Rate` 不消费 FormItem 上下文，表现为非受控组件——显示 `defaultValue`（默认 `0`），不读取也不回写表单字段，交互时 `Form onChange` 不触发，外部把字段值改为 `3` 时 `Rate` 也不跟随。
  - **现在**：未显式传 `value` 时，`Rate` 读取 FormItem 字段值（有限数字或可解析为有限数字的字符串，空值或非数字按 `0` 处理）并显示它；交互时同时调用 `Rate` 的 `onChange` 和 FormItem 的字段更新（更新 Form 模型并触发 `change` 规则校验），去重同样按当前字段接受值执行。
  - **显式 `value` 优先**：同时传入 `value` 与具名 `FormItem` 时，显示与去重以显式 `value` 为准（优先于字段值），但交互仍会调用 FormItem 的字段更新回调并触发 `change` 校验，这与 Slider、InputNumber 的既有模式一致。如果不希望 Form 字段被更新，不要把显式 `value` 的 `Rate` 放在具名 `FormItem` 内。
  - **接线边界与父级拒绝方式**：本次只接入了字段的 `name`、`value` 与 `onChange`；`id`、label `for` 关联、FormItem `disabled`、`status`、`aria-describedby` 和 `onBlur` 校验触发尚未接入（需要 blur 校验时请在 FormItem 规则中配置相应的 change 触发，或在外层处理）。另外，Form 引擎在交互发生时会先更新内部模型再发出 `onChange`；父级若要拒绝更新，需在 `Form onChange` 中把拒绝后的值回写到受控的 `value` prop（形成新的模型引用且与内部模型不同），Form 才会用 `replaceValues` 覆盖内部模型并让 `Rate` 显示回到拒绝值，这与 Form 其他受控字段的行为一致。
- **迁移**　
  - `onChange` 处理需按值幂等：父级拒绝更新时，同一个未被接受的值可能被连续多次发出。不要在 `onChange` 中做依赖「每次按键恰好一次回调」的非幂等副作用（如自增计数、累加日志或触发一次弹窗）。原先依赖「被拒绝的提案会被内部 ref 记住从而抑制第二次重复提案」或依赖「按方向键回到原值时会补发一次当前值回调」的代码需要移除或改写（例如改为按 `onKeyDown` 监听显式按键意图，或用按钮显式触发保存）。
  - 外部受控 `value` 尽量传 `step` 的整数倍；若传入 `4.9` 这类非步长整数倍的原值且不希望重复发出归一化提案，请在传入前先自行取整到 `step`。
  - 希望 `Rate` 继续作为非受控组件（用 `defaultValue` 自管状态、不读写 Form 模型）时，把外层 `FormItem` 的 `name` 去掉（例如 `<FormItem label="评分"><Rate defaultValue={2} /></FormItem>`）。无 `name` 的 FormItem 行为与之前完全一致。

### Select 混排分组的选项归属（O090）

- **变化**　混排数据里组之后的普通选项（以及 creatable 行）不再被归入前一组的 `role=group`，而是直接挂在 listbox（或虚拟列表窗口容器）下；label 相同的同名组也按来源组身份保持为各自独立的 `role=group`。公开 Core 函数 `selectRowGroupLabel` 与 `buildSelectListRows` 的签名和语义不变。
- **迁移**　混排数据里组之后的普通选项不再被归入前一组的 `role=group`（这是可观察的无障碍结构变化），依赖旧结构的调用方（如按 `.group > option` 或固定 `role=group` 数量查询 DOM / 写快照的选择器）需要调整为直接从 listbox 下查询无组选项；正常通过 props 与键盘交互使用 `<Select>` 的代码无需改动。

### 分组虚拟 Select 行高模型与虚拟列表吸顶组头（O089）

- **变化**　Core 的 `SELECT_VIRTUAL_GROUP_HEIGHT`（sm / md / lg）统一为 **32**（与组头 class `py-2 text-xs` 的实际渲染高度一致，原 sm / md 为 24 / 28）。`getSelectVirtualWindow` 对含分组列表返回的 `offsetTop` 与 `totalHeight` 现按 32px 组头计算（例如 60 组 md 打开态的 `totalHeight` 由 **4080px** 变为 **4320px**），无组列表返回值不变；`getSelectActiveAlignScrollTop` 未改，`shouldVirtualizeSelectList` 因模型总高增大在临界 `listHeight`（sm 336–383、md 408–431）会更早返回 `true`。两端分组虚拟 Select 打开态的 SSR HTML 中，总高度占位 `height`（`totalHeight`）以及部分尺寸（如 sm）的切片结束边界随之变化；切片元素在 SSR 与客户端首帧仍输出 `transform: translateY(...)`，挂载后切换为 `position: relative; top`。组件内部改用实际可变行高对齐并在含分组列表做最小可见修正，同时修复了外层 `transform` 导致 sticky 组头失效的问题。
- **影响**　直接调用公开 `getSelectVirtualWindow` 计算分组虚拟布局偏移或占位高度的外部代码，拿到的分组 `offsetTop` / `totalHeight` 会比旧版大（差额来自每个组头模型高度差 8px 或 4px）；`shouldVirtualizeSelectList` 在 sm / md 临界 `listHeight` 的返回由 `false` 变 `true`。渲染结果层面，虚拟 Select 的 sticky 组头现在在滚动容器内正常吸顶，不再随切片 `transform` 被限制在单个切片底部并下移遮挡选项；键盘和打开定位后活动项落在视窗内且不被组头遮挡。无组列表的虚拟窗口、对齐与 DOM 不变。
- **迁移**　若你的代码直接调用 `getSelectVirtualWindow` 对分组列表自行定位或计算总高，按 **32px** 组头高度重算行偏移与容器高度（或直接改用返回值中的 `offsetTop` / `totalHeight`，不要自行叠加旧的 24 / 28px 组头常量）；若依赖了分组虚拟 Select 打开态 SSR HTML 中特定的 `totalHeight` 像素值或 sm 窗口末尾多出的那一行选项，更新快照断言。正常通过两端 `<Select>` 组件使用的场景无需改动业务代码。

### Pagination 省略号跳页输入框统一为 `type="text"` 并在提交后清空（O351，可观察 DOM / 可访问角色变更）

- **变化**　开启 `ellipsisJump` 时，省略号旁的跳页 `<input>` 两端统一输出 `type="text"` 与 `inputmode="numeric"`，隐式 ARIA 角色同为 `textbox`。其中 **Vue** 由原先的 `type="number"`（隐式角色 `spinbutton`）改为 `type="text"`（隐式角色 `textbox`），浏览器不再对该输入框做 `type=number` 的 value 消毒；**React** 原先缺省 `type` 属性（`input.type` 已为 `text`），现补上显式 `type="text"` 与 `inputMode="numeric"`，`type` 属性由无变为 `"text"`。按 Enter 提交时（两端均显式检查 `disabled`）：只要 `clampPaginationJump(value, totalPages)` 返回非 `null`（`parseInt(value, 10)` 能解析出整数前缀，再夹紧到 `[1, totalPages]`，且 `totalPages > 0`），就执行提交逻辑并把该输入框 DOM `value` 清空为 `''`。**注意：同页有效页码（如当前第 5 页输入 `'5'`，或当前第 20 页输入 `'999'` 夹紧回第 20 页）也会清空输入框**——此时内部 `handlePageChange` 因页码未变提前返回、不触发 `onChange` / `update:current` / `change` 事件，但 `input.value` 仍被置为 `''`；输入无法解析出数字前缀（`clampPaginationJump` 返回 `null`，如 `''`、`'abc'`、全角 `'１２'`、`'-abc'`）或组件 `disabled` 时则不跳页、不清空并保留输入。由于输入框是非受控的，用户主动清空后提交、或受控 `current` 未随事件回写导致停在原页但 `clampPaginationJump` 非 `null` 时，输入框同样会被清空。
- **跳页结果对齐**　原先 Vue `type="number"` 消毒与两端 `parseInt(value, 10)` 叠加造成的跨端分歧已消除：`'1e'`、`'1e+'` 两端均跳第 1 页且清空；`'0x10'` 两端均按前缀 `0` 夹紧跳第 1 页且清空（基点 Vue 被消毒为 `'010'` 跳第 10 页）；全角 `'１２'` 与 `'abc'` 两端均不跳页并保留原输入（基点 Vue 对 `'１２'` 跳第 12 页、对 `'abc'` 消毒成空串且不保留原文）。有效跳页提交后不再因省略号 wrapper key 或节点复用残留旧文本（基点实测第 5 页输 `'8'` 到第 8 页后两端原 input 残留 `'8'`，第 5 页输 `'999'` 到第 20 页时 Vue 与 List 内嵌 Pagination 的 React/Vue 残留 `'999'`，同页输 `'5'` 两端均残留 `'5'`，改后全部清空为 `''`）。
- **不变的场景**　`ellipsisJump` 未传或为 `false`、`simple: true`、页数过少不渲染省略号跳页入口的分支，SSR HTML 与客户端初始 DOM 与基点逐字节一致；`aria-label`（默认 `enUS` 下为 `'Go to page'`，随 locale `pagination.jumpToPageAriaLabel` 变化）、`class="w-12"`、`disabled` 属性、点击省略号 `...` 按钮聚焦相邻输入框、`showQuickJumper` 末尾快速跳页输入框（仍为 `type="text" inputmode="numeric"`）以及分页焦点迁移策略（`focusIntent` 与 V-C19-03 既有落点）均未改变。公开 props、事件与类型签名未变。
- **迁移**：通过 `onChange` / `v-model:current` / `update:current` 接收翻页的常规业务代码无需修改。若测试、自动化脚本或自定义样式依赖 Vue 旧版省略号输入框的 `spinbutton` 角色、`type="number"` 选择器或字符消毒行为，请改为 `textbox` 角色或 label / 属性选择器定位，且不要依赖提交后输入框保留已提交文本：

Vue：

```ts
import { fireEvent, render, screen } from '@testing-library/vue'
import { Pagination } from '@expcat/tigercat-vue/Pagination'

// 旧写法（仅适配旧 Vue type="number"）：screen.getAllByRole('spinbutton', { name: 'Go to page' })
// 新写法（两端通用）：getAllByRole('textbox', { name: 'Go to page' })
async function verifyVueEllipsisJump() {
  const view = render(Pagination, {
    props: { defaultCurrent: 5, total: 200, pageSize: 10, ellipsisJump: true }
  })

  const input = screen.getAllByRole('textbox', { name: 'Go to page' })[0] as HTMLInputElement
  // 也可按属性定位：document.querySelector('nav input[aria-label="Go to page"][inputmode="numeric"]')
  const bySelector = document.querySelector(
    'nav input[aria-label="Go to page"][inputmode="numeric"]'
  ) as HTMLInputElement | null
  if (
    bySelector !== input ||
    input.type !== 'text' ||
    input.getAttribute('inputmode') !== 'numeric'
  ) {
    throw new Error('expected text input with numeric inputmode')
  }

  // '1e' 现可完整输入并按前缀跳第 1 页，提交后输入框清空
  await fireEvent.update(input, '1e')
  await fireEvent.keyDown(input, { key: 'Enter' })
  if (input.value !== '') throw new Error('expected cleared input after page 1 jump')

  // 全角数字不再被当作 12 跳页，原值保留
  await fireEvent.update(input, '１２')
  await fireEvent.keyDown(input, { key: 'Enter' })
  if (input.value !== '１２') throw new Error('expected fullwidth input preserved')

  // 同页有效页码（当前第 1 页输入 '1'）不触发翻页，但输入框同样清空
  await fireEvent.update(input, '1')
  await fireEvent.keyDown(input, { key: 'Enter' })
  if (input.value !== '') throw new Error('expected cleared input after same-page submit')

  view.unmount()
}

await verifyVueEllipsisJump()
```

React：

```tsx
import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { Pagination } from '@expcat/tigercat-react/Pagination'

// 若自动化脚本原先混用 spinbutton / textbox 定位 Vue 与 React，现可统一用 textbox：
// document.querySelectorAll('nav input[aria-label="Go to page"]') 也仍适用
export function checkEllipsisJumpInput() {
  const pages: number[] = []
  const view = render(
    <Pagination
      defaultCurrent={5}
      total={200}
      pageSize={10}
      ellipsisJump
      showQuickJumper
      onChange={(next) => pages.push(next)}
    />
  )

  const input = screen.getAllByRole('textbox', { name: 'Go to page' })[0] as HTMLInputElement
  if (input.getAttribute('type') !== 'text' || input.getAttribute('inputmode') !== 'numeric') {
    throw new Error('expected explicit type=text and inputmode=numeric')
  }

  fireEvent.change(input, { target: { value: '0x10' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  // '0x10' 按 parseInt 前缀解析为 0 并夹紧到第 1 页，输入框清空
  if (pages.join(',') !== '1' || input.value !== '') {
    throw new Error('unexpected 0x10 jump result')
  }

  const ellipsisInputs = document.querySelectorAll('nav input[aria-label="Go to page"]')
  if (ellipsisInputs.length === 0) throw new Error('expected ellipsis jump inputs in nav')

  // 末尾 showQuickJumper 输入框不受本项影响，仍为 textbox
  const quickJumper = screen.getByLabelText('Go to') as HTMLInputElement
  if (quickJumper === input || quickJumper.type !== 'text') {
    throw new Error('quick jumper should remain a separate text input')
  }

  view.unmount()
  return pages
}

const pages = checkEllipsisJumpInput()
if (pages.join(',') !== '1') throw new Error('expected one page-change callback')
```

### D001 未编号的公开名

Core 根入口移除了 `logicalEdge`。Vue 和 React 应用都可在使用固定列的位置直接计算逻辑边。

```diff
- import { logicalEdge } from '@expcat/tigercat-core'
- const edge = logicalEdge(fixed)
+ const edge = fixed === 'start' ? 'inline-start' : 'inline-end'
```

参数类型仍可用 `TableFixedPosition`。仅 `'start'` 对应起始边。

### D001 K01-F01 渲染值判定工具

Core 根入口移除了 `isPlainDataRecord` 和 `textFromUnknown`。需要保留原判定规则的应用可把两个函数放进本地模块。

```diff
- import { isPlainDataRecord, textFromUnknown } from '@expcat/tigercat-core'
+ import { isPlainDataRecord, textFromUnknown } from './render-value'
```

在 `render-value.ts` 中保留原型、当前窗口的 DOM 元素和两端虚拟节点的判断。文本转换保留空串和 bigint，非有限数字返回 `undefined`。

```ts
export function isPlainDataRecord(value: unknown): boolean {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return false
  if (typeof Element !== 'undefined' && value instanceof Element) return false
  const record = value as Record<string, unknown>
  if (typeof record.$$typeof === 'symbol' || record.__v_isVNode === true) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

export function textFromUnknown(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value === 'bigint') return String(value)
  return undefined
}
```

### D001 K01-F02 ImageGroup 图片地址映射

Core 根入口移除了 `getImageGroupSrcs`。直接从图片项提取地址即可。

```diff
- import { getImageGroupSrcs } from '@expcat/tigercat-core'
- const srcs = getImageGroupSrcs(items)
+ const srcs = items.map(({ src }) => src)
```

可继续使用 `readonly ImageGroupItem[]`。映射保留原顺序和重复地址，即使输入为空也会返回新数组。

### D001 K02-F09 行内主题颜色读写

Core 根入口移除了 `setThemeColors` 和 `getThemeColor`。在原宿主上写入行内变量，再从同一元素读取计算值。未传宿主时，在浏览器里使用文档根元素。

```diff
- import { setThemeColors, getThemeColor } from '@expcat/tigercat-core'
- setThemeColors({ primary: color }, host)
- const primary = getThemeColor('primary', host)
+ import { devWarn, isBrowser, setCssVarsCached, THEME_CSS_VARS } from '@expcat/tigercat-core'
+ const el = host || (isBrowser() ? document.documentElement : null)
+ if (el) {
+   setCssVarsCached(el, { [THEME_CSS_VARS.primary]: color })
+ } else {
+   devWarn(
+     'setThemeColors.ssr',
+     'Cannot set theme colors: document is not available (SSR environment or non-browser context)'
+   )
+ }
+ const primary = el
+   ? getComputedStyle(el).getPropertyValue(THEME_CSS_VARS.primary).trim() || undefined
+   : undefined
```

只读取时无需告警。SSR 无宿主时写入会跳过，保留上面的 `devWarn` 可沿用开发环境的去重告警。原来省略 `host` 的调用可直接用 `isBrowser() ? document.documentElement : null`。

批量写入时，在上面的 `if (el)` 内先映射变量名，再一次写入。空值不会清除旧颜色，值校验和缓存仍由 `setCssVarsCached` 负责。

```ts
const vars: Record<string, string> = {}
for (const [key, value] of Object.entries(colors)) {
  const name = THEME_CSS_VARS[key as keyof typeof THEME_CSS_VARS]
  if (name && value) vars[name] = value
}
setCssVarsCached(el, vars)
```

### D001 K02-F10 按组件名选择过渡

Core 根入口移除了 `getComponentTransition` 和 `componentTransitionMap`。固定名称可直接指定过渡类型，`getTransitionClasses` 接收字符串时仍返回共享的预设对象。

```diff
- import { getComponentTransition, componentTransitionMap } from '@expcat/tigercat-core'
- const modal = getComponentTransition('Modal')
- const dropdown = getComponentTransition('Dropdown')
- const type = componentTransitionMap.Dropdown
+ import { getTransitionClasses } from '@expcat/tigercat-core'
+ const modal = getTransitionClasses('fade')
+ const dropdown = getTransitionClasses('scale')
+ const type = 'scale'
```

按名称动态查询或修改映射的应用，应让所有读写方共同导入同一份本地表。新表与旧表的对象引用不同，修改不会互通，固定字符串也不会跟随改写。直接查表时缺少的键返回 `undefined`，取过渡类时才回落到 `fade`。

```ts
import { getTransitionClasses, type TransitionType } from '@expcat/tigercat-core'

export const transitions: Record<string, TransitionType> = {
  Modal: 'fade',
  Drawer: 'slide-right',
  Collapse: 'collapse',
  Dropdown: 'scale',
  Tooltip: 'scale',
  Popover: 'scale',
  Popconfirm: 'scale',
  Message: 'slide-down',
  Notification: 'slide-right'
}
export const transitionFor = (name: string) => getTransitionClasses(transitions[name] || 'fade')
```

与旧表一样，普通对象的继承键（如 `constructor`）不会触发缺键回退。若要让这些名字也使用 `fade`，应用需显式检查自有属性。

### D001 K05-F09 Core 根入口的七个焦点和浮层函数

`@expcat/tigercat-core` 根入口移除了以下七个函数。Vue 和 React 应用使用相同的迁移方式。相关类型仍可从根入口导入。请同时更新具名导入、命名空间访问和引用旧函数的 `typeof`。

**菜单焦点、浮层 ID 和选项索引**

```diff
- import { focusLastMenuItem, createFloatingIdFactory, getCyclicIndex } from '@expcat/tigercat-core'
+ import { focusMenuItem, createAriaIdScope } from '@expcat/tigercat-core'

- const focused = focusLastMenuItem(container)
+ const focused = focusMenuItem(container, 'last')

- const nextId = createFloatingIdFactory(prefix)
+ const scope = createAriaIdScope()
+ const nextId = () => scope.next({ prefix: 'tiger-' + prefix })

- const index = getCyclicIndex(length, current, direction)
+ const index = length <= 0 ? -1 : (current + direction + length) % length
```

菜单仍聚焦最后一个可用项，找不到时返回 `false`。每个 ID 工厂单独创建一次作用域，让同前缀的不同工厂各自从 1 开始。索引计算传入已筛选的长度，保留原来的取余规则。例如长度为 3、游标为 -1 时，向前一步（`direction = -1`）得到 1。

**触发键和事件映射**

把键盘动作写进应用的触发器处理器。事件映射按框架保留原键名和回调引用。

```diff
- const action = getPickerTriggerKeyAction(key, expanded)
+ const action = localAction(key, expanded)
- const events = buildTriggerHandlerMap(trigger, handlers, framework)
+ const events = localHandlers(trigger, handlers, framework)
```

```ts
import type { FloatingTrigger, PickerTriggerKeyAction } from '@expcat/tigercat-core'

function localAction(key: string, expanded: boolean): PickerTriggerKeyAction {
  if (key === 'Enter' || key === ' ') return 'toggle'
  if (key === 'Escape' && expanded) return 'close'
  if ((key === 'ArrowUp' || key === 'ArrowDown') && !expanded) return 'open'
  return 'none'
}

function localHandlers<H>(
  trigger: FloatingTrigger,
  handlers: { toggle: H; show: H; hide: H },
  framework: 'vue' | 'react' = 'vue'
): Record<string, H> {
  const vue = framework === 'vue'
  if (trigger === 'click') return { onClick: handlers.toggle }
  if (trigger === 'hover') {
    return vue
      ? { onMouseenter: handlers.show, onMouseleave: handlers.hide }
      : { onMouseEnter: handlers.show, onMouseLeave: handlers.hide }
  }
  if (trigger === 'focus') {
    return vue
      ? { onFocusin: handlers.show, onFocusout: handlers.hide }
      : { onFocus: handlers.show, onBlur: handlers.hide }
  }
  return {}
}
```

仅在接受额外交互时改用 `buildOverlayTriggerHandlerMap(trigger, handlers, framework)`。它给 click 增加失焦隐藏，给 hover 增加点击显示、聚焦显示和失焦隐藏。focus 和 manual 的事件集不变。

**键盘焦点管理（roving tabindex）**

```diff
- const roving = createRovingFocus(items, options)
+ const roving = localRovingFocus(items, options)
```

把控制器放到应用中。默认横向循环，初始值是首个可用项的 ID，无可用项时为 `null`。调用方仍需用活动 ID 更新各项的 `tabindex` 并管理 DOM 焦点。

```ts
import type { RovingFocus, RovingFocusOptions, RovingItem } from '@expcat/tigercat-core'

function localRovingFocus(
  items: readonly RovingItem[],
  options: RovingFocusOptions = {}
): RovingFocus {
  const { orientation = 'horizontal', loop = true } = options
  const enabled = () => items.filter((item) => !item.disabled)
  let active: string | null = enabled()[0]?.id ?? null
  function setActive(id: string) {
    if (!items.some((item) => item.id === id && !item.disabled)) return
    active = id
    options.onActive?.(id)
  }
  return {
    getActive: () => active,
    setActive,
    onKeyDown(event) {
      const { key } = event
      let delta = 0
      if (orientation !== 'vertical' && key === 'ArrowRight') delta = 1
      if (orientation !== 'vertical' && key === 'ArrowLeft') delta = -1
      if (orientation !== 'horizontal' && key === 'ArrowDown') delta = 1
      if (orientation !== 'horizontal' && key === 'ArrowUp') delta = -1
      if (!delta && key !== 'Home' && key !== 'End') return
      event.preventDefault?.()
      const list = enabled()
      const n = list.length
      if (!n) return
      if (key === 'Home') return setActive(list[0]!.id)
      if (key === 'End') return setActive(list[n - 1]!.id)
      const current = list.findIndex((item) => item.id === active)
      const next = Math.max(0, current) + delta
      const index = loop ? (next + n) % n : Math.max(0, Math.min(n - 1, next))
      setActive(list[index]!.id)
    }
  }
}
```

**Escape 和外部指针**

```diff
- const layer = createDismissLayer(element, options)
+ const layer = localLayer(element, options)
```

依赖旧顺序时，让所有浮层共用应用内的同一份栈。每个文档最后绑定的层接收 Escape，即使事件已被取消。栈顶的 `escape: false` 会挡住更早的层。每层独立处理外部指针，重复绑定或解绑不会叠加监听。

```ts
import {
  collectOverlayListenerDocuments,
  type DismissLayer,
  type DismissLayerOptions
} from '@expcat/tigercat-core'

type Entry = { element: HTMLElement; onDismiss: () => void; escape: boolean }
const stacks = new WeakMap<Document, Entry[]>()

function localLayer(element: HTMLElement, options: DismissLayerOptions): DismissLayer {
  const doc = element.ownerDocument
  const entry = { element, onDismiss: options.onDismiss, escape: options.escape !== false }
  const stack = stacks.get(doc) ?? []
  stacks.set(doc, stack)
  let release: (() => void) | undefined
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !entry.escape || stack.at(-1) !== entry) return
    event.preventDefault()
    entry.onDismiss()
  }
  function onPointerDown(event: PointerEvent) {
    const node = event.target as Node | null
    if (!node) return
    const foreignNode =
      Number.isInteger(node.nodeType) &&
      node.nodeType >= 1 &&
      node.nodeType <= 12 &&
      node.ownerDocument?.nodeType === 9
    if ((node instanceof Node || foreignNode) && !element.contains(node)) entry.onDismiss()
  }
  return {
    bind() {
      if (release) return
      stack.push(entry)
      doc.addEventListener('keydown', onKeyDown)
      const docs =
        options.outsidePointer === false
          ? []
          : collectOverlayListenerDocuments([element], { includeFrames: true })
      for (const d of docs) d.addEventListener('pointerdown', onPointerDown)
      release = () => {
        stack.splice(stack.indexOf(entry), 1)
        doc.removeEventListener('keydown', onKeyDown)
        for (const d of docs) d.removeEventListener('pointerdown', onPointerDown)
      }
    },
    unbind() {
      release?.()
      release = undefined
    }
  }
}
```

上例也监听同源兄弟 iframe，跳过浮层内嵌的 iframe。要沿用 3.0.3 仅监听宿主文档的规则，把 `collectOverlayListenerDocuments(...)` 换成 `[doc]`，并在指针处理器开头加上 `if (options.outsidePointer === false || !(event.target instanceof Node)) return`。

接受共享栈规则时，可移除本地栈和 `keydown` 监听，改在 `bind()` 中使用下列代码，并在 `release` 中调用 `off?.()`。外部指针仍由应用绑定和清理。

```ts
const off = entry.escape
  ? registerEscapeDismiss(
      doc,
      () => entry.onDismiss(),
      () => element
    )
  : undefined
```

从 Core 根入口导入 `registerEscapeDismiss`。共享栈跳过已取消的 Escape，按节点嵌套、层级和文档顺序判顶，再按注册顺序兜底。跳过注册的 `escape: false` 层不会挡住下层。

### D001 K06-F05 W9 表单函数

`@expcat/tigercat-core` 根入口移除了以下 22 个函数。Vue 和 React 应用可把用到的函数放进本地 `form-helpers.ts`，沿用原调用和参数。单向穿梭和提及解析仍可复用 Core 的 `moveTransferItems`、`parseMentions`。

```diff
  import {
    highlightMatchFragments, paginateItems, pageCount, moveTransferOneWay,
    insertTextAtCaret, shuffleInPlace, mentionAtCaret, deleteMentionBeforeCaret,
    caretAnchorFromMirror, readOptionRecord, filterCheckedPaths,
    pushRecentColor, cycleColorFormat, eyeDropperAvailable, reorderList,
    filesFromDirectoryList, filesFromClipboard, pressureLineWidth,
    limitSignatureStrokes, signatureUndo, signatureRedo, signatureInkBounds
- } from '@expcat/tigercat-core'
+ } from './form-helpers'

  const page = paginateItems(items, 1, 10)
  const mention = mentionAtCaret(text, caret)
```

**文本与分页**

高亮按去掉首尾空白的查询词查找，忽略大小写，按原文切片。页码从 1 开始。页容量非正或非有限时，切片默认取整组长度，页数计算默认用 1。正数先取整，传入 `0.5` 会使切片为空，正总数的页数为 `Infinity`，总数为 0 时为 `NaN`。

```ts
import type { TextFragment } from '@expcat/tigercat-core'

export function highlightMatchFragments(text: string, query: string): TextFragment[] {
  const needle = query.trim()
  if (!needle) return [{ text, match: false }]
  const lower = text.toLowerCase()
  const target = needle.toLowerCase()
  const fragments: TextFragment[] = []
  let cursor = 0
  for (let i = lower.indexOf(target); i !== -1; i = lower.indexOf(target, cursor)) {
    if (i > cursor) fragments.push({ text: text.slice(cursor, i), match: false })
    cursor = i + needle.length
    fragments.push({ text: text.slice(i, cursor), match: true })
  }
  if (cursor < text.length) fragments.push({ text: text.slice(cursor), match: false })
  return fragments.length ? fragments : [{ text, match: false }]
}

function pageInteger(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback
}

export function paginateItems<T>(items: readonly T[], page: number, pageSize: number): T[] {
  const size = pageInteger(pageSize, items.length)
  const start = (pageInteger(page, 1) - 1) * size
  return items.slice(start, start + size)
}

export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageInteger(pageSize, 1)))
}
```

**Transfer 单向移动**

先检查方向。禁止反向移动时也要复制目标键数组。

```ts
import { moveTransferItems, type TransferMoveResult } from '@expcat/tigercat-core'

export function moveTransferOneWay(
  direction: 'left' | 'right',
  allowed: 'left' | 'right' | 'both',
  targetKeys: (string | number)[],
  selectedKeys: Iterable<string | number>,
  dataSource: Parameters<typeof moveTransferItems>[3]
): TransferMoveResult {
  if (allowed !== 'both' && direction !== allowed) {
    return { targetKeys: targetKeys.slice(), movedKeys: [] }
  }
  return moveTransferItems(direction, targetKeys, selectedKeys, dataSource)
}
```

**插入、乱序与提及**

插入时限制选区，乱序时先复制数组。提及命中区间为 `(start, end]`，整段删除只在光标紧邻末尾时生效。浮层锚点保留光标的横坐标，纵坐标加一行的高度。

```ts
import { parseMentions, type CaretAnchor, type ParsedMention } from '@expcat/tigercat-core'

export function insertTextAtCaret(value: string, insert: string, start: number, end = start) {
  const from = Math.max(0, Math.min(start, value.length))
  const to = Math.max(from, Math.min(end, value.length))
  return { value: value.slice(0, from) + insert + value.slice(to), caret: from + insert.length }
}

export function shuffleInPlace<T>(items: readonly T[], random = Math.random): T[] {
  const next = items.slice()
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    const item = next[i]
    next[i] = next[j]
    next[j] = item
  }
  return next
}

export function mentionAtCaret(
  text: string,
  caret: number,
  prefix: string | string[] = '@'
): ParsedMention | null {
  return parseMentions(text, prefix).find((m) => caret > m.start && caret <= m.end) ?? null
}

export function deleteMentionBeforeCaret(
  text: string,
  caret: number,
  prefix: string | string[] = '@'
) {
  const token = parseMentions(text, prefix).find((m) => m.end === caret)
  if (!token) return { value: text, caret, deleted: false }
  return {
    value: text.slice(0, token.start) + text.slice(token.end),
    caret: token.start,
    deleted: true
  }
}

export function caretAnchorFromMirror(mirror: {
  left: number
  top: number
  lineHeight: number
}): CaretAnchor {
  return { left: mirror.left, top: mirror.top + mirror.lineHeight }
}
```

**选项与级联路径**

选项保留原 `children` 引用，只有布尔值 `true` 表示禁用。路径逐条复制，按严格前缀裁剪，等长重复项不互相排除。

```ts
import type { CheckedStrategy } from '@expcat/tigercat-core'

export function readOptionRecord(
  record: Record<string, unknown>,
  fields: { label?: string; value?: string; children?: string; disabled?: string }
): { label: string; value: string | number; children?: unknown; disabled?: boolean } | null {
  const value = record[fields.value || 'value']
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const label = record[fields.label || 'label']
  const children = record[fields.children || 'children']
  const disabled = record[fields.disabled || 'disabled']
  return { label: String(label ?? value), value, children, disabled: disabled === true }
}

type Path = (string | number)[]

function isParent(a: Path, b: Path): boolean {
  return a.length < b.length && a.every((part, i) => part === b[i])
}

export function filterCheckedPaths(
  paths: readonly (readonly (string | number)[])[],
  strategy: CheckedStrategy
): Path[] {
  const list = paths.map((path) => path.slice())
  if (strategy === 'all') return list
  return list.filter(
    (path) =>
      !list.some((other) => (strategy === 'child' ? isParent(path, other) : isParent(other, path)))
  )
}
```

**颜色与排序**

最近使用的颜色按新值去重，比较时忽略大小写，保留新值的写法。取色器只检查传入的环境。索引越界或相同时仍返回数组副本。

```ts
export function pushRecentColor(colors: readonly string[], next: string, limit = 8): string[] {
  const rest = colors.filter((color) => color.toLowerCase() !== next.toLowerCase())
  return [next, ...rest].slice(0, limit)
}

type Format = 'hex' | 'rgb' | 'hsl'

export function cycleColorFormat(format: Format): Format {
  return format === 'hex' ? 'rgb' : format === 'rgb' ? 'hsl' : 'hex'
}

export function eyeDropperAvailable(scope: { EyeDropper?: unknown } | undefined): boolean {
  return typeof scope?.EyeDropper === 'function'
}

export function reorderList<T>(items: readonly T[], from: number, to: number): T[] {
  const next = items.slice()
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return next
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}
```

**上传**

目录列表只排除名为 `directory`、大小为 0 且类型为空的占位符。剪贴板跳过非文件项和读取结果为空的项。两者都保留原 `File` 对象。

```ts
export function filesFromDirectoryList(files: readonly File[]): File[] {
  return files.filter((file) => !(file.name === 'directory' && file.size === 0 && file.type === ''))
}

export function filesFromClipboard(items: DataTransferItemList | null | undefined): File[] {
  const files: File[] = []
  for (const item of Array.from(items ?? [])) {
    if (item.kind !== 'file') continue
    const file = item.getAsFile()
    if (file) files.push(file)
  }
  return files
}
```

**签名**

压力缺失或非有限时取 0.5。限制笔划数时保留末尾笔划，计算边界时只看采样点。泛型历史栈的目标值为 `undefined` 时原样返回历史对象。`undoSignatureStroke` 处理的是 `SignatureSession`，无法直接替换泛型撤销。

```ts
import type { SignatureHistory, SignatureStroke } from '@expcat/tigercat-core'

export function pressureLineWidth(base: number, pressure: number | undefined): number {
  const force =
    pressure === undefined || !Number.isFinite(pressure) ? 0.5 : Math.min(1, Math.max(0, pressure))
  return Math.max(0.5, base * (0.4 + force * 1.2))
}

export function limitSignatureStrokes(
  strokes: readonly SignatureStroke[],
  max?: number
): SignatureStroke[] {
  if (max === undefined || max < 0 || strokes.length <= max) return strokes.slice()
  return strokes.slice(strokes.length - max)
}

export function signatureUndo<T>(history: SignatureHistory<T>): SignatureHistory<T> {
  const previous = history.past.at(-1)
  if (previous === undefined) return history
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future]
  }
}

export function signatureRedo<T>(history: SignatureHistory<T>): SignatureHistory<T> {
  const next = history.future[0]
  if (next === undefined) return history
  return {
    past: [...history.past, history.present],
    present: next,
    future: history.future.slice(1)
  }
}

export function signatureInkBounds(strokes: readonly SignatureStroke[], padding = 0) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  strokes.forEach((stroke) =>
    stroke.points.forEach((point) => {
      minX = Math.min(minX, point.x)
      minY = Math.min(minY, point.y)
      maxX = Math.max(maxX, point.x)
      maxY = Math.max(maxY, point.y)
    })
  )
  if (!Number.isFinite(minX)) return null
  return {
    x: minX - padding,
    y: minY - padding,
    width: Math.max(1, maxX - minX + padding * 2),
    height: Math.max(1, maxY - minY + padding * 2)
  }
}
```

请同时更新命名空间访问和 `typeof` 引用。`formErrorSummary`、`collapsedTagSummary` 以及 `FormErrorSummaryItem`、`TextFragment`、`CaretAnchor`、`CheckedStrategy`、`SignatureHistory` 仍从 Core 根入口导入。

### D001 K07-F07 图表辅助符号

`@expcat/tigercat-core` 根入口移除了以下 14 个图表辅助符号。它们在仓内没有跨文件生产调用，组件实际使用的计算仍留在包内。需要其中某个值的应用可把对应表达式放进本地模块，或改用下方仍公开的入口。

```diff
- import {
-   chartYAxisOrientation, logicalChartPadding, chartAccessibleName, chartTokenColorMix,
-   getScatterHoverSize, DONUT_ENTRANCE_KEYFRAMES, DEFAULT_DONUT_INNER_RADIUS_RATIO,
-   clearChartAxisTickCache, getChartAxisTickCacheSize, clearPieArcCache, getPieArcCacheSize,
-   getRadarPoints, exportChartPng, downloadChartPng
- } from '@expcat/tigercat-core'
```

**方向、可访问名与颜色混合**

`chartYAxisOrientation` 在 `rtl` 时返回 `right`，其余返回 `left`。`logicalChartPadding` 先用仍公开的 `normalizeChartPadding` 归一化，再仅在 `rtl` 交换左右。`chartAccessibleName` 按 explicit、title、fallback 的次序取第一个非空修剪值。`chartTokenColorMix` 生成第二色为 `--tiger-series-color` 的 `color-mix`。

```ts
import { normalizeChartPadding } from '@expcat/tigercat-core'

export function chartYAxisOrientation(direction: 'ltr' | 'rtl'): 'left' | 'right' {
  return direction === 'rtl' ? 'right' : 'left'
}

export function logicalChartPadding(
  padding: Parameters<typeof normalizeChartPadding>[0],
  direction: 'ltr' | 'rtl'
) {
  const resolved = normalizeChartPadding(padding)
  if (direction !== 'rtl') return resolved
  return { top: resolved.top, right: resolved.left, bottom: resolved.bottom, left: resolved.right }
}

export function chartAccessibleName(
  explicit: string | undefined,
  title: string | undefined,
  fallback: string
): string {
  return explicit?.trim() || title?.trim() || fallback
}

export function chartTokenColorMix(space: 'oklab' | 'oklch', base: string, amount: string): string {
  return `color-mix(in ${space}, ${base} ${amount}, var(--tiger-series-color))`
}
```

**散点悬停尺寸与甜甜圈常量**

`getScatterHoverSize` 等于 `size + 2`。`DONUT_ENTRANCE_KEYFRAMES` 的旧值是空串，入场动画仍由公开的 `DONUT_ENTRANCE_CLASS` 与 Tailwind keyframes 提供。`DEFAULT_DONUT_INNER_RADIUS_RATIO` 的旧比例是 `0.6`，需要时在调用方显式指定。

```ts
export function getScatterHoverSize(baseSize: number): number {
  return baseSize + 2
}
export const DONUT_ENTRANCE_KEYFRAMES = ''
export const DEFAULT_DONUT_INNER_RADIUS_RATIO = 0.6
```

**缓存清空与大小内省**

`clearChartAxisTickCache`、`getChartAxisTickCacheSize`、`clearPieArcCache`、`getPieArcCacheSize` 没有等价的公开替代，共享缓存的清空和大小内省不再从根入口提供。外部若要验证返回几何，可测具体的 tick 或 arc 输出，并用独立进程隔离缓存状态。依赖该内省能力的应用先保留旧版本。

**雷达坐标**

`getRadarPoints` 接收一维 `{ value }` 数据并返回坐标与原始索引。组件使用的 `layoutRadar` 接收不同的系列与指标数据，不能直接替换。需要原行为的应用保留旧实现，或用仍公开的 `polarToCartesian` 与 `scanFiniteExtent` 重建相同角度、max 回退、原始索引及非法值过滤。

```ts
import { polarToCartesian, scanFiniteExtent } from '@expcat/tigercat-core'

export function getRadarPoints<T extends { value: number }>(
  data: T[],
  options: {
    cx: number
    cy: number
    radius: number
    startAngle?: number
    maxValue?: number
    angles?: number[]
  }
) {
  if (data.length === 0) return []
  const startAngle = options.startAngle ?? -Math.PI / 2
  const finiteExtent = scanFiniteExtent(data.map((datum) => datum.value))
  const maxValue = Math.max(0, options.maxValue ?? finiteExtent?.max ?? 0)
  const resolvedMax = maxValue > 0 ? maxValue : 1
  const count = options.angles && options.angles.length > 0 ? options.angles.length : data.length
  const step = (Math.PI * 2) / count
  const points: Array<{
    data: T
    value: number
    angle: number
    radius: number
    x: number
    y: number
    index: number
  }> = []
  data.forEach((datum, index) => {
    if (!Number.isFinite(datum.value) || datum.value < 0) return
    const radius = options.radius * (datum.value / resolvedMax)
    const angle = options.angles?.[index] ?? startAngle + step * index
    const point = polarToCartesian(options.cx, options.cy, radius, angle)
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return
    points.push({ data: datum, value: datum.value, angle, radius, x: point.x, y: point.y, index })
  })
  return points
}
```

**PNG 导出与下载**

`exportChartPng` 与 `downloadChartPng` 不再从根入口提供。需要 PNG 的消费方先用仍公开的 `serializeChartSvg` 或 `getChartSvgDataUrl` 接到自己的 Canvas 转码与下载，保留尺寸、scale、背景、文件名和失败语义。可改用 SVG 时用仍公开的 `downloadChartSvg`。下方本地实现经 Chromium 核对，输出字节、像素、下载文件名与失败消息与旧版一致。

```ts
import {
  getChartSvgDataUrl,
  chartExportBasename,
  downloadChartBlob,
  isBrowser,
  type ChartDownloadOptions
} from '@expcat/tigercat-core'

function resolveSvgLength(svg: SVGSVGElement, attribute: 'width' | 'height'): number {
  const raw = svg.getAttribute(attribute)
  if (!raw) return 0
  const parsed = Number.parseFloat(raw)
  return Number.isFinite(parsed) ? parsed : 0
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Failed to load chart SVG image'))
    image.src = src
  })
}

export async function exportChartPng(
  svg: SVGSVGElement,
  options: ChartDownloadOptions = {}
): Promise<Blob> {
  if (!isBrowser()) throw new Error('Chart PNG export is only available in the browser')
  const width = resolveSvgLength(svg, 'width') || svg.viewBox.baseVal.width
  const height = resolveSvgLength(svg, 'height') || svg.viewBox.baseVal.height
  if (!width || !height) throw new Error('Chart SVG needs width/height or viewBox for PNG export')
  const scale = Math.max(1, options.scale ?? 1)
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.ceil(height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D context is unavailable')
  if (options.backgroundColor) {
    context.fillStyle = options.backgroundColor
    context.fillRect(0, 0, canvas.width, canvas.height)
  }
  const image = await loadImage(getChartSvgDataUrl(svg))
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Failed to export chart PNG'))
    }, 'image/png')
  })
}

export async function downloadChartPng(
  svg: SVGSVGElement,
  options: ChartDownloadOptions = {}
): Promise<void> {
  if (!isBrowser()) return
  const blob = await exportChartPng(svg, options)
  downloadChartBlob(blob, chartExportBasename(options.filename, 'png'))
}
```

请同时更新命名空间访问和 `typeof` 引用。`normalizeChartPadding`、`polarToCartesian`、`scanFiniteExtent`、`serializeChartSvg`、`getChartSvgDataUrl`、`downloadChartSvg`、`downloadChartBlob`、`chartExportBasename`、`DONUT_ENTRANCE_CLASS` 以及 `RadarPoint`、`ChartExportFormat`、`ChartDownloadOptions` 仍从 Core 根入口导入。

### D001 K08-F06 视口判定

`@expcat/tigercat-core` 根入口移除了 `isMobile`、`isTablet`、`getViewportWidth` 与 `TIGER_VIEWPORT_BREAKPOINTS` 四个值。类型 `ViewportQueryOptions` 仍从根入口导出。需要这些判定的应用可把下方表达式放进本地模块。

```diff
- import { isMobile, isTablet, getViewportWidth, TIGER_VIEWPORT_BREAKPOINTS } from '@expcat/tigercat-core'
import { isMobile, isTablet, getViewportWidth, TIGER_VIEWPORT_BREAKPOINTS } from './viewport'
```

判定改为有限宽度。`isMobile` 在宽度有限且小于 768 时为 true，`isTablet` 在宽度有限且落在 [768, 1024) 时为 true，无宽度均返回 false。`getViewportWidth` 先取有限的显式宽度，再取 `getWindow` 注入的窗口，最后取浏览器窗口，SSR 无窗口时返回 undefined。

```ts
import { isBrowser, type ViewportQueryOptions } from '@expcat/tigercat-core'

export const TIGER_VIEWPORT_BREAKPOINTS = {
  xs: 0,
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  xxl: 1536,
  xxxl: 1920
} as const

export function getViewportWidth(options: ViewportQueryOptions = {}): number | undefined {
  if (Number.isFinite(options.width)) return options.width
  const viewportWindow = options.getWindow?.() ?? (isBrowser() ? window : undefined)
  return viewportWindow?.innerWidth
}

export function isMobile(options: ViewportQueryOptions = {}): boolean {
  const width = getViewportWidth(options)
  return Number.isFinite(width) && width < TIGER_VIEWPORT_BREAKPOINTS.md
}

export function isTablet(options: ViewportQueryOptions = {}): boolean {
  const width = getViewportWidth(options)
  return (
    Number.isFinite(width) &&
    width >= TIGER_VIEWPORT_BREAKPOINTS.md &&
    width < TIGER_VIEWPORT_BREAKPOINTS.lg
  )
}
```

**一处边界差异。** 旧 `isMobile` 只检查宽度不等于 undefined，注入窗口宽度为 `-Infinity` 时返回 true。上面的有限宽度判定在同一输入返回 false。其余输入（含 `Infinity`、`NaN`、负有限宽度、显式宽度优先于注入窗口）两者一致。依赖 `-Infinity` 判为移动端的应用需自行保留旧表达式。

请同时更新命名空间访问。`ViewportQueryOptions` 仍从 Core 根入口导入。

### D001 K09-F03 工作流值数组与步骤转调

`@expcat/tigercat-core` 根入口移除了 `WORKFLOW_TASK_STATUSES`、`WORKFLOW_FIELD_PERMISSION_MODES` 两个值数组和 `applyWorkflowFieldPermissionsFromStep` 转调。

```diff
- import { applyWorkflowFieldPermissionsFromStep } from '@expcat/tigercat-core'
- const derived = applyWorkflowFieldPermissionsFromStep(schema, step, mode)
import { applyWorkflowFieldPermissions } from '@expcat/tigercat-core'
const derived = applyWorkflowFieldPermissions(schema, step?.fieldPermissions, mode, step?.kind)
```

`applyWorkflowFieldPermissions` 仍从根入口导出。转调只是把 `step.fieldPermissions` 与 `step.kind` 展开传入，包括 `step` 缺省的情况。需要两个数组的应用从对应联合类型声明本地只读数组，保持状态顺序 `pending, active, approved, rejected, canceled, blocked` 与模式顺序 `initiate, approve, readonly`。

```ts
import type { WorkflowTaskStatus, WorkflowFieldPermissionMode } from '@expcat/tigercat-core'

export const WORKFLOW_TASK_STATUSES = [
  'pending',
  'active',
  'approved',
  'rejected',
  'canceled',
  'blocked'
] as const satisfies readonly WorkflowTaskStatus[]

export const WORKFLOW_FIELD_PERMISSION_MODES = [
  'initiate',
  'approve',
  'readonly'
] as const satisfies readonly WorkflowFieldPermissionMode[]
```

本地数组是新对象，与旧版不是同一引用。依赖旧导入或跨模块共享同一数组对象的外部代码可在迁移后升级。请同时更新命名空间访问。`applyWorkflowFieldPermissions`、`WorkflowTaskStatus`、`WorkflowFieldPermissionMode` 仍从 Core 根入口导入。

### D001 K10-F07 表格与虚拟表辅助函数

`@expcat/tigercat-core` 根入口移除了 `getVirtualTableRowWindow`、`getVirtualTableSpacerHeights`、`getVirtualTableFixedInfo`、`isTableCellEditable`、`resolveTablePageRow`、`resolveTableVirtualStrategy`、`groupDataByColumn` 七个具名导出。前四个的定义已删除。`getVirtualTableFixedInfo`、`resolveTableVirtualStrategy`、`groupDataByColumn` 的定义保留在源文件，仓内测试与基准改为源文件直读。

虚拟窗口改用仍从根入口导出的 `calculateVirtualRange`，end 保持 exclusive。

```diff
- import { getVirtualTableRowWindow } from '@expcat/tigercat-core'
- const range = getVirtualTableRowWindow(scrollTop, viewport, count, height, overscan, header)
+ import { calculateVirtualRange } from '@expcat/tigercat-core'
+ const range = calculateVirtualRange(
+   scrollTop,
+   Math.max(0, viewport - Math.max(0, header ?? 0)),
+   count,
+   height,
+   overscan
+ )
```

`header` 缺省为 0，负值按 0 计，视口先减去表头高度再夹到非负。

垫片高度用范围字段直接计算。

```diff
- import { getVirtualTableSpacerHeights } from '@expcat/tigercat-core'
- const spacer = getVirtualTableSpacerHeights(range, itemHeight)
+ const rowHeight = Number.isFinite(itemHeight) && itemHeight > 0 ? itemHeight : 0
+ const spacer = {
+   top: range.offsetTop,
+   bottom: Math.max(0, range.totalHeight - range.end * rowHeight)
+ }
```

rowHeight 只接受正的有限值，0、负数、NaN、Infinity 都按 0 计。

固定列信息改用仍从根入口导出的 `getFixedColumnOffsets`。

```diff
- import { getVirtualTableFixedInfo } from '@expcat/tigercat-core'
- const info = getVirtualTableFixedInfo(columns)
+ import { getFixedColumnOffsets } from '@expcat/tigercat-core'
+ const info = getFixedColumnOffsets(columns)
```

四个字段的取值、内部对象引用与开发期警告和旧函数一致。返回对象的键序有差异，旧序为 `startOffsets, endOffsets, hasFixedColumns, minTableWidth`，`getFixedColumnOffsets` 的序为 `startOffsets, endOffsets, minTableWidth, hasFixedColumns`。依赖枚举顺序的消费方按旧序重建。

```ts
const { startOffsets, endOffsets, hasFixedColumns, minTableWidth } = getFixedColumnOffsets(columns)
const info = { startOffsets, endOffsets, hasFixedColumns, minTableWidth }
```

单元格可编辑判定与分页行查找改为应用内表达式，保持源下标语义。

```ts
const cellEditable =
  editable && (!editableCells || editableCells[columnKey]?.includes(sourceIndex) === true)

function resolvePageRow<T>(
  indices: number[],
  data: T[],
  keys: (string | number)[],
  sourceIndex: number
): { pageIndex: number; record: T; key: string | number; sourceIndex: number } | null {
  const pageIndex = indices.indexOf(sourceIndex)
  if (pageIndex < 0) return null
  const record = data[pageIndex]
  const key = keys[pageIndex]
  if (!record || key === undefined) return null
  return { pageIndex, record, key, sourceIndex }
}
```

页下标为负、record 为假值或 key 为 undefined 时返回 null。返回的 record 与输入数组元素是同一引用。

虚拟策略判定改为应用内表达式。两端 Table 组件继续通过组件 API 决定实际窗口，组件行为不变。

```ts
const strategy =
  options.virtual &&
  !options.variableRowHeight &&
  !options.spannedCells &&
  !options.expandable &&
  !options.groupBy
    ? 'window'
    : 'passthrough'
```

判定按真值性，`groupBy` 为空串、`expandable` 为 0 时得到 `window`。`TableVirtualStrategy` 类型仍从根入口导出。

分组改为遍历调用仍从根入口导出的 `resolveGroupCellValue`。

```diff
- import { groupDataByColumn } from '@expcat/tigercat-core'
- const groups = groupDataByColumn(data, groupBy, columns)
+ import { resolveGroupCellValue } from '@expcat/tigercat-core'
+ const groups = new Map<string, typeof data>()
+ for (const record of data) {
+   const key = resolveGroupCellValue(record, groupBy, columns)
+   const existing = groups.get(key)
+   if (existing) existing.push(record)
+   else groups.set(key, [record])
+ }
```

组按首次出现排序，组内保持输入顺序，空值归入空串键，列映射语义不变。组内 record 与输入数组元素是同一引用。`buildTableGroupBlocks` 与 `TableGroupBlock` 类型仍从根入口导出。

### D001 C02-F07 基础展示辅助函数

根入口移除了 `resolveKbdAccessibleName`、`escapeHighlightKeyword`、`resolveTextAlign`、`isCssPaintValue`、`resolveResultHeadingLevel`、`normalizeHighlightKeywords`、`resolveHighlightCaseSensitive`、`resolveHighlightGlobal`、`mergeHighlightRanges` 九个具名导出，定义保留在源文件，仓内测试改为源文件直读。`resolveTextSize`、`resolveTextWeight`、`resolveTextColor`、`resolveDividerColorToken`、`isDividerHorizontal` 仍从根入口导出。

Kbd 无障碍名称改用仍从根入口导出的 `formatKbdCombo`。

```diff
- import { resolveKbdAccessibleName } from '@expcat/tigercat-core'
- const name = resolveKbdAccessibleName(keys, separator)
+ import { formatKbdCombo } from '@expcat/tigercat-core'
+ const name = formatKbdCombo(keys, separator) || undefined
```

空组合返回 undefined。普通 kbd 元素不要用格式化组合字符串充当 aria-label，无障碍名称应描述快捷键的含义。

`escapeHighlightKeyword` 原样返回输入，应用直接使用关键字即可。

其余七个函数迁为应用内等价小函数，以下实现已按当前源码逐字核对 token、大小写、空值与范围重叠行为。

```ts
export function resolveTextAlign(
  align?: string | null
): 'start' | 'center' | 'end' | 'justify' | undefined {
  if (!align) return undefined
  if (align === 'start' || align === 'center' || align === 'end' || align === 'justify') {
    return align
  }
  return undefined
}

export function resolveResultHeadingLevel(level?: number): 1 | 2 | 3 | 4 | 5 | 6 {
  return [1, 2, 3, 4, 5, 6].includes(level as 1 | 2 | 3 | 4 | 5 | 6)
    ? (level as 1 | 2 | 3 | 4 | 5 | 6)
    : 2
}

export function normalizeHighlightKeywords(keywords?: unknown): string[] {
  if (keywords == null) return []
  if (typeof keywords === 'string') return [keywords]
  if (!Array.isArray(keywords)) return []
  const result: string[] = []
  for (const item of keywords) {
    if (typeof item === 'string') result.push(item)
  }
  return result
}

export function mergeHighlightRanges(
  ranges: readonly { start: number; end: number }[]
): { start: number; end: number }[] {
  if (ranges.length === 0) return []
  const sorted = ranges
    .map((range) => ({ start: range.start, end: range.end }))
    .sort((left, right) => left.start - right.start || left.end - right.end)
  const merged = [{ ...sorted[0] }]
  for (let index = 1; index < sorted.length; index++) {
    const current = sorted[index]
    const last = merged[merged.length - 1]
    if (current.start <= last.end) {
      if (current.end > last.end) last.end = current.end
    } else {
      merged.push({ ...current })
    }
  }
  return merged
}
```

`resolveTextAlign` 只接受 start、center、end、justify，其余返回 undefined。`resolveResultHeadingLevel` 只接受 1–6 的整数，undefined、小数、字符串等都回退 2。`normalizeHighlightKeywords` 把 null 与 undefined 归空数组，单个字符串包成数组，非数组非字符串归空数组，数组内只保留字符串项。`mergeHighlightRanges` 返回新数组与新范围对象，输入不被修改，相邻范围（`current.start === last.end`）合并。

大小写与全局两个默认值判定引用仍从根入口导出的默认常量，当前值分别为 false 与 true。

```ts
import { DEFAULT_HIGHLIGHT_CASE_SENSITIVE, DEFAULT_HIGHLIGHT_GLOBAL } from '@expcat/tigercat-core'

export function resolveHighlightCaseSensitive(value?: boolean): boolean {
  return typeof value === 'boolean' ? value : DEFAULT_HIGHLIGHT_CASE_SENSITIVE
}

export function resolveHighlightGlobal(value?: boolean): boolean {
  return typeof value === 'boolean' ? value : DEFAULT_HIGHLIGHT_GLOBAL
}
```

非布尔值一律回退默认值，`'true'`、`1` 这类真值字符串与数字不会开启对应开关。

颜色判定复制为应用内函数，token 表与颜色解析仍用根入口导出的 `THEME_CSS_VARS` 与 `parseColorParts`。

```ts
import { parseColorParts, THEME_CSS_VARS } from '@expcat/tigercat-core'

const AVATAR_COLOR_TOKENS = new Map<string, string>(
  Object.entries(THEME_CSS_VARS).filter(([key]) => !key.startsWith('breakpoint'))
)

export function isCssPaintValue(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed || /[;{}]|url\s*\(/i.test(trimmed)) return false
  if (AVATAR_COLOR_TOKENS.has(trimmed)) return true
  if (parseColorParts(trimmed)) return true
  if (/^var\(\s*--tiger-[a-z0-9-]+\s*\)$/i.test(trimmed)) return true
  if (/^(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color|color-mix)\(/i.test(trimmed)) return true
  return /^[a-zA-Z]+$/.test(trimmed)
}
```

token 表排除 breakpoint 前缀条目。含 `;`、`{`、`}` 或 `url(` 的输入被拒绝，随后依次接受主题 token、可解析颜色、`--tiger-` 变量引用、颜色函数与纯字母颜色名。

### D001 C03-F05 水印覆盖判定

根入口移除了 `watermarkOverlayCoversHost`，只供它使用的私有 `readStyleNumber` 一并删除，没有同契约的替代导出。需要此判定的应用在迁移前保留原版本，或把原判定及其私有数字解析复制到应用内本地模块维护，再改为从本地模块导入。必须保留 computed style、透明度阈值、背景图、尺寸与 inset 判断，不能用简单的 DOM 存在性替代。

```diff
- import { watermarkOverlayCoversHost } from '@expcat/tigercat-core'
+ import { watermarkOverlayCoversHost } from './watermark-coverage'
```

本地模块逐字保留原判定。

```ts
function readStyleNumber(value: string): number {
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : Number.NaN
}

export function watermarkOverlayCoversHost(overlay: HTMLElement): boolean {
  if (overlay.hidden) return false
  const view = overlay.ownerDocument.defaultView
  const computed =
    view && typeof view.getComputedStyle === 'function' ? view.getComputedStyle(overlay) : null
  const display = computed?.display || overlay.style.display
  const visibility = computed?.visibility || overlay.style.visibility
  if (display === 'none' || visibility === 'hidden' || visibility === 'collapse') return false

  const opacityRaw = computed?.opacity || overlay.style.opacity
  const opacity = opacityRaw === '' ? 1 : readStyleNumber(opacityRaw)
  if (!Number.isFinite(opacity) || opacity < 0.05) return false

  const computedBg = computed?.backgroundImage ?? ''
  const variableImage = overlay.style.getPropertyValue('--tiger-watermark-image').trim()
  const background =
    computedBg && computedBg !== 'none'
      ? computedBg
      : variableImage.startsWith('url(')
        ? variableImage
        : overlay.style.backgroundImage
  if (!background || background === 'none') return false

  const inlineWidth = overlay.style.width
  const inlineHeight = overlay.style.height
  if (
    inlineWidth === '0' ||
    inlineWidth === '0px' ||
    inlineHeight === '0' ||
    inlineHeight === '0px'
  ) {
    return false
  }
  const computedWidth = computed ? readStyleNumber(computed.width) : Number.NaN
  const computedHeight = computed ? readStyleNumber(computed.height) : Number.NaN
  if (computedWidth === 0 || computedHeight === 0) return false

  const rect = overlay.getBoundingClientRect()
  const width = computedWidth > 0 ? computedWidth : rect.width
  const height = computedHeight > 0 ? computedHeight : rect.height
  if (width === 0 && height === 0) {
    const stretched = overlay.style.inset === '0' || overlay.style.inset === '0px'
    if (!stretched) return false
  }
  return true
}
```

判定读取 computed style 的 display、visibility、opacity、backgroundImage、width、height。透明度低于 0.05 视为不覆盖。背景图依次取 computed 值、`--tiger-watermark-image` 的 url 回退与内联样式。宽高为 0 时仅在 inset 拉伸为 0 的情况下继续。`renderWatermarkCanvas` 与 `renderWatermarkDataUrl` 的同步、异步与回退契约不同，仍从根入口导出，不并入此变更。

### D001 C04-F04 容器 CSS 生成器

根入口移除了 `containerBreakpointCss`，定义保留在源文件，仓内测试已源文件直读。`tigerContainer`、`CONTAINER_BREAKPOINT_NAMES`、`ContainerBreakpointName` 仍从根入口导出。

该函数输出无名容器的六条 `@container` 规则，没有同契约的替代导出。消费者升级前把完整输出保存为自己的样式，替换原调用。

```diff
- import { containerBreakpointCss } from '@expcat/tigercat-core'
- const css = containerBreakpointCss()
+ const css = CONTAINER_BREAKPOINT_CSS
```

`CONTAINER_BREAKPOINT_CSS` 是升级前保存的完整输出，当前内容如下。

```css
.tiger-container {
  container-type: inline-size;
}
@container (min-width: 0px) {
  .tiger-container-xs {
    --tiger-container-bp: xs;
  }
}
@container (min-width: 640px) {
  .tiger-container-sm {
    --tiger-container-bp: sm;
  }
}
@container (min-width: 768px) {
  .tiger-container-md {
    --tiger-container-bp: md;
  }
}
@container (min-width: 1024px) {
  .tiger-container-lg {
    --tiger-container-bp: lg;
  }
}
@container (min-width: 1280px) {
  .tiger-container-xl {
    --tiger-container-bp: xl;
  }
}
@container (min-width: 1536px) {
  .tiger-container-2xl {
    --tiger-container-bp: 2xl;
  }
}
```

### D001 C04-F05 响应式网格宽度

根入口移除了 `resolveResponsiveAlign`、`resolveResponsiveJustify`、`readThemeBreakpointMap`、`resolveActiveGridBreakpoint` 四个具名导出。`resolveResponsiveAlign` 与 `resolveResponsiveJustify` 仓内零调用且无测试，定义一并删除。`readThemeBreakpointMap` 与 `resolveActiveGridBreakpoint` 定义保留在源文件，前者仍供保留的 `readThemeBreakpointPx` 调用，后者的仓内测试改为源文件直读。`readThemeBreakpointPx`、`resolveResponsiveValue`、`readThemeBreakpointMinWidths`、`GRID_BREAKPOINT_ORDER`、`RESPONSIVE_BREAKPOINT_FALLBACK_PX` 仍从根入口导出。

对齐与主轴分布改用仍从根入口导出的 `resolveResponsiveValue`，默认值分别为 top 与 start。

```diff
- import { resolveResponsiveAlign, resolveResponsiveJustify } from '@expcat/tigercat-core'
- const a = resolveResponsiveAlign(align, width)
- const j = resolveResponsiveJustify(justify, width)
+ import { resolveResponsiveValue } from '@expcat/tigercat-core'
+ const a = resolveResponsiveValue(align ?? 'top', width, 'top')
+ const j = resolveResponsiveValue(justify ?? 'start', width, 'start')
```

null 与 undefined 回退默认值，空字符串与其余字符串原样返回，响应式映射按宽度解析。这与旧函数对空值、字符串与映射的处理一致。

断点表读取分两种情况。无自定义根时改用仍从根入口导出的 `readThemeBreakpointMinWidths()`。

```diff
- import { readThemeBreakpointMap } from '@expcat/tigercat-core'
- const px = readThemeBreakpointMap()
+ import { readThemeBreakpointMinWidths } from '@expcat/tigercat-core'
+ const px = readThemeBreakpointMinWidths()
```

两者都读 `document.documentElement` 的 `--tiger-breakpoint-*` 并回退 token 表，键序同为 xs 至 2xl。`readThemeBreakpointMinWidths` 不接受根参数，自定义根（含 null）需迁为应用内读取器，读原 CSS 变量并回退 token。

```ts
import {
  GRID_BREAKPOINT_ORDER,
  RESPONSIVE_BREAKPOINT_FALLBACK_PX,
  THEME_CSS_VARS,
  type Breakpoint
} from '@expcat/tigercat-core'

const BP_VAR: Record<Breakpoint, string> = {
  xs: THEME_CSS_VARS.breakpointXs,
  sm: THEME_CSS_VARS.breakpointSm,
  md: THEME_CSS_VARS.breakpointMd,
  lg: THEME_CSS_VARS.breakpointLg,
  xl: THEME_CSS_VARS.breakpointXl,
  '2xl': THEME_CSS_VARS.breakpoint2xl
}

export function readThemeBreakpointMap(root: HTMLElement | null): Record<Breakpoint, number> {
  const map = {} as Record<Breakpoint, number>
  for (const bp of GRID_BREAKPOINT_ORDER) {
    const fallback = RESPONSIVE_BREAKPOINT_FALLBACK_PX[bp]
    if (!root) {
      map[bp] = fallback
      continue
    }
    const raw = getComputedStyle(root).getPropertyValue(BP_VAR[bp]).trim()
    const n = Number.parseFloat(raw)
    map[bp] = Number.isFinite(n) ? n : fallback
  }
  return map
}
```

活动断点判定迁为应用内函数，保留 xs 至 2xl 顺序、每项覆盖值与最后匹配项规则。

```ts
import {
  GRID_BREAKPOINT_ORDER,
  RESPONSIVE_BREAKPOINT_FALLBACK_PX,
  type Breakpoint
} from '@expcat/tigercat-core'

export function resolveActiveGridBreakpoint(
  width: number,
  px: Partial<Record<Breakpoint, number>> = {}
): Breakpoint {
  let active: Breakpoint = 'xs'
  for (const bp of GRID_BREAKPOINT_ORDER) {
    const min = px[bp] ?? RESPONSIVE_BREAKPOINT_FALLBACK_PX[bp]
    if (width >= min) active = bp
  }
  return active
}
```

宽度从 xs 起逐项比较，取最后一个满足 `width >= min` 的断点。每项可用 px 覆盖，未覆盖项回退 token 表。

### D001 C05-F06 三个仓内无调用的布局辅助函数

根入口移除了 `descriptionsTitleDomId`、`resolveListRowKey`、`isCornerResizeHandle` 三个具名导出，定义一并删除，原导入会失败。外部调用者未知，迁为应用内等价小函数，以下实现已按当前源码逐字核对空值与回退行为。

```diff
- import { descriptionsTitleDomId, resolveListRowKey, isCornerResizeHandle } from '@expcat/tigercat-core'
+ import { descriptionsTitleDomId, resolveListRowKey, isCornerResizeHandle } from './layout-helpers'
```

```ts
import type { ResizeHandlePosition } from '@expcat/tigercat-core'

export function descriptionsTitleDomId(scopeId: string): string {
  return 'tiger-descriptions-title-' + scopeId.replace(/:/g, '')
}

export function resolveListRowKey(
  item: Record<string, unknown>,
  rowKey: string | ((item: Record<string, unknown>, index: number) => string | number),
  index: number
): string | number {
  const raw = typeof rowKey === 'function' ? rowKey(item, index) : item[rowKey]
  return (raw ?? index) as string | number
}

export function isCornerResizeHandle(handle: ResizeHandlePosition): boolean {
  return ['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(handle)
}
```

`descriptionsTitleDomId` 去掉 scopeId 中的冒号再拼接前缀。`resolveListRowKey` 先按函数或字段名取原始 key，原始值为 null 或 undefined 时回退 index，0 与空字符串不回退。`isCornerResizeHandle` 只对四个角返回 true，边与其余值返回 false。

### D001 C07-F05 四个仓内无生产调用的 Core helper

根入口移除了 `getInputNumberStatusClasses`、`getInputNumberFocusRingColor`、`normalizeNumberKeyboardValue`、`getNumberKeyboardAction` 四个具名导出，定义与专属测试一并删除。仍供 wrapper 使用的状态映射、`NumberKeyboardAction` 类型与混合测试的其余断言保留。外部消费未知，迁为应用内等价小函数。

```diff
- import {
-   getInputNumberStatusClasses,
-   getInputNumberFocusRingColor,
-   normalizeNumberKeyboardValue,
-   getNumberKeyboardAction
- } from '@expcat/tigercat-core'
+ import {
+   getInputNumberStatusClasses,
+   getInputNumberFocusRingColor,
+   normalizeNumberKeyboardValue,
+   getNumberKeyboardAction
+ } from './input-number-helpers'
```

前两者的消费方保留需要的 status 到 Tailwind class 映射。

```ts
import type { InputStatus, NumberKeyboardKey, NumberKeyboardAction } from '@expcat/tigercat-core'

const STATUS_BORDER: Record<InputStatus, string> = {
  default: 'border-[var(--tiger-border)]',
  error: 'border-[var(--tiger-error)]',
  success: 'border-[var(--tiger-success)]',
  warning: 'border-[var(--tiger-warning)]'
}

export function getInputNumberStatusClasses(status: InputStatus = 'default'): string {
  return STATUS_BORDER[status]
}

export function getInputNumberFocusRingColor(status: InputStatus = 'default'): string {
  if (status === 'error') return 'ring-[var(--tiger-error)]'
  if (status === 'success') return 'ring-[var(--tiger-success)]'
  if (status === 'warning') return 'ring-[var(--tiger-warning)]'
  return 'ring-[var(--tiger-focus-ring)]'
}

export function normalizeNumberKeyboardValue(value: unknown): string {
  return value == null ? '' : String(value)
}

export function getNumberKeyboardAction(key: NumberKeyboardKey): NumberKeyboardAction {
  if (key.type === 'delete') return 'delete'
  if (key.type === 'confirm') return 'confirm'
  return 'input'
}
```

`getInputNumberStatusClasses` 与 `getInputNumberFocusRingColor` 的默认参数为 default，undefined 走默认值，null 与未知 status 分别返回 undefined 与默认聚焦环色。`normalizeNumberKeyboardValue` 把 null 与 undefined 归空字符串，其余 `String(value)`。`getNumberKeyboardAction` 按 key.type 对 delete、confirm 返回对应值，其余返回 input。

### D001 C08-F10 六个 Core 公开 helper 在仓内无生产调用

Core 根入口移除了 `getSelectSizeClasses`、`getSelectPanelStyle`、`formatTagRejectAnnouncement`、`getTagsHiddenValues`、`getTagsInputErrorClasses`、`getSelectVirtualRange` 六个具名导出，定义与专属测试断言一并删除。共享的 SELECT_TRIGGER_PAD_Y 映射仍由 `getSelectTriggerClasses` 使用，`getFieldMessageClasses` 与 `fixedSizeStrategy` 保留在根入口，同一测试中的分组、creatable 与活动行对齐断言保留。

```diff
- import {
-   getSelectSizeClasses,
-   getSelectPanelStyle,
-   formatTagRejectAnnouncement,
-   getTagsHiddenValues,
-   getTagsInputErrorClasses,
-   getSelectVirtualRange
- } from '@expcat/tigercat-core'
+ import { getFieldMessageClasses, fixedSizeStrategy } from '@expcat/tigercat-core'
```

`getSelectSizeClasses(size)` 由调用方保留尺寸映射，按 size 取值。

```ts
const SELECT_SIZE_CLASSES = {
  sm: 'text-sm py-1.5',
  md: 'text-base py-2',
  lg: 'text-lg py-2.5'
} as const

const classes = SELECT_SIZE_CLASSES[size]
```

这份映射只覆盖触发器的字号与纵向内边距，完整的触发器样式仍用 `getSelectTriggerClasses`。

`getSelectPanelStyle(listHeight)` 改为内联对象，保留数值转字符串行为。

```ts
const panelStyle = { maxHeight: `${listHeight}px` }
```

`formatTagRejectAnnouncement(template, rejection)` 改为两次 replace，每个占位符只替换第一次出现，先 `{tag}` 后 `{reason}`。

```ts
const announcement = template.replace('{tag}', rejection.tag).replace('{reason}', rejection.reason)
```

`getTagsHiddenValues(tags)` 直接使用 `tags`。原函数返回同一数组引用，迁移后不要复制或拼接。

```ts
const hiddenValues = tags
```

`getTagsInputErrorClasses(size)` 改调 `getFieldMessageClasses(size, 'error')`，省略 size 时仍默认 `md`。

```ts
const errorClasses = getFieldMessageClasses(size, 'error')
```

`getSelectVirtualRange(top, height, count, itemHeight, overscan)` 改调 `fixedSizeStrategy`，保留参数顺序、默认 overscan 5、包含末端的范围与无效高度语义。itemHeight 为 0、负数或非有限数时得到空范围，不抛错。

```ts
const range = fixedSizeStrategy(itemHeight).getRange(
  top,
  height,
  count,
  overscan === undefined ? 5 : overscan
)
```

### D001 C09-F11 四个 C09 Core 根导出没有仓内生产调用

Core 根入口移除了 `AUTO_COMPLETE_INVALID_VALUE`、`coerceAutoCompleteFormValue`、`resolveAutoCompleteActiveIndex`、`getMentionsActiveIndex` 四个具名导出，定义一并删除。`sanitizeAutoCompleteExternalValue`、`getInitialPickerActiveIndex`、`getPickerNavigationIndex` 保留在根入口。Mentions 测试的两个导航边界断言改用 `getPickerNavigationIndex`，输入不变。

```diff
- import {
-   AUTO_COMPLETE_INVALID_VALUE,
-   coerceAutoCompleteFormValue,
-   resolveAutoCompleteActiveIndex,
-   getMentionsActiveIndex
- } from '@expcat/tigercat-core'
+ import {
+   sanitizeAutoCompleteExternalValue,
+   getInitialPickerActiveIndex,
+   getPickerNavigationIndex
+ } from '@expcat/tigercat-core'
```

`AUTO_COMPLETE_INVALID_VALUE` 在应用内保留同文案，或改用应用自己的本地化文案。

```ts
const AUTO_COMPLETE_INVALID_VALUE = 'This value can’t be shown.'
```

`coerceAutoCompleteFormValue(value)` 改取 `sanitizeAutoCompleteExternalValue(value).value`。空值、字符串与有限数字照旧，其余输入得到 `undefined`。

```ts
const formValue = sanitizeAutoCompleteExternalValue(value).value
```

`resolveAutoCompleteActiveIndex(items, current, activeFirst)` 改为应用内表达式，保留合法范围外的正索引回退和既有负索引语义。空列表返回 -1，activeFirst 取首个可用项，current 越界返回 -1，负索引原样返回。

```ts
const activeIndex =
  items.length === 0
    ? -1
    : activeFirst
      ? getInitialPickerActiveIndex(items, true)
      : current >= items.length
        ? -1
        : current
```

`getMentionsActiveIndex(options, current, key)` 改调 `getPickerNavigationIndex(options, current, key)`，沿用默认禁用跳过及不循环。

```ts
const activeIndex = getPickerNavigationIndex(options, current, key)
```

### D001 C10-F08 13 个 Core 根导出缺少可达的仓内生产消费者

`@expcat/tigercat-core` 根入口移除了下列 13 个 Cascader、TreeSelect 和 Transfer 辅助导出。Vue 和 React 的组件入口与用法不变。两端应用都从 Core 根入口导入下列替代项，并同步更新命名空间访问和类型引用。

```diff
- cascaderTrailingSlotClasses
+ selectTrailingSlotClasses
- cascaderSearchInputClasses
+ selectSearchInputClasses
- cascaderSearchWrapClasses
+ selectSearchWrapClasses
- treeSelectTrailingSlotClasses
+ selectTrailingSlotClasses
- treeSelectSearchClasses
+ selectSearchInputClasses
- treeSelectSearchWrapClasses
+ selectSearchWrapClasses
- getTreeSelectDropdownClasses(virtual)
+ treeSelectDropdownClasses
- getTreeSelectVirtualAlignScrollTop(...args)
+ getTreeVirtualAlignScrollTop(...args)
- alignTreeSelectVirtualScroll(...args)
+ alignTreeVirtualScroll(...args)
- getTransferButtonClasses(disabled)
+ resolveButtonClasses({ variant: 'outline', size: 'sm', disabled })
- getCascaderPanelStyle(height)
+ ({ maxHeight: String(height) + 'px' })
- getCascaderOptionsAtLevel(options, path, level)
+ getCascaderColumns(options, path.slice(0, level))[level]?.options ?? []
- getCascaderOptionPath(options, path)
+ optionPath(options, path)
```

面板样式只保留 `maxHeight`。`getCascaderColumnStyle` 还会设置 `height`，直接套用会固定面板高度。TreeSelect 下拉框类名不随 `virtual` 变化。若原实参有副作用，仍要在原调用位置求值一次。

```diff
- const classes = getTreeSelectDropdownClasses(readVirtual())
+ readVirtual()
+ const classes = treeSelectDropdownClasses
```

在应用内实现 `optionPath`，逐级按 `String(value)` 取首个匹配，遇到缺失立即返回已匹配的原对象。空标签会保留，显式叶节点如果还有 `children` 也会继续查找。`getCascaderDisplaySegments` 返回标签和解析数量，并为未解析的各段补上 `String(value)`，不能替代选项对象数组。

```ts
import { findCascaderOption, type CascaderOption, type CascaderValue } from '@expcat/tigercat-core'

function optionPath(options: CascaderOption[], path: CascaderValue): CascaderOption[] {
  const result: CascaderOption[] = []
  let siblings = options
  for (const value of path) {
    const match = findCascaderOption(siblings, value)
    if (!match) break
    result.push(match)
    siblings = match.children ?? []
  }
  return result
}
```

### D001 C11-F09 14 个 Core 根导出在仓内没有引用

`@expcat/tigercat-core` 根入口移除了下列 14 个日历、日期和时间辅助导出。Vue 和 React 应用按同一方式迁移，组件用法不变。

```diff
- isSameCalendarDay(a, b)
+ isSameDay(a, b)
- calendarGridClasses
+ 'grid grid-cols-7'
- calendarUnitSegments(value, unit)
+ readSegments(value, unit)
- calendarUnitFromSegments(s, unit)
+ buildSegments(s, unit)
- toggleCalendarUnitValue(values, next)
+ values.includes(next) ? values.filter(x => x !== next) : [...values, next]
- shiftCalendarMonth(y, m, delta)
+ const d = new Date(y, m + delta, 1)
+ const shifted = { year: d.getFullYear(), month: d.getMonth() }
- isDatePickerRangeComplete(v)
+ v[0] != null && v[1] != null
- datePickerBaseClasses
+ 'relative inline-block w-full'
- formatTimeDisplay(h, m, s, format, showSeconds)
+ formatTimeDisplayWithLocale(h, m, s, format, showSeconds)
- getCurrentTime(showSeconds)
+ const now = new Date()
+ formatTime(now.getHours(), now.getMinutes(), now.getSeconds(), showSeconds)
- isTimePickerRangeComplete(value)
+ Boolean(value && value[0] && value[1])
- mobileSelectColumnCount(format, showSeconds)
+ visibleTimePickerColumns(format, showSeconds).length as 2 | 3 | 4
- resolveTimePickerNow(now, constraints)
+ readNow(now, constraints)
- getTimePickerPeriodButtonClasses(selected)
+ getTimePickerItemClasses(selected, false)
```

从 Core 根入口导入替代函数。月份偏移的输入和返回值都从 0 起算。时间显示沿用默认参数，省略最后的 locale 可保留英文 AM/PM。时间区间要排除空字符串，需要类型收窄时在应用内声明谓词。

```ts
import type { TimePickerRangeTuple } from '@expcat/tigercat-core'

function hasBothTimes(value: TimePickerRangeTuple | null): value is [string, string] {
  return Boolean(value && value[0] && value[1])
}
```

**读写日期分段**

在应用内保留下列转换。读取时按本地时间拆分，带偏移的日期时间先换算到本地。解析失败得到五个空字符串。写回时，年份不是正整数或时间戳无效会返回 `null`，其余沿用 `new Date` 的进位规则。例如 2024 年 2 月 30 日写回为 `2024-03-01`，直接读取 `2024-02-30` 则得到空段。

```ts
import {
  isCalendarUnitValue,
  padTwo,
  toCalendarDate,
  type CalendarSegments,
  type CalendarUnit
} from '@expcat/tigercat-core'

function parseCalendarUnitLocal(value: string, unit: CalendarUnit): Date | null {
  if (!isCalendarUnitValue(value, unit)) return null
  if (unit === 'date') return toCalendarDate(value)
  if (unit === 'datetime') {
    const date = new Date(value.length === 16 ? `${value}:00` : value)
    return Number.isNaN(date.getTime()) ? null : date
  }
  const year = Number(value.slice(0, 4))
  if (unit === 'year') return new Date(year, 0, 1)
  if (unit === 'month') return new Date(year, Number(value.slice(5)) - 1, 1)
  if (unit === 'quarter') return new Date(year, (Number(value.slice(6)) - 1) * 3, 1)
  // ISO 周的第一周包含 1 月 4 日，取该周的周一。
  const monday = new Date(Date.UTC(year, 0, 4))
  const week = Number(value.slice(6))
  monday.setUTCDate(5 - (monday.getUTCDay() || 7) + (week - 1) * 7)
  return new Date(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate())
}

function readSegments(value: string, unit: CalendarUnit): CalendarSegments {
  const date = parseCalendarUnitLocal(value, unit)
  if (!date) return { year: '', month: '', day: '', hour: '', minute: '' }
  return {
    year: String(date.getFullYear()),
    month: padTwo(date.getMonth() + 1),
    day: padTwo(date.getDate()),
    hour: padTwo(date.getHours()),
    minute: padTwo(date.getMinutes())
  }
}

function formatCalendarUnitLocal(date: Date, unit: CalendarUnit): string {
  const y = date.getFullYear()
  const m = date.getMonth()
  const d = date.getDate()
  if (unit === 'year') return String(y)
  if (unit === 'month') return `${y}-${padTwo(m + 1)}`
  if (unit === 'quarter') return `${y}-Q${Math.floor(m / 3) + 1}`
  if (unit === 'week') {
    const thursday = new Date(Date.UTC(y, m, d))
    thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7))
    const year = thursday.getUTCFullYear()
    const days = (thursday.getTime() - Date.UTC(year, 0, 1)) / 86400000
    return `${year}-W${padTwo(Math.ceil((days + 1) / 7))}`
  }
  const day = `${y}-${padTwo(m + 1)}-${padTwo(d)}`
  return unit === 'datetime'
    ? `${day}T${padTwo(date.getHours())}:${padTwo(date.getMinutes())}`
    : day
}

function buildSegments(s: Partial<CalendarSegments>, unit: CalendarUnit): string | null {
  const year = Number(s.year)
  const month = Number(s.month || '1')
  const day = Number(s.day || '1')
  const hour = Number(s.hour || '0')
  const minute = Number(s.minute || '0')
  if (!Number.isInteger(year) || year < 1) return null
  const date = new Date(year, (month || 1) - 1, day || 1, hour, minute)
  return Number.isNaN(date.getTime()) ? null : formatCalendarUnitLocal(date, unit)
}
```

**读取或提交当前时间**

只需提交时使用 `commitTimePickerNow(range, now ?? new Date(), constraints)`。如果对齐后的时间超出范围或被 `disabledTime` 禁用，提交会被拒绝，返回 `{ close: false, error: 'That time is not available.' }`。

需要原来的 `{ text, parts, aligned }` 和开发告警时，在应用内保留以下函数。它只做步长对齐，不检查禁用时间。隐藏秒时仍要比较秒值，例如 08:15:07 对齐为 08:15:00 时，虽然显示文本相同，`aligned` 仍为 `false`。

```ts
import {
  alignTimeToStep as alignTimeToStepLocal,
  devWarn,
  formatTime,
  type TimePickerConstraints
} from '@expcat/tigercat-core'

function readNow(now: Date | undefined, constraints: TimePickerConstraints) {
  const clock = now ?? new Date()
  const hours = clock.getHours()
  const minutes = clock.getMinutes()
  const seconds = clock.getSeconds()
  const parts = alignTimeToStepLocal({ hours, minutes, seconds }, constraints)
  const aligned = parts.hours === hours && parts.minutes === minutes && parts.seconds === seconds
  const display = () =>
    formatTime(parts.hours, parts.minutes, parts.seconds, constraints.showSeconds)
  if (!aligned) {
    const original = formatTime(hours, minutes, seconds, constraints.showSeconds)
    devWarn(
      'TimePicker.now',
      `Clock time ${original} is not on the configured step; using ${display()}.`
    )
  }
  return { text: display(), parts, aligned }
}
```

升级前请同时替换具名导入、命名空间访问和对应的类型引用。仍依赖旧入口的应用可先固定在 3.x。

### D001 C11-F11 33 个 Core 根导出的唯一直接外部消费来自测试

`@expcat/tigercat-core` 根入口移除了下列 33 个名字。Vue 和 React 应用按同一方式迁移。组件的默认值、事件和键盘操作不变。以下带 `Local` 的函数放在应用内，其余替代函数和类型从 Core 根入口导入。

**日历事件和倒计时**

```diff
- getCalendarEventsForDate(events, date)
+ buildCalendarDateCellExtra({
+   date, events, inCurrentMonth: true, today: false, selected: false, disabled: false
+ }).events
- getCountdownParts(ms)
+ createCountdownPayload(ms).parts
- padCountdownNumber(n, width)
+ String(Math.max(0, Math.floor(n))).padStart(width === undefined ? 2 : width, '0')
```

事件列表每次新建，保留原顺序和事件对象引用。倒计时取 `parts` 可保留毫秒余数。原调用只传一个参数时，直接用 `.padStart(2, '0')`。

**Cron 表达式与预设**

```diff
- defaultCronExpression
+ '* * * * *'
- defaultCronPresetValues
+ getDefaultCronPresets(labels).map(x => x.value)
- const parts = getCronExpressionParts(s)
+ const parts = s.trim().split(/\s+/).filter(Boolean)
- normalizeCronExpression(s)
+ parts.join(' ')
- getCronFieldValue(s, field)
+ parts.length === 5 ? parts[cronFieldMetas.findIndex(x => x.key === field)] : undefined
- validateCronExpression(s)
+ validateCronExpressionWithLabels(s)
```

`labels` 可用 `getCronEditorLabels()`。五个默认值相同，但旧数组是共享引用，`map` 每次返回新数组。此前原地修改默认值的应用请为每个实例传入自己的 `presets`，或保存自己的五项数组。空串拆分为 `[]`，归一化后仍为空串。校验空串通过，但不会创建调度规则。

**Cron 单字段和调度**

```diff
- parseCronFieldControl(raw)
+ parseCronFieldControlLocal(raw)
- seedCronFieldDraft(raw, sticky)
+ seedCronFieldDraftLocal(raw, sticky)
- buildCronFieldValue(control, meta)
+ buildCronFieldValueLocal(control, meta)
- validateCronField(value, meta, labels)
+ validateCronFieldLocal(value, meta, labels)
- parseCronSchedule(s)
+ parseCronScheduleLocal(s)
- nextCronRun(s, from)
+ nextCronRunLocal(s, from)
```

已有完整五段表达式时，可用 `seedCronFieldDrafts(s, stickyMap)[field]` 读取草稿。已有合法数字草稿时，可用 `buildCronFieldValueFromDraft(draft, meta)`。空步长草稿会得到 `*/`，需要旧缺数回退时用下面的函数。内置字段的整式错误可读 `getCronFieldIssue(result, meta.key)?.message ?? null`。孤立字段要保留必填校验、自定义上下限和逗号列表的首条错误。

```ts
import {
  createEmptyCronFieldDraft,
  validateCronExpressionWithLabels,
  type CronEditorValidationLabels,
  type CronFieldControl,
  type CronFieldDraft,
  type CronFieldMeta,
  type CronFieldMode,
  type CronSchedule
} from '@expcat/tigercat-core'

function parseCronFieldControlLocal(text: string): CronFieldControl {
  const raw = text.trim() || '*'
  if (raw === '*') return { mode: 'any', raw }
  const every = raw.match(/^\*\/(\d+)$/)
  if (every) return { mode: 'every', step: Number(every[1]), raw }
  if (/^\d+$/.test(raw)) return { mode: 'specific', value: Number(raw), raw }
  const range = raw.match(/^(\d+)-(\d+)$/)
  if (range) return { mode: 'range', start: Number(range[1]), end: Number(range[2]), raw }
  return { mode: 'custom', raw }
}

function seedCronFieldDraftLocal(raw: string | undefined, sticky?: CronFieldMode): CronFieldDraft {
  if (!raw?.trim()) return { ...createEmptyCronFieldDraft(), mode: sticky ?? 'any' }
  const c = parseCronFieldControlLocal(raw)
  return {
    mode: sticky === 'custom' ? sticky : c.mode,
    raw: c.raw,
    valueText: String(c.value ?? ''),
    startText: String(c.start ?? ''),
    endText: String(c.end ?? ''),
    stepText: String(c.step ?? '')
  }
}

function buildCronFieldValueLocal(c: CronFieldControl, meta: CronFieldMeta): string {
  if (c.mode === 'any') return '*'
  if (c.mode === 'every') return Number.isFinite(c.step) ? '*/' + c.step : c.raw.trim() || '*/1'
  if (c.mode === 'specific')
    return Number.isFinite(c.value) ? String(c.value) : c.raw.trim() || String(meta.min)
  if (c.mode === 'range') {
    return Number.isFinite(c.start) && Number.isFinite(c.end)
      ? `${c.start}-${c.end}`
      : c.raw.trim() || `${meta.min}-${meta.max}`
  }
  return c.raw.trim() || '*'
}

function validateCronFieldLocal(
  value: string,
  meta: CronFieldMeta,
  labels: CronEditorValidationLabels = {}
): string | null {
  const { min, max, label } = meta
  const message = (s: string) =>
    s.replace('{field}', label).replace('{min}', String(min)).replace('{max}', String(max))
  const inRange = (s: string, low: number) =>
    /^\d+$/.test(s) && Number.isInteger(Number(s)) && Number(s) >= low && Number(s) <= max
  if (!value.trim()) return message(labels.fieldRequiredError ?? '{field} is required')
  for (const part of value.trim().split(',')) {
    const [base, step, extra] = part.split('/')
    if (extra !== undefined)
      return message(labels.invalidStepError ?? '{field} has an invalid step expression')
    if (step !== undefined && !inRange(step, 1))
      return message(labels.stepRangeError ?? '{field} step must be between 1 and {max}')
    if (base === '*') continue
    if (!/^\d+(-\d+)?$/.test(base))
      return message(
        labels.invalidFieldError ?? '{field} must be *, a number, a range, a step, or a comma list'
      )
    const [a, b = a] = base.split('-')
    if (!inRange(a, min) || !inRange(b, min))
      return message(labels.fieldRangeError ?? '{field} must be between {min} and {max}')
    if (Number(a) > Number(b))
      return message(
        labels.rangeOrderError ?? '{field} range start must be less than or equal to end'
      )
  }
  return null
}
```

只显示提示可继续用 `describeCronExpression` 和 `describeNextCronRun`。读取集合或时间戳时，调度器要保留周日 7 同时匹配 0、日和星期均受限时任一命中即可，以及当地时间的夏令时规则。下例先校验再展开，跳过当前分钟，最多向后查八年。

```ts
function parseCronScheduleLocal(s: string): CronSchedule | null {
  if (!s.trim() || !validateCronExpressionWithLabels(s).valid) return null
  const parts = s.trim().split(/\s+/)
  function expand(part: string, min: number, max: number): Set<number> {
    const result = new Set<number>()
    for (const token of part.split(',')) {
      const [base, step] = token.split('/')
      const [a, b] = base.split('-')
      const start = a === '*' ? min : Number(a)
      const end = b ? Number(b) : step || a === '*' ? max : start
      for (let n = start; n <= end; n += Number(step ?? 1)) result.add(n)
    }
    return result
  }
  const dayOfWeek = expand(parts[4], 0, 7)
  if (dayOfWeek.has(7)) dayOfWeek.add(0)
  return {
    minute: expand(parts[0], 0, 59),
    hour: expand(parts[1], 0, 23),
    dayOfMonth: expand(parts[2], 1, 31),
    month: expand(parts[3], 1, 12),
    dayOfWeek,
    dayOfMonthAny: parts[2] === '*',
    dayOfWeekAny: parts[4] === '*'
  }
}

function nextCronRunLocal(s: string, from = new Date()): Date | null {
  const rule = parseCronScheduleLocal(s)
  if (!rule) return null
  const d = new Date(from)
  d.setSeconds(0, 0)
  d.setMinutes(d.getMinutes() + 1)
  const limit = new Date(d)
  limit.setFullYear(limit.getFullYear() + 8)
  while (d < limit) {
    const dom = rule.dayOfMonth.has(d.getDate())
    const dow = rule.dayOfWeek.has(d.getDay())
    const matches = rule.dayOfMonthAny ? dow : rule.dayOfWeekAny ? dom : dom || dow
    if (!rule.month.has(d.getMonth() + 1) || !matches) {
      d.setDate(d.getDate() + 1)
      d.setHours(0, 0, 0, 0)
    } else if (!rule.hour.has(d.getHours())) {
      d.setHours(d.getHours() + 1, 0, 0, 0)
    } else if (rule.minute.has(d.getMinutes()) && d > from) {
      return d
    } else {
      d.setMinutes(d.getMinutes() + 1)
    }
  }
  return null
}
```

**日期、星期和月历缓存**

```diff
- toAsciiDigits(text)
+ toAsciiDigitsLocal(text)
- formatDateWithLocale(date, locale, options)
+ formatDateWithLocaleLocal(date, locale, options)
- normalizeDate(d)
+ midnightLocal(d)
- getDaysInMonth(y, m)
+ new Date(y, m + 1, 0).getDate()
- getFirstDayOfMonth(y, m)
+ new Date(y, m, 1).getDay()
- clearCalendarMonthDaysCache()
+ map.clear()
- getCalendarMonthDaysCacheSize()
+ map.size
- getMonthNames(locale)
+ getMonthNamesLocal(locale)
- getDayNames(locale, weekStartsOn)
+ getDayNamesLocal(locale, weekStartsOn)
- isToday(d, now)
+ isSameDay(d, now === undefined ? new Date() : now)
- getDatePickerCalendarCellState(input)
+ getDatePickerCalendarCellStateLocal(input)
```

月份从 0 起算。`map` 是应用自己维护的缓存。`map.clear()` 和 `map.size` 只能清理、观测该缓存，无法操作包内共享的 48 项月历缓存。仍需直接控制包内缓存的应用请固定旧版。

解析日期直接用 `parseDate(text, format, locale)`。处理任意文本时，下面的表按旧版每组十个数字的起始码点转换，其他字符原样保留。

```ts
import {
  formatDate,
  isSameDay,
  type DatePickerCalendarCellStateInput,
  type WeekStartsOn
} from '@expcat/tigercat-core'

const ND_DIGIT_BASES: readonly number[] = [
  0x30, 0x660, 0x6f0, 0x7c0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66, 0xde6,
  0xe50, 0xed0, 0xf20, 0x1040, 0x1090, 0x17e0, 0x1810, 0x1946, 0x19d0, 0x1a80, 0x1a90, 0x1b50,
  0x1bb0, 0x1c40, 0x1c50, 0xa620, 0xa8d0, 0xa900, 0xa9d0, 0xa9f0, 0xaa50, 0xabf0, 0xff10, 0x104a0,
  0x10d30, 0x10d40, 0x11066, 0x110f0, 0x11136, 0x111d0, 0x112f0, 0x11450, 0x114d0, 0x11650, 0x116c0,
  0x116d0, 0x116da, 0x11730, 0x118e0, 0x11950, 0x11bf0, 0x11c50, 0x11d50, 0x11da0, 0x11f50, 0x16130,
  0x16a60, 0x16ac0, 0x16b50, 0x16d70, 0x1ccf0, 0x1d7ce, 0x1d7d8, 0x1d7e2, 0x1d7ec, 0x1d7f6, 0x1e140,
  0x1e2f0, 0x1e4f0, 0x1e5f1, 0x1e950, 0x1fbf0
]

function toAsciiDigitsLocal(text: string): string {
  return Array.from(text, (ch) => {
    const cp = ch.codePointAt(0)!
    const base = ND_DIGIT_BASES.find((n) => cp >= n && cp < n + 10)
    return base === undefined ? ch : String(cp - base)
  }).join('')
}

function formatDateWithLocaleLocal(
  date: Date | null,
  locale?: string,
  options: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit' }
): string {
  if (!date || Number.isNaN(date.getTime())) return ''
  if (!locale) return formatDate(date)
  try {
    return new Intl.DateTimeFormat(locale, options).format(date) || formatDate(date)
  } catch {
    return formatDate(date)
  }
}

function longNames(
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
  dateAt: (i: number) => Date,
  fallback: string[]
): string[] {
  if (!locale) return fallback
  try {
    const fmt = new Intl.DateTimeFormat(locale, options)
    const names = fallback.map((_, i) => fmt.format(dateAt(i)))
    return names.every(Boolean) ? names : fallback
  } catch {
    return fallback
  }
}

function getMonthNamesLocal(locale?: string): string[] {
  return longNames(
    locale,
    { month: 'long' },
    (i) => new Date(2020, i, 1),
    'January February March April May June July August September October November December'.split(
      ' '
    )
  )
}

function getDayNamesLocal(locale?: string, weekStartsOn: WeekStartsOn = 0): string[] {
  const days = longNames(
    locale,
    { weekday: 'long' },
    (i) => new Date(2021, 7, i + 1),
    'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ')
  )
  return days.slice(weekStartsOn).concat(days.slice(0, weekStartsOn))
}

function midnightLocal(d: Date): Date {
  const copy = new Date(d)
  copy.setHours(0, 0, 0, 0)
  return copy
}

function getDatePickerCalendarCellStateLocal(input: DatePickerCalendarCellStateInput) {
  const { date, selectedDate = null, isRangeMode = false } = input
  const [start, end] = input.selectedRange ?? [null, null]
  const day = midnightLocal(date)
  const isRangeStart = isRangeMode && isSameDay(date, start)
  const isRangeEnd = isRangeMode && isSameDay(date, end)
  const isInRange = Boolean(
    isRangeMode && start && end && day >= midnightLocal(start) && day <= midnightLocal(end)
  )
  const isSelected = isRangeMode ? isRangeStart || isRangeEnd : isSameDay(date, selectedDate)
  const isDisabled = Boolean(input.isDateDisabled?.(date))
  return {
    iso: formatDate(date),
    isCurrentMonthDay: input.isCurrentMonth?.(date) ?? true,
    isSelected,
    isTodayDay: input.now !== null && isSameDay(date, input.now ?? new Date()),
    isDisabled,
    isInRange,
    isRangeStart,
    isRangeEnd
  }
}
```

**日历单位**

```diff
- formatCalendarUnit(d, unit, tz)
+ formatZonedUnitLocal(d, unit, tz)
- parseCalendarUnit(s, unit)
+ parseCalendarUnitLocal(s, unit)
```

有效本地日期可直接用 `formatDate(d, 'yyyy-MM-dd')`，严格的 `yyyy-MM-dd` 字符串可用 `toCalendarDate(s)`。后者还接受其他格式。要保留旧格式检查、ISO 周所属年和日期时间偏移，请复用上方 C11-F09「读写日期分段」的 `parseCalendarUnitLocal` 和 `formatCalendarUnitLocal`，再补上时区处理。无效日期的旧格式化结果可能包含 `NaN`，而 `formatDate` 返回空串。

```ts
import { dateInTimeZone } from '@expcat/tigercat-core'

function formatZonedUnitLocal(d: Date, unit: CalendarUnit, tz?: string): string {
  const local = tz ? dateInTimeZone(d, tz) : d
  const text = formatCalendarUnitLocal(local, unit)
  if (!tz || unit !== 'datetime') return text
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      timeZoneName: 'longOffset',
      hour: '2-digit'
    })
    const match = fmt.format(d).match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/)
    if (!match || !(Number(match[2]) || Number(match[3]))) return text + 'Z'
    return text + match[1] + match[2].padStart(2, '0') + ':' + (match[3] ?? '00')
  } catch {
    const utc = Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate(),
      d.getUTCHours(),
      d.getUTCMinutes(),
      d.getUTCSeconds()
    )
    const minutes = Math.round((local.getTime() - utc) / 60000)
    const abs = Math.abs(minutes)
    return text + (minutes >= 0 ? '+' : '-') + padTwo(Math.floor(abs / 60)) + ':' + padTwo(abs % 60)
  }
}
```

**输入草稿和时间选项**

```diff
- parseTypedDatePickerValue(s, format, range, locale)
+ parseTypedDatePickerValueLocal(s, format, range, locale)
- parseTypedTimePickerValue(s, format, seconds, range, labels)
+ parseTypedTimePickerValueLocal(s, format, seconds, range, labels)
- isHourOptionDisabled(h, c, period)
+ isHourOptionDisabledLocal(h, c, period)
- isMinuteOptionDisabled(m, c, draft)
+ isMinuteOptionDisabledLocal(m, c, draft)
- getTimePickerOptionAriaLabel(n, unit, locale, overrides)
+ const labels = getTimePickerLabels(locale, overrides)
+ String(n).padStart(2, '0') + ' ' + labels[unit]
```

提交完整输入时用 `resolveTypedDatePickerCommit(s, format, range, locale, bounds)` 或 `resolveTypedTimePickerCommit(s, constraints, range, labels)`，按 `ok` 读取 `value` 或 `reason`。这些入口会校验范围和缺失端点。要在编辑中保留单边输入，用下面的解析。日期保留输入顺序，时间按格式化后的值升序排列。两种钟制都能识别传入的时段标签。下例直接复用 Core 仍导出的 `clampTimeRange` 和 `isTimeSlotDisabled`。

```ts
import {
  formatTime,
  parseDate,
  parseTime,
  generateHours,
  generateMinutes,
  generateSeconds,
  to24HourFormat,
  isTimeSlotDisabled,
  clampTimeRange,
  type DateFormat,
  type DatePickerRangeTuple,
  type TimeFormat,
  type TimePickerConstraints,
  type TimePickerDraft
} from '@expcat/tigercat-core'

function parseTypedDatePickerValueLocal(
  s: string,
  format: DateFormat,
  range: boolean,
  locale?: string
): Date | DatePickerRangeTuple | null {
  const text = s.trim()
  if (!text) return null
  if (!range) return parseDate(text, format, locale)
  const [a, b] = text.split(/\s+-\s+/)
  return [parseDate(a, format, locale), b === undefined ? null : parseDate(b, format, locale)]
}

function parseTypedTimePickerValueLocal(
  s: string,
  _format: TimeFormat,
  seconds: boolean,
  range: boolean,
  periodLabels?: { am: string; pm: string }
) {
  const text = s.trim()
  if (!text) return null
  function one(chunk: string) {
    const p = parseTime(chunk, { periodLabels })
    return p ? formatTime(p.hours, p.minutes, p.seconds, seconds) : null
  }
  if (!range) return one(text)
  const [a, b] = text.split(/\s+-\s+/)
  return clampTimeRange(one(a), b === undefined ? null : one(b))
}

function allDisabled(hours: number[], minutes: number[], c: TimePickerConstraints): boolean {
  const seconds = c.showSeconds ? generateSeconds(c.secondStep) : [0]
  return hours.every((h) =>
    minutes.every((m) =>
      seconds.every((s) => isTimeSlotDisabled({ hours: h, minutes: m, seconds: s }, c))
    )
  )
}

function isHourOptionDisabledLocal(
  h: number,
  c: TimePickerConstraints,
  period: 'AM' | 'PM' | null
) {
  const hours =
    c.format !== '12'
      ? [h]
      : period
        ? [to24HourFormat(h, period)]
        : [to24HourFormat(h, 'AM'), to24HourFormat(h, 'PM')]
  return allDisabled(hours, generateMinutes(c.minuteStep), c)
}

function isMinuteOptionDisabledLocal(m: number, c: TimePickerConstraints, draft: TimePickerDraft) {
  const hours = draft.parts ? [draft.parts.hours] : generateHours(c.hourStep, '24')
  return allDisabled(hours, [m], c)
}
```

已有面板数据时，从 `buildTimePickerColumns({ instanceId, draft, constraints: c, labels, periodLabels })` 返回的对应列读取选项的 `disabled`。面板只列出符合步长的选项，单独查询任意数值时用上面的函数。升级前请同时替换具名导入、命名空间读取和类型引用。

### D001 C12-F03 三个 SchemaForm 子路径导出在仓内没有调用

`@expcat/tigercat-core/schema-form` 移除了 `mergeSchemaFormConditions`、`fieldConditionOf` 和 `schemaFormExtraClasses`。Vue 和 React 的 SchemaForm 用法不变。

```diff
- import { mergeSchemaFormConditions, fieldConditionOf, schemaFormExtraClasses } from '@expcat/tigercat-core/schema-form'
+ import { collectSchemaFormConditions } from '@expcat/tigercat-core/schema-form'
+ import { classNames, getFieldMessageClasses } from '@expcat/tigercat-core'

- const conditions = mergeSchemaFormConditions(schema, overlay)
- const condition = fieldConditionOf(field)
- const extra = schemaFormExtraClasses
+ const conditions = collectSchemaFormConditions(schema, overlay)
+ const condition = field.condition
+ const extra = classNames('tiger-schema-form__extra', getFieldMessageClasses('md', 'hint'))
```

同名条件仍以 `overlay` 为准，条件对象沿用原引用。没有条件时返回 `undefined`。按路径合并表单值的代码继续用原子路径的 `mergeSchemaFormValuesByPath`。

### D001 C13-F07 四组工具有 11 个 Core 根导出没有仓内生产引用

`@expcat/tigercat-core` 根入口移除了 ColorPicker、ColorSwatch、ImageAnnotation 和 Signature 的 11 个辅助导出。直接调用这些工具的应用按下面的写法迁移，两端组件用法不变。

```diff
- import { seedColorPickerHsva, parseColorInput, hsvaToRgb, normalizeColorSwatchValue, getColorSwatchOptionKey } from '@expcat/tigercat-core'
+ import { parseColorToHsva, formatHsva, hsvToRgb, type ColorFormat } from '@expcat/tigercat-core'

- const seed = seedColorPickerHsva(value)
- const text = parseColorInput(raw, format, showAlpha)
- const rgba = hsvaToRgb(x)
- const normalized = normalizeColorSwatchValue(v)
- const key = getColorSwatchOptionKey(o)
+ const seed = parseColorToHsva(value)
+ function colorText(raw: string, format: ColorFormat = 'hex', showAlpha = false) {
+   const hsva = parseColorToHsva(raw)
+   return hsva ? formatHsva(hsva, format, showAlpha) : null
+ }
+ const text = colorText(raw, format, showAlpha)
+ const rgba = { ...hsvToRgb(x.h, x.s, x.v), a: Math.max(0, Math.min(1, x.a)) }
+ const normalized = v.trim().toLowerCase()
+ const key = `${o.groupIndex}-${o.index}-${o.value}`
```

空串和无效颜色仍返回 `null`。色块键使用选项原值，保留大小写和空白。

```diff
- import { getNextImageAnnotationTool, getPreviousImageAnnotationTool, clampImageAnnotationShapeIndex } from '@expcat/tigercat-core'
+ import { defaultImageAnnotationTools, type ImageAnnotationTool } from '@expcat/tigercat-core'

- const next = getNextImageAnnotationTool(current, tools)
- const prev = getPreviousImageAnnotationTool(current, tools)
- const active = clampImageAnnotationShapeIndex(index, count)
+ function stepTool(current: ImageAnnotationTool, direction: 1 | -1, tools = defaultImageAnnotationTools) {
+   const i = tools.indexOf(current)
+   if (i === -1) return tools[0] ?? 'select'
+   return tools[(i + direction + tools.length) % tools.length] ?? 'select'
+ }
+ const next = stepTool(current, 1, tools)
+ const prev = stepTool(current, -1, tools)
+ const active = count <= 0 ? -1 : index >= 0 && index < count ? index : 0
```

工具列表首尾循环。当前工具缺失时取首项，空表回退到 `'select'`。索引越界时在非空列表中回到 0，范围内的小数保持原值。

```diff
- import { COLOR_PICKER_INVALID_VALUE_TEXT, SIGNATURE_DEFAULT_HEIGHT, SIGNATURE_INVALID_VALUE } from '@expcat/tigercat-core'
- const colorError = COLOR_PICKER_INVALID_VALUE_TEXT
- const height = SIGNATURE_DEFAULT_HEIGHT
- const signatureError = SIGNATURE_INVALID_VALUE
+ const colorError = 'Enter a valid color.'
+ const height = 180
+ const signatureError = 'This signature can’t be shown.'
```

需要固定旧值时将这三个常量放在应用内。展示错误时优先读取当前语言的 `colorPicker.invalidValueText` 和 `signature.invalidValueText`。

### D001 C14-F09 图片工具与类型有 16 个 Core 根导出退役候选

`@expcat/tigercat-core` 根入口移除了 6 个图片工具、7 个样式别名和 3 个类型。使用 Vue 或 React 组件时保留原组件入口。自定义上传流程可在应用内保留旧的返回值、超限提示和读取错误。

```diff
- import { validateUploadFile, readFileAsDataUrl } from '@expcat/tigercat-core'
+ import { validateFileSize, formatBytes } from '@expcat/tigercat-core'

- const error = validateUploadFile(file, maxSize)
+ const error = file && !validateFileSize(file, maxSize)
+   ? new Error(`File size exceeds maximum of ${formatBytes(maxSize)}`)
+   : null

- const url = readFileAsDataUrl(selectedFile)
+ const url = new Promise<string>((resolve, reject) => {
+   const reader = new FileReader()
+   reader.onload = ev => resolve((ev.target?.result as string) ?? '')
+   reader.onerror = () => reject(reader.error ?? new Error('Failed to load file'))
+   reader.readAsDataURL(selectedFile)
+ })
```

没有文件或大小未超限时仍返回 `null`。在浏览器中读取文件，保留 `Promise<string>` 和原始 `reader.error`。

ImageCompare 组件会自行判断手柄。自定义指针入口需要先排除手柄及其子节点，再从目标元素或文本节点的父元素向上查找交互控件。

```diff
- import { isImageCompareInteractiveTarget } from '@expcat/tigercat-core'
- const interactive = isImageCompareInteractiveTarget(target, handle)
+ import { isImageCompareHandleTarget } from '@expcat/tigercat-core'
+ const selector = 'a, button, input, textarea, select, label, summary, [contenteditable], [role="button"], [role="link"], [role="slider"]'
+ function isInteractive(target: EventTarget | null, handle: EventTarget | null) {
+   if (isImageCompareHandleTarget(target, handle)) return false
+   const node = target as Node | null
+   const el = node?.nodeType === 1 ? (node as Element) : node?.parentElement
+   return !!el?.closest(selector)
+ }
+ const interactive = isInteractive(target, handle)
```

图片变换、非循环预览和裁剪宽高改用下列写法。预览的 `total` 传实际列表长度，外部输入先规范为非负整数。旧的宽高计算按最接近的 90° 倍数决定是否交换两边。`cropCanvas` 使用预览裁剪框的输出坐标，不能替代这个计算。

```diff
- import { calculateTransform, getPreviewNavState, cropOutputSize } from '@expcat/tigercat-core'
+ import { getLightboxNavState, normalizeRotation } from '@expcat/tigercat-core'

- const transform = calculateTransform(scale, x, y)
- const nav = getPreviewNavState(currentIndex, total)
- const size = cropOutputSize(width, height, rotation)
+ const transform = `translate(${x}px, ${y}px) scale(${scale})`
+ const nav = getLightboxNavState(currentIndex, total, false)
+ const quarter = Math.round(normalizeRotation(rotation) / 90) % 4
+ const size = quarter === 1 || quarter === 3 ? { width: height, height: width } : { width, height }
```

七个样式别名可直接替换为相同的 ImagePreview 字符串。以下写法保留本地变量名。

```diff
  import {
-   imageViewerBackdropClasses,
-   imageViewerImgClasses,
-   imageViewerToolbarClasses,
-   imageViewerToolbarBtnClasses,
-   imageViewerNavBtnClasses,
-   imageViewerCloseBtnClasses,
-   imageViewerCounterClasses
+   imagePreviewWrapperClasses as imageViewerBackdropClasses,
+   imagePreviewImgClasses as imageViewerImgClasses,
+   imagePreviewToolbarClasses as imageViewerToolbarClasses,
+   imagePreviewToolbarBtnClasses as imageViewerToolbarBtnClasses,
+   imagePreviewNavBtnClasses as imageViewerNavBtnClasses,
+   imagePreviewCloseBtnClasses as imageViewerCloseBtnClasses,
+   imagePreviewCounterClasses as imageViewerCounterClasses
  } from '@expcat/tigercat-core'
```

仍保存旧触发配置时，在应用里保留两值联合。Image 组件用 `preview` 和 `zoomOnHover` 分别控制预览和悬停缩放。组件属性类型按框架选择一组导入。

```diff
- import type { ImagePreviewTrigger } from '@expcat/tigercat-core'
+ type ImagePreviewTrigger = 'click' | 'hover'

  // React
- import type { ImageGroupProps, CropUploadProps } from '@expcat/tigercat-core'
+ import type { ImageGroupProps } from '@expcat/tigercat-react/ImageGroup'
+ import type { CropUploadProps } from '@expcat/tigercat-react/CropUpload'

  // Vue
- import type { ImageGroupProps, CropUploadProps } from '@expcat/tigercat-core'
+ import type { VueImageGroupProps as ImageGroupProps } from '@expcat/tigercat-vue/ImageGroup'
+ import type { CropUploadProps } from '@expcat/tigercat-vue/CropUpload'
```

框架类型的字段范围与旧 Core 类型有差异。React 的 ImageGroup 还接受原生 div 属性和 `onOpenChange` 等回调。两端的 CropUpload 都接受各自的 `style`，React 还接受 `children`。Vue 的 `CropUploadProps` 与 `VueCropUploadProps` 同型，原来的 `onCropComplete`、`onError` 改在模板上绑定 `@crop-complete`、`@error`。

跨框架模型只保留需要的共同字段，例如 `type GroupState = { preview?: boolean; open?: boolean; currentIndex?: number }` 和 `type UploadOptions = { accept?: string; disabled?: boolean; maxSize?: number }`。由各端绑定样式与回调。升级前一并替换具名导入、命名空间读取和类型引用。

### D003 命名覆盖徽标在两端统一默认对辅助技术隐藏

Vue 的覆盖徽标（`standalone={false}`）现在默认对辅助技术隐藏，与 React 一致：徽标元素带 `aria-hidden="true"`，传给它的 `aria-label` 与 `aria-labelledby` 不落到徽标上，计数与 dot 的名称只由跟在宿主之后的 sr-only 文本播报一次。此前 Vue 对带 `aria-label` 或 `aria-labelledby` 的覆盖徽标保留名称并暴露给辅助技术，React 已默认隐藏。React 的默认行为不变，变化只在 Vue。显式 `aria-hidden` 的 `true` 与 `false` 两端照旧，其中 `false` 会在输出 sr-only 计数的同时暴露带调用方名称的徽标。

调用方的名称属于宿主，不属于覆盖徽标。把名称写在宿主元素上；宿主名称要带上计数时，也在宿主元素上自己写 `aria-label`。计数是徽标 wrapper 里跟在宿主之后的 sr-only 文本，不进入宿主名称，宿主是原生 `button` 时它的名称、焦点和子树都不受徽标影响。此前文档的「计数写进宿主名字」与实际不符，已更正。

把名称移到宿主上：

```diff
- <Badge :content="5" :standalone="false" aria-label="未读">
-   <button>收件箱</button>
- </Badge>
+ <Badge :content="5" :standalone="false">
+   <button aria-label="收件箱，5 条未读">收件箱</button>
+ </Badge>
```

要让徽标本身继续以调用方的名称暴露给辅助技术，显式传 `aria-hidden={false}`，React 写法相同：

```diff
- <Badge :content="5" :standalone="false" aria-label="未读">
+ <Badge :content="5" :standalone="false" aria-hidden="false" aria-label="未读">
    <button>收件箱</button>
  </Badge>
```

Chromium 无障碍树实测，宿主为原生 button `Inbox`：旧 Vue 的命名覆盖徽标是名为「Unread」的 generic 节点，React 没有；改后两端都没有该节点，button 名称仍为 Inbox，sr-only 文本各播报一次「5 notifications」。

### D004 省略 collapsed 的 Vue Sidebar 点击触发器后自行折叠

Vue 的独立 Sidebar 省略 `collapsed` 且带 `collapsible` 时，点击触发器现在自行切换折叠，与 React 一致：aside 的宽度、`aria-expanded`、触发器名称、`collapsedWidth="0px"` 时的 `inert` / `aria-hidden` / `tabindex`、`SidebarContext` 以及内层未传 `collapsed` 的 Menu 都跟随当前状态，同时照旧发出 `update:collapsed`。此前 Vue 只读取 `collapsed` prop 并发出相反值，省略时每次点击都发出 `true`，界面不变。显式传布尔值时两端仍是受控：触发器只发出 `update:collapsed`（React 调用 `onCollapsedChange`），界面等父级更新。React 的行为不变。

想保留原来只发事件、由父级决定是否折叠的写法，显式传 `false`，或改用 `v-model:collapsed`：

```diff
- <Sidebar collapsible @update:collapsed="onToggle" />
+ <Sidebar :collapsed="false" collapsible @update:collapsed="onToggle" />
```

```diff
- <Sidebar collapsible @update:collapsed="onToggle" />
+ <Sidebar v-model:collapsed="collapsed" collapsible />
```

依赖 Vue 省略 `collapsed` 但又自己管理折叠状态的页面，点击后会叠加上 Sidebar 自己的切换，传 `collapsed` 即回到受控。父级先传布尔值再去掉时，Sidebar 保留最后一次受控的值并从此自行切换，与 React 相同；`:collapsed="undefined"` 按省略处理。

实测（happy-dom，两端同一组调用）：省略时第一次点击宽度 240px → 64px、`aria-expanded` 由 `true` 变 `false`、发出 `true`，第二次点击恢复并发出 `false`；显式 `false` 时点击只发出 `true`，宽度与 `aria-expanded` 不变。

### D005 虚拟 List 按窗口调用行渲染回调

此前虚拟 List 每次先对当前页的全部数据执行行渲染回调，再渲染窗口内的行。现在 React 的 `renderItem`、`item`、`meta`、`actions` 回调，Vue 的同名插槽，以及两端为渲染行调用的函数式 `rowKey`，只接收虚拟窗口请求的行，包含 `virtualOverscan` 指定的额外行。同一行可能随重新渲染再次调用。

把原先随着行渲染执行的状态写入、全量统计和数据预处理，移到首次载入、翻页取数或更新数据的代码中。例如，把 React 行回调里的索引更新移到数据更新函数：

```diff
 function replaceItems(nextItems: Item[]) {
+  nextItems.forEach((item) => indexItem(item))
   setItems(nextItems)
 }

 <List
   virtual
   dataSource={items}
-  renderItem={(item) => {
-    indexItem(item)
-    return <ListRow item={item} />
-  }}
+  renderItem={(item) => <ListRow item={item} />}
 />
```

Vue 的 `#item` 等插槽同样只负责渲染，把数据副作用移到更新 `items.value` 的位置。按已渲染行记录曝光时，在行组件提交后执行，React 用 `useEffect`，Vue 用 `onMounted`。如需只统计进入视窗的行，可在该生命周期内观察行与滚动容器的相交状态，以排除预渲染的额外行。

### D006 Masonry 按条目尺寸通知批次发出布局事件

React 的 `onLayout` 和 Vue 的 `@layout` 此前可能随同一批中每个改变尺寸的条目重复触发。现在每个原生条目 `ResizeObserver` 投递批次最多触发一次，`MasonryLayoutDetail` 携带该次测量得到的列数和最终列高。调用 `relayout()` 仍会立即测量并同步通知。容器尺寸变化和媒体加载也可以触发布局事件。

用事件给出的列高更新布局摘要：

```diff
- <Masonry onLayout={() => countResize()}>{cards}</Masonry>
+ <Masonry onLayout={({ columnHeights }) => showColumnSummary(columnHeights)}>
+   {cards}
+ </Masonry>
```

```diff
- <Masonry @layout="countResize"><slot /></Masonry>
+ <Masonry @layout="({ columnHeights }) => showColumnSummary(columnHeights)">
+   <slot />
+ </Masonry>
```

需要知道具体哪个条目改变尺寸时，在应用侧用 `ResizeObserver` 观察相应的元素，在回调中遍历 `entries` 并按 `entry.target` 处理。元素移除时用 `unobserve()` 停止观察，组件卸载时调用 `disconnect()`。

### D007 Slider 取消拖动时恢复已提交的值

在 Vue 和 React 中，拖动 Slider 时按 Escape 或收到 `pointercancel` 现在会丢弃预览，界面恢复到当前已提交的值，跳过 Vue 的 `update:modelValue`、React 的 `onChange` 和 FormItem 的值更新。例如，把 30 拖到 70 后取消，界面回到 30。正常抬起指针会提交 70，方向键仍会立即提交。

依赖取消操作保存预览值的应用，应改为在正常抬起指针后通过原有值更新事件保存。需要用户确认时，可以用值更新事件维护应用状态，再通过保存按钮提交选定值。

```diff
 <>
-  <Slider value={volume} onChange={(next) => {
-    setVolume(next)
-    saveVolume(next)
-  }} />
+  <Slider value={volume} onChange={setVolume} />
+  <button type="button" onClick={() => saveVolume(volume)}>保存</button>
 </>
```

```diff
- <Slider v-model="volume" @update:model-value="saveVolume" />
+ <Slider v-model="volume" />
+ <button type="button" @click="saveVolume(volume)">保存</button>
```

### D008 Slider 每次按下只调用一次指针回调

在 Slider 轨道上按下一次，以前会触发两次 React `onPointerDown` 或 Vue `@pointerdown`。现在每次在轨道、外围空白或滑块上按下只触发一次。回调先于 Slider 更新拖动预览，可以用 `event.preventDefault()` 阻止启动拖动。

```diff
- <Slider onPointerDown={(event) => {
-   if (event.defaultPrevented) recordPress(event)
- }} />
+ <Slider onPointerDown={recordPress} />
```

```diff
- <Slider @pointerdown="(event) => { if (event.defaultPrevented) recordPress(event) }" />
+ <Slider @pointerdown="recordPress" />
```

移除为旧重复调用设置的计数或 `defaultPrevented` 过滤。应用需要两步业务处理时，在同一个回调里按顺序执行。

### D009 Vue Slider 与 Rate 只在值变化时发出变更事件

Vue Slider 只在提交新值时发出 `update:modelValue`。范围 Slider 按两个端点的数值比较。在值为 30 的位置按下再抬起，以前收到一次 `update:modelValue(30)`，现在收到零次。

Vue Rate 提交新评分时依次发出 `update:modelValue` 和 `change`。值为 0 时按 Home，以前各收到一次，现在收到零次。启用 `allowClear` 时，再次点选当前的非零评分会提交 0。

```diff
- <Slider v-model="volume" @update:model-value="recordVolumePress" />
+ <Slider v-model="volume" @pointerdown="recordVolumePress(volume)" />

- <Rate v-model="rating" @change="recordRatingHome" />
+ <Rate v-model="rating" @keydown.home="recordRatingHome(rating)" />
```

按下时记录交互的逻辑移到 Slider 的 `@pointerdown`，响应 Home 的逻辑移到 Rate 的 `@keydown.home`。需要用户确认当前值时，可以保留 `v-model`，再用显式按钮执行操作。

```vue
<template>
  <Rate v-model="rating" />
  <button type="button" @click="saveRating(rating)">保存评分</button>
</template>
```

### D010 Slider 的位置、指针与键盘采用同一书写方向

两端 Slider 的滑块、轨道填充、刻度、指针和水平键都跟随浏览器计算的 `direction`。在仅由 CSS 继承 RTL 的页面中，值 30 的滑块现在位于轨道左起 70% 处。对准滑块按下并抬起时数值仍为 30，以前会请求 70。右方向键现在两端都请求 29，左方向键请求 31。

```diff
  <div style={{ direction: 'rtl' }}>
-   <Slider
-     value={100 - volume}
-     onChange={(next) => typeof next === 'number' && setVolume(100 - next)}
-   />
+   <Slider value={volume} onChange={(next) => typeof next === 'number' && setVolume(next)} />
  </div>
```

```diff
  <div style="direction: rtl">
-   <Slider :model-value="100 - volume" @update:model-value="volume = 100 - Number($event)" />
+   <Slider v-model="volume" />
  </div>
```

移除为旧位置或事件值添加的镜像样式、水平键补偿和数值反转。直接传入业务值，范围继续传入按数值排列的两个端点。ConfigProvider 的 `dir` 可由其 DOM 子树继承。通过 Portal 或 Teleport 挂载到别处时，如果 Slider 与其 DOM 祖先都没有 `dir`，则使用 ConfigProvider 的配置作为默认方向。局部 CSS `direction` 仍适用浏览器的层叠规则。

### D011 Vue RadioGroup、CheckboxGroup 和 Slider 解绑后沿用当前值

Vue RadioGroup、CheckboxGroup 和 Slider 解除受控绑定时，会从最后一次接纳的值继续。RadioGroup 和 CheckboxGroup 从 `b` / `['b']` 更新到 `c` / `['c']` 再解除绑定，会保留 `c` / `['c']`。CheckboxGroup 会在此时同步原生勾选状态，表单中的可提交复选框按接管后的选择写入 `FormData`。Slider 从 30 更新到 70 再解除绑定，会保留 70。范围和复选值会保留独立的数组，Slider 使用已排序并限制在上下界内的显示值。

此前用 `undefined` 同时解除绑定并恢复旧初值的代码，可以先显式设置要恢复的值，等待一次渲染后再解除绑定。以下用 RadioGroup 的初始选项 `'a'` 举例。

```diff
+ import { nextTick } from 'vue'

- function releaseAndReset() {
+ async function releaseAndReset() {
+   selection.value = 'a'
+   await nextTick()
    selection.value = undefined
  }
```

CheckboxGroup 可先设为初始选项数组，Slider 可先设为期望的数值或范围。也可以解除绑定并改变组件的 `key`，让新实例从 `defaultValue` 开始。具名 FormItem 仍可在控件省略 `modelValue` 时提供字段值；需要重置该字段时，使用表单的 `resetFields()` 或更新表单模型。Slider 的 `null` 仍表示受控空值。

### D012 Vue Slider 接纳字符串初值

Vue 单值 Slider 用 `modelValue` 的解析规则读取 `defaultValue` 中的有限数字字符串。默认上下界下，`default-value="50"` 会从 50 开始。空字符串、纯空白和非法字符串按省略 `defaultValue` 初始化。范围模式用数值二元组设置初值。具名 FormItem 从表单字段读取初值，显式 `modelValue` 优先。

```diff
- <Slider default-value="50" /> <!-- 初始为 0 -->
+ <Slider default-value="50" /> <!-- 初始为 50 -->
```

需要以字符串指定初值的调用方可沿用原写法。依赖旧版从 0 开始的调用方可显式传入 `:default-value="0"`。

### D013 InputNumber 从尚未提交的有效输入步进

Vue 和 React 的 InputNumber 用当前可解析的输入作为步进基值。默认值为 5、步长为 1 时，输入 42 后按上箭头或点击加号会提交 43，以前会提交 6。下箭头和减号提交 41。PageUp 和 PageDown 按十倍步长计算。长按按钮的第一步也从输入值开始，之后从上一步的结果继续。

```diff
 // InputNumber 的 defaultValue 为 5，step 为 1
 await input.fill('42')
 await input.press('ArrowUp')
-await expect(input).toHaveValue('6')
+await expect(input).toHaveValue('43')
```

更新依赖旧步进结果的 Vue `update:modelValue`、`change` 或 React `onChange` 回调及测试。需要从指定值步进时，先提交该值或通过应用的重置操作清除草稿并设置基值。草稿为空、只有负号或解析无效时，从已提交值步进。Home 和 End 直接选取对应的有限边界。

自定义 `parser` 只在步进、Enter 和真正失焦时调用。输入法组合期间，方向键和 Enter 交给输入法处理，外部 `keydown` 监听器仍能收到事件。聚焦、只输入、逐字输入、父级同值重渲染以及派生按钮边界都不调用。步进按钮会在实际操作时解析自定义草稿并检查该方向的边界。默认解析可以在编辑时更新按钮的禁用状态。

### D014 Vue NumberKeyboard 先调用外部 keydown 监听器

内联与弹层 NumberKeyboard 都先调用原生 `@keydown` 监听器，再处理物理按键。此前按 `5` 即使有 `@keydown.prevent` 也会输入 `5`。现在 `.prevent` 或监听器内的 `event.preventDefault()` 会取消本次输入，也可取消删除、确认和方向键移焦。弹层的 Escape 由文档层栈处理。在键盘监听器内取消该键可让弹层继续打开。

需要记录按键并继续输入时，移除 `.prevent`。

```diff
- <NumberKeyboard v-model="pin" @keydown.prevent="logKey" />
+ <NumberKeyboard v-model="pin" @keydown="logKey" />
```

此前在 `@keydown` 内读取新值的调用方，可改为接收 `update:modelValue` 的值参数。

```diff
- <NumberKeyboard v-model="pin" @keydown="() => recordValue(pin)" />
+ <NumberKeyboard v-model="pin" @update:modelValue="recordValue" />
```

### D015 Select 字段映射保留选项的字符串 id

从 `@expcat/tigercat-core` 导入的 `normalizeSelectOptions` 现在会在使用 `optionFields` 时保留每个选项原有的字符串 `id`，包括分组里的选项。即使把 `value` 映射到 `id`，结果也会同时包含 `value` 和 `id`。自定义 `filterOption` 也会收到该字段。依赖旧对象形状的深相等断言或序列化调用，可以在归一化之后或在过滤回调里剔除 `id`。

```diff
  import { normalizeSelectOptions, type SelectOption } from '@expcat/tigercat-core'

- const options = normalizeSelectOptions(records, fields)
+ const withoutId = ({ id: _id, ...option }: SelectOption) => option
+ const options = normalizeSelectOptions(records, fields).map((entry) =>
+   'options' in entry
+     ? { ...entry, options: entry.options.map(withoutId) }
+     : withoutId(entry)
+ )
```

Vue 和 React Select 用非空 `id` 复用同一列表或同一分组容器里持续渲染的选项实例。使用自定义选项渲染时，请为同一列表里的选项提供唯一的非空字符串 `id`。空字符串会留在归一化结果中，列表键仍按序号和值生成。

### D016 Select Core 工具将单选 null 视为空选择

从 `@expcat/tigercat-core` 导入的 `getSelectSelectedValues(null, false)` 和 `serializeSelectFormValues(null, false)` 现在都返回 `[]`。直接调用这两个工具的测试可更新精确相等断言。

```diff
  import { deepStrictEqual } from 'node:assert/strict'
  import { getSelectSelectedValues, serializeSelectFormValues } from '@expcat/tigercat-core'

- deepStrictEqual(getSelectSelectedValues(null, false), [null])
- deepStrictEqual(serializeSelectFormValues(null, false), ['null'])
+ deepStrictEqual(getSelectSelectedValues(null, false), [])
+ deepStrictEqual(serializeSelectFormValues(null, false), [])
```

`normalizeSelectValue(null, false)` 仍返回 `null`。空字符串 `''`、数字 `0` 和字面量 `'null'` 都是合法选项。需要给旧接口保留 `['null']` 的调用方，可以在自己的序列化边界显式处理单选 `null`。

```ts
import { serializeSelectFormValues, type SelectModelValue } from '@expcat/tigercat-core'

function serializeForLegacyEndpoint(value: SelectModelValue, multiple: boolean): string[] {
  return value === null && !multiple ? ['null'] : serializeSelectFormValues(value, multiple)
}
```

Vue 和 React Select 的具名隐藏字段仍将单选 `null` 提交为空字符串。选中 `''` 也提交为空字符串，选中 `0` 或 `'null'` 分别提交 `'0'` 或 `'null'`。

### D017 Spotlight 键盘导航遵循分组后的显示顺序

Vue 和 React Spotlight 都按屏幕上的结果次序确定初始活动项并响应方向键、Home 和 End。Enter 选择当前高亮的命令。搜索排名为 A 组的 `a1`、B 组的 `b1`、A 组的 `a2` 时，显示和导航顺序都是 `a1`、`a2`、`b1`。

```diff
  await search.press('Home')
  await search.press('ArrowDown')
  await search.press('Enter')
- expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ key: 'b1' }))
+ expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ key: 'a2' }))
```

按排名位置模拟键盘的测试应按实际显示顺序更新，并用 `item.key` 核对选择结果。要让导航沿用全局排名，可将命令放在同一组或省略 `group`。Core 的 `flatResults` 和 `flatIndex` 仍表示搜索排名，重复快捷键继续选取排名最靠前的可用命令。

### D018 Vue Spotlight 在最近命令重排时重算活动项

Vue Spotlight 打开时，`recentIds` 改变可见命令的顺序，活动项会回到屏幕上第一个可用命令。`defaultActiveFirstItem` 为 `false` 时清除活动项。以 Alpha、Beta、禁用的 Charlie 为例，按向下键激活 Beta，再把 `recentIds` 设为 `['b', 'c']`，旧版保持数值索引并指向 Charlie，按 Enter 不发出选择。更新后活动项是排到首位的 Beta，Enter 发出一次选择。

```diff
  recentIds.value = ['b', 'c']
  await nextTick()
  await fireEvent.keyDown(search, { key: 'Enter' })
- expect(onSelect).not.toHaveBeenCalled()
+ expect(onSelect.mock.calls.map(([item]) => item.key)).toEqual(['b'])
```

集成测试从 `select` 的 payload 读取 `item.key`。录制键盘操作时，等更新后的选项显示，再用方向键或 Home/End 定位目标。

### D019 AutoComplete 保留异步重排前悬停的候选

Vue 和 React AutoComplete 在同一查询替换候选后，优先保留由悬停激活的候选身份。键盘先激活 Alpha、鼠标移到 Beta，异步结果将 Beta 排到前面时，Enter 现在提交 Beta。此前 Enter 会提交 Alpha。即使换序把另一项移到静止的指针下，活动项也会保留在 Beta。再次移动鼠标可以激活指针下的候选。

用服务端的稳定标识给候选设置唯一的 `id`，同 `value` 的候选尤其需要。React 从 `onSelect(value, option)`、Vue 从 `@select` 的第二个参数读取新列表中的候选。按位置核对选择的集成测试可改用事件携带的 `option.id`。

```diff
- const options = results.map(({ label, value }) => ({ label, value }))
+ const options = results.map(({ id, label, value }) => ({ id, label, value }))

  // onSelect(value, option) 或 @select 的回调
- expect(value).toBe(options[previousActiveIndex].value)
+ expect(option.id).toBe(hoveredId)
```

### D020 Mentions 保留同次搜索的高亮候选

Vue 和 React Mentions 在前缀、触发位置和查询都相同时，用候选 `id` 恢复高亮，未提供 `id` 时按 `value` 匹配。结果重排后，Enter 插入原先高亮的有效候选，`select` 携带新列表里的候选对象。原项已删除或禁用时，高亮结果中的首个可用项。鼠标停在原位会保留高亮，实际移动后可以激活指针下的候选。

```diff
- const options = results.map(({ handle, name }) => ({ value: handle, label: name }))
+ const options = results.map(({ id, handle, name }) => ({ id, value: handle, label: name }))

  // React onSelect 或 Vue @select 的单个 option 参数
- expect(option.value).toBe(options[previousActiveIndex].value)
+ expect(option.id).toBe(highlightedId)
```

为异步候选提供稳定且唯一的 `id`，尤其是多个候选共用 `value` 时。仅使用 `value` 的调用方应为不同候选提供可区分的值。验证写入正文和表单的 `prefix + option.value + ' '` 与预期一致。

### D021 AutoComplete 与 Mentions 按列表可见高度滚动

Vue 和 React 的 `listHeight` 限制锚定选项列表的最大高度，默认 256 px。窗口空间或样式可以进一步缩短列表。小屏全屏列表使用实际可用空间。启用虚拟滚动时，Home、End 和方向键根据滚动区的实际高度将活动项移入可视区。滚动区能容纳一行时，活动项完整可见。

如果旧页面利用浮层撑高列表，在 Vue 用 `:list-height`、React 用 `listHeight` 显式配置所需上限。例如，原本希望锚定列表最多显示 12 行 40 px 的候选时，可以设置 480 px。

```diff
- <AutoComplete options={options} />
+ <AutoComplete options={options} listHeight={480} />
- <Mentions :options="options" />
+ <Mentions :options="options" :list-height="480" />
```

使用 `dropdownClassName` 覆盖高度时，检查短视窗和浮层翻转后的布局。可用 1,000 个候选和 256 px 上限测试虚拟列表。滚动区能容纳一行时，按 End 后最后一个可用候选应完整可见，且输入框的 `aria-activedescendant` 应指向它。

### D022 React AutoComplete 与 Mentions 重开时恢复虚拟列表位置

父级用 `open` 关闭再打开同一查询的虚拟列表时，React AutoComplete 和 Mentions 会恢复上次的滚动位置。如果当前列表范围缩短，渲染按浏览器实际能到达的位置显示候选。继续原搜索会话的调用可以保留原有的受控写法。

如果每次打开都要从首项开始，可在开始新搜索会话时更新组件的 `key`。

```diff
- <AutoComplete open={open} options={options} />
+ <AutoComplete key={searchSessionId} open={open} options={options} />
```

Mentions 使用相同的重挂载方式。要保留输入，向新的 AutoComplete 传入 `searchValue`，向新的 Mentions 传入 `value`。重挂载后检查输入焦点是否回到新字段，并在 Mentions 中检查光标和当前提及查询。

### D023 React AutoComplete 只在滚动窗口内读取候选身份

React AutoComplete 滚动虚拟列表时只读取当前渲染行的候选身份，行为与 Vue 一致。父级渲染和查询变化仍会同步候选身份。

如果应用原地改写候选后靠滚动重新定位活动项，请通过 React 状态发布新数组和变更后的候选。

```diff
- options[changedIndex].id = nextId
+ setOptions((previous) =>
+   previous.map((option, index) =>
+     index === changedIndex ? { ...option, id: nextId } : option
+   )
+ )
```

如果集成测试用离屏候选的 `id` 读取来判断滚动完成，可改为检查目标候选是否渲染。例如，1,000 行、每行 40 px 的列表滚动到 39,000 px 后可以查询第 976 行。

```diff
  await listbox.evaluate((list) => { list.scrollTop = 39_000 })
- expect(readIds).toContain('item-1')
+ await expect(listbox.getByRole('option', { name: '条目 976', exact: true })).toBeVisible()
```

异步替换候选时为同一候选保留稳定的 `id`。

### D024 AutoComplete 与 Mentions 复用查询候选

AutoComplete 和 Mentions 现在复用过滤结果来显示列表和设置首个活动项。受控输入的候选与高亮随父级接受的 `searchValue`（AutoComplete）或 `value` / `modelValue`（Mentions）更新。Mentions 根据已接受的文本和光标决定是否显示建议。

把埋点、远端请求等副作用从 `filterOption` 移到查询事件，并让谓词只判断当前候选是否匹配。

```diff
- <AutoComplete filterOption={(query, option) => { trackQuery(query); return matches(query, option) }} />
+ <AutoComplete filterOption={matches} onSearchChange={trackQuery} />
- <Mentions filterOption={(query, option) => { trackQuery(query); return matches(query, option) }} />
+ <Mentions filterOption={matches} onSearch={(query, prefix) => trackMention(query, prefix)} />
```

```diff
- <AutoComplete :filter-option="trackAndMatch" />
+ <AutoComplete :filter-option="matches" @update:search-value="trackQuery" />
- <Mentions :filter-option="trackAndMatch" />
+ <Mentions :filter-option="matches" @search="trackMention" />
```

Mentions 的搜索事件提供查询和触发前缀两个参数。应用主动写入受控值时，在写入路径记录埋点。检查候选列表或提交结果来验证交互，依赖谓词次数的测试需更新。Chromium 的 1,000 项样本中，双端两组件每次直接接受非空查询的谓词调用从 2,000 次减到 1,000 次，Vue Mentions 单独切换 `loading` 时从 1,000 次减到 0 次。

### D025 Spotlight 的最近命令只为归一化后的空查询排序

React 和 Vue 的 Spotlight 只在查询归一化后为空时按 `recentIds` 排序，纯空白查询也适用。非空查询先按相关度排名，同分时按传入的 `items` 顺序排列，因此 `limit` 内的命令可能变化。搜索仍把原始查询传给 `filterItem`，非空查询时按 `items` 顺序逐项调用。

如果需要让非空查询的同分命令继续遵循应用定义的优先级，在传入 Spotlight 前排列 `items`。下例用 `recentIds` 恢复旧版的非空同分优先级。

```diff
+ import { useMemo } from 'react'
+ import { normalizeSpotlightText, orderSpotlightWithRecent } from '@expcat/tigercat-core'
+
+ const searchItems = useMemo(
+   () => normalizeSpotlightText(query) ? orderSpotlightWithRecent(items, recentIds) : items,
+   [items, query, recentIds]
+ )
- <Spotlight items={items} query={query} recentIds={recentIds} onQueryChange={setQuery} />
+ <Spotlight items={searchItems} query={query} recentIds={recentIds} onQueryChange={setQuery} />
```

Vue 可用 `computed` 派生同样的 `searchItems`，再传给 `:items`。依赖截断结果的调用方应按 `item.key` 检查预期命令，并用传入顺序明确需要的同分优先级。

### D026 TreeSelect 打开和展开时复用查询结果

React 和 Vue 的 TreeSelect 在树数据、查询和 `filterFn` 不变时复用匹配结果和搜索所需的自动展开路径。首次键入打开时，列表和活动项共用这次匹配。预填 `defaultSearchValue` 后点击打开也可复用已有结果。展开通知仍会发出，受控展开仍以父级传入的 `expandedKeys` 为准。

```diff
- <TreeSelect searchable filterFn={(query, node) => { report(query); return matches(query, node) }} />
+ <TreeSelect searchable filterFn={matches} onSearch={report} />
```

```diff
- <TreeSelect searchable :filter-fn="reportAndMatch" />
+ <TreeSelect searchable :filter-fn="matches" @update:search-value="report" />
```

只返回匹配布尔值的 `filterFn` 可原样保留。把埋点、请求等副作用移到查询事件，避免依赖谓词的调用次数。应用主动设置 `searchValue` 时，在写入处或外部查询状态的监听器中记录变更。

### D027 TreeSelect 初始打开时初始化展开、活动项和焦点

Vue 的 `defaultOpen` 和初始 `open=true` 现在会展开由组件管理的已选路径，并优先将可见的已选项设为活动项。启用 `searchable` 时，已打开的组件在挂载后尝试聚焦搜索框。React 打开时也按当轮实际展开的列表选择活动项。

若页面需要在挂载后自行选择首次打开的时机，把打开状态初始设为 `false`。在原来负责打开的交互中把 `showPicker` 设为 `true`。

```diff
- <TreeSelect v-model="value" default-open searchable :tree-data="treeData" />
+ <TreeSelect v-model="value" v-model:open="showPicker" searchable :tree-data="treeData" />
```

若页面要从一开始就显示浮层，并保留应用指定的展开路径，传入受控的 `expandedKeys`。空数组会保留初始折叠状态。需要响应后续用户展开时，用 `v-model:expanded-keys` 更新该值。

```diff
- <TreeSelect v-model="value" default-open searchable :tree-data="treeData" />
+ <TreeSelect v-model="value" default-open searchable :tree-data="treeData" :expanded-keys="expandedKeys" />
```

若页面要同时保留初始打开和浮层外的焦点，在父组件的 `onMounted` 中等待 `nextTick()`，再对目标元素调用 `focus()`。在 Drawer 或 Modal 中也可用容器的 `initialFocus` 指定它的初始焦点。

### D028 Calendar 日视图只检查日网格中日期的禁用状态

React 和 Vue 的 Calendar 渲染日视图时，`disabledDate` 只判断日网格中的日期，包含相邻月份的补位日期。进入年视图时，再判断各月是否有可用日期。DatePicker 的内嵌 Calendar 渲染日视图时也采用这个范围。

```diff
 function isDisabled(date: Date) {
-  recordCandidate(date)
   return !availableDates.has(formatDate(date, 'yyyy-MM-dd'))
 }

-<Calendar disabledDate={isDisabled} />
+<Calendar disabledDate={isDisabled} onPanelChange={recordPanelChange} />
```

让 `disabledDate` 只读取已有数据并返回禁用结果。请求、计数和状态更新移到应用的数据层，或者由面板切换事件触发。React 用 `onPanelChange`，Vue 用 `@panel-change`，两端的回调都接收面板日期和目标模式。

### D029 React Calendar 跨月键盘聚焦只尝试一次

React Calendar 和 DatePicker 内嵌的 Calendar 在键盘导航跨月后尝试聚焦目标日一次。目标日当时禁用或未渲染时，后续翻页遵循浏览器对按钮的焦点处理。此前日期后来可用时，旧的键盘导航可能把焦点从翻页按钮移走。

应用需要在后续主动翻页后聚焦某天时，只在那次操作前把目标 ISO 日期写入 `focusForThisPage`。下例在新面板提交后查找可用的日期按钮。

```diff
+const calendarRef = useRef<HTMLDivElement>(null)
+const focusForThisPage = useRef<string | null>(null)
+const [focusRequest, setFocusRequest] = useState<{ iso: string } | null>(null)

 function handlePanelChange(date: Date, mode: CalendarMode) {
   updateAvailability(date, mode)
+  const iso = focusForThisPage.current
+  focusForThisPage.current = null
+  if (mode === 'month' && iso) setFocusRequest({ iso })
 }

+useEffect(() => {
+  if (!focusRequest) return
+  calendarRef.current
+    ?.querySelector<HTMLButtonElement>(`button[data-date="${focusRequest.iso}"]:enabled`)
+    ?.focus()
+}, [focusRequest])

-<Calendar disabledDate={isDisabled} onPanelChange={handlePanelChange} />
+<Calendar ref={calendarRef} disabledDate={isDisabled} onPanelChange={handlePanelChange} />
```

日期可用性由异步数据决定时，等新面板和解禁状态都提交后再调用 `focus()`。操作 DatePicker 的应用可以通过 `getPopupContainer` 提供查询范围，在对应浮层内聚焦目标。

### D030 Calendar 统一初始面板与今日标记

React 和 Vue 的 Calendar 都优先用有效选中日期建立初始面板。React 在空面板收到有效选中日期时即显示该月，时钟可以晚些提供。SSR 和首次 hydration 使用有效的 `now` 绘制今日标记。Vue 在 `now` 被撤下或变成无效日期时重新读取客户端时钟。DatePicker 内嵌日历也采用这套规则。

固定在 2026 年 1 月的视图可以用同一个 `now` 来源控制回放和隐藏今日标记。

```diff
+ const outsideGrid = new Date(2026, 6, 1)

- <Calendar model-value="2026-01-06" :now="replayDate" />
+ <Calendar model-value="2026-01-06" :now="replayDate && Number.isFinite(replayDate.getTime()) ? replayDate : outsideGrid" />
```

日期回放和截图请始终传入稳定有效的 `now`。需要隐藏标记时，传入面板全部 42 格之外的有效日期，判断范围包括相邻月份的补位格。允许翻页的应用应为可访问的月份选择合适的日期。DatePicker 的「今天」操作也会取同一个 `now` 对应的日期。依赖 React 空面板的测试请改为断言选中月份已显示，再断言今日标记随时钟出现。

### D031 TimePicker 定位后聚焦可见的小时控件

React 和 Vue 的 TimePicker 在面板可见且完成定位后自动聚焦。移动布局聚焦 `Hour` 原生选择框，桌面布局聚焦选中且启用的小时或首个可见且启用的小时。范围切换开始和结束时按当前布局聚焦，按 Escape 关闭面板并回到输入框。

以下是值为 `09:30`、语言为 en-US 的键盘测试。

```diff
  await input.press('ArrowDown')
- await expect(panel.locator('select').first()).toBeFocused()
+ await expect(panel).toHaveAttribute('data-positioned', 'true')
+ const hour = mobileLayout
+   ? panel.getByRole('combobox', { name: 'Hour', exact: true })
+   : panel.getByRole('option', { name: '09 Hour', selected: true })
+ await expect(hour).toBeVisible()
+ await expect(hour).toBeFocused()
```

调用方沿用现有 props。更新依赖聚焦时机或控件类型的键盘流程和测试，从浮层所在文档读取布局。默认 CSS 在 640 px 切换到桌面布局，嵌入 iframe 时由面板所在文档的视口决定。

### D032 CronEditor 挂载后显示下次运行提示

React 和 Vue 的 CronEditor 在 SSR 和首次 hydration 时为有效表达式显示规则摘要。下次运行提示在挂载后添加，使用客户端时钟和时区。此前服务端 HTML 也会写入按服务端当地时间计算的提示。

需要在服务端 HTML 显示调度器给出的下一次运行时间时，在应用中渲染独立的时间提示。以下示例的调度时区为 UTC。

```diff
- <CronEditor value={expression} onChange={setExpression} />
+ <>
+   <CronEditor value={expression} onChange={setExpression} />
+   {serverNextRun && (
+     <p>调度器下次运行（UTC）<time dateTime={serverNextRun.iso}>{serverNextRun.text}</time></p>
+   )}
+ </>
```

```diff
  <CronEditor v-model="expression" />
+ <p v-if="serverNextRun">
+   调度器下次运行（UTC）<time :datetime="serverNextRun.iso">{{ serverNextRun.text }}</time>
+ </p>
```

用调度器的时钟和时区生成 `serverNextRun`，并随 SSR 页面数据把已格式化的文本传给客户端。依赖组件内置提示的测试应等挂载后再读取它。

### D033 SchemaForm 的同名条件覆盖整条生效

Vue 和 React 的 SchemaForm 都按字段名使用 `conditions[field.name]` 整条替换 `field.condition`。FormItem 的可见性、禁用状态和条件必填与引擎校验使用同一条有效条件。此前，同名冲突时 FormItem 把原条件写回校验引擎。例如下方旧配置实际按 `admin` 显示公司字段，升级后会按 `staff` 显示。

下面的配置适用于 Vue 的 `:conditions="conditions"` 和 React 的 `conditions={conditions}`。若要继续按 `admin` 显示，可将覆盖条目设为 schema 中的原条件。

```diff
  const company = {
    name: 'company',
    condition: { showWhen: { field: 'role', value: 'admin' } }
  }
  const conditions = {
-   company: { showWhen: { field: 'role', value: 'staff' } }
+   company: company.condition
  }
```

调用方也可以删除同名覆盖条目来沿用原条件。需要只覆盖一个属性时，在设置覆盖条目时先展开 `company.condition`，再写要替换的属性。省略的属性使用条件的默认行为。

### D034 SchemaForm 只读字段跟随显示条件并跳过校验

Vue 和 React 的 SchemaForm 按有效条件显示 `readOnly: true` 字段。此前只读文本始终显示，条件必填还可能让空值阻止提交。现在只读字段跳过字段校验，值仍可供其他字段的条件使用，并照常进入提交的 `values` 和经映射后的 `mapped`。

原本依赖只读字段始终显示、且依赖空值使提交失败的调用方，可将配置和提交处理改为下面的写法。

```diff
  const archive = {
    name: 'record.archiveId',
    valuePath: 'archiveId',
-   readOnly: true,
-   condition: {
-     showWhen: { field: 'role', value: 'admin' },
-     requiredWhen: { field: 'role', value: 'admin' }
-   }
+   readOnly: true
  }

  function submit(event: SchemaFormSubmitEvent) {
    if (!event.valid) return
+   const id = event.mapped.archiveId
+   if (event.values.role === 'admin' && (id == null || id === '')) {
+     showArchiveIdError()
+     return
+   }
    save(event.mapped)
  }
```

需要始终显示时，删除生效的 `showWhen` 和 `hiddenWhen`，并检查 `conditions` 中是否有同名覆盖。需要拒绝只读值时，在保存前由宿主校验原值或映射值。

### D035 ColorPicker 取消拖动时恢复已提交的颜色

Vue 和 React 的 ColorPicker 在按 Escape 或收到 `pointercancel` 时丢弃颜色平面和色条的预览，恢复最近提交的颜色。此前这些取消路径可能提交预览色。取消现在会跳过 React `onChange`、Vue `update:modelValue` 和 FormItem 的颜色更新。正常松开时仍可提交颜色。

需要单独确认的调用方可先把正常提交的值保存到应用状态，再由应用自己的按钮保存颜色。

```diff
- <ColorPicker value={color} onChange={saveColor} />
+ <ColorPicker value={draftColor} onChange={setDraftColor} />
+ <button type="button" onClick={() => saveColor(draftColor)}>确认颜色</button>
```

```diff
- <ColorPicker :model-value="color" @update:model-value="saveColor" />
+ <ColorPicker v-model="draftColor" />
+ <button type="button" @click="saveColor(draftColor)">确认颜色</button>
```

用当前颜色初始化 `draftColor`。需要在选色后立即保存的调用方可继续监听原来的颜色变更事件，用户正常松开后即可保存。

### D036 ImageAnnotation 正常结束自由笔画时保留待处理拐点

Vue 和 React 的 ImageAnnotation 在正常松开时先处理最后一个待执行的移动采样，再追加松开点。此前松开会丢弃该采样，笔画可能只保存起点和终点。同一渲染帧最多保留一个待处理的移动点，该点仍须达到移动采样的最小点距。若该点和松开点重合，路径会连续记录两次同一坐标。

React 的 `onChange` 和 Vue 的 `update:modelValue`、`change` 会返回更新后的归一化点集。一次尚未执行帧回调的转角笔画，保存结果从两点变为三点。

```diff
- expect(savedAnnotation.points).toEqual([start, end])
+ expect(savedAnnotation.points).toEqual([start, corner, end])
```

继续用原有事件接收并保存完整标注数组。读取固定点数、把首尾连线当作完整轨迹或按路径长度判断有效性的调用方需更新断言和几何处理。待处理点计入 `minSize`，因此首尾重合且实际轨迹足够长的笔画也可能提交。已有记录可以按原有格式读取，撤销和重做应保存此次提交的完整点集。

### D037 正常结束拖动时使用松开坐标

Vue 和 React 的 Signature 现在把正常松开时与笔迹末点不同的逻辑坐标追加一次。`begin`、值更新、`end` 的次序不变，最后两者的数据以及 SVG、PNG 都包含该点。单击仍为一个点，取消仍丢弃本笔。

ImageCompare 和 ImageCropper 在松开时按原有方向、步进、边界和尺寸约束计算最终值。若与前一次拖动结果不同，可能再发一次位置或裁剪框更新。CropUpload 确认时使用最终裁剪框。Modal 标题拖动、Drawer 缩放和 ScrollArea 滑块也会采用松开位置。

Drag、List 和 FileManager 的指针重排在松开时重新查找目标行。如果最后悬停在 B、松开在 C，则按 C 的索引重排一次。松开在无效目标上会取消，不能再依赖上一次悬停的行。

```diff
- expect(end.strokes[0].points).toEqual([start, move])
+ expect(end.strokes[0].points).toEqual([start, move, release])
- expect(positionChanges).toEqual([60])
+ expect(positionChanges).toEqual([60, 85])
- expect(order).toEqual(['B', 'A', 'C'])
+ expect(order).toEqual(['B', 'C', 'A'])
```

签名请保存完整的 `onChange` 或 `update:modelValue` 值，按点数或终点处理签名时更新断言。受控比较器和裁剪器请将最后接收的值回写到 `position` 和 `cropRect`，按一次拖动归并保存或撤销记录。重排请以最终回调的数据为准。合成指针事件的测试应在 `pointerup` 里明确传入坐标，省略的坐标默认为 0。

### D038 ImageCropper 按显示尺寸约束受控裁剪框

Vue 的 `ImageCropper` 现在和 React 一样，按图片的显示边界、最小尺寸和当前比例约束 `cropRect`。选区、拖动起点和 `getCropResult().cropRect` 使用同一组显示像素坐标。`CropUpload` 通过 `cropperProps.cropRect` 传入的框也遵循这条规则。在 240×180 的显示区域内，最小尺寸为 65×40 时，原先 Vue 会保留的 `[170, -10, 50, 60]` 现在变为 `[170, 0, 65, 60]`。把输入宽度改为 0 也能导出同一区域。

两端受控模式加载图片或从外部切换比例时，不再向父级发送居中的默认框。仅读取受控值不会触发 Vue 的 `update:cropRect`、`crop-change` 或 React 的 `onCropChange`。用户操作和宿主尺寸变化仍可提出新框。父级未接受更新时，两端都从当前显示框换算下一次尺寸变化，React 不再沿用被拒绝的框。

```diff
- const cropRect = savedRect
+ import { remapCropRect } from '@expcat/tigercat-core'
+ const cropRect = remapCropRect(
+   savedRect, savedWidth, savedHeight, displayWidth, displayHeight, aspectRatio, minWidth, minHeight
+ )
```

保存裁剪框时一并记录当时的图片显示宽高。坐标已在当前显示区域内表达时，可直接用 Core 的 `constrainCropRect` 计算有效框。依赖加载时默认框的调用方可省略 `cropRect` 使用非受控模式，或自行初始化受控值。需要在图片外补白时，请在应用的输出 Canvas 中补白。

### D039 Upload 只在同一条目、文件和分片计划内续传

Vue 和 React 的 `Upload` 以及 Core 的 `createUploadController` 开启 `resumable` 后，只有同一实例内的同一条目（`uid`）、同一 `File` 对象和相同的实际分片尺寸才能沿用已完成的分片。重新选择、替换文件或改变实际分片尺寸都会从首片开始。成功、移除条目或释放控制器都会清除断点。

一次分片上传沿用开始时的 `chunkSize` 和 `customRequest`，下次重试才读取新配置。分片尺寸从 2 改为 2.9 字节时，实际尺寸仍为 2 字节，可以续传。改为 4 字节时，重试会重新发送第 0 片。沿用原计划时，重试会保留最近一次带有效 URL 的响应。成功时 `onSuccess` 收到该响应，FormItem 和原生表单也能取得该 URL。

```diff
- await controller.remove(failedItem)
- await controller.processFiles([selectedFile])
+ await controller.retry(failedItem)
```

要接着上传，请保留失败条目和原始 `File`，点击该行的重试按钮或调用组件实例的 `retry(failedItem)`。传给 `customRequest` 的 `resumeKey` 仍是 `name:size:lastModified`，不同文件可能同值。需要跨选择或跨实例续传时，请在 `customRequest` 中通过服务端上传会话确认文件、分片计划和已完成的分片。

### D040 React Modal 和 Drawer 按最后一次跟手距离判断是否关闭

React 的 `<Modal mobileSheet>` 和 `<Drawer>` 在最后一次 `touchmove` 与 `touchend` 同批处理时，改用本次手势最新的跟手距离，与 Vue 一致。此前，已渲染的非零距离会盖过最后一次移动。以 400 px 高的底部面板为例，关闭门槛仍为 140 px（35%）。从 50 px 拉到 180 px 后立即松手会请求关闭，从 180 px 回撤到 50 px 后立即松手会保持打开。跟手距离为 0 时，仍用通过距离和速度检查的松手手势判断。

```diff
  <Modal open={open} mobileSheet onOpenChange={setOpen} onCancel={cancel} onClose={close} />
  <Drawer open={open} placement="bottom" onOpenChange={setOpen} onClose={close} />
- // 同批从 50 px 拉到 180 px 时无回调，反向回撤时触发关闭回调。
+ // 同批从 50 px 拉到 180 px 时触发一次关闭，反向回撤时无回调。
```

调用方式不变。请按 `onOpenChange(false)` 更新受控状态。Modal 依次调用 `onCancel`、`onOpenChange(false)`、`onClose`，Drawer 依次调用 `onOpenChange(false)`、`onClose`。若关闭时会保存数据或跳转页面，请复测越过门槛和回撤两种手势，确保每次关闭只处理一次。

### D041 Modal 和 Popconfirm 的确认只对本次打开有效

React 和 Vue 的 Modal、Popconfirm 关闭或卸载后，先前的确认结果不再触发关闭。重开同一实例可以立即确认，旧请求成功或失败都不会改变新请求的忙碌状态或移走焦点。受控面板要等父级实际关闭才结束本次打开。父级若仍保持 `open` 为真，当前确认继续有效。

```diff
- <Modal open={open} showDefaultFooter onOk={save} onOpenChange={setOpen} onClose={logClose} />
- <Popconfirm open={open} onConfirm={save} onOpenChange={setOpen}>提交</Popconfirm>
+ const saveAndRecord = () => save().finally(recordCompletion)
+ <Modal open={open} showDefaultFooter onOk={saveAndRecord} onOpenChange={setOpen} onClose={logClose} />
+ <Popconfirm open={open} onConfirm={saveAndRecord} onOpenChange={setOpen}>提交</Popconfirm>

- <Modal v-model:open="open" show-default-footer @ok="save" />
- <Popconfirm v-model:open="open" @confirm="save">提交</Popconfirm>
+ <Modal v-model:open="open" show-default-footer @ok="saveAndRecord" />
+ <Popconfirm v-model:open="open" @confirm="saveAndRecord">提交</Popconfirm>
```

只需关闭当前面板的调用方无需改动。自定义 Modal 页脚可继续调用 `ok` 和 `cancel`。要记录每次请求的结果或在完成后导航，请在自己的 Promise 中处理并返回该 Promise，不要从关闭事件推断请求结果。若确实要让旧请求关闭新面板，请在业务回调中显式更新受控的 `open`。

### D042 Vue Menu 搜索时立即展开命中路径

Vue Menu 现在与 React 一样，搜索 `items` 时临时展开命中项的祖先。此前，受控 `openKeys` 缺少祖先键时，要等父级回写才能看到结果。现在即使父级延迟或拒绝回写，结果也可见，键盘可以进入子菜单。搜索期间手动收起命中路径也会保留展示，清空查询后按当时的展开键显示。

若需要父级确认后才显示结果，可同时控制查询，在确认后再更新 `approvedQuery`。

```diff
- <Menu searchable :items="items" :open-keys="openKeys" @update:open-keys="requestOpenKeys" />
+ <Menu searchable :items="items" :open-keys="openKeys" @update:open-keys="requestOpenKeys"
+   :search-value="approvedQuery" @update:search-value="requestQuery" />
```

常规的 `v-model:open-keys` 和 React 的 `openKeys` / `onOpenKeysChange` 无需改动。搜索和点击仍按实际展开键计算下一次值。若父级已接受搜索展开，清空查询时也要回写收起提案，原先已展开的分支会保留。

### D043 Tabs 的禁用标签在 More 菜单中仍禁用

此前，禁用的 `TabPane` 收入 More 后仍可选中。现在菜单保留该项，键盘导航会跳过它，点击不会改变活动标签，也不会触发 React 的 `onTabClick`、`onChange` 或 Vue 的 `tab-click`、`update:activeKey`、`change`。父级仍可通过受控的 `activeKey` 显示禁用标签。

```diff
- <TabPane tabKey="gamma" label="Gamma" disabled />
+ <TabPane tabKey="gamma" label="Gamma" disabled={false} />

- <TabPane tab-key="gamma" label="Gamma" disabled />
+ <TabPane tab-key="gamma" label="Gamma" :disabled="false" />
```

若需要用户从 More 选择该标签，请像上面这样启用它，标签栏也会允许选择。若只需执行独立操作，请保留 `disabled`，把操作移到单独的按钮中，按需在按钮回调里更新 `activeKey`。

### D044 Pagination 快速跳转默认只在提交时校验

Vue 的快速跳转框现在与 React 一样，默认保留正在编辑的内容，按 Enter 或失焦时才把页码限制在有效范围内并提交。例如共 10 页时，输入 `99` 后停顿，原先 Vue 会把输入改为 `10`，现在会保留 `99`。两种情况下都要提交才会跳到第 10 页。

```diff
- <Pagination :total="100" show-quick-jumper />
+ <Pagination :total="100" show-quick-jumper :quick-jumper-validation="{}" />
```

需要保留 Vue 旧行为的页面可在升级前按上例传入空对象，等同于 `{ delay: 120, timeout: 250 }`（单位为毫秒）。已有配置和 React 调用无需修改。List 和 Table 的内置分页只转发 `showQuickJumper` 来控制显示，不转发 `quickJumperValidation`，因此 Vue 的内置跳页框也会保留输入直到提交。

### D045 Pagination 改变每页条数时不再重复通知翻页

传入 `current`、省略 `pageSize` 时，用户改变每页条数导致页码越界，Pagination 只通过尺寸事件报告调整后的页码。例如共 100 条，第 10 页从每页 10 条改为 20 条，以前尺寸事件和 `change` 都会收到 `(5, 20)`，现在只有尺寸事件收到这组参数。Vue 仍发出 `update:pageSize(20)` 和一次 `update:current(5)`。

```diff
- <Pagination total={100} current={page} showSizeChanger onChange={loadPage} />
+ <Pagination total={100} current={page} showSizeChanger onChange={loadPage} onPageSizeChange={loadPage} />

- <Pagination :total="100" :current="page" show-size-changer @change="loadPage" />
+ <Pagination :total="100" v-model:current="page" show-size-changer @change="loadPage" @page-size-change="loadPage" />
```

原来靠翻页事件加载新尺寸数据的页面，请在尺寸回调中用收到的页码和每页条数加载数据。React 的 `loadPage` 还应回写受控页码，Vue 可用 `v-model:current` 回写。普通翻页和外部参数变化引起的独立页码修正仍通过 `onChange` / `@change` 通知。

### D046 Vue Tree 每次懒加载成功都报告完整的已加载键

Vue Tree 的 `update:loadedKeys` 现在与 React 的 `onLoadedKeysChange` 一致。父级尚未回写时，若 `a`、`b` 依次加载成功，以前收到 `['a']`、`['b']`，现在收到 `['a']`、`['a', 'b']`。数组先保留父级传入的键，再按完成顺序合并当前树已加载的键，去重时区分数字 `1` 和字符串 `'1'`。

```diff
- <Tree :tree-data="treeData" :load-data="loadData" @update:loaded-keys="appendKeys" />
+ <Tree :tree-data="treeData" :load-data="loadData" v-model:loaded-keys="loadedKeys" @load="(node) => appendKey(node.key)" />
```

如果 `appendKeys` 取数组末项来记录本次完成的节点，请先改用单节点事件 `load(node, children)`。用 `v-model:loaded-keys` 接收完整数组，延后保存时直接采用最新一次的数组即可。

### D047 Tree 筛选和自动展开共用匹配结果

React 和 Vue 的 Tree 现在复用同一轮搜索的匹配结果。`filterFn` 调用次数会减少。树数据、非空查询、谓词和 `filterMode` 都不变时，仅改变展开键也不会重新筛选。

```diff
- <Tree searchable filterFn={(query, node) => { report(query); return matches(query, node) }} />
+ <Tree searchable filterFn={matches} onSearch={report} />

- <Tree searchable :filter-fn="(query, node) => { report(query); return matches(query, node) }" />
+ <Tree searchable :filter-fn="matches" @update:search-value="report" />
```

让 `filterFn` 只返回节点是否匹配。要按输入记录查询，用上面的事件。程序设置 `searchValue` 时，在赋值处调用 `report`。清空查询仍恢复搜索前的展开键，受控时由父级决定是否回写。

### D048 Vue Tree 受控拖放等父级回写后再重排

传入 `treeData` 时，Vue Tree 以前会立即显示拖放后的顺序，即使父级拒绝移动。现在与 React 一致，父级回写前保持原顺序，回写后按父级提供的数据渲染。

```diff
- <Tree :tree-data="items" draggable />
+ <Tree v-model:tree-data="items" draggable />
```

要立即接受移动，用上面的双向绑定。若要先校验或保存，保留 `:tree-data="items"` 并监听 `@update:tree-data="acceptTree"`，只在获准后将新数组赋给 `items`。有效拖放仍依次触发一次 `update:treeData(nextTree)` 和一次 `drop({ dragKey, dropKey, dropPosition, treeData: nextTree })`。两者提供同一份提议，收到 `drop` 时父级可能尚未接受。

### D049 卡片模式不再执行隐藏表格渲染及 Vue 内联标题重复求值

双端 `Table` 在 `responsiveMode="card"` 且实际显示卡片树（`cardViewport={true}` / `:card-viewport="true"`，或响应式断点匹配卡片视口使组件处于卡片视口）时，只在显示表格树的分支内创建表头、表体、summary 行及表格 `<table>` 节点，不再提前构造表格树 JSX / VNode。O191 起卡片模式的 DOM 中本来就没有隐藏的 `<table>`，但此前组件在判断显示哪棵树之前就构造了完整表格树内容，导致每次卡片渲染仍执行一遍整页表格树的渲染回调。

**行为变化**

- **表格树的 `column.render` / Vue 单元格插槽调用消失**：React `column.render` 与 Vue `cell-<key>` 插槽（或列 `render`）不再为未显示的表格树求值。注意卡片自身的字段值默认仍复用 `column.render` / `cell-<key>` 插槽渲染，所以卡片模式下 `column.render` 的总次数通常不是 0，而是恰好等于当前已挂载卡片实际需要渲染的字段次数（见下方关系说明）。React 传 `renderCard` 时卡片本身不调用 `column.render`，改后卡片模式下 `column.render` 为 0 次。（Vue 传 `renderCard` prop 或 `#card` 插槽自定义整张卡片时，默认标题与 body 字段在当前实现中仍会先求值再被自定义卡片替换，这部分卡片侧预计算次数不在本次范围内，只是同样减少了隐藏表格的那 4,000 次。）
- **表头与 summary 渲染回调不再执行**：`renderHeader`、Vue `header-<key>` 插槽、自定义筛选器 `column.filter.render`（它只在表头筛选 UI 中调用）以及 `renderSummaryRow` 中的 `summaryRow` 汇总计算（含 `summaryRow.data` 字段 getter / 值的读取）在卡片模式下均不再执行。卡片模式顶部工具条自身的全选框、排序 Select 与分页保持原样。
- **Vue `title-inline` 不再二次调用标题渲染**：`cardSelectionPosition="title-inline"` 且存在选择/展开控件时，每张卡片的标题列 `renderCardCellContent(titleColumn)`（即标题列的 `column.render` 或 `cell-<key>` 插槽）只计算一次并复用给内联标题容器。仅统计这一项重复调用：标题列由每卡 2 次降为每卡 1 次（本项单独统计，不与整表 cell render 次数相加）。
- **卡片自身字段渲染与 `column.render` 的关系**：默认卡片布局中，标题字段调用 `column.render` / `cell-<key>` 插槽 1 次，每个可见 body 字段再各调用 1 次。因此若 `F` 为使用 `column.render` / 单元格插槽的可见卡片字段数（含标题列），单次渲染 pass 下卡片侧调用恰为 `卡片数 × F`（`controls-row` 与 `title-inline` 在修复后均满足此式）。非窗口回退（未提供合法的 `cardItemHeight` 或 `virtualHeight` 等导致完整渲染当前页卡片）时「卡片数」为当前页全部行数（如未分页的 1,000 行），否则为 O191 卡片窗口实际挂载的卡片数（随 `virtualHeight` 与实测 stride 决定，不写死 5 / 8）。
- **不变场景**：可见表格模式（`responsiveMode="table"` 或 `"scroll"`）与 `responsiveMode="card"` 的非卡片视口（`cardViewport={false}` 或断点未命中）下，所有 `column.render`、Vue 单元格插槽、表头 renderer、`filter.render` 与 `summaryRow` 求值的次数和内容均与旧版一致。公开 props、事件、类型与导出签名不变，卡片 DOM 结构（O191 的 scrollport、上下 `aria-hidden` spacer、`data-tiger-card-item` 等）不变。SSR 输出 HTML 在新旧版之间逐字节一致（包括 `cardViewport=true` 的卡片 SSR HTML）。

**实测调用次数（生产 `dist`，Chromium，1,000 行 × 4 列）**

输入：1,000 行 × 4 列，4 列均带计数 `column.render` / `cell-c0`…`cell-c3` 插槽，第 0 列 `cardTitle`，`rowSelection={{ type: 'checkbox' }}`，`summaryRow` 的 4 个字段用 getter 计数，`cardItemHeight=40`、`virtualHeight=200`（实测 stride 66px，初始窗口 `0-4` 即 4 张卡）。React/Vue 默认卡片布局下 `F=4`。

| 场景与份额                                                                                    | React `column.render`（旧 → 新） | Vue 单元格插槽合计（旧 → 新）  | `renderHeader` / Vue `header-*` 插槽（旧 → 新） | `filter.render`（旧 → 新） | `summaryRow.data` 字段读取（旧 → 新） |
| --------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------ | ----------------------------------------------- | -------------------------- | ------------------------------------- |
| 卡片模式：改 `cardFieldGap`（表格树份额）                                                     | 4,000 → **0**                    | 4,000 → **0**                  | 各 1（共 2）→ **0**                             | 1 → **0**                  | 4 → **0**                             |
| 卡片模式：改 `cardFieldGap`（卡片侧合计）                                                     | 16（4 卡 × 4 列）→ 16            | 16 → 16                        | 0 → 0                                           | 0 → 0                      | 0 → 0                                 |
| 卡片模式：初始挂载合计（含几何测量二次渲染）                                                  | 8,000 + 44 → **44**              | 8,000 + 44 → **44**            | 4 / 各 2 → **0**                                | 2 → **0**                  | 8 → **0**                             |
| 卡片模式：窗口内滚动到 `scrollTop=660`                                                        | 8,000 + 48 → **48**（6 卡）      | 4,000 + 24 → **24**（6 卡）    | 各 2 / 各 1 → **0**                             | 2 / 1 → **0**              | 8 / 4 → **0**                         |
| 同页可见表格模式 `responsiveMode="table"`：初始挂载                                           | 4,000 → **4,000**                | 4,000 → **4,000**              | 各 1 → 各 1                                     | 1 → 1                      | 4 → 4                                 |
| 同页可见表格模式 `responsiveMode="table"`：改一次 `cardFieldGap`（React 2 pass / Vue 1 pass） | React [2000]*4（共 8,000）→ 不变 | Vue [1000]*4（共 4,000）→ 不变 | React 各 2 / Vue slot 各 1 → 不变               | React 2 / Vue 1 → 不变     | React 8 / Vue 4 → 不变                |

Vue `title-inline` 下标题列 `c0` 单列在**卡片侧**的调用（单独列出，不与整表求和，4 张卡窗口）：

- 初始挂载：`[22, 11, 11, 11]` → **`[11, 11, 11, 11]`**（`c0` 每卡 2 次降为 1 次，多 pass 合计随卡片 pass 次数；其余 3 列不变）。
- 改一次 `cardFieldGap`（单 pass）：`c0` 由 **8 → 4**，其余列保持 **4**；合计 20 → **16**。
- 窗口内滚动（挂载 6 张卡）：`c0` 卡片侧由 **12 → 6**，其余列保持 **6**；合计 30 → **24**。

非窗口回退（1,000 张卡全挂载，单次表格构造消除 4,000 次不可见 cell render）：Vue 单次 `cardFieldGap` 更新由每列 2,000 次（隐藏表 1,000 + 卡片 1,000，4 列共 8,000）降为每列 **1,000** 次（4 列共 **4,000**，全部为卡片自身需要），单次更新净消除 **4,000** 次不可见 cell render。React 非窗口回退在 `flushSync` 改 `cardFieldGap` 时基点自身产生 2 个 pass（表格树份额 8,000、卡片份额 8,000），改后表格树份额降为 **0**、卡片侧保持 8,000 不变（单次 pass 推导同样消除 4,000 次）。

**迁移示例（可独立重放）**

以下固定 30 行输入，显式指定 `cardViewport` 避免服务端视口差异，用 Node 在 SSR 单 pass 下核对回调次数（在 Vue 中使用 `cell-c0`…`cell-c3` 插槽；React 中在列 `render` 计数）。实测结果：

- `cardViewport: true`（卡片分支，开 `rowSelection` 与 `cardSelectionPosition: 'title-inline'`）：
  - React 旧版 `column.render` 每列 60 次（隐藏表 30 + 卡片 30），`renderHeader` 合计 4 次；新版每列 **30** 次，`renderHeader` **0** 次。
  - Vue 旧版 `cell-c0`（标题列）插槽 90 次、`cell-c1`/`c2`/`c3` 各 60 次；新版 4 个插槽各 **30** 次。`header-c0`～`header-c3` 四个表头插槽旧版各 1 次（合计 4 次）、新版 **0** 次。
  - 两种版本在该输入下生成的 SSR HTML **完全相同**（实测 React 均 56,559 字节、Vue 均 57,463 字节）。
- `cardViewport: false`（可见表格分支）相同输入下：新旧版 React `column.render` 均为每列 **30** 次、`renderHeader` 合计 **4** 次；Vue `cell-*` 插槽均为各 **30** 次。SSR HTML 逐字节相同。

```diff
  // 30 行 rows，4 列 columns（第 0 列 cardTitle: true，均定义 render 计数）；卡片 props：
  const props = {
    columns, dataSource: rows, rowKey: 'id', pagination: false,
    responsiveMode: 'card', cardViewport: true,
    rowSelection: { type: 'checkbox' }, cardSelectionPosition: 'title-inline'
  }
- // 旧版行为：React 每列 render 调用 60 次、renderHeader 4 次；
- //          Vue cell-c0 插槽 90 次、其余 cell-* 各 60 次。
+ // 新版行为：React 每列 render 调用 30 次、renderHeader 0 次；
+ //          Vue 全部 cell-* 插槽各 30 次、header 插槽 0 次。
```

**调用方迁移要求：渲染函数保持纯计算，把副作用移到事件或生命周期**

`column.render`、Vue 单元格插槽、`renderHeader` / `header-<key>`、`filter.render` 与 `summaryRow` 计算随时可能因组件重渲染被再次调用，其调用次数属于内部实现细节而非公开契约。D049 后卡片模式不再执行隐藏表格那一份调用，Vue `title-inline` 也不再重复执行一次。如果你的旧代码依赖这些回调的**调用次数、调用顺序或副作用**（例如在 render 中写外部计数器、修改 ref/Map、发请求、打埋点、操作外部缓存），升级后次数或顺序会改变，必须迁移：

1. 让 `render` / 单元格插槽只做纯计算并返回节点或文本。
2. 与数据或配置变化相关的副作用，React 移到 `useEffect`（依赖对应 `props`/`state`），Vue 移到 `setup` 中的 `watch` / `watchEffect`。
3. 与用户交互相关的副作用，移到组件事件回调：React 的 `onRowClick`、`onSelectionChange`、`onChange`、`onSortChange`、`onFilterChange`，或 Vue 的 `@row-click`、`@selection-change`、`@change`、`@sort-change`、`@filter-change`。
4. 只在挂载时执行一次的副作用，移到 React `useEffect(() => { ... }, [])` 或 Vue `onMounted`。

迁移前后对照（React；Vue 同理把 `useEffect` 换成 `watch`、`onRowClick` 换成 `@row-click`）：

```diff
- // 旧写法：在 render 内做副作用，并隐式依赖隐藏表格也会调用它
- let exposureCount = 0
- const indexMap = new Map()
- const columns = [{
-   key: 'name', title: 'Name',
-   render: (row) => {
-     indexMap.set(row.id, row)     // render 内写外部状态
-     exposureCount++               // 卡片模式旧版被隐藏表格放大一倍
-     return <span>{row.name}</span>
-   }
- }]
+ // 新写法：render 纯计算，副作用移到 useEffect 和事件回调
+ const indexMap = new Map()
+ const columns = [{
+   key: 'name', title: 'Name',
+   render: (row) => <span>{row.name}</span>
+ }]
+
+ function TableWithEffects({ rows, onExposure }) {
+   useEffect(() => {
+     for (const row of rows) indexMap.set(row.id, row)
+   }, [rows])
+   return (
+     <Table
+       columns={columns} dataSource={rows} rowKey="id"
+       responsiveMode="card"
+       onRowClick={(row) => onExposure(row.id)}
+     />
+   )
+ }
```

上面这组 30 行示例在 Chromium 客户端实测（`responsiveMode="card"`、`cardViewport: true`、`cardItemHeight=40`、`virtualHeight=200`，卡片窗口初始 30 张中挂载前若干张）：挂载后 `indexMap.size` 旧版与新版均为 `30`，点击第一张卡片后触发 `onRowClick`/`@row-click` 均恰好 **1** 次（`exposureCount` 均为 1），把 `dataSource` 更新为 31 行后 `indexMap.size` 均变为 **31**。同时单次副作用计数不再受隐藏表格污染：React `render` 内计数在挂载时由 60 降为 30（Vue 单元格插槽计数同样由 60 降为 30）；执行「点击一次 + 追加一行」后，React 的纯 render 计数由旧版 184 次降为 **92** 次、Vue 插槽计数由 122 次降为 **61** 次，而外部副作用结果完全一致。反过来，若保留旧写法不迁移，在卡片窗口模式下升级后 `indexMap.size` 会从 30 变成 **14**（只剩窗口内已挂载卡片写入的条目，实测 React 与 Vue 相同），这正是要求迁移的原因。

本决策没有删除公开名。

### D050 React Table 切换到卡片后按可见记录选择和展开

虚拟表格滚动后切到卡片，React Table 以前会从当前页第一行开始取键和源下标。现在 `onSelectionChange` 和 `onExpandChange` 返回可见记录的键，`onRowClick`、`renderCard`、`cardClassName`、列渲染和展开内容收到该记录在 `dataSource` 中的下标。例如行键为 0 到 29、卡片窗口为 `[8, 15)` 时，选择首卡返回 `[8]`，此前返回 `[0]`。

```diff
  <Table virtual responsiveMode="card" cardItemHeight={40}
-   onSelectionChange={keys => setSelectedKeys(correctCardKeys(keys))}
-   renderCard={({ record, index }) => renderItem(record, correctCardIndex(index))}
+   onSelectionChange={setSelectedKeys}
+   renderCard={({ record, index }) => renderItem(record, index)}
  />
```

原有 props 可继续使用。删除对键和源下标的偏移补偿，受控选择和展开直接回写回调给出的键。卡片单选和复选框的默认无障碍序号与表格一致，从当前页第一条数据算起，分组头不计数。上例首卡为 `Select row 9`，排序或翻页后也请用行键识别记录。

### D051 Table 的 CSV 格式化器只影响所在列

React 和 Vue 的 `<Table exportable>` 现在先根据导出范围内的原始记录确定可导出的显示列，再逐列调用 `cellFormatter(value, record)`。只格式化姓名时，`onExport`（Vue `@export`）和下载文件会保留其他列的日期和对象值。共用 `dataKey` 的列各自格式化。隐藏列和在本次记录里没有对应字段的纯渲染列不会导出。

保留现有调用即可。若下游仍要求日期、对象为空串，并保留原先多出的操作列，可显式指定旧格式。`cellFormatter` 只影响 CSV 导出，不负责单元格显示。迁移前后都用 `render` 把日期和对象转成文本，避免 React 直接渲染对象。

```diff
  const renderDate = row => (row.date instanceof Date ? row.date.toISOString() : row.date)
  const renderMeta = row => JSON.stringify(row.meta)
  const columns = [
    { key: 'name', title: 'Name', cellFormatter: value => `Hi ${value}` },
-   { key: 'date', title: 'Date', render: renderDate },
-   { key: 'meta', title: 'Meta', render: renderMeta },
+   { key: 'date', title: 'Date', render: renderDate, cellFormatter: () => '' },
+   { key: 'meta', title: 'Meta', render: renderMeta, cellFormatter: () => '' },
    { key: 'action', title: 'Action', render: renderAction }
  ]
- const dataSource = rows
+ const dataSource = rows.map(row => ({ ...row, action: '' }))
```

按列位置读取 CSV 的调用方请核对表头。仅给无字段的操作列配置 `cellFormatter` 不会使它进入 CSV，需要在记录中提供对应的 `dataKey` 或 `key` 字段。

### D052 Table 固定布局优先使用受控列宽

React 和 Vue 的 Table 现在按列依次使用 `columnWidths[key]`（像素）、`column.width` 和未声明宽度时首次测得的有效宽度。表头、表体、`<colgroup>` 和列窗口使用同一宽度。两列都声明为 80 px 时，下面的旧调用会把首列的 `<col>` 设为 200 px，更新到 60 时也会跟随。此前它一直是 80 px。

```diff
  const columns = [
    { key: 'name', title: '姓名', width: 80 },
    { key: 'age', title: '年龄', width: 80 }
  ]
- <Table tableLayout="fixed" columnLockable columns={columns} columnWidths={{ name: 200 }} />
+ <Table tableLayout="fixed" columnLockable columns={columns} columnWidths={{ name: 80 }} />
```

要保留旧的 80 px，请移除 `name` 的覆盖或像上面一样显式设为 80。Vue 对应 `:column-widths="{ name: 80 }"`。移除覆盖后，原有百分比或 `auto` 声明恢复生效。浏览器仍会分配剩余空间，自动布局也受内容最小宽度约束。锁列偏移按实际单元格宽度对齐。

### D053 Table 导出 CSV 时跳过无格式化器的预读

React 和 Vue 的 `<Table exportable>` 在显示列都没有 `cellFormatter` 时，直接序列化导出范围内的原始记录。此前导出会先读一遍每个单元格，再丢弃格式化结果。如果字段的 getter 有副作用或每次返回不同值，减少这次读取可能改变下载文件的内容，`onExport`（Vue `@export`）收到的 CSV 也会相应改变。

```diff
  const columns = [{ key: 'price', title: '价格' }]
- const dataSource = [{ id: 1, get price() { return readPrice() } }]
+ const dataSource = [{ id: 1, price: readPrice() }]
  const table = <Table exportable columns={columns} dataSource={dataSource} />
```

稳定数据无需改动 props。需要固定取值时，像上面一样在更新数据时保存快照。需要单独控制导出文本时，在该列显式设置 `cellFormatter`，例如 `cellFormatter: value => Number(value).toFixed(2)`。不要依赖 getter 的调用次数。

### D054 Vue VirtualTable 的 overscan 默认值从 5 改为 2

Vue 的 `VirtualTable` 现在默认在视口上、下各预渲染 2 行，与 React 一致。启用列虚拟化时，左右两侧也各预渲染 2 列。

```diff
- <VirtualTable :columns="columns" :data-source="rows" />
+ <VirtualTable :columns="columns" :data-source="rows" :overscan="5" />
```

依赖原有预渲染范围的 Vue 页面请在升级前显式传入 `:overscan="5"`。已显式设置 `overscan` 的调用和组件子路径导入无需调整。两端的 `Table` 仍默认使用 5。

### D055 DataTableWithToolbar 省略分页配置与传空对象一致

React 和 Vue 的 `DataTableWithToolbar` 省略 `pagination` 时，行为与传 `{}` 一致，默认从第 1 页开始，每页 10 条。以前在第 2 页本地搜索可能停在原页，现在会回到第 1 页并回写一次 `{ current: 1, pageSize: 10 }`。远程搜索在提交时请求重置。

点击表头排序或更改每页条数时，原页码仍有效就保留该页。首次更改每页条数时，原先误发的翻页事件改为条数变更事件。若原页码越界，分页器仍会另行通知页码修正。

```diff
- <DataTableWithToolbar {...props} onPageChange={handlePagination} />
+ <DataTableWithToolbar {...props} onPageChange={handlePage} onPageSizeChange={handleSize} />

- <DataTableWithToolbar v-bind="props" @page-change="handlePagination" />
+ <DataTableWithToolbar v-bind="props" @page-change="handlePage" @page-size-change="handleSize" />
```

把首次更改每页条数的处理移到 `onPageSizeChange` 或 `@page-size-change`。搜索后需要保留原页时，传入受控的 `pagination.current`，由父级决定是否采纳回到第 1 页的请求。旧版本可先显式传入 React 的 `pagination={{}}` 或 Vue 的 `:pagination="{}"`。关闭分页仍传 `false`。

### D056 DataTableWithToolbar 移除 query 控件后已提交条件停止过滤

React 和 Vue 的 `DataTableWithToolbar` 本地视图只按 `query.fields` 里仍存在的键应用已提交的标量条件。移除某个字段后，该键的已提交值不再过滤数据，同键的工具栏过滤恢复生效。移除整个 `query` 后，全部已提交条件停止应用，此前被过滤掉的记录恢复可见。收起查询面板仍保留条件与摘要。draft、提交、重置的生命周期不变，字段加回时沿用已提交的值，不新增第二套查询状态。远程模式不受影响，条件仍交给父级处理。

曾通过保留已提交条件并移除控件来继续筛选的调用方，改由父级把有效条件显式交给工具栏 `filters` 或父级数据查询，再移除 `query`。已提交值从 `query.onSubmit`（Vue `@query-submit`）的载荷或 `getQueryValues` 读取。

```diff
- <DataTableWithToolbar {...props} query={{ fields, onSubmit: setCommitted }} />
+ <DataTableWithToolbar {...props} toolbar={{ ...toolbar, filters: [...filters, { key: 'city', label: 'City', options: cityOptions, value: committed.city }] }} />

- <DataTableWithToolbar v-bind="props" :query="{ fields }" @query-submit="setCommitted" />
+ <DataTableWithToolbar v-bind="props" :toolbar="{ ...toolbar, filters: [...filters, { key: 'city', label: 'City', options: cityOptions, value: committed.city }] }" />
```

上面的 `committed` 是提交时保存的载荷，`filters` 与 `cityOptions` 是原有工具栏过滤和选项，受控 `value` 由父级随 `onFiltersChange`（Vue `@filters-change`）更新。条件也可以交给父级数据查询，在请求参数里带上保存的值。只移除部分字段时，其余键的已提交条件照常应用。依赖旧行为的页面在升级前把有效条件搬到 `filters` 或父级查询，再移除 `query`。

### D057 自定义导出在两列共用 dataKey 时覆盖格式化值

React 和 Vue 的 `DataExport` 准备 `customExport` 载荷时先校验实际导出列的字段键（`dataKey || key`）。两列共用同一字段键时不再静默用末列的格式化值覆盖先前列，而是抛出形如 `Duplicate export field "v" (columns "before" and "after")` 的错误，沿现有 `onError`（Vue `@error`）报告，`customExport` 不会被调用，busy 状态照常解锁。隐藏列和纯渲染列先被剔除，只有实际导出的列参与校验。载荷仍是每列一个字段，`cellFormatter` 调用契约不变。内置 xlsx、CSV、Markdown 与 Table 自带 CSV 不受影响，共用 `dataKey` 的两列仍各自写出格式化值。直接调用 Core `sanitizeDataExportRows` 的代码同样会在重复字段键时抛出 `Error`。

确实要把同一来源值导出成两列的调用方，给两列各用独立字段并从原行复制原值。列 `key` 不同而 `dataKey` 相同也算重复。

```diff
  const columns = [
-   { key: 'before', dataKey: 'v', title: 'Before' },
-   { key: 'after', dataKey: 'v', title: 'After' }
+   { key: 'before', title: 'Before' },
+   { key: 'after', title: 'After' }
  ]
  const prefixFormatter = (value, column) => `${column.key}:${value}`
- <DataExport columns={columns} dataSource={rows} cellFormatter={prefixFormatter} customExport={save} />
+ <DataExport columns={columns} dataSource={rows.map(row => ({ ...row, before: row.v, after: row.v }))} cellFormatter={prefixFormatter} customExport={save} />
```

迁移后两列分别读 `before`、`after`，各保住一个格式化值。Vue 对应 `:data-source="rows.map(row => ({ ...row, before: row.v, after: row.v }))"`。只用内置格式的调用方无需改动。本决策没有删除公开名。

### D058 导出等待首帧时 Vue 会使用后来替换的导出数据

Vue `DataExport` 现在在接受导出请求时（显示 busy、让出首帧之前）捕获当前的 `columns`、`dataSource`、`fileName`、`sheetName`、`cellFormatter`、`hiddenColumnKeys` 与 `customExport` 引用，再进入共用异步序列。此前 Vue 在首帧让步之后、内置路径在等待模块加载之后才读取这些 props，等待期间被替换的列、数据、文件名或策略会渗进进行中的那一笔导出。React 的闭包本就在让出帧前持有触发时的 props，两端现在一致。先显示 busy、浏览器让步和失败后仍可重试的 promise 都保留。一笔请求对应一组输入，不整表复制也不冻结记录，对同一引用原地修改的调用方仍按现有数据契约（捕获引用不保证深快照）。同时两次调用仍只处理第一笔，下一笔读取最新 props。

依赖旧行为「先触发导出、再异步替换数据，导出刷新后结果」的 Vue 调用方，迁移时先完成数据更新并等待 `nextTick()`，再触发 `export(format)`。

```diff
- exportRef.value.export('csv')
- rows.value = nextRows
- fileName.value = 'next'
+ rows.value = nextRows
+ fileName.value = 'next'
+ await nextTick()
+ exportRef.value.export('csv')
```

旧写法依赖 Vue 在首帧后读取 props，导出的是替换后的数据。新写法先完成更新再触发，导出的才是刷新后的结果。本来就在触发前准备好数据的调用方无需改动，React 调用方不受影响。本决策没有删除公开名。

### D059 Area 堆叠会丢弃同值不同类型的横坐标数据

Core `stackSeriesData` 与两端 `stacked` 的 AreaChart 现在在并集和系列 lookup 两处都按 `String(x)` 归并横坐标。此前并集按 `String(x)` 去重，系列 lookup 却用原始 x 读写，数字 `1` 的值 `2` 和字符串 `'1'` 的值 `3` 落进同一列时，第二系列拿到合成零点 `y0=2、y1=2`，真实数据被丢弃。修复后 lookup 返回真实 datum，保留它自己的原始 x、对象引用和系列内序号。系列内部同 key 仍取首项，缺位仍合成零，正负仍分开累加，函数签名不变。原本因类型不一致而显示零带的系列，修复后显示真实值，对应的点回调、键盘焦点和 tooltip formatter 也命中真实 datum。

依赖旧零填充结果的调用方，先显式清理重复键或固定旧版本。确实希望两种类别分属两列时，先给它们传互不相同的字符串。

```diff
- const series = [[{ x: 1, y: 2 }], [{ x: '1', y: 3 }]]
+ const series = [[{ x: 'n:1', y: 2 }], [{ x: 's:1', y: 3 }]]
```

旧写法里数字 `1` 与字符串 `'1'` 字符串化后同键，第二系列曾补零。新写法用互异字符串明确分成两列。希望同键合并的调用方不用改调用，同一调用现在返回真实 datum。对象 x 都字符串化为 `[object Object]`，会按同一键合并，需要区分时改用互异字符串。本决策没有删除公开名。

### D060 触摸取消后下一次看板拖动不再移动上一次的卡

Vue 与 React 的 TaskBoard 现在把活跃手势的 `touchcancel` 接入既有取消收尾：撤掉待执行的触摸 RAF，清空拖动标记与落点指示，恢复列体滚动，取消本身不发出移动提案。下一次成功拖动的 `cardId` 由该手势自己的源卡决定。此前取消后上一张卡仍留在拖动态，下一次拖另一张卡会提交上一张；普通放下后旧会话仍拦截列体滑动，要点一张卡才恢复滚动。滚动拦截现在同时要求 tracker 的 `active` 与 `engaged`。tracker 公开的结束快照不变，`onTouchEnd` 仍保留 `engaged`，SSR 挂载前不触 DOM。

消费方按最终事件的卡 ID 和列写入，把取消当作这一手势的结束，允许下一次触摸独立提交。为旧行为加的卡 ID 核对或取消后去重可以移除。

```diff
- // 旧行为下取消后可能提交上一次的卡，消费方曾自行核对卡 ID
- const expected = useRef<string | number | null>(null)
- <TaskBoard
-   onCardMove={(event) => {
-     if (expected.current != null && event.cardId !== expected.current) return
-     moveCard(event)
-   }}
- />
+ // 取消不产生提案，event.cardId 始终是本次手势的源卡
+ <TaskBoard onCardMove={moveCard} />
```

本决策没有删除公开名。

### D061 触摸放到另一块看板时来源看板不再收卡

Vue 与 React 的 TaskBoard 现在只在本板自己的列上提交触摸放下。松手命中另一块看板的列（即使列 id 相同）、嵌套看板自己的列或空白处时，落点指示被清空，不发出移动提案。此前把卡触摸放到兄弟看板的同 id 列时，来源看板会提交一次到自己同 id 列的移动，决策复现里 A 板收到 `[a1, a, b, 0]` 一次，B 板没有任何事件。板内有效移动仍提交一次，公开 `findColumnFromPoint` 的签名与命中逻辑不变，每板列 id 绑定与 HTML5 拖放的 boardId / DataTransfer 校验不变，SSR 挂载前不触 DOM。

消费方直接按事件写入，为旧行为加的松手坐标核对或跨板去重可以移除。意图列放在同一块 TaskBoard 内。确实要跨板移动时，在自定义交互里维护两块受控 `columns`，按各板身份自行提交。

```diff
- // 旧行为下板外松手也会提案，消费方曾记下松手坐标核对看板归属
- const point = useRef({ x: 0, y: 0 })
- <div onTouchEnd={(e) => (point.current = { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY })}>
-   <TaskBoard
-     onCardMove={(event) => {
-       const el = document.elementFromPoint(point.current.x, point.current.y)
-       if (el?.closest('[data-tiger-task-board]') !== boardRef.current) return
-       moveCard(event)
-     }}
-   />
- </div>
+ // 板外放下不产生提案，直接按事件写入
+ <TaskBoard onCardMove={moveCard} />
```

本决策没有删除公开名。

### D062 ActivityFeed 日期组首屏日界不再随宿主时区漂移

Vue 与 React ActivityFeed 的 `groupByDate` 日期组，首屏现在按有效显式 `timeZone` 分桶，缺省或无效时用稳定的 UTC。此前缺省或无效 `timeZone` 的首屏日期标题读取宿主本地 `Date` 字段，服务端与浏览器时区跨日时两端标题不同，hydration 不匹配。以 `2024-05-02T20:00:00.000Z` 为例，旧行为下上海宿主首屏标题是 `2024-05-03`，UTC 宿主是 `2024-05-02`，新行为缺省时两端首屏都是 `2024-05-02`。挂载后缺省时区仍照旧改用浏览器时区。无效显式时区恒用 UTC 日期桶，行时钟照现行规则留空。带偏移的 ISO、epoch 或 `Date` 输入的首屏标题不再依赖宿主。无日期项、已有标题和组内顺序不变，Core 公开 `groupActivityByDate(items, timeZone)` 的默认语义不变。

```diff
- <!-- Vue 旧调用，缺省时区，首屏日界随宿主 -->
- <ActivityFeed :items="items" group-by-date />
+ <!-- Vue 新调用，显式传入有效 IANA 时区 -->
+ <ActivityFeed :items="items" group-by-date time-zone="Asia/Shanghai" />
```

```diff
- // React 旧调用
- <ActivityFeed items={items} groupByDate />
+ // React 新调用
+ <ActivityFeed items={items} groupByDate timeZone="Asia/Shanghai" />
```

需要跨服务端与浏览器稳定日期的调用方，两端显式传入同一有效 IANA 时区，例如 `timeZone="Asia/Shanghai"` 或 `timeZone="UTC"`，时间值用带偏移的 ISO 或 epoch 毫秒。

```diff
- // 无偏移本地字符串在 Date 解析时按宿主时区解释，瞬间本身随宿主
- const items = [{ id: 'a', title: '部署完成', time: '2024-05-02T20:00:00' }]
+ // 带偏移的 ISO 或 epoch 让瞬间跨宿主确定
+ const items = [{ id: 'a', title: '部署完成', time: '2024-05-02T20:00:00.000Z' }]
```

需要本地日期的调用方可以保持缺省，由组件在挂载后改用浏览器时区，并单独验证无偏移字符串及 DST 边界。

本决策没有删除公开名。

### D063 必填评论在提交意见后才发出动作事件

Vue 和 React 的 `WorkflowActionBar`（含 `WorkflowTimeline` 内建操作条）在 `comment` 动作需要意见时，直接按钮和「更多」都会打开意见框。此前直接按钮立即发出事件，「更多」只弹出通用确认框，两者都可能缺少意见。现在空值或纯空白会显示错误并保留意见框，填写后确认才触发 `action` / `onAction`，`payload.comment` 保留输入原文。即使 `confirm` 或 `commentInput` 为 `false`，必填仍生效。

改用内建意见框时，移除宿主的第二个弹框，直接使用事件中的意见。

```diff
  const item = { key: 'note', label: '评论', action: 'comment', commentRequired: true }
- const onAction = (item) => openCommentForm(item, comment => submit(item, comment))
+ const onAction = (item, payload) => submit(item, payload.comment)
```

如果仍要立即打开自有表单，为该项显式关闭内建收集。

```diff
- { key: 'note', label: '评论', action: 'comment', commentRequired: true }
+ { key: 'note', label: '评论', action: 'comment', commentRequired: false }
```

`commentRequired` 先看单项（含从 `buttonPolicy` 转换的单项），再看操作条，最后使用动作默认值。`comment` 默认不必填，未要求意见时仍立即发出事件。`reduceWorkflowAction` 独立按当前节点的按钮政策校验。节点要求意见时，宿主仍须收集并传入非空意见。

直接调用 Core 时，`shouldShowWorkflowActionCommentInput('comment', commentInput, true)` 从 `false` 变为 `true`。`getWorkflowActionConfirmCopy('comment', undefined, { commentRequired: true })` 从 `null` 变为 `{ title: 'Comment', okType: 'primary', icon: 'info', commentPlaceholder: 'Comment required' }`。传入语言包时标题和占位文案分别使用 `actionComment` 和 `commentRequired`。未要求意见时两者仍返回 `false` 和 `null`。本决策没有删除公开名。

### D001 C15-F07 FileManager 与 Upload 的两个 Core 根导出

`@expcat/tigercat-core` 根入口移除了 `sliceBreadcrumbPath` 与 `getUploadButtonClasses`。Vue 和 React 应用按同一方式迁移，组件用法不变。

```diff
- sliceBreadcrumbPath(currentPath, index)
+ currentPath.slice(0, index)
- getUploadButtonClasses(disabled)
+ resolveButtonClasses({ variant: 'outline', size: 'sm', disabled })
```

面包屑截取保留 `Array.prototype.slice` 的端点语义，index 为负数时从尾部倒数，超出长度时返回整段，空路径返回空数组。`resolveButtonClasses` 仍从 Core 根导出，disabled 编排不变。实际使用框架 Upload 的按钮继续走各端 Button。

### D001 C16-F08 五个弹层辅助 Core 根导出

`@expcat/tigercat-core` 根入口移除了下列 5 个弹层辅助导出。Vue 和 React 应用按同一方式迁移，组件用法不变。

```diff
- drawerResizeAxis(placement)
+ const p = resolveDrawerPlacement(placement, direction)
+ p === 'top' || p === 'bottom' ? 'height' : 'width'
- isModalSheetSwipeCloseGesture(gesture)
+ gesture?.direction === 'down'
- sheetDragTransform(axis, distance, sign)
+ const offset = clampSheetDragDistance(distance) * sign
+ axis === 'x' ? `translate3d(${offset}px, 0, 0)` : `translate3d(0, ${offset}px, 0)`
- getPopconfirmCancelButtonClasses()
+ resolveButtonClasses({ variant: 'outline', size: 'sm' })
- getPopconfirmOkButtonClasses(okType)
+ resolveButtonClasses({ variant: okType, size: 'sm' })
```

`drawerResizeAxis` 只接受物理边，逻辑边 start/end 先经 `resolveDrawerPlacement` 换算，方向缺省为 ltr。`sheetDragTransform` 的 distance 先经 `clampSheetDragDistance` 收敛，非有限值与非正数都得到 0，再乘 sign 组装 translate3d。`resolveDrawerPlacement`、`clampSheetDragDistance` 与 `resolveButtonClasses` 仍从 Core 根导出。同文件其余弹层辅助值继续公开。

**Popconfirm 按钮类名的差异**

两个 Popconfirm 按钮类名函数的旧输出与 `resolveButtonClasses` 不等价。旧按钮用 text-xs、单层 border 与 `focus:ring`，取消按钮是 surface 底色，确认按钮按 okType 取 primary 或 danger 配色。`resolveButtonClasses` 输出 text-sm、border-2、`focus-visible:ring` 与 motion 类。依赖精确字符串的应用把 3.0.3 的旧字符串抽成本地常量。

```ts
const popconfirmCancelButtonClasses =
  'px-3 py-1.5 text-xs font-medium rounded-[var(--tiger-radius-md)] transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 bg-[var(--tiger-surface)] text-[var(--tiger-text)] border border-[var(--tiger-border)] hover:bg-[var(--tiger-surface-muted)] focus:ring-[var(--tiger-text-secondary)]'

const popconfirmOkPrimaryClasses =
  'px-3 py-1.5 text-xs font-medium rounded-[var(--tiger-radius-md)] transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 bg-[var(--tiger-primary)] text-[var(--tiger-primary-foreground)] hover:bg-[var(--tiger-primary-hover)] focus:ring-[var(--tiger-primary)]'

const popconfirmOkDangerClasses =
  'px-3 py-1.5 text-xs font-medium rounded-[var(--tiger-radius-md)] transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 bg-[var(--tiger-error)] text-[var(--tiger-error-foreground)] hover:bg-[var(--tiger-error-hover)] focus:ring-[var(--tiger-error)]'
```

共享底座 `getPopconfirmButtonBaseClasses` 仍从 Core 根导出，自管 class 的应用也可以继续用它拼接。

### D001 C17-F04 旧 ContextMenu 定位锚点的四个 Core 根导出

`@expcat/tigercat-core` 根入口移除了 `CONTEXT_MENU_POINT_SIZE`、`getContextMenuPointStyle`、`getContextMenuPointFromEvent` 与 `getContextMenuPointFromElement`。Vue 和 React 应用按同一方式迁移，组件用法不变。

```diff
- CONTEXT_MENU_POINT_SIZE
+ 1
- getContextMenuPointStyle(point)
+ 应用内 fixed 1px 样式对象，见下
- getContextMenuPointFromEvent(event)
+ getContextMenuOpenPoint(event, null)
- getContextMenuPointFromElement(element)
+ getContextMenuOpenPoint(null, element)
```

`getContextMenuOpenPoint` 仍从 Core 根导出，event 优先，其次读 fallbackElement 的左上角，两者都缺省时返回 `{ x: 0, y: 0 }`。调用前仍验证参数存在。需要实体 DOM 锚点的应用自留下面的样式对象，尺寸用本地的 `1`。

```ts
function contextMenuPointStyle(point: { x: number; y: number }): Record<string, string> {
  return {
    position: 'fixed',
    left: `${point.x}px`,
    top: `${point.y}px`,
    width: '1px',
    height: '1px',
    margin: '0px',
    padding: '0px',
    border: '0px',
    pointerEvents: 'none'
  }
}
```

支持虚拟参考的消费方用 `createContextMenuVirtualReference(point, contextElement)`，它不产生节点或 CSS。虚拟参考不能保留实体盒尺寸及祖先 transform 对 fixed 元素的作用。

### D001 C18-F08 Menu 的四个样式片段常量

`@expcat/tigercat-core` 根入口移除了 `menuBaseClasses`、`menuLightThemeClasses`、`menuDarkThemeClasses` 与 `menuCollapsedClasses`。Vue 和 React 应用按同一方式迁移，组件用法不变。

```diff
- menuBaseClasses
- menuLightThemeClasses
- menuDarkThemeClasses
- menuCollapsedClasses
+ getMenuClasses(mode, theme, collapsed)
```

完整 Menu 容器类名改用 `getMenuClasses(mode, theme, collapsed)`，它仍从 Core 根导出，输出按 mode、theme、collapsed 组合原四个片段。只消费单个片段或依赖拼接顺序的应用把 3.0.3 的对应字符串抽成本地常量。

```ts
const menuBaseClasses =
  'flex bg-[var(--tiger-surface)] text-[var(--tiger-text)] border-[var(--tiger-border)]/30'
const menuLightThemeClasses = ''
const menuDarkThemeClasses = 'dark'
const menuCollapsedClasses = 'w-[64px] max-w-full shrink-0'
```

其余 Menu 样式片段、函数与类型继续公开。

### D001 C18-F09 NavigationMenu 的三个 Core 根工具

`@expcat/tigercat-core` 根入口移除了 `shouldSkipNavigationMenuOpenDelay`、`initNavigationMenuRovingTabIndex` 与 `isNavigationMenuBarItem`。Vue 和 React 应用按同一方式迁移，组件用法不变。

```diff
- shouldSkipNavigationMenuOpenDelay(lastOpenAt, now, skipDelayDuration)
+ lastOpenAt > 0 && now - lastOpenAt < skipDelayDuration
- initNavigationMenuRovingTabIndex(root)
+ 应用内初始化，见下
- isNavigationMenuBarItem(element)
+ element.hasAttribute(NAVIGATION_MENU_BAR_ITEM_ATTR)
```

跳过判定保留调用方传入的时钟，lastOpenAt 非正数时恒为 false，间隔恰好等于 skipDelayDuration 时为 false。`NAVIGATION_MENU_BAR_ITEM_ATTR` 与 `getNavigationMenuBarItems` 仍从 Core 根导出。组件的受控停靠状态不能代替仓外代码对任意 DOM 的就地初始化及返回项，依赖这个副作用的应用先替换调用，再删除 import 并升级。

```ts
import { getNavigationMenuBarItems } from '@expcat/tigercat-core'

function initNavigationMenuRovingTabIndex(root: HTMLElement): HTMLElement | null {
  const items = getNavigationMenuBarItems(root)
  if (items.length === 0) return null
  const active = items.find((el) => el.tabIndex === 0) ?? items[0]
  items.forEach((el) => {
    el.tabIndex = el === active ? 0 : -1
  })
  return active
}
```

初始化优先选首个 tabIndex 为 0 的有效项，其次取首项，给它设 0、其余设 -1，返回该元素，空 menubar 返回 null。

### D001 C18-F10 typeahead 的两个 Core 根导出

`@expcat/tigercat-core` 根入口移除了 `isTypeaheadHighlight` 与 `typeaheadShortcutColumn`。Vue 和 React 应用按同一方式迁移，组件用法不变。

```diff
- isTypeaheadHighlight(label, query)
+ const needle = query.trim().toLocaleLowerCase()
+ Boolean(needle) && label.trim().toLocaleLowerCase().startsWith(needle)
- typeaheadShortcutColumn(shortcut)
+ shortcut?.trim() || null
```

前缀判定忽略大小写与首尾空白，查询为空或全空白时恒为 false。快捷键列空白输入返回 null。组件的缓冲匹配消费方继续用 `createTypeaheadHighlight`，它有超时、循环起点与跳过禁用项，不能直接替代无状态前缀判定。定制应用先替换两种调用和空结果处理，再去除旧 import 并升级。`TYPEAHEAD_MATCH_ATTR`、`markTypeaheadMatch` 与 `TypeaheadHighlight` 类型继续公开。

### D001 C19-F16 Collapse、Tabs 与 Pagination 的七个 Core 根辅助函数

`@expcat/tigercat-core` 根入口移除了 `togglePanelKey`、`getNextAccordionHeaderIndex`、`getInitialCollapseContentStyle`、`createCollapseTransitionController`、`nextTabOrder`、`defaultTotalText`、`formatPaginationLiveText`。Vue 和 React 应用按同一方式迁移，组件用法不变。`collapseLevelKeys`、`isPanelActive`、`getCollapseHeaderTarget`、`formatPaginationTotal`、`getPaginationLabels`、`formatPaginationPageIndicator` 与 `CollapseTransitionElement`、`CollapseTransitionController`、`CollapseTransitionControllerOptions` 三个类型继续从 Core 根导出。

```diff
- togglePanelKey(key, keys, accordion)
+ collapseLevelKeys(keys, key, accordion)
- getNextAccordionHeaderIndex(headers, currentKey, action)
+ getCollapseHeaderTarget(headers, headers.findIndex((h) => !h.disabled && h.key === currentKey), action)
- getInitialCollapseContentStyle(expanded)
+ { maxHeight: expanded ? 'none' : '0px', opacity: expanded ? '1' : '0' }
- createCollapseTransitionController(element, options)
+ 应用内迁入 3.0.3 的控制器，见下
- nextTabOrder(keys, from, to)
+ 调用端复制数组并以 splice 移动，见下
- defaultTotalText(total, range)
+ formatPaginationTotal(getPaginationLabels().totalText, total, range)
- formatPaginationLiveText(template, current, total)
+ formatPaginationPageIndicator(template, current, total)
```

`togglePanelKey` 的参数次序改变，单键 accordion 与全部非 accordion 分支等价。调用方传多键且关闭活动项时，旧 helper 保留其他键，`collapseLevelKeys` 返回空数组。需要旧分支的应用在应用层保留它，其余分支走 `collapseLevelKeys`。

```ts
import { collapseLevelKeys, isPanelActive } from '@expcat/tigercat-core'

const next = isPanelActive(key, keys)
  ? keys.filter((k) => String(k) !== String(key))
  : collapseLevelKeys(keys, key, accordion)
```

`getNextAccordionHeaderIndex` 先求当前键在未禁用表头中的索引，再交给 `getCollapseHeaderTarget`。空集合或全部禁用返回 -1，缺键或禁用键取首个可用项，`next`/`prev` 环绕，`first`/`last` 取两端。`getInitialCollapseContentStyle` 内联上面的对象，每次返回新对象，键为 `maxHeight` 与 `opacity`。

`createCollapseTransitionController` 没有等价的公开函数。组件用户让 `CollapsePanel` 负责显示与卸载。依赖原 DOM 动画的应用先把 3.0.3 的控制器迁入应用，再迁离旧导入。当前组件的卸载行为无法保留该独立动画语义，控制器需要单独的迁移窗口，可以在升级前完成迁入。下面的副本取自 3.0.3 的 `collapse-utils.ts`，只依赖公开出口，保留 `update`、`dispose`、尺寸观察、帧取消与 reduced motion。Tigercat 采用 MIT 许可（Copyright (c) 2025 Yizhe Wang），副本需保留许可声明。

```ts
import {
  isBrowser,
  observeSize,
  prefersReducedMotion,
  type CollapseTransitionController,
  type CollapseTransitionControllerOptions,
  type CollapseTransitionElement
} from '@expcat/tigercat-core'

function requestCollapseFrame(
  callback: FrameRequestCallback,
  requestFrame: typeof globalThis.requestAnimationFrame | undefined
): number {
  if (typeof requestFrame === 'function') {
    return requestFrame(callback)
  }

  callback(0)
  return 0
}

function cancelCollapseFrame(
  frame: number,
  cancelFrame: typeof globalThis.cancelAnimationFrame | undefined
): void {
  if (frame && typeof cancelFrame === 'function') {
    cancelFrame(frame)
  }
}

function setCollapsedStyle(element: CollapseTransitionElement): void {
  element.style.overflow = 'hidden'
  element.style.maxHeight = '0px'
  element.style.opacity = '0'
}

function setExpandedStyle(element: CollapseTransitionElement): void {
  element.style.overflow = 'hidden'
  element.style.maxHeight = 'none'
  element.style.opacity = '1'
}

function applyInitialStyle(element: CollapseTransitionElement, expanded: boolean): void {
  if (expanded) {
    setExpandedStyle(element)
  } else {
    setCollapsedStyle(element)
  }
}

export function createCollapseTransitionController(
  element: CollapseTransitionElement,
  options: CollapseTransitionControllerOptions
): CollapseTransitionController {
  const requestFrame = options.requestAnimationFrame ?? globalThis.requestAnimationFrame
  const cancelFrame = options.cancelAnimationFrame ?? globalThis.cancelAnimationFrame
  const reducedMotion = () =>
    options.prefersReducedMotion ? options.prefersReducedMotion() : prefersReducedMotion()
  let frame = 0
  let expanded = options.expanded
  let stopResize: (() => void) | undefined

  applyInitialStyle(element, expanded)

  const clearFrame = () => {
    cancelCollapseFrame(frame, cancelFrame)
    frame = 0
  }

  const syncExpandedHeight = () => {
    if (!expanded) return
    if (element.style.maxHeight === 'none') return
    element.style.maxHeight = `${element.scrollHeight}px`
  }

  const stopObserver = () => {
    stopResize?.()
    stopResize = undefined
  }

  const startObserver = () => {
    if (!isBrowser()) return
    stopObserver()
    stopResize = observeSize(element as unknown as Element, () => {
      syncExpandedHeight()
    })
  }

  const handleTransitionEnd = (event: Event) => {
    const transitionEvent = event as TransitionEvent
    if ((event.target as unknown) !== element || transitionEvent.propertyName !== 'max-height') {
      return
    }

    if (expanded) {
      element.style.maxHeight = 'none'
      stopObserver()
    }
  }

  element.addEventListener('transitionend', handleTransitionEnd)
  if (expanded) {
    startObserver()
  }

  return {
    update(nextExpanded: boolean) {
      if (nextExpanded === expanded) return

      clearFrame()
      expanded = nextExpanded

      if (reducedMotion()) {
        stopObserver()
        if (nextExpanded) {
          setExpandedStyle(element)
          startObserver()
        } else {
          setCollapsedStyle(element)
        }
        return
      }

      if (nextExpanded) {
        element.style.overflow = 'hidden'
        element.style.maxHeight = '0px'
        element.style.opacity = '1'
        startObserver()
        frame = requestCollapseFrame(() => {
          frame = 0
          element.style.maxHeight = `${element.scrollHeight}px`
        }, requestFrame)
      } else {
        stopObserver()
        element.style.overflow = 'hidden'
        element.style.maxHeight = `${element.scrollHeight}px`
        element.style.opacity = '1'
        frame = requestCollapseFrame(() => {
          frame = 0
          element.style.maxHeight = '0px'
          element.style.opacity = '0'
        }, requestFrame)
      }
    },
    dispose() {
      clearFrame()
      stopObserver()
      element.removeEventListener('transitionend', handleTransitionEnd)
    }
  }
}
```

`nextTabOrder` 在调用端复制数组，用 `String` 匹配起止位置，缺项或同索引返回副本，否则以 `splice` 移除并插到原目标索引。依赖数字/字符串等价的消费者保留 `String` 比较。返回值是新数组，元素引用不变。

```ts
function nextTabOrder<K extends string | number>(keys: readonly K[], from: K, to: K): K[] {
  const next = [...keys]
  const fromIndex = next.findIndex((k) => String(k) === String(from))
  const toIndex = next.findIndex((k) => String(k) === String(to))
  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return next
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)
  return next
}
```

`defaultTotalText` 是同形委托，替换两个导入即保留默认语言与格式化。

`formatPaginationLiveText` 仅在模板只含单个标准 `{current}`/`{total}` 且允许本地化时直接换成 `formatPaginationPageIndicator`。旧实现支持 `{page}` 别名、重复占位全部替换、数字按 `String` 显示。新格式只识别 `{current}` 与 `{total}`、只替换首次出现，传入 locale 时按 Intl 数字分组。需要旧显示的应用在调用端原样替换三类占位，再迁入新格式。

```ts
function formatPaginationLiveText(template: string, current: number, totalPages: number): string {
  return template
    .split('{current}')
    .join(String(current))
    .split('{total}')
    .join(String(totalPages))
    .split('{page}')
    .join(String(current))
}
```

### D001 C20-F09 滚动与锚点的六个 Core 根辅助函数

`@expcat/tigercat-core` 根入口移除了 `findActiveAnchor`、`getScrollSpyTargetHrefs`、`getScrollSpyItemByHref`、`resolveSectionActiveHref`、`scrollAreaHasFocusable`、`resolveScrollSpySectionModel`。Vue 和 React 应用按同一方式迁移，组件用法不变。`findActiveAnchorAtOffsetLine`、`getContainerScrollTop`、`getAnchorTargetElement`、`getElementOffsetTop`、`getEnabledScrollSpyItems`、`flattenScrollSpyItems`、`createSectionScrollModel` 继续从 Core 根导出。

```diff
- findActiveAnchor(links, container, bounds, targetOffset)
+ findActiveAnchorAtOffsetLine(links, topForHref, getContainerScrollTop(container) + targetOffset + bounds)
- getScrollSpyTargetHrefs(items)
+ getEnabledScrollSpyItems(items).map((item) => item.href)
- getScrollSpyItemByHref(items, href)
+ flattenScrollSpyItems(items).find((item) => item.href === href)
- resolveSectionActiveHref(controlled, detected)
+ controlled == null || controlled === '' ? detected : controlled
- scrollAreaHasFocusable(root)
+ root?.querySelector('a[href],button,input,select,textarea,iframe,[tabindex]:not([tabindex="-1"])') != null
- resolveScrollSpySectionModel(options)
+ createSectionScrollModel(options)
```

`findActiveAnchor` 有浏览器时用 `findActiveAnchorAtOffsetLine` 组合。`topForHref` 用 `getAnchorTargetElement(href)` 后取 `getElementOffsetTop(element, container)`，缺元素给 null。无浏览器保留 `links[0] ?? ''`，空链接返回空串。Anchor 观察器的最近距离策略会提前选中后一个标题，依赖最后越线语义的应用沿用本替代。

```ts
import {
  findActiveAnchorAtOffsetLine,
  getAnchorTargetElement,
  getContainerScrollTop,
  getElementOffsetTop,
  isBrowser
} from '@expcat/tigercat-core'

function findActiveAnchor(
  links: string[],
  container: HTMLElement | Window,
  bounds = 5,
  targetOffset = 0
): string {
  if (links.length === 0) return ''
  if (!isBrowser()) return links[0] ?? ''
  const topForHref = (href: string) => {
    const element = getAnchorTargetElement(href)
    if (!element) return null
    return getElementOffsetTop(element, container)
  }
  return findActiveAnchorAtOffsetLine(
    links,
    topForHref,
    getContainerScrollTop(container) + targetOffset + bounds
  )
}
```

`getScrollSpyTargetHrefs` 保持递归、禁用与空 href 的过滤顺序。`getScrollSpyItemByHref` 保持首匹配与 `depth`，允许查到禁用项。`resolveSectionActiveHref` 保留非空控制值优先，空字符串回退到检测值。`scrollAreaHasFocusable` 沿用上面的选择器，保留 iframe 与简化匹配语义。`resolveScrollSpySectionModel` 同形委托 `createSectionScrollModel`，保留 `activeHref`、`scrollRoot`、`reducedMotion` 三个字段与容器、reduced motion 求值。

### D001 C21-F09 Carousel 与 Marquee 的 25 个 Core 根导出

`@expcat/tigercat-core` 根入口移除了 `CarouselVisibilityDocument`、`getCarouselDisplayIndex`、`resolveCarouselLoopSnap`、`getCarouselLoopTarget`、`getScrollTransform`、`getCarouselTouchPoint`、`isCarouselHorizontalLock`、`resolveCarouselTabKeyboardNavigation`、`getCarouselDotsOrientation`、`getCarouselCloneAttributes`、`MARQUEE_DURATION_VAR`、`MARQUEE_COPIES_VAR`、`MARQUEE_GAP_VAR`、`MARQUEE_INLINE_SIGN_VAR`、`MARQUEE_COPY_INDEX_VAR`、`marqueePauseHoverClasses`、`marqueePauseFocusClasses`、`marqueeReverseClasses`、`marqueeStaticClasses`、`marqueeCloneClasses`、`isMarqueeVertical`、`isMarqueeReverse`、`resolveMarqueeDuration`、`resolveMarqueeGap`、`shouldLoopMarquee`。Carousel 与 Marquee 组件、props、事件和子路径不变，Vue 和 React 应用按同一方式迁移。`clampSlideIndex`、`resolveCarouselWindowTransition`、`getCarouselAxisTransform`、`isCarouselRtl`、`getGestureTouchPoint`、`isCarouselAxisLock`、`resolveCarouselKeyboardNavigation`、`resolveMarqueeDirection`、`resolveMarqueeRepeat`、`getMarqueeTrackStyle`、`CarouselAutoplayControllerOptions` 等替代入口继续从 Core 根导出。`resolveCarouselTabKeyboardNavigation`、`getCarouselDotsOrientation`、`getCarouselCloneAttributes` 三个名字在仓内连测试引用都没有，实现一并删除，其余声明保留在源文件供直读。

```diff
- import type { CarouselVisibilityDocument } from '@expcat/tigercat-core'
+ type CarouselVisibilityDocument = NonNullable<ReturnType<NonNullable<CarouselAutoplayControllerOptions['getDocument']>>>
- getCarouselDisplayIndex(index, n, looping)
+ looping ? clampSlideIndex(index, n) + 1 : clampSlideIndex(index, n)
- resolveCarouselLoopSnap(display, n)
+ n <= 1 ? null : display === 0 ? n : display === n + 1 ? 1 : null
- getScrollTransform(display, dir)
+ (isCarouselRtl(dir) ? 'translateX(' : 'translateX(-') + (Number.isFinite(display) ? display : 0) * 100 + '%)'
- getCarouselTouchPoint(touches)
+ getGestureTouchPoint(touches)  // 取返回点的 x、y，空触点返回 null
- isCarouselHorizontalLock(start, current)
+ isCarouselAxisLock(start, current, 'horizontal')
- resolveCarouselTabKeyboardNavigation(key, axis, dir)
+ resolveCarouselKeyboardNavigation(key, dir, axis)
- getCarouselDotsOrientation(position)
+ position === 'left' || position === 'right' ? 'vertical' : 'horizontal'
- getCarouselCloneAttributes()
+ { 'data-tiger-carousel-clone': '', 'aria-hidden': true, inert: true } as const
- MARQUEE_DURATION_VAR
+ '--tiger-marquee-duration'
- MARQUEE_COPIES_VAR
+ '--tiger-marquee-copies'
- MARQUEE_GAP_VAR
+ '--tiger-marquee-gap'
- MARQUEE_INLINE_SIGN_VAR
+ '--tiger-marquee-inline-sign'
- MARQUEE_COPY_INDEX_VAR
+ '--tiger-marquee-copy-index'
- marqueePauseHoverClasses
+ 'tiger-marquee-pause-hover'
- marqueePauseFocusClasses
+ 'tiger-marquee-pause-focus'
- marqueeReverseClasses
+ 'tiger-marquee-reverse'
- marqueeStaticClasses
+ 'tiger-marquee-static'
- marqueeCloneClasses
+ 'tiger-marquee-clone'
- isMarqueeVertical(dir)
+ resolveMarqueeDirection(dir) === 'up' || resolveMarqueeDirection(dir) === 'down'
- isMarqueeReverse(dir)
+ resolveMarqueeDirection(dir) === 'end' || resolveMarqueeDirection(dir) === 'down'
- resolveMarqueeDuration(duration)
+ getMarqueeTrackStyle({ duration })['--tiger-marquee-duration']
- resolveMarqueeGap(gap)
+ getMarqueeTrackStyle({ gap })['--tiger-marquee-gap']
- shouldLoopMarquee(repeat)
+ resolveMarqueeRepeat(repeat) >= 2
```

注：Core 内部常量 `marqueeCloneClasses` 后续在 `tiger-marquee-clone` 后附加了 `motion-reduce:hidden` 工具类用于减少动效下隐藏克隆；上表替代保留稳定的标记类 `tiger-marquee-clone` 本身，Marquee 组件内部样式不受影响。若下游此前把该字符串整体拿去做非类名的精确全等比较，请改用类名包含判断。

`CarouselVisibilityDocument` 是纯类型，迁移表达式从保留的 `CarouselAutoplayControllerOptions['getDocument']` 回调取回同一文档形状，编译期双向等价，运行时不产生 JavaScript。`getCarouselDisplayIndex` 与 `resolveCarouselLoopSnap` 服务旧克隆布局，先用 `clampSlideIndex` 收敛索引再按上式计算，边界输入（空轨道、越界、非有限数）与旧实现逐例一致。

`getCarouselLoopTarget` 有两种归宿。真实节点轨道改用保留的 `resolveCarouselWindowTransition({ from, to, count: n, looping, source: 'step' })`，取其 `base` 与 `toOffset`，这是与旧克隆索引不同的模型，切换前请确认轨道渲染方式。仍自管旧克隆轨道的调用按下面的本地表达式迁移，返回值与旧实现的 `logicalIndex`、`displayIndex`、`needsSnap` 在全部边界输入上一致。

```ts
import { clampSlideIndex } from '@expcat/tigercat-core'

function carouselLoopTarget(from: number, to: number, n: number, looping: boolean) {
  const a = clampSlideIndex(from, n)
  const b = clampSlideIndex(to, n)
  const wrapNext = looping && a === n - 1 && b === 0
  const wrapPrev = looping && a === 0 && b === n - 1
  return {
    logicalIndex: wrapNext ? 0 : b,
    displayIndex: !looping ? b : wrapNext ? n + 1 : wrapPrev ? 0 : b + 1,
    needsSnap: Boolean(wrapNext || wrapPrev)
  }
}
```

`getScrollTransform` 的迁移取决于调用方要的字符串形式。需要保留原 `translateX(...)` CSS 字符串的调用用上面的本地表达式，RTL 返回正位移、LTR 返回负位移，与修正后的旧行为一致。只用标准轨道样式的调用改用 `getCarouselAxisTransform(display, 'horizontal', 1, dir)`，它输出 `translate3d(...)` 形式，字符串与旧 helper 不同，标准非负 display 下渲染位移等价。负 display 在 LTR（含缺省方向）下旧 helper 输出 `translateX(--…)` 非法字符串、浏览器忽略，本地表达式逐字保留这一旧怪癖，axis 形式则归一为有效 `translate3d`。需要逐字旧字符串的调用一律用本地表达式。v3.0.0-rc.2 档案里以 `getScrollTransform` 为 RTL 位移参照的说明已加注指向本段。

`getCarouselTouchPoint` 委托保留的 `getGestureTouchPoint`，取返回点的 `x`、`y` 组成新对象，空触点返回 null。`isCarouselHorizontalLock` 同形委托 `isCarouselAxisLock(start, current, 'horizontal')`。`resolveCarouselTabKeyboardNavigation` 与 `resolveCarouselKeyboardNavigation` 仅参数顺序不同，迁移时把 `dir` 与 `axis` 对调。`getCarouselDotsOrientation` 与 `getCarouselCloneAttributes` 用上面的字面量表达式即可，后者每次返回新对象。

Marquee 的五个 CSS 变量常量与五个类片段常量都是固定字符串，直接按 diff 替换字面量。`isMarqueeVertical` 与 `isMarqueeReverse` 先用保留的 `resolveMarqueeDirection` 归一化方向再判断，非法方向回退与旧实现一致。`resolveMarqueeDuration` 与 `resolveMarqueeGap` 改读 `getMarqueeTrackStyle` 的对应变量，保留缺省与非法数值回退、长度格式与单位处理。`shouldLoopMarquee` 用 `resolveMarqueeRepeat(repeat) >= 2`，保留默认值与上下限。

### D001 C22-F08 LoadingBar、Progress 与 Skeleton 的 20 个 Core 根导出

`@expcat/tigercat-core` 根入口移除了 `DEFAULT_LOADING_BAR_ARIA_LABEL`、`LOADING_BAR_START_PERCENTAGE`、`LOADING_BAR_MAX_TRICKLE_PERCENTAGE`、`LOADING_BAR_TRICKLE_INTERVAL_MS`、`LOADING_BAR_FINISH_HIDE_DELAY_MS`、`loadingBarContainerBaseClasses`、`createInitialLoadingBarState`、`clampLoadingBarPercentage`、`resolveLoadingBarColor`、`resolveLoadingBarHeight`、`resolveLoadingBarFillColor`、`resolveLoadingBarAriaLabel`、`getLoadingBarColorClasses`、`nextLoadingBarTricklePercentage`、`resolveLoadingBarMountTarget`、`formatProgressPercent`、`clampPercentage`、`skeletonBaseClasses`、`skeletonAnimationClasses`、`skeletonVariantSizeClasses`。仅定义文件内使用的 59 个值和类型全部保留，其中 `LoadingBarProps`、`MessageProps`、`NotificationProps`、`NotificationActionContext`、`NotificationAction` 有明确组件文档消费。`createLoadingBarController`、`getLoadingBarContainerClasses`、`getLoadingBarFillClasses`、`getLoadingBarNoticeText`、`getLoadingBarProgressValue`、`getLoadingLabel`、`resolveImperativeMountTarget`、`getSkeletonClasses` 等替代入口继续从 Core 根导出。Vue 和 React 应用按同一方式迁移，组件用法不变。

Core 根没有公开的 `clamp`，下表与迁移表达式里的 `clamp(p)` 指应用本地的百分比收敛函数，定义如下，`clampLoadingBarPercentage` 与 `clampPercentage` 的边界行为都与它逐例一致。

```ts
const clamp = (p: number): number => (Number.isFinite(p) ? Math.max(0, Math.min(100, p)) : 0)
```

```diff
- DEFAULT_LOADING_BAR_ARIA_LABEL
+ getLoadingBarNoticeText('loading')
- LOADING_BAR_START_PERCENTAGE
+ const startPercentage = 8
- LOADING_BAR_MAX_TRICKLE_PERCENTAGE
+ const trickleMax = 94
- LOADING_BAR_TRICKLE_INTERVAL_MS
+ const trickleIntervalMs = 200
- LOADING_BAR_FINISH_HIDE_DELAY_MS
+ const finishHideDelayMs = 300
- loadingBarContainerBaseClasses
+ getLoadingBarContainerClasses()
- createInitialLoadingBarState()
+ createLoadingBarController().getState()
- clampLoadingBarPercentage(p)
+ clamp(p)
- resolveLoadingBarColor(color)
+ color ?? 'primary'
- resolveLoadingBarHeight(height)
+ typeof height === 'number' && Number.isFinite(height) && height > 0 ? height : 2
- resolveLoadingBarFillColor(status, color)
+ status === 'error' ? 'danger' : (color ?? 'primary')
- resolveLoadingBarAriaLabel(ariaLabel, locale)
+ getLoadingLabel(locale, ariaLabel?.trim())
- getLoadingBarColorClasses(color)
+ getLoadingBarFillClasses('loading', color)
- nextLoadingBarTricklePercentage(current, random)
+ createLoadingBarController()  // 自身 trickle，精确手算见下
- resolveLoadingBarMountTarget(container)
+ resolveImperativeMountTarget(container)
- formatProgressPercent(p, locales)
+ new Intl.NumberFormat(locales, { style: 'percent', maximumFractionDigits: 0 }).format(clamp(p) / 100)
- clampPercentage(p)
+ clamp(p)
- skeletonBaseClasses
+ getSkeletonClasses('text', 'none', 'circle', { omitWidth: true, omitHeight: true })
- skeletonAnimationClasses[animation]
+ getSkeletonClasses(variant, animation)
- skeletonVariantSizeClasses[variant]
+ getSkeletonClasses(variant, 'none')
```

四个数值常量改本地常量即可，跟随 Controller 行为的调用在浏览器中 `controller.start()` 后读 `controller.getState().percentage` 得到起始 8，trickle 间隔 200ms、结束隐藏延迟 300ms 与常量一致，组件测试可直接验状态更新或等待宿主消失。`DEFAULT_LOADING_BAR_ARIA_LABEL` 用 `getLoadingBarNoticeText('loading')`，无 locale 时得到相同缺省文本。`loadingBarContainerBaseClasses` 同形委托 `getLoadingBarContainerClasses()`。

`createInitialLoadingBarState` 与 `createLoadingBarController().getState()` 的取值相等，引用语义有一处差异。旧 helper 每次调用返回一份新快照，`getState()` 返回控制器的活状态，在未突变前引用稳定。依赖「每次拿到独立对象」的调用方请自行展开一份副本。

`resolveLoadingBarColor` 对类型内的输入用 `color ?? 'primary'`。接收外部数据时改用 `['primary', 'success', 'warning', 'danger', 'info'].includes(color ?? '') ? color : 'primary'`，非法值回退 primary，与旧实现一致。`resolveLoadingBarFillColor` 的 `status === 'error'` 分支返回 danger，其余走 `color ?? 'primary'`，外部颜色先按上行校验。`resolveLoadingBarHeight` 保留正有限数否则回退 2。`resolveLoadingBarAriaLabel` 委托 `getLoadingLabel(locale, ariaLabel?.trim())`，保留空白裁剪与 locale 回退。

`getLoadingBarColorClasses` 的迁移分两种。进度填充用 `getLoadingBarFillClasses('loading', color)`，它在颜色 class 之外还带基础 class，是旧颜色 class 的超集。只需要颜色 class 的应用维护本地色表，danger 用 `--tiger-error`。

```ts
const loadingBarColorClasses = {
  primary: 'bg-[color:var(--tiger-primary)]',
  success: 'bg-[color:var(--tiger-success)]',
  warning: 'bg-[color:var(--tiger-warning)]',
  danger: 'bg-[color:var(--tiger-error)]',
  info: 'bg-[color:var(--tiger-info)]'
} as const
```

`nextLoadingBarTricklePercentage` 常规进度直接用 `createLoadingBarController()` 的自身 trickle。需要保留精确手算的调用按下面的本地表达式迁移，`random()` 仅在 `p` 小于 94 时求值，调用次数与旧实现一致。

```ts
const clamp = (p: number): number => (Number.isFinite(p) ? Math.max(0, Math.min(100, p)) : 0)

function nextTrickle(current: number, random: () => number): number {
  const p = clamp(current)
  if (p >= 94) return 94
  const sample = random()
  const s = Number.isFinite(sample) ? Math.max(0, Math.min(1, sample)) : 0.5
  return Math.min(94, p + Math.max(0.5, (94 - p) * 0.08 * (0.4 + s)))
}
```

`resolveLoadingBarMountTarget` 同形委托 `resolveImperativeMountTarget(container)`，非法选择器的告警路径只在浏览器触发。`formatProgressPercent` 用 `Intl.NumberFormat` 的 percent 风格配 `clamp(p) / 100`，保留整数百分比与 locale 分组。`clampPercentage` 用本地 `clamp(p)`。

Skeleton 的三个 class 入口改用 `getSkeletonClasses`。`skeletonBaseClasses` 用 `getSkeletonClasses('text', 'none', 'circle', { omitWidth: true, omitHeight: true })`。`skeletonAnimationClasses` 标准骨架用 `getSkeletonClasses(variant, animation)`，只取动画类时用本地表 `({ pulse: 'tiger-motion-aware tiger-skeleton-pulse', wave: 'tiger-motion-aware tiger-skeleton-wave', none: '' })[animation]`。`skeletonVariantSizeClasses` 用 `getSkeletonClasses(variant, 'none')` 获取骨架及默认几何 class，直接读取原尺寸记录的调用把宽高放在本地尺寸表再按 `sizes[variant]` 取值。

### D001 C23-F16 Tree 与虚拟滚动的 22 个 Core 根导出

`@expcat/tigercat-core` 根入口移除了 `shouldLoadTreeNode`、`getLeafKeys`、`getDescendantKeys`、`getCheckedKeysByStrategy`、`checkedSetsFromState`、`TreeKeyboardContext`、`treeNodeWrapperClasses`、`treeNodeContentClasses`、`treeNodeHoverClasses`、`treeNodeSelectedClasses`、`treeNodeDisabledClasses`、`treeNodeExpandIconClasses`、`treeNodeExpandIconExpandedClasses`、`treeNodeCheckboxClasses`、`treeNodeChildrenClasses`、`treeLineClasses`、`exclusiveRangeToInclusive`、`infiniteScrollContainerClasses`、`resolveTreeKeyList`、`resolveDisplayedExpandedKeys`、`treeExpandedStateFromKeys`、`treeExpandedKeysFromState`。Tree 与虚拟滚动组件、props、事件和子路径不变，Vue 和 React 应用按同一方式迁移。TreeSelect 依赖的规范迁移目标 `getTreeVirtualAlignScrollTop` 与 `gateBranchLoad`、`nodeHasChildren`、`treeKeyId`、`resolveOutwardCheckedKeys`、`uniqueTreeKeys`、`EMPTY_TREE_KEYS`、`getInfiniteScrollContainerClasses`、`getTreeNodeClasses`、`getTreeNodeExpandIconClasses`、`getTreeIndentSlotClasses`、`getTreeKeyboardAction`、`getFixedVirtualRange`、`calculateVirtualRange`、`scrollTopForVirtualAlign` 等替代入口继续从 Core 根导出。`resolveTreeKeyList`、`resolveDisplayedExpandedKeys`、`treeExpandedStateFromKeys`、`treeExpandedKeysFromState` 四个名字在仓内连测试引用都没有，实现一并删除，其余声明保留在源文件供内部计算与直读。

```diff
- shouldLoadTreeNode({ node, hasLoadData, loadedIds, loadingIds })
+ const id = treeKeyId(node.key)
+ gateBranchLoad({ isLeaf: node.isLeaf, hasChildren: nodeHasChildren(node), hasLoadData, loaded: loadedIds.has(id), loading: loadingIds.has(id) }) === 'load'
- getLeafKeys(tree)
+ leafKeys(tree)
- getDescendantKeys(node, options)
+ descKeys(node, options?.skipDisabled === true)
- getCheckedKeysByStrategy(state, tree, strategy)
+ resolveOutwardCheckedKeys(state, tree, strategy, false)
- checkedSetsFromState(state)
+ { checkedSet: new Set(state.checked), halfCheckedSet: new Set(state.halfChecked) }
- import type { TreeKeyboardContext } from '@expcat/tigercat-core'
+ type TreeKeyboardContext = Parameters<typeof getTreeKeyboardAction>[0]
- treeNodeWrapperClasses
+ 'select-none'
- treeNodeContentClasses
+ 'flex items-center px-2 py-1.5 rounded tiger-motion-aware transition-colors duration-200 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tiger-focus-ring)]'
- treeNodeHoverClasses
+ 'hover:bg-[var(--tiger-tree-node-hover,var(--tiger-outline-bg-hover))]'
- treeNodeSelectedClasses
+ 'bg-[color-mix(in_srgb,var(--tiger-primary)_10%,transparent)] text-[var(--tiger-primary)]'
- treeNodeDisabledClasses
+ 'opacity-50 cursor-not-allowed'
- treeNodeExpandIconClasses
+ 'inline-flex items-center justify-center w-6 h-6 min-w-6 min-h-6 p-0 border-0 bg-transparent text-current tiger-motion-aware transition-transform duration-200 motion-reduce:transition-none'
- treeNodeExpandIconExpandedClasses
+ 'rotate-90'
- treeNodeCheckboxClasses
+ 'me-2 shrink-0'
- treeNodeChildrenClasses
+ 'ms-6'
- treeLineClasses
+ 'border-s border-[var(--tiger-border)]'
- exclusiveRangeToInclusive(range)
+ { startIndex: range.start, endIndex: range.end - 1, offsetTop: range.offsetTop, totalHeight: range.totalHeight }
- infiniteScrollContainerClasses
+ getInfiniteScrollContainerClasses('vertical')
- resolveTreeKeyList(keys)
+ { controlled: keys !== undefined, keys: keys ?? EMPTY_TREE_KEYS }
- resolveDisplayedExpandedKeys({ expandedKeys, autoExpandKeys })
+ uniqueTreeKeys([...expandedKeys, ...autoExpandKeys])
- treeExpandedStateFromKeys(keys)
+ Object.fromEntries(Array.from(keys, key => [treeKeyId(key), true]))
- treeExpandedKeysFromState(state)
+ Object.keys(state).filter(key => state[key])
```

`leafKeys` 与 `descKeys` 是应用本地表达式，定义如下。`descKeys` 遇到 disabled 跳过整个子树。

```ts
import type { TreeNode, TreeNodeKey } from '@expcat/tigercat-core'

const leafKeys = (nodes: TreeNode[]): TreeNodeKey[] =>
  nodes.flatMap((n) => (n.isLeaf === true || !n.children?.length ? [n.key] : leafKeys(n.children)))
const descKeys = (n: TreeNode, skip: boolean): TreeNodeKey[] =>
  (n.children ?? []).flatMap((c) => (skip && c.disabled ? [] : [c.key, ...descKeys(c, skip)]))
```

`shouldLoadTreeNode` 旧函数对 disabled 不设门禁，等价调用不传 disabled，缺 loadData、显式叶、已有 children、已加载或加载中、数字 key 等边界输入与旧实现逐例一致。`getCheckedKeysByStrategy` 在 strategy 为 `'all'` 时两侧都返回 `state.checked` 原引用，`resolveOutwardCheckedKeys` 的 `checkStrictly` 传 `false` 时委托同一叶实现。`TreeKeyboardContext` 是纯类型，迁移表达式从保留的 `getTreeKeyboardAction` 取回同一参数形状，编译期双向等价，运行时不产生 JavaScript，叶文件保留该类型作为函数参数类型。

Tree 的 10 个类片段都是固定字符串，直接按 diff 替换字面量。Tree 行继续由 `getTreeNodeClasses` 组装，展开图标完整两态样式用 `getTreeNodeExpandIconClasses(expanded)`，分支线完整样式用 `getTreeIndentSlotClasses(slot)`。`exclusiveRangeToInclusive` 空区间保持 `endIndex` 为 `-1`，内部 `getFixedVirtualRange` 与 `fixedSizeStrategy` 继续使用叶实现。`infiniteScrollContainerClasses` 也可用本地字面量 `'tiger-infinite-scroll relative overflow-auto'`。

`resolveTreeKeyList` 输入 `undefined` 时复用 Core 的 `EMPTY_TREE_KEYS` 保留共享空数组，已定义输入返回原数组引用。`resolveDisplayedExpandedKeys` 旧实现与迁移表达式都经 `uniqueTreeKeys` 返回新数组，typed key 去重顺序一致。`treeExpandedStateFromKeys` 的键经 `treeKeyId` 编码，`treeExpandedKeysFromState` 旧结果是已编码字符串，回迁不解码。

### D001 C24-F12 十一个无仓内生产消费者的公开表格名称

`@expcat/tigercat-core` 根入口移除了 `tableContainerClasses`、`tableResponsiveTableClasses`、`tableResponsiveCardListClasses`、`TABLE_STICKY_HEADER_Z_INDEX`、`getTableResponsiveCardListClasses`、`resolveTableRecordKey`、`reorderTableColumnsByKey`、`reorderTableRowsByKey`、`getRowKey`、`createTableRowKeyCache`，CSV 子路径 `@expcat/tigercat-core/utils/table-export` 移除了 `tableExportButtonClasses`。Table 组件、props、事件和其余子路径不变，Vue 和 React 应用按同一方式迁移。`TableRowKeyCache` 类型与 `resolveTableRowKeys`、`readTableRowKeyValue`、`allocateTableFallbackRowKey`、`getTableResponsiveTableClasses` 等替代入口继续从 Core 根导出，`TableCsvExportOptions`、`escapeCsvValue`、`exportTableToCsv`、`exportTableData`、`downloadCsv`、`downloadTableExport` 继续从 CSV 子路径导出。`tableContainerClasses`、`tableResponsiveTableClasses`、`tableResponsiveCardListClasses`、`TABLE_STICKY_HEADER_Z_INDEX`、`getTableResponsiveCardListClasses`、`tableExportButtonClasses` 六个名字在仓内没有引用，实现一并删除，其余声明保留在源文件供内部计算与直读。

```diff
- tableContainerClasses
+ 'relative w-full overflow-auto'
- tableResponsiveTableClasses
+ 'max-sm:min-w-max'
- tableResponsiveCardListClasses
+ 'hidden max-sm:grid max-sm:gap-3 max-sm:p-3'
- TABLE_STICKY_HEADER_Z_INDEX
+ 20
- getTableResponsiveCardListClasses(bp)
+ ({ sm: 'hidden max-sm:grid max-sm:gap-3 max-sm:p-3', md: 'hidden max-md:grid max-md:gap-3 max-md:p-3', lg: 'hidden max-lg:grid max-lg:gap-3 max-lg:p-3' })[bp === undefined ? 'sm' : bp]
- resolveTableRecordKey(record, sourceIndex, rowKey, getRowKey)
+ resolveTableRowKeys([record], rowKey === undefined ? 'id' : rowKey, getRowKey, sourceIndex)[0]!
- reorderTableColumnsByKey(columns, fromKey, toKey)
+ moveColumns(columns, fromKey, toKey)
- reorderTableRowsByKey(data, fromKey, toKey, getKey)
+ moveRows(data, fromKey, toKey, getKey)
- getRowKey(record, rowKey, index)
+ rowKeyOf(record, rowKey, index)
- createTableRowKeyCache(rowKey)
+ makeCache(rowKey)
- import { tableExportButtonClasses } from '@expcat/tigercat-core/utils/table-export'
+ const tableExportButtonClasses = 'inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-[var(--tiger-radius-md)] border border-[var(--tiger-border)] text-[var(--tiger-text)] bg-[var(--tiger-surface)] hover:bg-[var(--tiger-surface-muted)] transition-colors'
```

`moveColumns`、`moveRows`、`rowKeyOf`、`makeCache` 是应用本地表达式，定义如下。

```js
import {
  readTableRowKeyValue,
  allocateTableFallbackRowKey,
  resolveTableRowKeys
} from '@expcat/tigercat-core'

const moveColumns = (columns, fromKey, toKey) => {
  if (fromKey === toKey) return columns
  const next = [...columns]
  const from = next.findIndex((column) => column.key === fromKey)
  const to = next.findIndex((column) => column.key === toKey)
  if (from < 0 || to < 0) return columns
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}
const moveRows = (data, fromKey, toKey, getKey) => {
  if (fromKey === toKey) return data
  const keys = data.map((record, index) => getKey(record, index))
  const from = keys.indexOf(fromKey)
  const to = keys.indexOf(toKey)
  if (from < 0 || to < 0) return data
  const next = [...data]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}
const rowKeyOf = (record, rowKey, index) =>
  readTableRowKeyValue(typeof rowKey === 'function' ? rowKey(record) : record[rowKey]) ??
  allocateTableFallbackRowKey(index, new Set())
const makeCache = (rowKey) => {
  const cache = new WeakMap()
  return {
    get(record, index) {
      const isObject = typeof record === 'object' && record !== null
      if (isObject && cache.has(record)) return cache.get(record)
      const raw = typeof rowKey === 'function' ? rowKey(record) : record[rowKey]
      const key = readTableRowKeyValue(raw)
      if (key === undefined) return allocateTableFallbackRowKey(index, new Set())
      if (isObject) cache.set(record, key)
      return key
    },
    getMany(records, indexOffset = 0) {
      return resolveTableRowKeys(records, rowKey, undefined, indexOffset)
    }
  }
}
```

`resolveTableRecordKey` 的 `rowKey` 旧缺省值是 `'id'`，迁移表达式在省略该参数时显式补 `'id'`。旧实现本身委托 `resolveTableRowKeys`，缺失身份的开发期诊断与回退键逐例一致。`getRowKey` 与 `createTableRowKeyCache` 把 `0` 与 `'0'` 当作有效键，`''`、`null`、`undefined` 回退到 `tiger-row:` 前缀键，缓存对对象记录命中，回退键不入缓存，`getMany` 委托 `resolveTableRowKeys`。两个 reorder 函数在 `fromKey === toKey` 或缺键时返回原数组引用，其余情况返回新数组且元素引用保留。`getTableResponsiveCardListClasses` 省略 `bp` 时取 `'sm'`，越界断点两侧都返回 `undefined`。

类与 z-index 的五个常量都是固定字面量，直接按 diff 替换。扫描 Tailwind class 的消费方请在应用自己的文件里声明完整字面量。`tableExportButtonClasses` 同样是固定字符串，迁移后为应用常量。

### D001 C25-F11 Core 再导出 26 个无仓内生产路径消费的回收候选

`@expcat/tigercat-core` 根入口移除了 22 个 VirtualTable 工具和常量，以及 `printExchangeTokens`、`createExportStream`。`@expcat/tigercat-core/utils/data-export` 子路径移除了 `exportData` 和 `DATA_EXPORT_FORMATS`。Vue 和 React 组件的用法不变。直接导入、转导出或用模块对象读取这些名字的应用按下列方式迁移。

#### 数据导出、打印与分块

已知格式直接调用同一子路径的序列化函数。运行时才确定格式时，用下方的 `serialize` 保留未知格式的开发警告与异常。

```diff
- import { exportData, DATA_EXPORT_FORMATS } from '@expcat/tigercat-core/utils/data-export'
- import { printExchangeTokens, createExportStream } from '@expcat/tigercat-core'
+ import { exportDataToXlsx, exportDataToCsv, exportDataToMarkdown } from '@expcat/tigercat-core/utils/data-export'
+ import { devWarn, type DataExportFormat, type DataExportOptions, type PrintExchangeTokens, type TableColumn } from '@expcat/tigercat-core'

- exportData(cols, rows, fmt, opt)
+ serialize(cols, rows, fmt, opt)
- const formats = DATA_EXPORT_FORMATS
+ const formats: readonly DataExportFormat[] = ['xlsx', 'markdown', 'csv']
- const printTokens = printExchangeTokens
+ const printTokens: PrintExchangeTokens = { marginMm: 16, pageBreak: 'auto' }
- createExportStream(rows, { chunkSize })
+ chunks(rows, chunkSize)
```

```ts
function serialize<T>(
  cols: TableColumn<T>[],
  rows: T[],
  fmt: DataExportFormat,
  opt?: DataExportOptions<T>
) {
  if (fmt === 'xlsx') return exportDataToXlsx(cols, rows, opt)
  if (fmt === 'csv') return exportDataToCsv(cols, rows, opt)
  if (fmt === 'markdown') return exportDataToMarkdown(cols, rows, opt)
  devWarn('DataExport.format', `Unknown export format "${String(fmt)}"`)
  throw new Error('Unknown export format: ' + String(fmt))
}

function* chunks<T>(rows: Iterable<T>, size: number): Generator<T[], void, void> {
  if (!Number.isInteger(size) || size <= 0) throw new Error('chunkSize must be a positive integer')
  let part: T[] = []
  for (const row of rows) {
    part.push(row)
    if (part.length !== size) continue
    yield part
    part = []
  }
  if (part.length) yield part
}
```

把 `formats` 和 `printTokens` 放在应用的共享模块中，各初始化一次，打印参数仍可写。`DEFAULT_DATA_EXPORT_FORMATS` 把 CSV 排在 Markdown 前，顺序与旧枚举不同。`chunks` 首次迭代时校验大小，最后一块可以不足一整块，行对象沿用原引用。

#### 虚拟表宽度、行键与选择

以下保留的函数、类型和样式常量均从 `@expcat/tigercat-core` 根入口导入。每批行共用一个新的 `Set`，解析单行 DOM 键时直接读 `domKey`。

```diff
- const widthPx = resolveVirtualTableWidth(width)
+ const widthPx = tableWidth(width)
- const top = scrollTopToRevealVirtualTableRow(input)
+ const top = revealScrollTop(input)
- const identities = resolveVirtualTableRowIdentities(rows, rowKey, getRowKey)
+ const used = new Set<string>()
+ const identities = rows.map((row, i) => resolveVirtualTableRowIdentity(row, i, getRowKey ?? rowKey, used))
- const next = nextEnabledRowIndex(count, from, isDisabled)
+ const next = firstEnabled(count, from, isDisabled)
- const domKey = getVirtualRowKey(row, i, rowKey)
+ const domKey = resolveVirtualTableRowIdentity(row, i, rowKey).domKey
- const keys = resolveVirtualTableSelectedKeys(value)
+ const keys = selectedRowKeys(value)
- const selection = getNextVirtualTableSelection({ type, selectedKeys, key })
+ const selection = type === 'radio' ? [key] : getNextTableSelectAllKeys(
+   selectedKeys, [key], !selectedKeys.some(item => tableRowKeyId(item) === tableRowKeyId(key))
+ )
```

```ts
function tableWidth(width: unknown): number | 'auto' {
  if (typeof width === 'string' && width.trim() !== '' && width !== 'auto') {
    devWarn(
      'VirtualTable.width',
      `VirtualTable width must be a number or "auto"; received "${width}"`
    )
  }
  return typeof width === 'number' && Number.isFinite(width) && width > 0 ? width : 'auto'
}

function selectedRowKeys(value: unknown): (string | number)[] {
  if (value !== undefined && !Array.isArray(value)) {
    devWarn(
      'VirtualTable.rowSelection.selectedRowKeys',
      'selectedRowKeys must be an array; treating as []'
    )
  }
  return Array.isArray(value) ? value : []
}

function revealScrollTop(input: {
  scrollTop: number
  viewportHeight: number
  headerHeight: number
  itemHeight: number
  index: number
}) {
  const pixels = (value: number) => (Number.isFinite(value) ? Math.max(0, value) : 0)
  const top = pixels(input.scrollTop)
  const viewport = pixels(input.viewportHeight)
  const header = pixels(input.headerHeight)
  const height = pixels(input.itemHeight)
  if (!height || !viewport) return top
  const start = Math.max(0, input.index) * height
  const end = start + height
  if (start >= top + header && end <= top + viewport) return top
  if (start < top + header) return Math.max(0, start - header)
  return Math.max(0, end - viewport)
}

function firstEnabled(count: number, from: number, isDisabled: (index: number) => boolean) {
  if (count <= 0) return 0
  const start = ((from % count) + count) % count
  for (let step = 0; step < count; step++) {
    const index = (start + step) % count
    if (!isDisabled(index)) return index
  }
  return start
}
```

`selectedRowKeys` 对数组返回原引用，其余输入每次新建空数组。保留上面的 `devWarn` 调用可沿用开发环境的提示和去重规则。行已完整显示在吸顶表头下方时保持滚动位置。全部行禁用时，`firstEnabled` 返回环绕后的起点。

#### 虚拟表样式和常量

```diff
- getVirtualTableContainerClasses(bordered, className)
+ [virtualTableContainerClasses, bordered && virtualTableBorderedClasses, className].filter(Boolean).join(' ')
- getVirtualTableRowClasses(i, striped, selected)
+ [virtualTableRowClasses, virtualTableRowHoverClasses, striped && i % 2 === 1 && virtualTableRowStripedClasses, selected && virtualTableRowSelectedClasses].filter(Boolean).join(' ')
- getVirtualTableFixedCellStyle(key, info, kind)
+ legacyStickyStyle(key, info, kind)
- getVirtualTableFixedCellClasses(o)
+ getTableFixedCellClasses({
+   ...o, view: 'virtual-table', stripedActive: o.striped && o.rowIndex % 2 === 1,
+   hoverable: o.hoverable ?? true, selectedClassName: virtualTableFixedCellSelectedClasses
+ })
- getVirtualTableFixedHeaderCellClasses(column, fixedInfo, stickyHeader)
+ getTableFixedHeaderCellClasses({ view: 'virtual-table', column, fixedInfo, stickyHeader })
- getVirtualTableFixedColumnPosition(column, fixedInfo)
+ getFixedColumnPosition(column, fixedInfo)
- DEFAULT_VIRTUAL_COLUMN_WIDTH
+ 150
- const emptyRows = EMPTY_VIRTUAL_TABLE_ROWS
+ const emptyRows: readonly never[] = Object.freeze([])
- const emptyColumns = EMPTY_VIRTUAL_TABLE_COLUMNS
+ const emptyColumns: readonly never[] = Object.freeze([])
- virtualTableHeaderClasses
+ [tableHeaderBackgroundClasses, 'sticky top-0 z-20 [&_th]:border-b [&_th]:border-[var(--tiger-border)]/30'].join(' ')
- virtualTableHeaderCellClasses
+ 'px-4 py-3 text-start text-xs font-semibold uppercase tracking-wider text-[var(--tiger-text-secondary)] overflow-hidden'
- virtualTableRowFocusClasses
+ 'outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tiger-focus-ring)]/40'
- virtualTableCellClasses
+ 'px-4 py-0 text-sm text-[var(--tiger-text)] whitespace-nowrap'
- virtualTableEmptyClasses
+ 'absolute inset-0 flex items-center justify-center py-12 text-sm text-[var(--tiger-text-secondary)]'
- virtualTableLoadingClasses
+ 'absolute inset-0 flex items-center justify-center bg-[var(--tiger-table-bg,var(--tiger-surface))]/60 z-20'
```

```ts
function legacyStickyStyle(
  key: string,
  info: VirtualTableFixedInfo,
  kind: 'header' | 'body' = 'body'
) {
  const fixed = key in info.startOffsets ? 'start' : key in info.endOffsets ? 'end' : undefined
  const zIndex = kind === 'header' ? TABLE_FIXED_HEADER_Z_INDEX : TABLE_FIXED_CELL_Z_INDEX
  return fixed ? getFixedColumnStyle({ key, fixed }, info, zIndex) : undefined
}
```

同名列同时出现在两侧时仍优先用 `start`，未固定的列返回 `undefined`。空行和空列数组在模块级分别冻结并复用，二者保持不同引用。依赖 Tailwind 扫描的应用请把完整的类名字面量写在扫描范围内。

### D001 C26-F11 Core 两个图表 helper 与 Vue Waterfall 类型别名可回收

Core 根入口移除了 `chartSeriesForHitTest` 和 `domainExtentIncludingHidden`。Vue 根入口和 `@expcat/tigercat-vue/WaterfallChart` 子路径都移除了 `VueWaterfallChartProps`。两处仍导出 `WaterfallChart` 和 `WaterfallChartProps`。

```diff
- import { chartSeriesForHitTest, domainExtentIncludingHidden } from '@expcat/tigercat-core'
+ import { downsampleSeriesData } from '@expcat/tigercat-core'

- const points = chartSeriesForHitTest(data, threshold, getValue)
+ const points = downsampleSeriesData(data, threshold, getValue).map(({ item }) => item)

- const domain = domainExtentIncludingHidden(values)
+ const domain = values.reduce<{ min: number; max: number } | null>(
+   (acc, x) => !Number.isFinite(x) ? acc
+     : acc ? { min: Math.min(acc.min, x), max: Math.max(acc.max, x) }
+       : { min: x, max: x },
+   null
+ ) ?? { min: 0, max: 0 }

- import type { VueWaterfallChartProps as WaterfallInstanceProps } from '@expcat/tigercat-vue'
+ type WaterfallInstanceProps =
+   InstanceType<typeof import('@expcat/tigercat-vue/WaterfallChart').WaterfallChart>['$props']
```

采样时沿用原来的 `getValue(item, index)`，取出的 `item` 保留原对象引用。计算范围时传入包含隐藏系列的完整数列，跳过非有限值，保留正负零，不扩展相等的上下界。旧函数把有限值展开为参数，超大数组可能触发 `RangeError`。上面的归约写法不受调用参数个数限制。

原来从 Vue 子路径导入别名的代码也用上面的实例类型，保留 `class`、`style` 等 Vue 属性。

### D001 C27-F08 Core 根可收敛五个有同等入口的图表别名或薄包装

Core 根入口移除了五个图表函数。Vue 和 React 使用的布局函数、填色函数及相关类型继续公开。

```diff
- import { computeFunnelSegments, computeHeatmapCells, heatmapLabelFill, computeSunburstArcs, computeTreeMapNodes } from '@expcat/tigercat-core'
+ import { layoutFunnel, layoutHeatmap, chartLabelFill, layoutSunburst, layoutTreeMap } from '@expcat/tigercat-core'

- const segments = computeFunnelSegments(data, options)
+ const segments = layoutFunnel(data, options)
- const cells = computeHeatmapCells(data, options)
+ const cells = layoutHeatmap(data, options).cells
- const color = heatmapLabelFill(fill)
+ const color = chartLabelFill(fill)
- const arcs = computeSunburstArcs(data, options)
+ const arcs = layoutSunburst(data, options)
- const nodes = computeTreeMapNodes(data, options)
+ const nodes = layoutTreeMap(data, options)
```

同步替换具名导入、再导出和模块对象上的旧属性。`computeHeatmapCells` 原来直接返回数组，`layoutHeatmap` 要取 `.cells`。数值、几何和标签颜色保持不变。旧漏斗入口与 `layoutFunnel` 原为同一个函数，现在只保留 `layoutFunnel`。其余四个包装与目标函数是不同对象，依赖函数身份、`.name` 或调用栈的缓存、断言和日志需相应调整。

### D001 C28-F09 甘特与组织图

Core 根入口移除了两个布局别名和八个辅助函数。`moveGanttTaskByPx`、`ganttDateValuesEqual` 和原有类型仍可导入。建议在升级前先迁移拖动换算与日期平移，下面的公开替代入口在 3.0.3 已可用。

```diff
- import { layoutGantt, layoutOrgChart, normalizeOrgChartData, getGanttDependencyPath, getOrgChartLinkPath, createGanttTimelineTicks, formatGanttDate } from '@expcat/tigercat-core'
+ import { computeGanttLayout, computeOrgChartLayout } from '@expcat/tigercat-core'

- const gantt = layoutGantt(tasks, options)
+ const gantt = computeGanttLayout(tasks, options)
- const org = layoutOrgChart(data, orgOptions)
+ const org = computeOrgChartLayout(data, orgOptions)
- const roots = normalizeOrgChartData(data)
+ const roots = Array.isArray(data) ? data : [data]
- const dependencyPath = getGanttDependencyPath(dependency)
+ const dependencyPath = gantt.dependencies[i].path
- const linkPath = getOrgChartLinkPath(link, orientation)
+ const linkPath = org.links[j].path
- const ticks = createGanttTimelineTicks(minMs, maxMs, timelineWidth, timelineX, scale, formatter, weekStartsOn)
+ const ticks = gantt.ticks
- const label = formatGanttDate(date, scale)
+ const label = gantt.ticks[k].label
```

`i`、`j` 和 `k` 分别指布局中对应的依赖、连线和刻度。按起止节点或日期选取实际存在的条目。`orgOptions.orientation` 决定连线方向。甘特图按任务和布局选项计算时间范围、宽度和刻度，使用 `scale`、`weekStartsOn`，自定义格式传 `dateFormatter`。要取旧默认格式时请省略自定义格式。空任务没有刻度。对任意孤立坐标或日期直接求路径、生成刻度或格式化，布局无法覆盖全部调用，请保留旧版本或在应用中维护原规则。

```diff
- import { ganttPxToMs, shiftGanttTaskDates, applyGanttTaskDateOverlay } from '@expcat/tigercat-core'
+ import { moveGanttTaskByPx } from '@expcat/tigercat-core'

- const deltaMs = ganttPxToMs(deltaX, minMs, maxMs, timelineWidth)
- const moved = shiftGanttTaskDates(task, deltaMs, { minMs, maxMs })
+ const moved = moveGanttTaskByPx(task, deltaX, { minMs, maxMs, timelineWidth })

- const displayed = applyGanttTaskDateOverlay(tasks, overlay)
+ // React
+ <Gantt draggable data={tasks} onDataChange={setTasks} />
+ // Vue
+ <Gantt draggable :data="tasks" @update:data="tasks = $event" />
```

拖动可把 `computeGanttLayout` 的结果直接作为第三个参数。React 和 Vue 都应把组件给出的下一份任务数组写回。只有像素换算需求时，在应用中保留原公式。

```ts
const span = maxMs - minMs
const deltaMs =
  timelineWidth > 0 &&
  Number.isFinite(timelineWidth) &&
  Number.isFinite(deltaX) &&
  Number.isFinite(span) &&
  span > 0
    ? deltaX * (span / timelineWidth)
    : 0
```

已有毫秒位移的调用方可在应用中保留原平移逻辑。非有限位移按零处理，用 `Math.round(deltaMs / 86400000)` 取整，按当地日历日通过 `Date.setDate` 平移。夹到上下界时保留平移后的时长，超长任务从下界开始。保留 `YYYY-MM-DD`、时间戳和 `Date` 的值类型，其他可解析字符串在实际平移后返回 `Date`。无效日期只浅拷贝任务，零日位移时复制有效的 `Date` 对象。

独立维护日期覆盖表的调用方可把下面的函数放到应用中，用 `applyDates(tasks, overlay)` 替代 `applyGanttTaskDateOverlay(tasks, overlay)`。空表返回原数组，非空表按原始 id 匹配。仅在两个基准日期都存在时检查过期，任一变化就跳过该条。

```ts
import {
  ganttDateValuesEqual,
  type GanttTask,
  type GanttTaskDateOverlayEntry
} from '@expcat/tigercat-core'

function applyDates(
  tasks: GanttTask[],
  overlay?: ReadonlyMap<string | number, GanttTaskDateOverlayEntry> | null
): GanttTask[] {
  if (!overlay?.size) return tasks
  return tasks.map((task) => {
    const entry = overlay.get(task.id)
    if (!entry) return task
    const stale =
      entry.baseStart !== undefined &&
      entry.baseEnd !== undefined &&
      (!ganttDateValuesEqual(task.start, entry.baseStart) ||
        !ganttDateValuesEqual(task.end, entry.baseEnd))
    return stale ? task : { ...task, start: entry.start, end: entry.end }
  })
}
```

### D001 C29-F07 两个无仓内生产调用的公开编辑器导出可迁移后删除

Core 根入口移除了 `defaultToolbar` 和 `codeEditorHighlightClasses`。直接使用 Vue 或 React 编辑器默认配置时，省略 `toolbar` 即可使用默认工具栏，代码高亮沿用组件样式。

```diff
- import { defaultToolbar, codeEditorHighlightClasses } from '@expcat/tigercat-core'
+ import { createDefaultRichTextToolbar, getRichTextEditorLabels } from '@expcat/tigercat-core'

- const toolbar = defaultToolbar
+ const toolbar = createDefaultRichTextToolbar(getRichTextEditorLabels(locale))
- const highlightClasses = codeEditorHighlightClasses
+ const highlightClasses = 'p-3 font-mono text-sm leading-[1.625rem] pointer-events-none'
```

`locale` 传应用现有的语言对象。工厂按语言生成实际标签和提示，每次新建数组，不会自动保留旧的空标签和共享可变数组。需要稳定引用时在应用中保存一次结果，依赖空标签或自定义标签时自行配置对应条目。自制高亮 DOM 的应用请将完整类名常量放在 Tailwind 扫描范围内。

### D064 MCP 随包快照和 Pages 镜像统一从 manifest.json 读取摘要

下一破坏性版本移除随包 `snapshot/version.json` 和 Pages `/mcp/version.json` 的 `files` 字段。两处的 SHA-256 清单都在相邻的 `manifest.json` 中。`version.json` 保留 `version`、`commit`、`algorithm`，所有文件地址不变。

```diff
- const digest = JSON.parse(readFileSync(join(packagedSkillRoot(), 'version.json'), 'utf8')).files[path]
+ const digest = JSON.parse(readFileSync(join(packagedSkillRoot(), 'manifest.json'), 'utf8')).files[path]

- const { files } = await fetch('./version.json').then(response => response.json())
+ const { files } = await fetch('./manifest.json').then(response => response.json())
```

直接读取摘要的脚本可先切换到 `manifest.json.files`，旧快照和旧镜像也提供这份清单。只读版本的徽章无需修改。自建镜像请将两份元数据与同版正文一起部署。新版 CLI 和 MCP doctor 发现版本元数据后会检查清单可读、结构有效且版本一致。旧版 `version.files` 若存在，仍须与清单完全匹配。旧 CLI 读取新版快照时仍只比对版本。对纯仓库运行 `tigercat-mcp --root . --doctor` 无需生成这两份文件。

### 点外关闭同时监听页面里的同源 iframe

- **变化**　Core `createDismissLayer` 与两端所有点外关闭的浮层，`pointerdown` / `click` 的监听文档在模块 `document`、层所在文档与各自顶层文档之外，再加入顶层文档内各同源 iframe 的文档，嵌套递归。Core 公开的 `collectOverlayListenerDocuments(nodes, options)` 新增可选的 `options.includeFrames`，默认关闭，不传时结果与此前相同。只有点外关闭的调用方传入。Escape 的登记文档不变。
- **影响**　层挂在同源 iframe 文档 B、指针在兄弟 iframe 文档 C 按下时会发出一次关闭，此前不发出。同文档的层在页面里任一同源 iframe 上按下也会关闭，此前不关闭。层自己嵌的 iframe 里的按下仍不关闭。跨源 iframe 上的按下仍收不到。iframe 增删后的下一次打开生效，React 在每次提交时重算，Vue 与 Core 在打开时计算。
- **迁移**　依赖「点击页面里的 iframe 不关闭浮层」的页面，把 iframe 放进浮层自己的内容里，或在 iframe 外覆盖同文档元素并承接 `pointerdown` 与 `click`，在事件到达 document 前停止传播。公开调用 `collectOverlayListenerDocuments` 的代码不传 `includeFrames` 时结果不变。

### `createDismissLayer` 的点外关闭同时监听应用文档与顶层文档

- **变化**　Core 公开的 `createDismissLayer(element, options)` 在默认 `outsidePointer` 下，`pointerdown` 监听从层所在文档（`element.ownerDocument`）改为 `collectOverlayListenerDocuments([element])` 的结果，即模块 `document`、层所在文档与它们各自的顶层文档。`keydown`（Escape）与层栈仍只在层所在文档。
- **影响**　层经 Portal / Teleport 挂在同源 iframe 文档时，在应用文档或顶层文档按下指针现在会发出一次 `onDismiss`，此前不发出。层在模块文档里的用法只得到同一份文档，监听数不变。同源 iframe（兄弟 frame）上的按下自 O292 起也会送达。传 `outsidePointer: false` 时行为不变。
- **迁移**　依赖「只有层所在文档的指针才关闭」的调用方，改用自己的 `pointerdown` 生命周期，或传 `outsidePointer: false` 后自行监听。

### ConfigProvider 的 document owner 登记在宿主所在文档

- **变化**　两端根 `ConfigProvider`（`document` 不为 `false` 且父级不是 owner）创建 document owner handle 时，root 从运行代码的全局 `document.documentElement` 改为宿主元素所在文档的 `documentElement`（`host.ownerDocument.documentElement`）。`lang`、`dir`、`data-tiger-dir`、`data-tiger-theme`、`data-tiger-color-scheme`、`dark` 类、`data-tiger-theme-scope`、主题变量 `<style>`（插入该文档的 `head`）以及 `readDocumentOwnerLocale` 登记的 owner locale 都落在宿主文档的 `<html>` 上。React 在创建 handle 的 layout effect 里直接读宿主 ref 的 `ownerDocument`；Vue 在 setup 先按原样在全局 `document` 建 handle，挂载后在父 `ConfigProvider` 的 `onMounted` 里发现宿主属于另一份文档时 dispose 旧 handle、清掉主文档临时留下的空 `class=""`/`style=""` 并在宿主文档重建。owner 判定规则、嵌套 Provider 不写 `<html>`（只在自身宿主 div 建嵌套主题 scope）、`document={false}` 不登记 owner、同文档挂载写入次数与 SSR 输出均不变。
- **影响**　主文档代码经 React Portal 或 Vue `app.mount(iframe.contentDocument 内的元素)` / `<Teleport :to>` 把根 Provider 挂进同源 iframe 时，iframe 的 `<html>` 现在会得到 `lang`、`dir`、主题与 dark 类、主题变量 `<style>` 与 owner locale，主文档 `<html>` 在 `app.mount()` / `flushSync` 同步返回时已还原为挂载前的内容（此前主文档 `<html>` 会被持续改写为 Provider 的值直到卸载，而 iframe `<html>` 没有这些属性）。当主文档本身没有 owner 时，跨文档 Provider 挂载后无参 `readDocumentOwnerLocale()` 由基点的 Provider locale 变为 `undefined`；传给跨文档 LoadingBar 的宿主 locale 改为从宿主所在文档读取（配合 O309 读到 iframe 的 Provider locale，主文档无 owner 时 LoadingBar 回退主文档 locale）。Message 与 notification 的容器和命令式调用仍读全局 `document` 的 owner/反馈作用域：无 Provider 时仍读主文档 owner，有 Provider（经 context 注入）时仍用该 Provider 的 locale，跨文档挂载后子组件 `onMounted` 里调 `Message.info` 的 toast 落在 Provider 的反馈宿主所在文档并使用 Provider locale。同文档挂载（含 Provider 宿主留在主文档、仅子组件 Teleport/Portal 到 iframe）行为与此前完全一致。
- **时序差异**　跨文档首次挂载时，owner 在 iframe `<html>` 上可读的时间点比子组件挂载钩子晚一步。Vue 的跨文档迁移在子组件 `onMounted` 之后、父 `ConfigProvider` 的 `onMounted` 内执行，早于 `app.mount()` 同步返回：子组件 `onMounted` 里无参 `readDocumentOwnerLocale()` 读到主文档上临时的 Provider locale（如 `'zh-CN'`），`readDocumentOwnerLocale(iframeHtml)` 为 `undefined`；`app.mount()` 返回后无参读到的是主文档原有 owner 的 locale（主文档无 owner 时为 `undefined`），`readDocumentOwnerLocale(iframeHtml)` 为 Provider locale。React 在子组件 `useLayoutEffect` 里两者都还是 `undefined`（两份 `<html>` 属性尚未写入），到子组件 `useEffect` 与 `flushSync` 返回时 iframe `<html>` 已写入完成。
- **迁移**　读取跨文档 iframe 的 owner locale 时显式传入该文档的根元素：`readDocumentOwnerLocale(iframe.contentDocument?.documentElement)`，并放在 Vue `app.mount()` 返回后（或 `onMounted` 的 `nextTick`/后续时机）、React `useEffect` 或事件回调里读，不要在子组件 `onMounted` / `useLayoutEffect` 里依赖 iframe `<html>` 已写入。把样式与测试断言中原本期待主文档 `<html>` 出现的 `lang`、`dir`、`.dark`、`data-tiger-theme`、`data-tiger-color-scheme` 与 `[data-tiger-theme-style]` 选择器改到 iframe 的 `contentDocument.documentElement` 与 `contentDocument.head` 上查询（若希望主文档 `<html>` 跟随主题，需在主文档另挂一个根 Provider）。若代码在只有跨文档 Provider 时依赖无参 `readDocumentOwnerLocale()` 返回它的 locale，改为传入目标文档 `<html>` 或直接消费 ConfigProvider 注入的 locale。Vue 挂载后修改 `Teleport` 的 `to` 跨文档、或外部代码手动把宿主 DOM 节点搬到另一份文档不会迁移 owner，需要迁移时用新的 `key` 重新挂载 Provider、直接在目标文档内挂载，或改用 React Portal（Portal 容器变化会重挂并迁移）；传给 Vue `app.mount` 的目标应是 `iframe.contentDocument` 里的元素，而不是主文档里的 `<iframe>` 元素本身。

### 宿主卸载时立即结算未关闭的 Message 与 notification（O307）

- **变化**　两端 `ConfigProvider` 内部的反馈宿主卸载时，会把该宿主队列里所有尚未关闭的 Message 与 `notification` 立即结算一次并清空队列：每个未关闭条目触发一次 `onClose`（含 `duration: 0` / `loading` / 负时长等不自动关闭的条目，以及悬停或焦点暂停计时中的条目），已手动关闭或已到期关闭的条目不重复触发。此前基点是保留闭包里的定时器继续走：普通条目等原定时到期才触发 `onClose`，`duration: 0` 或一直暂停的条目在宿主卸载后永远不触发。触发时机按端区分：Vue 在 `onBeforeUnmount` 中、停用队列订阅与销毁确认框并 `deactivate` 之后**同步**结算；React 在 layout cleanup 排入的微任务里、确认组件没有重新 setup（不是 Strict Mode 重放、`depth` 变化或同 tick 恢复显示）后结算，因此 React 是卸载后的**第一个微任务**（在 `root.unmount()` / `flushSync` 同步返回时还没执行，进入微任务后才执行）。宿主停止服务还包括两种隐藏路径：React `<Activity mode="hidden">` 与 Suspense 隐藏内层时在微任务中按卸载同口径结算；Vue `v-if` 把内层 Provider 移除时同步卸载结算。
- **影响**　① 卸载后不再有任何未关闭 toast 在原到期时间触发 `onClose`（原 330 ms toast 在卸载后约 310 ms 的那次 `onClose` 改为卸载当下或首个微任务触发）。② `duration: 0`（含 `loading`）和暂停中的条目从「宿主卸载后永不触发 `onClose`」变为「卸载时各触发 1 次 `onClose`」；依赖这类 `onClose` 永不触发的代码会收到这次回调。③ 隐藏行为变化：React `<Activity mode="hidden">` / Suspense 隐藏以及隐藏后同一同步 tick 内入队的 toast，现在都会随该作用域清理各触发一次 `onClose` 并被移除，重新显示后队列是空的（此前自 O306 起 React 隐藏时同一 tick 入队的 toast 保留在隐藏队列中，重新显示会再次出现；该 O306 措辞自 O307 起作废）。Vue `v-if` 重显本来就会挂载新 scope，但旧 scope 里未关闭 toast 的 `onClose` 现在会在移除时触发而不是继续按原定时器走。④ 嵌套时只卸载内层 `ConfigProvider` 只结算内层的 toast，外层 Provider 的 toast 不受影响；Strict Mode 重放、React `depth` 变化不会清队列。⑤ `onClose` 里抛错不会中断卸载或其他 toast 的结算；`onClose` 内重入调用 `Message.info` / `Message.open` / `notification` 时，因为清队列发生在 `deactivate` 之后且 Core `clear()` 先把当前列表置空，嵌套卸载时新 toast 落入仍挂载的外层 Provider 并正常显示与到期，单层卸载时落入 Core 的 `missingHost` 分支（无宿主可渲染，不进入已卸载队列），也不会被同一次 `clear()` 递归结算。⑥ 卸载后才完成的 `settleMessage` 仍按闭包捕获的旧 `scope` 把成功/失败消息放进内存队列，不会渲染到页面（DOM toast 始终为 0），也不会触发旧条目的用户 `onClose`，默认时长的条目到期后自动移出该内存队列。SSR 输出不变。
- **迁移**　把 `onClose` 写成幂等的资源清理或状态收尾（可按 toast `key`/业务 id 去重），让它既能响应手动关闭与自然到期，也能响应宿主卸载；不要再把「必须等 toast 在原 `duration` 播完后才执行」的副作用只挂在 `onClose` 里，这类逻辑请移到业务自身的 Promise、定时器或组件卸载钩子里。尤其原先给 `duration: 0`、`loading` 或长期悬停暂停的 toast 传了 `onClose` 且假定卸载后不触发的场景，要确认这次卸载回调是安全的。若希望 toast 在内层视图收起或卸载后继续展示并自然结束，把命令式调用发在外层仍然挂载的 `ConfigProvider` 作用域（在外层上下文调用，或把渲染 Message / notification 的 Provider 放到不会被隐藏/卸载的外层）。若 `onClose` 里会重入打开新 toast 且希望它有地方渲染，确认外层 Provider 仍在；单层卸载场景下不要在原 `onClose` 里立即重开并期望它显示。不要在 `onClose` 里假定原卸载宿主仍是活动 scope；需要按当前作用域判断时重新读取 `getActiveFeedbackScope()`。

### React 命令式确认在同步接受 OK 后同 tick 卸载内层宿主时按返回值 resolve（O308）

- **变化**　React 命令式 `confirmModal` 及 `info`/`success`/`warning`/`error` 变体，在点击 OK 后 `onOk` 被同步接受（未调用 `event.preventDefault()`、未返回 `false`、未返回 Promise/thenable）的前提下，于同一同步 tick 内（`onOk` 返回之后、点击收尾阶段，例如点击后紧接 `flushSync`）卸载内层 `ConfigProvider`，且最近的外层 `ConfigProvider` 根仍连接在文档中时，返回的 Promise 由 O176 以来的 `reject(new Error('cancel'))` 改为 `resolve(onOk 返回值)` 一次并从作用域队列移除（首个微任务即可观测到结算，与 Vue 经 `onClose` 以返回值 resolve 的外部结果一致）。点击 OK 后同一同步 tick 以 `<Activity mode="hidden">` 或 Suspense 挂起隐藏内层宿主时同样按返回值 `resolve` 一次。Vue 行为未变。以下情形 React 仍以 `Error: cancel` 拒绝 1 次：在 `onOk` 回调内部改状态卸载内层；`onOk` 调用 `preventDefault()` 或返回 `false`；`onOk` 返回 Promise/thenable（含立即 `Promise.resolve()`）时点击后同 tick `flushSync` 卸载内层，或异步 `onOk` 未完成时卸载内层；点击后 `flushSync(root.unmount)` 或直接 `root.unmount()` 卸载整个根；卸载非 DOM 父子关系的平级 Provider 之一；点 OK 后同 tick 或异步 `onOk` 进行中显式调用 `destroyAllModals()`；未点 OK 的 pending 确认在宿主隐藏时。声明式 `Modal` 的 `onOk`/`onClose`（D041）与 `useConfirmAction` 行为不变；SSR 无 DOM 下 `confirmModal` 仍返回以 `Error: host` 拒绝的 Promise。
- **影响**　原先在「点 OK 同步返回后同 tick `flushSync` 卸载内层 Provider」或「点 OK 后同 tick 隐藏 `<Activity>`/Suspense」路径下于 `.catch`（或 `try/catch` 的 `catch` 分支）收到 `Error: cancel` 并做取消回滚、错误提示或分支处理的 React 调用方，现在会改走 `.then` 成功分支并收到 `onOk` 的返回值；该路径未挂 `.catch` 时的 `unhandledrejection` 也随之由 1 次降为 0 次（其余 cancel 路径仍为 1 次）。已知限制（与 Vue 仍存在的差别）：在**同一个同步调用（同一个 `flushSync`）里同时卸载两层及以上嵌套 `ConfigProvider`**（例如三层 Provider 中一次把内层与中间层同时卸载、只保留最外层）时，React 因最近外层 Provider 根也已脱离文档而以 `Error: cancel` 拒绝 1 次，Vue 因渲染 flush 排在确认续体微任务之后而以 `onOk` 返回值 resolve 1 次。普通赋值一次卸载两层时两端均 resolve 1 次；只卸载内层一层时两端均 resolve 1 次。
- **迁移**　把确认成功后的业务副作用放在 `onOk` 内或 Promise 的 `.then` 中按返回值处理，不要再把「点 OK 后立刻收起内层视图」场景下的 `.catch` / `Error: cancel` 当作必然代表用户点击取消的依据。需要阻止本次确认关闭时，在 `onOk` 里调用 `event.preventDefault()` 或返回 `false`（异步确认则返回 Promise 并在完成前保持宿主挂载）；需要主动取消当前全部未决确认时显式调用 `destroyAllModals()`。若要求 React 与 Vue 在多层嵌套卸载下也完全一致，避免在同一个 `flushSync` 或同一个同步回调里同时卸载两层及以上嵌套 Provider，改为只卸载发起确认的内层 Provider（保留外层），或分两次提交卸载更新。

### 主题作用域卸载后不再在 html 保留空 class/style 与过期 scope 属性（O313）

- **变化**　Core `createTigerThemeScope` 与两端 `ConfigProvider` 的 document owner 在卸载（或释放最后一个 owner）后，若 `<html>` 原本没有 `class`、`style`、`data-tiger-theme-scope`、`data-tiger-theme` 属性，会把它们还原到不存在状态，不再留下空的 `class=""`、`style=""` 或已释放 peer 的 `data-tiger-theme-scope`。多 owner 交替卸载时，存活期间 `data-tiger-theme-scope` 跟随仍存活的主题作用域而不是已卸载的 peer；切到 `auto` 且当前 owner 仍是最近写入者时也会移除还原后产生的空 `class`/`style`。用户或其他库预置在 `<html>` 上的 `class`、`style`、`data-tiger-color-scheme`，以及外部写入后不再匹配当前 scope 标记的外部 `data-tiger-theme-scope` 均原样保留；scheme 三件套只还原该 owner 自己仍持有的字段，外部在写入之后改过的值优先保留。
- **影响**　① 依赖卸载后 `<html>` 仍带 `data-tiger-theme-scope`（尤其是已卸载 owner 的 scopeId）或带空 `class`/`style` 属性的查询、样式选择器与测试断言会失效；卸载完成后根上不再残留这些临时标记。② 外部与库同时改写 scheme 时，非当前 owner 的卸载和切 `auto` 不再用旧快照覆盖外部刚写入的 `color-scheme`/`dark`/`data-tiger-color-scheme`；最近一次非 auto 写入之后的正常还原规则不变。SSR 输出、公开导出与类型不变。
- **迁移**　不要在主题 Provider 或 `createTigerThemeScope` 卸载后通过残留的 `data-tiger-theme-scope` 或空 `class`/`style` 判断或定位根节点，改为在自己的容器元素上维护标记或使用 `:root` / `document.documentElement`。测试里若断言卸载后的 `<html>` 快照，请按挂载前的 `<html>` 断言（没有预置 `class`/`style` 时预期为 `<html>`）。需要长期生效的自定义类、样式或 `data-tiger-color-scheme` 请在挂载 Provider 之前预置到 `<html>` 上，或由外部代码在库写入后显式设置。

### D002 11 个语言子路径只保留具名导出

内置语言子路径 `@expcat/tigercat-core/locales/<id>` 中，原先同时导出 `default` 与具名导出的 11 个模块（`ar-SA`、`de-DE`、`es-ES`、`fr-FR`、`id-ID`、`ja-JP`、`ko-KR`、`pt-BR`、`th-TH`、`vi-VN`、`zh-TW`）现在只导出具名语言对象，不再导出 `default`。原先只有具名导出的 `en-US`（`enUS`）与 `zh-CN`（`zhCN`）保持不变。具名语言对象与之前的 `default` 是同一个对象引用，词典文案、`datePicker` 预设与 `direction`（含 `ar-SA` 的 RTL）均未改变，各语言 ESM namespace 的键集合只剩对应具名键（例如 `['arSA']`）。

因此静态默认导入、`export { default } from ...` 重导出、动态 `import()` 解构 `default` 以及命名空间属性 `mod.default` 在这 11 个子路径上不再可用，TypeScript 也会报「无默认导出 / 无导出的 default 成员」。`ConfigProvider` 的异步 locale（直接传 `() => import(...)` loader 或 `import(...)` Promise）继续通过模块里的具名导出解析，无需修改。应用自定义词典使用 `default` 导出的 loader 兼容逻辑也继续保留（`resolveTigerLocale` 仍优先读取 `module.default`，再扫描模块的具名导出值）。

11 个子路径的具名导出映射：

| 子路径（前缀均为 `@expcat/tigercat-core/locales/`） | 保留的具名导出 |
| --------------------------------------------------- | -------------- |
| `ar-SA`                                             | `arSA`         |
| `de-DE`                                             | `deDE`         |
| `es-ES`                                             | `esES`         |
| `fr-FR`                                             | `frFR`         |
| `id-ID`                                             | `idID`         |
| `ja-JP`                                             | `jaJP`         |
| `ko-KR`                                             | `koKR`         |
| `pt-BR`                                             | `ptBR`         |
| `th-TH`                                             | `thTH`         |
| `vi-VN`                                             | `viVN`         |
| `zh-TW`                                             | `zhTW`         |

静态默认导入改为具名导入：

```diff
-import arSA from '@expcat/tigercat-core/locales/ar-SA'
+import { arSA } from '@expcat/tigercat-core/locales/ar-SA'
```

原本使用自定义变量名的改为具名别名导入：

```diff
-import locale from '@expcat/tigercat-core/locales/ar-SA'
+import { arSA as locale } from '@expcat/tigercat-core/locales/ar-SA'
```

默认重导出改为具名重导出（保留本地别名时一并写出 `as`）：

```diff
-export { default } from '@expcat/tigercat-core/locales/ar-SA'
-export { default as locale } from '@expcat/tigercat-core/locales/ar-SA'
+export { arSA } from '@expcat/tigercat-core/locales/ar-SA'
+export { arSA as locale } from '@expcat/tigercat-core/locales/ar-SA'
```

动态 `import()` 的解构与 `.then()` 改为读取具名键：

```diff
-const { default: arSA } = await import('@expcat/tigercat-core/locales/ar-SA')
-const locale = await import('@expcat/tigercat-core/locales/ar-SA').then((mod) => mod.default)
+const { arSA } = await import('@expcat/tigercat-core/locales/ar-SA')
+const locale = await import('@expcat/tigercat-core/locales/ar-SA').then(({ arSA }) => arSA)
```

直接传给 `ConfigProvider` 的模块 loader 或 Promise 无需改动（Vue 与 React 的 prop 同名 `locale`）：

```tsx
<ConfigProvider locale={() => import('@expcat/tigercat-core/locales/ar-SA')}>
  <App />
</ConfigProvider>
```

应用自己的词典模块若使用 `export default customLocale`，`() => import('./my-locale')` 或 `() => Promise.resolve({ default: customLocale })` 仍受支持，无需迁移。

## v3.0.3

本次修复 Tigercat_Admin 消费 3.0.2 时汇总的上游问题。行为变化涉及工作流归约、Tailwind dark 变体、CronEditor、通知与 NotificationBell，新增的 prop 与导出见下面各段。

工作流归约（`reduceWorkflowAction`）在后加签和退回点上变了三处行为。会签节点的任务被前加签暂停（`blocked`）时，后加签不再提前开启，原节点保持进行中，等暂停的任务解除并走完才插入后加签节点。或签节点被同意时，挂在它上面的多层前加签连同未完成的待办一起置为 `canceled`，节点的人员状态同步为 `canceled`。`direct` 退回的退回点被这次取消连带作废时，`resumeToNodeKey` 清空，游标停在退回目标或它上面的加签等待位置，这次通过的节点之后的节点保持原状；退回目标已走完、被取消或没有等待位置时，按普通同意的顺序推进。调用方为此写的补正逻辑可以删除。

React Drawer 与 Modal 的 props 类型不再接受 `tabIndex`。该属性此前也不会透传，运行时行为没有变化，对话框仍固定为 `tabIndex={-1}`。TypeScript 调用方应删除传入的 `tabIndex`，打开后的焦点位置继续用 `initialFocus` 指定。

加载 Tigercat Tailwind 插件后，`dark:` 工具类默认跟随根节点的 `.dark` 类，与插件写入的 `.dark` token 块同步，不再编译成系统 `prefers-color-scheme` 媒体查询。此前手写了 `@custom-variant dark (&:where(.dark, .dark *));` 的项目可以删除这一行，行为不变。调用方自己声明的同名 `@custom-variant dark` 优先于插件，放在 `@plugin` 前后都一样，重复声明不报错。需要 `dark:` 继续跟随系统的项目，在样式入口写 `@custom-variant dark (@media (prefers-color-scheme: dark));`。应用需要跟随系统时，按 `prefers-color-scheme` 在根节点切换 `.dark`，token 与 `dark:` 工具类会一起切换。

CronEditor 的数值子字段（值、范围起止、步长）草稿现在参与校验。草稿不是整数时立即显示该字段的错误，隐藏表单值变为空串；失焦后 React 的 `onChange` 与 Vue 的 `update:modelValue` 给出 `null`，`onValidate` 与 `validate` 事件发出 `valid: false` 和出错的字段。空草稿同样无效：清空数值框后错误立刻出现，失焦后保持无效。3.0.2 里清空后失焦不发事件，表达式和表单值保持原样。数值输入失焦时总会发一次校验事件，值和草稿都没变时也发，按事件里的校验结果处理。调用方此前在提交前遍历 CronEditor 内 `inputmode="numeric"` 的输入、用 `parseOptionalInt` 检查并手动聚焦的拦截可以删除，改用校验事件和表单错误。

`validateCronExpression('0 0 31 2 *')` 现在返回 `valid: false`，`cronFormValue`、`describeCronExpression`、`nextCronRun` 对它返回 `null`。星期字段不是 `*` 时仍按 cron 的 OR 语义处理，`0 0 31 2 1` 保持有效。保存过这类表达式的调用方需要修正表达式。

直接调用 `seedCronFieldDraft` 或 `seedCronFieldDrafts` 并传入 sticky 模式的调用方注意：数值模式只在该字段 token 的形状与它一致时保留，`custom` 照旧保留任意 token。受控 CronEditor 里用户选过数值模式后，父级把该字段重置为 `*` 或另一种形状时，编辑器按外部表达式显示模式并校验，不再报整数错误。

通知 toast 新增 `onCardClick` 字段，React 与 Vue 的声明式容器和命令式 `notification.*` 都能用。它在点击卡片的非交互区域时收到 `{ id, close }`，与 `actions[].onClick` 的上下文一致。主按钮、`actions` 按钮、`actionNode` 里的按钮和链接、关闭按钮的点击不会触发它。顶层 `onClick` 仍是主按钮，含义不变。

需要「点整条 toast 跳转，另留操作按钮」时，传 `onCardClick` 与 `actions`，不要再给主按钮和 action 配置同一个导航动作。卡片点击不自动关闭，需要时在回调里调用 `close()`。卡片不是焦点目标，同一动作的键盘路径由主按钮或 `actions` 提供。

NotificationBell 新增 `onItemClick`、`onMarkAllRead` / `markAllReadText`、`onViewAll` / `viewAllText`、`open` / `defaultOpen` / `onOpenChange`、`trigger`、`footer`，以及转发给 NotificationCenter 的 `loading`、`loadingText`、`emptyText`。Vue 对应的写法是 `@item-click`、`@mark-all-read`、`@view-all`、`v-model:open` 或 `@open-change`，`trigger` 与 `footer` 是同名作用域插槽，参数分别是 `{ open, unread }` 与 `{ close }`。现有 `items`、`locale`、`onItemReadChange` / `@item-read-change` 不用改。查看全部入口只在提供回调时出现。数据请求、路由与 toast 仍由调用方负责。

这次取代 C177-F04：Vue NotificationBell 现在会发 `update:open` 和 `open-change`，支持 `v-model:open`，根节点仍不透出 `open` 属性。依赖「点开后收不到 `update:open`」的逻辑需要改为按自己维护的打开状态处理。

焦点规则有两处变化。面板关闭后，只有焦点落在 `body` 或没有落点时才回到触发器。3.0.2 里任何关闭都会把焦点移回触发器，包括用户点到外部可聚焦元素，以及 `onItemClick`、`onViewAll` 或 footer 回调里已经移动了焦点的情况；现在这些焦点保留。`defaultOpen` 挂载时不再把焦点移进面板，之后发生的打开与关闭照常管理焦点。

自定义 trigger 的可访问名、布局与 `data-tour` 由调用方在自己的原生按钮或链接上提供。

需要禁止加签时，显式传 `addsignPositions={[]}`，Vue 写 `:addsign-positions="[]"`。此前这种写法仍按策略或默认位置显示加签项，现在动作栏与「更多」菜单里的加签项都不渲染。要保留加签就不要传这个 prop，或传具体的位置数组。`buttonPolicy.addsign.positions` 为空数组仍视为未配置，采用默认的前后两项。

调用方可以从 `@expcat/tigercat-core` 导入 `isWorkflowTaskActionable(node, task, allTasks)`，替换自行复刻的待办准入判定：任务未结束才可能可操作；依次签署的节点上有被前加签暂停的任务时，后面的任务不可操作。

Vue 多格式 DataExport 的 `onClick` 现在只在触发器被点击时触发，收到的是真实的点击事件，可以读取 `target`。3.0.2 里它是在下拉打开时用一个合成的 `MouseEvent` 调用的，事件没有 `target`，用方向键打开下拉也会触发。需要知道用户选了哪种格式时用 `onExport`。Enter 和空格在原生按钮上本来就会产生点击事件，双端的 `onClick` 都会触发。

Vue 调用方可以从 `@expcat/tigercat-vue` 导入 `UploadRef` 标注模板 ref，不再自己声明 `focus`、`submit`、`abort`、`retry`。已有的实例调用方式不用改。

## v3.0.2

本次是 3.0.1 的复查修复，调用方式不用改。

## v3.0.1

键盘抓取 TaskBoard 列时，播报改用 `columnGrabAnnouncementText`，占位符是 `{column}`、`{position}`、`{count}`。en-US 为 `{column}. Position {position} of {count}.`，不再把列名填进卡片模板的 From / to。自定义 `grabAnnouncementText` 仍只用于卡片。

RichTextEditor 在 bind 打开时，插入表格和图片的按钮改用 `insertTableText`、`insertImageText`。zh-CN 为「表格」「图片」。覆盖旧字面量 table、image 的调用方改为设置这两个 locale 键。

React WorkflowDetailShell 的 title 为 0 时显示 0。空标题仍回退默认标题。Vue ImagePreview 在打开后卸载会解除本次 Escape 处理。React TaskBoard 与 Vue TaskBoard 保留调用方 role 和非空 aria-label。React FormItem 遇到未知 schema type 返回的 null 时，不再误报单个控件限制。use-drag/01 两端示例不再给 Tag 传 color。

React SplitButton 首次 ArrowDown / ArrowUp 打开后直接进入首个 / 末个启用项；ConfigProvider 内的菜单 Tab 关闭后按 trigger 的后继顺序移动。Vue TimePicker 桌面选项可用 Enter / Space 写入草稿，再按确定提交；禁用选项仍不可选。调用方式不用改。

双端 Tour 按合并后的 locale 方向定位气泡，组件上的 direction 或语言 id（如 ar-SA）盖过 ConfigProvider。Calendar 周次格为 rowheader。Collapse 内容壳去掉未使用的高度与透明度过渡。Vue Countdown 在挂载时播报一次，已经结束的计时也会播报。单格式 DataExport 保留调用方 aria-label，多种格式仍用触发器文案。Timeline 只在标签是日期或时间时写入 datetime。Table 卡片树忽略 virtual 只补了注释，开窗仍只看正数 cardItemHeight。调用方式不用改。

双端 Alert 的 close 事件现在可通过 preventDefault() 取消关闭，取消时保留打开状态与焦点。双端 Drawer 的 resizable 分隔条进入 Tab 顺序，方向键每次调整 10px，下限仍为 80px；Vue Drawer 优先保留调用方 aria-describedby。React Drawer 与 delay=0 的 Loading 在首次绘制前完成遮罩同步。

Loading 有子节点时，React className 与 Vue className / class 统一只落到区域根，全屏时也如此。原先用这些类修饰区域遮罩或全屏浮层的调用方，应改用 background / style 设置遮罩样式。没有子节点时，类名仍落在指示器上。

React Spotlight 打开态的 SSR 首帧即选中首个启用结果，并输出 aria-activedescendant。双端纵向 Tabs 的面板内若存在纵向滚动容器，其上的滑动不再切换页签；React Tabs 将合并 locale 的方向写入 tablist，仅传组件 rtl locale 也生效。Tree 内置搜索框的 aria-label 采用本地化搜索文案。调用方式不用改。

React Pagination 非受控点击当前页不再触发 onChange；依赖重复回调的逻辑应改为监听实际页码变化。双端 PageHeader 无标题时保留调用方 aria-labelledby；ScrollSpy 的 section active 属性覆盖嵌套项，Vue 同步输出 active 与 behavior 属性。React ContextMenuItem / DropdownItem 的 itemKey 不再透传到原生元素，调用方式不用改。

React ImagePreview（含 Gallery）打开时立即采用受控 currentIndex。Vue ImageCompare 在归一化位置不变时不再发 update:position / change；依赖重复 Home / End 回调的逻辑应改为监听实际位置变化。

双端 Rate 只读时现在也取消 Home、End 与方向键的默认滚动，值和焦点保持。调用方式不用改；依赖这些按键滚动页面的交互应改用页面滚动操作。

NotificationBell 删除 `NotificationBellItem`。`items` 改为 `NotificationItem[]`；已读变化增加 `onItemReadChange(item, read)`，Vue 事件名仍是 `item-read-change`。引用旧条目类型的调用方改为 `NotificationItem`。

NotificationCenter 在传入 `groups` 或 `groupBy` 后，角标、全部已读和列表只统计分组内条目。`groups={[]}` 现在是空列表，不再回落 `items`。

WorkflowTimeline 的停放后加签会显示加签人与意见，不再只显示位置词。加签确认的 `assignees` 保留本次点选的全部人员；转交仍只提交一人。

CodeEditor 替换同名 highlighter 后立即使用新函数生成 token。Drag 未禁用项现在进入 Tab 顺序，Space / Enter 拿起和放下、方向键移动目标、Escape 取消；悬停播报使用目标列表的位置。React Drag 的原生属性、样式和点击现在落到列表根。调用方式不用改。

双端 SankeyChart 节点与 WaterfallChart 柱现在使用布局 label 作为可访问名称，矩形带 role=img；padding 和 desc 传入画布，默认 padding 仍分别为 16 和 24。OrgChart 02 示例改用 HTTPS 头像，data: 地址仍不渲染。

Gantt 的 `YYYY-MM-DD` 式 maxDate 现在包含当天，与任务 end 一致；需要精确截止时刻时传 Date、时间戳或带时间的字符串。responsive 同时作用于外壳与画布，省略时按类型约定默认 false；需要随容器缩放时显式传 true。两端 gantt/02 示例均支持拖拽后回写任务日期。

GaugeChart 的中心文字、valueFormatter 与 meter 现在使用夹取到 min/max 的值。角度递减时弧沿反向绘制；整圈拆段，绝对跨度超过 360° 的弧不绘制，请将角度保持在一圈以内。

双端 ChartCanvas 在没有 title/desc 时保留调用方 ARIA 引用，显式 aria-label 优先于 title；Vue 字符串 style 正常传入 SVG。ChartSeries 的 custom 或省略 type 时保留调用方 fill/stroke。Vue ChartTooltip 没有 dismiss 监听时不再拦截 Escape；双端 SSR 首次使用传入的 x/y，挂载后再解析偏移。调用方式不用改，依赖旧名称、属性或 SSR 坐标的断言需调整。

双端 Descriptions 的 children/default slot 现在保留根属性与样式，空 items 仍显示 title；Vue title slot 关联 table/dl 的可访问名称。DescriptionsItem 的容器由 div 改为 dl，dt/dd 保留；调用方式不用改，依赖旧容器标签的选择器或断言需调整。

Vue Carousel 首挂 `currentIndex=1` 后撤掉该 prop 现在仍停在第二页，窗口顺序与位移保持一致。父 render 函数替换 default slot 内容时，页数和圆点同步更新。调用方式不用改，依赖旧回跳或缓存内容的断言需调整；圆点仍是以 `aria-current` 标记当前页的导航按钮。

双端 Card 的独立标题链接现在保留 `titleLevel`，Vue 的 header slot 链接使用标题文本命名，无文本时回退到链接地址。含库内 Input 时根节点保持静态，Input 的 Enter / Space / click 不再触发 Card；Card 的键盘激活只响应根节点事件，Enter / Space 通过原生 click 触发 onClick，回调事件类型统一为 click。空 actions / cover 不再生成区域外壳，数字 0 仍保留；Vue 横向封面加内部控件时保留内容列和 padding。调用方式不用改，依赖旧 DOM 或事件冒泡的断言需调整。

双端 Statistic 的动画 SSR 现在直接显示目标值，挂载后开始动画；省略 precision 时，1e-7 / 1.23e-7 分别显示为 0.0000001 / 0.000000123。React 的 title / prefix / suffix 传入数字 0 时现在保留。调用方式不用改，依赖旧零值或空节点输出的断言需相应调整。

React SplitButton 现在识别 Fragment 内的 DropdownMenu / DropdownItem，保留独立菜单 trigger，主按钮内不再包含菜单项。双端 Dropdown（含 SplitButton）从键盘进入首项或末项时立即显示焦点环。调用方式不用改，依赖旧 DOM 或焦点样式的断言需相应调整。

双端 Segmented 未指定 Provider 方向时，现在按最近 DOM `dir` 决定左右键顺序；例如祖先 `dir="rtl"` 下 ArrowRight 移到前一个可用选项。调用方式不用改，依赖旧 LTR 顺序的键盘断言需调整。暗色选中底板与轨道分开，lg 在窄屏缩小水平内边距。

Vue Result 的空 title slot 现在回退到 title prop；未提供 title 时不生成空 heading，HTTP 数字不再带 `aria-hidden`。调用方式不用改，依赖旧空标题输出的断言需调整。

双端 CropUpload 的文件输入现在通过 `aria-labelledby` 引用触发按钮，两端按钮保留显式 `aria-label`。Vue 的显式 `id="avatar-picker"` 现在保留在按钮上，文件输入为 `avatar-picker-input`，与 React 一致。调用方式不用改，依赖旧自动 id 或默认名称覆盖行为的断言需调整。

Vue CopyButton 的 `aria-*`、`id`、`tabindex` 等原生属性现在落在真实 button，`class` / `style` 仍用于外层布局。双端复制完成后不再强制回焦，等待期间移到其他控件的焦点会保留。调用方式不用改，依赖旧属性落点或回焦行为的选择器与断言需调整。

双端 Badge 现在保留字符串 `aria-hidden="false"`，overlay 计数的数字与复数格式使用组件 locale 覆盖；例如 en-US Provider 下组件使用 ar-SA 时，计数中的 `1234` 格式化为 `١٬٢٣٤`。React 的 dot 不再因 `locale.status.badgeLabel=''` 隐藏，仍可用显式 `aria-label` 命名。调用方式不用改，依赖旧输出的断言需按修正后的语义调整。

双端 Avatar 现在将 `aria-labelledby` 传给实际图片；图片与回退统一按 `aria-label`、`alt`、`text`、`aria-labelledby` 的顺序命名。依赖回退分支中外部标签覆盖显式名称的用法应只保留预期的命名来源。AvatarGroup 的溢出按钮重叠缩至 4px，普通头像间保持 8px；调用方式不用改。

ConfigProvider 的嵌套 `localeLoading` 现在在本层或任一父层仍加载时为 true，与 i18n 文档一致；依赖旧内层 ready 状态的断言需调整。撤销根 `theme` 后恢复文档基线主题，无基线时使用 default。React StrictMode 重放后自建图标表保持同一引用，最终卸载时清空。调用方式不用改。

React Progress 的默认百分比文字现在遵循 ConfigProvider 的 locale，与 Vue 一致。fr-FR 下的 50% 现在输出 `50\u00A0%`；依赖旧百分比文字的断言需按 locale 调整，调用方式不用改。

双端 Popconfirm 打开并完成定位后，现在聚焦确定按钮，Enter 可直接确认；Shift+Tab 到取消，Tab 回确定时弹层保持打开。调用方式不用改，依赖旧焦点停留行为的键盘脚本需相应调整。

React `confirmModal` 现在等待 `onOk` 返回的 Promise 兑现后才关闭，外层 Promise 继续采纳该返回值；返回 false 或拒绝时，对话框保持打开，外层 Promise 继续待决，仍可重试或取消。Vue Modal 的自定义 `zIndex` 现在随打开期间的 prop 更新，并在离场过渡中保留。调用方式不用改。

React Tabs 省略 `lazy` 时现在挂载未访问面板，与 Core 和 Vue 的默认 `false` 一致。需要继续推迟挂载时请显式传入 `lazy`。Vue 标签 id 与关闭后的焦点选择器按 key 类型区分数字 `1` 和字符串 `"1"`，生成 id 形如 `n:1` / `s:1`。调用方式不用改。

Vue inline Menu 的嵌套 MenuItemGroup 现在继续继承父分组层级，标题和叶项保留已有缩进，与 React 一致。调用方式不用改。

双端 MenuItem 的原生 click / keydown 现在先调用调用方 handler，再执行内部选择与导航；需要取消本次内部动作时调用 `event.preventDefault()`。Vue SubMenu 同样适用。React inline 子项的自定义 style 现在与层级缩进合并，冲突时内部 `paddingInlineStart` 优先，其他样式保留。双端字符定位只匹配当前层可用项，并让命中项成为唯一 tab stop；关闭子菜单内的隐藏项不会获得焦点。

Vue Menu 现在与 React 一致：`items` 非 `null` / `undefined` 时只渲染数据项，包括 `items=[]`；默认 slot / children 不再追加。需要渲染默认内容时，移除 `items` 或传 `undefined`；需要追加菜单项时，将它们放入同一个 `items` 数组。

双端 FullscreenButton 与 `useFullscreen` 的 target 变化现在会重新同步全屏状态：A 全屏期间改为 B 后，按钮显示进入全屏，下一次点击对 B 发出进入请求，`onChange` / `change` 同步为 false。调用方式不用改。SSR 首屏仍不禁用，挂载后检查浏览器支持，Demo 说明已对齐。

双端 FloatButtonGroup 在焦点位于动作面板内时，按 Escape 或默认动作关闭后会把焦点移回触发器；`closeOnAction=false` 时焦点继续留在动作按钮。Vue 根节点的调用方 `mouseenter` / `mouseleave` 现在在 click 和 hover 模式下都会执行，hover 模式同时保留内部开合。调用方式不用改。

React FloatButton 传 `href` 时现在会调用公开 `onClick`，事件目标与 ref 类型为 `HTMLButtonElement | HTMLAnchorElement`；访问 `disabled` 等 button 专属字段前先判断元素类型。链接禁用时仍渲染 disabled button。FloatButton 与 FloatButtonGroup 的默认 offset 文档改为实际的 `{ x: 24, y: 76 }`，用于避让 BackTop，运行偏移不变。

Vue 声明式 DropdownItem 的已选 radio 现在点击后发出 `check(true)`，与 Space 一致；把事件值写回 `checked` 后仍保持选中。checkbox 的点击和 Space 继续取反。调用方式不用改。

双端 ContextMenu 从外部把 `open` 由 false 改为 true 时，现在与 Shift+F10 打开一样聚焦首个可用菜单项。React ContextMenu 与 Dropdown 的 `items` 配 `closeOnClick=false` 时，普通项点击后保留菜单且不请求关闭，`aria-controls` 指向实际菜单。共享菜单方向键现在依次经过 checkbox / radio 项，ContextMenu 与 Dropdown 均适用。调用方式不用改，依赖旧焦点顺序的键盘脚本需相应调整。

双端 Breadcrumb 的折叠菜单打开后现在聚焦首项，上下键及 Home / End 在菜单项间移动，Escape 关闭并回焦省略号，Tab 离开时关闭菜单。Enter / Space 激活原项并关闭菜单；在省略号上按上下键分别打开并聚焦首项或末项。调用方式不用改，依赖旧焦点停留行为的键盘脚本需相应调整。

双端 AnchorLink 与 Breadcrumb 的可见及折叠链接现在保留调用方 `rel`：`target="_blank" rel="nofollow"` 输出 `nofollow noopener noreferrer`，`_self` 保留 `nofollow`。Vue AnchorLink 的注册、动态更新和注销与 DOM 共用规范化 href，`href=" #section1 "` 现在能观察到 `section1`。调用方式不用改。

双端水平 Anchor 的墨水现在按 nav 的实际文本方向定位，RTL 链接贴右缘时逻辑起点为 0px。React 在 `showInkInFixed` 从 true→false→true 后恢复活动链接的墨水位置与宽度。调用方式不用改。

双端 Affix 固定后现在跟随父级布局和内容尺寸更新固定宽度与占位。修改 `offsetTop` / `offsetBottom` 导致解除固定时，`onChange` / `change` 会通知一次 `false`，后续同状态观察不再重复通知。调用方式不用改。

双端 Upload 在 `multiple=false` 时先保留首个文件，再应用 `limit`，已因单选被拒的文件不再进入接受集合。原生 `name` 隐藏域只提交 `status='success'` 且带合法 HTTP(S) URL 的文件；无可提交结果时仍输出一个空值隐藏域。分片上传保留最后一份含可用 URL 的响应，写入文件的 `url` 并传给 `onSuccess`；没有可用 URL 时仍返回 `chunks` / `resumeKey` 汇总。依赖分片成功回调旧汇总结构的调用点，应改为读取实际响应。

React Upload 的本地图片首次加入后即显示缩略图与内置预览按钮，无需调用方额外重渲染。双端共享控制器在卸载后忽略待决 `beforeUpload` 的结果，不再写回列表或触发 change。调用方式不用改。

双端 TreeSelect、Tree 与 Cascader 的懒加载节点在请求未结束时，重复激活同一节点不再重复调用 `loadData`，也不提前提交该节点。请求完成后正常显示子节点；失败后仍可重试。调用方式不用改。

双端 Textarea 现在始终返回包住原生 textarea 的稳定 host，切换错误文案或计数时保留节点与焦点。`className` 和 Vue `class` 统一作用于 host；依赖组件根元素就是 textarea 的 CSS 或测试应改为查询内部原生 textarea。

React Slider 的可见气泡现在与 `aria-valuetext` 一样使用 `formatTooltip`。Vue Slider 未传 id 时生成稳定的实例 ID，范围 thumb 的后缀标签引用对应实际节点。双端自定义 mark 点击后按 `step` 对齐并限制在 min/max 内；例如 `min=0 max=100 step=10` 下，值为 105 的 mark 现在提交 100。调用方式不用改。

双端 NumberKeyboard 的金额小数点补零现在遵守完整候选值的 `maxLength`，`maxLength=1` 时空值按 `.` 保持为空。非受控值按当前模式重新校验，纠正非法默认值再清空后不再报历史错误。React `onKeyDown` 现在与内部输入处理组合；需要取消本次键入时请调用 `event.preventDefault()`。NumberKeyboard、Transfer、Upload 在必填 FormItem 中不再向 group/dialog 或触发按钮输出不支持的 `aria-required`，继续用 FormItem 的 `required` 与规则校验字段；NumberKeyboard 配套显示 Input 的必填状态由该值控件表达。

双端 Mentions 选择候选时会检查插入后的完整值（含提及后的空格）是否超过 `maxLength`，超限则保留原文、不提交该候选。Vue `autoResize` 现在首次挂载后即计算高度。textarea 使用原生 textbox 语义；依赖 `role="combobox"` 的测试或选择器请改用 textbox，列表展开与收起可通过 `aria-controls` 的建立与移除判断，活动候选仍由 `aria-activedescendant` 关联。

双端 MaskInput 的原生表单隐藏域现在提交按 mask 过滤、截断后的 raw 值，与可见输入一致。例如 `mask="##"` 且传入 `a12x3` 时，hidden 与 FormData 均为 `12`，外部受控值保持不变。受控值、默认值和 FormItem 绑定均适用，调用方式不用改。

双端 InputNumber 在必填 FormItem 中自动输出 `aria-required=true`，显式 `aria-required` 仍优先。React SSR 的可见输入现在显示已解析的初始值，`value={0}` 与 ARIA、hidden 一致。调用方式不用改。

双端 Button 在 InputGroup 内省略 `size` 时，现在继承组的 sm/lg。需要保持 md 时请显式设置 `size="md"`；显式 Button size 与 ButtonGroup size 仍优先于 InputGroup size。

双端 FormItem 随 Form controller 切换迁移规则、条件与 disabled 注册；Vue 字段改名后清理旧字段 disabled。无字段绑定的原生 checkbox/radio 保留显式 `checked`，具名控件继续由模型驱动。`extra` 帮助文本现在自动加入控件的 `aria-describedby`，并保留错误及调用方的描述引用。调用方式不用改。

双端 DatePicker、Mentions、TimePicker、TreeSelect 在 InputGroup 内省略 `size` 时，现在继承组的 sm/lg。需要在组内保持 md 时，请显式设置 `size="md"`。React DatePicker 与 TimePicker 从面板离开时，`onBlur` 和 FormItem 失焦校验只通知一次。

双端 ColorSwatch 的选中项禁用或焦点项被移除后，Tab 入口回退到当前可用项。垂直导航在本组同列没有可用候选时继续跨组；多个等价颜色（如 `#fff`、`#ffffff`、`rgb(255, 255, 255)`）只选中首个匹配项。调用方式不用改。

ColorPicker 与 ColorSwatch 共用的颜色解析现在把无单位 alpha 大于 1 的值钳制为 1，例如 `rgba(255, 0, 0, 2)` 是不透明红；需要半透明时请传 `0.5` 或 `50%`。`hsl(1..2 100% 50%)`、`rgba(255, 0, 0, 1..2)` 等畸形数值现在解析失败，ColorPicker 将其保留为错误草稿并提交空隐藏域。双端 ColorPicker 的触发按钮及 CronEditor、NumberKeyboard 的 group/dialog 不再输出不支持的 `aria-readonly`；继续使用 `readOnly` 控制只读。

双端 CheckboxGroup 与 RadioGroup 的错误承载项现在随实际渲染的可用子项更新，移除或禁用旧 owner 后，错误标记与描述引用会转到可用项；被 children / slot 忽略的 options 不再占用 owner。首项禁用时，首次错误聚焦会到达后续可用项。RadioGroup 只在选中项仍可用时优先使用它。调用方式不用改。

Vue Checkbox 未传 `value` 时不再匹配 CheckboxGroup 的 `[false]`；布尔选项请显式传 `:value="false"`。双端 CheckboxGroup / RadioGroup 的 `status="error"` 现在进入子项错误样式，并由既有 owner 输出 `aria-invalid`，子项显式 status 仍优先。组级错误无需再逐项设置。

双端 Cascader 与 TreeSelect 在空列表或搜索无结果时不再输出悬空的 `aria-controls`，组合输入期间的 Enter 不再提交选项或关闭面板。React Cascader 的 `title`、`data-*` 等原生属性传到根节点，`aria-details` 与 `tabIndex` 传到 combobox，切换为搜索输入框后仍然保留。调用方式不用改。

双端 Cascader 的 `isLeaf: true` 现在优先于 children，点击或 Enter 会提交该项并关闭面板。Vue 初始打开时会显示已选路径的各列并活动到叶子，ArrowDown→ArrowRight→Enter 可直接提交首个子项。Cascader 收窄搜索、Mentions 缩减候选和 TreeSelect 过滤节点后，键盘活动项会回到有效结果，Enter 不再卡住或提交已隐藏节点。调用方式不用改。

双端 AutoComplete 在只读时跳过失焦与关层的查询提交。`readOnly` 配 `defaultSearchValue='draft'` 聚焦再失焦后，查询保持 draft，hidden 保持空且不发值变更。Vue 传 `modelValue=''` 和 `defaultValue='apple'` 时，可见 input 与 hidden 均为空，`defaultValue` 仅在未受控时使用。调用方式不用改。

`getDatePickerLabels()` 现在返回完整英语文案，部分 locale 的缺项也会回退英语。locale labels 和 overrides 中的 `undefined` 不再抹掉下一层有效值；`getDatePickerLabels(zhCN, { today: undefined })` 的 `today` 仍为「今天」。调用方式不用改。

React ConfigProvider 的反馈作用域现在只在提交后激活。Suspense 子树执行后因挂起未提交再卸载时，不再留下活动作用域，后续通知不会进入没有渲染者的队列。正常挂载后子节点 effect 发出的通知仍能显示，调用方式不用改。

React Tree 的 `onLoadedKeysChange` 现在合并已完成加载的本地键与受控 `loadedKeys`。先后完成 A、B，或两个加载在同一批完成时，第二次回调都包含 `a` 与 `b`，受控回写不再丢掉 `a`。调用方式不用改。

React Dropdown 与 ContextMenu 的 `items` 含 separator 时，字符定位现在按已渲染菜单项匹配并移动焦点。items 为 Alpha、separator、Zulu，聚焦 Alpha 输入 z 后会到 Zulu；此前焦点留在 Alpha。调用方式不用改。

React TreeSelect 默认展开且首节点禁用时，Enter 不再提交该节点或触发 `onChange`，显示值保持原样。调用方式不用改。

React Select 打开后按 Tab 关闭面板时，焦点现在停在原生 Tab 移到的后续控件。搜索模式会先让 Tab 完成焦点移动，再卸载输入框；关闭后不再异步把焦点拉回 combobox。调用方式不用改，Escape 关闭和选项提交后的回焦不变。

工作流成功 action 返回实例中的 `formValues` 现在与旧实例深隔离。成功 comment 后把新实例的 `formValues.details.amount` 从 100 改为 999，旧实例仍为 100。WorkflowDetailShell 与 WorkflowTimeline 宿主继续通过返回的新实例更新状态，调用方式不用改。

同一无 id 对象在 `dataSource` 出现两次时，双端 Table 的本地处理与分组现在保留各自源索引 `[0,1]`，回退行 key 和行回调分别对应各自位置；此前两行都指向第 0 行。调用方式不用改。

双端 Upload 的 `customRequest` 同步抛错时，现在把文件标为 `error` 并触发一次 `onError`，随后可以重试；此前文件停在 `uploading`，重试不会再次发起请求。调用方式不用改。

双端 Upload 的异步 `onRemove` 确认通过后，现在按当时的文件列表移除目标文件。移除 `a.txt` 等待期间加入 `b.txt`，确认后列表保留 `[b.txt]`；此前会被旧快照清空。调用方式不用改。

双端 Table 的高级筛选现在在 AND/OR 组合前跳过空值规则（`undefined`、`null`、空字符串），`between` 缺少任一边界时同样跳过。已有 `name = Alice` 再添加空值 OR 条件仍只保留 Alice；筛选空单元格请使用 `isEmpty`。调用方式不用改。

`Message` 与 `notification` 的自动编号现在避开队列中已占用的数字 key。先添加 `key: 1` 再添加未指定 key 的条目会保留两条；此前自动条目可能覆盖显式 key 的条目。显式相同 key 仍更新原条目，调用方式不用改。

`buildChartSeriesKeys` 现在对最终分配的 key 去重：系列名 `['x', 'x', 'x-2']` 得到 `['series-x', 'series-x-2', 'series-x-2-2']`。双端 LineChart、AreaChart、RadarChart 共用此规则，继续使用各自的前缀。调用方式不用改；直接使用生成 key 的测试或 DOM 选择器需按新后缀更新。

双端 Calendar 年视图的 ArrowDown / ArrowUp 现在移动三个日历月（网格一行），例如 January 与 April 之间往返；此前只移动一个月。调用方式不用改，依赖旧单月步长的键盘脚本需按行导航更新。

双端 ActivityFeed、CommentThread、NotificationCenter 在满 40 行自动开窗后，滚动窗口现在带本地化名称并进入 Tab 顺序，可用 ArrowUp / ArrowDown / Home / End 滚动，再用 Tab 进入窗口内的动作。ActivityFeed 保留 `list`、CommentThread 保留 `feed` 语义。调用方式不用改，依赖旧 Tab 顺序的键盘脚本需加入窗口入口。

双端 NavigationMenu 共享 viewport 下的普通面板现在带 id、`role=menu` 和完整键盘处理：`aria-controls` 指向实际面板，Enter / ArrowDown 打开后聚焦首项，面板内方向键、Escape 与焦点离开和普通面板一致。item value 的 DOM 属性 `data-tiger-navigation-menu-value` 改为带类型前缀的 id（数值 `n:1`、字符串 `s:1`），`1` 与 `"1"` 不再互串，纯数值 value 的菜单恢复唯一 Tab 入口。调用方式不用改；直接读取该属性原始值的测试或选择器请改用组件 API 或 `navigationMenuValueId`。

双端 Menu 的 items 根 Tab 入口现在穿透顶层 group 并跳过禁用项：组内只剩分组、或首项禁用时，仍然恰有一个 enabled 菜单项 `tabindex=0`，键盘可从它进入菜单。子菜单标题在菜单上下文中统一为 `menuitem`，子菜单内容层为 `role=group`，TIGER_A11Y=1 下双端 filled-tree axe 用例无违规。调用方式不用改；依赖子菜单标题旧 role 的样式或测试请改用 `[role="menuitem"]`。

双端 FloatButtonGroup 的非交互自定义触发器现在渲染为可聚焦的 `button type="button"`。React 把 `triggerNode` 为 span 的内容包进按钮；Vue 的 trigger 插槽为文本或数值 `0` 时同样包进按钮，Enter / Space 可以展开动作组。此前这些内容保持 span 或文本节点，键盘无法打开。原生 `button`、`a` 和组件触发器（包括 FloatButton）仍合并到原元素，调用方的点击继续执行。依赖 span 或纯文本节点选择器的样式请改到这层 button。调用方式不用改。

Vue BreadcrumbItem 在没有合法 `href`、非 current 且带 `@click` 时，现在输出 `button type="button"`，点击触发一次回调；此前输出不可交互的 span。调用方式不用改，依赖该项 span 标签的样式选择器请适配 button。

双端 Breadcrumb 的折叠菜单现在保留原 BreadcrumbItem 的 `onClick` / `@click` 与 `target`，`target="_blank"` 同样补齐安全 `rel`。点击折叠项会执行原处理器，`preventDefault()` 可取消原生导航；Demo03 的「一级目录」与可见「首页」行为一致。调用方式不用改。

Upload 的 `allowedPreviewOrigins` 现在与 URL 解析后的完整 origin 严格比较。`['https://cdn.example']` 允许 `https://cdn.example/a.png`，拒绝 `https://cdn.example.evil.test/a.png`。此前传完整 URL 或路径前缀的调用点请改传 origin（协议、主机与非默认端口）。未传或传空白名单时仍允许 http(s) URL，`blob:` 对象 URL 始终允许。

双端 TreeSelect 的搜索框展开后，现在可以正常输入查询并用 Backspace / Delete 编辑，Ctrl+A 保留原生全选行为。输入 `Beta` 会更新搜索值并触发 React `onSearch` / Vue `update:searchValue`，此前这些按键被树导航处理器取消。调用方式不用改。

双端 TagsInput 在有标签且 `clearable=true` 时，清空按钮现在进入自然 Tab 顺序。从输入框按 Tab 到清空按钮，按 Enter / Space 清空一次并返回输入框；清空后继续按 Tab 到后继控件。调用方式不用改，依赖旧 Tab 顺序的键盘脚本需加入这个清空按钮。

双端 Mentions 在提及位置、前缀和查询内容未变化时，keyup 不再重置活动候选或重新打开面板。输入 `@` 后完整按松 ArrowDown 停在 Bob、End 停在 Charlie；Escape 关闭后保持关闭，继续输入新查询仍会打开候选。`search` / `onSearch` 不再随查询未变化的 keyup 重复触发。调用方式不用改。

双端 List 的 `virtual` 容器现在是可 Tab 聚焦的命名列表，可用方向键滚动。名称优先读取调用方的 `aria-labelledby` / `aria-label`，缺省沿用 `locale.scrollArea.ariaLabel`（英文为 “Scrollable region”）；虚拟行由 VirtualList 提供一层 `listitem` 语义，不再嵌套 `li`。`renderItem` 与 `onItemClick` / `item-click` 组合时，行进入 Tab 顺序，Enter / Space 触发行回调，内部控件仍独立响应。`loading` 时内容保留在 DOM 中并设为 `inert`，内置行按钮和拖拽手柄禁用，`aria-busy` 保留；加载结束后恢复。调用方式不用改，依赖虚拟行 `li` 选择器的样式应改用 `[role="listitem"]`。

SplitButton 与 Dropdown 的键盘焦点恢复正常：Vue 从 trigger 按 ArrowDown / ArrowUp 打开菜单后，等定位完成再聚焦首个 / 最后一个可用菜单项。双端菜单内按 Tab 会关闭菜单，并聚焦 trigger 之后的可聚焦控件；Shift+Tab 到 trigger 之前的控件。共享锚定浮层在没有 layer 祖先时使用 trigger 自己的 document，因此同源 iframe 的菜单 portal 到父页时也遵守此顺序。调用方式不用改。

共享链接门禁现在拒绝 `/\outside.example/path`、`\/outside.example/path` 和 `\\outside.example/path`，与 `//outside.example/path` 一致。受门禁保护的链接不再输出这些 `href`，菜单 schema 也不再把它们视为站内 `path`。跨站地址请改用完整的 `https://outside.example/path`；站内地址请使用 `/path` 这类普通路径。

React Gallery、Image、ImageGroup 与 ImagePreview 的预览挂到同源父文档时，Tab 现在按预览内的控件顺序前进。Gallery 选第二图后按 Enter 打开预览，第一次 Tab 从「关闭预览」移到「上一张图片」；此前跨 document 的焦点被误判为预览外部，Tab 会再次停在关闭按钮。调用方式不用改。

`colorSchemeInitScript` 现在把内联脚本正文中的 `<` 写成 `\u003c`，再包进 `<script>`。`storageKey` 或 `attribute` 含有 `</script>` 时，插入页面后不再提前结束脚本，也不会多出脚本外面的元素。脚本运行时这两个字符串的值不变；不含 `<` 的配置生成的 HTML 与以前相同。调用方式不用改。

双端 ContextMenu 的声明式子菜单现在把已处理的方向键留在当前层。聚焦「分享到」按 ArrowRight 打开后，在「邮件」上按 ArrowDown，焦点到「链接」，不再跳回根菜单的「刷新」。Vue ContextMenu 的 `items` 子菜单也可以用点击或 ArrowRight 展开：聚焦 More 后，`aria-expanded` 变为 `true`，Nested 出现；RTL 下展开键是 ArrowLeft。此前 Vue 只有悬停能展开。悬停展开、移出关闭和禁用项不展开保持原样。调用方式不用改。

React 的 Dropdown 与 ContextMenu 在 `items` 含 `type: 'submenu'` 时，聚焦该项后按 ArrowRight，或直接点击，就会展开子菜单。`aria-expanded` 变为 `true`，子菜单出现，键盘展开还会把焦点移到第一项可用子项。阅读方向为 RTL 时，展开键是 ArrowLeft。此前只有鼠标悬停能展开。悬停展开、移出关闭，以及禁用项不展开，都保持原样。Vue ContextMenu 的 items 子菜单现在也可以点击或按 ArrowRight 展开，见本节上文。

React TimePicker 的桌面列现在可以用 Enter 或 Space 把当前焦点选项写入草稿。初始值为 10:00 时，聚焦 10 Hour，按下键到 11 Hour 再按 Enter，然后确定，会提交 11:00 并触发 `onChange`。此前方向键只移动焦点，确定后仍是原来的时间。禁用选项仍然不会写入草稿。手机上的原生 select、鼠标点击，以及 Vue 桌面列的点击选择不变。

工作流字段权限不再打开 schema 里已经禁用或只读的字段。`applyWorkflowFieldPermissions` 在 initiate 下保留源 `disabled: true`，节点 map 把该字段标成 editable 也不能重新打开。`listWorkflowEditableFieldNames`、`mergeWorkflowFormValues`，以及 WorkflowDetailShell 的 `submit()` / `submitAction()`，会同时排除 `disabled` 和 `readOnly`：这些路径提交时保留 original，客户端改写被丢掉。源 `readOnly` 仍渲染为文本，不会被改成禁用控件。节点权限的 readonly 仍把字段设为 disabled，hidden 仍隐藏。此前 initiate 会把 schema disabled 改成 false，并把 schema readOnly 算进可写名单。

Vue 的 Tooltip、Popover、Popconfirm、Dropdown 和 ContextMenu 合并触发器时保留子按钮自己的 disabled。浮层本身未禁用时，包住的 `<button disabled>` 或 `disabled` 的 Button 仍然不可点击。此前合并会清掉子节点的 disabled，按钮变成可点。浮层自身的 disabled 仍会禁用触发器。

表单引擎按时间比较 Date。字段已有某个 Date 时，`setFieldValue`、批量写入或替换模型中的另一个时间会更新值，并触发 `onValuesChange` 与 `subscribe`。此前两个 Date 没有可枚举键，会被当成相等，新值被丢弃且不通知。相同时间点的 Date 仍然不会重复通知，普通对象和数组的比较不变。直接调用 `formValuesEqual` 时，Date 与非 Date 不再相等。

Vue 的 TreeSelect 公开类型不再包含 `height`。`VueTreeSelectProps` 与 `TreeSelectProps` 改用 `listHeight`；`listHeight` 为 80 时，树列表的内联 `max-height` 仍是 `80px`。运行时原本就不读取 `height`。

同一批导出类型补上了运行时已经接受的可选字段，Kbd 的 `keys` 同时接受只读数组。现有调用不用改。Core `PopoverProps` 增加可选 `closeOnScroll`（默认 `false`），页面滚动时关闭浮层；不传时行为与以前相同。

Vue 的 ContextMenuItem、ContextMenuMenu、ContextMenuSub、Dropdown、DropdownItem 与 DropdownMenu 现在在每次渲染时合并当前的 `class`。同一实例把 class 从初始值改成新值后，DOM 类名跟着更新，不再停在第一次渲染的 class。`className` 和其他属性的合并方式不变；为了让 class 更新而整组件重挂的做法可以去掉。

运行时的样式、尺寸和图标查找现在只认映射自身的键。`toString`、`constructor`、`__proto__` 与其他未知值一样走原有回退：Button 的 variant / size 回到 primary / md，Text 的 size / weight / color 回到 base / normal / default，Result 的未知 status 回到 info，Container 的未知 maxWidth 不输出 max-width。Card、AspectRatio、Avatar 与 AvatarGroup 会忽略这些键，不再把函数文本写进 class。与原型键同名的图标不再阻断自定义注册，注册后按该名称渲染。

ColorPicker、CronEditor、Input、InputNumber、InputOTP、MaskInput、Mentions、Radio、RadioGroup、Signature、Switch、Textarea、Transfer 与 Upload 在受控时，已提交的显示跟随外部值。父级不回写时，色块、文本、hidden 和 checked 回到原来的值，不再停在被拒收的那次提交上。拖动中的颜色预览、非法颜色文本、聚焦时尚未提交的数字、未完成的 Cron 字段，以及 Mentions 正在输入的查询，仍作为草稿保留。未传 value / modelValue、且表单项没有提供值的用法保持原样，输入后立即更新。

MaskInput 与本轮修复的 17 个组件现在会调用调用方传入的同名原生监听。内部处理先执行，因此监听收到的事件可能已经被 `preventDefault()`；组件行为、公开 props 和事件名不变。应用侧为绕过旧覆盖而增加的重复转发可以移除，调用方监听不能取消已经开始的内部处理。

Descriptions 及本轮 S08 修复组件的内容槽现在保留数值 `0`，不再把它当作缺失内容或切换到后备内容；例如 `title={0}`、`extra={0}`、Input 前后缀以及自定义渲染返回 `0` 都会显示 0，React Descriptions 的 `children={0}` 会优先于 `items`。需要省略内容或使用默认值时，请传 `null` / `undefined`。

FormItem 的 `labelWidth={0}` 与 Progress 的 `height={0}` 现在输出 `0px`；FileManager 的 `gridColumns={0}` 统一限制为 1 列，面包屑的数值 key `0` 保持为独立条目。此前借助这些零值触发默认尺寸或默认列数的调用点，请改为省略对应属性。

ColorPicker、图表以及本轮修复的表单、导航和组合组件现在将 `style` 与原生属性传到既定根节点或触发器。应用侧为这些属性另加的包装可按实际需要移除；React Switch 的 `style` 现在作用于外层 label，用于控制整个开关的布局。

W9 辅助文案现在遵守标准覆盖顺序：组件 `labels` → 组件 `locale` → ConfigProvider → en-US。Select 全选、AvatarGroup 折叠名单、菜单危险提示、表格 / 图表工具、输入错误等会随 Provider 语言变化；zhTW 使用繁体，WorkflowDesigner 的重复 key 校验使用对应语言。

`basicLabel`、`getW9FormLabels`、`getW9DataLabels`、`dragMoveAnnouncement` 以及 AssigneePicker / NotificationBell 的 `locale` 改为接收语言对象。将 `'zh-CN'` 等字符串替换为从 `@expcat/tigercat-core/locales/zh-CN` 导入的 `zhCN`，或传入已合并的 `Partial<TigerLocale>`；仅传 `{ locale: 'zh-CN' }` 不加载词典。新增的 `getNavLabels` / `getFeedbackLayoutLabels` 同样接收语言对象，原常量仍表示默认英语。

Cron 的说明与下次执行时间现在本地化；`0-59` 保留 `0–59`，不再展开为 60 个数字。摘要支持指定值、逗号列表、范围及步长，并保留日期和星期同时受限时的 OR 语义。覆盖摘要请使用 `cronEditor.summary*` 和 `nextRunText` 模板。

主题过渡的每个属性现在分别使用配置的时长和缓动。`getTransitionClasses()` 仅设置 easing 时保留预设时长，`collapse` 的默认与自定义时长路径都包含 `max-height` 过渡。

运行时及嵌套主题 scope 现在持续遵守减少动效、增强对比度和强制色彩偏好；辅助媒体变量优先于普通主题变量，主题应用、切换或释放不会取消这些偏好。

## v3.0.0

3.0 正式版包含此前预览与候选版本的全部变更。从 2.x 升级必须按 [3.0 迁移指南](MIGRATION-3.0.md) 调整导入、组件 API 和主题配置；五个 `@expcat/tigercat-{core,vue,react,cli,mcp}` 包应一起升级。从 `3.0.0-rc.3` 升级不需要更改常规调用。

Switch 关闭态的轨道边框和背景对比度提高，组件 props、事件、尺寸和受控行为不变。曾在应用侧为关闭态轨道补充边框或背景的样式可以删除，并复查自定义主题下的实际效果。

## v3.0.0-rc.3

本版修复现有视觉、交互和示例行为，没有删除或重命名组件、props、事件及导入路径；从 rc.2 升级无需更改常规调用。五个 `@expcat/tigercat-{core,vue,react,cli,mcp}` 包应一起升级。

React Upload 在 StrictMode 下重新创建已清理的上传控制器，文件选择和上传恢复正常，父组件 layout effect 中的 ref 提交也可执行。现有 `customRequest` 与 ref API 不变，应用保持 StrictMode 即可。两端取消进行中的自定义请求后，条目按既有默认 XHR 契约进入 `error`（`Upload aborted`），可通过已有重试入口恢复；已结算请求的晚到进度不再把条目改回上传中。

AspectRatio 的已有 `fit="contain"` / `"cover"` / `"fill"` 现在实际作用于内容层中的直接媒体，并在比例盒内裁切；默认 / `fit="none"` 保留媒体自然尺寸与可见溢出。曾为显式 fit 手工补内容绝对定位或媒体尺寸的用法可移除重复样式；需要原始尺寸时省略 fit 或使用 none。

图表自动布局会变化：BarChart 顶部标签自动留白；轴标题、Radar / Heatmap 刻度避让标签；Pie 外标签在未指定 `outerRadius` 时参与半径和圆心拟合。显式外半径与自定义 BarChart scale 继续优先。依赖旧图形像素位置的应用应按实际数据复核布局。

FunnelChart 图内百分比现在统一为相对首阶段的转化率，默认提示和无障碍描述分别标明首阶段与上一阶段比例，按图内相同口径取整，不再按阶段总和计算。已有 `tooltipFormatter` 继续优先；自定义图表文案可覆盖新增的 `chart.funnelFirstRate` / `chart.funnelPreviousRate` 模板（`{percent}`）。FileManager 加载完成后会播报当前结果数量，应用无需手动清理加载状态播报。

WorkflowActionBar 的确认气泡首选 `top-start`，起端随文字方向对齐，视口边缘继续自动避让。操作及“更多”入口使用同一规则，调用方式不变。

Tour 在 ConfigProvider 内等待气泡实际挂载后测量和设置焦点，首个无目标步骤在窄屏正常居中；应用无需通过 resize 或额外样式修正首次定位。

拖放自定义渲染应继续展开完整 `ListDragItemBindings`，包括 `style`：启用拖拽时该对象现在还包含 `touchAction: 'none'`，用于在原生手势开始前声明拖放行为。TaskBoard 的可拖卡片和列头采用同一约束，触摸这些拖动区域用于排序；滚动使用列表 / 看板的非拖动区域。直接使用 `createTouchDragTracker()` 的调用方应由自己的非 passive 监听负责取消默认行为，tracker 只记录位移。

Masonry 的共享 style helper 现在返回 `--tiger-masonry-gap`，source 模式据此提供纵向间距，packed 模式置零；将完整返回对象绑定到根元素即可。Sidebar 的自带折叠按钮与侧栏放在同一容器，依赖旧 `display: contents` DOM 布局的外部选择器应按实际容器结构调整。普通 Modal / Drawer 与 Tour 保持在自身 ConfigProvider 所在 document，锚定菜单和 ChartTooltip 仍可跨同源 iframe 定位。移动 Modal / Drawer 的反向滑动保持打开，原有正向关闭手势不变。

## v3.0.0-rc.2

Core 删除 `uploadQueuedStatusText`、`uploadRetryFileAriaLabel`、`uploadSingleFileText` 三个英文常量，改用 `getUploadLabels(locale, overrides)` 返回的 `queuedStatusText`、`retryFileAriaLabel`、`singleFileText`。直接构造完整 `UploadLabels` 对象时需补齐这三个字段；`locale.upload` 与 Upload 的 `labels` prop 仍接受部分对象。`getUploadLabels()` 及部分 locale 的缺键现在回退 en-US，组件已经显示的单文件提示也会随 locale / labels 更新。

ConfigProvider / Icon：`iconRegistry` 配置此前已在 Core 类型与 React Props 上公开，本轮 Vue ConfigProvider 补齐同名 runtime prop（应用自建的图标注册表，优先于父级注册表），两端 Icon 实际消费；Vue `VueIconProps.name` 与运行时对齐为 `IconName | (string & {})`。此次补齐不改变既有调用。

包内容变化：`@expcat/tigercat-core` 不再附带 `tokens/tokens.dtcg.json`、`tokens/tokens.emitted.css` 和 `tokens/figma.tokens.json`。这三个文件从未列入包 `exports`，但随 tarball 分发；直接按路径引用它们的用法请改用 token 事实源 `tokens.json`、CSS 变量产物 `./tokens.css`（`tokens/tokens.css`）和 Figma 变量产物 `./figma-variables.json`（`tokens/figma-variables.json`）。

Core 布局 helper 返回键调整：`getRowGutterStyleVars` / `getRowAlignJustifyVars` 现在输出响应式输入变量（`--tiger-row-gutter-x-base`、`--tiger-row-gutter-x-md`、`--tiger-row-align-base` 等），不再直接输出 `--tiger-row-gutter-x` / `--tiger-row-align` / `--tiger-row-justify` 这些由样式表按视口提升的输出变量。把返回对象 spread 到 Row 根元素 `style` 的用法不受影响；按旧键名硬编码读取返回值的调用方改用新键名。用户仍可在 Row 的 `style` 上直接写输出变量（如 `--tiger-row-gutter-x: 24px`）覆盖全部断点。

Core Carousel 轨道位移 helper 修正：`getScrollTransform(index, dir)` 此前忽略 `dir` 参数，RTL 下位移方向错误，本轮修正为 RTL 返回正位移；曾按旧的错误方向手工反向补偿的外部消费者应移除补偿。`getCarouselAxisTransform(index, axis, perView, dir?)` 新增可选 `dir` 参数，只影响水平 RTL 的符号；省略该参数的既有调用行为不变，无需迁移。（`getScrollTransform` 其后已在 D001 C21-F09 从 Core 根退役，需要原 `translateX` 字符串或标准轨道位移的调用按 Unreleased 的「D001 C21-F09」一节迁移。）

拖拽与 FileManager 的公开 helper 调整：`ListDragItemBindings` 新增 `data-drag-id-type`，用于 DOM 往返时保留数字 id。自定义拖拽渲染请继续展开完整 bindings；此前只手动转发 `data-drag-id` / `data-drag-index` 的用法需改为转发完整 bindings，否则数字 key 会按字符串处理。`createFileManagerMeasure(...).windowFor(keys, scrollTop, viewport, columns?)` 新增可选 `columns`，省略时仍按单列计算，既有调用无需迁移。

Slider 公开 props 删除 `vertical` 与 `showInput`：这两个配置自引入起没有任何实际能力（无纵向轨道布局、不渲染旁路数值输入），本轮连同根元素上的 `data-orientation` / `data-show-input` 属性一并移除。原先传入它们的用法本来就是水平滑块，删除后外观与行为不变；需要数值输入时可在应用侧自行组合 InputNumber。

Core `getInputNumberKeyboardNextValue` 的 `current` 参数与返回值扩展支持 `InputNumberModel`，使超出安全整数的精确字符串也能走键盘步进模型。数字输入的运行时结果不变；TS 重载保留了 `number` 调用原有的 `number | undefined` 静态契约，只有显式传入字符串模型的调用方才拿到 `InputNumberModel | undefined`。

LoadingBar 公开 props 删除 `renderBar`：该字段自引入起只被存入状态，两端宿主从不读取，传入没有任何可见效果。调整外观请使用现有的 `color` / `height` / `className` / `style` 选项；需要自定义布局时在应用侧沿用 `LoadingBarContainer` 自行渲染。

VirtualList 公开 props 删除 `columns` / `orientation` / `stickyIndexes`：这三个字段只参与窗口索引计算，当前实现从未兑现所声明的网格布局、横向滚动轴与吸顶渲染契约——配置后实际得到的是损坏输出（如视口空白、行错位、横向滚动轴不生效），不是可用的网格或横向列表。本轮连同根元素上的 `data-tiger-virtual-columns` / `data-tiger-virtual-orientation` 属性一并移除。未传这三个字段的默认纵向列表路径保持不变。需要多列网格时请改用原生 CSS grid 自行布局，横向滚动场景使用横向 ScrollArea，必须在窗口外常驻的内容放在列表外的额外内容区（如 footer）。Core 数学函数 `virtualGridWindow` / `stickyIndexesInWindow` 仍是公开导出，直接消费它们的调用方不受影响。

## v3.0.0-rc.1

本版只有视觉修正，没有需要迁移的 API 变化。

从 2.x 改到 3.0 的调用点在终稿 [MIGRATION-3.0.md](MIGRATION-3.0.md)。3.0 不向前兼容。按公开组件列出要换的导入和 prop。组件的完整写法在 `skills/tigercat` 和 `examples`。

## v3.0.0-preview.9

分类轴（point / band）现在遵循 `xTicks` / `ticks` 数量，默认最多约 5 个刻度；多个刻度保留首尾。需要显示全部分类时传完整 `xTickValues` / `tickValues`，或将数量设为数据项数。显式刻度值仍优先，线性轴算法不变。

Anchor 的 `onClick` / `@click` 可用 `event.preventDefault()` 取消组件滚动和 hash 更新。`getCurrentAnchor` 随外部状态同步高亮：React 回调使用当前 render 的状态，Vue 支持稳定函数读取响应式状态；不再需要 keyed remount。

Vue Inplace 的原始发出事件名从 `editingChange` 改为 `editing-change`。模板 `@editing-change`、`onEditingChange` 和 `v-model:editing` 的使用不变；直接读取 `wrapper.emitted('editingChange')` 的测试改为 `wrapper.emitted('editing-change')`。

## 2.x 档案

下面各节，以及 [MIGRATION-2.5.md](MIGRATION-2.5.md)、[MIGRATION-2.6.md](MIGRATION-2.6.md)、[MIGRATION-2.7.md](MIGRATION-2.7.md)、[MIGRATION-2.8.md](MIGRATION-2.8.md)，只记录已经发布的 2.x。这些档案不再追加。完整发布历史见 [CHANGELOG.md](../CHANGELOG.md)。

## v2.9.4

无 API 变化。2.9.3 的 tarball 不可安装，2.9.4 重发同一内容。

## v2.9.0

公开契约 breaking。Vue/React 对称。无新必填 prop（若干默认与 payload 翻转）。

| 旧                                                               | 新                                                                                                  |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Form / SchemaForm Vue `model` / `v-model:model` / `update:model` | `modelValue` / `v-model` / `update:modelValue`                                                      |
| Form / SchemaForm React `model`                                  | `value`                                                                                             |
| SchemaForm `defaultModel`                                        | `defaultValue`                                                                                      |
| React Input / Textarea `onChange(event)`                         | `onChange(value)`；原生事件用 `onInput`                                                             |
| React Tabs `onActiveKeyChange`                                   | `onChange(activeKey)`                                                                               |
| FormWizard `onChange(current, prev)` / Vue `change`              | `onStepChange` / Vue `step-change`                                                                  |
| FormWizard `finish()` ≡ `next()`                                 | `finish()` 仅最后一步走 Finish                                                                      |
| Pagination / Tabs `small\|medium\|large`                         | `sm\|md\|lg`（默认 `md`）                                                                           |
| Steps / FormWizard `small\|default`                              | `sm\|md\|lg`（默认 `md`）                                                                           |
| `Kanban`                                                         | `TaskBoard`（需要时显式 `showCardCount` / `allowAddCard`）                                          |
| `DonutChart`                                                     | `PieChart innerRadiusRatio={0.6}`                                                                   |
| `ImageViewer`                                                    | `ImagePreview`（`minScale`/`maxScale`，不要 `minZoom`）                                             |
| `Fullscreen`（`as` export）                                      | `FullscreenButton`                                                                                  |
| TreeSelect `clearable` 默认 false                                | 默认 **true**                                                                                       |
| TreeSelect `checkStrictly` 默认 true                             | 默认 **false**（与 Tree 级联一致）                                                                  |
| List `rowKey` 默认 `'key'`                                       | `'id'`                                                                                              |
| ActionBar `items={[]}` 回落到 `buttonPolicy`                     | `[]` 表示没有按钮；省略 `items` 才用 policy                                                         |
| Card leftover `title=` HTML tooltip                              | `title` 是可视标题；tooltip 用 `htmlTitle`                                                          |
| Tree `filterValue`                                               | `searchValue`                                                                                       |
| VirtualTable 无 `id` 不可选                                      | 回落 dataSource 下标，可选                                                                          |
| DataExport 默认 `xlsx+markdown`                                  | 默认 `xlsx+csv+markdown`；下拉触发器 `aria-label` 走 `triggerAriaLabel`                             |
| DatePicker 空范围 `[null, null]`                                 | `null`（进行中的范围仍是元组）                                                                      |
| Cascader `[]` 收成 `undefined`                                   | 受控空是 `[]`                                                                                       |
| ColorPicker / CronEditor 清空 `''`                               | `null`                                                                                              |
| Space/Card/Steps/… `direction`                                   | `orientation`（Layout 用 `mode`，ScrollArea/Drag 用 `axis`，ConfigProvider 用 `dir`）               |
| SchemaForm widget 仅 8 种                                        | 可写 `date` / `time` / `cascader` / `tree-select` / `slider` / `upload` / `color` / `rate` / `tags` |
| React TaskBoard `renderCard(card, columnId)`                     | `renderCard({ card, column, isDragging })`                                                          |
| Designer locale `emptyText`                                      | 删除；空根用 `emptyHint`                                                                            |
| React Image/Tour/… ref 为 DOM 节点                               | 与 Vue 相同的 handle 对象（`{ img }` / `{ close }` 等）                                             |

ScrollSpy 仍用 `onActiveKeyChange`（不是 Tabs）。Footer `size` 仍是 `default\|compact`。Modal/Drawer `size` 仍是面板宽度（含 `xl\|full`）。

不是 BPMN / Flowable / Camunda。Admin 不要 `file:` 双轨。

Form / Mentions / TreeSelect / Rate / Signature 等 additive 别名与字段 props 见 [CHANGELOG.md](../CHANGELOG.md#v290)。

**Steps 连接线**：竖/横 connector 几何改由 Tailwind plugin 注入（`.tiger-step-tail*`、`.tiger-step-icon-col*`）。消费者必须加载 `@plugin "@expcat/tigercat-core/tailwind"` 或 `/tailwind/modern`（Admin 已加载）。不要依赖 `inset-inline-start-*` / `left-1/2` JIT 类来画连线。

**WorkflowDesigner 画布**：纵向脊线改为穿过节点卡片水平中心；`+` 插入钮落在同一中轴。嵌套子树共用中心轨，不再使用左侧 `border-s-2` 孤儿轨。见 [MIGRATION-2.6.md](MIGRATION-2.6.md#designer)。

## v2.8.4

v2.8.4 无 breaking change，无新必填 prop。与 2.8.2 同内容（npm tarball 补发）。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v284)。

## v2.8.3

v2.8.3 无 breaking change，无新必填 prop。与 2.8.2 同内容（npm tarball 补发）。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v283)。

## v2.8.2

v2.8.2 无 breaking change，无新必填 prop。Line/Area `data-plot-hit` 在 `hoverable` 时会触发 `onPointHover` / `point-hover`（原先仅更新 tooltip）。公开别名仍可 import。不是 BPMN。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v282)。

## v2.8.1

v2.8.1 无 breaking change，无新必填 prop。React cartesian 点键盘事件类型修正，示例 tsc 可通过。公开别名仍可 import。不是 BPMN。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v281)。

## v2.8.0

v2.8.0 无新必填 prop。公开别名 `ImageViewer` / `Kanban` / `DonutChart` 仍可 import。生成文档不再把它们当一等用法。Vue AreaChart 的 `onPointClick` 现在会调用（与 Line / React 对齐）。工作流 API 不变。不是 BPMN。见 [MIGRATION-2.8.md](MIGRATION-2.8.md)。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v280)。

## v2.7.0

v2.7.0 无新必填 prop。ImageViewer / Kanban / DonutChart 仍是公开别名，实现收进 ImagePreview / TaskBoard / PieChart；子路径指向保留件 dist。不要 deep-import 已删除的 `dist/components/ImageViewer.mjs` 等文件名。新代码与 examples 一律用 ImagePreview / TaskBoard / PieChart（`/image-preview`、`/task-board`、`/pie-chart`）；文档/示例不再演示别名路由，也不再推荐 `minZoom`。公开导出名仍可 import。工作流 API 不变。不是 BPMN。逐步说明见 [MIGRATION-2.7.md](MIGRATION-2.7.md)。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v270)。

## v2.6.0

v2.6.0 无新必填 prop。DetailShell 根增加 `h-full`（宿主给有界高度，勿 magic rem）；Designer Inspector 列始终在（未选中显示 `inspectorEmpty`）；插入点可见字形为 `+`（可访问名不变）；ActionBar 窄屏 nowrap 横滑。不是 BPMN。逐步说明见 [MIGRATION-2.6.md](MIGRATION-2.6.md)。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v260)。

## v2.5.4

v2.5.4 无 breaking change，无新必填 prop。与 2.5.3 同内容（react tarball 补发）。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v254)。

## v2.5.3

v2.5.3 无 breaking change，无新必填 prop。WorkflowActionBar 溢出菜单的确认层不再渲染隐藏 trigger。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v253)。

## v2.5.0

v2.5.0 允许有计划的行为变化（minor）。新增 action 字面量 `addsign` / `return` / `request_changes`；可选 `tasks[]` / `buttonPolicy` / `fieldPermissions` / `approverPolicy`。`actor` 继续可读；缺 `buttonPolicy` 用 2.4.2 默认按钮集（不含加签/退回）；缺 `tasks` 时节点级写回。`commentRequired` 空意见会拦住提交（相对 2.4.2「只换文案」）。2.6 可能移除「仅节点级同意」的隐式行为。无新必填 prop。逐步说明见 [MIGRATION-2.5.md](MIGRATION-2.5.md)。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v250)。

## v2.4.2

v2.4.2 无 breaking change，无新必填 prop。可选 `actors[]`（会签名单；缺省仍用单数 `actor`）。ActionBar `confirm` 增加 description 与可选意见框，`onAction` 第二参 `{ comment? }` 可选。Designer 摘要卡与兄弟插入不改 `path` 语义。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v242)。

## v2.4.0

v2.4.0 无 breaking change，无新必填 prop。WorkflowDesigner（simple JSON 树，可选 `path` 子路径编辑）与 SchemaForm（schema 驱动表单，Captcha 未做）是新增 API。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v240)。

## v2.3.2

v2.3.2 无 breaking change，无新必填 prop。WorkflowViewer 与 MenuSchema 元数据 / `schemaToRouteRecords` 是新增 API。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v232)。

## v2.3.1

v2.3.1 无 breaking change，无新必填 prop。WorkflowTimeline 状态文案改读 locale / `labels`；Message 默认 `top` 居中；非负计数轴不再落到负数；standalone Badge 的 `0` 默认可见。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v231)。

## v2.3.0

v2.3.0 无 breaking change，无新必填 prop。MenuSchema 与 WorkflowTimeline 是新增 helpers / 组件，现有 Menu / Timeline API 不变。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v230)。

## v2.2.0

v2.2.0 无新必填 prop。滚动根默认值有行为变化：Affix / Anchor / BackTop / ScrollSpy 省略 `target` / `getContainer` 时改为最近 overflow 祖先，再回落 `window`。若必须钉视口滚动，显式传 `window`。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v220)。

## v2.1.4

v2.1.4 无 breaking change。完整条目亦见 [CHANGELOG.md](../CHANGELOG.md#v214)。

## v2.1.3

v2.1.3 把此前未发布栏的组件根因修复收成正式版。完整条目亦见 [CHANGELOG.md](../CHANGELOG.md#v213)。

TaskBoard `showCardCount={false}` 不再画无 WIP 列的张数；要数字请开 `showCardCount`。默认加卡标题走 locale（en-US `New task`）。Vue `:on-card-add` 会调用回调。`allowAddColumn` 无回调时会插入一列。Kanban `swimlanes` 是列内分组，不是跨列水平行。删除 `getKanbanContainerClasses` / `kanbanSwimlaneCollapsedClasses`。

ChatWindow `messages` 全受控，`onSend` 不写入列表；不绑发送时发送钮禁用。贴底（距底 32px）才自动滚；`virtual` 时 VirtualList 是唯一 scroller，`virtualItemHeight` 是估计高度。Vue 只发 `update:modelValue` / `send`。列表名走 locale。

CommentThread `nodes={[]}` 不再回落 `items`。`onReply(node, value)` 的 `node` 在主评论框上是 `undefined`。`showMore` 默认 false。点赞 overlay 随 `nodes` 引用重置。

ActivityFeed / NotificationCenter：`groups={[]}` 画面为空。NC 只有传入 `groups` 或 `groupBy` 才 Tabs；光 `items` 是平铺 List。`onMarkAllRead` 第一参在全局语义下可以是 `undefined`。这不是命令式 `notification` toast。

DataTableWithToolbar 搜索/筛选默认写进当前 `dataSource`（`toolbar.searchMode: 'remote'` 才只发回调）。`onPageChange` 与 Table 一样是 `({ current, pageSize })`，不再是两个位置参数；改 pageSize 只发 `onPageSizeChange`。省略 `pagination` 与 Table 相同（默认开）。业务回调在 `toolbar` 上（Vue 仍可 `@search-change` / `@search` / `@filters-change` / `@bulk-action`）。删除未使用的 `clearLabel`。

FormWizard 包在 Form 里时，当前步 `fields` 会 `validateFields`，Finish 会 `validate` + `submit`，`onFinish` 第三参是 values。`beforeNext` 返回的字符串会显示在内容区。最后一步被 skip 时，倒数第二个未跳过步就是 Finish。`clickable` 只能回已走过的步。

FileManager `currentPath` 是文件夹 **key** 数组，不是显示名。省略 `currentPath` / `searchText` 时组件自己记路径和搜索；`''` 是空搜索。`v-model:files` / `onFilesChange` 回写的是整棵树，不是当前页扁列表。`columns` 不再含 `name`。删除写死英文 `File path` / `Empty folder`。

ImageAnnotation 只认 pointer（不再绑 `mouse*`）。`onChange` meta 只剩 `'add' | 'remove'`。形状名走 locale，不再是 `` `${type} annotation` ``。删除 `getImageAnnotationToolLabel`。`selectedId=""` 是受控未选；`disabled` 不能选。

Vue `CodeEditor` / `RichTextEditor` / `MarkdownEditor` 从 `v-model:value` 改成默认 `v-model`（`modelValue` / `update:modelValue`），和 Input 族同一套。React 仍是 `value` + `onChange`。删除 `markdownModeLabels`。

`sanitizeHtml` 是白名单解析，不再是正则。粘贴进 RichTextEditor 会先消毒再写入。自定义 `engine` / `highlighter` / `renderer` / toolbar `icon` 的 HTML 是 TRUSTED。Markdown 预览允许相对路径和 `#hash`，仍拒绝 `javascript:` / `data:` / `//`。

Tab 在 CodeEditor / MarkdownEditor 里缩进；`readOnly` 时 Tab 离开。Escape 后再按 Tab 也会离开。link / image 不再调用 `window.prompt`，请传 `onRequestUrl`。

Pie 默认从 12 点钟起（`startAngle = -Math.PI / 2`）。Donut 默认 `innerRadiusRatio` 是 0.6，色板与 Pie 同一份 `--tiger-chart-*`。扇区不再是 `role="img"`。Vue 从主入口引 `PieChartProps` / `DonutChartProps`。

Radar 多系列共用第一列的角域（或 `indicators`）。负值 / 非有限不再拉进圆心。默认 padding 36。点默认 `aria-hidden`。Vue 从主入口引 `RadarChartProps`。`gradient` 写在 core。

Funnel `direction="horizontal"` 会沿 x 画。缺 label 走 locale `chart.stageName`，core 不再写 `Stage N`。Vue 从主入口引 `FunnelChartProps`。

Gauge 角度：0 = 12 点钟、顺时针。默认 `-135…135` 底开口，不再是右侧缺口的 135–405。根是 `role="meter"`，不再默认进 Tab。删未实现的 `colors`。Vue 从主入口引 `GaugeChartProps`。

Bar / Line / Area / Scatter 默认 padding 与 ChartCanvas 同一份（底/左 52）。`barRadius` 传入后不再被 `--tiger-chart-bar-radius` 盖掉。Area `gradient` 默认是 false。Scatter `datum.size` 默认仍是像素半径并 clamp 到 40；要按数据度量缩放请开 `sizeScale`。点默认不再是 `role="img"`。Vue 从主入口引 `BarChartProps` / `LineChartProps` / `AreaChartProps` / `ScatterChartProps`。`onPointClick` 不必再开 `selectable`。

ChartCanvas `responsive` 观察的是画布宿主，不是外面的 legend 壳。默认 padding 从 `24` 改成 `{ top: 24, right: 24, bottom: 52, left: 52 }`。有 `title` / `aria-label` 时 svg 是 `role="img"`。React children 可以是 `( { innerRect, width, height } ) => node`。

`useChartInteraction`：`onClick` 在点到元素时就会发，不再先看 `selectable`。取消选中时 `onClick` 仍是原始 index，`onSelectedIndexChange` / `update:selectedIndex` 才是 `null`。Vue 不再要 `emit` + `eventNames`，和 React 一样传 `onClick` / `onHover` / `onHoveredIndexChange` / `onSelectedIndexChange`。删除 hook 的 `createLegendItems` 和公开的 `localHoveredIndex` / `localSelectedIndex`。`useResponsiveChartSize` 从根入口导出。

高阶图的 legend mixin 改名 `ChartLegendToggleProps`。`ChartLegend` 组件 props 才叫 `ChartLegendProps`，必填 `items`；`position` 改成 `orientation`（`horizontal` | `vertical`）。`aria-pressed` 只表示选中。关着的 `ChartTooltip` 不再留在 DOM。删除 `defaultTooltipFormatter` / `chartInteractiveClasses` / `getChartAnimationStyle` / `getChartEntranceTransform` / `applyChartBrush` / `createChartLinkController`。

Tour `current` 是 `steps` 的原始下标。非受控关掉再开会回到 0；受控请在 `onOpenChange(false)` / `@close` 里把 `current` 归零。`closable={false}` 只藏关闭钮，Esc 和点遮罩仍关，除非再设 `keyboard={false}` / `maskClosable={false}`。`target` 可以是选择器或 `HTMLElement`，非法选择器不再抛。Finish 事件顺序是 `finish` → `close` → `open=false`。Vue 从主入口引 `TourProps`。删除 `getTourSpotlightStyle`。

Message / notification / LoadingBar 是命令式 API，不是空 `<Message />`。关闭名走 locale 字段（zh-TW 是「關閉訊息」不是「關閉消息」）。`Message.loading({ duration })` 尊重传入的 duration。Vue `MessageContainer` / `NotificationContainer` 发 `close`（`@close`），不要只绑 `:on-close`。LoadingBar 默认名是 `Loading...`；`finish` 后下一次 `start()` 不再粘上一次的 color；需要确定进度用 `set` / `inc`。根入口 `MessageProps` / `NotificationProps` 是组件字段，命令参数用 `MessageOptions` / `NotificationOptions`。

Alert 默认不再是 `role="alert"`。静态 info/success/warning 没有 live region；有内容的 `type="error"` 才是 `alert`。空 `<Alert />` 不是 live。关闭名走 `locale.alert.closeAriaLabel`（en-US `Close alert`，zh-CN `关闭提示`）。点关闭和 `duration` 只发 `onClose` / `close`（都带 Event），组件自己不 `return null`；父级卸载或 `visible={false}`。`duration` 不再要求 `closable`。有 `title` 时默认槽 / children 仍渲染。Vue 从主入口引 `AlertProps`。

Loading 全屏走 overlay-host，打开时背后 `inert`。默认名是官方 `common.loadingText`（`Loading...` / `加载中...`），不要再写 fallback `'Loading'`。区域遮罩用 children / 默认槽 + `spinning`，不要手写 `absolute inset-0`。删 Vue `disableTeleport`。dots/bars 关键帧进 Tailwind plugin，不再 `injectLoadingAnimationStyles`。Vue 从主入口引 `LoadingProps`。

Affix / BackTop / Anchor 共用 `resolveScrollRoot`。Affix `target` 不再只是字符串，也可以是节点或 getter。非法选择器不再抛，回退 window。

BackTop `duration` 不是毫秒：`0` 立刻滚到顶，正数用浏览器原生 smooth。默认 `auto` 走 viewport `placement`/`offset`（24px），不再是 window 专用的 `bottom-8 right-8`。自定义容器默认也是视口 fixed；要贴在容器里请显式 `position="sticky"` 且按钮是容器子孙。隐身时不进 Tab。默认 `aria-label` 走 `locale.backTop`。

Anchor 默认 `affix` 使用 Affix（有占位），不再给根加裸 `fixed`。默认有 ink。根是 `<nav>`，链接在 `ul > li`，当前项 `aria-current="location"`。点链接会 `onChange` 并写入 hash；`ctrl`/`meta`/`_blank` 不 preventDefault。`getContainer` 与 Affix `target` 同一套输入。删除 `AnchorClickInfo` / `AnchorChangeInfo` / `getContainerHeight`。Vue 从主入口引 `AffixProps` / `BackTopProps` / `AnchorProps` / `AnchorContextKey`。

NavigationMenu 默认不再悬停或聚焦就开层。用点击或 Enter / Space / ArrowDown；需要悬停请显式 `openOnHover`。再点同一 Trigger 会关上。不要依赖默认 `aria-label="Main"`，多个导航请各自命名。`1` 与 `'1'` 是同一项。普通面板是 `menu` / `menuitem`（箭头漫游、Tab 退出）；Mega 面板是 disclosure——无 `role="menu"`，Trigger 不挂 `aria-haspopup="menu"`，链接保留原生 anchor / button 语义与 Tab 顺序，Enter / ArrowDown 初始聚焦落在面板内第一个真实可聚焦节点。Vue 从主入口引 `NavigationMenuProps` 和 `NavigationMenuList`。

Menu 点选永远是单选：`selectedKeys` 长度 0/1，再点已选项变成 `[]`。Vue `multiple` 更名为 `openMultiple`（与 Core / React 一致），只表示可否同时打开多个 submenu，不再让初值多选、一点就塌成一项。`1` 与 `'1'` 是同一 key。

`popupPortal` 默认 `true`。popup（horizontal / collapsed vertical）也读写 `openKeys`，点 horizontal 标题会 toggle。搜索会把匹配子孙的祖先写进 `openKeys`；受控时请回写。未传 `searchPlaceholder` / `emptyText` 走 locale `common`。

垂直/inline 根不再是 `role="menu"`（是 `<nav>` + `<ul>`）；horizontal 是 `menubar`。有 `href` 的项是 `<a>`。字符串 `icon` 不再当 HTML。Vue 从主入口引 `MenuProps`。

Dropdown 默认 `trigger` 从 `hover` 改为 `click`。需要悬停打开请显式 `trigger="hover"`（仍可用键盘和点按打开）。触发器不再是带 `aria-haspopup` 的包装 div：不传 `asChild` 时自渲 `<button type="button">`，`asChild` 或唯一原生 `button`/`a` 把 ARIA 合并到那颗节点。SplitButton / DataExport 已走 `asChild`。

Tooltip 默认 hover 同时响应 focus 和 click。`aria-describedby` 只在打开时写在焦点节点上。

Popconfirm 默认文案走 locale（en-US `OK` / `Cancel` / `Are you sure you want to continue?`），不再写死简体。打开后焦点进 Cancel。OK/Cancel 是 Button。`onConfirm` 返回 Promise 时 pending 不关层。

SplitButton 根不再是 ButtonGroup；不要把它塞进 ButtonGroup。chevron 默认名走 `locale.common.moreOptionsText`。Vue `type` / `htmlType` 写到主按钮。无菜单时不渲染 chevron。

ContextMenu 触发面进 Tab（自渲 button，或 asChild 合并到子控件）。点 Sub 标题会打开子菜单。

Tree 的 `1` 与 `'1'` 是同一 key。`filterValue` 会摘掉不匹配的节点（不是整棵高亮）；内置搜索与 `filterValue` 共用 `searchValue` / `onSearch`。`loadData` 必须返回新 children，不要写 `node.children =`；受控树听 `onTreeDataChange` / `update:treeData`。`onCheck` 第一参和 `checkedNodes` 是同一批 strategy 过滤后的 key，没有 `checkedNodesPositions`。`onDrop` 现在是 `{ dragKey, dropKey, dropPosition, treeData }`；不绑的话非受控树会自己重排。默认 `aria-label` 走 locale（「树」/「樹」），有 `aria-labelledby` 时不要再写 label。`height` 只收 px 数字。`showIcon` 只控制 `node.icon`，展开三角一直在。Vue 从主入口引 `TreeProps` 才是组件 props。

DataExport 增加 `csv`。`fileName="report.xlsx"` 不再变成 `report.xlsx.xlsx`。只有 `render`、记录上没有对应字段的列默认不导出；要跳过隐藏列传 `hiddenColumnKeys`。多格式触发器的 `aria-haspopup` / `aria-expanded` 在那颗 button 上，不要再给可见按钮另写一套不含该文本的 `aria-label`。Vue 主入口导出 `DataExportProps`。

VirtualTable 选择按 `rowKey`（默认 `id`），不要再用窗口下标 `0` 当选中。点行即选，没有 checkbox 列。列虚拟化必须数字 `width` 且无固定列。删除 React `renderCell`，用 `column.render`。命令式滚动用 `scrollToIndex`。Vue 主入口导出 `VirtualTableProps`。

Table 行身份是 `rowKey`（及 `rowSelection.getRowKey`），缺键时用 **dataSource 下标**，不要再当页内 `0,1,…`。`onCellChange` / `onRowClick` / `column.render` / `editableCells` 都是这份下标。`editableCells` 从 `Map<string, Set<number>>` 改成 `{ [columnKey]: number[] }`。

`pagination.total: 0` 不再被当成「没传」。remote 默认不跑本地 filter/sort/group（要当前页再筛设 `pagination.localProcessing`）。省略 `pagination` 仍默认开（`pageSize` 10），关掉请 `false`；传入的分页对象与默认浅合并。`autoVirtual` 默认 `false`。

Table `exportable` 只出 CSV。删除 `exportFormat: 'excel'` 和 HTML 假 `.xls`；真 xlsx 用 DataExport。CSV 带 BOM、CRLF。Vue 主入口导出 `TableProps`。

VirtualList / Table / VirtualTable 行窗口现在是同一份 exclusive 算术：默认 overscan 下可见条数比旧的 VirtualList/Table 少（不再 `2 * overscan` 后再 inclusive 多渲一行）。`height` 只收 px。命令式滚动用 `scrollToIndex` / `scrollToOffset`，不要再找 `firstElementChild` 写 `scrollTop` 再 `dispatchEvent('scroll')`。嵌在 Tree/List 里的 VirtualList 请传 `role="none"`。删除类型 `VirtualListItemSize`。Vue 主入口导出 `VirtualListProps`。

InfiniteScroll 必须把滚动盒定高（`height` 或 class），否则会一次拉完或拉不动。`onLoadMore` / `@load-more` 必须同步把 `loading` 置 true。`threshold` 是像素 rootMargin，不是 IO 相交比例。横向 sentinel 不再是 0×0。`inverse` 的结束文案在内容前。Vue 主入口导出 `InfiniteScrollProps`。

Upload 不传 `action` 也不传 `customRequest` 时文件停在 `ready`，不再标 `success`。`autoUpload={false}` 用 ref / expose 的 `submit()`。React `onChange` 仍是 `(file, fileList)`，FormItem 写入的是第二参列表。`listType="picture"` 现在是带缩略图的文本行。隐藏 file input 改 `sr-only`，不要再给它 `name`。

Transfer 省略 `value` / `targetKeys` 时移动会改两栏。`1` 与 `'1'` 是同一 key。面板不再是 `listbox`/`option`。React `onChange` 第一参仍是目标键数组。Vue 主入口导出 `TransferProps`。

CropUpload 确认结果带 `file`（原文件名）。触发器是 `<label>` 不是 `div role=button`。自定义 trigger 不要再包一层 button。删除 example 站 `.tiger-crop-upload-modal` 覆写。

Mentions 省略 `value` / `modelValue` 是非受控（不要再默认 `''`）；空正文才是 `''`。插入格式是 `prefix + option.value + 空格`，过滤同时匹配 `label` 和 `value`。新增 `defaultValue` / `open` / `onSearch` / `loading` / `filterOption` / `status`。弹层走 overlay-host。删除 `--tiger-mentions-*` 和 `getMentionsInputClasses`。Vue 导出 `MentionsProps` 与 `MentionOption`。

MaskInput `v-model` 仍是 raw；`disabled` 时 hidden 不再提交。Clear 与 error 同时存在。自定义 token 的 `/g` 不再跳字。

InputOTP 默认一个 Tab 停（roving）。多字只在第一格或 autofill 时整段覆盖。`pattern` 会改 `inputMode`。

TagsInput 关闭钮不进 Tab。被拒的 pending 留在输入框。多值粘贴会先带上正在打的字。`name` 改为每个 tag 一个 hidden（`FormData.getAll`）。

TimePicker 列点只改面板草稿，Footer OK 才写入；Escape / 点外面丢草稿。`Now` 立即提交当前时刻。空单选是 `null`，空 range 也是 `null`（不要再用 `[null, null]` 当空）。存储值永远是 24 小时 `'HH:mm'` / `'HH:mm:ss'`（由 `showSeconds` 决定）；`format="12"` 只影响显示和键入解析。`locale` 只收官方 locale 对象，不要传 `'zh-CN'`。新增 `open` / `defaultOpen` / `onOpenChange`（Vue `v-model:open`）、`disabledTime`、`status`、`placement` / `offset` / `dropdownClassName` / `getPopupContainer`。输入框可按当前 `format` 键入；`readonly` 才禁止打开。小屏是原生 `<select>`，不再同时挂桌面列。删除 `getTimePickerInputClasses` / `getTimePickerIconButtonClasses` / `timePickerClearButtonClasses` / `timePickerPanelContentClasses` / `timePickerDesktopPanelContentClasses` / `timePickerMobileWheelClasses` / `timePickerMobileWheelSelectClasses` / `timePickerInputWrapperClasses`（chrome 走 Input helpers）。Vue 主入口导出 `TimePickerProps`。React `forwardRef` 接到 input。

Cascader 未选是 `undefined`（不要再用 `[]` 当空）。Clear 发出 `undefined`。新增 `defaultValue` / `open` / `defaultOpen` / `onOpenChange`（Vue `v-model:open`）和 `loadData`。打开不再清空 `defaultSearchValue`。trigger 不再是 native `button`，而是 `role="combobox"`；搜索时 combobox 是输入框。列模式只有当前列是 `listbox`。空态走 `empty.noResults`，placeholder 走 `select.placeholder`。删除假 token `--tiger-cascader-*`。Vue 主入口导出 `CascaderProps` 与 `CascaderOption`。

TreeSelect 未选是 `undefined`（多选 `[]`），`''` / `0` 是合法 key。新增 `defaultValue` / `open` / `expandedKeys` / `loadData`。下拉是 `role="tree"`，不是扁平 listbox。多选接 Tree 的 checkbox + `checkStrictly`（默认 true）/ `checkStrategy`。空态走 `empty.noResults`。删除假 token `--tiger-treeselect-*` 以及 `flattenTreeSelectNodes` / `filterTreeSelectNodes` / `findTreeSelectNode` / `getAllTreeSelectKeys`（改用 `tree-utils`）。Vue 主入口导出 `TreeSelectProps` 与 `TreeSelectValue`。

AutoComplete 的 `value` / `modelValue` 只表示已提交值，输入框走 `searchValue`。打字不再每键 `onChange` / `update:modelValue`。未选是 `undefined`（不要再用 `''` 当空）；`''` 是合法已选值。Clear 发出 `undefined`。新增 `defaultValue` / `open` / `defaultOpen` / `onOpenChange`（Vue `v-model:open`）。`defaultActiveFirstOption` 默认 true 时 Enter 选高亮项，自由文本用 blur 提交或关掉该 prop。空态走 `empty.noResults`。删除假 token `--tiger-autocomplete-*`。Vue 主入口导出 `AutoCompleteProps` 与 `AutoCompleteOption`。

Select 未选是 `undefined`（多选 `[]`），`''` 是合法选项值。React `onChange` 单选 Clear 第一参是 `undefined`，不要 `next ?? ''`。新增 `defaultValue` / `open` / `defaultOpen` / `onOpenChange`（Vue `v-model:open`）。搜索输入即时更新，`onSearchChange` 才 debounce；React 即时通道是 `onSearchValueChange`。trigger 不再是 native `button`，而是 `role="combobox"`；搜索时 combobox 是输入框。选项不再抢焦点（`aria-activedescendant`）。删除假 token `--tiger-select-*`。`listHeight` 是面板内容区高度。Vue 主入口导出 `SelectProps`。

Input React 支持 `readOnly`（与 `readonly` 同一属性）。Input 的 clear / 密码按钮进 Tab，文案走 `locale.input`。InputGroup 没有可访问名时不再写 `role="group"`。删除 InputGroupAddon 的 `type` / `addonType`（从未改视觉）。InputNumber `parser` 可返回 `null`，`NaN` 当空；`controlsPosition="right"` 是阅读方向的尾侧。React InputNumber `onChange` 仍是 `(value: number | null)`。Textarea 新增 `status` / `errorMessage`。

Splitter 删除公开类型 `SplitterPaneConfig`（组件从未读取，也没有 `Splitter.Pane` / 折叠）。`sizes` 按值受控：父级回写才改比例，仅数组身份变化不会重置拖拽。拿掉 `sizes` 后停在最后比例，不会均分。百分比随容器重算。gutter 需要可读名（locale 默认「Resize panes {index}」）。水平拖拽在 `dir=rtl` 下跟着指针。

Resizable 新增受控 `width` / `height`。`left` / `top` 手柄会移动原点。`lockAspectRatio` 时上下手柄也会改宽度。`axis="horizontal"` 不再渲染 `top`/`bottom`。角手柄不进 Tab，只给指针用。默认名走 `locale.resizable.handleAriaLabel`。Vue 的内部宽高覆盖用户 `style.width` / `style.height`。

Carousel 默认不再是名为 “Image carousel” / “图片轮播” 的 `region`。需要 landmark 时传 `aria-label` / `aria-labelledby` 或 `labels.ariaLabel`。`aria-roledescription` 走 locale。圆点改为 `role="tab"`，测请用 `getByRole('tab')` / `aria-selected`，不要再找 `tablist button` + `aria-current`。手势是 `pointer*`，不再听 `touch*`。`infinite` 循环不再把轨道从末张滑回开头。Vue 类型名是 `CarouselProps` / `CarouselMethods`（`VueCarouselProps` 仍是别名）。

List `bordered` 改为外框布尔（默认 `false`），项间线只走 `split`（默认 `true`）。删除 `'none' | 'divided' | 'bordered'` 和 `ListBorderStyle`。`bordered="divided"` 改成不传或 `split`；`bordered="none"` 改成 `bordered={false}`。`pagination.current` / `pageSize` 只要传入就是受控。拖拽下标是数据源下标，行上不再 HTML5 `draggable`（手柄 + `useDrag`）。loading 不再卸 listitem。

Descriptions / Masonry / List 网格的断点对象跟**容器宽**和 `--tiger-breakpoint-*`（`xs`…`2xl`）。删除 `xxl` / `xxxl`。竖向 Descriptions 也按 `column`/`span` 排格。

ScrollArea 的 `className` / 高度约束打在视口上；不溢出时视口不进 Tab。横轴阴影/拇指用逻辑边。`direction="both"` 不再强制 `min-w-max`。

PrintLayout `pageSize` 写入 `@page size`。删除 `custom` 枚举（改 `pageWidth`/`pageHeight`）。页眉页脚在屏幕上可见并随打印重复。`PrintPageBreak` 打印时不再 `display:none`。删除假 token `--tiger-print-ink`。`ref.print()` 只打这一份。

Layout 默认不再写 `min-h-screen`。有 Sidebar 直子时根是横排；标准壳是外层列、内层再一个 Layout 包 Sidebar + Content，不要再手写一层 `flex`。全屏壳用 `fullHeight`。Content 默认仍是 `<main>`，一页多个预览请 `as="div"`。Header / Footer 未传 `height` 不再写 inline（Footer 也不再写 `height: auto`）。`collapsedWidth="0px"` 的 Sidebar 会 `inert`。数字 `gutter={n}` 只开横缝；双轴传 `[h, v]`。Col 传 `flex` 不必再 `span={0}`；`span={0}` 改为隐藏。删除 `getGutterStyles` / `getColGutterClasses` / `rowGutterClasses` / `colGutterClasses`。Container `maxWidth="full"` 是 `max-width: 100%`，与 `false`（无 max-width）不同。

Tag 不再是 live region（无默认 `role="status"`）。点关闭只发 `onClose` / `close`，组件不会自己 `return null`；从列表删或设 `visible={false}`。关闭钮名走 locale `status.tagCloseAriaLabel`，不是写死 `Close tag`。新增 `pill`。

Badge 默认不是 `role="status"`。`type="number"` 只接受有限数字或十进制串（`content="NEW"` 请设 `type="text"`）。`type="text"` 不被 `max` 封顶。叠放必须 `standalone={false}`，并把计数写进宿主可访问名。`position` 的 left/right 跟阅读方向。删除 `formatBadgeContent` / `shouldHideBadge`，改用 `resolveBadgeContent`。

Avatar 图片名落在 `img alt`（可用 `text`）。`src` 变化会重试。组 `max` 只计 Avatar 子节点，overflow 额外一槽。假 token `--tiger-avatar-*` 改为 `--tiger-surface-muted` 等 canonical 名。

Image 默认 `preview=true` 时宿主是 `<button>`，不再是 `div role=button`。预览名走 `locale.image.previewAriaLabel`；开启 preview 时内层 img `alt=""`。React `ref` 指向 `<img>`；`onLoad` / `onError` / `srcSet` 不再落在包装节点。`previewTrigger="hover"` 仍可键盘聚焦出浮层、点击进全屏。`registerImageGroupItem` 改为 `{ id, src, alt? }`，按实例注销，不再按 URL `indexOf`。`getImageGroupClasses` 合并自定义 class，不再替换基类。

ImagePreview 与 ImageViewer 收成**一套**全屏 dialog（overlay-host、滚锁、焦点陷阱、Escape 栈）。公开名仍两个：`ImageViewer` 是同一实现的配置别名，`minZoom`/`maxZoom` 映射到 `minScale`/`maxScale`。导航改为到头 disable，不再 `% length` 循环。`images` 为 `string | { src, alt? }`；空列表会 emit 关闭。默认缩放范围统一为 0.25–5。删除 `ImagePreviewToolbarAction` 与 `clampZoom`。文案走 `locale.imageViewer`（含 `previewImageAriaLabel`），不再写死 `Preview image n` / `Image n`。

ImageCompare 滑块名走 `locale.imageCompare.ariaLabel`。删除 `DEFAULT_IMAGE_COMPARE_ARIA_LABEL` 与 `--tiger-image-compare-position`。空 `ariaLabel` 不再回落成英文；有 `aria-labelledby` 时不写默认 `aria-label`。水平模式从 inline-start 裁切（RTL 下 ArrowRight 减少）。拖拽只绑 `pointer*`。

ImageCropper 坏图进入错误态，不再无限转圈。显示用的 `<img>` 不再写死 CORS。`getCropResult()` 在未 ready / canvas 失败时 reject。删除假 token `--tiger-image-cropper-*`。缩放柄默认不进 Tab。产出仍是 `getCropResult()`，不是 `value`。Vue 导出 `ImageCropperRef`。

Marquee 默认不再是名为 “Scrolling content” 的 `region`。需要 landmark 时传 `ariaLabel` / `aria-label` / `aria-labelledby`。`repeat={0}` 现在是静态一份，不再回落到 2。`pauseOnHover={false}` 不再关掉焦点暂停（用 `pauseOnFocus={false}`）。删除 `DEFAULT_MARQUEE_ARIA_LABEL`，文案在 `enUS.marquee.ariaLabel` / `getMarqueeLabels`。纵向不要再靠外挂 `h-*` 才能像跑马灯。

Text `align` 改为逻辑值：`start` / `center` / `end` / `justify`。运行时仍接受 `left`/`right` 并映射到 `start`/`end`。

Link `disabled` 不再拆掉 `href`（仍是 `role=link`）。`underline` 默认在静止态显示，不再只在 hover。`target="_blank"` 会把 `noopener noreferrer` 并入已有 `rel`。

Button `loading` 不再设置原生 `disabled`。加载中仍可聚焦、读屏能听到 `aria-busy`；click / Enter / Space 继续被吞掉，不会提交。真正禁用只走 `disabled`。

`htmlType` 与原生 `type` 是同一属性：`htmlType ?? type ?? 'button'`。Vue `<Button type="submit">` 现在会提交表单。

ButtonGroup 直子必须是 Button；组和 Button 之间不能插 Tooltip/`span`。需要 `aria-label` 或 `aria-labelledby`。

拖拽原语收成两份，产品必须走它们：

- `createDocumentDragSession` 只绑 `pointermove` / `pointerup` / `pointercancel` + Escape。`DocumentDragSessionEvent.event` 是原始 `Event`（pointer 或 keyboard），带 `cancelled`。Splitter / Resizable / ScrollArea / Modal 已迁走，不要再抄 `document mousemove`。
- 列表重排走 `createListReorderController` / `useDrag`。`DragConfig` 删除未实现的 `ghostClass` / `scrollSpeed` / `scrollMargin`。`direction: 'both'` 不再默认 `lockAxis: 'y'`。`moveItemBetweenContainers` 越界返回 `null`，不再搬走 `sourceItems[0]`。`DragDropEvent` 增加 `overItem`。已删除 `applyFileDragReorder`（改用 `reorderSequence`）。项绑定不再写 `role="listitem"` / `aria-grabbed` / `aria-dropeffect`；class 只追加。子路径 `@expcat/tigercat-react/useDrag` 与 `@expcat/tigercat-vue/useDrag`。

Locale / i18n 系统改为只读官方 locale 对象。需要处理的路径：

- 不要再从 `@expcat/tigercat-core` 导入 `DEFAULT_*_LABELS` / `ZH_CN_*_LABELS`。缺省文案读 `enUS.<section>`，中文读 `zhCN.<section>`。
- `get*Labels({ locale: 'zh-CN' })`（只有语言码、没有对应段）现在回落 **en-US**，不再猜简体。传入 `zhCN` / `zhTW` 等完整对象。
- `getTimePickerLabels('es-ES')` 不再按语言码查第三张表。传入 `esES` 或带 `timePicker` 段的对象。
- `defineLocale` 只给应用 overlay：省略的键填成英文。内置包已是完整对象，不要再用来「补全」官方语言。

Overlay 默认 portal 目标链改为最近 overlay-host → ConfigProvider 根 → `document.body`。测试或 CSS 不要再假设浮层一定是 `document.body` 的直接子节点。已删除无人调用的 `applyFloatingStyles`；定位走 overlay adapter。

React `useControlledState` 只接受 options 对象，不再是位置参数：

```diff
- const [value, setValue] = useControlledState(controlledValue, defaultValue, onChange)
+ const [value, setValue] = useControlledState({
+   value: controlledValue,
+   defaultValue,
+   onChange,
+   postState // optional clamp/normalize
+ })
```

- `undefined` 非受控，`null` / `0` / `false` / `''` 是合法受控空值。
- 同值 setter 不 `setState`、不调 `onChange`。
- 父级把 `value` 从有改成省略时，显示最后一次受控值，不是 `defaultValue`。
- 组件 `onChange` 形状是 `(value, ...args)` 时交给 hook，不要 `setX` 后再发一次。
- `T` 不能是函数（函数参数一律当 updater）。

Vue 没有这份 hook；`modelValue` 默认必须是 `undefined`（禁止 `null`），省略才是非受控。

Form 引擎收成一份 `createFormEngine` / `useFormController`。需要处理的路径：

- React `<Form>` 不再默认 `model={}`（每次 render 新对象）。省略 `model` 时内部持有值；受控时请传 `onChange`（或 `controller`）。
- Vue Form 仍写入传入的 reactive `model`，并额外 `emit('update:model')`。可用 `v-model:model`。
- `useFormController` 的返回值可以传给 `<Form controller={ctrl}>`；`resetFields` 即 `ctrl.reset()`。嵌套名 `'user.email'` 走 `setValueByPath`，不再写成顶层怪键。
- FormItem **接管**显示：不必再给 Input 绑 `value`/`v-model`。Clear 也走同一条变更。
- `labelPosition` 默认改为 `'left'`（label 在字段前）。以前默认 `'right'` 实际也是 label 在左、文字右对齐；现在 `'right'` 会把 label 放到字段右侧。`FormLabelAlign` 去掉 `'top'`（堆叠用 `labelPosition="top"`）。
- 删除从未实现的 `dynamicFields`。`fieldDependencies` 可传普通对象，不必 `new Map`。
- 校验文案只读 locale 对象的 `formValidation` 段。`ConfigProvider locale={{ locale: 'zh-CN' }}` 不再灌简体，请传 `zhCN` / `zhTW`。
- 防抖校验被 `cancel()` 时 pending Promise **reject**（`FormValidationCancelledError`），不再当成 valid。
- `showMessage={false}` / `inlineMessage={false}` 不再把错误交给 Input extras；只留 `aria-invalid`。

## v2.1.2

v2.1.2 是相对 v2.1.1 的 patch。**没有 breaking change，组件用户无需迁移步骤。**
本版本为 ColorPicker / Select / RichTextEditor / MarkdownEditor 增补可选 `labels` 与 locale 键，默认英文行为不变。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v212)。

## v2.1.1

v2.1.1 是相对 v2.1.0 的 patch。**没有 breaking change，组件用户无需迁移步骤。**
本版本是 v2.1.0 之后的审查修复补丁（暗色 chrome、受控绑定、overlay 视口、无障碍/行为修复）。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v211)。

## v2.1.0

v2.1.0 是相对 v2.0.19 的 minor 发布。**没有 breaking change，组件用户无需迁移步骤。** `@expcat/tigercat-core` / `-vue` / `-react` / `-cli` / `-mcp` 的既有公开 API 保持向后兼容。

本版本只增加可选能力（Roadmap 批次 1–5）：

- 新组件：InputOTP、TagsInput、MaskInput、ScrollArea、Masonry、AspectRatio、ContextMenu、NavigationMenu、PageHeader、Kbd、Highlight、SplitButton、Marquee、ImageCompare、LoadingBar（及对应子组件入口）。
- 既有组件增强：Cascader / TreeSelect 新增可选 `virtual`（默认 `false`），默认非虚拟渲染不变。

未使用这些新组件或未打开虚拟化的现有代码不需要改动。完整条目见 [CHANGELOG.md](../CHANGELOG.md#v210)。

## v2.0.19

补记条目：v2.0.19 是 patch 号，但 `@expcat/tigercat-mcp` 有两处需要用户处理的行为变化。**只影响直接使用 MCP 包的项目**；`@expcat/tigercat-core` / `-vue` / `-react` / `-cli` 的公开 API 无变化，组件用户无需任何改动。

### `@expcat/tigercat-mcp` 无参调用默认改为远程

此前无参调用会从当前工作目录向上查找 Tigercat 仓库根，读本地 `skills/`；现在默认从 GitHub Pages（`https://expcat.github.io/Tigercat/mcp/`）拉取。内部辅助 `findTigercatRoot` 已移除，不再有「自动发现仓库根」的行为。

受影响的是把 MCP 当库调用、且依赖自动发现本地 skills 的代码 —— 它现在会改走网络，在离线或 CI 沙箱中会失败：

```ts
// v2.0.19 前：在仓库内无参调用会自动找到仓库根并读本地 skills
await loadSkillIndex()
await diagnoseTigercatMcp()

// v2.0.19 起：需要显式传入仓库根才走本地
await loadSkillIndex(repoRoot) // 等价于 { root: repoRoot }
await diagnoseTigercatMcp({ root: repoRoot })
```

命令行同理：仓库开发与离线场景显式传 `--root`，镜像站用 `--base-url` 或环境变量 `TIGERCAT_MCP_BASE_URL`。

```bash
npx tigercat-mcp --root /path/to/Tigercat
```

### MCP 工具响应结构改为指针 + 小节

`routeTigercatTask` 现在内联并去重 sources，长引用通过 `createReferencePointer` 以会话级背景文档的指针形式返回，而不再内联全文；引用可按 markdown 小节抽取。响应体积显著下降，但**解析响应结构的消费方需要适配**：不能再假设引用正文一定内联在工具返回里，需按指针取背景文档。仅通过 MCP 客户端把结果交给 LLM 消费的用法不受影响。

## v2.0.0

v2.0.0 正式版（与 v2.0.0-rc.2 公开 API 一致）。从 v1.x 升级请按本条目执行：core / React / Vue 发布面已切换为 ESM-only；React / Vue component 子路径已收敛为 PascalCase 显式 exports；tree-shaking 副作用声明、deprecated / compat API、legacy token / icon path 兼容层、示例与 references 均已按下列迁移路径收口。依赖 CommonJS `require()` 加载 Tigercat 包或 core 子路径的项目需要改用 ESM `import`。

### 锚点浮层 DOM 挂载层级

Select、DatePicker、Dropdown、Tooltip 等锚点浮层现在默认挂载到最近的 Modal/Drawer layer host；不在 overlay layer 中时挂载到 `document.body`。因此浮层不会参与 Modal/Drawer 内容区布局，也不会被内容区的 `overflow` 裁剪。嵌套 Modal/Drawer、自定义 `zIndex`、滚动和视口边缘碰撞由组件库自动处理，不需要业务侧追加 `overflow: visible`、提高局部 `z-index` 或判断 Modal 上下文。

如果测试或业务 CSS 曾依赖“浮层是触发器 DOM 子节点”，请改为使用组件公开的 ARIA/`data-tiger-*` 标识或从 `document.body` 查询；不要用父子选择器控制浮层。Dropdown `portal={false}` / `:portal="false"` 与 Menu `popupPortal={false}` / `:popup-portal="false"` 仍保留原有就地挂载语义，但定位与 dismiss 仍由同一基础设施执行。表单组件不新增 `portal` 属性。

旧组件私有定位工具 `positionMentionsDropdown`、`PositionMentionsDropdownOptions` 与 `getSubmenuPopupZIndex` 已删除。应用不应直接调用这些工具；请使用 Mentions/Menu 组件，由统一浮层层负责定位与层级。

### React / Vue component 子路径改为显式 PascalCase

React / Vue 根入口 named exports 保持可用：

```ts
import { Button } from '@expcat/tigercat-react'
```

但生产应用中推荐组件 value imports 使用 PascalCase 子路径，让 bundler 更容易在路由或交互边界拆包：

```diff
- import { Button, DatePicker } from '@expcat/tigercat-react'
+ import { Button } from '@expcat/tigercat-react/Button'
+ import { DatePicker } from '@expcat/tigercat-react/DatePicker'
```

```diff
- import { Button, DatePicker } from '@expcat/tigercat-vue'
+ import { Button } from '@expcat/tigercat-vue/Button'
+ import { DatePicker } from '@expcat/tigercat-vue/DatePicker'
```

hooks/composables、`Message` / `notification` 命令式 API、共享类型和 core 工具仍可从根入口或 `@expcat/tigercat-core` 导入。

组件子路径现在只声明 PascalCase 入口；如果项目曾借助旧通配 exports 导入非 PascalCase 路径，请改为组件名路径：

```diff
- import { Button } from '@expcat/tigercat-react/button'
+ import { Button } from '@expcat/tigercat-react/Button'
```

### Basic / Layout 轻量组件类型别名合并

core 不再导出等同 shared contracts 的轻量组件类型别名：

- `SpaceDirection` / `SpaceAlign` → `BaseLayoutProps['direction']` / `BaseLayoutProps['align']`
- `CardDirection` → `BaseLayoutProps['direction']`
- `StatisticSize` / `DescriptionsSize` / `ListSize` → `ComponentSize`

```diff
- import type { SpaceDirection, StatisticSize } from '@expcat/tigercat-core'
+ import type { BaseLayoutProps, ComponentSize } from '@expcat/tigercat-core'

- const direction: SpaceDirection = 'horizontal'
- const size: StatisticSize = 'md'
+ const direction: BaseLayoutProps['direction'] = 'horizontal'
+ const size: ComponentSize = 'md'
```

`ButtonSize`、`AvatarSize`、`TextSize` 和 `SkeletonShape` 仍保留，因为它们不是 `ComponentSize` / `BaseLayoutProps` 的简单重复。

### Form primitives 受控模型与尺寸类型收敛

core 不再导出等同 `ComponentSize` 的表单基础组件尺寸别名：

- `InputSize` / `TextareaSize`
- `CheckboxSize` / `RadioSize` / `SwitchSize`
- `SliderSize` / `SegmentedSize` / `StepperSize` / `ColorSwatchSize`

请直接使用 `ComponentSize`：

```diff
- import type { InputSize, SwitchSize } from '@expcat/tigercat-core'
+ import type { ComponentSize } from '@expcat/tigercat-core'

- const size: InputSize = 'md'
+ const size: ComponentSize = 'md'
```

Vue Checkbox、Radio、Switch 的单体受控状态改为默认 `v-model`；`defaultChecked` / `update:checked` / `v-model:checked` 不再保留：

```diff
- <Switch v-model:checked="enabled" />
- <Radio value="agree" v-model:checked="agreed" />
- <Checkbox :default-checked="true" />
+ <Switch v-model="enabled" />
+ <Radio value="agree" v-model="agreed" />
+ <Checkbox :default-value="true" />
```

Vue RadioGroup 也从 `v-model:value` 收敛为默认 `v-model`。`Radio` 的 `value` 仍表示选项值，不表示单体 checked 状态：

```diff
- <RadioGroup v-model:value="choice">
+ <RadioGroup v-model="choice">
    <Radio value="a">A</Radio>
    <Radio value="b">B</Radio>
  </RadioGroup>
```

React Checkbox、Radio、Switch 保持 React 惯用的 `checked` / `defaultChecked` / `onChange`。

### Form composite selectors 搜索、空态与尺寸类型收敛

core 不再导出等同 `ComponentSize` 的表单复合组件尺寸别名：

- `SelectSize` / `TreeSelectSize` / `CascaderSize` / `AutoCompleteSize`
- `DatePickerSize` / `TimePickerSize` / `TransferSize` / `ColorPickerSize`
- `InputGroupSize` / `FormSize`

请直接使用 `ComponentSize`：

```diff
- import type { SelectSize, FormSize } from '@expcat/tigercat-core'
+ import type { ComponentSize } from '@expcat/tigercat-core'

- const selectSize: SelectSize = 'md'
+ const selectSize: ComponentSize = 'md'
```

DatePicker / TimePicker 只保留一个 public model surface。此前区分 single / range 的 public aliases 已删除：

```diff
- import type { DatePickerSingleValue, TimePickerRangeValue } from '@expcat/tigercat-core'
+ import type { DatePickerModelValue, TimePickerModelValue } from '@expcat/tigercat-core'
```

Select、TreeSelect、Cascader、AutoComplete、Transfer 的搜索受控量统一为 `searchValue` / `defaultSearchValue`。React 回调统一为 `onSearchChange`：

```diff
- <Select showSearch onSearch={setSearch} noOptionsText="No matches" />
+ <Select searchable onSearchChange={setSearch} emptyText="No matches" />
```

```diff
- <Transfer showSearch onSearch={(side, value) => setSearch(side, value)} notFoundText="No data" />
+ <Transfer
+   searchable
+   searchValue={{ source: sourceSearch, target: targetSearch }}
+   onSearchChange={(next) => setSearch(next)}
+   emptyText="No data"
+ />
```

Vue 对应使用 `v-model:search-value` / `search-change`，空态文案统一为 `empty-text`：

```diff
- <TreeSelect show-search @search="setSearch" not-found-text="No matches" />
+ <TreeSelect searchable @search-change="setSearch" empty-text="No matches" />
```

```diff
- <AutoComplete v-model="value" @search="setSearch" not-found-text="No results" />
+ <AutoComplete v-model="value" v-model:search-value="search" empty-text="No results" />
```

未显式传入 `emptyText` / `empty-text` 时，空态文案继续按组件 locale、ConfigProvider locale 和英文默认值解析。旧 `notFoundText`、`noOptionsText`、`noDataText` 不再保留。

Upload 的上传队列、分片和断点续传 helper 已从内部 `upload-utils` 拆入 `upload-queue-utils`。根入口 named exports 保持可用；仅需要选择、拖拽、文件状态或样式 helper 的场景不会再因为基础 Upload helper 拉入队列 / 分片逻辑：

```diff
- import { getUploadItemStatusClasses, runUploadQueue } from '@expcat/tigercat-core'
+ import { getUploadItemStatusClasses } from '@expcat/tigercat-core'
+ import { runUploadQueue } from '@expcat/tigercat-core'
```

### Navigation 受控回调与子组件子路径收敛

ScrollSpy 的 active key 受控出口使用 `onActiveKeyChange`，不再用通用 `onChange`（Tabs 保持 `onChange`，见开头改名表）：

```diff
- <ScrollSpy activeKey={section} onChange={setSection} items={items} />
+ <ScrollSpy activeKey={section} onActiveKeyChange={setSection} items={items} />
```

Menu 搜索回调与 Form composite search API 一致，React 使用 `onSearchChange`：

```diff
- <Menu searchable searchValue={query} onSearch={setQuery} items={items} />
+ <Menu searchable searchValue={query} onSearchChange={setQuery} items={items} />
```

Menu / Tree 的受控 key 状态使用专门的 key-change 回调；原来的交互事件仍保留，用于读取节点、是否展开、选中原因等上下文：

```diff
  <Menu
    selectedKeys={selectedKeys}
    openKeys={openKeys}
-   onSelect={(key) => setSelectedKeys([key])}
-   onOpenChange={(_, info) => setOpenKeys(info.openKeys)}
+   onSelectedKeysChange={setSelectedKeys}
+   onOpenKeysChange={setOpenKeys}
  />
```

```diff
  <Tree
    expandedKeys={expandedKeys}
    selectedKeys={selectedKeys}
    checkedKeys={checkedKeys}
-   onExpand={setExpandedKeys}
-   onSelect={setSelectedKeys}
-   onCheck={setCheckedKeys}
+   onExpandedKeysChange={setExpandedKeys}
+   onSelectedKeysChange={setSelectedKeys}
+   onCheckedKeysChange={setCheckedKeys}
  />
```

Vue 端继续使用框架惯用的 `update:*` / `v-model:*` 与 kebab-case 事件，例如 `v-model:active-key`、`v-model:selected-keys`、`v-model:open-keys`、`v-model:expanded-keys`。

Navigation 子组件的 PascalCase package subpath 保持可用，但现在直接指向父组件产物，避免发布包为子组件 shim 生成额外入口：

```ts
import { MenuItem } from '@expcat/tigercat-react/MenuItem'
import { TabPane } from '@expcat/tigercat-vue/TabPane'
```

源码级深路径（如 `packages/react/src/components/MenuItem`）不再保留；库内部或源码级集成应从父组件文件导入。

Core `TabsProps` 与 Vue Tabs 删除 `reorderable`：该 prop 从未生效（全仓没有实现、事件或消费者），移除即可，无需替代写法。Vue Tabs 关闭当前页签且存在下一可用页签时，与 React 同契约：先发 `update:activeKey` / `change`（受控只提议，不自行改 prop；非受控同时更新内部值），`edit` 仍在其后，焦点在实际 DOM 更新后落到下一页签。方向键 / Home / End 只遍历可见页签；独立 sr-only 关闭按钮保留动作但 `tabindex="-1"`，不再占据 1×1 的 Tab 停点。

### Pagination 页容量事件与 simple 样式 helpers 收敛

Pagination 页容量变更只通过 React `onPageSizeChange` / Vue `page-size-change` 通知，并携带调整后的页码；即使当前页因总页数减少而被收敛，也不再额外触发页面导航 `onChange` / `change`。若业务侧此前依赖 `onChange` / `change` 同步感知页容量变更，请改为监听页容量事件。

core 已移除仅供旧 Table/List 简易分页拼装的 `getSimplePaginationContainerClasses`、`getSimplePaginationTotalClasses`、`getSimplePaginationControlsClasses`、`getSimplePaginationSelectClasses`、`getSimplePaginationButtonClasses`、`getSimplePaginationPageIndicatorClasses` 与 `getSimplePaginationButtonsWrapperClasses`。业务代码请直接渲染 React/Vue `Pagination`；确需自定义分页样式时，改用 `getPaginationContainerClasses`、`getPaginationButtonBaseClasses`、`getPaginationEllipsisClasses`、`getTotalTextClasses` 或 `getBuiltInPaginationContainerClasses`。

### Data / Table 数据、选择与虚拟滚动入口收敛

VirtualTable 与 Table 的数据入口统一为 `dataSource`。VirtualTable 不再保留旧的 `data` / `rowHeight` / `height` 命名：

```diff
- <VirtualTable data={rows} rowHeight={40} height={320} />
+ <VirtualTable dataSource={rows} virtualItemHeight={40} virtualHeight={320} />
```

Vue 对应使用 kebab-case：

```diff
- <VirtualTable :data="rows" :row-height="40" :height="320" />
+ <VirtualTable :data-source="rows" :virtual-item-height="40" :virtual-height="320" />
```

VirtualTable 选择状态统一复用 Table 的 `rowSelection.selectedRowKeys` 模型。React 使用 `onSelectionChange(selectedKeys)` 接收选择结果：

```diff
- <VirtualTable selectable selectedKeys={selectedKeys} onSelect={(key) => setSelectedKeys([key])} />
+ <VirtualTable
+   rowSelection={{ selectedRowKeys }}
+   onSelectionChange={setSelectedKeys}
+ />
```

Vue 使用 `row-selection`，并可监听 `selection-change` 或使用 `v-model:row-selection`：

```diff
- <VirtualTable selectable :selected-keys="selectedKeys" @select="selectRow" />
+ <VirtualTable
+   :row-selection="{ selectedRowKeys }"
+   @selection-change="selectedKeys = $event"
+ />
```

Table 自动虚拟化和推荐态只保留一个阈值 `virtualThreshold`；`autoVirtualThreshold` 不再保留。`virtual=true` 仍强制启用虚拟滚动，`autoVirtual=false` 时达到阈值只暴露推荐状态：

```diff
- <Table :data-source="rows" :auto-virtual-threshold="10000" :virtual-threshold="1000" />
+ <Table :data-source="rows" :virtual-threshold="1000" />
```

core 不再导出与 Table 类型重复的泛型接口：

- `GenericTableColumn<T>` → `TableColumn<T>`
- `GenericRowSelection<T>` → `RowSelectionConfig<T>`
- `GenericExpandable<T>` → `ExpandableConfig<T>`
- `GenericTableProps<T>` → `TableProps<T>`

```diff
- import type { GenericTableProps, GenericTableColumn } from '@expcat/tigercat-core'
+ import type { TableProps, TableColumn } from '@expcat/tigercat-core'
```

### Composite / business 组件数据模型与回调收敛

Kanban 复用 TaskBoard 的卡片、列与移动事件数据模型；不再导出并行的 `Kanban*` 类型别名：

- `KanbanCard` → `TaskBoardCard`
- `KanbanColumn` → `TaskBoardColumn`
- `KanbanCardMoveEvent` → `TaskBoardCardMoveEvent`
- `KanbanColumnMoveEvent` → `TaskBoardColumnMoveEvent`

```diff
- import type { KanbanCard, KanbanColumn } from '@expcat/tigercat-core'
+ import type { TaskBoardCard, TaskBoardColumn } from '@expcat/tigercat-core'
```

`KanbanProps` 与 `KanbanSwimlane` 保留，Kanban 仍是 TaskBoard 的薄封装。

DataTableWithToolbar 的搜索 / 筛选 / 批量操作业务回调统一从 `toolbar` 配置发出，组件顶层不再保留 `onSearchChange` / `onSearch` / `onFiltersChange` / `onBulkAction`。React 把这些回调移入 `toolbar`：

```diff
  <DataTableWithToolbar
    columns={columns}
    dataSource={rows}
-   toolbar={{ searchPlaceholder: '搜索' }}
-   onSearchChange={setKeyword}
-   onSearch={runSearch}
-   onFiltersChange={setFilters}
-   onBulkAction={handleBulk}
+   toolbar={{
+     searchPlaceholder: '搜索',
+     onSearchChange: setKeyword,
+     onSearch: runSearch,
+     onFiltersChange: setFilters,
+     onBulkAction: handleBulk
+   }}
    onPageChange={handlePageChange}
    onSelectionChange={setSelectedRowKeys}
  />
```

Vue 继续使用组件事件（无需迁移）：

```vue
<DataTableWithToolbar
  :columns="columns"
  :data-source="rows"
  :toolbar="{ searchPlaceholder: '搜索' }"
  @search-change="keyword = $event"
  @search="runSearch"
  @filters-change="filters = $event"
  @bulk-action="handleBulk" />
```

`onPageChange` / `onPageSizeChange` / `onSelectionChange`（Vue `@page-change` / `@page-size-change` / `@selection-change`）等分页与表格回调仍是组件顶层 API。core composite 类型文件已按组件拆分，但公共类型导出经 `@expcat/tigercat-core` 根入口保持不变，无需调整 import 路径。

### Charts 类型拆分、datum 别名与 ChartTooltip open 收敛

Charts 类型已按职责拆分为 `chart-core`、`chart-cartesian`、`chart-radial`、`chart-visualization` 内部类型文件；公共导入路径保持不变，继续从 `@expcat/tigercat-core`、`@expcat/tigercat-react` 或 `@expcat/tigercat-vue` 导入。

core 不再导出仅重复现有数据结构的 `AreaChartDatum` / `DonutChartDatum`：

```diff
- import type { AreaChartDatum, AreaChartSeries } from '@expcat/tigercat-core'
+ import type { LineChartDatum, AreaChartSeries } from '@expcat/tigercat-core'

- const data: AreaChartDatum[] = []
+ const data: LineChartDatum[] = []
```

```diff
- import type { DonutChartDatum } from '@expcat/tigercat-core'
+ import type { PieChartDatum } from '@expcat/tigercat-core'

- const data: DonutChartDatum[] = []
+ const data: PieChartDatum[] = []
```

独立 `ChartTooltip` 使用 `open` 表示显示状态；高阶图表组件的内置 tooltip 开关仍是 `showTooltip`：

```diff
- <ChartTooltip content="Value: 42" visible={open} x={120} y={80} />
+ <ChartTooltip content="Value: 42" open={open} x={120} y={80} />
```

```diff
- <ChartTooltip content="Value: 42" :visible="open" :x="120" :y="80" />
+ <ChartTooltip content="Value: 42" :open="open" :x="120" :y="80" />
```

### Carousel 索引改为受控模型

`Carousel` 移除 `initialSlide`，改为与其他非表单受控量一致的 `currentIndex` 模型。

React:

```diff
- <Carousel initialSlide={1} />
+ <Carousel defaultCurrentIndex={1} />
```

```tsx
<Carousel currentIndex={index} onCurrentIndexChange={setIndex} />
```

Vue:

```diff
- <Carousel :initialSlide="1" />
+ <Carousel :defaultCurrentIndex="1" />
```

```vue
<Carousel v-model:current-index="index" />
```

### Feedback / overlay open 与 close lifecycle 收敛

Tooltip、Popover、Popconfirm 等 overlay 组件统一使用 `open` 命名；旧 React source hook `usePopup` 已删除，不再提供 `visible` / `defaultVisible` / `onVisibleChange` 合约。

React:

```diff
- <Tooltip visible={open} onVisibleChange={setOpen} />
+ <Tooltip open={open} onOpenChange={setOpen} />
```

Vue:

```diff
- <Tooltip v-model:visible="open" />
+ <Tooltip v-model:open="open" />
```

Drawer 关上默认会播滑出，然后 hidden 或卸载。删掉 `deferDestroyOnClose`：`destroyOnClose` 自己等关场结束再卸。

```diff
- <Drawer destroyOnClose deferDestroyOnClose onAfterClose={handleAfterClose} />
+ <Drawer destroyOnClose onAfterClose={handleAfterClose} />
```

```diff
- <Drawer destroy-on-close defer-destroy-on-close @after-close="handleAfterClose" />
+ <Drawer destroy-on-close @after-close="handleAfterClose" />
```

Modal / Drawer 关闭名走官方 locale（en-US `Close` / `OK` / `Cancel`，不再是 Close + 确定 混用，Drawer 也不再是 `Close drawer`）。`mask={false}` 时空区点得透。`closable={false}` 只藏 X；关掉 Esc 请传 `keyboard={false}`。Vue 从主入口引 `ModalProps` / `DrawerProps`。React `ref` 接到 dialog。`placement` 可写 `start` / `end`。

Modal 现在也提供关闭后生命周期：React 使用 `onAfterClose`，Vue 使用 `@after-close`。外部受控 `open=false` 只表示状态变化，不再触发 close intent；需要记录用户关闭意图时继续监听 React `onClose` / Vue `close`，需要观察动画关闭完成时使用 `onAfterClose` / `after-close`。

```diff
- <Modal open={open} onClose={handleAnyClose} />
+ <Modal open={open} onClose={handleUserClose} onAfterClose={handleClosed} />
```

Vue Modal / Drawer 始终 teleport 到 `document.body`，测试中不再传 `disableTeleport`，请从 `document.body` 查询 overlay 内容。

### Message / notification 命令式 API 与容器入口拆分

React / Vue package 现在声明 `sideEffects: false`，普通 root named import 或组件子路径 import 可以被 bundler 摇掉未使用的命令式 Message / notification 挂载代码。

命令式 API 继续从根入口使用：

```ts
import { Message, notification } from '@expcat/tigercat-react'
```

如果只需要可渲染容器组件，请使用独立容器入口：

```ts
import { MessageContainer } from '@expcat/tigercat-react/MessageContainer'
import { NotificationContainer } from '@expcat/tigercat-react/NotificationContainer'
```

### Token CSS：三层 layered 名 + 运行时 `--tiger-*` 别名

`tokens.json` 是唯一事实源。`tokens.css` 同时输出：

- 三层 layered token：`--tiger-primitive-*` / `--tiger-semantic-*` / `--tiger-component-*`（Figma / 设计）
- 与组件相同的运行时别名：`--tiger-primary`、`--tiger-surface`、`--tiger-radius-md`、`--tiger-transition-base` …（`:root` 与 `.dark`）

覆盖旧 `--tiger-color-primary-*` 请改 layered 名。覆盖组件皮肤请改运行时 `--tiger-primary`（或 `ThemeManager` / plugin），不要再维护第二套 palette。

首屏用 Tailwind plugin 写出这些运行时名；`tokens.css` 不是另一套主题。

### Token JS API 移除 global / alias 兼容命名

core 不再导出 `globalColors` / `globalSpace` / `globalRadius` / `globalShadow` / `globalFont` / `globalDuration` / `globalEasing`、`aliasTokens` 及对应 `Global*` 类型别名：

```diff
- import { globalColors, aliasTokens } from '@expcat/tigercat-core'
+ import { primitiveColors, semanticTokens } from '@expcat/tigercat-core'
```

### Icon path 兼容别名改为分组命名

DatePicker / TimePicker 旧 icon path 别名已删除。请改用 picker icon 的 canonical 名称：

```diff
- import { CalendarIconPath, CloseIconPath, ClockIconPath } from '@expcat/tigercat-core'
+ import {
+   calendarSolidIcon20PathD,
+   closeSolidIcon20PathD,
+   clockSolidIcon20PathD
+ } from '@expcat/tigercat-core'
```

如果项目曾经导入内部 `common-icons` 兼容 barrel，请改为分组 icon 子路径：

```diff
- import { closeIconPathD } from '@expcat/tigercat-core/dist/utils/common-icons'
+ import { closeIconPathD } from '@expcat/tigercat-core/icons/common'
```

### DatePicker i18n 字符串查表改为显式 registry

`getDatePickerLabels(localeString)` 现在只返回英文 fallback，不再从 core 默认入口静态查找所有内置 DatePicker locale。这样 `DatePicker` 子路径和 `defineText` 可以完全裁剪未使用语言。

如果业务需要按运行时字符串在内置 DatePicker locale 中查表，请改用 registry 子路径：

```diff
- import { getDatePickerLabels } from '@expcat/tigercat-core'
+ import { getDatePickerLabelsFromLocale } from '@expcat/tigercat-core/datepicker-locales/registry'

- const labels = getDatePickerLabels(userLocale)
+ const labels = getDatePickerLabelsFromLocale(userLocale)
```

如果已经显式导入 DatePicker preset，则无需使用 registry：

```ts
import { ZH_CN_DATEPICKER_LOCALE } from '@expcat/tigercat-core/datepicker-locales/zh-CN'

const labels = getDatePickerLabels(ZH_CN_DATEPICKER_LOCALE)
```

### `defineText` 改为纯文本 overlay

`defineText(...)` 不再补齐 en-US 基线，也不会导入任何内置 locale pack。它只克隆并返回传入的 `TigerText`，适合单语言应用做全局自定义文案：

```ts
const text = defineText({ modal: { okText: 'Confirm' } })
```

需要完整 locale 对象时请使用 `defineLocale(...)`；需要 DatePicker 翻译时请显式传入 DatePicker preset：

```ts
const fr = defineLocale({
  locale: 'fr-FR',
  datePicker: FR_FR_DATEPICKER_LOCALE,
  common: { okText: 'OK' }
})
```

### 移除 `getResultHttpLabel`

core 已删除 v1.5.0 标记为废弃的 `getResultHttpLabel(status)`。该函数的返回值始终等于 HTTP status 本身；请使用 `isHttpResultStatus(status)` 判断后直接使用原 status。

```diff
- const label = getResultHttpLabel(status)
+ const label = isHttpResultStatus(status) ? status : undefined
```

### ImageGroup 预览回调统一为 open 命名

React `ImageGroup` 删除旧回调 `onPreviewVisibleChange`：

```diff
- <ImageGroup onPreviewVisibleChange={handlePreviewChange}>
+ <ImageGroup onPreviewOpenChange={handlePreviewChange}>
    <Image src="/photo.jpg" />
  </ImageGroup>
```

Vue `ImageGroup` 删除旧事件 `preview-visible-change`：

```diff
- <ImageGroup @preview-visible-change="handlePreviewChange">
+ <ImageGroup @preview-open-change="handlePreviewChange">
    <Image src="/photo.jpg" />
  </ImageGroup>
```

### Advanced / media 受控值与 viewer 合约收敛

core `NumberKeyboardProps` 不再包含 Vue 专属的 `modelValue` 字段。跨框架 shared contract 使用 `value` / `defaultValue`；React 继续通过 `onChange(value, payload)` 接收变化，Vue 组件仍支持默认 `v-model`。

```diff
- import type { NumberKeyboardProps } from '@expcat/tigercat-core'
- const props: NumberKeyboardProps = { modelValue: amount }
+ import type { NumberKeyboardProps } from '@expcat/tigercat-core'
+ const props: NumberKeyboardProps = { value: amount }
```

`ImagePreviewProps` 与 `ImageViewerProps` 继续作为两个 public surface 保留，但共享 `ImageViewerBaseProps` 的 `open` / `currentIndex` 合约。旧的 `visible` / `defaultIndex` / `onIndexChange` 不再作为 viewer API 使用。

```diff
- <ImageViewer images={images} currentIndex={i} onIndexChange={setI} />
+ <ImageViewer images={images} currentIndex={i} onCurrentIndexChange={setI} />
```

## v1.5.0

### 跨端 API 对称：受控量 / 事件回调统一命名

为消除受控量与事件回调的双端命名/对称不一致，以下三处做了破坏性改名。准则：受控 prop `X` → Vue `update:X`（可 `v-model:x`）/ React `on<X>Change`。

**ImageViewer（React）**：索引变更回调与受控 prop `currentIndex` 对齐。

```diff
- <ImageViewer images={images} currentIndex={i} onIndexChange={setI} />
+ <ImageViewer images={images} currentIndex={i} onCurrentIndexChange={setI} />
```

**CommentThread（Vue）**：展开事件改为受控量 `update:expandedKeys`，可直接 `v-model`。

```diff
- <CommentThread :nodes="nodes" :expanded-keys="keys" @expand-change="keys = $event" />
+ <CommentThread :nodes="nodes" v-model:expanded-keys="keys" />
```

```diff
  <!-- 或显式监听 -->
- <CommentThread :nodes="nodes" @expand-change="onChange" />
+ <CommentThread :nodes="nodes" @update:expanded-keys="onChange" />
```

> React 端回调名保持不变（`onExpandedChange`），对应同一个受控量 `expandedKeys`；不要改成 `onExpandedKeysChange`。

**Spotlight（Vue）**：移除冗余的 `close` 事件，统一用 `open-change`（`open-change(false)` 即关闭）。

```diff
- <Spotlight :items="items" @close="onClose" />
+ <Spotlight :items="items" @open-change="(open) => { if (!open) onClose() }" />
```

> 仍支持 `v-model:open`，关闭时会发 `update:open(false)` 与 `open-change(false)`。

### React `useControlledState` 升级为回调透传版（返回 2-tuple）

React 公共 hook `useControlledState` 升级为合并 `onChange` 的版本（参照 Ant Design `useMergedState` / Radix `useControllableState`）：

- 返回值由 3-tuple `[value, setValue, isControlled]` 收敛为 2-tuple `[value, setValue]`。
- 新增可选第三参 `onChange`；返回的 `setValue(next, ...args)` 在**非受控**时写内部 state，并在两种模式下**始终**调用 `onChange?.(next, ...args)`。
- `setValue` 还支持 updater 形式 `setValue(prev => next)`，并保持稳定引用（identity）。

绝大多数使用者只消费返回的 `value` 与 setter，无需改动。若你此前读取了第三个返回值 `isControlled`，请自行派生；若你此前手写了「非受控才写内部 + 调用 `onChange`」的样板，可改为把 `onChange` 交给 hook：

```diff
- const [value, setValue, isControlled] = useControlledState(controlledValue, defaultValue)
- const handleChange = (next) => {
-   if (!isControlled) setValue(next)
-   onChange?.(next)
- }
+ const [value, setValue] = useControlledState(controlledValue, defaultValue, onChange)
+ const handleChange = (next) => setValue(next)
```

```diff
  // 仍需要 isControlled 时自行派生（与 hook 内部判定一致）：
+ const isControlled = controlledValue !== undefined
```

> 注意：旧版 setter（`setInternalValue`）无论受控与否都会写内部 state；新版 `setValue` 在受控模式下不再写内部 state（由父组件持有值），与受控语义一致。

### 移除废弃别名 `kanbanAddCardClasses`

core 移除了废弃别名 `kanbanAddCardClasses`。它自 v0.9.0 起仅是 `taskBoardAddCardClasses` 的向后兼容别名，现已删除。请直接使用 `taskBoardAddCardClasses`：

```diff
- import { kanbanAddCardClasses } from '@expcat/tigercat-core'
+ import { taskBoardAddCardClasses } from '@expcat/tigercat-core'
```

> 说明：本次同时把 core 内部目录 `src/theme/` 重命名为 `src/theme-runtime/`（以区别于命名预设主题目录 `src/themes/`）。该重命名不影响公共 API——`THEME_CSS_VARS` / `setThemeColors` / `getThemeColor` 等仍从主入口 `@expcat/tigercat-core` 导出，无需迁移。

### Dropdown 菜单默认渲染到 body

Dropdown 菜单包装层默认通过 React portal / Vue Teleport 渲染到 `document.body`（zIndex 1000），与 Tooltip / Popover / Popconfirm 等浮层组件保持一致。展开的菜单不会再被表格固定列（sticky 单元格）遮挡，也不会被 `overflow` 滚动容器裁剪——表格固定操作列中的行内菜单无需再用全局 CSS 覆盖 z-index。

需要处理的场景：

- **依赖菜单 DOM 层级的样式选择器**（如 `.tiger-dropdown-container > .absolute`）：菜单不再是触发器容器的子节点。推荐改用菜单包装层新增的 `data-tiger-dropdown-menu` 属性查询；或设置 `portal: false` 恢复旧 DOM 结构。
- **测试中查询菜单节点**：从 `document.body`（React testing-library 的 `baseElement`）查询，而不是组件 `container`。

```diff
- container.querySelector('.tiger-dropdown-container > .absolute')
+ document.querySelector('[data-tiger-dropdown-menu]')
```

完全恢复旧行为：

```diff
- <Dropdown trigger="click">
+ <Dropdown trigger="click" portal={false}>   <!-- Vue: :portal="false" -->
```

## v1.2.0

v1.2.0 移除了上一阶段保留的 Image 预览可见性旧命名。请统一使用 `open` 语义，保持 Vue 与 React API 对齐。

### ImagePreview

```diff
- <ImagePreview :visible="showPreview" />
+ <ImagePreview :open="showPreview" />
```

### Image Vue 事件

```diff
- <Image @preview-visible-change="handlePreviewChange" />
+ <Image @preview-open-change="handlePreviewChange" />
```

### Image React 回调

```diff
- <Image onPreviewVisibleChange={handlePreviewChange} />
+ <Image onPreviewOpenChange={handlePreviewChange} />
```

## v1.0.0

Vue 事件命名统一为 kebab-case。

```diff
- <Calendar @panelChange="handler" />
+ <Calendar @panel-change="handler" />

- <Rate @hoverChange="handler" />
+ <Rate @hover-change="handler" />
```

## v0.5.0

弹出层可见性统一使用 `open` / `update:open` / `onOpenChange`，Button 原生按钮类型使用 `htmlType`。

```diff
- <Modal :visible="open" />
+ <Modal :open="open" />

- <Button type="submit" />
+ <Button htmlType="submit" />
```
