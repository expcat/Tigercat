# 测试设施、CLI 与 MCP

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

隔离测试模式、消除重复准备，修正 CLI 迁移及 add 查找并压低 MCP 重复读取。

## 前置与顺序

不降低保护，不改变 MCP 元数据形状。先确认安装包的真实路径、别名与触发条件，再修改实现；组件行为缺口留在所属篇。

## 任务表

| 编号 | 波次 | 端          | 任务                                                                              | 来源    | 可观察验收                                                                                                                                                                                                                                                                                                                            |
| ---- | ---- | ----------- | --------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O252 | W5   | 测试        | Vue Modal 的同一次示例打开在两个桌面 spec 重复                                    | T01-F02 | Vue Modal 桌面冒烟只打开一次，iframe 内出现、父壳直属 dialog 为零。                                                                                                                                                                                                                                                                   |
| O253 | W5   | 测试        | 两端 Spotlight 的遮罩点击可以借用 Escape 的关闭记录通过                           | T01-F03 | Escape 与遮罩各发一次关闭；去掉遮罩点击时第二断言失败。                                                                                                                                                                                                                                                                               |
| O254 | W5   | 测试        | React W9 T07 单独收集一例只调用共享 Core 函数的测试                               | T01-F04 | 共享计算只在 Core 验一次，React W9 接线用例保留。                                                                                                                                                                                                                                                                                     |
| O255 | W5   | 测试        | Vue NotificationBell 两例用同一未读项重复挂载与打开                               | T01-F05 | 单次打开覆盖同一未读项与事件，保留真实 Bell 交互。                                                                                                                                                                                                                                                                                    |
| O256 | W5   | 测试        | 主题测试 helper 只有导入，帧调度器两个类型无人消费                                | T01-F06 | 四个未发包名字从 tests/utils 退出，无悬空导入。                                                                                                                                                                                                                                                                                       |
| O258 | W4   | 文档·生成器 | add 跳过 5 个随包示例组件，包内另有 9 个命令不可达的示例文件                      | T03-F02 | 安装包 add 能复制五个现存家族，双端编号 Demo 的路由与 ID 保持有效。                                                                                                                                                                                                                                                                   |
| O259 | W4   | 文档·生成器 | MCP 本地多组件路由会重复读取共享的框架引用                                        | T03-F04 | 同一请求内共享框架引用只读一次，顺序与错误传递相同。                                                                                                                                                                                                                                                                                  |
| O260 | W5   | 测试        | MCP 示例覆盖用例对 186 次重复注册路径重复执行 access                              | T03-F05 | 1,012 次路径检查按 826 个唯一目录执行，仍验证每个 demo.json。                                                                                                                                                                                                                                                                         |
| O261 | W5   | 测试        | 同一远程 stdio spec 为健康态再建一个等价连接                                      | T03-F06 | 恢复会话兼验健康态，坏连接与重连断言仍生效。                                                                                                                                                                                                                                                                                          |
| O262 | W4   | 文档·生成器 | generate test 的两个框架模板只替换包名和测试库名                                  | T03-F07 | 生成的两端测试模板继续使用正确框架包名与测试库。                                                                                                                                                                                                                                                                                      |
| O263 | W4   | 文档·生成器 | CLI 与 MCP 的 11 个内部值导出无需跨模块暴露                                       | T03-F08 | 内部出口收窄后 CLI/MCP 公开命令、包入口和路由不变。                                                                                                                                                                                                                                                                                   |
| O264 | W4   | 文档·生成器 | MCP 任务关键字已限定为字母数字仍逐次转义                                          | T03-F09 | MCP 匹配与脚本正则转义均保留原含义。                                                                                                                                                                                                                                                                                                  |
| O311 | W5   | 测试        | quality:release 不跑 test:special，dist 用例缺失时静默跳过                        | I01-F40 | quality:release 在 build 后跑 test:special；dist 缺失时显式失败。                                                                                                                                                                                                                                                                     |
| O323 | W5   | 测试        | Vue Transfer 三万条策略复用用例在 coverage 高负载下偶发超默认超时                 | I01-F52 | Vue Transfer 策略复用大列表用例设显式超时，全量 coverage 不再因该用例 5s 默认超时偶发失败。                                                                                                                                                                                                                                           |
| O341 | W5   | Core        | rich-text-engine 图片粘贴生命周期测试用固定 20ms 睡眠等待异步 FileReader 偶发失败 | I01-F70 | tests/core/rich-text-engine.spec.ts 的 image paste lifecycle 相关用例不再依赖固定 20ms setTimeout 等待异步 FileReader/Image 解码完成，改用条件轮询（vi.waitFor 或事件/Promise 等待），在高负载（load average > 20）下连续运行与 pnpm test:coverage 中稳定通过且总等待不超合理上限，负向竞态断言（destroy 后迟到 load 不写入）不减弱。 |
| O364 | W4   | 文档·生成器 | 根 types:check 未覆盖 packages/cli 与 packages/mcp 的 tsconfig                    | I01-F93 | 根 pnpm types:check 包含 tsc --noEmit -p packages/cli/tsconfig.json 与 tsc --noEmit -p packages/mcp/tsconfig.json 并以退出码 0 通过；若加入后暴露现存包级类型错误则一并最小修正使两条 tsc 通过。                                                                                                                                      |
| O365 | W4   | 文档·生成器 | CLI add Grid/Row/Col 因示例目录名不匹配而无可复制示例                             | I01-F94 | tigercat add Grid、add Row、add Col 在双端均能复制对应可用示例（grid/01 中的 Row/Col 示例或独立示例），生成代码通过类型与编译检查；add --list 与既有 5 个家族修正（O258）行为不回退。                                                                                                                                                 |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

### O252 Vue Modal 的同一次示例打开在两个桌面 spec 重复

- **现状**　`e2e/components.spec.ts:11–15` 的 Vue 展开和 `e2e/playground.spec.ts:43–49` 均调用 `openDemo` 进入 Vue 的 `modal/modal-01`，点击同一个「打开对话框」。前者只查 iframe 中的 dialog 可见，后者要求名称「基本对话框」，同时断言父页面 `body` 直属的 dialog 数为 0。
- **实施**　在两端冒烟既有的打开动作后断言 dialog 名称及父页直属 dialog 数，移除 playground 的单独 Vue 挂载。预估跨项目去重 54 → 53 例，三桌面各 52 → 51 条收集，移动仍为 2 条，Chromium 冒烟仍 6 条。完整矩阵少 3 个同场景执行，净时间待实跑。
- **收益（估算依据）**　每个桌面项目少一次示例导航、iframe 启动和按钮点击。
- **消费方与回归**　`pnpm e2e:smoke` 只选 components spec，将断言留在此入口。保留两端源代码编辑、重置、`SecurityError` 与最近一次成功预览。保留真实 Modal 交互、iframe 内发布消费者和独立 axe。 `package.json:66` · `e2e/playground.spec.ts:6`
- **本地验证**　`pnpm exec playwright test --list --reporter=list`、`pnpm e2e:smoke`、`pnpm exec playwright test e2e/components.spec.ts e2e/playground.spec.ts --project=chromium --project=firefox --project=webkit`、`pnpm test:coverage:report`。

