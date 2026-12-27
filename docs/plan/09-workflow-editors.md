# 编辑器、消息与工作流

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

减少重复解析、树复制和任务扫描，在编辑、消息列表和工作流组合中复验焦点与数据。

## 前置与顺序

保持公开引擎/时间/动作契约。先定权限、复制隔离和路径语义，再改 Viewer 与 Timeline 的派生；富文本清洗须复验 CommentThread。

## 任务表

| 编号 | 波次 | 端   | 任务                                                           | 来源    | 可观察验收                                                         |
| ---- | ---- | ---- | -------------------------------------------------------------- | ------- | ------------------------------------------------------------------ |
| O054 | W5   | 测试 | 现有用例未覆盖审批按表单值进入条件分支                         | K09-F01 | 同一审批操作按输入的表单值进入正确条件分支。                       |
| O055 | W5   | 测试 | 两份 Core spec 各有重复的退回场景构造与权限派生                | K09-F02 | 复用已有退回场景，保留权限结果及工作流状态断言。                   |
| O225 | W3   | 双端 | MarkdownEditor 在隐藏预览时仍解析并清洗全文                    | C29-F01 | 隐藏预览不调用 renderer；重新开启显示最新安全 HTML。               |
| O226 | W3   | 双端 | CodeEditor 命中高亮缓存仍拆分全文，单字符编辑触发全文重新分词  | C29-F02 | 稳定内容不拆全文，局部编辑只重分必要行，高亮与行号等价。           |
| O227 | W3   | 双端 | Vue CodeEditor 的 bind Replace All 会清空仍显示原文的 FormItem | C29-F03 | FormItem 内 Replace All 保留聚合输入，双端值和事件正确。           |
| O228 | W3   | 双端 | 内置高亮器与 CodeEditor 默认分支重复映射同一 token             | C29-F04 | 默认 token 映射复用一处，高亮主题与自定义 highlighter 一致。       |
| O229 | W3   | 双端 | Markdown 和富文本分别实现相同的转义与快捷键匹配                | C29-F05 | 实体转义和热键匹配共用规则，现有公开名及清洗行为一致。             |
| O230 | W5   | 测试 | 复制与 Vue 富文本输入存在可合并的重复挂载用例                  | C29-F06 | 少三次重复挂载并合并 Vue 输入断言，保留失败和事件顺序。            |
| O237 | W3   | 双端 | Vue CommentThread 窗口外仍为每条展开后的评论创建节点           | C31-F01 | Vue 窗口外不为全部评论创建节点，展开和可见回复保持。               |
| O238 | W3   | 双端 | NotificationCenter 批量已读回写时为每条覆盖重新扫描通知        | C31-F02 | 批量已读不为每个覆盖项重扫通知，状态和排序相同。                   |
| O239 | W3   | 双端 | Vue ChatWindow 禁用自动滚动时停止播报虚拟对话                  | C31-F03 | 关闭自动滚动后追加消息仍播报，视口位置不变。                       |
| O240 | W5   | 测试 | Vue ChatWindow 的源码断言与两端通知空态挂载可缩减              | C31-F05 | 移除源码字符串断言与两个空态独立挂载，保留草稿和文案。             |
| O241 | W3   | 双端 | Viewer 放置顺序节点时逐次回扫已生成的连线                      | C32-F01 | 顺序节点复用首条出边，不逐个回扫，几何与边相同。                   |
| O242 | W3   | 双端 | Viewer 为深层分叉反复计算同一子树的尺寸                        | C32-F02 | 同一深分叉的 Box 只求一次，平铺小图无明显退化。                    |
| O243 | W3   | 双端 | Viewer 每张卡片标注出边时反复扫描整组连线                      | C32-F03 | 渲染节点复用出边索引，首条标注与回路线仍正确。                     |
| O244 | W3   | 双端 | Viewer 渲染每张人员卡片时过滤整张任务表                        | C32-F04 | 人员卡片按节点键取任务，不逐卡扫描全表。                           |
| O245 | W3   | 双端 | Vue Viewer 只改容器类名时也重算全图布局                        | C32-F05 | Vue 仅换外壳 class 不重算几何；实际数据/尺寸仍更新。               |
| O246 | W5   | 测试 | 两端 Viewer spec 重挂 ActionBar 覆盖确认配方                   | C32-F06 | 四条 Viewer 配方移入两端 Timeline；Comment 无弹窗，Reject 待确认。 |
| O247 | W3   | 双端 | Timeline 每次重建条目时复制同一棵步骤树四次                    | C33-F01 | 投影对同一步骤树规范化一次，公开函数返回值仍彼此隔离。             |
| O248 | W3   | 双端 | Timeline 内建动作条把已排序的动作再排一次                      | C33-F02 | 内建路径仅排序一次，独立 ActionBar 仍可接受乱序输入。              |
| O249 | W3   | 双端 | Vue DetailShell 丢弃没有子节点的原生插槽内容                   | C33-F03 | Vue 无子节点的原生 slot 内容仍能呈现。                             |
| O250 | W5   | 测试 | Reject 中文确认文案与空提交断言可共用一次挂载                  | C33-F04 | 中文确认文案在空提交用例中验证，必填为空时不关闭。                 |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

### O054 现有用例未覆盖审批按表单值进入条件分支

- **现状**　`reduceWorkflowAction` 审批完成后由 `completeNode` 查找下一节点并经 `enterNode` 进入 `selectWorkflowConditionBranch`。`enterNode` 行 592 的条件节点一侧未命中，行 594 的命中与兜底两侧均未进入。 定位于 `packages/core/src/utils/workflow-runtime.ts:711`、`packages/core/src/utils/workflow-runtime.ts:592`、`tests/core/workflow-viewer-layout.spec.ts:63`。
- **实施**　在 runtime spec 加一条表驱动的审批推进场景。树为活动审批 → 条件节点（else 排首、`expense.amount gt 100`、`expense.amount gte 100`）→ 结束。用字符串 `'120'` 验首个命中与未入选节点持续 pending，用 `'10'` 验 else，移除 else 后验活动 cursor 留在条件节点。审批入选节点后应到结束且其余分支仍 pending。用例从节点、实例状态和 cursor 断言，至少覆盖一次 selector 调用。其他运算符按实际回归选择。
- **收益（实测依据）**　该生产路径对应的文件在 B00 为 0/51 statements、0/7 functions、0/66 branches、0/35 lines。用一个 reducer 场景覆盖选择与推进两个相连的行为。补入后的覆盖率和用例耗时待测。
- **消费方与回归**　Vue 和 React 的 Shell `submitAction` 通过同一个 Core helper 先合并表单，再推进实例。只读及隐藏字段保留原值，这决定实际进入的分支。Viewer 和 Timeline 现有双端布局、路径展示、键盘与 axe 验收仍各自保护 UI 接线。条件模块头注释与类型注释把设计器和查看器也写成 selector 消费者，应从真实调用链核对消费者。 `packages/core/src/utils/workflow-detail-shell-utils.ts:74` · `packages/vue/src/components/WorkflowDetailShell.ts:120` · `packages/react/src/components/WorkflowDetailShell.tsx:115` · `packages/core/src/utils/workflow-condition.ts:1` · `packages/core/src/types/workflow-timeline.ts:86`
- **本地验证**　`pnpm exec vitest run tests/core/workflow-runtime.spec.ts`、`pnpm test:coverage:report`、`pnpm exec vitest run tests/core/w10-shell.spec.ts`、`pnpm test:group:composite -- --filter WorkflowDetailShell`。

### O055 两份 Core spec 各有重复的退回场景构造与权限派生

- **现状**　两个 `chain` 均构造 start/a/b/c，c 的 pending 用了显式值和 `task` helper 的同值默认。两个 `countersign` 均构造三名任务。 定位于 `tests/core/workflow-runtime.spec.ts:501`、`tests/core/workflow-runtime.spec.ts:765`、`tests/core/workflow-runtime.spec.ts:246`、`tests/core/workflow-runtime.spec.ts:387`。
- **实施**　上移两个共享 fixture，合并一条 direct 及一条纯度用例。清掉 reject spec 用第二次 `linear()` 创建的新对象做身份比较的空断言。成功动作返回新对象及原始数据隔离由现有 comment 用例验证。两文件无固定等待，时间戳是数据输入。估计减 2 个用例，12.516 ms 的原窗口总和主要用于确定此项优先级。 `tests/core/workflow-runtime.spec.ts:169` · `tests/core/workflow-runtime.spec.ts:624`
- **收益（估算依据）**　两个 spec 可由 61 例缩至 59 例，估计净少约 40–55 行，口径独立于 O054 和 D001。B00 的 49/12 例窗口分别为 9.236/3.280 ms，定向复跑为 9.152/3.256 ms。两组是各自模式的文件窗口，合并后的耗时与覆盖率待验证。 `BASELINE.md:4548`
- **消费方与回归**　Core 保留旧节点级状态、任务级会签/或签/依次审批、direct 与 resequence、嵌套路径、只读/隐藏及不可变语义。Vue/React 的 Timeline 动作 payload、Dialog/键盘、详情 slots/children、axe 与 Viewer 的浏览器 overflow 焦点仍由相应层验收。 `tests/react/WorkflowTimeline.spec.tsx:443` · `tests/vue/WorkflowTimeline.spec.ts:410` · `e2e/interaction.spec.ts:85`
- **本地验证**　`pnpm test:coverage:report`。

