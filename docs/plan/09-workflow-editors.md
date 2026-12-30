# 编辑器、消息与工作流

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

减少重复解析、树复制和任务扫描，在编辑、消息列表和工作流组合中复验焦点与数据。

## 前置与顺序

保持公开引擎/时间/动作契约。先定权限、复制隔离和路径语义，再改 Viewer 与 Timeline 的派生；富文本清洗须复验 CommentThread。

## 任务表

| 编号 | 波次 | 端  | 任务 | 来源 | 可观察验收 |
| ---- | ---- | --- | ---- | ---- | ---------- |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

## 测试空档与折并

保留 CommentThread 的 HTML 实体、URL 和标签清洗。CodeEditor 在 FormItem 内 Replace All 须验证聚合值；ChatWindow 草稿回写及虚拟播报、NotificationCenter 的空态译文代替源码或根标记断言。Viewer 两端共四条 ActionBar 配方移入 Timeline 现有 typed-comment 用例：局部使用 Approve/Reject/Comment 与默认角色，先断言 Comment 一次提交且无弹窗，再断言 Reject 英文描述和确认前零事件。Timeline 中文 Reject 确认并入空提交，两项不重叠。保持工作流两端现有 axe helper 的入口与实际调用。

## 跨组件核对

Viewer 使用 buildWorkflowViewerTree/layoutWorkflowViewer，不依赖 OrgChart 或 Gantt。Viewer 与 Timeline 可复用按节点键给人员任务分桶；Viewer 只计其读取，Timeline 对照 N=T=1,000 时 2,000,000→3,000 次，更新中位 React 12.6→6.3、Vue 18.1→11.3 ms（C33 关联测量）。K09 在 1,000 步、200 字段页面的退回/审批试作分布重叠，只记对象数。W9 CodeEditor 替换空串是 Vue FormItem 单端接线；行模型缓存与 Core 行窗口独立计。编辑器验证要使用当前提交构建的示例，旧 Chromium 探针载于 2026-12-06 产物。

## 待验证

编号后列出关联任务或决策。按当前所缺的条件分类，结论以每条末尾的复核为准。

### 待用户输入 · 下游调用与迁移

- **V-C29-03 · D001**　D001 等待用户的公开 API 决定。需进一步确认仓外消费者和迁移窗口。 **复核（2026-12-11）**　仓内事实已核对。D001 覆盖已发布的运行时与类型名字，根／子路径导入、namespace 和类型引用均可能受影响，仓内零引用不能证明仓外零消费。需用户提供下游清单和迁移窗口并逐名决定公开面；按决定重放旧调用及对应迁移，不预选删除项。 **复核（2026-12-20）**　用户已批准。C29-F07 两个编辑器导出已按破坏性版本收回。对照 3.0.3 和改动前的包，高亮类名逐字一致，工具栏工厂保留 21 项的顺序和操作，按语言填充标签和提示，每次新建数组。Vue 和 React 默认工具栏及代码层在 Chromium 中与改动前一致。仓外消费者清单及迁移窗口等待人工验收。
  **复核（2026-12-30）**　待用户输入。默认工具栏及代码层在两端一致，缺少实际消费方清单与迁移窗口。检查下游自定义工具栏、旧导入和对象引用，确定迁移期。

### 待用户输入 · 业务样本与负载

