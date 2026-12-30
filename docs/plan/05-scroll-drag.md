# 窗口、滚动与拖放

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

修复动态高度、滚动及手势订阅的生命周期，按窗口准备数据，覆盖取消与卸载。

## 前置与顺序

先验证共享偏移缓存、异常清理与基准入参，再测 Tree、List、TaskBoard 的绑定；正常松手、取消、父级接受是三个独立场景。

## 任务表

| 编号 | 波次 | 端  | 任务 | 来源 | 可观察验收 |
| ---- | ---- | --- | ---- | ---- | ---------- |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

## 测试空档与折并

Affix 测无 IntersectionObserver 的实际回退；ScrollArea 在原生横滚或 resize 后、事件派发前按键。补 Vue ScrollSpy 的 ctrl+click 与 BackTop 自定义 slot 名称优先级，`tests/core/back-top-utils.spec.ts:93–100` 的 450 是旧夹具。Tree 的 blockNode、checkStrategy、RTL 退出方向要验证实际行和键，去掉节点不存在就跳过的条件。VirtualList 还原 offsetHeight stub，滚前滚后断言不同窗口；InfiniteScroll disabled 后触发相交应无请求。TaskBoard 用真实键盘及移动拒绝取代 root 挂载，复查 React spec 的 :408、:557、:578。Marquee 在 reduce 内滚动再恢复时观察 scrollLeft 与首周期空白。

## 跨组件核对

共享拖动控制器的异常清理、卸载准入与扫描已注册目标分开计。Drag、List、FileManager 共用 list-reorder；Tree 的 drop 读取上次 dragover。ActivityFeed 重试连点及 ActivityFeed/CommentThread 禁用 IO 的滚入—离开—再滚入归 InfiniteScroll。组件生成全量键与 Core 键同步分别计；Vue VirtualList 从 1 项增加到 2 项仍只挂 1 行也需同测。两端 Table 没有逐行 callback ref，包装没有新增 resize/scroll 订阅。

## 待验证

编号后列出关联任务或决策。按当前所缺的条件分类，结论以每条末尾的复核为准。

### 待用户输入 · 下游调用与迁移