| 可观察行为                                        | 对照                                                                                                                                                          | 收口后保留的验证                                                                                                                                                                                               |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 三人会签未完保持 active，加签只阻挡操作者并可恢复 | `tests/core/workflow-runtime.spec.ts:246` 与 `tests/core/workflow-runtime.spec.ts:387`                                                                        | 共用 fixture，保留 starter/首尾角色差异或在原用例显式补上。会签进度、前/后加签、blocked 及任务 origin 的断言各自保留。                                                                                         |
| 直接退回暂停 c、跳过 b 并恢复 c                   | `tests/core/workflow-runtime.spec.ts:501` 与 `tests/core/workflow-runtime.spec.ts:765`，用例在 550、782 行                                                    | 合并 fixture 与 direct 用例。保留中间 b 的节点和任务状态、c 被暂停时拒绝显式动作、候选仅 start、`resumeToNodeKey` 设置/清除。目标审批保留一种 task 选择，另有现有用例覆盖显式和隐式选择。保留独立 resequence。 |
| 权限派生兼顾可见、校验与不改输入                  | `tests/core/workflow-field-permissions.spec.ts:62`、 `tests/core/workflow-field-permissions.spec.ts:71` 与 `tests/core/workflow-field-permissions.spec.ts:83` | 原对象深等断言放进已有 approve 派生。readonly 用例保留可见名称和禁止编辑断言，去掉对 amount 缺席的重复查找。保留隐藏和禁用字段的校验断言。                                                                     |
| 输入缺少映射的发起字段可编辑                      | `tests/core/workflow-field-permissions.spec.ts:49` 与 `tests/core/workflow-field-permissions.spec.ts:99`                                                      | 第一条标题声称验证 unmapped，但三个可见字段均有映射。只校正标题，或把未映射字段可编辑断言放到现有无映射样本。                                                                                                  |

### O225 MarkdownEditor 在隐藏预览时仍解析并清洗全文

- **现状**　Vue 在 setup 立即调用一次，随后监听值和 renderer，200 ms 后重算。React 的 state 初始化与 effect 也无视 `panes.preview`，effect 在浏览器首挂和依赖改变后排队。macOS 27.0.1／Apple M4，Node 25.5.0、esbuild 0.28.1 内存编译当前源码，8 次预热、31 次计时。 定位于 `packages/core/src/utils/markdown-editor-utils.ts:120`、`packages/vue/src/components/MarkdownEditor.ts:181`、`packages/react/src/components/MarkdownEditor.tsx:190`。
- **实施**　两端按 `panes.preview` 调度，预览隐藏时跳过初值计算、取消在途计时。恢复可见时从最新 value 和 renderer 生成内容。持续可见时保留 200 ms debounce，首个可见 SSR 输出仍同步可用。按实测的大样本，每次隐藏输入稳定后可少执行 1 次回调，当前该回调的页面中位数为 Vue 24.0 ms、React 25.1 ms。收益限于该回调。
- **收益（实测依据）**　隐藏预览时的解析次数及单次耗时已测，验收目标为对应调用归零。整页帧率和真实文档分布未测。
- **消费方与回归**　双端 MarkdownEditor 的受控 mode、窄屏 split 单 pane 切换、renderer 替换、组件卸载、富文本清洗和可见首屏。预览 renderer 的隐藏态调用会减少。示例的自定义 renderer、预览 ARIA 与滚动联动需要保留。 `packages/core/src/utils/markdown-editor-utils.ts:120` · `skills/tigercat/references/shared/props/markdown-editor.md` · `examples/example/vue3/src/pages/MarkdownEditorDemo.vue` · `examples/example/react/src/pages/MarkdownEditorDemo.tsx`
- **本地验证**　`pnpm exec vitest run tests/core/markdown-editor-utils.spec.ts tests/vue/MarkdownEditor.spec.ts tests/react/MarkdownEditor.spec.tsx`。

| 行数／B     | Vue edit             | Vue split            | React edit           | React split          |
| ----------- | -------------------- | -------------------- | -------------------- | -------------------- |
| 120／1679   | 1.60［0.90–1.70］    | 1.10［0.60–1.20］    | 1.70［0.50–1.80］    | 1.00［0.70–1.60］    |
| 1200／16799 | 7.20［6.60–7.70］    | 5.60［5.00–9.20］    | 7.30［2.10–10.40］   | 5.70［4.80–7.10］    |
| 6000／83999 | 24.00［15.20–26.80］ | 16.60［15.20–19.40］ | 25.10［20.90–27.20］ | 15.80［13.80–16.70］ |

### O226 CodeEditor 命中高亮缓存仍拆分全文，单字符编辑触发全文重新分词

- **现状**　`buildCodeEditorLineModels` 先拆全文，缓存 miss 又在 `rowsFromHighlighter` 拆一次。缓存只有最后一个 `language + theme + highlighter.name + value` 与 adapter 函数，命中仍重建每行 model。源码 benchmark 用 TypeScript、light、等长末字符编辑、Node 25.5.0／esbuild 0.28.1／Apple M4，8 预热＋31 次独立调用，计时含完整函数。 定位于 `packages/core/src/utils/code-editor-utils.ts:700`、`packages/core/src/utils/code-editor-utils.ts:681`。
- **实施**　先在现有缓存记录原文和拆分行，命中复用同一份行文本，miss 把首次拆分传给内置和自定义分支。比较既有键字段与 adapter 函数引用，需生成 token 后再发布缓存。可核对的首步收益是 hit 拆行 1 → 0、miss 2 → 1，保留新 row model。进一步只在确认默认 tokenizer 的样式映射缓存约定后复用相同位置、相同文本的内置 token。5000 行末字符编辑有 4999 行可复用。当前 4.7512 ms 是 5000 行整次 Core miss 的实测中位数，可用作同口径下分词节省的理论上限。页面 24 ms 级提交另含框架和 DOM 开销。
- **收益（估算依据）**　命中与整段重新分词耗时已实测，复用拆行和逐行分词的实际节省待实现后测。
- **消费方与回归**　双端 CodeEditor、其 Core 根具名导出和自定义高亮 demo。必须保留 highlighter 函数身份、`highlightLine` 优先、`highlightCode` 的全文和缺行回退、语言主题失效、活动行/行号/IME 与多实例相互替换时的正确性。颜色映射 `tokenClassesLight/Dark` 具名可写，逐行缓存前要核实映射变化和 token 引用别名。`value` 仍是文本域真实来源，键盘和可访问性不能随缓存更改。
- **本地验证**　`pnpm exec vitest run tests/core/code-editor-utils.spec.ts tests/core/code-highlighter.spec.ts tests/vue/CodeEditor.spec.ts tests/react/CodeEditor.spec.tsx`。

| TypeScript 行数／B | 光标变更命中 ms，p50［p10–p90］ | 末字符变更未命中 ms，p50［p10–p90］ |
| ------------------ | ------------------------------- | ----------------------------------- |
| 100／4499          | 0.0027［0.0023–0.0062］         | 0.1167［0.1093–0.1183］             |
| 1000／44999        | 0.0233［0.0208–0.0246］         | 0.9156［0.8783–1.0197］             |
| 5000／224999       | 0.1143［0.1112–0.1244］         | 4.7512［4.5497–6.0666］             |
| JavaScript 行数／B | Vue 光标                        | Vue 编辑                            | React 光标        | React 编辑           |
| ---                | ---                             | ---                                 | ---               | ---                  |
| 100／3699          | 1.30［0.50–1.70］               | 3.40［1.20–6.30］                   | 1.10［0.50–1.90］ | 3.10［2.50–4.50］    |
| 1000／36999        | 3.90［1.60–4.40］               | 8.60［8.00–10.60］                  | 2.50［2.00–4.70］ | 8.80［8.50–9.50］    |
| 5000／184999       | 5.40［3.70–6.30］               | 24.40［23.60–25.80］                | 6.20［6.00–6.70］ | 24.70［23.80–26.50］ |

### O227 Vue CodeEditor 的 bind Replace All 会清空仍显示原文的 FormItem

- **现状**　Vue 文本域从 `code` 读取 `modelValue → FormItem string → internalValue`，而 bind 查找、替换与括号匹配各自直接取 `props.modelValue ?? internalValue.value`。React 三处均使用聚合 `code`。 定位于 `packages/vue/src/components/CodeEditor.ts:143`、`packages/vue/src/components/CodeEditor.ts:398`、`packages/react/src/components/CodeEditor.tsx:289`。
- **实施**　Vue 三处统一读 `code.value`。不添加第二套绑定状态或改动 Core 表单 helper。验收输入的三处行为与 React 对齐。
- **收益（实测依据）**　表单内开启 bind 的查找和括号标记可失效，批量替换可将已填数据写成空串。
- **消费方与回归**　Vue 独立 local、显式 modelValue 和 FormItem 控制绑定。通过既有 `commitValue` 发更新及 change，FormItem 仍应读写同一字段并保留 ARIA 注入。双端 bind、W9 CodeEditor 演示消费此入口。
- **本地验证**　`pnpm exec vitest run tests/vue/CodeEditor.spec.ts tests/react/CodeEditor.spec.tsx`。

### O228 内置高亮器与 CodeEditor 默认分支重复映射同一 token

- **现状**　`code-highlighter.ts:14–23` 先 tokenize 行，再将 `Token.value` 映成 `text`、按主题取 class，有 class 才附属性。`code-editor-utils.ts:670–675,697` 做相同映射。B00 Core 实测覆盖 5 个语言、2 个主题和 3 类行样本，30 对输出逐项一致。 定位于 `packages/core/src/utils/code-highlighter.ts:14`、`packages/core/src/utils/code-editor-utils.ts:670`、`packages/core/src/utils/code-utils.ts:120`。
- **实施**　在 tokenizer 所在文件保留单一私有行转换，让内置高亮器和默认分支复用。可把原高亮器常量定义与转换放在一起，并从现有文件转导出同一绑定。根具名导出数不增长，读取 Code 的普通子路径不引入编辑器 tokenizer。各自的公开 adapter 选择与 fallback 不需要改写。
- **收益（估算依据）**　移除一段 4 行的 text/class 转换和一次多余的类型断言，维护一份映射。
- **消费方与回归**　两端 CodeEditor 默认高亮，双端示例中的 `builtinCodeHighlighter`，以及显式传入该适配器的 Code 消费者。保持文本节点输出、空行无 token、dark class、adapter 包装器身份和根声明。Code 检查无 adapter 时仍简单显示文本。
- **本地验证**　`pnpm exec vitest run tests/core/code-highlighter.spec.ts tests/core/code-editor-utils.spec.ts tests/core/code-utils.spec.ts tests/vue/CodeEditor.spec.ts tests/react/CodeEditor.spec.tsx tests/vue/Code.spec.ts tests/react/Code.spec.tsx`、`pnpm api:baseline:check`。