- **V-K09-04 · O054**　**其余高价值的覆盖缺口。** runtime 活动节点的非空 `buttonPolicy.buttons` 拒绝/放行路径，以及进入后续节点时的 `auto_reject` 在 B00 未命中。先确认具体客户回归场景和最小输入再补，候选以同一活动节点可用/禁用同一动作和自动终止时的 cursor/取消任务为可证伪目标。其余分支计数可从文末重现。 `packages/core/src/utils/workflow-runtime.ts:543` · `packages/core/src/utils/workflow-runtime.ts:611` **复核（2026-12-11）**　仓内事实已核对。合成样本中同一节点上按钮 `enabled` 为 false 时 cursor 停在原节点，为 true 时实例未被拒绝；后续 auto_reject 后实例为 rejected、cursor 为 b 且 b 上任务为 canceled。具体客户回归场景和最小输入仍需用户提供，再按该场景断言按钮放行／拒绝及终止状态；这不构成 O054 既定条件分支用例的前置门槛。**复核（2026-12-29，O054）**　非前置核对：O054 未覆盖 buttonPolicy.buttons 拒绝与 auto_reject 路径。验证对话在 Node v25.5.0 以源码打包独立复现 2026-12-11 记录：活动节点 approve 按钮 enabled=false 时 reducer 原样返回实例（status active、cursor 留在原节点），enabled=true 时推进到下一节点且未拒绝；下一节点 advanced.autoDecide='auto_reject' 时节点级与任务模式（a、b 各一任务）均得实例 rejected、cursor 为 b、b 为 rejected，任务模式下 b 上任务 canceled。全量 coverage 中 workflow-runtime.ts 第 1313 行拒绝分支与第 602–605 行 auto_reject 块命中仍为 0，缺口保持；具体客户回归场景与最小输入仍待用户提供，状态保持待用户输入。
  **复核（2026-12-30）**　待用户输入。Node 探针复现拒绝、推进和自动终止，既有覆盖报告中两条目标路径仍为零。按原要求取得客户最小场景，再验证禁用动作不推进、自动驳回的游标与任务取消。
- **V-C32-02 · O241**　**回路线端点定位。** Core `appendLoops` 已有一次首 placement 索引。渲染每条 loop 时，`workflowViewerLoopGridStyle` 仍用两次 find 找端点。以 1,000 节点和 0/10/100 条合法 loopTo 在同一 Chromium probe 采端点比较、脚本与布局时长，核对重复 key 时仍取首卡、不同列宽时锚到宽卡。须先确认实际图的回路线占比及对公开 layout 变更的可见性。 `packages/core/src/utils/workflow-viewer-layout.ts:383` · `packages/react/src/components/WorkflowViewer.tsx:315` · `packages/vue/src/components/WorkflowViewer.ts:313` **复核（2026-12-11）**　仓内事实已核对。两端 1,000 节点下 0／10／100 条回线的端点查找比较为 0／10,010／100,100 次，组件为标题额外比较 0／55／5,050 次；Node 夹具证实重复键取首卡、宽卡锚为第 2 列跨 4 列。实际宿主回线占比须由用户提供；若据此考虑独立优化，再确认公开 layout 消费并验证几何，此探索不构成 O241 顺序出边优化的门槛。
  **复核（2026-12-30）**　待用户输入。已有 0、10、100 条回线的查找次数和重复键校验，缺真实宿主的回线占比。取得宿主分布及布局消费方式，再测脚本、布局时间和端点几何。
- **V-C33-01 · O056、O057**　**O056/O057 在宿主实际负载中的收益。** 独立页面已采样，见同输入。大节点夹具上，先在同页做审批并再测退回时产生约 5 ms 的假差值，隔离页面后差值落入典型组内波动。若实际页面经常退回到很早的节点或提交更大、更宽的 schema，固定这些输入并重新采集独立页面的 commit/paint 与 reducer。当前可以结算访问量和结构对象，页面节省缺少可归因证据。 **复核（2026-12-11）**　仓内事实已核对。此项实际约束 O056 和 O057；D063 是 Comment 必填事件决策，与这两项收益无关。独立页面 1,000 步／200 字段下，两端审批与退回试作和基线分布重叠；真实宿主是否常退回早期节点或提交更宽 schema 仍需用户提供负载，再按该输入独立采集 commit、布局与 reducer。现阶段仅记录访问量和结构对象，不认定页面收益。
  **复核（2026-12-30）**　待用户输入。独立页面的审批与退回分布重叠，无法确定对真实宿主的收益。提供真实退回深度和较宽表单，分别复测提交、绘制、布局与 reducer。

### 方案启动时再验