- **V-K08-04 · O052、D001**　**精简之后的覆盖与耗时、视口外部消费者**　O052 改动后按同一模式对比分支和窗口，任一保留断言失效即收回对应合并。D001 在授权可查的下游中按五个完整符号找具名导入，找到活跃消费者须先迁移或继续保留。当前实测只覆盖这些变更前的仓库状态。 **复核（2026-12-11）**　原文事实已核对。五个完整符号指 `viewport-utils.ts` 的 isMobile、isTablet、getViewportWidth、TIGER_VIEWPORT_BREAKPOINTS 与类型 ViewportQueryOptions，4 个值现在都能从 Core 根运行时取到，5 个名字都在 API 基线内；D001 只把 4 个值列为候选，类型保留。留到 O052 实现后，按同一模式对比合并前后的分支和窗口，任一保留断言失效即收回对应合并。下游检索部分取决于用户授权可查的下游清单，在此之前 D001 的视口部分保持待定。 **复核（2026-12-20）**　用户已批准。D001.04（K08-F06）按 2026-12-11 批准的破坏性版本方案收回 4 个 Core 根视口值。独立重放确认有限宽度迁移判定与旧行为仅在注入窗口宽度 -Infinity 处不同（旧 isMobile 为 true、有限判定为 false），迁移说明已写明。运行时与严格类型探针确认 4 值从根入口和全部 23 个 JS 子路径均取不到，ViewportQueryOptions 仍从根导出，API 基线差集恰含这 4 值，仓内跟踪文件无四值的根具名导入，spec 直读源文件。缺少授权可查的下游清单，五个完整符号的下游具名导入检索等待人工验收。O052 部分留到其实施后。**复核（2026-12-29，O052）**　O052 部分已验证（验证对话独立实测，Node v25.5.0，基点 d730e98）。按同一 vitest 默认模式与 V8 provider 对比合并前后：Core drag.spec.ts 62→58 例、Vue useDrag.spec.ts 14→12 例、React useDrag.spec.tsx 10 例不变，合计 86→80，精确少 6 次独立 setup。定向 3 文件覆盖逐 ID 对照：core/utils/drag.ts 语句 174/189→174/189、函数 37/38→37/38、分支 124/152→126/152（新增命中为 handleDragOver 同目标提前返回的右侧操作数，:116 三元 null 侧 2→1 仍命中）、行无丢失；list-reorder.ts 219/403、37/53、114/299，Vue useDrag.ts 33/35、19/21、7/9，React useDrag.ts 48/51、16/17、16/23 四项计数不变；全部 423 个加载源文件无任一语句、函数或分支臂命中由 >0 掉到 0，任一保留断言均未失效，无需收回合并。11 项生产变异中 10 项由保留用例变红：handleDragStart 不复制 item、不调 onDragStart、payload containerId 加错、不清偏移，handleDrop toIndex 错取 sourceIndex、不执行 resetDragState、idle guard 失效、onDrop 调两次，applyDragOver 去掉 preventDefault，Vue callbacksOf 不接 onDragStart；其中不复制 item、不执行 resetDragState、去掉 preventDefault、Vue 不接 onDragStart 四项仅由合并后保留用例唯一捕获。1 项（hover 非空后传 null 不复位 hoveredItem）在基点与改后同样存活，属既有缺口。同会话交错 4+4 轮三文件同跑文件窗口：Core 中位 18.199→13.045 ms、Vue 32.195→21.071 ms，未改的 React 对照组 32.805→33.262 ms，差异处于背景负载噪声内，不折算毫秒收益。全量 coverage（--maxWorkers=4）584 文件 11,166 例全过，statements 87.1%（65304/74969）、functions 90.76%（15147/16689）、branches 79.47%（50056/62986）、lines 90.28%（57838/64060），均不低于 83/84/76/85。D001 的五个视口符号下游具名导入检索仍待人工授权的下游清单，该部分继续留待人工验收，状态保持不变。
  **复核（2026-12-30）**　待用户输入。O052 的覆盖、变异与耗时复核已完成，D001 五个视口符号的仓外具名导入仍未知。取得获授权下游清单，按五个完整名称核查导入与迁移，并单独记录结果。
- **V-C05-03 · D001**　**三个公开 Core 工具的外部使用**：仓内跟踪文件无调用不覆盖 npm 使用、动态字符串或私有消费方。以发布包使用者的静态审查、代码检索或迁移反馈为补充。发现不能迁移的消费者时不应删除。此项仅约束 D001 的决策。 **复核（2026-12-11）**　仓内事实已核对。descriptionsTitleDomId、resolveListRowKey、isCornerResizeHandle 三个函数仍从 Core 根发货，跟踪文件里除 API 基线外只有 `descriptions-utils.ts:56`、`list-utils.ts:138`、`resizable-utils.ts:77` 三处定义，没有其他调用。其余取决于用户能否提供下游的静态审查、代码检索或迁移反馈，在此之前 D001 的这三个名字保持待定，不删除。
  **复核（2026-12-30）**　待用户输入。早期记录中的 `descriptionsTitleDomId`、`resolveListRowKey`、`isCornerResizeHandle` 已从 Core 移除，见[版本间迁移](../MIGRATION.md)。核对获授权下游的具名导入、动态访问及替代用法。
