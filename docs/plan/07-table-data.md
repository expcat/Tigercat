# 表格、列窗口与导出

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

减少从数据变更到可见行的重复准备，验证虚拟表和工具栏复用同一 Table 的真实接线。

## 前置与顺序

不自动合并工具栏与内层 Table 的过滤。先固定真实基准和核心管线，再做列窗口、分页与稳定段缓存；导出值和读取时机先定契约。

## 任务表

| 编号 | 波次 | 端   | 任务                                                            | 来源             | 可观察验收                                                                                           |
| ---- | ---- | ---- | --------------------------------------------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------- |
| O063 | W5   | 测试 | 两个 Core spec 重复断言同一行窗口输入                           | K10-F06          | 同一行窗口输入只验一次，保留越界和不同 overscan。                                                    |
| O191 | W3   | 双端 | 正数卡片行高裁掉窗口外数据却没有可滚动的卡片窗口                | C24-F01          | 正行高的卡片窗口滚动可达首尾，滚动位置与数据一起更新。                                               |
| O192 | W3   | 双端 | 未开启列窗口时每行都重新构造列条目并逐格查找列位置              | C24-F02          | 未启用列窗口时同一轮复用列条目与索引，内容不变。                                                     |
| O193 | W3   | 双端 | React 使用分页配置对象时每次提交都使视图缓存失效                | C24-F03、C24-F04 | 分页对象引用不变、选择或宽度变化时不重排稳定数据；改变筛选或排序仍重算。                             |
| O194 | W5   | 测试 | 两个状态测试的 axe 只扫描手写静态 table                         | C24-F05          | axe 扫描真实表格状态，能检出渲染回归。                                                               |
| O195 | W5   | 测试 | W9 测试自带的面板并非 Table 生产接线                            | C24-F06          | 删除测试面板与无用列宽入口后，真实 W9/Table 行为仍受测。                                             |
| O196 | W3   | 双端 | 重复请求同一虚拟行无法再次滚动                                  | C25-F02          | 手动回顶后再次请求同一索引，仍能滚至目标行。                                                         |
| O197 | W3   | 双端 | 关闭列虚拟化或已有固定列时包装层仍逐列解析宽度                  | C25-F03          | 关闭窗口或固定列回退时包装层宽度 getter 为零。                                                       |
| O198 | W3   | 双端 | 只改工具栏占位文字也会重新筛选所有行                            | C25-F05          | 仅换 searchPlaceholder 时零次额外 filterFn，真实筛选仍生效。                                         |
| O199 | W3   | 双端 | 内置导出的同步和分帧路径各自拼装同一份文件                      | C25-F09          | 同步/分帧三种格式 Blob 字节相同，稀疏行与帧边界一致。                                                |
| O200 | W5   | 测试 | 工具栏分页 spec 可去掉双端重复的挂载和点击                      | C25-F10          | 每端少一次 Next 挂载，保留总计文字与分页回调。                                                       |
| O304 | W2   | 双端 | 内置分页配置不转发 ellipsisJump，List 与 Table 开不了省略号跳页 | I01-F33          | List 与 Table 的 pagination 配置 ellipsisJump: true 时省略号按钮聚焦跳页输入；不传时输出与行为不变。 |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

### O063 两个 Core spec 重复断言同一行窗口输入

- **现状**　`tests/core/virtual-table-utils.spec.ts:38–54` 和 `tests/core/virtual-list-strategies.spec.ts:15–37` 用同一 `calculateVirtualRange(0/2000, 400, 1000, 40, 5)`。首条保留 spec 比较全部字段，中段保留 spec 还验证 `getFixedVirtualRange` 的 inclusive 结果，后者由同一 exclusive range 转换（`packages/core/src/utils/virtual-list-utils.ts:207–216`）。
- **实施**　虚拟滚动策略的现有 spec 保留起点、中段和 NaN 输入。把中段 `exclusive.offsetTop === 45 * 40` 直接保留在现有策略 case，删 virtual-table spec 的两条纯 range case 和 NaN 重复断言。保留零行/高、两端钳制、缺省与非有限输入、列窗口、类名及 `table-utils.spec.ts:697–735` 对 inclusive end 和上下垫高的适配测试。用例数 49 → 47，文件窗口与全量耗时待测。
- **收益（估算依据）**　两份文件共 49 例，预计删 2 例及一个重复断言。B00 默认整文件窗口 `virtual-table-utils` 为 23.257 ms，`virtual-list-strategies` 为 9.191 ms，删后的实际时长与覆盖率待测。
- **消费方与回归**　通用范围给 Table、VirtualList、CodeEditor、Gantt 等使用。此项改断言归属，保留 Table/VirtualTable 双端键盘、焦点、ARIA、显式 overscan、组件内 axe 与独立 axe、浏览器布局和 SSR 测试。E2E、类型、发布及生成器契约继续由既有门禁验证。
- **本地验证**　`pnpm exec vitest run`、`pnpm exec vitest run tests/core/{virtual-table-utils,virtual-list-strategies,table-utils}.spec.ts`、`pnpm test:coverage:report`。

### O191 正数卡片行高裁掉窗口外数据却没有可滚动的卡片窗口

- **现状**　`packages/core/src/types/table.ts:787–790,891–895` 声明卡片独立于表格虚拟开关，正卡高启用窗口。React `packages/react/src/components/Table.tsx:432–444,702–708,769–775,828–846` 与 Vue `packages/vue/src/components/Table.ts:425–452,721–727,744–750,1041–1060` 在卡片时令 `effectiveVirtual` 恒假，却仍按 `cardVirtualWindow` 切片。Chromium 中 30 行、`pagination=false`、卡高 40、`virtualHeight=120`，React/Vue 分别只显示 `0-5` / `0-8`，给卡片及外层设置 scrollTop 400 并派发 scroll 后范围不变，`row-29` 不在 DOM。
- **实施**　卡片使用自己的 scrollport、窗口滚动状态和总高垫片。无法保证卡高或可滚动时先回退完整渲染，避免截断数据。样本可访问行由 5 / 8 恢复至 30。不要把表格行窗口的不可达条件照搬到卡片。该项不估算性能收益。
- **收益（实测依据）**　分页关闭的长卡片列表中窗口外记录无法到达，是内容可用性问题。修复后的真实帧时和节省未测。
- **消费方与回归**　双端根及 `/Table`、VirtualTable/DataTableWithToolbar 间接消费、分页/选择/展开、custom card、卡高不等、键盘和屏幕阅读器顺序、SSR 与无 ResizeObserver。DOM 结构和可达行数会改变，已有依赖截断结果的调用须复核。
- **本地验证**　`pnpm exec vitest run tests/react/Table.spec.tsx tests/vue/Table.spec.ts tests/react/w9-bind.spec.tsx tests/vue/w9-bind.spec.ts`、`pnpm e2e`。