- **V-K09-01 · O054**　**条件求值与重复路径的实际成本。** `enterNode` 的 `entered` 使每轮一个 node key 最多进入一次。若一个条件节点有 C 个子节点，selector 至多求值 C 次，失配后最多再扫 C 项找 else。数值、字符串、数组 `contains` 有各自语义。成品中对同一 `expense.amount` 的两个不同谓词都不命中，getter 读了 2 次。判断是否值得复用路径分段或值，要先量同一路径、不同路径、早命中与全失配四类输入，固定 20/100/200 条边，补 Core 计时的中位和波动。缓存值会影响访问器或动态值，并须保留短路。样本中一次推进的变化若落在抖动内，按现有实现收口。 `packages/core/src/utils/workflow-runtime.ts:566` · `packages/core/src/utils/workflow-condition.ts:27` · `packages/core/src/utils/form-validation.ts:93` **复核（2026-12-11）**　原文事实已核对。200 边早命中读 1 次、全失配读 200 次；全失配同路径与不同路径 p50 分别为 0.01365、0.02322 ms，p10–p90 分别为 0.01357–0.01371、0.02315–0.02327 ms。这是 selector 微基准而非一次完整推进。若未来另行实施路径缓存，实施前应以同输入比较完整 reducer 的中位与波动、getter 和短路；该探索不构成 O054 添加条件测试的前置门槛。**复核（2026-12-29，O054）**　非前置核对：O054 仅新增条件分支 reducer 测试，未改路径缓存或条件求值实现，按 2026-12-11 复核结论不触发缓存实施前门槛测试。验证对话以 esbuild 打包源码在 Node v25.5.0 独立实测 selector 微基准（20,000 次）：O054 树 3 边对 '120'/'100'/'10' 的 p50 均 0.00021 ms、getter 读取 1/2/2 次，完整 reduceWorkflowAction 推进 p50 0.0019–0.0021 ms；20/100/200 边早命中 p50 恒 0.00012 ms，全失配同路径 0.00192/0.0095/0.01892 ms、不同路径 0.004/0.02021/0.04121 ms，与 2026-12-11 记录的 0.01365/0.02322 ms 同数量级（差异来自打包与运行方式）。若未来实施路径缓存仍须先以完整 reducer 同输入做中位与波动对比；状态保持留待实施前。
  **复核（2026-12-30）**　留待实施前。同路径与不同路径已有单函数读数，尚未实施路径缓存。若引入缓存，按相同输入测完整 reducer 中位数和波动。
- **V-K09-02 · O057**　**任务准入和逐路径写回。** 有 T 条任务时，`workflowActorMayAct` 先选 actor 的可行动任务，复制后 `currentTask` 对未传 taskId 先扫一次全任务再委托同一选择，approve/reject/transfer/addsign 又各自核对可行动性。需区分显式 ID、先后顺序、blocked 和任务转派，不能用前置结论覆盖不同选择。权限合并用 `setValueByPath` 每个可写路径浅拷贝根及沿途分支，N 个平层字段可造成重复拷贝根键。最低成本是在现有输入生成器下固定同节点任务数 20/100/1,000、分别给定/缺省 taskId。表单样本按 F=20/200/1,000 比较平层与嵌套，保留 undefined、数组、顺序覆盖和非法路径。等采样确认频繁触发并超过波动后再决定是否单独收口。 `packages/core/src/utils/workflow-runtime.ts:363` · `packages/core/src/utils/workflow-runtime.ts:1319` · `packages/core/src/utils/workflow-field-permissions.ts:208` · `packages/core/src/utils/form-validation.ts:119` **复核（2026-12-11）**　原文事实已核对。1,000 个任务的显式／省略 ID p50 为 0.08460／0.09568 ms；1,000 字段平层／嵌套合并 p50 为 1.02431／1.26225 ms，探针保留了 undefined、数组和非法原型路径。blocked 与转派由现有测试覆盖；父子路径顺序和真实触发频率尚未采样。若未来单独优化准入或逐路径写回，实施前应补顺序、转派和频率及同输入候选对照；这些探索不构成 O057 可写名单派生的前置门槛。
  **复核（2026-12-30）**　留待实施前。任务及合并有基线，未优化任务选择与父子路径写回。若启动优化，补父子路径顺序、显式任务、转派与实际触发频率对照。