- **V-C21-05 · D001**　**公开删除外部迁移。** 25 个名字的仓外具名调用未知。选定候选后，在获授权的下游按精确名称查导入并先替换。找到活跃用法需确认旧克隆布局、样式对象或类型是否已有适用替代，再决定发布版本。 **复核（2026-12-11）**　仓内事实已核对。D001 的 Carousel 与 Marquee 表共 25 个名字，都经 `packages/core/src/utils/styles/index.ts:103,111`、`packages/core/src/utils/index.ts:37` 与 `packages/core/src/index.ts:12` 发到 Core 根，24 个值在根运行时取得到，类型 CarouselVisibilityDocument 在 API 基线里。其余取决于用户授权的下游：在那里的代码按这 25 个精确名称查具名导入。在此之前这 25 名的删除清单与发布版本不定；找到活跃用法时，先确认旧克隆布局、样式对象或类型已有适用替代，再定版本。 **复核（2026-12-20）**　用户已批准。D001.14 的 C21-F09 按 2026-12-11 批准的破坏性版本方案收回 25 个 Carousel/Marquee Core 根公开名（24 运行时 + 类型 CarouselVisibilityDocument）。基点 a60f2a544 的 api 基线含全部 45 名，styles/index.ts 对 carousel/marquee/loading-bar/progress/skeleton 5 个模块用 export * 发到根；24 个运行时名在基点独立检出从根可导入，与当前旧侧 260 组对照 0 差异。CarouselVisibilityDocument 用 NonNullable<ReturnType<NonNullable<CarouselAutoplayControllerOptions['getDocument']>>> 编译期双向恒等。3 个零仓内引用实现 resolveCarouselTabKeyboardNavigation、getCarouselDotsOrientation、getCarouselCloneAttributes 删除，其余声明保留源文件供直读，测试改源文件直读断言未动。translate3d 差异：本地表达式逐字还原旧 translateX 字符串（含负 LTR 索引旧输出 translateX(--100%) 的怪癖），getCarouselAxisTransform 替代输出 translate3d、标准非负轨道位移等价，均已写入迁移说明。运行时 44 名根与 23 个 JS 子路径取不到。仓外 25 个名字的具名调用未知，获授权下游按精确名称查导入并替换、旧克隆布局/样式对象/类型替代确认等待人工验收。
  **复核（2026-12-30）**　待用户输入。D001.14 的仓内产物及迁移替代表达已验证，25 个移除名称的仓外消费仍未知。在获授权的下游逐名搜索具名导入，确认克隆布局、样式对象及类型替代。
- **V-C23-06 · D001**　D001 的标准导出虽经发行声明和源码交叉核验，仓外命名或动态属性消费者未知。在获准的公开消费场景验证迁移与 SSR，再决定实际收窄集合。 **复核（2026-12-11）**　仓内事实已核对。Tree 与虚拟滚动的 22 个候选名字里，21 个值都在 Core 根运行时与 API 基线中，类型 TreeKeyboardContext 在基线里；保留的 getTreeVirtualAlignScrollTop 也在根上。其余取决于用户获准的公开消费场景：在那里按旧名查具名导入与动态属性读取，验证迁移表达式与 SSR。仓外的命名空间导入或动态属性读取靠静态扫描确认不了，在此之前 D001 这一组不定实际收窄的集合。 **复核（2026-12-20）**　用户已批准。D001.15 按 2026-12-11 批准的破坏性版本方案收回 C23-F16 的 21 个 Core 根值和 TreeKeyboardContext 类型，保留 getTreeVirtualAlignScrollTop。开发与生产模式各重放 397 组，迁移结果与 3.0.3 及基点一致，替代类型双向等价。仓内 Vue、React 消费示例的 SSR 输出一致，Nuxt、Next.js 构建通过；仓外具名导入、命名空间及动态属性读取排查与实际下游迁移、SSR 等待人工验收。
  **复核（2026-12-30）**　待用户输入。D001.15 已验证 397 组迁移和仓内 SSR。仓外具名、命名空间及动态属性使用未知。检索授权下游对移除导出的引用，验证替换与消费者 SSR，记录实际受影响方。

### 待用户输入 · 产品行为与契约