### O192 未开启列窗口时每行都重新构造列条目并逐格查找列位置

- **现状**　两端 `Table.tsx:537–548`、`Table.ts:462–473` 只在列窗口 active 时预先产生 `columnEntries`。否则 React `packages/react/src/components/Table/render-body.tsx:309–320`、Vue `packages/vue/src/components/Table/render-body.ts:247–262` 在每个数据行调用 `getTableColumnRenderEntries`，再为每个真实单元格 `displayColumns.indexOf`。
- **实施**　在渲染一次表体前对当前显示列构造一次 entries 并复用。若列数实际较多，再按首个对象位置预先建立索引，保留 `indexOf` 对同对象重复列取首项的语义。理论上 1,000 可见行 × 40 列由合计 40,000 个条目对象降为约 40 个，另避免约 820,000 次顺序引用比较。这是源码循环的操作次数推导，不是实测耗时。
- **收益（估算依据）**　收益随当前实际渲染行数与列数增长。尚无真实页面时延或 GC 对照。
- **消费方与回归**　双端表格、分组/跨行跨列、列隐藏/重排、固定列与 RTL、列窗口 spacer、summary、表格焦点和无障碍列位置。不要修改 Core 公开 entry 形状。实际虚拟行较少时收益相应缩小。
- **本地验证**　`pnpm exec vitest run tests/core/w9-data.spec.ts tests/react/Table.spec.tsx tests/vue/Table.spec.ts`、`pnpm test:group:data`。

### O193 React 使用分页配置对象时每次提交都使视图缓存失效

- **现状**　`packages/core/src/utils/table-controller.ts:57–72` 对对象每次创建合并副本。React `packages/react/src/components/Table/state.ts:149,272–324` 每次 render 调它并将新对象放入 `useMemo` 依赖，Vue `packages/vue/src/components/Table/state.ts:51,189–215` 用 computed。happy-dom 中稳定 1,000 行、10 列、`defaultSort` 和 `{defaultPageSize:20}` 的相同 props 父更新，React `sortFn` 调 2,370 次、Vue 0。
- **实施**　React 对 `mergeTablePagination(pagination)` 按配置引用 memo，或依稳定的原始配置缓存，不增加 Core 配置层。稳定对象一次父更新预期减少一次完整排序（样本 2,370 次比较）。变更配置时仍重算。
- **收益（估算依据）**　只影响显式传入分页对象的 React 更新。本次实测调用次数，未测节省的毫秒数。
- **消费方与回归**　React Table、间接组合组件、受控与非受控页码、remote/localProcessing、空对象和 `pagination=false`。调用方原地修改相同对象或依赖比较器副作用的行为需先核对。Vue 保留响应式追踪。
- **本地验证**　`pnpm exec vitest run tests/react/TableState.spec.tsx tests/react/Table.spec.tsx`。
  **同一缓存中的选择与测量投影**

- **现状**　React `packages/react/src/components/Table/state.ts:272–324`、Vue `packages/vue/src/components/Table/state.ts:189–215` 把页、选中键、测量列宽和容器宽度与原数据、筛选、排序共用一个 view。Core `packages/core/src/utils/table-controller.ts:466–507,518–579` 每次先做数据处理，后做分页、选择及固定列偏移。Chromium 149 成品、稳定 1,000 行、单列排序、分页关闭、行选择、`columnLockable=true`：点击一次选中两端各调用比较器 4,730 次。
- **实施**　将源数据/筛选/排序/分组等稳定准备段，与页切片、选择状态及测量/固定偏移的投影分开缓存。实际数据、过滤器、排序、locale 或分组变化时仍完整失效。上述选择和几何变化可避免稳定段的比较器调用，浏览器 CPU 与内存收益须按同样输入复测。
- **收益（估算依据）**　对大量本地行、复杂比较器或频繁容器 resize 的表格有影响。调用次数已测，省时和掉帧未测。 复核补充（2026-12-11）：生产包在 Chromium 149 的独立页面、同一次会话，10,000 行 × 40 列、每页 50 行，带首列排序与不带排序相比，7 轮 p50：挂载同步多 2.3 / 2.8 ms，选择一次多 1.4 / 1.1 ms，翻页多 0.9 / 1.0 ms（React / Vue）。一轮 CPU 采样里 `defaultSortFn` 与 `sortData` 是 Core 表格块中自身时间最高的函数。这是每次提交重跑稳定准备段的页面成本量级，分开缓存后的实际节省留到实现后用相同页面、同一次会话比较。
- **消费方与回归**　两端 Table、DataTableWithToolbar、VirtualTable、重复对象与缺键回退、远程模式、动态 getter、原地修改引用、Vue 深层响应式、组首跨页和列移动。比较器/过滤器须视为计算函数。有副作用的使用方需迁移到明确事件，避免缓存产生陈旧数据。 复核补充（2026-12-11）：同一页面带首列排序、Vue 数据为深层响应式时，挂载同步 38.8 ms、选择一次 16.7 ms，浅层响应式为 14.3 / 5.6 ms（7 轮 p50）。实现后回归要含深层响应式这一组，判据是选择一次、翻页与容器宽度变化不再重跑稳定段的比较器，且同步耗时的差额超出同页 p50 到 p95 的差值。
- **本地验证**　`pnpm exec vitest run tests/core/table-controller.spec.ts tests/react/TableState.spec.tsx tests/vue/TableState.spec.ts tests/react/Table.spec.tsx tests/vue/Table.spec.ts`、`pnpm test:group:data`。选择和单次几何变化不再重跑稳定比较器，替换数据/筛选/排序及 remote 设置仍正确。