- **V-K09-03 · O056、O057**　**O056、O057 的真实页面收益。** B00 的 8 份源码微基准没有工作流专项。基线 Node 是功能和访问计数。另在同机同浏览器的现有 Shell/Viewer Demo 派生可复核同量数据，分别采集状态推进、提交和展开布局，固定节点/转移/字段数，至少 20 次同类交互取 Scripting/Render 的中位与波动。用 O241–O245 的 Viewer 输入对照布局，用 O056、O057 的状态变更与提交输入对照 O247、O248 的 Timeline 渲染。实际页面改善若处在波动内，仅记录访问量。 `BASELINE.md:7137` **复核（2026-12-11）**　原文事实已核对。独立 Shell 的 1,000 步／200 字段样本中，React 退回点击到布局的中位数基线 10.6 ms、试作 11.0 ms，组内区间重叠；Vue 审批为 20.6／21.0 ms，不能结算页面节省。Viewer 已有 13 次更新及同步读布局的对照，尚缺至少 20 次同类交互的 Scripting／Rendering trace；若继续认定该页面收益，应在实施前补采，不能把 Shell 数据冒充 Viewer trace；Viewer 的探索不构成 O056 或 O057 的前置门槛。
  **复核（2026-12-30）**　留待实施前。Shell 样本分布重叠，Viewer 仅 13 次同步布局记录，不能归因页面收益。若需要页面性能结论，固定同类交互至少 20 次，分开采集脚本和渲染。
- **V-C31-03 · O237、O238**　**React CommentThread 深窗口前缀和通知 Tabs 的额外组查找。** 前者在每个可见根上复制前缀。可用 5,000 个平坦根滚到末尾、窗口初始与末尾同样渲染行数的对照，把前缀复制耗时与 O185、O186 的行测量和 O188 的滚动开销分开记录。后者的双端 `groupTabData` 为每个 tab 线性取组且预先过滤非活跃组。先用同样总通知数、逐步增加组数的真实切换样本，保证重复／缺失 key 的当前优先级和 tab 标签。两条都缺可以独立量化的收益。 `packages/react/src/components/CommentThread.tsx:717` · `packages/react/src/components/NotificationCenter.tsx:257` · `packages/vue/src/components/NotificationCenter.ts:335` **复核（2026-12-11）**　原文事实已核对。React 5,000 根评论窗口起点 9 行复制 36 项，末尾 11 行复制 54,934 项，行数不同且未能剥离纯复制耗时；需在探索前补同行数独立耗时对照。双端 2,000 通知切换现有组时组匹配 0 次，替换 groups 引用后 5／50／200 组为 15／1,275／20,100 次；重复 key 先取首组、缺 key 回退序号。此两项探索分别不构成 O237 的 Vue 节点创建或 O238 的已读状态对账门槛。 **复核（2026-12-28，O237）**　O237 已完成 Vue 窗口外行节点按需构造（Chromium 正式 dist 独立实测：5,000 条根评论作者读取数 5,000 → 10，替换 nodes 更新后 5,000 → 9；窗口内 HTML、ARIA 序号、展开回复与 SSR 与基点逐字节一致）。本项所述 React 深窗口前缀复制与通知 Tabs 组查找探索仍属非门槛观察，保持留待实施前。 **复核（2026-12-28，O238）**　O238 已完成已读状态对账索引化（Chromium 正式 dist 独立实测：5,000 条批量已读后父层刷新阶段 `id` 读取 React 12,527,526 → 30,026、Vue 12,517,527 → 20,027，关闭 `manageReadState` 前后相同；CDP TaskDuration 中位数 React 193.4 → 7.3 ms、Vue 156.0 → 4.8 ms）。本任务未改动 `groupTabData`，本项所述通知 Tabs 组查找探索与 React CommentThread 深窗口前缀复制仍属非门槛观察，保持留待实施前。
  **复核（2026-12-30）**　留待实施前。O237、O238 未触及深窗口前缀复制与 groupTabData，尚无这两项优化的对照。扩展时对比 5,000 个根项的首尾等量窗口，固定通知总数改变分组数。
- **V-C31-04 · O001**　**Bell 的分块时机需保留首次打开行为。** 当前同步依赖 Popover 和 Center。先对照后述闭包，用只有默认关闭或只有默认打开的真实消费者比较冷首次点击、面板焦点、受控打开和 SSR。没有证明可从通用 Bell 安全拆开面板，也未测网络延迟，暂不列发布候选。 **复核（2026-12-11）**　原文事实已核对。Bell 目前同步导入 Popover 与 NotificationCenter；O001 的具体范围是根命令式反馈容器，未要求拆 Bell。若另行提出 Bell 拆包，应在该扩展开工前用真实默认关闭／打开消费者及候选构建测冷首开、焦点、受控打开与 SSR；网络时延需在目标部署环境另测，该探索不构成 O001 的前置门槛。
  **复核（2026-12-30）**　留待实施前。现有同步依赖可定位，O001 未做 Bell 独立拆包。若拆包，按默认开闭、受控、SSR 和冷缓存分别测首开及焦点。