- **V-C20-02 · O163**　**同页混列外部标题。** `anchor-utils.ts:556–564,593–601,630–637` 的末尾快捷路径与 IO 注册过滤 root 外标题，普通 scroll 的最近项计算只要求 ID 存在。Chromium 两根夹具中，滚 A 的中段且传 `[#anchor-a,#anchor-b]` 会激活 B，滚到 A 底部改回 A，只传 A 则始终选 A。需要先决定既有混列调用与点击设计是否允许根外标题，然后在同一夹具对照初始、scroll、滚到底、切容器和点击。纯粹增加 `contains` 也须处理无可选项时的首 href 回退。 **复核（2026-12-11）**　仓内事实已核对。`anchor-utils.ts:556–564` 与 `:630–637` 的末尾快捷路径、IO 注册都按 `root.contains` 过滤根外标题，`:593–601` 的最近项计算只要求标题元素存在。Chromium 双端组件与 Core 观察器的两根夹具里，传 `[#anchor-a,#anchor-b]` 时滚 A 的中段激活 B，滚到 A 底部改回 A，只传 A 则始终选 A，IntersectionObserver 可用与禁用结果相同。其余取决于用户是否允许既有混列调用与点击设计带根外标题，在此之前 O163 保持现状；若允许，补 `contains` 时要同时处理没有可选项时回退到首个 href 的分支。
  **复核（2026-12-30）**　待用户输入。双根样本中滚动根 A 中段会激活 B 的标题，末尾又回到 A。O163 未改变这一契约。确认消费者是否允许根外标题，再复测点击、切容器、无候选回退与 scroll/IO 一致性。

### 待用户输入 · 设备与读屏

- **V-C30-01 · D060、D061**　**真机频率与终点契约**。当前触摸取消与末点差用合成事件控制时序。用安装好的 WebKit 和一台实际触摸设备复测滚动接管后的取消、触摸序号变化、滑出后返回、快速松开和列容器可滚动。分别记实际触发率及回调次数。末点变更沿 D037 的发布决策。 **复核（2026-12-11）**　仓内事实已核对。跟踪文件里没有 `touchcancel` 监听，板级非被动 `touchmove` 只看 tracker 的 engaged（`packages/core/src/utils/task-board-drag.ts:292–301`），`onTouchEnd` 保留该值（`packages/core/src/utils/task-board-utils.ts:528–532`）。页内合成触摸在 Chromium 与 WebKit 双端复现两项，各提交 1 次：取消后上一张卡仍在拖动态，下一次拖另一张卡提交的是上一张；触摸放到另一块看板的同名列时来源看板提交、目标看板 0 次。Chromium DevTools 可信触摸 16 个场景里，序号变化被浏览器拆成两次点按、0 次提交；滑出后返回 1 次、移动后立即松开 6 次、停顿后在末点松开 4 次，都按末点各提交 1 次。末点差只出现在同一任务里派发末次 move 与 end 的合成序列。落到列体的滑动由浏览器接管，只发 pointercancel、不发 touchcancel，列体滚动 103–143 px；落在卡片间 12 px 间隙的触摸会落到下一张卡并变成拖动，拖动提交过一次后列体滑动全部被 preventDefault，点一张卡后才恢复。其余取决于一台实际触摸设备，本机 WebKit 页内不能构造 Touch、本机 Firefox 未启用触摸拖动；在此之前 D060、D061 只有合成事件与模拟触摸的数据。 **复核（2026-12-19）**　用户已批准。D060 的合成部分已独立重放验证。Chromium 合成 touchcancel 后取消本身 0 次移动提案，拖动态与落点清空，下一次成功拖动提交自己的源卡（Core 探针第二次手势由误提交 c1 todo→todo 0 改为提交 c4 doing→todo 0，双端 task-board-01 示例组件第二次拖动提交卡 3，受控与非受控、列拖动、跨类型均通过）。板级滚动拦截改为同时要求 active 与 engaged，取消后与普通放下后的列体滚动拦截各由 10/10 降为 0/10。普通放下、Esc、键盘、卸载与 SSR 挂载前不触 DOM 均通过；真机触摸（取消触发率、触摸序号变化、滑出后返回、快速松开、列容器可滚动）与 D061 部分等待人工验收。 **复核（2026-12-19）**　用户已批准。D061 合成部分已独立重放验证。Chromium hasTouch 控制器探针基线/修复对照，跨板同 id 列、嵌套板列、先经本板有效列再空白松手、反向跨板与数字 id 跨板的来源板提案各由 1 次降为 0 次（基点复现 A 收 [a1,a,b,0] 一次），板内有效移动、滑出返回与板内数字 id 仍各提交 1 次，数字 to=2 保持数字类型；双端真实受控 TaskBoard 双板验收手势 0/1/0，受控回写正确，放下后列体滑动 0/10 拦截、拖动中 10/10，D060 取消收尾与滚动守卫无回退，SSR 挂载前不触 DOM；真机触摸（跨板放下、取消触发率、触摸序号变化、滑出返回、快速松开、列容器可滚动）等待人工验收。
  **复核（2026-12-30）**　待用户输入。D060/D061 已做合成触摸和受控双板验证，但没有触控实机取消频率与触点变化证据。在触控设备记录跨板放下、滚动接管、触点变化、滑出返回和快速松开。