### O253 两端 Spotlight 的遮罩点击可以借用 Escape 的关闭记录通过

- **现状**　React `tests/react/Spotlight.spec.tsx:137–142` 两次都只要求 spy 曾收到 `false`。Vue `tests/vue/Spotlight.spec.ts:126–131` 先断言 Escape 事件为 `[[false]]`，遮罩后只要求历史列表包含 `[false]`。
- **实施**　保留一次挂载内的两种操作。Escape 后断言恰收一次 `false`，点击 `[data-tiger-spotlight-root]` 内的遮罩之后断言恰有第二次 `false`。调整两处现有正例，保留 `maskClosable=false` 的现有独立负例。 `packages/react/src/components/Spotlight.tsx:336` · `packages/vue/src/components/Spotlight.ts:400`
- **收益（估算依据）**　在现有两例内独立检验遮罩交互，预计 case 数和挂载数均不变。依据是比对源码和现状通过记录。
- **消费方与回归**　React 的 `onOpenChange` 与 Vue 的 `update:open` 分别验收。保留键盘、焦点恢复、query 受控、axe 及 Demo 中真实焦点和关闭链路。 `e2e/interaction.spec.ts:130`
- **本地验证**　`pnpm exec vitest run tests/react/Spotlight.spec.tsx tests/vue/Spotlight.spec.ts`、`pnpm test:coverage:report`。

### O254 React W9 T07 单独收集一例只调用共享 Core 函数的测试

- **现状**　`tests/react/w9-t07.spec.tsx:45–56` 八次调用均直接取自 Core 入口。Core 同一组 W9 spec 已分别调用这八个符号，`isStepClickable(true,false,'error')` 输入和结果完全一致。
- **实施**　将这些输入中各自有效的差异并进已有 Core 行为用例，复用完全重复的 Steps 断言，随后去掉 React 文件开头一例。React 文件后续实际的 Tree、Tabs、Pagination、Spotlight、Anchor/ScrollSpy、Affix 及其他框架接线照跑。
- **收益（估算依据）**　预计 React `w9-t07` 15 → 14 例，Core 14 例与 Vue 11 例沿用现有用例。B00 候选用例 `duration` 为 2.146 ms，React 文件窗口 175.621 ms，净节省待复测。
- **消费方与回归**　保留 Core 的禁用项、溢出、越界、链接拒绝和排序输入，保留两端组件的渲染、受控事件、键盘、焦点及 axe。两个框架组合 spec 由 composite 分组纳入。改动只涉及 Core 与 React spec，不触及公开 Core 导出。
- **本地验证**　`pnpm exec vitest run tests/core/w9-t07.spec.ts tests/react/w9-t07.spec.tsx tests/vue/w9-t07.spec.ts`、`pnpm test:group:composite`、`pnpm test:coverage:report`。

### O255 Vue NotificationBell 两例用同一未读项重复挂载与打开

- **现状**　`tests/vue/w9-data-components.spec.ts:58–70,470–484` 同用 `[{ id: '1', title: 'One', read: false }]`、非受控默认开关与默认触发按钮。第一例打开后标为已读并查一次回调，第二例在同一步打开之后核对两个打开事件和根节点无 `open` 属性。
- **实施**　给保留的标已读用例加原来的两个监听器，在首次打开之后保留两个 `true` 和根属性断言，再点击「Mark as read」验同一项只回写一次。原受控状态和自定义键盘触发两例分开保留，标已读传对对象与布尔值的原断言沿用。预估仅少一例，净耗时以实现后同模式 JSON 为准。
- **收益（估算依据）**　Vue `w9-data-components` 预计 18 → 17 例，省一次挂载和默认按钮点击。B00 拟折入的 open 用例 `duration` 为 10.675 ms，Vue 文件窗口为 207.675 ms。
- **消费方与回归**　保留 Vue 的 `update:open`、`open-change`、默认与自定义 trigger、受控 `open`、只发一次的单项已读以及焦点恢复。React 的 16 例继续覆盖其受控契约，NotificationCenter 的双端交互、ARIA 与 axe 保留。带父层回写的 NotificationBell 示例沿用原 props 与事件。 `tests/vue/w9-data-components.spec.ts:231`
- **本地验证**　`pnpm exec vitest run tests/vue/w9-data-components.spec.ts tests/react/w9-data-components.spec.tsx`、`pnpm test:group:data`、`pnpm test:coverage:report`。

### O256 主题测试 helper 只有导入，帧调度器两个类型无人消费

- **现状**　`git grep -n -w` 逐名核对。React、Vue 的 Checkbox、Input、Radio、Slider、Switch、Textarea 共 12 个文件均只导入两项主题 helper。两个帧类型只见定义与 barrel 的通配转发，工厂各有 19 个实际调用。 定位于 `tests/react/Switch.spec.tsx:14`、`tests/vue/Drawer.spec.ts:14`、`tests/utils/theme-helpers.ts:13`。
- **实施**　移除两个零调用的主题 helper 及 12 份 spec 中的空导入，移除帧调度器两个无引用类型出口。四名均只在 tests/utils，没有随包导出；逐个核实 spec 的既有主题设置、帧调度、清理与断言。
- **收益（实测依据）**　移除两个无调用 helper 与两个无消费者类型，释放 12 份 spec 的闲置导入；套件墙钟变化待测。
- **消费方与回归**　除 12 份表单 spec 外，React Switch 仍在 `:157` 调普通 axe，Vue Drawer 仍在 `:672` 调 isolated axe、在 `:681–692` 调普通 axe。两端卸载、portal/Teleport 残留、帧调度恢复与 node 环境守卫均由现有清理链保护。 `tests/react/Switch.spec.tsx:153` · `tests/vue/Drawer.spec.ts:663` · `tests/setup.ts:1`
- **本地验证**　`pnpm test:group:form`、`pnpm test:group:feedback`、`pnpm exec vitest run tests/core/dom-cleanup.spec.ts tests/core/focus-utils.spec.ts`、`pnpm test:coverage:report`。

### O258 add 跳过 5 个随包示例组件，包内另有 9 个命令不可达的示例文件

- **现状**　`packages/cli/tsup.config.ts:13–29,44–46` 按源目录名复制 `01/App`。`packages/cli/src/commands/add.ts:230–261,284–310` 从组件名推出目录。10 个文件与示例源字节一致，共 3,923 B。
- **实施**　将 CLI 推导出的家族目录映射到示例站现有五个键，在组件事实表核对 9 个从未被命令使用的示例文件，按实际可达清单调整随包资源。保留物理目录、路由、薄页键与 demo.json 的 ID；用实际安装包逐框架 add，再比较 pack 清单。
- **收益（实测依据）**　Vue 和 React 的 5 个组件各能恢复一个已有示例。仅移除 9 个无命令消费文件的隔离 pack 减少 4,547 B 压缩大小及 16,195 B 解包大小。
- **消费方与回归**　CLI add、doctor 的随包副本以及示例站五组路由。按本篇五键映射核验，不移动物理目录。
- **本地验证**　`pnpm --filter @expcat/tigercat-cli build`、`pnpm exec vitest run tests/core/cli.spec.ts`、`pnpm quality:release`。