### O229 Markdown 和富文本分别实现相同的转义与快捷键匹配

- **现状**　`escapeMarkdownHtml` 和 `escapeHtml` 对 `& < > " '` 使用同序同实体替换，`escapeAttribute` 另转义反引号。`markdownHotkeyMatches` 与 `parseHotkey + matchesHotkey` 的空白清理、大小写、末段键、Ctrl/Cmd/Meta 归并、Shift/Alt 严格匹配一致。B00 Core 探针 7 个快捷键串 × 5 个键 × 16 组修饰键共 560 对一致。 定位于 `packages/core/src/utils/markdown-editor-utils.ts:143`、`packages/core/src/utils/rich-text-editor-utils.ts:646`、`packages/core/src/utils/markdown-editor-utils.ts:513`。
- **实施**　Markdown 热键包装调用已存在的 `matchesHotkey(event, parseHotkey(hotkey))`。实体转义提为单一私有函数，`escapeMarkdownHtml` 继续按原名公开。两文件已有 Markdown → RichText 的依赖，抽取时避免反向导入或把私有函数转导出到根。保留 Markdown 属性额外的转义以及 sanitizer、工具栏策略和 renderer 的各自调用链。
- **收益（估算依据）**　两段实现可共用，省一份 7 行实体转义、约 10 行热键解析和匹配分支，不推算运行时节省。
- **消费方与回归**　两端 Markdown/RichText 工具栏、富文本 engine、双端 CommentThread 的 `sanitizeHtml`。保留已知 URL、引号、标签清洗与富文本内容转换的安全契约，保留默认按钮、快捷键优先级和键盘焦点。`nextToolbarRovingIndex` 已共用，ImageAnnotation 也消费该函数，不需要移动其 RTL 行为。
- **本地验证**　`pnpm exec vitest run tests/core/markdown-editor-utils.spec.ts tests/core/rich-text-editor-utils.spec.ts tests/core/rich-text-engine.spec.ts`、`pnpm test:group:advanced`、`pnpm test:group:composite`。

### O230 复制与 Vue 富文本输入存在可合并的重复挂载用例

- **现状**　已在 Vitest 4.1.10／Node 25.5.0 跑 14 个文件，423／423 通过，Core 186、React 117、Vue 120。下表保留各行为的捕获点。覆盖率是 B00 单独运行，9 个文件至少一列低于全仓阈值，逐文件差异和原始数字见后文。 定位于 `tests/vue/Code.spec.ts:177`、`tests/react/Code.spec.tsx:192`。
- **实施**　删 3 个被更强用例包含的短用例，合并 Vue 富文本的两个事件断言。目标定向 case 423 → 419，当前实测不足以推断改后时间和覆盖率。
- **收益（估算依据）**　合并后目标少 4 次挂载和用例。B00 的 14 个文件都在全仓最慢 20 名之外。这次定向样本中拟归并的 4 个用例窗口约 3.70 ms。用例窗口之和仅供规模参照。
- **消费方与回归**　保留双端复制的成功、失败、重置、语言与事件，保留所有编辑器双端生命周期、键盘/焦点、ARIA、10 次组件隔离 axe 调用、独立 axe、浏览器与类型契约。尤其保留 RichTextEngine 的 readOnly、disabled、destroy、上传晚到和外部引擎案例。
- **本地验证**　`pnpm test:coverage:report`、`pnpm test:a11y`。

| 当前重复的 setup                                                              | 保留的用例及能捕获的回归                                                                                                   |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Vue `Code.spec.ts:89` 单独挂载，只查初始 Copy                                 | `:177` 用同样 `copyFailedLabel`，按初始 Copy 点击，检查已拒绝 clipboard 后出现 Nope 且无 copy 事件。`:83` 保留默认英语断言 |
| Vue `Code.spec.ts:73`、React `Code.spec.tsx:75` 分别只查禁用复制时按钮缺席    | 保留两端各自 `:192`，同时查按钮缺席与 clipboard spy 为空                                                                   |
| Vue `RichTextEditor.spec.ts:218,228` 分别改 contenteditable HTML 并触发 input | 保留 `:218` 的一次输入，同时断言 `update:modelValue` 与 `change` 均带该 HTML。另保留 `:237` 自定义工具栏经引擎更新回归     |

### O237 Vue CommentThread 窗口外仍为每条展开后的评论创建节点

- **现状**　Vue `packages/vue/src/components/CommentThread.ts:837–861` 先求可展开的扁平列表，`:902–908` 调用 `renderNode` 预建全部 VNode，`:1011–1027` 再按窗口下标取其中一项。React `packages/react/src/components/CommentThread.tsx:710–725` 在窗口回调内调用 `renderNode`。预热 5 次，取 19 次框架提交耗时，单位 ms，测量边界到 React `flushSync` 或 Vue `nextTick` 返回，以下两端各约 9 个已挂载 `article`。
- **实施**　Vue 的窗口 slot 按 `flat[index]` 现场渲染，其余分支在真正渲染全量时才遍历生成文章。连续根节点分隔可用前序扁平列表的 `depth === 1 && index > 0`，也可沿现有扁平条目携带值。按当前 5,000 条探针预计可跳过约 4,992 次窗口外行构造。扁平化、位置映射和 VirtualList 的工作仍在，双端时间差仅作现状对照。
- **收益（估算依据）**　现状实测 5,000 条根评论更新时读取全部 5,000 位作者，窗口中只有 8 个 `article`。实现后的耗时待同端复测。
- **消费方与回归**　双端 `/CommentThread` 与根入口、树形和 `parentId` 平铺输入、展开与本地继续显示、回复草稿、根分页 sentinel、`aria-posinset` / `aria-setsize`、SSR 与首个根节点的分隔样式。Vue `positionMap` 来自全树，移动渲染次序时继续以全树计数。示例和 Props 清单沿现有入口。 `packages/vue/src/components/CommentThread.ts:826` · `skills/tigercat/references/shared/props/comment-thread.md` · `BASELINE.md:6000`
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/react/CommentThread.spec.tsx tests/vue/CommentThread.spec.ts tests/core/comment-thread-utils.spec.ts`、`pnpm test:a11y`。

| 根评论数 | Vue p50 / p95 | React p50 / p95 | Vue / React 不同作者读取数 |
| -------: | ------------: | --------------: | -------------------------: |
|      100 |     3.0 / 4.1 |       1.0 / 3.1 |                    100 / 8 |
|    1,000 |     6.2 / 9.1 |       1.1 / 1.3 |                  1,000 / 8 |
|    5,000 |   11.5 / 11.8 |       2.1 / 2.3 |                  5,000 / 8 |

### O238 NotificationCenter 批量已读回写时为每条覆盖重新扫描通知

- **现状**　`manageReadState` 下两端 Mark all 为待处理条目逐个写入覆盖。父层替换 `items` 或 `groups` 时，当前 watcher/effect 先组合组内条目和扁平条目，再对每个覆盖执行 `source.find`。收集 12 次更新提交、4 次预热，双端每次回调收到全部条目且刷新后按钮禁用。 定位于 `packages/react/src/components/NotificationCenter.tsx:168`、`packages/react/src/components/NotificationCenter.tsx:292`、`packages/vue/src/components/NotificationCenter.ts:259`。
- **实施**　在 Core 的通知工具实现内部对账计算，Vue watch 和 React effect 仍各持自己的状态。只在存在覆盖时为源数据建立首条命中索引，先看组内、再看扁平条目，以归一 ID 查找，按原规则删除已确认或消失的覆盖。5,000 条正对照有约 1,250 万次顺序比较，一次扫描加 5,000 次查表即可完成。预计主要减少批量后父层刷新时的计算，关闭状态和小列表的收益有限。
- **收益（估算依据）**　现状成品 5,000 条的已读回写中位数为 React 109.3 ms、Vue 74.3 ms。已单独测量同等输出的索引算法，组件集成后的实际节省待复测。
- **消费方与回归**　双端 `/NotificationCenter` 与根入口、父层自行回写、组 tab 选择、全组未读和当前组批量 payload、单条恢复未读、不同组或数字/字符串的同 ID、受控与内部读过滤、ARIA 公告。Bell 内部 Center 用父层读状态，`manageReadState` 为默认 false，已有回调、即时焦点及角标行为沿用。Core helper 可沿现有内部共享导入，避免新增公开名字。 `packages/react/src/components/NotificationBell.tsx:119` · `packages/vue/src/components/NotificationBell.ts:104` · `skills/tigercat/references/shared/props/notification-center.md`
- **本地验证**　`pnpm exec vitest run tests/core/notification-center-utils.spec.ts tests/react/NotificationCenter.spec.tsx tests/vue/NotificationCenter.spec.ts`、`pnpm test:group:composite`、`pnpm test:a11y`。

| 通知条数 | React 开启 / 关闭         | Vue 开启 / 关闭         |
| -------: | ------------------------- | ----------------------- |
|      500 | 4.0 / 5.6 · 2.4 / 3.1     | 5.1 / 6.3 · 3.5 / 4.8   |
|    2,000 | 22.8 / 23.6 · 2.7 / 3.6   | 22.5 / 24.1 · 1.4 / 3.9 |
|    5,000 | 109.3 / 120.6 · 3.2 / 4.6 | 74.3 / 81.4 · 5.2 / 5.5 |

### O239 Vue ChatWindow 禁用自动滚动时停止播报虚拟对话

- **现状**　Vue `packages/vue/src/components/ChatWindow.ts:256–281,334–346` 在 `applyScrollPlan` 入口按 `autoScrollToBottom=false` 返回，尾部 `liveText` 更新随之跳过。React `packages/react/src/components/ChatWindow.tsx:296–310` 单独跟踪尾消息 ID 和内容，双端隐藏 `role=log aria-live=polite` 接线都在虚拟分支。B00 成品以 `virtual=true`、视口 200 px 起始一条消息，换数组追加第二条并等待两帧和 80 ms。
- **实施**　Vue 用独立 watcher 接尾消息 ID 和内容。挂载保留空公告，有变更才在虚拟 log 写入最新消息，并按 React 的现有语义在清空时清掉旧文本。原滚动 watcher 继续按需要决定 anchor 与贴底。补回关闭滚动场景的 1 次公告，Vue 自动滚动链与普通 log 的发送、状态、焦点各走原入口。
- **收益（实测依据）**　虚拟模式下追加一条不同内容的消息，Vue 关闭滚动时 polite log 维持空串。React 同输入播报 `Appended row`。开启滚动后两端的 polite log 均写入追加内容。
- **消费方与回归**　双端 ChatWindow、显式虚拟和 ≥40 自动虚拟、尾项原 ID 内容编辑、历史记录切换、普通 log、带受控草稿的 Example 和 O019 保留的 ChatWindow 主题渲染断言。消息文本完全相同的连续 ID 是否需要重新宣读，现有观察只证明不同内容场景。 复核补充（2026-12-11）：Vue ChatWindow 关闭自动滚动时追加一条消息，polite log 维持空串，虚拟列表也只显示原有一条；开启自动滚动后两者都更新。列表不显示来自 VirtualList 的可见范围在 `itemCount` 变化后慢一步，与本任务的播报 watcher 无关，实现后按消息行验收时要分开看。
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/react/ChatWindow.spec.tsx tests/vue/ChatWindow.spec.ts tests/core/chat-window-utils.spec.ts`。