### 方案启动时再验

- **V-C20-01 · O156、O159**　**Anchor/ScrollSpy 同根重复扫描和滚动锁时间窗。** L=500、四实例的实际派发 p50/p95 是 0.6/0.8 ms，当前测量说明重复布线下几何成本线性增加，浏览器仍在同一同步派发中处理。多容器只滚动其中一个时，其他三个根保持原活动项，不能将其扫描当作可省开销。合并 handler 只省回调，不能直接消除几何扫描。共享几何快照或 rAF 要先验证不同 bounds/offset、滚动回写里的同步 DOM 改写、锁住期间 `last` 更新（`anchor-utils.ts:606–625`，两端回调才查锁）和 IO/MO/resize 同帧顺序。最低成本为两个同根实例监听真实页面的相邻标题，其中首个 callback 同步改标题位置，再对照候选的即时 `aria-current`、回调顺序、布局次数和 p95。独立节流会改变公开回调时间，只有等价窗口可直接排期。 **复核（2026-12-11）**　原文事实已核对。`anchor-utils.ts:606–625` 的 `last`、`gatedEmit`、`onUserScroll` 与两端回调入口先查锁的写法属实。重跑 Core 探针，同根 500 标题、4 个订阅时每次 scroll 读 2,004 次矩形、查 2,000 次 ID，p50/p95 为 0.6/0.8 ms（81 次采样）；四个独立根各两个订阅、只滚其中一个时，其余三个根的活动项保持初值。补测留到有人提出共享几何快照或 rAF 的任务开工前，届时用两个同根实例监听真实页面的相邻标题，让首个回调同步改标题位置，对照候选的即时 `aria-current`、回调顺序、布局次数和 p95。计划里没有任务做这项合并，不构成 O156、O159 的前置门槛；O159 改成 scroll 与 scrollend 二选一后，要在实现时复核锁定期间 `last` 的更新与同帧顺序不变。 **复核（2026-12-24）**　O159 部分已验证（验证对话独立复测，O156 已归档；共享几何快照或 rAF 的补测仍留到有任务提出时。Chromium 149.0.7827.55，正式 dist 打包，独立基点 worktree `0ac1fad00` 与改后各跑）：① 自然滚动对照 2 轮 × 2 档 `holdUntilScroll`（false/true）× 2 次重复 × 4 种模式（`auto` 瞬移 1600、`stepped` 40ms 步进、`stepped-fast` 16ms 步进、`smooth` 平滑滚动）共 32 组对 32 组，记录 observer `scroll` 回调、IO 回调与触发的 `onChange`（含锁中 `last` 更新序列与丢弃计数）、`scrollend`→解锁顺序（锁 `scrollend` 监听后注册的 `{once:true}` 回调读到 `isLocked()===false`）及解锁后首次 `onChange`（`locked` 标志）与值，基点与改后确定性字段 0 差异。锁中 `last` 更新序列在 `holdUntilScroll=false` 下 `auto`/`smooth` 分别为 `[#vc20-s3]`（丢弃 1）与 `[#vc20-s1,#vc20-s2,#vc20-s3]`（丢弃 3），`true` 下 `smooth` 多最开始的 `#vc20-s0`（丢弃 4），与 `last` 初值及 `following` 规则一致；步进模式因步进停顿触发 Chromium 原生 `scrollend` 提前解锁（`false` 锁中 0 次、`true` 锁中 1 次 `#vc20-s0`），两边一致；解锁后自然静止无额外 `onChange`，解锁后再跳至 2500 px 的首次 `onChange` 均为解锁态 `#vc20-s5`。② 受控锁窗口对照（捕获阶段暂拦提前到达的原生 `scrollend`，锁内存活期依次驱动 scroll、IO 回调、resize 及同帧 scroll→IO→resize 交错，随后放行并派发 `scrollend`）2 档 `holdUntilScroll` × 3 次重复 × 2 轮共 12 组对 12 组：锁内 `onChange` 序列（来源 `scroll`/`io`/`resize` 交错、`last` 由 `#vc20w-…-1→2→3→5→6→7` 依次更新、丢弃 6 次）完整有序序列、同帧回调嵌套顺序、`beforeDispatchScrollEnd` 时 `isLocked()===true`、锁 `scrollend` 处理后紧接监听读到 `unlocked=true`、解锁后首次 `onChange` 为 `#vc20w-…-8`（解锁态），基点与改后逐项 0 差异。两端消费方组件源码未改，回调仍只在锁外接收。共享几何快照或 rAF 的补测届时按本条写明的方法在对应任务提出时再做。
  **复核（2026-12-30）**　留待实施前。O156、O159 的自然滚动、锁窗口及回调顺序已核对，共享几何快照或 rAF 方案并未排期。若以后提出共享快照或合帧，复测同步改标题位置、锁内 last 更新与 IO/resize 顺序。