### O259 MCP 本地多组件路由会重复读取共享的框架引用

- **现状**　`packages/mcp/src/router.ts:141–171,216–250,279–294,570–588` 在各组件和主题中读取正文，最后才去重返回的引用。`packages/mcp/src/skill-index.ts:293–329` 逐次调用 `source.readText`，文件源每次做两次 `realpath` 和一次 `readFile`（`packages/mcp/src/source.ts:49–70`）。包装实际 `loadSkillIndex()` 的 `index.source.readText` 记录调用路径，`getTigercatComponent({component:'Grid'})` 共 8 次、6 个唯一路径，React 单端 6 次、5 个唯一路径。
- **实施**　在同一次多匹配组件或任务请求内，以规范化路径共享文件源读正文的 Promise。小节提取、UTF-8 截断和返回去重仍沿用现有逻辑。三个样本可少 2、1、1 次文件读取及对应 4、2、2 次 `realpath`。实现后测本地耗时和分配开销。
- **收益（估算依据）**　多匹配样本的实际重复读取次数为每次 1–2 个，去重后的延迟尚无对照。收益范围为同一次请求内共享路径的本地读取。
- **消费方与回归**　`getTigercatComponent`、`routeTigercatTask` 及其 stdio tool 和资源路由，兼顾调用方提供的文件源。两个组件可指向同一路径的不同小节，返回身份仍按 `path+section`。同进程的下一次本地请求可看到文件修改，保留缺失文件、allow-list、根目录限制、指针式响应和 `maxBytes` 的语义。
- **本地验证**　`pnpm exec vitest run tests/mcp/mcp-routing.spec.ts tests/core/tigercat-mcp.spec.ts tests/core/tigercat-mcp-remote.spec.ts`。

### O260 MCP 示例覆盖用例对 186 次重复注册路径重复执行 access

- **现状**　`tests/mcp/mcp-routing.spec.ts:70–92` 对每个组件检查标题、匹配数与每个匹配的 `demo.json`。在同一提交用成品 `loadSkillIndex()` 遍历 `components.values()`、对 `references.examples` 应用同一正则并取 Set，得到上述计数，826 条均可达。用 `extractMarkdownSection` 同样的小节边界复核时，185 个小节各有匹配，路径集合相同。
- **实施**　每个组件仍检查自己的标题和小节中至少一个模块。将这些模块路径合到该用例的一份 Set 后逐一验证 `demo.json`。预期 826 次 `access`，继续逐项捕获缺失注册。保留 `tests/mcp/mcp-routing.spec.ts:51–68` 的 props 小节契约。
- **收益（实测依据）**　相同 185 个示例引用文件的正则扫描得到 1,012 个匹配、826 个唯一模块目录，可省 186 次文件系统检查（18.38%）。耗时变化待实现后复测。
- **消费方与回归**　MCP 路由引用由生成文档、185 个组件条目及两端 Demo 注册共同支撑。应保留组件缺标题、该小节缺所有模块、任一模块登记文件缺失这三类失败信号。测试仍通过实际注册文件验收。
- **本地验证**　`pnpm exec vitest run tests/mcp/mcp-routing.spec.ts`、`pnpm test:coverage:report`。

### O261 同一远程 stdio spec 为健康态再建一个等价连接

- **现状**　`tests/core/tigercat-mcp-remote.spec.ts:262–294` 已用 `--base-url` 连接同一成品并验证初始化失败、工具与资源恢复、缓存。`:296–350` 先在独立进程测 `TIGERCAT_MCP_BASE_URL` 的 `--doctor`，又用同一 URL 和参数启动并握手，测试工具清单、Grid 路由、非法引用。
- **实施**　在现有恢复会话成功后复用同一 client 执行远程健康态的清单、Grid 和非法引用断言，再验证缓存和清理。独立保留环境变量 `--doctor` 与本地 `--root` 协议用例。远程 spec 少一个 stdio 子进程和一次握手，毫秒收益待重复采样。
- **收益（估算依据）**　可以省去一个 stdio 子进程与握手。B00 两条远程用例为 192.127 ms 和 570.493 ms，后一条含独立 `--doctor` 的 402 个引用读取，整个窗口不能归给重复的 stdio 连接。
- **消费方与回归**　保留 stdout 的 doctor 格式、环境变量 fallback、`--base-url`、同会话重试、工具与资源错误表达、远程实际 HTTP 装载，以及本地 resource template、prompt 和引用读取。恢复会话 `finally` 复位 fixture 的失败状态，doctor 仍在正常镜像上独立执行。
- **本地验证**　`pnpm exec vitest run tests/core/tigercat-mcp-remote.spec.ts tests/core/tigercat-mcp.spec.ts`、`pnpm test:coverage:report`。

### O262 generate test 的两个框架模板只替换包名和测试库名

- **现状**　`packages/cli/src/commands/generate.ts:121–138,140–157` 的两个模板共享 `void` 引用、required props 注释、Vitest `describe`/`it.todo`。`:55–76` 负责框架分流、路径守卫、存在检查、预览和写入。从已有 CLI 产物运行 `generate test Table --framework both --output <fixture>` 后比较两个各 14 行的输出，仅第 2 行组件包和第 9 行 `@testing-library/<framework>` 不同。
- **实施**　以一个接收目标框架的现有模板函数替代两份字符串，由框架选择导入包和测试库后插值，继续由调用方选 `.spec.ts`、`.spec.tsx` 及目录。合并范围限于 `generate test` 骨架。
- **收益（估算依据）**　只需维护一份测试骨架，预计净减约 15–18 条源码行，合并后的 JS 字节待构建核对。
- **消费方与回归**　`generate test --framework vue3|react|both`、`componentImportSpecifier`、SSR/零 DOM 使用场景以及应用现有测试文件。Vue 和 React 按实际组件子路径生成并保留 required props 的提示。`tests/core/cli.spec.ts:811–836` 检验根目录边界及已存在目标跳过。
- **本地验证**　`pnpm exec vitest run tests/core/cli.spec.ts`。

### O263 CLI 与 MCP 的 11 个内部值导出无需跨模块暴露

- **现状**　`git grep -n -w` 核对 CLI `collectMigrateFiles`（`packages/cli/src/commands/migrate.ts:726–745`）与 `PUBLIC_COMPONENT_RECORDS`（`packages/cli/src/constants.ts:73–90,103–106`），前者服务当前 planner，后者服务本模块的组件集合及子路径查询。MCP `createComponentRoute`（`packages/mcp/src/router.ts:145,162,210`）只服务本模块的组件和任务路由。`packages/mcp/src/skill-index.ts:23–37` 的 4 个限值只供两个 clamp。
- **实施**　把 10 个值收为本模块定义，删除 `skill-index.ts` 的一行再导出，继续用 `source.ts` 提供路径正规化。收益以源码模块边界和那一行再导出计。
- **收益（实测依据）**　10 个定义只被原模块使用，1 个内部再导出无消费方。收益为收紧源码模块界面，预计只有再导出减少 1 行，运行时功能继续执行。
- **消费方与回归**　保留 CLI 命令绑定、迁移遍历、组件查询，保留 MCP 本地/远程索引、守卫及 URL 解析。CLI `planMigrate` 和 `rewriteSource` 仍被命令及 spec 调用，MCP 两个 clamp 的跨模块调用继续使用。两包其余出口归宿见「无发现的已查范围」。
- **本地验证**　`pnpm exec vitest run tests/core/cli.spec.ts tests/core/w10-shell.spec.ts tests/core/tigercat-mcp.spec.ts tests/core/tigercat-mcp-remote.spec.ts tests/mcp/mcp-routing.spec.ts`。