### O194 两个状态测试的 axe 只扫描手写静态 table

- **现状**　`tests/react/TableState.spec.tsx:338–350`、`tests/vue/TableState.spec.ts:297–309` 都直接创建同一段 `<table>` 字符串后执行 axe，未调用 `useTableState` 或组件。真正 Table 的双端 axe 保留在 `tests/react/Table.spec.tsx:1235–1245`、`tests/vue/Table.spec.ts:1281–1289`。状态文件的 52.293 / 18.483 ms 是整文件窗口，不是可节省时间（`BASELINE.md:4682,4849`）。
- **实施**　删两段静态 HTML axe case，保留紧邻的选中和展开状态 case、真实 Table 双端 axe 及独立 axe 套件。预计少 2 个 case。无生产时间收益。
- **收益（估算依据）**　可去掉 2 个不接入状态或组件的 case。基线默认模式门控 axe，删除后的总时长和覆盖率未测。
- **消费方与回归**　React/Vue 均需保留真正组件的 a11y 接线、表头 scope、键盘和选择交互。确认没有其他测试以这两段手写 HTML 作为共享入口。无包/API/Demo/SSR 变更。
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/react/Table.spec.tsx tests/vue/Table.spec.ts tests/react/TableState.spec.tsx tests/vue/TableState.spec.ts`、`pnpm test:a11y`、`pnpm test:coverage:report`。

### O195 W9 测试自带的面板并非 Table 生产接线

- **现状**　`git grep -lw TableW9Panel` 仅命中 React/Vue `packages/*/src/components/Table/w9-panel.*` 和对应两个 `tests/*/w9-bind.spec.*`。构建目录未检出该符号，公开 Table 出口为 `packages/react/package.json:827–831`、`packages/vue/package.json:828–832`。
- **实施**　删除仅供两端 W9 spec 的 TableW9Panel 及无消费者的 applyColumnWidth。保留真实 Table 已有列宽、选择、键盘、窗口与 axe 断言；CLI、MCP 与示例站均无面板消费。
- **收益（估算依据）**　可审查性提升，减少误把测试夹具当生产菜单的风险。可删两份仅供测试面板共 433 行，净减量取决于需保留的真实行为断言。
- **消费方与回归**　两端 Table 筛选、列显隐/宽度、选择禁用、格式化 CSV 和发布子路径。不要直接删除其余五个 W9 用例或依靠 panel 测试代替真实交互。Vue 面板的 `onWidths` 从未使用。React 的 inactive 标签求值、input/change 与滑块 defaultValue 差异仅属于这份未接线面板，不单独报生产缺陷。
- **本地验证**　`pnpm exec vitest run tests/core/w9-data.spec.ts tests/react/w9-bind.spec.tsx tests/vue/w9-bind.spec.ts tests/react/Table.spec.tsx tests/vue/Table.spec.ts`、`pnpm test:coverage:report`。

### O196 重复请求同一虚拟行无法再次滚动

- **现状**　React 把索引写入 state，Vue 写入 ref（`packages/react/src/components/VirtualTable.tsx:17–26`、`packages/vue/src/components/VirtualTable.ts:18–23`）。Table 分别按 prop 依赖和 watcher 执行（`packages/react/src/components/Table.tsx:408–414`、`packages/vue/src/components/Table.ts:344–351`）。`virtual` 探针以 30 行、200/40 px 调用 `scrollToIndex(20)`，随后直接滚到顶部并发 scroll，再调用同一索引。
- **实施**　把命令的触发与数字参数分开，复用 Table 现有的 scrollport 移动和虚拟滚动状态更新。优先复用内部命令或能区分请求的内部值，避免两个包装层自行操作 DOM、重复窗口算术或增加公开 prop。收益是第二次也能到达，当前无毫秒估计。
- **收益（实测依据）**　浏览器上两端第一次都到 800 px，回顶部后再次提交相同索引都停在 0 px，目标行从可见窗口消失。
- **消费方与回归**　两端 ref/expose、Table 的声明式入口、目标边界、视口尺寸变更、焦点、分页及虚拟化回退。Table 仍独自管理事件生命周期，SSR 保留现有 DOM 守卫。 复核补充（2026-12-11）：Chromium 生产包、30 行，`rowKey` 传与否结果相同。Vue 包装层把内部 `scrollIndex.value` 放在公开 `scrollToIndex` 之后传给 Table（`packages/vue/src/components/VirtualTable.ts:59`），初传 5 与挂载后改成 12 都停在顶部；ref 调用 20 滚到 800 px 后再传 5 仍停在 800 px。React 从 JS 入口透传该 prop 的样本结果相同。本任务只修 ref 的重复滚动，声明式入口是否生效由用户另行决定。
- **本地验证**　`pnpm exec vitest run tests/react/{Table,VirtualTable}.spec.tsx tests/vue/{Table,VirtualTable}.spec.ts`。

### O197 关闭列虚拟化或已有固定列时包装层仍逐列解析宽度

- **现状**　`packages/react/src/components/VirtualTable.tsx:34–41`、`packages/vue/src/components/VirtualTable.ts:41–48` 在传参时先 `some`、复制列数组并调用 `getVirtualTableColumnWidths` 的 `map`。`packages/core/src/utils/virtual-table-utils.ts:157–167,181–206` 后续才在开关为假或存在 fixed 时提前返回。浏览器 `horizontal` 探针比较同为 256 列（首列固定）的 flag false 与 true，宽度均为 100 px，替换外层 class。
- **实施**　让包装层先判开关。开启时先判 fixed，再解析列宽，并把声明列视为只读以免先复制。保留两个现有诊断触发及宽度规则。两个回退分支各省一遍宽度解析和两次数组分配，关闭时还省 fixed 检查。启用且满足尺寸条件仍由 Table 算真正的列窗口。
- **收益（实测依据）**　256 列、数据为空的父更新中，两端各有 256 次宽度 getter 来自包装层，即使列窗口关闭，或固定列已使它确定回退。只归因包装层读取，探针用堆栈定位来源，不能换算成用户端毫秒。
- **消费方与回归**　两端 VirtualTable 子路径、已有数值宽度 spec、固定列的 start/end 样式及逻辑方向、声明缺宽或 auto 的回退。不要把 `getVirtualTableColumnWidths` 的公开签名收窄。若接受只读数组属于类型演进，核对 API 基线。Table 的有效列映射见 O192，固定布局下的列宽优先级见 [D052 迁移说明](../MIGRATION.md#d052-table-固定布局优先使用受控列宽)。
- **本地验证**　`pnpm exec vitest run tests/core/{virtual-table-utils,w9-data}.spec.ts tests/react/VirtualTable.spec.tsx tests/vue/VirtualTable.spec.ts`。

### O198 只改工具栏占位文字也会重新筛选所有行

- **现状**　React 的视图 memo 依赖整个 `toolbar`（`packages/react/src/components/DataTableWithToolbar.tsx:193–196,211–219`）。Vue 的 `viewRows` 直接跟踪 `props.toolbar`（`packages/vue/src/components/DataTableWithToolbar.ts:220–227`）。`toolbarIdentity` 探针固定 rows、columns、toolbar.filters、pagination 对象，不设置内层列过滤，首挂各 1,000 次，普通父更新各 0 次，只改占位文字各 1,000 次。
- **实施**　只让视图依赖标准化的远程开关、数据、列、搜索、实际筛选与已提交查询。Vue 可先解析布尔 computed。React 依赖布尔值。该样本避免一整遍 1,000 行谓词调用。父级同时新建 `filters` 或 rows 引用的情况不承诺相同收益。
- **收益（实测依据）**　双端对同一份 1,000 行数据与筛选定义，只替换工具栏配置的 `searchPlaceholder` 时各多调 1,000 次 `filterFn`。同一工具栏对象只更新外壳 class 的对照为零。
- **消费方与回归**　双端工具栏默认值、受控搜索、filtersExtra、query、远程原数组引用、使用 `filterFn` 的应用。保留配置变为 remote 时跳过本地过滤、切回 local 时用最新条件，保留 `filterFn` 参数与顺序。
- **本地验证**　`pnpm exec vitest run tests/core/table-toolbar-utils.spec.ts tests/react/DataTableWithToolbar.spec.tsx tests/vue/DataTableWithToolbar.spec.ts`。

### O199 内置导出的同步和分帧路径各自拼装同一份文件

- **现状**　同步 xlsx 在 `packages/core/src/utils/data-export-utils.ts:219–256` 批内生成单元格及 zip。分帧 xlsx 重复同样的 header、row、OOXML 收尾（同文件 :408–434）。浏览器 `serializers` 探针以 401 行、2 列，三种格式分别比较同步返回与 `runDataExport` 的 Blob，均逐字节一致且各 3 次 rAF。
- **实施**　复用各格式的表头、单行编码和收尾，保留一个同步驱动与一个按 200 行分批的异步驱动，稀疏位置采用同步已有策略。估计能合并约 25–40 行同构实现。401 行最多省 399 次非分块边界的 `await`，维持 3 次真实 rAF。分帧前后的整表拼接、编码与下载依旧同步，未推算总耗时。
- **收益（估算依据）**　三种格式的表头、行写法及 xlsx 档案收尾重复，已经出现同一稀疏输入只在分帧分支抛错。可省的微任务及行数由源码推导，实测的是文件一致性、帧次数和错误。 复核补充（2026-12-11）：2,499 行 × 40 列含表头正好是 100,000 格上限（`packages/core/src/utils/data-export-value.ts:19`）。生产源码内存打包、Chromium 149、每项 10 轮：同步 `exportData` 整次耗时 csv / markdown / xlsx 为 33.0 / 38.3 / 57.3 ms（p95 36.4 / 43.8 / 104.6），xlsx 每轮有一个超过 50 ms 的任务，最大 126.3 ms。内存插桩的分段计时：同步路径的行处理为 33.5 / 41.0 / 37.6 ms，xlsx 编码 6.1 ms、zip 13.6 ms，拼接中位数不超过 0.3 ms；分帧 `runDataExport` 让出 13 次，每 200 行一批 3.8 到 4.5 ms，最后一段 5.3 / 3.7 / 28.9 ms，没有超过 50 ms 的任务。合并后按相同输入复测分段耗时，三种格式的输出须与当前逐字节一致。
- **消费方与回归**　公开同步 `/utils/data-export`、双端 DataExport 的加载和下载、Table CSV 共用单元格规则、SSR 下载守卫、BOM/CRLF、Markdown 链接、上限错误、xlsx 空格与行号。保留首帧让步与文件名，三种格式的首尾和分批边界都要核对。
- **本地验证**　`pnpm exec vitest run tests/core/{data-export-utils,table-export-utils,browser-only-guards}.spec.ts tests/react/DataExport.spec.tsx tests/vue/DataExport.spec.ts`。

### O200 工具栏分页 spec 可去掉双端重复的挂载和点击

- **现状**　每端 `delegates pagination rendering to Table`（`tests/react/DataTableWithToolbar.spec.tsx:199–215`、`tests/vue/DataTableWithToolbar.spec.ts:185–203`）与 `emits filter and pagination changes`（React 同文件 :36–76、Vue 同文件 :47–89）使用相同分页配置和数据，点击 Next 断言相同的 `{ current:2, pageSize:10 }`。前者仅多一条英文总计文本。B00 文件窗口 React 40 例 746.900 ms、Vue 41 例 536.426 ms（`BASELINE.md:4292`、`BASELINE.md:4300`）。
- **实施**　在已有“emits”例首次挂载后加入 `Total 20 items`，移除两端各一个重复例。另有两条 plain Table 本地化对照（React 同文件 :612–625、Vue 同文件 :595–610），若要挪到单独 Table spec 也仍保留断言，不能仅凭 wrapper 的 locale 例删除原生 Table 证据，不计入这次节省。
- **收益（估算依据）**　可少 2 例、各一次挂载和 Next 点击。B00 两例断言窗口约 15.607 + 11.891 = 27.498 ms，基线定向为 9.577 + 10.267 = 19.844 ms。新增一条既有文本断言，真实回收幅度用相同 reporter 复跑后再填。
- **消费方与回归**　两端的下一页与每页大小回写、筛选处理、总数字符串和 Vue attrs。保留本地化/禁用 i18n、键盘、焦点、ARIA 和 wrapper 各一处 axe（`BASELINE.md:6431`、`BASELINE.md:6502`）。B00 Vue 工具栏 branches 为 156/205 · 76.09%（`BASELINE.md:5805`），同分母少一条是 75.61%。覆盖线是全局门槛，另观察有变化文件的命中。基线未删用例，删除后覆盖率未测。
- **本地验证**　`pnpm test:coverage:report`、`pnpm test:a11y`。

### O304 两端 List、Table 的内置分页配置不转发 ellipsisJump

- **现状**　O155（提交 `4766b678c`）让两端 Pagination 在 `ellipsisJump` 开启时给省略号按钮加操作：点击后聚焦同容器的跳页输入，提交之前不翻页。内置分页的两个配置类型都没有这个键：`packages/core/src/types/list.ts:63` 的 `ListPaginationConfig` 与 `packages/core/src/types/table.ts:329` 的 `PaginationConfig`。两端 List 渲染 Pagination 时逐个传 props（`packages/vue/src/components/List.ts:479`、`packages/react/src/components/List.tsx:409`），两端 Table 的 `render-pagination` 同样不转发（`packages/vue/src/components/table/render-pagination.ts:68`、`packages/react/src/components/table/render-pagination.tsx:70`）。用 `pagination` 配置对象时因此开不了省略号跳页，O155 任务块里的「内置分页」回归项没有可覆盖的输入。来源是 O155 实现报告的范围外发现（管理对话读类型源码核对），用户于 2026-12-22 批准登记为公开面加法。
- **实施**　`ListPaginationConfig` 与 `PaginationConfig` 加可选的 `ellipsisJump?: boolean`（默认 `false`，与 Pagination 的 prop 一致），两端 List 与 Table 的内置分页把它转发给 Pagination。不改 Pagination 的公开 props 与默认值，不改 `resolvePaginationDisplayMode` 对 simple 与快速跳转的显示规则。props 文档、API 基线与 MCP 快照重跑生成器；纯加法，不需要迁移说明。
- **收益（实测依据）**　`pagination={{ ellipsisJump: true }}` 时，List 与 Table 的省略号按钮点击后聚焦跳页输入，提交前不翻页，与直接用 Pagination 的行为一致；不传时 HTML 与行为不变。
- **消费方与回归**　List、Table 的 `pagination`（对象、`false`、省略）、`remote` 模式、simple 模式、受控 `current` 与 `pageSize`、`DataTableWithToolbar` 的分页透传、SSR 输出、两端 Pagination 子路径。O155 的回归项「List/Table 默认分页」继续通过。
- **本地验证**　`pnpm exec vitest run tests/vue/List.spec.ts tests/react/List.spec.tsx tests/vue/Table.spec.ts tests/react/Table.spec.tsx tests/vue/DataTableWithToolbar.spec.ts tests/react/DataTableWithToolbar.spec.tsx`；Chromium 两端 List、Table 开启 `ellipsisJump` 后点击省略号、输入页码、Enter 跳页，并与不传时的 SSR 对照；`pnpm docs:api:check`、`pnpm api:baseline:check`。

## 测试空档与折并

TableState 的 axe 需扫描真实 Table；W9 面板只由两端测试导入，CLI、MCP 和示例路由/registry/编号 Demo 均已核对。删测试专用面板时保留 Table 原生选择与键盘覆盖，及 VirtualTable、DataTableWithToolbar 经 props 可达的行为。`tests/react/DataExport.spec.tsx:217–232` 标题有 error，正文只扫按钮、菜单和 disabled；用实际导出失败状态补验。工具栏重复分页挂载归本篇，保留英文总计与事件。

## 跨组件核对

VirtualTable 与 DataTableWithToolbar 间接消费 Table 的卡片窗口、分页、缓存、受控列宽、选择与 CSV。分别验证转发到 Table 的 props 和独立工具栏事件。O058、O059 的单次数据处理成本与 O193 避免整次调用的缓存效果须用端到端组合样本复测。

## 待验证

每项的编号后列出受影响的任务或决策。探索性测量只挡对应的扩展或收益认定。

- **V-K10-01 · O058、O059**　**浏览器中的收益**　控制器 CPU 对照不包含框架 render/commit、ResizeObserver、布局或滚动帧。最低成本是在现有双端 Table 示例用同规模记录首次挂载、选择更新与固定长度滚动。若主要耗时仍在 DOM 或共享窗口之外，按实际 trace 下调 O058/O059 优先级。 **复核（2026-12-11）**　原文事实已核对。生产包在 Chromium 149 的独立页面补测了基线，取 p50。不排序、不过滤的 10,000 行 × 40 列、每页 50 行分页表是 O058 的适用页面，7 轮挂载同步 React / Vue 为 9.2 / 11.5 ms，翻页 10.6 / 7.6 ms；同一次会话里首列排序的同一页面挂载为 11.5 / 14.3 ms。末列分 10 组的 10,000 行分组表是 O059 的适用页面，不能虚拟化，10,010 行全部渲染，5 轮挂载同步中位数 646.7 / 1,142.3 ms，选择一次 551.9 / 507.4 ms。一轮 CPU 采样只看占比：不排序分页表挂载里 Core 表格块占采样到的脚本时间 14% / 9%，分组表里占 6% / 3%，时间主要在 DOM 构建与布局。O058 估计的单次 0.471 ms 约占其页面挂载与翻页耗时的 4% 到 6%，O059 的 2.53 ms 约占分组表挂载的 0.2% 到 0.4%，按本项判据两项的页面收益可以下调，是否调整波次由用户决定。留到 O058、O059 实现后用相同页面、同一会话比较挂载与翻页的同步耗时，判据见各自任务块。 **复核（2026-12-13）**　O058 部分已验证。生产包在 Chromium 149 的两次独立会话中交错打开 HEAD 与改动页，React / Vue 分开，每端每变体各 7 轮。挂载计时为 React flushSync render / Vue app.mount 的页面内同步耗时，翻页从点击计到 MutationObserver 看见源行 50，两个 rAF 的自动等待和 Playwright 协议时间不计入。Vue 翻页 p50 两次为 9.1 → 8.2、8.6 → 7.6 ms，差额 0.9 / 1.0 ms 均超过 HEAD 与改动两侧的 p50–p95 差值。React 的挂载与翻页、Vue 挂载未在两次会话中稳定超过该判据。本次只覆盖 O058，O059 的分组页面部分留待 O059。是否调整波次仍需用户决定，本次未调整。 **复核（2026-12-13）**　已验证。O059 部分：生产包在 Chromium 149 的两次独立会话中交错打开 HEAD 与改动页，React / Vue 分开，每端每变体各 7 轮，均为 10,000 行 × 40 列、末列分 10 组、关闭分页和虚拟化的 10,010 行表格。挂载计时为 React flushSync / Vue app.mount 的页面内同步耗时，选择从首行 checkbox.click 计到 queueMicrotask 或 MutationObserver 确认选中，挂载后两次 rAF 和 Playwright 协议时间不计入。两次挂载 p50 React 661.9 → 621.2 / 591.2 → 598.2 ms，Vue 1009.5 → 1023.7 / 988.7 → 996.7 ms；选择 p50 React 669.5 → 441.3 / 380.5 → 374.3 ms，Vue 605.7 → 580.4 / 603.7 → 591.8 ms。首轮 React 选择差 228.2 ms 超过两侧 p50–p95 差值 186.5 / 103.9 ms，但第二轮差 6.2 ms 未复现；其余差额均未同时超过两侧差值，未观察到可稳定判定的页面收益。V-K10-01 的 O058、O059 部分至此均已验证；是否调整波次仍需用户决定，本次未调整。
- **V-K10-02 · O193**　**数据管线的缓存边界**　组件当前在页码、选择键和测量宽度更新时都可重新求整个视图。用稳定的源数据、过滤与排序函数，逐次切换选择和改变容器宽度，记录 `sortFn` 或过滤回调次数。若重跑可观察且超出基线噪声，再按 O193 判断是否将稳定的数据准备段拆为 memo/computed。审查时未计这部分节省。 **复核（2026-12-11）**　已验证。真实双端 Table 在稳定 1,000 行和排序配置下，选择一次各调用比较器 4,730 次，容器宽度变化各 2,365 次；重跑可观察。O193 因此有数据管线缓存的计数依据，实际省时仍须实现后同场景测量。
- **V-K10-03 · O060、D001**　**独立发货与下游**　O060 的试作需用真实打包、声明和 tarball 再测。若子路径仍触达 `table-utils` 或 API 名/类型发生变化，内存对照不可采为发货结果。D001 需由维护者扫已知下游具名导入，决定迁移和版本。O063 需在删除候选断言后复跑 V8，缺失分支应恢复原断言。 **复核（2026-12-11）**　仓内事实已核对。内存归因不能证明正式包或外部调用；D001 的下游清单和迁移版本需用户决定。O060 实现后在隔离构建核对声明、tarball 及静态闭包；O063 折并后按原 V8 四项阈值和 a11y 复测。 **复核（2026-12-13）**　已验证。O060 部分在基线构建与本轮重建的正式 dist、`pnpm pack` 解包产物上沿 ESM `import` 与 `export … from` 核对静态闭包，CSV 子路径均由 7 文件、100,921 / 26,127 B 降为 3 文件、8,922 / 3,380 B，不再触达 `table-utils` 及其表格、虚拟列表、响应式、树工具块；按 O003 口径复打包全部导出与具名 `exportTableToCsv`，两种发货产物结果一致，具名由 4,098 / 1,746 B 降为 1,910 / 1,054 B。24 个 JS 出口均可导入，根运行时导出均为 4,246 个，三个公开声明文件逐字节相同，根与两个子路径的类型导出内容 0 差异。D001 的下游清单和迁移版本留待 D001。 **复核（2026-12-20）**　用户已批准。D001.05（K10-F07、C02-F07、C03-F05）按 2026-12-11 批准的破坏性版本方案收回 17 个 Core 根导出。独立重建基点与改后根入口束逐名重放，118 组纯函数比较与 15 组水印用例全部一致，唯一差异是 fixed-info 返回对象键序，保序重建含键序全一致。运行时与声明核对确认 17 名从根入口与全部 23 个 JS 子路径均取不到，保留名仍在原出口，API 基线差集恰为这 17 个值名。仓外下游清单不存在，17 名的下游具名导入检索等待人工验收。
- **V-K10-04 · O002**　**w9-data 拆文件的收益**　B00 的逐输入归因确认其代码进根，并给出源码侧改动位置。按图表、编辑器或 Table 具名消费测相同参数的实际增量，才能评估物理拆分。若导出图仍保留同一静态闭包，单纯移动定义没有可计的产物差额。 **复核（2026-12-11）**　原文事实已核对。O002 当前只拆主题和 token 入口，w9-data 的物理拆分探索不构成 O002 的前置门槛。若另行评估拆分，实施前以图表、编辑器和 Table 的相同具名消费比较静态闭包和产物增量，再判断是否有收益。
- **V-C24-01 · O193**　**筛选发页事件的语义**：React `packages/react/src/components/Table/state.ts:395–408,421–435` 和 Vue `packages/vue/src/components/Table/state.ts:312–327,341–355` 在任何开启分页的 filter 更新时发 `page-change`，即使 current 未变。sort 仅在页码变化时发送。需确认远程消费者是否把前者当作查询刷新约定。以第 1 页和受控第 2 页分别记录 filter/change/page-change 事件及请求次数。若消费者依赖此通知则保留。否则可单独设计事件迁移，当前不编号。 **复核（2026-12-11）**　仓内事实已核对。双端两种页码输入均依次发 filter、page、change，页码保留 1 或 2；rowKey 传与否不改变本样本。真实请求次数和消费方是否依赖该通知需用户提供；事件迁移探索不构成 O193 缓存实现的前置门槛。
- **V-C24-02 · D052**　**列宽、窗口与测量的扩展范围**：D052 只验证固定布局、声明列宽与受控宽冲突。自动布局、百分比列、真实 Tailwind、宽度变化后的 sticky offset、列窗口 spacer 在真实应用内需单独测，不将当前 80 px 结果外推全部布局。React `Table.tsx:746` 和 Vue `Table.ts:1089` 的 `data-tiger-measured-row-height` 仅取测量 map 的首个枚举值。需先确认该诊断属性意图、组和异高行场景，再判断是否误导，不假定其为每行高度。 **复核（2026-12-11）**　原文事实已核对。固定布局样本在声明 80 px、受控列宽 200→60 px 时，实际单元格仍为 80 px；诊断属性取测量 map 首个枚举值；`data-tiger-measured-row-height` 在仓内只有 `packages/react/src/components/Table.tsx:746` 与 `packages/vue/src/components/Table.ts:1089` 两处写入，没有读取方。扩展到自动布局、百分比、sticky、spacer 与异高行须在相关方案定案前用真实应用验证。 **复核（2026-12-19）**　已验证。Chromium 加载两端 Example 的 Tailwind 样式后，固定布局首列的行内宽从 200 改到 60 px，撤销后恢复 80 px，实宽依次为 200、68.56、80 px。自动布局下短文本从 94.97 缩到 70.09 px，连续 26 个 W 的最小内容宽保持 380.36 px。容器从 480 缩到 320 px 时，25% 首列和相邻锁列偏移都从 120 变为 80 px。10 列、视口 180 px、无预渲染时，LTR 和 RTL 各横滚 360 px 后，首尾占位随受控宽度更新从 360 / 370 变到 300 / 260 px，撤销后为 320 / 240 px。稳定后连续 24 帧无新增 ResizeObserver 回调。组头无数据行下标，两条数据行高分别为 45、92 px，诊断属性取首个枚举值 45，仓内未见读取方或逐行高度约定，保留原行为。
- **V-C24-03 · D050**　**编辑和事件差异**：两端 body 的双击进入编辑条件和 number 输入提交方式不同（`packages/react/src/components/Table/render-body.tsx`、`packages/vue/src/components/Table/render-body.ts`）。使用真实浏览器比较再次双击后未提交文本、清空/非法数值、Enter/blur/选择器焦点和 `onCellChange`，若输出相同或属于框架输入差异则不统一。 **复核（2026-12-11）**　仓内事实已核对。Chromium 双端真实 Table 传与不传 `rowKey` 结果相同：再次双击后 React 的未提交文本从 draft 回到 Alpha，Vue 保持 draft；数值 25 的 Enter 与 blur 各提交一次，空值或 abc 归零且本步骤不提交，选择 Beta 各提交一次。再次双击用 `dispatchEvent` 合成。两端在再次双击后的文本不同，是否归为框架输入差异、要不要统一需用户决定；计划里没有任务或决策承接它，不构成 D050 的前置门槛。 **复核（2026-12-19）**　已验证。Chromium 中两端分别指定和省略 `rowKey`，合成再次双击后 React 回到 Alpha，Vue 保留 draft。数值 25 用 Enter 或失焦均各提交一次，清空按 Enter 或输入 abc 后失焦均显示 0 且未提交。选择 Beta 提交一次，焦点从组合框回到页面主体。基点与候选结果一致，按用户决定保留编辑差异。
- **V-C24-04 · O191、D050**　**卡片 aria 序号**：React 卡片使用 sourceIndex+1，Vue 使用 page index+1。D050 已确认非零窗口的键错位，但不能仅凭此决定排序/分页后 ARIA 应显示原始序号还是页内序号。按真实焦点与辅助技术用户可见顺序在排序、第二页、重复记录及卡片切换下核对，再决定是否统一。 **复核（2026-12-11）**　仓内事实已核对。双端卡片窗口 8–15 时 React 首卡仍为 Select row 1、Vue 为 Select row 9；序号方案需用户或辅助技术使用者在排序、分页和切换中确认。该序号取舍不构成 O191 滚动可达修复的前置门槛，D050 的键修复另由用户决定。 **复核（2026-12-19）**　已验证。用户选定页内序号。Chromium、Firefox、WebKit 中两端滚动 400 px 后切到卡片，窗口 `[8, 15)` 的复选框按焦点顺序编号 9 到 15，重复缺键记录也能区分。焦点遍历在 Chromium 和 Firefox 用 Tab，在本机 WebKit 用 Option+Tab。降序第 2 页首卡的源下标为 21，键为 `k21`，单选框名称与表格均为 `Select row 9`。Chromium 中筛选分组后的 20 行从 1 数到 20，跳过组头。按用户要求跳过真实读屏，D050 已归档，O191 的滚动可达性仍单独验收。
- **V-C24-05 · O192、O193、D049**　**真实端到端性能**：O192 的索引比较是循环推导，O193 是比较器次数，D049 是实际 render 次数，D053 是 getter 次数，均不代表毫秒、帧率或产物体积。按同一大表页面采样 mount/update/scroll 的 p50/p95 和噪声。O191/D049 同时修改时以组合试作重测，避免收益相加。 **复核（2026-12-11）**　原文事实已核对。生产包在 Chromium 149、7 轮，取 p50：10,000 行 × 40 列、首列排序、每页 50 行的分页表，挂载同步 React / Vue 为 9.8 / 13.8 ms，选择一次 3.8 / 6.4 ms，翻页 12.8 / 9.1 ms，Vue 数据为深层响应式时挂载与选择为 32.6 / 16.3 ms；10,000 行 × 10 列的虚拟表挂载 13.0 / 12.7 ms、选择 4.0 / 3.7 ms；1,000 行分 10 组的分组表挂载 67.3 / 96.2 ms、选择 29.7 / 48.0 ms。挂载、选择、翻页的 p50 到 p95 相差 0 到 3.5 ms；250 帧滚动的帧间隔 p95 均为 11.6 ms，没有超过 25 ms 的帧。另一次会话里同一分页表挂载为 11.5 / 14.3 ms，会话之间相差 1.7 / 0.5 ms，比较要在同一次会话内做。留到 O191、O192、O193 与 D049 实现后用相同页面重测挂载、选择、翻页与滚动，以同页 p50 到 p95 的差作噪声线；O191 与 D049 的组合试作单独测，不与单项相加。
- **V-C25-01 · O197**　**锁列触发的一致性**。初始声明 fixed 会全列渲染。打开 `columnLockable` 后，通过 UI 锁定首列仍保留中间列窗口。原因是包装判定读原始 columns，Table 窗口读有效 displayColumns。Vue 实际公开该 prop，React 这里仅从 JS 入口透传，窄类型无该 prop。老契约明确写“无固定列”才能开启（`packages/core/src/types/virtual-table.ts:44–48`），直接切换到 Table 能力会让既有消费者的 DOM 和焦点窗口改变。需确定初始锁列、用户锁列和隐藏锁列一致时要采用哪种行为。最低成本验证为在现有 `horizontal` 夹具再跟踪受控列设置、RTL 和左右滚动后 focus，方可考虑改公共契约。 **复核（2026-12-11）**　原文事实已核对。初始 fixed 两端均渲染 16 列，交互锁首列后仍随横向滚动保留中间窗口。受控列设置、隐藏锁列、RTL 和滚动焦点尚未核对；若拟变更锁列契约，实施前完成这些场景；它们不构成 O197 宽度解析优化的前置门槛。
- **V-C25-02 · O196**　**Vue 声明式滚动属性**。Vue 公开 `scrollToIndex` prop 源自 `packages/vue/src/components/Table/props.ts:240`，包装随后用内部 `scrollIndex.value` 覆盖（`packages/vue/src/components/VirtualTable.ts:49–60`）。待用只传 prop、挂载后改变 prop、与 ref 顺序混用三项验证，判断要不要和 O196 共用内部命令。当前 O196 实测对象是 ref 暴露方法。 **复核（2026-12-11）**　已验证。Vue 初传 5 和后改 12 时均停在顶部；ref 20 到 800 px 后改 prop 5 仍停在 800 px，回顶部重复 ref 20 仍为 0。rowKey 传与否相同；React 的 JS 透传样本也相同。声明式支持与否应与 O196 的 ref 重复滚动分开决定。
- **V-C25-03 · D054、O199**　**大导出的主线程耗时、Vue 缺省过扫描的平滑度**。401 行只验证 3 个 rAF 与字节，无真实页面的长任务与帧预算。最低成本在 Chromium 以接近 100,000 个单元格、相同 formatter 和同一输入先后运行当前及分块试作，分别采样行处理和 zip/拼接的 p50/p95。行 overscan 则选滚动频繁且每格有渲染成本的页面，记录掉帧、快速滚动和键盘导航。当前只实测了行数和范围。 **复核（2026-12-11）**　已验证。导出用 2,499 行 × 40 列、`Intl.NumberFormat` formatter，含表头正好是 100,000 格上限，在 Chromium 149 各跑 10 轮：同步 `exportData` 整次耗时 csv / markdown / xlsx 为 33.0 / 38.3 / 57.3 ms，xlsx 每轮有一个超过 50 ms 的任务，最大 126.3 ms；分帧 `runDataExport` 让出 13 次，最后一段 5.3 / 3.7 / 28.9 ms，没有超过 50 ms 的任务，同步与分帧的输出摘要一致。行 overscan 用 5,000 行 × 8 列、每格约 62 µs 的 VirtualTable：Vue 缺省 5 时帧间隔 p95 为 19.2 / 20 ms，显式 2 时均为 10.4 ms，每帧 4 行与每帧 16 行滚动时超过 20 ms 的帧由 7 / 17 帧降到 0；连按 120 次 ArrowDown 时四种配置的焦点与滚动位置序列相同。D054 改为 2 在该页面消除了超过 20 ms 的帧，公开缺省值仍由用户决定；分段耗时与复测判据记在 O199。 **复核（2026-12-19）**　已验证。D054 按 2026-12-11 批准的破坏性版本方案将 Vue VirtualTable 缺省值改为 2。Chromium 149 下用 5,000 行 × 8 列、400 px 视口、40 px 行高，基点与候选交替跑 5 轮。每帧滚 4 行和 16 行时，Vue 缺省的帧间隔 p95 从 20.1 / 20.6 ms 降到 10.8 / 10.9 ms，超过 20 ms 的帧分别从 56 / 77 帧降到 0 / 1 帧。各配置均无超过 50 ms 的帧。两端各配置每轮连按 120 次 ArrowDown，焦点逐行移动且始终在视口内，滚动位置序列一致。
- **V-C25-04 · D001**　**公开导出迁移**。D001 的仓内归宿与 actual exports 已核对。候选等价表达式与仓外调用依赖没有逐个执行。启用前先以获批候选和最少边界输入运行产物等价比较，若需要保留稳定诊断或对象引用则按迁移说明显式覆盖。 **复核（2026-12-11）**　仓内事实已核对。等价表达式的具体候选和仓外直接导入仍取决于用户批准与下游信息；在用户决定 D001 前不实施公开面删改。获批后再对候选逐项比对产物取值、诊断与对象引用，并核对迁移路径。 **复核（2026-12-20）**　已验证。D001.13（C19-F16、C20-F09）按 2026-12-11 批准的破坏性版本方案收回 13 个 Core 根公开名。在基点 4eb26d29b 的独立检出与本对话重建的当前树上，13 名逐项重放旧调用与迁移表达式共 75 组最少边界输入，产物取值、诊断与对象引用一致才记等价，70 组等价。togglePanelKey 仅 accordion 多键关闭活动项 1 组差异（旧 ['b'] 新 []），迁移说明的 isPanelActive 三元写法 10 组全部还原旧值。formatPaginationLiveText 6 组中 2 组等价，{page} 别名、重复占位只替首次、传 locale 时 Intl 分组三类差异已写入迁移说明，调用端 split/join 逐字副本 6 组全部还原旧值。运行时核对 13 名从根与全部 23 个 JS 子路径取不到，19 个保留名仍在原出口，探针输入下诊断零 devWarn。仓外下游具名导入检索等待人工验收。 **复核（2026-12-20）**　用户已批准。D001.16（C25-F11）按 2026-12-11 批准的破坏性版本方案收回 Core 根入口 24 个值和 `utils/data-export` 子路径 2 个值。开发和生产环境各重放 332 组输入（原 106 组、补充 226 组），迁移写法与 3.0.3 发布包、基点 bef2a33c8 的取值、异常、警告及对象引用关系一致。根入口和 23 个 JS 子路径的运行时与声明均不再导出这 26 名，其余导出未变。仓外具名导入、转导出、动态属性读取与类型查询等待人工验收。