### O240 Vue ChatWindow 的源码断言与两端通知空态挂载可缩减

- **现状**　`tests/vue/ChatWindow.spec.ts:298–304` 读取源码搜索 `onUpdated(`。同文件 `:306–352` 已分别用普通及虚拟滚动区验证父层回写草稿后 `scrollTop` 不变，`:354–422` 仍验证新消息、滚动锁定和关闭自动滚动。
- **实施**　删 Vue 的源码字符串断言，保留两条模拟用户阅读历史时输入草稿的滚动断言。将 NotificationCenter 的根标记断言并入各端 locale 空数组用例（React `:244`、Vue `:287`），由它们同时保护 `items=[]`、缺省 `emptyText`、根在 DOM 和有可见空态。两个默认无 props 的 axe 挂载、定制空文案和受控交互用例继续覆盖各自路径。省去两次挂载和一次文件读，实测净节省待实现后复测。
- **收益（估算依据）**　可少 3 条用例及 2 次独立通知挂载。B00 默认模式三条用例耗时 0.143、1.765、1.018 ms，共约 2.93 ms 原始执行时间。
- **消费方与回归**　保留 Vue 受控草稿和双端交互、React/Vue Timeline 的 `expectNoA11yViolations`、ActivityFeed／ChatWindow／CommentThread／NotificationCenter 的 `expectNoA11yViolationsIsolated` 及独立 `pnpm test:a11y`。保留 ChatWindow 虚拟阈值与生成文档的一致性断言。Core、类型、SSR、两端角色和 E2E 用例按各自行为留存。
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/{react/NotificationCenter.spec.tsx,vue/NotificationCenter.spec.ts,vue/ChatWindow.spec.ts}`、`pnpm test:coverage:report`、`pnpm test:a11y`。

### O241 Viewer 放置顺序节点时逐次回扫已生成的连线

- **现状**　`placeList` 每放一个后继节点，用 `edges.find` 从头找前节点的 fork。平铺没有 fork 时仍检索，N 节点比较 `(N−1)(N−2)/2` 次。200、1,000、3,000 节点分别比较 19,701、498,501、4,495,501 次。 定位于 `packages/core/src/utils/workflow-viewer-layout.ts:118`、`packages/core/src/utils/workflow-viewer-layout.ts:229`。
- **实施**　在布局调用内按 `from` 保留每个 key 第一次写入的 fork 边，`placeList` 查该索引。试作的对应 Map 查询为 199、999、2,999 次，布局中位数为 0.013、0.074、0.234 ms，3,000 节点的 P25–P75 为 0.229–0.239 ms。保持同一 fork 对象随后的 slot 更新，连线顺序和布局返回形状沿用现状。
- **收益（实测依据）**　每次全图布局都会经过此处。长度为 3,000 的顺序流程中，单次 Core 布局从 6.852 ms 降到 0.234 ms。
- **消费方与回归**　Core 根的 `layoutWorkflowViewer` 和双端 Viewer 都消费同一几何结果。重复 key 要保持已生成边中首个 fork 优先，即使它来自更早的分支。Viewer 两端 Demo、CSS 网格、首个 loop 端点规则及 SSR 都依赖相同坐标。 `packages/react/src/components/WorkflowViewer.tsx:360` · `packages/vue/src/components/WorkflowViewer.ts:362` · `packages/core/src/utils/workflow-viewer-layout.ts:263`
- **本地验证**　`pnpm exec vitest run tests/core/workflow-viewer-layout.spec.ts tests/react/WorkflowViewer.spec.tsx tests/vue/WorkflowViewer.spec.ts`。

### O242 Viewer 为深层分叉反复计算同一子树的尺寸

- **现状**　`measureList` 先测整树，`placeList` 再测各根，分叉的 `placeNode` 又测各子树。每层含一个延续子树和一片叶的 201、601、1,001 节点样本，分别计算 10,502、91,502、252,502 次。布局中位数 0.243、2.240、6.454 ms，最大样本每批 10 次，P25–P75 为 6.426–6.534 ms。 定位于 `packages/core/src/utils/workflow-viewer-layout.ts:88`、`packages/core/src/utils/workflow-viewer-layout.ts:190`。
- **实施**　复用同一次布局已算的 `Box`。调用内 WeakMap 试作对应中位数 0.030、0.085、0.135 ms，最大样本 P25–P75 为 0.130–0.154 ms。200 平铺节点用相同缓存从 0.034 ms 增到 0.041 ms。实现可直接传递已有尺寸，或以平铺对照判断缓存开销。
- **收益（实测依据）**　深分支重复走完整后代，试作把 1,001 节点样本的尺寸计算从 252,502 次压到 1,001 次。
- **消费方与回归**　React 和 Vue Viewer 共用这个 Core 根导出。尺寸结果按对象或当前递归位置复用，重名节点也可有不同子树。多次布局之间的节点变化仍需新尺寸。保持空输入、单子链、跨列宽的 slot 偏移与 SSR。 `tests/core/workflow-viewer-layout.spec.ts` · `BASELINE.md:5530`
- **本地验证**　`pnpm exec vitest run tests/core/workflow-viewer-layout.spec.ts tests/react/WorkflowViewer.spec.tsx tests/vue/WorkflowViewer.spec.ts`。

### O243 Viewer 每张卡片标注出边时反复扫描整组连线

- **现状**　React `ViewerGraph` 与 Vue `renderViewerGraph` 都为每个 placement 执行 `layout.edges.some`，比较 `row`、`col`、`colSpan`。Chromium 平铺 200、1,000 节点，首次挂载、仅改 `className` 或只改最后一个任务状态，每个框架各实测 20,099、500,499 次。 定位于 `packages/react/src/components/WorkflowViewer.tsx:383`、`packages/vue/src/components/WorkflowViewer.ts:377`。
- **实施**　按布局的三个坐标字段建 Set，渲染卡片就查一次。1,000 节点原型实测 1,000 次查询，另建索引用 999 条边。整组浏览器耗时现有实现。保留当前返回类型和 DOM 标记。
- **收益（实测依据）**　双端在 1,000 张卡片的一次渲染中各做 500,499 次边谓词比较，布局缓存命中时仍执行这些比较。
- **消费方与回归**　`edge.from` 不能直接替代三个坐标的比较，join、riser 与 loop 的网格语义不同。两端的卡片、网格 class、示例、SSR 输出沿用同样条件。 `packages/core/src/utils/workflow-viewer-layout.ts:13` · `tests/react/WorkflowViewer.spec.tsx:270`
- **本地验证**　`pnpm exec vitest run tests/react/WorkflowViewer.spec.tsx tests/vue/WorkflowViewer.spec.ts`。

### O244 Viewer 渲染每张人员卡片时过滤整张任务表

- **现状**　卡片的 `getWorkflowStepActorsPresentation` 先走 `tasksForStep`。会签进度再经 `workflowActorProgress` 调 `taskProgressForNode`。Chromium 用 200 或 1,000 个 pending 会签节点与等量 task，挂载、仅更新类名、只替换最后一项为 approved 三种触发，两端分别稳定在 80,000 或 2,000,000 次读取。 定位于 `packages/core/src/utils/workflow-timeline-utils.ts:440`、`packages/core/src/utils/workflow-timeline-utils.ts:296`、`packages/react/src/components/WorkflowViewer.tsx:86`。
- **实施**　在 Viewer 的每次图渲染中按 `nodeKey` 分组，按原顺序把该卡片的桶交给既有人员展示函数。完整任务表仍传给树和图例推导退回目标。浏览器试作的两档读取为 600 与 3,000，包含一次分组和两次卡片内匹配。单张末卡随任务变动显示 `1/1 signed` 和 Approved。
- **收益（实测依据）**　1,000 节点且每节点一个会签任务时，双端渲染各读取 2,000,000 次 `task.nodeKey`，单节点任务变动会触发同样的总量。
- **消费方与回归**　保留实例任务命中优先、未命中降级到 `step.tasks` 再到 actors、canceled 分母、加签、顺签当前人、显式和活动退回标签、卡片内行顺序。Viewer 的两端 Demo 继续消费完整任务表，Core 和 Timeline 的共享 helper 契约沿用现状。 `packages/core/src/utils/workflow-timeline-utils.ts:398` · `packages/core/src/utils/workflow-timeline-utils.ts:642` · `tests/react/WorkflowViewer.spec.tsx:165`
- **本地验证**　`pnpm exec vitest run tests/react/WorkflowViewer.spec.tsx tests/vue/WorkflowViewer.spec.ts tests/core/workflow-timeline-utils.spec.ts`。

### O245 Vue Viewer 只改容器类名时也重算全图布局

- **现状**　Vue `tree` 是 computed，setup 渲染每次调用 `renderViewerGraph`，内部直接求布局。React `ViewerGraph` 对 nodes 做 `useMemo`。Chromium 200、1,000 节点仅替换 `className`，两端建树均为 0 次，Vue 布局 1 次、React 0 次。 定位于 `packages/vue/src/components/WorkflowViewer.ts:447`、`packages/vue/src/components/WorkflowViewer.ts:355`、`packages/react/src/components/WorkflowViewer.tsx:347`。
- **实施**　在 Vue setup 中令布局由现有 `tree.value` 派生为 computed，图渲染接收布局。试作时仅类名更新的布局次数从 1 到 0，任务更新保持 1。一个相同引用的 Vue reactive steps 子节点插入且带 loopTo 的对照，两版都建树及布局各 1 次并渲染新子节点和回路线。
- **收益（实测依据）**　Vue 两档固定树都多做一次 Core 布局，React 同触发复用布局。节省量取决于 O241、O242 落实后的布局成本。
- **消费方与回归**　两端的 root attrs、locale/labels、highlightPath、rollback 标签和样式与布局参数各自失效。Vue 原位改 reactive 子节点/loop 也要刷新。保留 `tasks` 驱动的 returnTarget 及 SSR 第一次布局。 `packages/vue/src/components/WorkflowViewer.ts:463` · `packages/react/src/components/WorkflowViewer.tsx:419`
- **本地验证**　`pnpm exec vitest run tests/vue/WorkflowViewer.spec.ts tests/core/workflow-viewer-layout.spec.ts`。

### O246 两端 Viewer spec 重挂 ActionBar 覆盖确认配方

- **现状**　两端 Viewer 的 Reject 用例直接挂 `WorkflowActionBar`。现有 Timeline 的 `passes typed comment on confirm` 同样点击 Reject、填写 `need receipts`、点击 OK 检查 payload。B00 默认测试的四条 Viewer 用例 duration 合计 361.454 ms，C32 开 axe 的四条合计 329.595 ms，两者均是用例时长加总。 定位于 `tests/react/WorkflowViewer.spec.tsx:239`、`tests/vue/WorkflowViewer.spec.ts:238`、`tests/react/WorkflowTimeline.spec.tsx:372`。
- **实施**　各端在保留的 Timeline 用例局部复用原 Viewer 的直接 Approve/Reject/Comment 列表与默认角色。先验 Comment 一次提交、无 payload 和 dialog，再验 Reject 的英文描述、必填占位、确认前无新增事件和最终 payload。移除 Viewer 中这四个独立挂载。四条现时 361.454 ms 只作可归因的基线成本，保留断言和更多交互后的净用例时间待重测。
- **收益（估算依据）**　每端两个独立挂载可折入现有 Timeline 的 ActionBar 用例。预计本组 93 → 89 例，连同两端 Timeline 147 → 143 例。
- **消费方与回归**　保留 Timeline 的显式 approver、中文描述、空评论、危险按钮和 More 焦点用例。Viewer/Designer 的四个 axe 与真实 Viewer Demo 的溢出确认定位继续验收。生产 API、示例、类型和生成物沿用现状。 `e2e/interaction.spec.ts:85` · `BASELINE.md:6482`
- **本地验证**　`pnpm test:a11y`、`pnpm test:coverage:report`。

### O247 Timeline 每次重建条目时复制同一棵步骤树四次

- **现状**　`workflowStepsToTimelineItems` 先规范化，`getWorkflowCurrentPathKeys` 再规范化，并在内部调用第三次规范化的 `getWorkflowRollbackStep`。`getWorkflowReturnTargetStep` 是第四次。Core 计时每组预热 5 批，采样 25 批，每批做 30 次除以 30。 定位于 `packages/core/src/utils/workflow-timeline-utils.ts:246`、`packages/core/src/utils/workflow-timeline-utils.ts:592`、`packages/core/src/utils/workflow-timeline-utils.ts:1477`。
- **实施**　在 Core 为已规范化输入提取私有的路径、回滚点和退回目标计算。投影把同一棵树交给三个计算，公开 helper 仍可接收未排序的原始输入并返回独立的规范化节点。一次投影减少 3N 次复制和对应同级排序。首个显式退回点优先、任务退回来源、并行和条件路径的规则沿用原逻辑。
- **收益（实测依据）**　每次 mount 或替换 steps／tasks 引用时，200／1,000 步的节点复制次数从 800／4,000 降到 200／1,000。单次 Core 投影节省实测中位约 0.020／0.097 ms。时间线上此项单独的更新耗时差值落在波动内。
- **消费方与回归**　两端 Timeline 默认项、自定义 item、嵌入 Shell 的进度页，以及共享路径 helper 的两端 Viewer。Viewer 自己还调用回滚点与退回目标计算，有独立复用机会，尚未量化。保持同级排序的稳定性、空值和旧 status、返回对象的独立性、条件旁支和加签标记。处理留在 Core。 `packages/core/src/utils/workflow-timeline-utils.ts:1524` · `examples/example/react/src/examples/workflow-detail-shell/01/App.tsx:118` · `examples/example/vue3/src/examples/workflow-detail-shell/01/App.vue:121`
- **本地验证**　`pnpm exec vitest run tests/core/workflow-timeline-utils.spec.ts`、`pnpm test:group:composite`。

### O248 Timeline 内建动作条把已排序的动作再排一次

- **现状**　React 在 Timeline 排序后把结果交给 ActionBar，ActionBar 解析后又调用 `splitWorkflowActionBarItems`。Vue 接线同样如此。给 active 节点三项打乱的 Comment、Approve、More Reject，计数版中两端内建 2 次、自定义 1 次。 定位于 `packages/react/src/components/WorkflowTimeline.tsx:767`、`packages/react/src/components/WorkflowTimeline.tsx:316`、`packages/vue/src/components/WorkflowTimeline.ts:945`。
- **实施**　Timeline 用已解析的列表判断可见性。走内建条时直接交已解析的输入，交给 ActionBar 排序、分组。仅在自定义 actions 回调或插槽取排序后的列表。每次重算少一组排序中间对象和数组，保持独立 ActionBar 入口的排序责任。
- **收益（实测依据）**　双端动作列表失效并重算时，内建路径 2 → 1 次同序排序，自定义 actions 仍是 1 次。此项按调用次数计。
- **消费方与回归**　Vue 动态 slots、React 条件 render prop、两端直接 ActionBar 与内嵌 Timeline。保留显式 items 与 buttonPolicy、starter／approver 门控、未知 action 的相对顺序、More 焦点与禁用行为。当前 scope 保留两层政策解析。独立 ActionBar 的 locale 与策略入口仍然由自身处理。 `packages/react/src/components/WorkflowTimeline.tsx:786` · `packages/vue/src/components/WorkflowTimeline.ts:974` · `packages/core/src/utils/workflow-timeline-utils.ts:1190`
- **本地验证**　`pnpm exec vitest run tests/core/workflow-timeline-utils.spec.ts tests/react/WorkflowTimeline.spec.tsx tests/vue/WorkflowTimeline.spec.ts`。

### O249 Vue DetailShell 丢弃没有子节点的原生插槽内容

- **现状**　`hasSlotContent` 将所有字符串类型 VNode 交给 children 判空。独立 checkbox、带 `aria-label` 的空子节点按钮、带 alt 的 img 和 hr 的 children 都为空。 定位于 `packages/vue/src/components/WorkflowDetailShell.ts:54`、`packages/vue/src/components/WorkflowDetailShell.ts:137`、`packages/react/src/components/WorkflowDetailShell.tsx:61`。
- **实施**　Vue 仅对 Text 和 Fragment 递归判空，有效原生元素本身计作内容。保留数组、Comment、纯空白文本和 `showActions=false` 的既有处理。实现是一处条件收窄。
- **收益（实测依据）**　恢复 Vue 详情的可输入控件、可操作按钮和图片等合法内容。夹具中四类内容由全部缺失变为全部可渲染。
- **消费方与回归**　Vue 五个 slots 和标题 fallback。以空原生元素充当占位的宿主会开始看到容器，可以让 slot 返回条件渲染的注释或空数组以保留空槽效果。CSS 的 sticky 和滚动基于现有 data-slot，继续验实际组件和示例的可访问名称及区域。 `tests/vue/WorkflowDetailShell.spec.ts:84` · `tests/vue/WorkflowDetailShell.spec.ts:67` · `tests/vue/WorkflowDetailShell.spec.ts:102`
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/vue/WorkflowDetailShell.spec.ts tests/react/WorkflowDetailShell.spec.tsx`。