### O264 MCP 任务关键字已限定为字母数字仍逐次转义

- **现状**　`packages/mcp/src/router.ts:595–609` 先经 `normalizeName`，单独的 `/^[a-z0-9]+$/` 通过后才调用 `escapeRegExp`。含 CJK 统一表意字符的分支用 `includes`。
- **实施**　MCP router 匹配已限定字母数字的关键字时直接使用关键字，移除该处 escapeRegExp。脚本层在 `scripts/validate-example-sources.mjs:109–111` 改用 `scripts/utils/strings.mjs:2–4` 的同一实现。保留脚本对含正则元字符输入的行为。
- **收益（实测依据）**　唯一调用的入参只含 `[a-z0-9]`，与转义正则匹配集合交集为空。可移除 3 行 helper 及每次 ASCII 关键字比较的一次 `replace`，整条路由耗时未量化。
- **消费方与回归**　保留原始任务文本的单词边界、大小写匹配、CJK 关键字长度门槛及别名优先级。调用 `routeTigercatTask` 的工具、根入口和本地/HTTP 索引消费方继续共享原行为。
- **本地验证**　`pnpm exec vitest run tests/mcp/mcp-routing.spec.ts`。

### O311 quality:release 不跑 test:special，dist 用例缺失时静默跳过

- **现状**　`pnpm test:special`（`package.json:39`）单独运行被默认 `pnpm test` 排除的 4 个命令式反馈 spec（`vitest.config.ts:93` 的 `FORK_ONLY_SPECS` 去掉 `cli.spec.ts`），`quality:release`（`package.json:61`）在 `pnpm build && pnpm test` 之后没有调用它，`.github/workflows` 的 4 个 workflow 都不跑测试。`tests/README.md:38` 写「coverage 后定向补跑被排除的 4 个 spec」，`scripts/README.md:23` 写「默认 `pnpm test` 已包含它们」，两处口径相反。`tests/core/imperative-side-effects.spec.ts:231`、`:424`、`:519` 的 dist 子进程用例用 `it.runIf(builtFeedbackDistReady())`，dist 缺失时静默跳过；O173 与 O305 的冷启动守卫都只在这些用例里。来源是 O305 验证报告的范围外发现，用户于 2026-12-22 批准登记。
- **实施**　`quality:release` 在 `pnpm build` 之后加 `pnpm test:special`；dist 缺失时在该流程里显式失败而不是跳过（例如 `test:special` 设置一个要求 dist 存在的开关，开关打开时 `runIf` 的条件改为抛错），默认 `pnpm test` 与 coverage 的排除不变。`tests/README.md` 与 `scripts/README.md` 的口径改成同一句话。不改组件、测试分组与公开面，不改 CI workflow。
- **收益（以实测为准）**　发布前门禁跑到 O173、O305 的冷启动守卫；dist 缺失时门禁失败而不是全绿。
- **消费方与回归**　`quality:release` 的时长（`test:special` 约 25 秒）、coverage 的 fork 数不变、`pnpm test` 的默认收集不变。
- **本地验证**　`pnpm build && pnpm test:special`（dist 用例全部执行、无跳过）；移走 `dist` 后 `pnpm test:special` 显式失败；`pnpm release:check`、`pnpm format:check`、`pnpm docs:links`。

### O323 Vue Transfer 三万条策略复用用例在 coverage 高负载下偶发超默认超时

- **现状**　`tests/vue/Transfer.spec.ts` 的 `reuses per-panel virtual window strategies across 30 source scrolls and rebuilds on invalidation` 构造 30,000 条 `dataSource` 与 15,000 个 `modelValue`，默认用 vitest 5,000 ms 超时。O166 验证（2026-12-24）首轮 `pnpm test:coverage` 多 worker 高负载下该用例耗时 6,306 ms 超默认超时失败（其余 10,875 条全过）；该文件单独重跑 22/22 通过（耗时约 1.24 s），空闲环境全量 `pnpm test:coverage` 复跑也通过。此前派工说明里的已知间歇清单只列了 `Dropdown.spec.ts` 与 `Transfer.spec.ts:310`（或附近行号），未覆盖这一条。来源是 O166 验证报告的范围外发现，按用户「默认登记」规则登记。
- **前置说明**　本任务排在 **O340**（Transfer hasTransferKey 选中判定 O(N×M) 算法根因优化）之后执行。O340 落地后先原样重跑本用例在高负载 coverage 下的耗时：若已不再超过默认 5s 且连续 3 次 coverage 稳定通过，则优先不改超时、直接写回根因已解的验证证据并归档（保留用例现有断言与 30,000 规模）；若 O340 后在高负载下仍有超过 5s 的情况，再按下方方案只给超时的重负载用例补显式超时。
- **实施**　给这条重负载用例单独设置显式用例级超时（例如第三参数或选项 `timeout` 设为 15,000 或 20,000 ms，须明显高于已观测的 6,306 ms 高负载峰值并留余量；以当前 vitest 版本 `it(name, fn, timeout)` 或 `it(name, { timeout }, fn)` 实际签名核对后写对）。不改全局 `testTimeout`、不改 `vitest.config.ts` 的覆盖率阈值与排除规则、不减少 30,000 / 15,000 数据规模、不放宽任何 `windowBuilds.count` 断言。顺带只读核对 `tests/vue/Transfer.spec.ts` 与 `tests/react/Transfer.spec.tsx` 中是否还有同量级（≥10,000 项、多次 scroll 模拟）的用例依赖默认 5,000 ms 超时，若存在同样只在该用例上补显式超时并在报告列出；不要给轻量用例统一放宽超时。
- **收益（以实测为准）**　消除该用例在 `pnpm test:coverage` 多 worker 负载下的 5 s 超时抖动，不改变任何覆盖分母与断言强度（用例总数净增 0，覆盖断言 0 删改）。
- **消费方与回归**　`tests/vue/Transfer.spec.ts` 与 `tests/react/Transfer.spec.tsx` 全部用例通过；默认 `pnpm test`、`pnpm test:coverage` 与 `tests/README.md` 分组收集范围不变；生产源码 `packages/` 与 `vitest.config.ts` 不改。
- **本地验证**　`pnpm exec vitest run tests/vue/Transfer.spec.ts tests/react/Transfer.spec.tsx`、连续 2 次 `pnpm test:coverage:report`（或 `pnpm test:coverage`）确认四项覆盖率阈值 statements 83% / functions 84% / branches 76% / lines 85% 通过且该用例不再超时。

### O341 rich-text-engine 图片粘贴生命周期测试用固定 20ms 睡眠等待异步 FileReader 偶发失败