- **V-C32-01 · O245**　**任务变化下的几何复用。** 两端收到新 task 数组时，`buildWorkflowViewerTree` 和布局各执行一次。树节点承载 returnTarget，layout placements 持有树节点。若需继续降低单任务更新成本，在相同 steps 上轮流切换普通 task 状态和活动 task 的 return origin，对比 geometry 与返回标记，同时覆盖 Vue 同引用下变更 `loopTo` 或 children。只有图形坐标与卡片状态都正确时，才评估将几何单独失效的收益。 `packages/core/src/utils/workflow-timeline-utils.ts:1524` · `packages/core/src/utils/workflow-viewer-layout.ts:190` **复核（2026-12-11）**　原文事实已核对。归档的两端单任务数组替换均触发构树和布局各一次。O245 只要求 Vue 容器 class 更新不重算布局；若另行探索任务变化时的几何复用，应先以相同步骤轮换普通状态和 return origin、比较坐标与卡片标记，并验证 Vue 原位修改 loopTo／children，该探索不构成 O245 的前置门槛。**复核（2026-12-29，O245）**　O245 约束已完成；独立 Chromium 149 探针对基点与改后正式 dist 的 buildWorkflowViewerTree / layoutWorkflowViewer 计数确认 Vue 布局由 tree computed 派生后，仅换容器类名、root style / attrs、highlightPath、showRollbackPoint、labels、locale 时建树 0 次、布局由 1 次降为 0 次且卡片文案、回线 aria-label、图例与根 aria-label 均刷新为新值；替换 tasks / steps、同引用 reactive children.push 带 loopTo、原位改 loopTo、父节点原位加 loopTo 与 1→3 分叉列均建树 / 布局各 1 次并渲染新卡片与正确回线端点，returnTarget 由 tasks 驱动照常刷新，SSR 首次布局与 hydrate 正常，32 份 HTML 基点 / 改后逐字节一致。原文所列几何单独失效探索不构成关闭门槛，本轮未做该探索。
  **复核（2026-12-30）**　留待实施前。O245 已验证样式变化不重算，任务变化下单独复用几何没有实施。若要跨任务复用几何，分别改变任务状态、返回来源并核对回线与标记。
- **V-C32-03 · O245**　**Designer 校验与可见列表重算。** 浏览器单次标题输入两端均实测两次校验，一次给 change 的详情、一次供新树的 UI。选择同节点只打开 Inspector，实测校验、patch 和节点投影均为 0。要确认能否复用校验，分别用受控和非受控夹具，检查回调期间替换或修改 next 后的输入和 issues、publish 禁用、Vue 原位响应，再对照每次操作的校验数与提交时间。 `packages/react/src/components/WorkflowDesigner.tsx:1119` · `packages/vue/src/components/WorkflowDesigner.ts:246` **复核（2026-12-11）**　原文事实已核对。既有双端非受控夹具的标题输入触发两次校验，选择节点时校验、patch 和节点投影为零；受控回写、回调中替换／原位修改 next 及 publish 禁用未做同口径对照。若另行优化 Designer 校验，应在该扩展开工前分别覆盖上述输入、issues 与 Vue 原位响应，并对照校验数及提交时间；此探索不构成 O245 的 Viewer 布局门槛。**复核（2026-12-29，O245）**　O245 约束已完成；O245 仅改 Vue WorkflowViewer 的布局派生方式（computed 由 tree 派生），未触及 WorkflowDesigner 任何校验、patch 或节点投影路径，Chromium 探针 284 项断言与 32 份基点 / 改后 HTML 逐字节对照全部通过，双端 WorkflowViewer spec、composite 组 984 例与全量 coverage 11,185 例全绿。原文所列 Designer 受控回写、回调中替换 / 原位修改 next 与 publish 禁用的双校验探索不构成关闭门槛，本轮未做该探索。
  **复核（2026-12-30）**　留待实施前。O245 改的是 Viewer。Designer 的非受控基线已测，校验复用方案尚未实施。优化前核对受控回写、回调替换与原位修改、发布禁用和错误明细。