- **V-C30-03 · O234**　**指针命中合并**。共享控制器的 List 探针确认每次活跃移动命中一次，尚无保持滚动与跨容器接线的 A/B。最小补测在坐标静止但列体/外部滚动改变、遮挡/捕获、源目标同 ID、源位移先更新的场景对照一次移动的同步通知、布局和落点。若只减少重复通知且回调、顺序和拖动预览一致，再排期。样本见同输入。 **复核（2026-12-10）**　原文事实已核对。List 探针里两端 20 与 200 行、同一行附近反复移动和交替两行各 48 次移动都命中 48 次，空闲与未越阈值各 12 次都是 0 次；200 行时命中函数累计 React 6.8 / 26.1 ms、Vue 7.6 / 4.4 ms。补测留到指针命中合并被提出排期之前：在坐标静止但列体或外部滚动改变、遮挡与捕获、源目标同 ID、源先位移四类场景里，对照一次移动的通知次数、布局次数与落点；只减少重复通知且回调、顺序和拖动预览一致才排期。O234 做的是注册表派生，不含命中合并，不构成 O234 的前置门槛。 **复核（2026-12-27，O234）**　O234 已归档（仅注册表派生，不含命中合并），本项留待后续命中合并排期前补测。
  **复核（2026-12-30）**　留待实施前。O234 只优化注册表派生，明确未实施命中合并，该性能取舍属于后续可能的独立工作。若提出合并，再测滚动、遮挡、跨容器、相同 ID 与同步回调顺序。