- **现状**　tests/core/rich-text-engine.spec.ts 约 360-363 行定义 const flushReader = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 20) })，在 image paste lifecycle 一组用例（inserts a pasted bitmap and reports one change、ignores a late load after destroy 等）中粘贴 bitmap 后固定睡眠 20ms 再断言 DOM 中 img 数量与 changes 回调次数。O331 独立验证期间本机 quotalite-tray 常驻占用 300%+ CPU（load ~18）时，第一次 pnpm test:coverage 中 tests/core/rich-text-engine.spec.ts:381 因固定 20ms 不足以等完 FileReader 异步读取/解码而失败（期望 1 张 img 得到 0）；单独重跑该文件 3 次及带 coverage 单跑均 39/39 通过。固定短睡眠在高负载机器上是典型时序 flake。
- **实施**　仅修改 tests/core/rich-text-engine.spec.ts（不改生产代码 rich-text-engine 实现）：把 image paste lifecycle 里依赖固定 20ms flushReader 的正向断言改为 vitest 内置的 await vi.waitFor(() => { expect(ctx.element.querySelectorAll('img')).toHaveLength(expected) }, { timeout: 1000, interval: 10 })（或用真实回调完成 Promise 通知，二选一以简单可靠为准）。特别注意验证「迟到的 load 在 destroy 后不写入」或「不应触发第二次 changes」的负向断言：不能只用 vi.waitFor 等一个立即为真的否定条件就提前返回（那样反而缩短等待掩盖竞态）！对负向断言应先确保触发异步操作的真实前置步骤确实已完成（例如先做一次正向等待确认 load/reader 流程已跑到预期阶段，或保留一个不短于原 20ms 且在上限内合理的负向观察窗口，并用注释说明为什么不能缩短），务必逐条读懂原用例意图后再改，不得把 ignore late load after destroy 改成刚 dispatch 完没等 load 就断言通过。
- **收益（以实测为准）**　消除 image paste lifecycle 用例在高 CPU 负载下因 20ms 睡眠不足导致的间歇失败；在高负载背景下连续运行该 spec 5 次全部通过，正向用例正常路径下条件满足即返回。
- **消费方与回归**　tests/core/rich-text-engine.spec.ts 全部用例与覆盖率（不得降低断言强度、不得删测试用例、用例总数净增 0）；pnpm test、pnpm test:coverage、advanced 分组测试。
- **本地验证**　pnpm exec vitest run tests/core/rich-text-engine.spec.ts（连续跑 3 次全部通过）、带 coverage 单独跑该文件、pnpm test:group:advanced。只改测试文件不影响 size:check，但需通过 prettier --check 与 lint。

### O364 根 types:check 未覆盖 packages/cli 与 packages/mcp 的 tsconfig

- **现状**　根 package.json 的 types:check 为 node ./scripts/check-public-types.mjs && node ./scripts/check-vue-props-parity.mjs && tsc --project tests/types/tsconfig.json && tsc --noEmit -p packages/core/tsconfig.json && tsc --noEmit -p packages/vue/tsconfig.json && tsc --noEmit -p packages/react/tsconfig.json，缺少 packages/cli/tsconfig.json 与 packages/mcp/tsconfig.json。O346 已把 core 包级源码 tsc 纳入该门禁，但 CLI 与 MCP 包源码仍只能靠 tsup 构建发现类型错误。主代理在 HEAD 672070383 只读核对两个 tsconfig 文件均存在。
- **实施**　先只读运行 node_modules/.bin/tsc --noEmit -p packages/cli/tsconfig.json 与 -p packages/mcp/tsconfig.json（不写文件）确认当前是否退出 0：若均通过，直接在根 package.json 的 types:check 末尾按 core/vue/react 之后顺序追加 && tsc --noEmit -p packages/cli/tsconfig.json && tsc --noEmit -p packages/mcp/tsconfig.json；若报错，最小修正对应类型声明或导入类型（不改运行时行为、不放宽 tsconfig strict），使两条 tsc 退出 0。检查 scripts/README.md 或 AGENTS.md / tests/README.md 是否逐字列出 types:check 组成，若列出则同步一行说明。注意与 O259、O263 的 mcp/cli 源码改动不冲突（本项只改 package.json 脚本及必要的纯类型标注）。
- **收益（以实测为准）**　types:check 覆盖包数由 core/vue/react 3 个扩展到包含 cli、mcp 共 5 个包级源码 tsconfig；当前错误基数以实施时实测记录。
- **消费方与回归**　pnpm types:check、pnpm quality:static 与本地/发布静态门禁的执行时长增加约数秒；check-public-types 与 props-parity 顺序不变（继续避免与 pnpm lint 并行）。
- **本地验证**　pnpm types:check（退出 0）、pnpm lint（随后串行跑，0 error / 不超过基点 warning 数）、若改了 packages/cli 或 packages/mcp 类型标注则跑 pnpm exec vitest run tests/core/cli.spec.ts tests/mcp/mcp-routing.spec.ts。

### O365 CLI add Grid/Row/Col 因示例目录名不匹配而无可复制示例