### O250 Reject 中文确认文案与空提交断言可共用一次挂载

- **现状**　React 中文确认与显式必填分支均挂同一个 ActionBar、同动作数组，点击相同 Reject 后等弹层。Vue 中文用例和默认空拒绝测试也做同一流程。B00 默认模式 React、Vue Timeline 文件窗口 845.684／593.789 ms。 定位于 `tests/react/WorkflowTimeline.spec.tsx:355`、`tests/react/WorkflowTimeline.spec.tsx:390`、`tests/vue/WorkflowTimeline.spec.ts:341`。
- **实施**　React 保留 `blocks empty submit when commentRequired and keeps the dialog open`，同一个 zhCN 挂载先验中文标题、说明、占位、无旧“该步骤”措辞、有可点击确定，再验证 `aria-required`、无原生 required、错误 alert、零回调和弹层留存。Vue 把中文断言并入保留的 `blocks empty reject comment by default`，继续保留单独的显式 bar 标志及 ARIA 阻断用例。被保留的两条仍能在同一次 Reject 打开时捕获中文文案回退和空意见错误。
- **收益（估算依据）**　两端 Timeline 合计 54 → 52 例，少两次挂载和一次打开确认层的交互／端。被吸收用例的 B00 原时长合计 63.903 ms。增加断言后净省待测。
- **消费方与回归**　保留两端各自的 role、正向意见 payload、直接与 More 接线、焦点、live item、axe。英文说明可由 O246 的正向用例承接，合并时检查英文断言已经存在。B00 两端文件的 branches 为 React 84.89%、Vue 83.53%，全仓 76.59%，阈值 76%。 `tests/vue/WorkflowTimeline.spec.ts:388` · `BASELINE.md:5738` · `BASELINE.md:5931` · `BASELINE.md:5006`
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/react/WorkflowTimeline.spec.tsx tests/vue/WorkflowTimeline.spec.ts`、`pnpm test:a11y`、`pnpm test:coverage:report`。

## 测试空档与折并

保留 CommentThread 的 HTML 实体、URL 和标签清洗。CodeEditor 在 FormItem 内 Replace All 须验证聚合值；ChatWindow 草稿回写及虚拟播报、NotificationCenter 的空态译文代替源码或根标记断言。Viewer 两端共四条 ActionBar 配方移入 Timeline 现有 typed-comment 用例：局部使用 Approve/Reject/Comment 与默认角色，先断言 Comment 一次提交且无弹窗，再断言 Reject 英文描述和确认前零事件。Timeline 中文 Reject 确认并入空提交，两项不重叠。保持工作流两端现有 axe helper 的入口与实际调用。

## 跨组件核对

Viewer 使用 buildWorkflowViewerTree/layoutWorkflowViewer，不依赖 OrgChart 或 Gantt。Viewer 与 Timeline 可复用按节点键给人员任务分桶；Viewer 只计其读取，Timeline 对照 N=T=1,000 时 2,000,000→3,000 次，更新中位 React 12.6→6.3、Vue 18.1→11.3 ms（C33 关联测量）。K09 在 1,000 步、200 字段页面的退回/审批试作分布重叠，只记对象数。W9 CodeEditor 替换空串是 Vue FormItem 单端接线；行模型缓存与 Core 行窗口独立计。编辑器验证要使用当前提交构建的示例，旧 Chromium 探针载于 2026-12-06 产物。

## 待验证

每项的编号后列出受影响的任务或决策。探索性测量只挡对应的扩展或收益认定。

- **V-K09-01 · O054**　**条件求值与重复路径的实际成本。** `enterNode` 的 `entered` 使每轮一个 node key 最多进入一次。若一个条件节点有 C 个子节点，selector 至多求值 C 次，失配后最多再扫 C 项找 else。数值、字符串、数组 `contains` 有各自语义。成品中对同一 `expense.amount` 的两个不同谓词都不命中，getter 读了 2 次。判断是否值得复用路径分段或值，要先量同一路径、不同路径、早命中与全失配四类输入，固定 20/100/200 条边，补 Core 计时的中位和波动。缓存值会影响访问器或动态值，并须保留短路。样本中一次推进的变化若落在抖动内，按现有实现收口。 `packages/core/src/utils/workflow-runtime.ts:566` · `packages/core/src/utils/workflow-condition.ts:27` · `packages/core/src/utils/form-validation.ts:93` **复核（2026-12-11）**　原文事实已核对。200 边早命中读 1 次、全失配读 200 次；全失配同路径与不同路径 p50 分别为 0.01365、0.02322 ms，p10–p90 分别为 0.01357–0.01371、0.02315–0.02327 ms。这是 selector 微基准而非一次完整推进。若未来另行实施路径缓存，实施前应以同输入比较完整 reducer 的中位与波动、getter 和短路；该探索不构成 O054 添加条件测试的前置门槛。
- **V-K09-02 · O057**　**任务准入和逐路径写回。** 有 T 条任务时，`workflowActorMayAct` 先选 actor 的可行动任务，复制后 `currentTask` 对未传 taskId 先扫一次全任务再委托同一选择，approve/reject/transfer/addsign 又各自核对可行动性。需区分显式 ID、先后顺序、blocked 和任务转派，不能用前置结论覆盖不同选择。权限合并用 `setValueByPath` 每个可写路径浅拷贝根及沿途分支，N 个平层字段可造成重复拷贝根键。最低成本是在现有输入生成器下固定同节点任务数 20/100/1,000、分别给定/缺省 taskId。表单样本按 F=20/200/1,000 比较平层与嵌套，保留 undefined、数组、顺序覆盖和非法路径。等采样确认频繁触发并超过波动后再决定是否单独收口。 `packages/core/src/utils/workflow-runtime.ts:363` · `packages/core/src/utils/workflow-runtime.ts:1319` · `packages/core/src/utils/workflow-field-permissions.ts:208` · `packages/core/src/utils/form-validation.ts:119` **复核（2026-12-11）**　原文事实已核对。1,000 个任务的显式／省略 ID p50 为 0.08460／0.09568 ms；1,000 字段平层／嵌套合并 p50 为 1.02431／1.26225 ms，探针保留了 undefined、数组和非法原型路径。blocked 与转派由现有测试覆盖；父子路径顺序和真实触发频率尚未采样。若未来单独优化准入或逐路径写回，实施前应补顺序、转派和频率及同输入候选对照；这些探索不构成 O057 可写名单派生的前置门槛。
- **V-K09-03 · O056、O057**　**O056、O057 的真实页面收益。** B00 的 8 份源码微基准没有工作流专项。基线 Node 是功能和访问计数。另在同机同浏览器的现有 Shell/Viewer Demo 派生可复核同量数据，分别采集状态推进、提交和展开布局，固定节点/转移/字段数，至少 20 次同类交互取 Scripting/Render 的中位与波动。用 O241–O245 的 Viewer 输入对照布局，用 O056、O057 的状态变更与提交输入对照 O247、O248 的 Timeline 渲染。实际页面改善若处在波动内，仅记录访问量。 `BASELINE.md:7137` **复核（2026-12-11）**　原文事实已核对。独立 Shell 的 1,000 步／200 字段样本中，React 退回点击到布局的中位数基线 10.6 ms、试作 11.0 ms，组内区间重叠；Vue 审批为 20.6／21.0 ms，不能结算页面节省。Viewer 已有 13 次更新及同步读布局的对照，尚缺至少 20 次同类交互的 Scripting／Rendering trace；若继续认定该页面收益，应在实施前补采，不能把 Shell 数据冒充 Viewer trace；Viewer 的探索不构成 O056 或 O057 的前置门槛。
- **V-K09-04 · O054**　**其余高价值的覆盖缺口。** runtime 活动节点的非空 `buttonPolicy.buttons` 拒绝/放行路径，以及进入后续节点时的 `auto_reject` 在 B00 未命中。先确认具体客户回归场景和最小输入再补，候选以同一活动节点可用/禁用同一动作和自动终止时的 cursor/取消任务为可证伪目标。其余分支计数可从文末重现。 `packages/core/src/utils/workflow-runtime.ts:543` · `packages/core/src/utils/workflow-runtime.ts:611` **复核（2026-12-11）**　仓内事实已核对。合成样本中同一节点上按钮 `enabled` 为 false 时 cursor 停在原节点，为 true 时实例未被拒绝；后续 auto_reject 后实例为 rejected、cursor 为 b 且 b 上任务为 canceled。具体客户回归场景和最小输入仍需用户提供，再按该场景断言按钮放行／拒绝及终止状态；这不构成 O054 既定条件分支用例的前置门槛。
- **V-C29-01 · O225、O226**　O225/O226 的目标态还没有实现样本。下一步以相同 3 档数据验证隐藏态回调归零、重新开启时的最新 HTML、行模型缓存命中及 DOM 延时。Core 局部毫秒与浏览器提交分别复测。旧示例页面用于复现现状，改后的比较需要当前提交对应的示例产物。 **复核（2026-12-11）**　原文事实已核对。当前 Vue 编辑模式的普通 SSR 虽不显示预览仍调用 renderer 一次；CodeEditor 先按全文拆行，缓存 miss 会在高亮分支再次拆行。O225／O226 实现后用当前产物按相同三档输入复测隐藏态调用数为 0、重开显示最新安全 HTML，并对照缓存命中、miss、默认与自定义高亮及 DOM 延时。
- **V-C29-02 · O230**　O230 的改后用例耗时、覆盖率和独立 axe 待执行。若保留用例遗漏原行为，或全仓覆盖率低于原有门槛，本项的归并方案不成立。 **复核（2026-12-11）**　原文事实已核对。现有定向测试 10 个文件共 276 例通过，但这不是折并后的覆盖或耗时。O230 实现后重跑对应测试、全仓覆盖和 axe；statements、functions、branches、lines 分别不得低于 83%、84%、76%、85%，并记录净用例数与窗口耗时。
- **V-C29-03 · D001**　D001 等待用户的公开 API 决定。需进一步确认仓外消费者和迁移窗口。 **复核（2026-12-11）**　仓内事实已核对。D001 覆盖已发布的运行时与类型名字，根／子路径导入、namespace 和类型引用均可能受影响，仓内零引用不能证明仓外零消费。需用户提供下游清单和迁移窗口并逐名决定公开面；按决定重放旧调用及对应迁移，不预选删除项。 **复核（2026-12-20）**　用户已批准。C29-F07 两个编辑器导出已按破坏性版本收回。对照 3.0.3 和改动前的包，高亮类名逐字一致，工具栏工厂保留 21 项的顺序和操作，按语言填充标签和提示，每次新建数组。Vue 和 React 默认工具栏及代码层在 Chromium 中与改动前一致。仓外消费者清单及迁移窗口等待人工验收。
- **V-C29-04 · O229**　先前的两个补测项均已执行。`readDocumentOwnerLocale` 单函数包中 manager 的 Tree-shaking 和 Vue MarkdownEditor 常规 SSR 未触达 `window` 的证据见同输入。覆盖范围为指定 esbuild 配置和普通 SSR 渲染。 **复核（2026-12-11）**　已验证。在 esbuild 0.28.1 指定 external 和压缩配置下，单独消费 readDocumentOwnerLocale 的源码叶包为 308 B、gzip 220 B，manager 对输出贡献为 0；正控确有 manager 输出。Vue 3.5.39 的 edit、preview、split 常规 SSR 均在无 window 下完成，renderer 各调用一次；结论限于该打包与 SSR 输入。
- **V-C31-01 · O186、O331**　**Vue VirtualList 在追加等高行后的窗口更新。** O239 样本在 Vue 关闭滚动时呈现 1 条可见行。用公开 `/VirtualList` 独立挂载，200 px 视口、40 px 估算和实测高度、稳定的 `getItemKey(index)`，把 `itemCount` 从 1 改为 2，等待两帧加 80 ms 仍显示 1 条。初步定位为 `range` 先读旧的显式键范围，`onUpdated` 中 `setItemKeys` 才同步新长度，同高行使 `measureVersion` 未改变。在 O186 的 Vue 窗口验收中对照尾部追加、缩减后回增、窗口内各行等高三种输入，确认显式键同步后何时重算可见范围。 `packages/vue/src/components/VirtualList.ts:124` · `packages/vue/src/components/VirtualList.ts:140` · `packages/core/src/utils/virtual-list-utils.ts:411` **复核（2026-12-11）**　仓内事实已核对。Chromium 独立挂载、200 px 视口、40 px 等高行，Vue `itemCount` 依次为 1→2→1→2 时可见行为 1→1→2→1，缩减后仍渲染下标 1 的行，传不传 `getItemKey` 结果相同。渲染期先读 `range`、键在 `onUpdated` 才同步（`packages/vue/src/components/VirtualList.ts:124`、`packages/vue/src/components/VirtualList.ts:190`），等高行下 `measureVersion` 不变。Vue ChatWindow 关闭自动滚动时追加的消息因此不显示。React 现状为 1→2→1→2，按 O185 的方向把行订阅改成与节点同生命周期后也为 1→1→2→1。键同步是否并入 O185、O186 或另立任务由用户决定，它不构成 O186 的前置门槛；修复后按同一序列复测，两端须依次显示 1→2→1→2 行。 **复核（2026-12-25，O186）**　O186 已完成本条要求的 Vue 三组输入对照与显式键同步后重算时机测量，但键同步缺陷本身未修（O186 任务块实施段只覆盖行长高后的测量与锚点，本项原文亦写明键同步是否另立任务由用户决定且不构成 O186 前置门槛，仓内目前亦无专门修复此键同步的已排任务），**本条保持开放，留待用户决定是否另立任务**。Chromium 149.0.7827.55 正式 dist 用公开 `/VirtualList` 子路径独立挂载（Vue 根入口逐项一致），200 px 视口、`estimatedItemHeight: 40`、实测行高固定 40 px、`overscan: 0`，稳定 `getItemKey: (i) => 'k' + i` 与不传 `getItemKey` 对照，每次改 `itemCount` 后分别在 `await nextTick()` 与「再等两帧 rAF + 80 ms + `nextTick`」两个时点读取。基点（`10a8bbfef`）与 O186 改后三组读数逐项完全相等，传不传 `getItemKey` 完全一致，两时点读数完全一致（不存在延迟到下一帧或 80 ms 后追平）。窗口实际渲染且落在视口内的行下标与行数：① 尾部追加 `1→2→1→2`：下标 `[0]→[0]→[0,1]→[0]`，行数 **1→1→2→1**，内层总高 `40/40/80/40px`；② 缩减后回增 `5→2→5→2`：下标 `[0..4]→[0..4]→[0,1]→[0..4]`，行数 **5→5→2→5**，内层总高 `200/200/80/200px`（缩减到 2 后窗口仍残留渲染 0–4 共 5 行且总高仍 200px，下一步 2→5 才变成 2 行 80px）；③ 窗口内各行等高 `3→4→3→4`：下标 `[0..2]→[0..2]→[0..3]→[0..2]`，行数 **3→3→4→3**，内层总高 `120/120/160/120px`。**何时重算的结论**：渲染期 `range` 先按策略旧的 `keys.length` 与偏移计算范围；`onUpdated` 中 `measureVisible` 调 `setItemKeys` 才把键同步为新长度，但 `setItemKeys` 只更新内部 `keys`/`dirtyFrom` 而不触发 Vue 响应式更新，随后 `measureVisible` 读到等高行 `measured === getItemHeight(i)` 使 `changed=false`、`measureVersion` 不递增、`range` 不失效，故窗口严格滞后一个 `itemCount` 输入步，干等帧/80 ms 或同 props 重渲染均不追平。只有后续发生使 `measureVersion` 递增或 `range` 重算的事件（如行实测高度变化触发本次新增的行尺寸观察回调、滚动、`height`/`overscan`/`estimatedItemHeight` 等变化）才使用已同步的新键长度重算可见范围。O186 未改 `setItemKeys` 时序，Vue `ChatWindow` 关闭自动滚动时追加等高消息不立即显示的根因仍在；待用户决定是否另立任务修复，修复后按同一序列复测两端依次显示 `1→2→1→2` 行。 **复核（2026-12-26，O331）**　O331 部分已验证（O186 三组输入对照与重算时机测量已于 2026-12-25 验证，本次复测确认键同步修复后两端均满足本条判据）。独立验证对话在 Chromium 149.0.7827.55 正式 dist（隔离基点 worktree `d51e25cdc` 用 tsup 构建，改后主仓 `pnpm build`），用公开 `/VirtualList` 子路径独立挂载并与根入口对照（两侧读数逐项一致），200 px 视口、`estimatedItemHeight: 40`、行内固定 40 px 实测高、`overscan: 0`、稳定 `getItemKey: (i) => 'k' + i` 与不传 `getItemKey` 对照，从 `scrollTop=0` 起步，每次改 `itemCount` 后分别在 `await nextTick()`（A）与「再等两帧 rAF + 80 ms + `nextTick`」（B）读取视口内行数、下标与内层总高。基点复现原滞后：四组序列 A、B 两时点均为 `1→2→1→2` 行数 `1→1→2→1`（下标 `[0]→[0]→[0,1]→[0]`、总高 `40/40/80/40px`）、`5→2→5→2` 行数 `5→5→2→5`（下标 `[0..4]→[0..4]→[0,1]→[0..4]`、总高 `200/200/80/200px`）、`3→4→3→4` 行数 `3→3→4→3`（`120/120/160/120px`）、`4→0→4→0` 行数 `4→4→0→4`（`160/160/0/160px`）。O331 将 `setItemKeys` 前移至 `range` computed 内 `getRange` 之前执行后，A 时点当次即为 `1→2→1→2`（下标 `[0]→[0,1]→[0]→[0,1]`、总高 `40/80/40/80px`）、`5→2→5→2`（下标 `[0..4]→[0,1]→[0..4]→[0,1]`、总高 `200/80/200/80px`）、`3→4→3→4`（`120/160/120/160px`）、`4→0→4→0`（`4→0→4→0`、总高 `160/0/160/0px`，另测 `2→0→2→0` 亦当次 `2→0→2→0`、`80/0/80/0px`）；传不传 `getItemKey`、根入口与子路径、A 与 B 两时点读数全部一致，`aria-posinset` 连续且 `aria-setsize` 等于当前 `itemCount`（0 行时无行元素）。Vue `ChatWindow`（`virtual: true`、`virtualHeight: 200`、`virtualItemHeight: 40`、`autoScrollToBottom: false`）初始 2 条向尾部追加等高消息至 3–6 条：基点 DOM `[data-tiger-chat-message]` 行数为 `2→3→4→5` 且不含新消息文本，改后 `nextTick` 当次即为 `3→4→5→6`、新消息文本当次在 DOM、内层总高 `120/160/200/240px`、`scrollTop` 保持 `0`。React 未改生产代码，同夹具基点与改后均当次显示 `1→2→1→2`、`5→2→5→2`、`3→4→3→4`、`4→0→4→0` 行（总高与 Vue 改后一致），满足原文「修复后按同一序列复测，两端须依次显示 `1→2→1→2` 行」判据。 **复核（2026-12-27）**　已验证。O331 已将 `setItemKeys` 前移至 `range` 计算前执行（2026-12-26 复核已独立实测两端在 `1→2→1→2`、`5→2→5→2`、`3→4→3→4` 等序列下均当次满足本条判据，React 同夹具一致），约束本条的 O186、O331 均已归档验证通过，关闭本条。
- **V-C31-02 · D062**　**ActivityFeed 日期模式的更新成本。** 当前有有效时间的活动逐条验证显式时区，有效时区再逐条创建日期 formatter，日期摘要和普通窗口各自渲染。缺等价组标题、段顺序和可见操作都保留的同端对照。使用相同 500／2,000 条传 ISO 的 `groupByDate` 成品，分别测更新静态 props 与替换时区时的提交 p50/p95，再用单批复用 formatter 的内存对照。保留组标题、重复相邻日期桶和合法时区 DST 边界。若差额不稳定，保留既有列表模式。 `packages/core/src/utils/w9-data.ts:1341` · `packages/core/src/utils/date-utils.ts:960` **复核（2026-12-11）**　已验证。Chromium 149 在有效纽约时区、2,000 条 ISO 的静态 props 更新中，React p50/p95 为 79.7/133.0 ms，单批复用试作为 4.4/4.6 ms；Vue 为 78.7/106.5 与 4.6/4.9 ms，替换时区也分别采样。两端的重复日期组与 DST 边界标题一致，替换时区和点击 Next 后的文本也一致；无效或缺省时区不走逐项有效时区 formatter。样本不含正式实现，该性能探索不构成 D062 行为决策的门槛。
- **V-C31-03 · O237、O238**　**React CommentThread 深窗口前缀和通知 Tabs 的额外组查找。** 前者在每个可见根上复制前缀。可用 5,000 个平坦根滚到末尾、窗口初始与末尾同样渲染行数的对照，把前缀复制耗时与 O185、O186 的行测量和 O188 的滚动开销分开记录。后者的双端 `groupTabData` 为每个 tab 线性取组且预先过滤非活跃组。先用同样总通知数、逐步增加组数的真实切换样本，保证重复／缺失 key 的当前优先级和 tab 标签。两条都缺可以独立量化的收益。 `packages/react/src/components/CommentThread.tsx:717` · `packages/react/src/components/NotificationCenter.tsx:257` · `packages/vue/src/components/NotificationCenter.ts:335` **复核（2026-12-11）**　原文事实已核对。React 5,000 根评论窗口起点 9 行复制 36 项，末尾 11 行复制 54,934 项，行数不同且未能剥离纯复制耗时；需在探索前补同行数独立耗时对照。双端 2,000 通知切换现有组时组匹配 0 次，替换 groups 引用后 5／50／200 组为 15／1,275／20,100 次；重复 key 先取首组、缺 key 回退序号。此两项探索分别不构成 O237 的 Vue 节点创建或 O238 的已读状态对账门槛。
- **V-C31-04 · O001**　**Bell 的分块时机需保留首次打开行为。** 当前同步依赖 Popover 和 Center。先对照后述闭包，用只有默认关闭或只有默认打开的真实消费者比较冷首次点击、面板焦点、受控打开和 SSR。没有证明可从通用 Bell 安全拆开面板，也未测网络延迟，暂不列发布候选。 **复核（2026-12-11）**　原文事实已核对。Bell 目前同步导入 Popover 与 NotificationCenter；O001 的具体范围是根命令式反馈容器，未要求拆 Bell。若另行提出 Bell 拆包，应在该扩展开工前用真实默认关闭／打开消费者及候选构建测冷首开、焦点、受控打开与 SSR；网络时延需在目标部署环境另测，该探索不构成 O001 的前置门槛。
- **V-C32-01 · O245**　**任务变化下的几何复用。** 两端收到新 task 数组时，`buildWorkflowViewerTree` 和布局各执行一次。树节点承载 returnTarget，layout placements 持有树节点。若需继续降低单任务更新成本，在相同 steps 上轮流切换普通 task 状态和活动 task 的 return origin，对比 geometry 与返回标记，同时覆盖 Vue 同引用下变更 `loopTo` 或 children。只有图形坐标与卡片状态都正确时，才评估将几何单独失效的收益。 `packages/core/src/utils/workflow-timeline-utils.ts:1524` · `packages/core/src/utils/workflow-viewer-layout.ts:190` **复核（2026-12-11）**　原文事实已核对。归档的两端单任务数组替换均触发构树和布局各一次。O245 只要求 Vue 容器 class 更新不重算布局；若另行探索任务变化时的几何复用，应先以相同步骤轮换普通状态和 return origin、比较坐标与卡片标记，并验证 Vue 原位修改 loopTo／children，该探索不构成 O245 的前置门槛。
- **V-C32-02 · O241**　**回路线端点定位。** Core `appendLoops` 已有一次首 placement 索引。渲染每条 loop 时，`workflowViewerLoopGridStyle` 仍用两次 find 找端点。以 1,000 节点和 0/10/100 条合法 loopTo 在同一 Chromium probe 采端点比较、脚本与布局时长，核对重复 key 时仍取首卡、不同列宽时锚到宽卡。须先确认实际图的回路线占比及对公开 layout 变更的可见性。 `packages/core/src/utils/workflow-viewer-layout.ts:383` · `packages/react/src/components/WorkflowViewer.tsx:315` · `packages/vue/src/components/WorkflowViewer.ts:313` **复核（2026-12-11）**　仓内事实已核对。两端 1,000 节点下 0／10／100 条回线的端点查找比较为 0／10,010／100,100 次，组件为标题额外比较 0／55／5,050 次；Node 夹具证实重复键取首卡、宽卡锚为第 2 列跨 4 列。实际宿主回线占比须由用户提供；若据此考虑独立优化，再确认公开 layout 消费并验证几何，此探索不构成 O241 顺序出边优化的门槛。
- **V-C32-03 · O245**　**Designer 校验与可见列表重算。** 浏览器单次标题输入两端均实测两次校验，一次给 change 的详情、一次供新树的 UI。选择同节点只打开 Inspector，实测校验、patch 和节点投影均为 0。要确认能否复用校验，分别用受控和非受控夹具，检查回调期间替换或修改 next 后的输入和 issues、publish 禁用、Vue 原位响应，再对照每次操作的校验数与提交时间。 `packages/react/src/components/WorkflowDesigner.tsx:1119` · `packages/vue/src/components/WorkflowDesigner.ts:246` **复核（2026-12-11）**　原文事实已核对。既有双端非受控夹具的标题输入触发两次校验，选择节点时校验、patch 和节点投影为零；受控回写、回调中替换／原位修改 next 及 publish 禁用未做同口径对照。若另行优化 Designer 校验，应在该扩展开工前分别覆盖上述输入、issues 与 Vue 原位响应，并对照校验数及提交时间；此探索不构成 O245 的 Viewer 布局门槛。
- **V-C32-04 · O246**　**页面帧与覆盖率。** 现有样本记录 Chromium 更新加一次同步读布局。若需归因绘制、帧耗时或真实用户负载，在现有双端 Demo 路由套同规模夹具，分别 trace 至少 20 次同类更新，统计 Scripting、Rendering 和长帧中位数及分位数。基线保留原测试，折入 ActionBar 用例后的分支覆盖率和净用例窗口在实现后按 O246 命令测。 `e2e/interaction.spec.ts:85` **复核（2026-12-11）**　原文事实已核对。现有浏览器样本只记录更新和一次同步读布局，不能据此归因绘制或长帧；若另行认定帧收益，实施前须在双端 Demo 各 trace 至少 20 次同类更新。O246 折并后再按其命令测净用例、时长与全仓覆盖，四项覆盖率至少为 83%／84%／76%／85%；可选页面 trace 不构成折并测试的前置门槛。
- **V-C33-01 · O056、O057**　**O056/O057 在宿主实际负载中的收益。** 独立页面已采样，见同输入。大节点夹具上，先在同页做审批并再测退回时产生约 5 ms 的假差值，隔离页面后差值落入典型组内波动。若实际页面经常退回到很早的节点或提交更大、更宽的 schema，固定这些输入并重新采集独立页面的 commit/paint 与 reducer。当前可以结算访问量和结构对象，页面节省缺少可归因证据。 **复核（2026-12-11）**　仓内事实已核对。此项实际约束 O056 和 O057；D063 是 Comment 必填事件决策，与这两项收益无关。独立页面 1,000 步／200 字段下，两端审批与退回试作和基线分布重叠；真实宿主是否常退回早期节点或提交更宽 schema 仍需用户提供负载，再按该输入独立采集 commit、布局与 reducer。现阶段仅记录访问量和结构对象，不认定页面收益。
- **V-C33-02 · O247**　**动作区隐藏时的返回候选派生。** React 未显式提供 `returnTargets` 时，steps 更新仍会派生 `derivedReturnTargets`，Vue 的 computed 由实际内建条读取。1000 步且存在 active、无可见条或宿主自定义 actions 时，最低成本是先计候选行数和成本，再判断推迟派生是否抵得上接线。已测 O247/O244 的 pending 夹具不经过活跃节点候选构造。 `packages/react/src/components/WorkflowTimeline.tsx:771` · `packages/vue/src/components/WorkflowTimeline.ts:949` · `packages/core/src/utils/workflow-runtime.ts:866` **复核（2026-12-11）**　已验证。1,000 步且末节点 active 的 Core 候选列表返回 999 项，Node 25.5.0 上 p10／p50／p90 为 0.05067／0.05221／0.08921 ms。未显式提供 returnTargets 时，React 即使动作区隐藏仍在 steps 更新时派生，Vue 在内建条实际读取时求值；候选生成探索不构成 O247 步骤树规范化的前置门槛，以上不等同页面提交耗时。
- **V-C33-03 · O250、D063**　**发布前和折并后的门禁。** 现有定向测试是未改源码与测试的结果。实际实现后复测用例时长和分支率，并在正式构建、安装包消费中复查 Vue 纯标记和声明。当前成品 diff 的 gzip 优势来自内存对照。 **复核（2026-12-11）**　原文事实已核对。现有 10 个定向测试文件共 276 例通过，属于未折并基线；Vue ActionBar 子路径纯标记内存对照 gzip 20,168→14,855 B，并非正式包结果。O250 实现后测净用例、时长与四项覆盖门槛；D063 仍由用户决定后再验行为和迁移。该 Vue 纯标记属于独立探索，不构成 O250 或 D063 的前置门槛；若将来实施，正式构建后再验安装包与声明。 **复核（2026-12-19）**　已验证。D063 在 Vue 和 React 的直接按钮及「更多」均先拦截空白，确认后只发一次含原文的事件。Chromium 重放内建收集与宿主表单两条迁移路径，写入的意见一致。4 个定向文件 160 例通过（5.26 s），全仓分支覆盖率 77.42%，正式构建与本地安装包消费通过。O250 折并仍须单独复测。