- **现状**　packages/cli/src/constants.ts:96 的 resolveAddableComponents('grid') 返回 ['Row', 'Col']，但随包示例目录按 kebab-case 组件名存放（如 grid/01，Row 与 Col 的演示在 grid/01 内或别名下），CLI add 按 Row→row/Col→col 推导示例目录时找不到对应示例文件。O258 实现报告确认 add Grid / Row / Col 因此提示无独立示例可复制，而 grid/01 包含 Row/Col 实际用法。实施前先读 packages/cli/src/commands/add.ts 与 packages/cli/src/utils/example-key.ts（O258 新增文件，若已落仓；未落仓则看 O258 报告）确认示例目录/键解析规则及 examples/example/*/src/examples/grid/ 下的真实目录与 App 结构。
- **实施**　在不改变 O258 五个家族（BackTop、DatePicker、QRCode、TimePicker、TreeMapChart）映射契约的前提下，为 Grid/Row/Col 建立明确的示例映射（例如 Row 与 Col 映射到 grid/01 示例，或从 PUBLIC_COMPONENT_RECORDS / 示例事实源读取真实目录；若 grid/01 同时演示 Row+Col，确认复制到目标项目后 import 语句与组件使用可独立编译运行，必要时在包内示例映射层做源码 import 归一化而非改动现有示例站的路由结构）。不得破坏 examples 示例路由编号与示例站 example:sources:check / example:compile:check；若映射在 packages/cli 内部表维护，确保 CLI 构建产物（packages/cli tsup config）正确携带。同时只读核对 Notification 等 resolveAddableComponents 返回 [] 的项是否有同类隐性问题，属其他机制的只在报告说明不扩大范围。
- **收益（以实测为准）**　tigercat add Grid / Row / Col 由无可复制示例变为可复制出通过编译的示例；其余组件 add 行为逐字节不变。
- **消费方与回归**　CLI add 命令（默认交互/指定组件/多组件组合/--dry-run/--framework vue3,react）、O258 的 example-key 映射、generate 命令、随包文件白名单与 npm pack 产物大小；不改公开组件 API。注意本项若改 tests/core/cli.spec.ts 中 add 测试段，应排在 O262、O258、O259、O263 落仓后（写进派工说明），避免并发冲突。
- **本地验证**　pnpm exec vitest run tests/core/cli.spec.ts、pnpm build（含 CLI 构建）、用隔离临时目录 npm pack 安装 CLI 后实测 add Grid / add Row / add Col（--framework vue3 与 react）生成文件并运行项目类型/编译检查；pnpm example:sources:check（若动了 examples）。

## 测试空档与折并

模式隔离按 `tests/README.md:26` 同步说明。保留独立 axe、全量嵌入、普通组件单跑与混跑。Modal/01 在两端预览 iframe 内，合并桌面冒烟仍验父壳直属 dialog 为零（`e2e/playground.spec.ts:48`）。单独点击 Spotlight mask 应关闭；移除 mask handler 后该断言必须失败。测试 helper 四个名字限 `tests/utils`，随测试修改。CLI/MCP 只折并重复路径 access 与第二次健康 stdio 握手，保留恢复、坏快照、真实成品 add 与 migrate。O260、O261 折并后用相同 reporter 对比定向耗时与覆盖率。`vitest.config.ts:68` 的 locales 前缀与 :70–73 旧日期源码别名分别核对，安装包走真实子路径。全量嵌入 axe 的已知基线失败在 React Tabs 可关闭标签，归浮层导航篇的 O145。

## 跨组件核对

CLI add 应修正推导出的目录键，命中现存 `datepicker`、`timepicker`、`qrcode`、`backtop`、`treemap-chart`。物理目录、路由、薄页键与 demo.json ID 同源，覆盖两端 26 个编号 Demo、生成文档 28 处引用。改查找即可；移动目录会连带薄页键、`scripts/validate-example-sources.mjs:145`、文档生成与 MCP 快照。内部脚本可复用 `scripts/utils/strings.mjs:2–4`，替代 `scripts/validate-example-sources.mjs:109–111` 的相同 escapeRegExp。MCP 的受限字母数字输入可直接匹配；Core 时间解析保留自己的发布边界。

## 待验证

每项的编号后列出受影响的任务或决策。探索性测量只挡对应的扩展或收益认定。

- **V-T01-01 · O251、O256**　**实现后耗时与覆盖。** 当前四项阈值均通过。最小对照为改前后用相同环境、输入和 JSON reporter 跑受影响 spec，再以 `pnpm test:coverage:report` 与 `pnpm test:special` 验证总体覆盖和命令式回归，`pnpm test:a11y` 及 `TIGER_A11Y=1 pnpm test` 验证扫描范围。用例 `duration`、文件窗口和墙钟分别比较。当前快照不能推出任何删改后的覆盖或节省。 `BASELINE.md:4998` **复核（2026-12-10）**　原文事实已核对。`BASELINE.md:4998` 起是 V8 Coverage 一节，基线为 statements 84.49%、functions 87.95%、branches 76.59%、lines 87.80%，都在阈值之上。留到 O251 与 O256 实现后，用相同环境和 JSON reporter 比较受影响 spec 的用例 `duration` 与墙钟，再以 `pnpm test:coverage:report` 确认四项阈值和总用例数不低于当前。 **复核（2026-12-11）**　同一提交重跑，覆盖模式 574 文件、10,407 例全部通过，statements 84.49%、functions 87.95%、branches 76.59%、lines 87.80%，与 `BASELINE.md:5004–5007` 相同。932 个覆盖文件里只有 `packages/react/src/components/FileManager.tsx:280–282` 的 `requestAnimationFrame` 回调命中数不同，由 2 变为 0，已覆盖的 statements、functions、lines 各少 1，分母不变。默认集 578 文件、10,443 例，墙钟 55.587 s，其中 1 例失败是 `tests/vue/Dropdown.spec.ts:515` 的计时性间歇失败，说明见 O134。实现后比较以分母和四项百分比为口径。 **复核（2026-12-13）**　已验证。O251 前后用相同环境、输入和 JSON reporter 复测：混跑样本由 1 通过 1 失败变为 2 例通过，用例耗时 161.6 → 98.1 ms、文件窗口 237 → 233 ms、墙钟 1.787 → 1.696 s，其中 Tabs 用例 96.8 → 23.7 ms；三份独立 spec 均为 3 文件 45 例通过，用例耗时 418.4 → 429.0 ms、文件窗口 379 → 372 ms、墙钟 2.100 → 2.449 s；Core 分组均为 240 文件 3,672 例通过，用例耗时 9,161.5 → 8,700.6 ms、文件窗口 31,647 → 31,378 ms、墙钟 33.374 → 32.807 s。`pnpm test:coverage:report` 为 575 文件 10,438 例，statements 84.63%、branches 76.72%、functions 88.15%、lines 87.93%，四项阈值通过；special 36 例与独立 a11y 45 例通过。显式 `TIGER_A11Y=1 pnpm test` 仍执行内嵌扫描，只有既有 React Tabs `nested-interactive` 失败。O256 留待其实现后复测。
- **V-T01-02 · D027**　**Vue TreeSelect 的 RTL 绑定与初始打开。** React 在阿语 locale 下由 ArrowDown 打开，再以 ArrowLeft 展开子项。Core 覆盖进/出键方向映射，两端 Cascader 各有 RTL 专例，Vue TreeSelect spec 缺少同等组件路径。最低成本按 D027 的 Vue TreeSelect 用例驱动收起的父项，从 RTL 键验证子项可见、active descendant 有效及返回父级。现有浏览器夹具在打开的 Drawer 中点击 TreeSelect 并使用 `defaultExpandAll`，保护 Escape 与下一 Tab，不能覆盖上述方向或 D027 的首次打开。 `tests/react/TreeSelect.spec.tsx:304` · `tests/core/tree-utils.spec.ts:543` · `tests/react/Cascader.spec.tsx:263` · `tests/vue/Cascader.spec.ts:261` · `e2e/picker-focus.spec.ts:119` **复核（2026-12-10）**　原文事实已核对。`tests/react/TreeSelect.spec.tsx:304` 的用例在阿语 locale 下由 ArrowDown 打开、ArrowLeft 看到子项；`tests/vue/TreeSelect.spec.ts` 的用例里没有 RTL 键盘路径，两端 Cascader 与浏览器夹具的引用行号属实。补测留到 D027 定案并实现之前：在 Vue TreeSelect 加同一场景的用例，断言首次按键打开、方向键展开后子项可见、`aria-activedescendant` 指向子项、返回键回到父项。现有浏览器夹具只保护 Escape 与下一 Tab。 **复核（2026-12-17）**　已验证。独立重放 npm 3.0.3、基点 `3b937d19f` 和候选构建的双端各 40 个 Chromium 场景，并用组件级阿语 locale、`document=false` 保持锚点在视口内。三套产物的 Vue 与 React 都由原生 ArrowDown 打开并激活 Root，第一次 ArrowLeft 展开 Root 且显示 Branch，第二次进入 Branch，ArrowRight 返回 Root。各阶段 `aria-activedescendant` 均指向实际可见行。新增 Vue spec 与双端 TreeSelect/Core 聚焦集共 105 条通过。
- **V-T01-03 · D031**　**TimePicker 打开后自动聚焦。** `e2e/picker-focus.spec.ts:95–117` 先手动聚焦输入，再按 ArrowDown。显式聚焦面板项之后才按 Escape。它保护面板内退出及焦点恢复。D031 验收应在真实打开、定位完成后直接检查可见候选是否获得焦点，再发 Escape。用现有 Chromium 桌面项目按 500 / 1280 px 设置视口，按 V-C11-03 的真实打开场景分别保留和模拟缺少 `matchMedia`。当前 `mobile-chromium` 只收集 `mobile-touch.spec.ts`，D031 中为 picker 验收加该项目不会增加标的覆盖。实现后用 `pnpm exec playwright test e2e/picker-focus.spec.ts --project=chromium`。 `e2e/picker-focus.spec.ts:95` · `playwright.config.ts:18` **复核（2026-12-10）**　原文事实已核对。`e2e/picker-focus.spec.ts:95` 起的循环先手动聚焦输入并按 ArrowDown，到第 104 行才显式聚焦面板项，第 108 行才按 Escape；`playwright.config.ts:35` 的 `mobile-chromium` 只收集 `mobile-touch.spec.ts`。补测留到 D031 定案之前：真实打开并完成定位后直接断言可见候选获得焦点，再发 Escape 检查面板关闭与焦点回到输入，视口 500 px 与 1280 px 各一次，按 V-C11-03 的场景分别保留和去掉 `matchMedia`，命令为 `pnpm exec playwright test e2e/picker-focus.spec.ts --project=chromium`。 **复核（2026-12-17）**　已验证。独立重放 npm 3.0.3、隔离基点和候选包各 48 个 Chromium 场景，旧包与基点首开命中均为 0/80、范围切换均为 24/32；候选在 Chromium 149 与 WebKit 26.5 各达 80/80 和 32/32。Firefox 151 的 500 / 1280 px 探针各 24 场景通过，合计 80/80 次首开与 32/32 次范围切换命中；8 个跨文档组合各重开三次，24 次均有唯一匹配的 `focusin`，Escape 均还焦输入框。指定 Firefox / WebKit E2E 为 8/8，Chromium 完整 picker E2E 为 18/18，覆盖 500、640、1280 px 及有无 `matchMedia` 的真实 ArrowDown、可见定位后聚焦和 Escape 还焦。真实读屏、音频、物理输入法与触屏硬件按派工跳过。
- **V-T01-04 · O254**　**W9 箭头断言。** 两端 render-wire 同时打开 Tooltip、Popover，只对合并的箭头集合断言长度大于 0。两端 Tooltip 各已有定位到自身浮层的箭头测试。缩减组合挂载前，应在 Popover 自身打开场景验浮层内的箭头并确认去掉单侧箭头会失败。 `tests/react/w9-render-wire.spec.tsx:111` · `tests/vue/w9-render-wire.spec.ts:51` · `tests/react/Tooltip.spec.tsx:309` · `tests/vue/Tooltip.spec.ts:355` **复核（2026-12-10）**　已验证。`[data-tiger-floating-arrow]` 的断言全仓共 4 处，就是引用的 4 行，两端 Popover spec 没有箭头断言。探针让两端 Popover 单独打开，各自浮层内只有 1 个箭头且 `aria-hidden` 为 `true`；用转换插件在内存里去掉 Popover 的箭头标记后，这两条断言都失败（期望 1 个，实际 0 个）。计划里没有任务缩减 render-wire 的组合挂载，本项不构成 O254 的前置门槛。
- **V-T01-05 · O201**　**图表文档锁定。** 11 个 `responsive` 样本检查两端实现文字、Core JSDoc 和生成文档，另 7 个检查 padding 和漏斗渐变文档。缩减前先确认缺省响应式有真实挂载保护，并以生成前后对照核对原文案。源文案写错时，`docs:api:check` 仍可能通过一致性检查。 `tests/core/w9-g8-chart-docs.spec.ts:82` **复核（2026-12-10）**　已验证。`tests/core/w9-g8-chart-docs.spec.ts:82` 起的 11 项比对两端实现文字、Core JSDoc 和生成文档，读的是磁盘上的源码文字。缺省响应式没有行为级的挂载保护：用转换插件在内存里把 11 个组件两端的 `responsive` 缺省值翻成 `false` 后，unit 项目 573 个文件、10,318 例全部通过；阳性对照里宿主的 `h-full` 消失、根节点由 `block` 变成 `inline-block`。不传 `responsive` 的挂载用例只在 SankeyChart 与 `tests/vue/ChartSubComponents.spec.ts` 里，都不在这 11 个组件内。计划里没有任务缩减这份 spec，本项不构成 O201 的前置门槛；按本项的判据，今后要缩减它，先补一条不传 `responsive` 的挂载用例。
- **V-T01-06 · O251**　**测试库的自动清理与显式清理开销。** 本机两份 Testing Library 的入口在存在全局 `afterEach` 时会注册自动清理，仓内另注册 `cleanupVue()`、`cleanupReact()`、`resetTestDocument()` 顺序调用。缺少每次清理实际卸载数和独占时间。只有重复调用成本可证时才有收益，先在各一份 React portal 与 Vue Teleport 代表 spec 中计数并核对 before/after 的宿主、主题、滚动属性与 React `act` 上下文。 `tests/setup.ts:1` · `tests/core/dom-cleanup.spec.ts:22` **复核（2026-12-10）**　已验证。Testing Library 为 React 16.3.2 与 Vue 8.1.0，Vitest 默认的 `sequence.hooks` 为 `stack`。各挂载一个打开的 Modal 并把清理留给钩子：实际卸载 1 次，卸载发生在 `resetTestDocument()` 之前，Testing Library 的自动清理卸载 0 次；首次自身清理的中位数 React 0.215 ms、Vue 0.187 ms。状态清空后再调用，自身清理与另一框架的清理每次都卸载 0 次，连续 20,000 次平均每次不足 1 µs，`resetTestDocument()` 空跑约 0.75 µs。重复调用的成本可测但每次不足 1 µs，收益不可证。计划里没有任务调整清理顺序，本项不构成 O251 的前置门槛。
- **V-T03-01 · O259**　**冷启动与搜索耗时。** CLI 和 MCP 的 `main`、`module`、bin 都落在各自同一 `dist/index.js`。CLI 单入口/静态闭包 100,075 B 原始、21,981 B gzip。MCP 为 54,525/13,714 B，动态新增均为 0。声明另计 13 B 与 6,738 B，`commander`、`prompts`、`picocolors` 和 MCP SDK 为 external（`BASELINE.md:1031–1033,1042,1053–1055,1064,4224–4227`）。同配置隔离分析副本的最终 JS 与发货逐字一致。其前置 esbuild metafile 归因中 CLI `doctor.ts` 22,449 B、`migrate.ts` 18,357 B、组件记录 18,193 B、两个应用模板加样式 13,940 B。MCP 的 server、router、skill-index 分别 16,448、16,025、12,226 B。Rollup 后只有入口整体可精确对齐，前置归因或 size budget 不能推出最终可减字节。最低成本补测在同一个隔离安装环境配对多次起进程，记录 `tigercat --version`、`--help`、不写文件的 `add`，以及 MCP 从 spawn 到 stdio initialize、再到首次/同会话 search 与 route 的中位数及波动。若前置命令加载确占有意义开销，再在隔离副本做拆分对照，同时计入口、静态/动态新增和完整 npm tarball。 `BASELINE.md:2217` **复核（2026-12-10）**　已验证。引用的基线行与 7 个 metafile 归因数字重算一致，发货的 CLI 与 MCP 入口同分析副本逐字节相同。Node 25.5.0、页缓存已热时各起 40 次进程，中位数与最小到最大为：空进程 47.8 ms（43.9–111.4），CLI `--version` 70.3 ms（66.3–91.6）、`--help` 70.8 ms、`add Button --dry-run` 70.3 ms，MCP `--help` 111.3 ms（103.3–179.6）、`--doctor` 142.8 ms。MCP stdio 从 spawn 到 initialize 响应 113.9 ms，`tools/list` 往返 0.99 ms，首次 `tigercat_search` 14.8 ms，同会话再搜 1.44 ms，`tigercat_route` 1.52 ms。20 次分解的中位数是进程启动 35.3 ms、外部依赖导入 CLI 16.1 ms 与 MCP 56.7 ms、包内顶层求值 CLI 1.0 ms 与 MCP 0.14 ms。前置命令加载约占 CLI 进程的 1.4%，没有达到做拆分对照的条件，本项不构成 O259 的前置门槛。
- **V-T03-02 · O259**　**索引与查询的内存成本。** `packages/mcp/src/router.ts:487–548` 搜索扫描组件与 180 个规范化别名，并经 `getInventory` 汇总后再查命中分类成员。`packages/mcp/src/skill-index.ts:60–112` 的本地扫描和远程元数据加载是冷索引路径，成功索引由 `server.ts:202–208` 复用。本机回环 HTTP 首次索引读 `version.json`、`manifest.json`、`context7.json` 各一次。完整 doctor 共 405 次 HTTP 请求，其中 402 次引用探测原本就按顺序运行。先对同一 185 组件、402 引用的快照区分首次索引、热搜索、O259 的正文请求三种开销。可以用同一进程及固定查询比对计数和中位数，命中分类或远程往返的端到端耗时看不出收益时保留既有实现。 **复核（2026-12-10）**　已验证。`packages/mcp/src/router.ts:487–548`、`packages/mcp/src/skill-index.ts:60–112` 与 `packages/mcp/src/server.ts:202–208` 的引用属实，同一快照为 185 个组件、180 个规范化别名、402 个允许的引用路径、11 个主题。新进程首次 `loadSkillIndex()` 20 次的中位数 11.7 ms（最小 7.2 ms，p90 50.6 ms），同进程热加载中位数 4.5 ms，一份索引驻留堆约 538 KB；本地索引做 1 次 `readFile`、8 次 `readdir`、404 次 `existsSync`。16 组固定查询的热搜索里 12 组为 0.08–0.18 ms，`form` 为 0.52–0.61 ms，单字母 `a` 为 2.3–2.4 ms。正文请求的三个样本读 8、6、8 次，唯一路径 6、5、7 个，重复的只有 735–745 B 的框架 index；按路径共享读取后中位数为 0.380 → 0.286、0.254 → 0.228、0.484 → 0.524 ms。回环 HTTP 下首次索引 3 次请求（27–37 ms），doctor 405 次（162–168 ms），搜索 0 次。O259 实现后用同一组输入复测，调用数应为 6、5、7。
- **V-T03-03 · O258、D064**　**随包反事实与真实发布。** O258/D064 的资源差额均取 npm 11.8.0 隔离 pack。O258 的复制及查找修正和 D064 的 doctor 规则仍需合入后的成品 pack 校验，届时比较 unpacked、tarball 和入口 gzip。当前不据此推算最终压缩收益或安装时间。`skills/tigercat/ROADMAP.md`（1,299 B）在两份摘要中，在实际索引的 402 路由引用之外。先核对 `packagedSkillRoot` 调用方、已发布镜像链接以及历史同版镜像的兼容性，再考虑改变 canonical 文件集合。基线没有外部直接读该文件的证据。 **复核（2026-12-11）**　原文事实已核对。`packagedSkillRoot` 定义在 `packages/mcp/src/source.ts:12`，调用方只有 `packages/mcp/src/skill-index.ts:57` 与第 89 行的本地索引和远程元数据读取，以及 `packages/mcp/src/index.ts:137` 的默认根。`skills/tigercat/ROADMAP.md` 为 1,299 B，是随包 `manifest.json` 与 `version.json` 各自 404 个键里的 1 个，不在 `references/` 下的只有 `context7.json`、该文件和 `skills/tigercat/SKILL.md`。`README.md:140` 的镜像 `https://expcat.github.io/Tigercat/mcp/` 现为 3.0.3、提交 `858ce362e`，404 个摘要与随包快照相同，该文件可以取回且 SHA-256 一致。pack 校验留到 O258 与 D064 合入后，届时比较 unpacked、tarball 和入口 gzip。 **复核（2026-12-19）**　已验证。D064 基点 `34eac8513` 与候选均用 npm 11.8.0 打包。MCP 仍为 410 文件，解包 1,250,869 → 1,200,008 B，压缩包 263,814 → 245,316 B，入口 gzip 13,744 → 13,889 B。CLI 解包 323,666 → 324,056 B，压缩包 86,902 → 87,025 B，入口 gzip 22,944 → 23,066 B。新旧二进制交叉读取两代快照和镜像，12 次诊断通过。线上 `858ce362e` 的同版镜像与基点有 83 项摘要不同，重放时两代均拒绝，配回历史快照后均读到 402 个引用。O258 的成品对照仍待该项实施。
- **V-T03-04 · D064**　核实 `skills/tigercat/ROADMAP.md` 的长期归属。它不在 402 个路由引用内，Pages、示例壳、registry 与导航均不读取；`scripts/validate-api.mjs:444,494` 维护预算和路由，`scripts/generate-api-docs.mjs:1755` 从远程清单排除该文件。先盘点外部镜像读者及脚本消费，再决定文件集合。 **复核（2026-12-10）**　仓内事实已核对。`scripts/validate-api.mjs:444` 检查的是该文件的行数预算，`scripts/validate-api.mjs:494` 规定 SKILL.md 与 `references/` 下的普通路由不得链接它，`scripts/generate-api-docs.mjs:1755` 把它排除在 skill markdown 清单之外；仓内提到该路径的只有随包两份摘要和这三处，文件里只有第 7 行一个指向 GitHub 的链接。其余取决于外部镜像的读者与脚本消费，在此之前 D064 只做盘点，不改变文件集合。 **复核（2026-12-19）**　已验证。D064 保留全部 404 个文件。随包快照和 Pages 的 `skills/tigercat/ROADMAP.md` 均为 1,299 B，与线上镜像逐字节相同，仍在清单内、402 个路由引用之外。已核对 `packagedSkillRoot()` 调用方、页面链接及生成和校验脚本。仓外脚本使用情况未知，后续若要缩减文件集合须另行盘点。
