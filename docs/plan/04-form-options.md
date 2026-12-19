# 表单、选项与日历

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

修复表单控制器和复合选择的接线，压低全树搜索、滚动与日期格派生的成本。

## 前置与顺序

不改变筛选回调次数、受控回退或日期默认值。先验证共享控制器与真实窗口，再改控件；有公开时序差异的路径见决策篇。

## 任务表

| 编号 | 波次 | 端    | 任务                                                           | 来源    | 可观察验收                                                                                                                     |
| ---- | ---- | ----- | -------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------ |
| O042 | W5   | 测试  | 纯校验 spec 重复断言并为自定义 Promise 固定等待                | K06-F04 | 异步规则真正结算再断言，去掉固定等待且保留失败路径。                                                                           |
| O084 | W2   | 双端  | Vue 同名 RadioGroup 位于不同表单时会改写另一表单选中项         | C06-F02 | 不同表单同名 RadioGroup 相互独立，组内仍互斥。                                                                                 |
| O085 | W5   | 测试  | Vue Slider 存在一对完全重复的受控更新用例                      | C06-F09 | 保留一条 30→70 的受控值与 ARIA 断言。                                                                                          |
| O086 | W2   | 双端  | NumberKeyboard 按键路径重复验证已规范化的值                    | C07-F03 | 一次按键只校验已规范化值一次，禁用和拒绝路径一致。                                                                             |
| O087 | W5   | 测试  | Input 抖动清理测试初始未激活动画，重复只读测试可合并           | C07-F04 | 先让输入真正抖动，再检查清理；只读场景减少一次重复挂载。                                                                       |
| O088 | W2   | 双端  | 虚拟 Select 活动项远离视窗时连续渲染中间全部选项               | C08-F01 | 活动行远离窗口时只挂可视行和独立活动项，ARIA 引用唯一。                                                                        |
| O089 | W2   | 双端  | 分组虚拟 Select 用固定行高对齐导致活动项离开可视区域           | C08-F02 | 不等高组内 End 导航后活动项在真实视窗内。                                                                                      |
| O090 | W2   | 双端  | 混合分组的选项被归到前一组且逐项重复回扫                       | C08-F03 | 未分组选项不继承前组，解析分组不逐项回扫。                                                                                     |
| O091 | W2   | 双端  | 双端 TagsInput 粘贴完整标签后丢弃末尾未完成文本                | C08-F04 | 粘贴后完整标签提交，保留末尾半成品文字和光标。                                                                                 |
| O092 | W2   | 双端  | Vue TagsInput 接受只读状态下来自外部的空拖放数据               | C08-F05 | 只读 TagsInput 拒绝外部空拖放，现有标签不重排。                                                                                |
| O093 | W2   | 双端  | Vue 多选折叠标签在一次渲染中反复解析同一组值                   | C08-F08 | 同一轮折叠多选只解析一次；展示次序和标签保持。                                                                                 |
| O094 | W5   | 测试  | 标签纯算法断言可归入已有专用测试并减少一个组合用例             | C08-F09 | 纯算法归 Core，框架仍验证真实粘贴/选择与事件。                                                                                 |
| O095 | W2   | 双端  | Mentions 提取与解析各复制一次已经新建的前缀数组                | C09-F09 | 提取与解析保留同一前缀优先级，不复制新建数组。                                                                                 |
| O096 | W5   | 测试  | 双端 AutoComplete 的精确值输入可由已有输入再选择用例覆盖       | C09-F10 | 同一输入再选择用例覆盖精确值，保留两端提交及关闭。                                                                             |
| O097 | W2   | 双端  | TreeSelect 对每个搜索命中从根重找祖先                          | C10-F01 | 大树一次查询复用祖先信息，保持有类型的键、首次 DFS 与展开顺序。                                                                |
| O098 | W2   | 双端  | Transfer 滚动时重建整栏虚拟偏移表                              | C10-F03 | 只滚动 Transfer 不重建整栏偏移表，内容和行高变化仍失效。                                                                       |
| O099 | W2   | 双端  | TreeSelect 多选标签逐键重扫树，React 父级更新还会重复求值      | C10-F04 | 多选标签只遍历一次，重复键、空名和异步标签仍正确。                                                                             |
| O100 | W2   | 双端  | Transfer 渲染时重复分割同一栏的已选项                          | C10-F05 | 同一栏选择集合只分割一次，两端移动结果相同。                                                                                   |
| O101 | W2   | 双端  | Cascader 搜索扁平化随 React 挂载和双端配置身份重做             | C10-F06 | 真实配置变化才重建 Cascader 扁平索引，懒加载与搜索有效。                                                                       |
| O102 | W2   | 双端  | React Cascader 从不渲染面板内的第二个搜索框                    | C10-F07 | 去掉 React 不可达的第二搜索框，面板搜索/键盘仍可用。                                                                           |
| O103 | W2   | 双端  | TreeSelect 为判断是否有节点在挂载时遍历整树                    | C10-F10 | 挂载空/非空树时不为判空全树遍历。                                                                                              |
| O104 | W5   | 测试  | Vue Transfer 右移重复挂载，Core 显式叶断言在两份 spec 重复     | C10-F11 | 合并 Vue 右移挂载与 Core 叶判断，保留转移事件和叶边界。                                                                        |
| O105 | W2   | 双端  | Calendar 在每个日期格重扫全部事件                              | C11-F01 | 同一月的事件按日期准备一次，格内顺序与时区一致。                                                                               |
| O106 | W2   | 双端  | Vue Countdown 同批更新目标和格式时重复重建定时器               | C11-F06 | 同批更换目标和格式只重建一次倒计时，完成事件仍一次。                                                                           |
| O107 | W5   | 测试  | Core TimePicker 回退和 React Calendar 受控跟随各有一处重复断言 | C11-F08 | 合并两个重复断言，保留回退、受控跨月与焦点。                                                                                   |
| O272 | W5   | 测试  | FormItem 对组合控件的静态识别没有用例守住                      | I01-F01 | 两端 FormItem 包 RadioGroup 或 CheckboxGroup 时，label 无 for 且组按 label 取名有用例守住；去掉组标记后断言失败。              |
| O298 | W2   | React | React Rate 的受控值去重使用了父组件未接受的提案                | I01-F27 | 父级持续传 0 并拒绝更新时，半星模式连续按右、右、左只发出两次 0.5，显示仍为 0；指针、外部更新、FormItem 与非受控模式回归通过。 |
| O300 | W2   | 双端  | 具名 FormItem 中的 Select 把 null 字段值当作空串选项           | I01-F29 | 具名 FormItem 的 null 显示 Select 占位符，空字符串仍选中同值选项；原来的字段提交、其他表单控件与独立 Select 通过对照。         |
| O301 | W2   | React | React 受控 MaskInput 同步接受后光标跳到末尾                    | I01-F30 | 受控父组件同步接受时，选区替换和粘贴后的光标与 Vue 的已接受值一致；拒绝、延迟接受、非受控、事件与表单值保持。                  |
| O302 | W2   | React | React 受控 Mentions 同步接受后光标跳到正文末尾                 | I01-F31 | 同步接受中间插入的提及后，React 光标与 Vue 一样位于提及之后；拒绝或延迟接受不错位，D020 的选择身份、事件和表单值保持。         |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

### O042 纯校验 spec 重复断言并为自定义 Promise 固定等待

- **现状**　`form-validation.spec.ts:220–228` 对自定义 validator 的成功和失败各等待 `setTimeout(10)`。B00 原始 `unit.json` 中该用例 `duration` 为 25.442875 ms。Core 成品探针在启动两轮 validate 后观测到空值有 0 个待释放 validator，改用 `'old'` 则有 2 个。 定位于 `tests/core/form-validation.spec.ts:220`、`tests/core/form-controller.spec.ts:229`、`packages/core/src/utils/form-validation.ts:725`。
- **实施**　用 Promise 微任务或可手动释放的 Promise 保留 async 失败/通过输出。保留两个框架各 15 个 hook 用例及原有 debounce、history、规则依赖、英文/本地化契约。给既有 transform 用例补一个真正依赖转换的匹配，例如 `'  value  '` 通过 trim 后的正则 `/^value$/`，当前 required 空白断言即使去掉 transform 也成立。给既有整表竞争用例使用非空输入和两个可独立释放的回调，先完成新轮，再释放旧轮并查 superseded 及最终错误。当前预计 `form-validation` 59 → 56、`form-controller` 26 → 24，本地耗时和总体覆盖以变更后结果为准。
- **收益（估算依据）**　Core 可少运行 5 个用例，异步用例可省掉两次各 10 ms 的定时等待。B00 默认模式下 `form-validation.spec.ts` 59 个用例窗口 42.147 ms，其中 async validator 单用例 25.443 ms，约占 60%。 `BASELINE.md:4398`
- **消费方与回归**　这些 Core 调用断言与两端挂载、controller 订阅、焦点、ARIA 及表单 DOM 契约分别承担不同回归。现有 Vue hook 分支覆盖 4/7，B00 全局 branch 76.59%，距离阈值 0.59 个百分点。实现优先运行严格 coverage，保留独立 axe 及浏览器验证。 `BASELINE.md:5939` · `BASELINE.md:5006`
- **本地验证**　`pnpm exec vitest run tests/core/form-validation.spec.ts tests/core/form-controller.spec.ts tests/react/useFormController.spec.tsx tests/vue/useFormController.spec.ts`、`pnpm test:coverage`。

| 移除或并入                                                           | 保留的用例和可捕获回归                                                                                                                                 |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `form-validation.spec.ts:467–470` 默认英文                           | `:42–45` 精确断言英文 required，`:74–77` 精确断言英文 string type。保留 `:472` 的本地化覆盖。                                                          |
| `form-controller.spec.ts:160–174` 两个直接调用 `validateRule` 的用例 | `form-validation.spec.ts:79–85` 已覆盖数值字符串、true、数组，加入 false。将数字 email、Invalid Date 的断言归入 `:103–108`、`:122–128`，保留类型边界。 |
| `form-validation.spec.ts:261–263` 可选空值跳过 range                 | `:255–259` 改为同一个可选空值用例内分别核对空 email、null email 和空 min，捕获三种原回归。                                                             |
| `form-validation.spec.ts:280–284` 单规则成功返回 null                | 在 `:268–272` 的单规则用例同时核对有效值和 required 失败。多规则、触发器、顺序仍有独立用例。                                                           |

### O084 Vue 同名 RadioGroup 位于不同表单时会改写另一表单选中项

- **现状**　`packages/vue/src/components/Radio.ts:186` 在组变更后恢复 radio。`packages/vue/src/components/Radio.ts:204` 根据 root 与 name 查询所有原生 radio，在 `packages/vue/src/components/Radio.ts:215` 用当前组的旧值逐项赋值，没有检查 input.form。
- **实施**　在 Vue 恢复范围内按原生表单所有者筛选 input.form，同时保留相同 root、name 的原生互斥及受控恢复。不新建组状态框架。至少避免已复现的 1 个无关表单被改写，未估计受影响站点比例。
- **收益（实测依据）**　两个互不关联的表单可出现 DOM 选中状态和提交值错误。普通唯一 name 的页面不受此触发条件影响。
- **消费方与回归**　受影响的是 Vue Radio/RadioGroup 的 options 和 slots、FormItem、通过 `form` 属性指定表单的输入及 iframe/shadow root。需保留同一表单内同名项的原生互斥。React 保持对照。`examples/example/react/src/examples/radio/01/App.tsx:9` 是正常组消费，Vue 对应 radio 示例也需检查。无 prop、事件、导出变更，现有 API 生成物应不变。
- **本地验证**　`pnpm exec vitest run tests/vue/Radio.spec.ts tests/vue/RadioGroup.spec.ts`。

### O085 Vue Slider 存在一对完全重复的受控更新用例

- **现状**　`tests/vue/Slider.spec.ts:117` 与 `tests/vue/Slider.spec.ts:134` 都以 modelValue=30 挂载、断言 aria-valuenow 30、rerender 到 70 再断言 70，只有标题不同。基线该文件收集 30 项。`BASELINE.md:4839` 给出独立基线测试用例窗口 80.804 ms，不能把整个窗口算成可节省时间。
- **实施**　删除其中一个重复用例，保留另一个相同的受控更新和 ARIA 断言。删掉 1 个测试及其 setup，理论测试数减少 1，毫秒、全局覆盖率及完整墙钟变化需要实际复测。
- **收益（实测依据）**　源文件中重复 `it` 为 2 行用例声明，Vitest 实际收集为 2 个测试。删去其中一个预计从 30 项减到 29 项，删后耗时和覆盖率尚未实测。
- **消费方与回归**　只影响 tests/vue/Slider.spec.ts，保留默认值、范围、键盘、a11y 及 React 独立绑定测试。不改生产代码或文档。现有全仓 coverage branches 的余量较小，删除后不能直接沿用旧基线。
- **本地验证**　`pnpm exec vitest run tests/vue/Slider.spec.ts`、`pnpm test:coverage:report`。

### O086 NumberKeyboard 按键路径重复验证已规范化的值

- **现状**　两端当前值先经 postNumberKeyboardValue，见 `packages/vue/src/components/NumberKeyboard.ts:133` 和 `packages/react/src/components/NumberKeyboard.tsx:128`。每次有效 digit/delete 调用 applyNumberKeyboardKey 后，在 `packages/core/src/utils/number-keyboard-utils.ts:249` 首次 sanitize，再经 `packages/core/src/utils/number-keyboard-utils.ts:213` 或 `packages/core/src/utils/number-keyboard-utils.ts:235` 再次 sanitize。scratch 原型以 esbuild 0.28.1 内存编译原源码及候选，比较 539 个值、键、选项组合的完整结果，再执行上述采样。
- **实施**　在 Core 内部复用首次 sanitize 的结果：公共输入 helper 仍先校验原始值再调用内部追加逻辑。applyNumberKeyboardKey 对已校验值直接追加或删末位，原样保留 changed 和 confirm 判定。候选样本从每次按键两次该 Core 验证降为一次。实际产品节省需在真实交互测量，不预测帧率或累计到包体。
- **收益（估算依据）**　当前重复执行为源码事实。候选方案只在内存原型中测量，未修改项目。Apple M4、darwin arm64、Node v25.5.0，3 次预热、9 次交替采样，每次 100,000 个固定值 `12.3`、amount precision 2 的按键（数字 4 和 Backspace 各半）：现状中位 54.439 ms（53.450–55.758），原型 28.965 ms（28.234–29.497），差约 25.474 ms/10 万次，即约 0.255 微秒/次。这是纯函数微基准，不是输入延迟或帧率。
- **消费方与回归**　两端 NumberKeyboard、直接调用这几个公开 Core helper 的外部消费方、非法原始值、decimalSeparator、precision、最大长度、前导零、身份证 X、删除/确认 payload、隐藏输入、a11y、SSR 和示例。不要用组件已经清洗过作为删除公共入口校验的理由。
- **本地验证**　`pnpm exec vitest run tests/core/number-keyboard-utils.spec.ts tests/vue/NumberKeyboard.spec.ts tests/react/NumberKeyboard.spec.tsx`、`pnpm test:group:form`。

### O087 Input 抖动清理测试初始未激活动画，重复只读测试可合并

- **现状**　Vue 测激活与清理分别位于 `tests/vue/Input.spec.ts:614` 和 `tests/vue/Input.spec.ts:626`，React 位于 `tests/react/Input.spec.tsx:495` 和 `tests/react/Input.spec.tsx:505`。两条清理测试直接以 error 初始渲染，而 Vue watcher 不是 immediate（`packages/vue/src/components/Input.ts:193`）、React effect 跳过首次挂载（`packages/react/src/components/Input.tsx:135`），因此未证明清理前有 shake class。
- **实施**　各端保留 default→error 后 class 存在的原测试，在同一挂载发 animationend 再断言 class 消失，删除对应独立空前置测试。保留已有 React readOnly 属性及输入行为用例，删重复的原样重渲染用例。现有基线分别为 React 60 例、365.304 ms 和 Vue 73 例、215.809 ms，见 `BASELINE.md:4622` 与 `BASELINE.md:4791`，仅作原始耗时背景。
- **收益（估算依据）**　计划将 Vue 与 React 各两条动画用例合为一条，并删除 React 重复只读用例，共减少 3 个 Vitest 收集用例和 3 次单独挂载。删除后的耗时与覆盖率尚未测，不能从现有文件耗时推算节省。
- **消费方与回归**　React/Vue 的动画事件与 DOM 生命周期、只读交互、独立 axe。保留 `tests/vue/Input.spec.ts:458` 和 `tests/react/Input.spec.tsx:339` 的 a11y 入口。测试改动不影响生产 API、示例、SSR 或生成物。覆盖率须重测，基线全局 branches 76.59%，仅高于 76% 下限 0.59 个百分点，见 `BASELINE.md:5006`。
- **本地验证**　`pnpm exec vitest run tests/vue/Input.spec.ts tests/react/Input.spec.tsx`、`pnpm test:coverage`。

### O088 虚拟 Select 活动项远离视窗时连续渲染中间全部选项

- **现状**　`packages/core/src/utils/select-utils.ts:990` 的 getSelectVirtualWindow 为包含活动行而扩张单个连续 start/end。`packages/react/src/components/Select/render-option.tsx:127` 和 `packages/vue/src/components/Select.ts:976` 按整个窗口渲染。Apple M4、Node 25.5.0、Chromium 149.0.7827.55，1024×768，现有构建成品与 examples/example/react/dist/assets/index-DoQ7348T.css，1,000 个选项、virtual=true、listHeight=256、活动索引 0、scrollTop=39000：React 和 Vue 均由 12 增至 987 个 role=option 节点。
- **实施**　在组件虚拟渲染层按视窗区间绘制，活动行不在窗口时额外绘制一个独立定位行，保持有效 aria-activedescendant 与唯一 ID。此输入下预计从 987 降至约 18 个节点。属于设计目标，须实现后测量，涉及分组时还需保留正确归属。公开 getSelectVirtualWindow 保持不变。
- **收益（估算依据）**　实际浏览器中 1,000 条平铺选项从初始 12 个选项节点增至 987 个。目标减少后的节点数是方案估计，不是已测收益。
- **消费方与回归**　两端 Select 子路径、根入口及 SchemaForm/Table 使用方。须保留分组、disabled、远端搜索、创建选项、键盘、滚动及无障碍接线。关联 spec 为 `tests/react/Select.spec.tsx:323`、`tests/vue/Select.spec.ts:267`。复核 SSR 和示例 `examples/example/react/src/examples/select/04/App.tsx:1`、`examples/example/vue3/src/examples/select/04/App.vue:1`。无公开签名调整则不重建 API 快照。
- **本地验证**　`pnpm exec vitest run tests/core/select-utils.spec.ts tests/react/Select.spec.tsx tests/vue/Select.spec.ts`、`pnpm test:group:form`。

### O089 分组虚拟 Select 用固定行高对齐导致活动项离开可视区域

- **现状**　`packages/core/src/utils/select-utils.ts:933` 按 rowIndex×itemHeight 求 offset，而 `packages/core/src/utils/select-utils.ts:185` 的分组行高与选项行高不同。`packages/react/src/components/Select/render-option.tsx:142` 和 `packages/vue/src/components/Select.ts:663` 均用前者对齐。相同真实 Chromium 条件下，60 个每组 1 项的组、listHeight=256，React 打开默认选中索引 40 的选项时 list y=67–323、活动项 y=-209–-169、scrollTop=3024。
- **实施**　两端从已有 variableSizeStrategy 取得活动行的实际 offset/size，再复用共享 scrollTopForVirtualAlign。仅改变分组不等高时的错误滚动位置。无毫秒收益数据，也不声称可省帧。
- **收益（实测依据）**　分组较多且活动项靠后时，两端键盘或打开定位会将活动项滚到视窗之外。
- **消费方与回归**　涉及 React/Vue Select 虚拟列表、组合页及键盘导航。保持不同 size、无组、空列表、disabled、受控选中和 SSR。核对现有 Select 无障碍和 examples 中的虚拟选项用法，无需改变 Core 对外 helper。
- **本地验证**　`pnpm exec vitest run tests/core/select-utils.spec.ts tests/react/Select.spec.tsx tests/vue/Select.spec.ts`、`pnpm test:group:form`。

### O090 混合分组的选项被归到前一组且逐项重复回扫

- **现状**　`packages/core/src/types/select.ts:79` 允许普通选项与组混排。`packages/core/src/utils/select-utils.ts:875` 将其展开为行而未标注组结束，`packages/core/src/utils/select-utils.ts:972` 的 selectRowGroupLabel 向前找最近组标题。相同 Core 调用以 1,000 个无分组选项、索引 980–996 共 17 次查询做 Proxy 计数，共 16,813 次数组索引读取。
- **实施**　依筛选后来源一次建立行到分组身份或无组的组件内部映射，渲染时直接查用。同名组保持独立，普通项与 creatable 行不继承前一组。此输入可把每行向前查询改为一次线性建表及可见行查询，具体 ms、内存和浏览器收益待测。不更改公开 Core 函数语义。
- **收益（实测依据）**　混合数据的 ARIA 分组现已错误。长平铺列表中重复回扫次数已实测，时间收益待测。
- **消费方与回归**　React/Vue Select 的组、无组、同名组、创建项、虚拟/非虚拟与动态过滤均受影响。保留 role=group、aria-label、键盘顺序、稳定 key、SSR、示例。已有混排类型和测试见 `packages/core/src/types/select.ts:79`、`tests/core/select-utils.spec.ts:45`。
- **本地验证**　`pnpm exec vitest run tests/core/select-utils.spec.ts tests/react/Select.spec.tsx tests/vue/Select.spec.ts`、`pnpm test:group:form`。

### O091 双端 TagsInput 粘贴完整标签后丢弃末尾未完成文本

- **现状**　`packages/core/src/utils/tags-input-utils.ts:180` 的 resolveTagsPaste 将 `a,tail` 分为候选 `a` 和待处理 `tail`。`packages/core/src/utils/tags-input-utils.ts:154` 的 commitTagCandidates 在成功添加时返回空 pending。 复核补充（2026-12-11）：Chromium 真实剪贴板在 `hello` 的 1–3 选区粘贴 `A,tail`，两端都只留下 `hA` 并清空输入，尾部丢失。
- **实施**　粘贴接线沿用逐字路径对部分成功时 pending 的处理，保留完全拒绝时原有回退，Core 公开返回值不改。双端各修一处，避免丢失一次未完成输入。不估计耗时或字节收益。
- **收益（实测依据）**　一次粘贴混有分隔标签与未完成文本时，后者从输入框消失。
- **消费方与回归**　React/Vue TagsInput 的受控和非受控值、插入光标、重复、max、beforeAdd、粘贴和可访问提示。复核 `examples/example/react/src/examples/tags-input/01/App.tsx:1`、`examples/example/vue3/src/examples/tags-input/01/App.vue:1` 及 SchemaForm 的接线。无需删除事件或导出。
- **本地验证**　`pnpm exec vitest run tests/core/tags-input-utils.spec.ts tests/react/TagsInput.spec.tsx tests/vue/TagsInput.spec.ts`、`pnpm test:group:form`。

### O092 Vue TagsInput 接受只读状态下来自外部的空拖放数据

- **现状**　`packages/vue/src/components/TagsInput.ts:313` 的 drop 处理把 `getData('text/plain')` 转为数字，空字符串经 Number 得 0，缺少来源和只读判断。`packages/react/src/components/TagsInput.tsx:328` 有可交互状态、内部拖动 token 和初始项核验，`tests/react/TagsInput.spec.tsx:173`、`tests/react/TagsInput.spec.tsx:205` 覆盖对应保护。 复核补充（2026-12-11）：Chromium 真实鼠标把外部元素的空数据拖到只读标签上时，Vue 从 a、b、c 重排为 b、c、a 并发出重排值，React 保持不变。
- **实施**　Vue 对齐 React 的内部来源标记、拖动项核对和可交互状态检查。正常拖动事件顺序保持不变。无时间收益估计。
- **收益（实测依据）**　只读受控组件仍可能发出重排值，接受更新的父组件会改变只读顺序。
- **消费方与回归**　Vue TagsInput 的内部有效重排、禁止拖动、disabled/readOnly、受控/非受控和 SSR。React 路径为对照且应保持。双端 a11y 用例与示例保留，复核浏览器原生 DataTransfer 行为。
- **本地验证**　`pnpm exec vitest run tests/react/TagsInput.spec.tsx tests/vue/TagsInput.spec.ts tests/core/tags-input-utils.spec.ts`、`pnpm test:group:form`。

### O093 Vue 多选折叠标签在一次渲染中反复解析同一组值

- **现状**　`packages/vue/src/components/Select.ts:861` 在非搜索多选、有值、未折叠分支内调用 resolveSelectTags 3 次，隐藏项存在且常见占位分支为 5 次，slot 返回 null 触发 fallback 时 6 次。`packages/core/src/utils/select-utils.ts:710` 每次重建选项查找数据并解析已选值。happy-dom 对 3 个选项的 label getter 计数，一次 Vue 强制更新未折叠读 12 次、maxTagCount=1 读 18 次。
- **实施**　在 Vue 单次 render 中求一次展示结构并复用 visible/collapsed 数据。分别减少上述分支的 2、4 或 5 次 resolveSelectTags 调用，数字为代码路径估算，不是实测耗时。保持响应式依赖、缓存标签、slot 参数及 fallback。
- **收益（估算依据）**　同一次触发器渲染存在可直接证明的重复计算。页面耗时未测，影响随选项和已选数量变化。
- **消费方与回归**　Vue Select 多选和自定义折叠 slot、动态选项/值、过滤及 SSR。React 为对照而不要求改动。复核 `tests/vue/Select.spec.ts:1`、两端 Select 示例及 Core `collapsedTagSummary` 的现有调用。
- **本地验证**　`pnpm exec vitest run tests/core/select-utils.spec.ts tests/vue/Select.spec.ts tests/react/Select.spec.tsx`、`pnpm test:group:form`。

### O094 标签纯算法断言可归入已有专用测试并减少一个组合用例

- **现状**　`tests/core/w9-forms.spec.ts:94` 的用例仅断言 moveTag 从 0 移到 2，以及带 max=2 的 addTags 重复拒绝。`tests/core/tags-input-utils.spec.ts:66` 已在专用重复用例断言同一拒绝原因，`tests/core/tags-input-utils.spec.ts:106` 已有按索引删除用例但没有 moveTag 断言。
- **实施**　把原有 max=2 重复断言放入现有 addTags 重复测试，把原 moveTag 断言放入现有索引操作测试并调整标题，然后删去 w9-forms 中该单一用例。预计 w9-forms 收集数 7→6，专用 spec 保持 15。不删断言，不预测 ms。
- **收益（估算依据）**　仅减少 1 个 Vitest 测试用例，保存原两条断言。尚未测量改后用时和覆盖率。
- **消费方与回归**　涉及 Core 测试归位，不改公开工具或任何 React/Vue 生命周期、键盘、交互、a11y、类型或浏览器用例。保留 duplicate+max 的组合与拖动 moveTag 的可观察结果，重测全仓覆盖阈值。
- **本地验证**　`pnpm exec vitest run tests/core/w9-forms.spec.ts tests/core/tags-input-utils.spec.ts`、`pnpm test:group:form`、`pnpm test:coverage:report`。

### O095 Mentions 提取与解析各复制一次已经新建的前缀数组

- **现状**　normalizeMentionPrefixes 用 filter 返回新数组，extractMentionQuery 和 parseMentions 再各做一次 slice 后才按长度排序，`packages/core/src/utils/mentions-utils.ts:54–57,84–101,173–177`。React 输入、同步与选择路径分别调用提取于 `packages/react/src/components/Mentions.tsx:218,262,347`，Vue 对应于 `packages/vue/src/components/Mentions.ts:311,351,403`。
- **实施**　对本次新建的规范化数组直接排序。每次提取或公开解析少一次浅复制，长度 p 的前缀列表少复制 p 个数组槽，排序和最长前缀优先规则保持。改动两处表达式，无新增缓存。
- **收益（估算依据）**　固定少一次源码层数组复制，默认单前缀的运行收益待测。
- **消费方与回归**　检查传入前缀数组不可被排序，多个前缀可能交叠。消费方有双端 /Mentions、Core 根解析器，以及 `packages/core/src/utils/w9-form-enhancements.ts:84,95` 的光标前删除与插入扩展。Core 测试覆盖前缀和插入往返，`tests/core/mentions-utils.spec.ts:23–39,69–102`。
- **本地验证**　`pnpm test:group:form`。

### O096 双端 AutoComplete 的精确值输入可由已有输入再选择用例覆盖

- **现状**　`tests/react/AutoComplete.spec.tsx:75–98` 和 `tests/vue/AutoComplete.spec.ts:73–93` 准备未选值的回写封装，键入与选项 value 相同的 app，断言输入仍为 app。React 另查 onChange 未触发。B00 原始 unit.json 单 case 分别为 React 26.472 ms、Vue 3.241 ms。
- **实施**　把输入期无值更新断言加进两端保留的 beijing 用例，删除两端 app 重复 setup。React 29→28、Vue 30→29。按基线累计 case 时间删除上限约 29.7 ms，保留用例多出的断言及 worker 波动均待实测。
- **收益（估算依据）**　各移除一次渲染、聚焦和输入 setup，保留受控绑定。
- **消费方与回归**　保留无封装选择 payload、原生表单值、输入、焦点、导航和独立 a11y。无封装点击测试位于 `tests/react/AutoComplete.spec.tsx:100–118`、`tests/vue/AutoComplete.spec.ts:95–105`。两文件各三次 axe helper，`BASELINE.md:6417,6488`。全仓 branches 基线 76.59%，门槛 76%，`BASELINE.md:5003–5010`。
- **本地验证**　`pnpm test:group:form`、`pnpm test:coverage:report`。

### O097 TreeSelect 对每个搜索命中从根重找祖先

- **现状**　`packages/core/src/utils/tree-select-utils.ts:328–342` 先过滤、求自动展开，再投影可见项。`packages/core/src/utils/tree-utils.ts:745–782` 在每次默认谓词中重算查询的小写，命中集合还包含祖先。React/Vue 各解析一次、各查祖先 4,210 次，解析 109.5/109.7 ms，其中自动展开 108.6/108.9 ms。
- **实施**　让单次派生复用同一棵树的祖先信息，优先在已有遍历中收集，或只在命中足够多时构建一次父指针表。保留 typed key、重复 key 首次 DFS 匹配、每条路径的根到叶插入顺序及按展开状态保留父节点语义。Node 先保留原过滤和可见投影，试作每次有命中建一次索引。4,210/10,020 节点广泛命中，单次解析中位数 119.25→1.31 / 687.03→3.69 ms。原始范围 118.78–120.85 / 681.11–691.96 ms，试作 1.26–1.47 / 3.32–8.02 ms。仅末叶匹配时，索引试作反而从 0.21→0.33 / 0.53→0.80 ms，直接每次建索引有回退。默认谓词把 `searchTerm.toLowerCase()` 移出回调可独立做，隔离过滤试作在 10,020 节点广泛命中时 0.57→0.53 ms，稀疏时 0.14→0.11 ms。
- **收益（实测依据）**　重叠命中密集的查询中，祖先查找占绝大部分计算。稀疏查询也实测，限制了提案的适用方式。
- **消费方与回归**　双端根及 `/TreeSelect`、`filterFn`、受控展开、lazy load、匹配子树与只保留匹配节点两种模式。`packages/core/src/utils/tree-controller.ts:197–207` 的 Tree 共用 helper，变更共享函数要联查两端 `/Tree`。Node 对拍覆盖重复 key、数字与字符串 key、显式展开、叶祖先、稀疏和无命中。对拍范围可见文件末尾。
- **本地验证**　`pnpm exec vitest run tests/core/tree-utils.spec.ts tests/core/tree-select-utils.spec.ts`、`pnpm test:group:form`、`pnpm test:group:navigation -- --filter Tree`。

### O098 Transfer 滚动时重建整栏虚拟偏移表

- **现状**　`packages/core/src/utils/transfer-utils.ts:25–54` 用 `sm/md/lg` 的 36/44/52 px，带描述加 18 px。每个窗口调用先新建策略，`packages/core/src/utils/virtual-list-utils.ts:314–328` 从索引 0 写满 `Float64Array(n+1)`，随后才在 `packages/core/src/utils/virtual-list-utils.ts:353–355` 查范围。每栏 20,000 项、每三项有描述、256 px 视窗、只滚源栏，30 次保留采样。
- **实施**　每栏按当前过滤列表的有序高度、项数和 size 构建策略，滚动只复用它查范围。React 至少可把构建移出滚动状态所属的更新，Vue 可让 computed 追踪 `Boolean(description)`。数据原地修改仍需正确失效，不能单靠原列表引用或长度缓存，发生变化时全量重建即可。Node 整批 60 个滚动位置（含首尾），20,000 项当前每次重建为 17.23 ms（16.78–17.90），一次构建后连续查询为 0.37 ms（0.36–0.39）。100,000 项为 84.69 ms（84.13–85.67）和 1.79 ms（1.77–1.81）。四元范围结果和总高逐项一致。20,000 项稳态每次重建可少一个 160,008 B 的前缀分配，保留一份同等大小的前缀供后续滚动。
- **收益（实测依据）**　增长项是每次滚动的全长写入和 TypedArray 分配，复用对照验证了全部返回几何。
- **消费方与回归**　双端 Transfer 根及子路径、源/目标栏切换、搜索后的过滤列表、append/reorder、同引用描述从无变有、三种尺寸、无窗口短表、父级替换或变更数据。实现时沿用窗口 `startIndex/endIndex/offsetTop/totalHeight`、overscan 与现有 scrollTop 行为。
- **本地验证**　`pnpm exec vitest run tests/core/transfer-utils.spec.ts tests/core/virtual-list-strategies.spec.ts tests/vue/Transfer.spec.ts tests/react/Transfer.spec.tsx`。

### O099 TreeSelect 多选标签逐键重扫树，React 父级更新还会重复求值

- **现状**　React TreeSelect 在 `packages/react/src/components/TreeSelect/state.ts:259` 每 render 求标签。Vue 在 `packages/vue/src/components/TreeSelect.ts:310–314` 的 computed 中求值。9 次 React 更新各 1 次标签求值、中位 6.6 ms（6.4–6.7），Vue 为 0 次。
- **实施**　Core TreeSelect 多键求值只遍历一次，记录请求 key 的首个匹配，全部找到可提前结束。保留单值快捷路径、选值顺序、重复项、typed key、空 label 和缓存的 typed→raw→`String(key)` 回退。Node 的 100 个末端 key，中位 4,210 节点 5.56→0.14 ms（5.50–5.67→0.14–0.15），10,020 节点 13.29→0.32 ms（13.20–13.54→0.32–0.33）。靠前两个 key 的现状和试作均小于 0.001 ms。对 React/Cascader 暂无独立改动收益依据。若后续对 React 做按输入缓存，需同时核实 label cache、loadedOptions 以及同引用数据更新的失效条件。
- **收益（实测依据）**　多选且 key 位于较后位置时明显。Cascader 同类渲染差异可见，本样本中成本很小。
- **消费方与回归**　Core 根导出、双端 `/TreeSelect`、FormItem 和异步数据回填。React 多选规范化在受控状态处理再执行，有效数组可保留身份，但过滤或标量转数组可分配新数组，见 `packages/core/src/utils/tree-select-utils.ts:171–190`、`packages/react/src/components/TreeSelect/state.ts:161–165`。Vue 的深层响应与 React 闭包缓存分别保留。
- **本地验证**　`pnpm exec vitest run tests/core/tree-select-utils.spec.ts tests/core/tree-utils.spec.ts tests/react/TreeSelect.spec.tsx tests/vue/TreeSelect.spec.ts`。

### O100 Transfer 渲染时重复分割同一栏的已选项

- **现状**　React 顶层的两次 `partitionTransferSelection` 和两次 `canMoveTransferItems` 未缓存，见 `packages/react/src/components/Transfer.tsx:319–322`，两栏渲染又分别分割 `allItems` 得总数、分割 `visibleItems` 得隐藏项，见 `packages/react/src/components/Transfer.tsx:384–385,459`。Vue 顶层分割和可移判断已为 computed，面板重复计算仍在，见 `packages/vue/src/components/Transfer.ts:271–282,381–382,458`。9 次更新 React 每次 6 次分割、扫 120,000 行，10.0 ms（9.7–18.4），另两次可移检查 0.9 ms（0.8–1.8）。
- **实施**　把两栏已有的可见/隐藏分割传给面板。无过滤时用同一分割算标题，实际过滤时从未过滤列表独立获得总数。Vue 将标题分割也用 computed，滚动路径无需再次扫选中。React 每次父级渲染可先从 6 次分割降至无过滤 2 次/有过滤 4 次，对已稳定的选中、分栏、过滤列表与禁用状态再按既有数据更新方式复用计算。Vue 稳定滚动从 4 次降至 0 次是目标，耗时尚待前后比较。两端 `getTransferSelectAllState` 的成本另计。
- **收益（实测依据）**　较长列表的父级更新和 Vue 滚动重复分割，规模小或 React 独立栏滚动时影响低。
- **消费方与回归**　筛选只能移动可见选中项，清除隐藏项、全选只含可选行、标题分母为全栏、`1`/`'1'` 同一 Transfer key、受控和非受控及 SSR 必须保留。React 同引用选中或条目被原地改动时也需核实更新边界，不能用引用相等短路行为。测试消费者包括 `tests/core/transfer-utils.spec.ts:80`、`tests/react/Transfer.spec.tsx:97–151`、`tests/vue/Transfer.spec.ts:68–78,105–149,199–233`。
- **本地验证**　`pnpm exec vitest run tests/core/transfer-utils.spec.ts tests/react/Transfer.spec.tsx tests/vue/Transfer.spec.ts`。

### O101 Cascader 搜索扁平化随 React 挂载和双端配置身份重做

- **现状**　React `packages/react/src/components/Cascader/state.ts:225–239` 的 `useMemo` 在 `searchable` 真时会立即扁平化，并依赖 `options`、整个 `searchable`、`changeOnSelect`、`separator`。Vue `packages/vue/src/components/Cascader.ts:265–280` 的 computed 惰性读取，非空查询才用 `flattened`。Chromium 同树含 4,000 可搜索叶，闭合挂载 React 1 次约 2.9 ms、Vue 0 次。
- **实施**　扁平化只依赖开关布尔值及真实所需的数据与格式，将 `searchable` 对象留给过滤阶段。相同启用状态下，只替换查询配置可由 1→0 次扁平化。React 优先移除空查询阶段的 eager 构建，在首次需要时计算并继续复用非空查询。若简单实现会在每次清空再输入时重建，要对照这种输入序列再取舍。闭合后一直未搜索时最多省掉当前 1 次约 2.9 ms，第一次搜索仍需支付计算。
- **收益（实测依据）**　4,210 节点输入的扁平化单次约 3 ms，稳定引用下连续查询已复用。
- **消费方与回归**　两端根及 `/Cascader`，受控搜索、配置对象中的自定义 `filter`/`limit`、异步加载和显式叶节点。官方搜索例的稳定布尔配置与 options 已有复用，见 `examples/example/react/src/examples/cascader/02/App.tsx:4,30–31` 与 `examples/example/vue3/src/examples/cascader/02/App.vue:6,27`。Vue 保留深响应式跟踪，React 父调用重复创建 options 时仍会失效。
- **本地验证**　`pnpm exec vitest run tests/core/cascader-utils.spec.ts tests/react/Cascader.spec.tsx tests/vue/Cascader.spec.ts`。

### O102 React Cascader 从不渲染面板内的第二个搜索框

- **现状**　`packages/react/src/components/Cascader.tsx:70–87` 在 `searchable && isOpen` 时渲染真正的 trigger input。`packages/react/src/components/Cascader.tsx:111–124` 是 `renderCascaderPanel` 唯一调用点，只在 `isOpen` 为真时执行。
- **实施**　删面板中的条件、JSX、两个类名 import 和该 controller 字段，保持当前触发器和 ref。仅以 esbuild `onLoad` 在内存覆盖 React 两个文件，源码具名消费者 23,416→22,980 B，gzip 8,901→8,813 B。输入、external 和压缩口径见文件末尾。本值不推算 Core 或 npm tarball 的变化。
- **收益（实测依据）**　去掉约 20 行 React 内部代码。内存源码对照的单组件消费者减少 436 B 原始 JS、88 B gzip。
- **消费方与回归**　React 根与 `/Cascader`，实际输入的键盘、滚动、IME、空搜索 aria-controls、禁用、SSR 和标签。现有 `tests/react/Cascader.spec.tsx:341–348` 只断言 trigger 是 input，实现时在同一用例补面板内没有第二个搜索框的断言，`tests/react/Cascader.spec.tsx:321–328` 覆盖打开态 axe。
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/react/Cascader.spec.tsx`。

### O103 TreeSelect 为判断是否有节点在挂载时遍历整树

- **现状**　Vue `packages/vue/src/components/TreeSelect.ts:378–396` 的 `immediate` watch 在 `setup` 对 `props.treeData` 做 `countTreeNodes`，先数全树才判断默认全展开、是否受控。React `packages/react/src/components/TreeSelect/state.ts:476–493` 的 mount effect 做同样的计数，还会因其已有其它依赖更新而重跑。4,210 节点关闭挂载，双端各 1 次全树计数（React/Vue 0.2/0.1 ms），各 1 次可见解析。
- **实施**　现有调用处传根数组长度给仅检查 0 和大于 0 的 helper，并同步将局部的“历史节点数”命名改成历史根长度。对有效树 `treeData.length > 0` 与节点总数大于 0 等价。保留 React 的当前 treeData 依赖以及 Vue 对 `props.treeData` 的原 watch 触发面，避免改变加载或切换受控时机。保留真正展开时的 `getAllKeys`，整个关闭挂载的 full count 从 1→0 次。
- **收益（实测依据）**　每次可省一轮 DFS，浏览器的 4,210 节点计数约 0.1–0.2 ms。实际执行 `defaultExpandAll` 时仍需收集展开 key。
- **消费方与回归**　初始空树异步获取数据、清空再填、换数据、变 `defaultExpandAll` 或 `expandedKeys`、SSR 与键盘。Vue Cascader `watch(isOpen,{immediate:true})` 的回调闭合时先返回，随后 `watch([columns,...])` 建立基线会算根列 1 次，无全树 DFS，空搜索不读取扁平化。打开且已有 3 段值时 Vue 列求值 2 次，React 3 次，单轮探针均低于或接近 0.1 ms。Vue Cascader 两处参见 `packages/vue/src/components/Cascader.ts:636–669`，React controller 参见 `packages/react/src/components/Cascader/state.ts:225–240`。
- **本地验证**　`pnpm exec vitest run tests/core/tree-select-utils.spec.ts tests/react/TreeSelect.spec.tsx tests/vue/TreeSelect.spec.ts`。

### O104 Vue Transfer 右移重复挂载，Core 显式叶断言在两份 spec 重复

- **现状**　`tests/vue/Transfer.spec.ts:105–134` 两个 case 使用相同 `dataSource`、触发首个 checkbox、点右移、断言 `update:modelValue` truthy。这个 checkbox 是源栏全选，后一项才检查没有遗留 `update:targetKeys`，且标题里的 once 未按数组长度查。
- **实施**　保留一个 Vue 的源栏全选再右移用例，明确按栏定位，合并并加强断言 `emitted()['update:modelValue']` 等于 `[[['1','2','3','4']]]`，保留不存在 `update:targetKeys` 和实际目标列表断言。保留 tree-utils 的原始显式叶断言，去除 tree-select-utils 中脱离组件的相同 case。B00 Vue Transfer 18→17，Core TreeSelect 13→12。基线单测与 axe 度量中的右移重复 case 约 6.6/7.1 ms，旧的 Core case 基线约 0.1 ms，省下的墙钟时间需复测。
- **收益（估算依据）**　少 2 个用例、1 次 Vue 挂载。已有独立采样的可删除右移 case 分别约 6.6/7.1 ms。实测的是现状每次 case，套件节省和删后覆盖率待核对。
- **消费方与回归**　跨框架绑定保持成对验证。单项右移、左移、禁用、FormItem、SSR 标题和 axe 保留。React 的单项右移命中真实行，见 `tests/react/Transfer.spec.tsx:97`。Core `tree-utils` 的断言要纳入同一次定向回归。D001 滚动测试迁移只改归属，未计入本条的用例减少。源码 `it` 和实际 case 的数差是参数展开，详见测试表。
- **本地验证**　`pnpm exec vitest run tests/core/tree-utils.spec.ts tests/core/tree-select-utils.spec.ts tests/react/Transfer.spec.tsx tests/vue/Transfer.spec.ts`、`pnpm test:coverage:report`。

### O105 Calendar 在每个日期格重扫全部事件

- **现状**　`packages/react/src/components/Calendar.tsx:436` 和 `packages/vue/src/components/Calendar.ts:448` 遍历 42 格，逐格构造 Vue `dateCell` slot 或 React `dateCellRender` 的参数。`packages/core/src/utils/calendar-utils.ts:137–164` 每格遍历所有事件，逐个调用同文件 :5 的日期规范化。在 168 个事件的采样输入下，每次渲染 Vue 规范化 7,056 次，React 的一次交互包含两次渲染共 14,112 次。
- **实施**　Calendar 日网格开始前按现用 `toCalendarDate` 和 `yyyy-MM-dd` 规则构建一次事件 Map，格内直接查当日。无事件时直接走空数组，用读取时的数组副本保留格间隔离。对照减少约 97.6% 的事件日期规范化和本场景约 1.1 ms 的首提交耗时。跨更新继续读输入，避免引入依赖数组身份的缓存。
- **收益（实测依据）**　168 个事件的构造输入下，双端触发到首个 DOM 更新的中位数由 1.30 降到 0.20 ms，P90 由 1.40 降到 0.30 ms。3 轮各 120 次，3 轮数据相同，报告精度 0.10 ms。
- **消费方与回归**　两端 Calendar 的 `events`、React `dateCellRender`、Vue 日期格 slot、月首末补位格、圆点和无障碍事件计数。渲染中的回调若直接修改父级事件数组，会影响同轮后续格所见内容，需用现有回调契约核对读写顺序。DatePicker 嵌入 Calendar 时无事件输入，收益只记在 Calendar。
- **本地验证**　`pnpm exec vitest run tests/{react/Calendar.spec.tsx,vue/Calendar.spec.ts,core/admin-upstream-utils.spec.ts}`。

### O106 Vue Countdown 同批更新目标和格式时重复重建定时器

- **现状**　`packages/vue/src/components/Countdown.ts:96–145` 的目标 watch 和格式/间隔 watch 都调用先清后建的 `setupTimer`。React `packages/react/src/components/Countdown.tsx:94–120` 将三者放同一 effect，由返回的清理函数释放 interval。Chromium 虚拟时钟设 `interval=1000`，正剩余时间下以每 100 ms 改一次输入，共 20 次，交替设置 `HH:mm:ss` 和 `mm:ss`。
- **实施**　Vue 的目标 watch 保留剩余、总量和 finished 的刷新，把重建交给监听已解析目标、间隔及格式的一条 watch，同批键值只调用一次。保留 onMounted 及 `packages/vue/src/components/Countdown.ts:178` 清理。20 次同批更新可少约 49% 的创建/清除，当前没有真实页面帧耗时数据。
- **收益（实测依据）**　20 次同批更新目标和格式时 Vue 41 次创建、40 次清除，React 21 次创建、20 次清除，差额是每批额外一次重建。
- **消费方与回归**　Vue Countdown 生命周期、`change/finish`、依赖真实 tick 的 a11y 通知、数码和进度显示。持续以小于 interval 的周期改目标会后移下一 tick，当前行为契约涉及 cadence。同批格式去重不改变该策略。
- **本地验证**　`pnpm exec vitest run tests/{core/countdown-utils.spec.ts,react/Countdown.spec.tsx,vue/Countdown.spec.ts}`。

### O107 Core TimePicker 回退和 React Calendar 受控跟随各有一处重复断言

- **现状**　`tests/core/i18n-locales.spec.ts:159–162` 已验证 `esES`、`zhTW` 及字符串 `'es-ES'` 的英文回退。`tests/core/pagination-utils.spec.ts:103–108` 又测同一个英文分支，并有独立的 inline locale `ok='موافق'` 和 `02 Hour`。当前定向样本这两条日历用例分别为 31.32 ms 和 59.58 ms，Core 两条分别为 0.10 ms 和 0.14 ms。
- **实施**　把 inline locale 与 `02 Hour` 并入 `tests/core/i18n-locales.spec.ts:159` 的现有用例，英文回退只在既有 i18n 用例断言一次。React Calendar 在一条父状态用例同时断言初始 6 月、`Jump` 后的 8 月和 8 月 20 日的 `aria-selected=true`，合并 rerender 用例。预估省一次约 31 ms 的挂载测试及少量纯断言。以变更后相同报告器复测，墙钟时间有调度波动。
- **收益（估算依据）**　可合并 2 个测试用例，保留原断言覆盖，其中 Calendar 一次 React 挂载。当前定向运行 22 个文件、402 例全部通过。
- **消费方与回归**　保留 `tests/react/Calendar.spec.tsx:53` 同日新 `Date` 的测试、Vue 受控跟随、两端交互与 axe、正式 locale 对象和 Core option ARIA 的不同路径。`BASELINE.md:5305–5306`、5501 的 branches 分别为 69.57%、68.01%、62.16%，选择器和解析的边界用例应继续保留。
- **本地验证**　`pnpm exec vitest run tests/{core/i18n-locales.spec.ts,core/pagination-utils.spec.ts,core/timepicker-utils.spec.ts,react/Calendar.spec.tsx,vue/Calendar.spec.ts}`、`pnpm test:coverage:report`、`TIGER_A11Y=1 pnpm test`。

### O272 FormItem 对组合控件的静态识别没有用例守住

- **现状**　Core `packages/core/src/utils/form-control-utils.ts:69–80` 的 `markFormItemGroupControl` 与 `isFormItemGroupControl` 是 FormItem 识别组合控件的唯一通道。Vue `packages/vue/src/components/FormItem.ts:333,394` 与 React `packages/react/src/components/FormItem.tsx:220,373` 据此省略 label 的 `for`，两端共 5 个组带标记：RadioGroup、CheckboxGroup、Transfer、ColorSwatch、CronEditor。`tests/` 下没有引用 `isFormItemGroupControl` 或 `TIGER_FORM_ITEM_LABEL_MODE` 的用例。`tests/vue/Form.spec.ts:1672–1674,2198` 与 `tests/react/Form.spec.tsx:1307–1309,1692` 的 `for` 断言只针对原生 input。`tests/vue/RadioGroup.spec.ts:9–18` 与 `tests/react/RadioGroup.spec.tsx:9–20` 已渲染 `FormItem` 包 `RadioGroup`，只用可访问名称取组，不断言 label 的 `for`。来源是 O083 实现报告（2026-12-11）的范围外发现。
- **实施**　只加断言，不改源码，不新增测试文件。先去掉一个组上的 `markFormItemGroupControl` 复现：现有用例全部通过。再在两端 `RadioGroup.spec` 现有的 `FormItem` 用例里补两条断言，label 没有 `for`、组的 `aria-labelledby` 等于 label 的 `id`；`CheckboxGroup` 在两端 `Checkbox.spec` 的 `FormItem` 用例里补同样两条。去掉标记后这些断言必须失败。
- **收益（实测依据）**　`rg -n 'isFormItemGroupControl|TIGER_FORM_ITEM_LABEL_MODE' tests` 为 0 条。去掉组标记后 label 会带一个指向不存在控件的 `for`，按检索没有现有用例会失败。O083 给两端 RadioGroup 与 CheckboxGroup 的组构造加了纯注释，被消费的组仍带标记目前只靠一次性探针。新断言把这条接线交回默认测试集。
- **消费方与回归**　`FormItem` 包多个子节点时给外层容器加 `aria-labelledby` 的分支（Vue `FormItem.ts:438–439`、React `FormItem.tsx:364`）保持现状，不纳入断言。四项覆盖率阈值与 a11y 保护不变。`tests/vue/Checkbox.spec.ts:488–497,516–525` 与 `tests/react/Checkbox.spec.tsx:385–393` 的数组读写和默认 id 用例继续覆盖组内接线。
- **本地验证**　`pnpm exec vitest run tests/vue/RadioGroup.spec.ts tests/react/RadioGroup.spec.tsx tests/vue/Checkbox.spec.ts tests/react/Checkbox.spec.tsx`、`pnpm test:coverage`、`pnpm test:a11y`。

### O298 React Rate 的受控值去重使用了父组件未接受的提案

- **现状**　D009 独立验证中，React Rate 传 `value={0}` 与 `allowHalf`，父组件只记录回调、不接受更新或重渲染，真实键盘连续按右、右、左发出 `[0.5, 0]`，三步显示均为 0。D009 修复后的 Vue 在相同输入下发出 `[0.5, 0.5]`。React Rate 调用 `useControlledState`，共享 hook 会把尚未被接受的提案写进 ref，并按 ref 去重。
- **实施**　在 React Rate 的提交边界以当前接受的外部值去重，覆盖直接受控值与具名 FormItem。非受控沿用当前值与既有回退。保留共享 `useControlledState` 在其他消费方的语义。用户于 2026-12-16 批准在破坏性版本发布，迁移文档说明未接受的不同值可再次发出，对当前接受值的操作不再补发回调。
- **收益（以实测为准）**　受控拒绝的三步结果 `[0.5, 0]` → `[0.5, 0.5]`，显示仍只跟随父级接受值。同步接受、延迟接受和随后外部改值分别比对事件、显示及 ARIA。
- **消费方与回归**　键盘和指针共享提交边界。复验半星与整星、清空、readonly/disabled、受控切换、FormItem、非受控默认值、D009 的 Vue 用例及共享 hook 用例。根入口和组件子路径均消费实际包。
- **本地验证**　`pnpm exec vitest run tests/react/Rate.spec.tsx tests/vue/Rate.spec.ts tests/react/useControlledState.spec.tsx`；Chromium 重放上述输入及 Rate 实际示例、SSR 与 hydrate；`pnpm test:a11y` 与 `pnpm test:coverage:report`。

### O300 具名 FormItem 中的 Select 把 null 字段值当作空串选项

- **现状**　D016 的 Chromium 对照中，具名 FormItem 的外部模型由 `null` 驱动且有 `value: ''` 选项时，React、Vue 均选中空串项；直接给 Select 传 `null` 显示占位符。两端 FormItem 提供给控件的值走了 `fieldValue ?? ''`。Core `coerceSelectFormValue` 已区分两值，React Select 控制器走 FormItem 时还需核对空值与初值的优先级。
- **实施**　让 Select 的表单绑定读取原始字段值，避免影响共享 FormItem 对其他消费方的值规范化。`null` 使用 D016 已采用的单选空状态，空串继续按选项值匹配；区分缺省 `undefined`、显式受控 prop 和内部初值。用户于 2026-12-16 批准这个破坏性版本任务，迁移说明指出要继续选中空串选项须将字段值设为 `''`。
- **收益（以实测为准）**　双端具名 Select 在有空串选项的同一组输入下区分 `null`、空串、数字 0 与字符串 'null'。记录真实显示、aria-selected、隐藏输入与 FormData、提交及 reset 后取值。
- **消费方与回归**　对照直接受控与无 FormItem、无 name、未设置字段、分组选项、表单 reset/clear、内部初值和显式 prop 优先级。多选沿用现有空值约定；样本包含同表单的文本／原生控件及其他组合控件，防止值归一化迁移扩散。保留 D015 的行身份及 D016 的单选空状态和原生序列化。
- **本地验证**　`pnpm exec vitest run tests/react/Select.spec.tsx tests/vue/Select.spec.ts tests/react/Form.spec.tsx tests/vue/Form.spec.ts tests/core/select-utils.spec.ts tests/core/form-item-value.spec.ts`；重放 D016 的真实出货包 Chromium、SSR/hydrate 矩阵及双端 Select/Form 示例；`pnpm test:a11y`、`pnpm test:coverage:report`。

### O301 React 受控 MaskInput 同步接受后光标跳到末尾

- **现状**　V-C07-01 的 Chromium 对照中，`12/34` 的第 1–3 位选区粘贴 `9`，同步接受后双端显示 `19/34`，Vue 光标为 3、React 为 5。拒绝时两端都保留原值与原选区。React 仅在非受控分支保存 `pendingCaret`，Vue 在 nextTick 且 DOM 值等于新值时恢复。用户 2026-12-16 批准此任务进入破坏性版本。
- **实施**　在 React MaskInput 的受控同步接纳边界恢复格式化后光标，保持拒绝、延迟接受、外部同值更新与非受控语义。沿用现有 mask 计算与 Vue 的对照结果，不把光标写入其他组件的共享状态。
- **收益（以实测为准）**　真实选区替换、粘贴和掩码长度变化后，同步接受的 React 光标不再跳至末尾。记录 DOM 文本、selectionStart/End、回调和原生表单值。
- **消费方与回归**　覆盖 React 根与 /MaskInput、具名 FormItem、只读/禁用、受控切换和默认值，Vue 与 D013 InputNumber 作对照。真实输入法依用户要求跳过，保留已有合成和键盘/剪贴板自动验证，不把 AX 树当成读屏实测。
- **本地验证**　`pnpm exec vitest run tests/react/MaskInput.spec.tsx tests/vue/MaskInput.spec.ts`；正式包 Chromium 受控接受、拒绝和延迟接受，以及 SSR/hydrate、a11y 与覆盖率。

### O302 React 受控 Mentions 同步接受后光标跳到正文末尾

- **现状**　D020 的对照中，在 `hello @a tail` 内选择 Beta，父级同步接受后双端正文为 `hello @beta  tail`，Vue 光标为 12、React 为 17。React 的 `pendingCaret` 只在非受控分支保存。用户 2026-12-16 批准此任务进入破坏性版本。
- **实施**　在 React Mentions 的受控同步接纳路径恢复 `insertMention` 返回的光标，确认父组件延迟接纳或拒绝时的既有正文和选区。保留 D020 的活动身份、查询/触发会话、选择 payload 和事件次序，Vue 与非受控分支作对照。
- **收益（以实测为准）**　受控同步接纳且在正文中间提及时，React 光标由正文末尾回到刚插入的提及后。记录每一步的文本、选区、焦点、回调和 FormData。
- **消费方与回归**　覆盖双端根与 /Mentions、真实 Mentions 示例、具名 FormItem、多个前缀、键盘与指针选择、受控开关、拒绝/延迟接受。D019/D020 和 D021 的窗口行为均回归；真实读屏和输入法按用户要求跳过。
- **本地验证**　`pnpm exec vitest run tests/react/Mentions.spec.tsx tests/vue/Mentions.spec.ts tests/core/mentions-utils.spec.ts`；正式与隔离包的 Chromium 接受/拒绝/延迟接受和 SSR/hydrate、E2E、a11y 与覆盖率。

## 测试空档与折并

O039、O040、O042 保留条件、数组增删与异步校验。Input 的抖动断言先激活动画；受控 Slider 重复更新、AutoComplete 已有输入再选择、Transfer 右移、标签纯算法、TimePicker 回退和 Calendar 受控跟随各自只合一次。Vue TreeSelect 在 RTL 初始打开时以实际焦点/展开键验收；TimePicker 用定位完成后的真实 document.activeElement，对照无 matchMedia、reduce-motion 和用户主动进入。SchemaForm 与 FormWizard 要分别验证父级清空或延后回写。

## 跨组件核对

TreeSelect 的祖先查找供 Tree 共用，树基准先改为真实命中输入。同一祖先遍历只计一次；减少用户 filterFn 次数另走决策。旧日期导入的迁移目标已按 O257 的 CLI 成品样本确认，源码别名重定向不能替代安装包验证。

## 待验证

每项的编号后列出受影响的任务或决策。探索性测量只挡对应的扩展或收益认定。

- **V-K06-01 · O039、O040**　50 字段人工依赖链确有多次引擎通知。还缺代表性表单的链深、字段条件数量、Vue 更新与 React 提交耗时。若实际场景存在此拓扑，在已构建的两端示例页用相同输入分别采集更改字段和提交的 render/commit 与每次引擎通知。检查延迟是否出现在校验解析、快照/条件图或渲染。没有对应工作负载时维持当前路径。 **复核（2026-12-11）**　仓内事实已核对，现有 50 字段链为人工样本。代表性表单、字段条件与交互轨迹需由用户提供；获得样本后分别采集引擎通知和两端更新、提交耗时。性能排序不构成 O039、O040 正确性修复的前置门槛。
- **V-K06-02 · O042、D001**　删除公开候选前需确认仓外消费与版本策略。O042 的实际耗时与覆盖、D001 的删除后发布检查均须等对应改动后重跑。 **复核（2026-12-11）**　仓内事实已核对，O042 是测试折并，D001 涉及公开导出，仓外消费与版本策略需用户确认。O042 实施后重跑覆盖率与耗时；D001 获准实施后重跑发布检查，仓外确认不构成 O042 的前置门槛。 **复核（2026-12-20）**　用户已批准。D001.03（K06-F05）按 2026-12-11 批准的破坏性版本方案收回 22 个 Core 根函数。仓内仅一个 Core 测试文件调用其中 11 个，原断言均保留。已重建声明并核对根入口和全部子路径，迁移示例、覆盖率、无障碍及本地安装包消费检查通过。链接检查退出 1，问题均在 `.local/` 下。缺少仓外消费清单，下游的具名导入、命名空间取值和 `typeof` 引用迁移等待人工验收。 **复核（2026-12-20）**　用户已批准。D001.13（C19-F16、C20-F09）按 2026-12-11 批准的破坏性版本方案收回 13 个 Core 根公开名，3 个零使用实现删除，10 个测试在用名只从 barrel 收回、7 个测试文件改源文件直读，断言未动。删后发布检查在本对话重建产物上重跑，release:check、api:baseline:check（5610 core 导出，差集恰 13 名）与 publish:check --skip-build 均通过。缺少仓外消费清单，下游的具名导入与迁移确认等待人工验收。
- **V-C06-01 · D007**　Vue Slider 在 tooltip 显示时每个相关 render 分别为 aria-valuetext 和可见文本调用格式化函数（`packages/vue/src/components/Slider.ts:405`、`packages/vue/src/components/Slider.ts:446`）。React 在 `packages/react/src/components/Slider.tsx:143` 复用一次结果。Chromium 单 thumb 的 `formatTooltip` 初始调用 1 次、聚焦后 Vue 调 2 次、React 调 1 次。尚无代表性格式化成本或组件 render 毫秒/帧率，不能把次数直接报告成性能收益。最低成本是在真实页面和可解释的格式化工作量下对照单值/范围、开启/隐藏 tooltip 的采样，并确认回调可视为纯函数后再决定是否合并。副作用调用次数会改变。 **复核（2026-12-11）**　仓内事实已核对，Chromium 单 thumb 初始化两端各调 1 次，聚焦后 Vue 调 2 次、React 调 1 次；代表性格式化器和纯函数约束需业务方确认。此性能探索不构成 D007 的前置门槛。 **复核（2026-12-16）**　用户已批准。D007 的 Chromium 对照中，开启 tooltip 的纯 `%` formatter 从初始化、Escape 拖动预览到取消完成的累计调用在 Vue 新旧均为 1→7→9，React 均为 1→4→5；可信 `pointercancel` 对应 Vue 1→5→7、React 1→3→4，新旧次数一致。取消前可见文本与 `aria-valuetext` 均为 `70%`，旧版取消后均为 `70%`，候选均为 `30%`，候选值更新为 0 次。代表性格式化器成本、允许合并副作用调用与纯函数约束等待业务方人工验收；此独立性能探索不阻塞 D007。
- **V-C06-02 · D010**　Segmented 双端每次 render 扫描选项、Slider pointermove 读取轨道矩形与方向，Rate 半星命中也读取布局/方向。无真实选项规模、指针频率、布局耗时或前后对照，无法判定可排期的毫秒或帧收益。最小补测为对真实页面记录输入规模与浏览器性能 trace，再确认没有错误的方向或实时布局缓存。 **复核（2026-12-11）**　仓内事实已核对，扫描及布局读取存在，但缺少业务页面和设备的实际 trace，须由用户提供代表性场景。取样后比较布局耗时并核对 RTL；性能探索不构成 D010 行为取舍的前置门槛。 **复核（2026-12-16）**　D010 行为范围已复核。独立探针对 400 px 轨道执行一次真实鼠标按下、5 次移动和一次松开，任务基点、npm 3.0.3 与候选的每端样本均为 6 次轨道 `getBoundingClientRect()` 和 6 次方向 `getComputedStyle()`；候选的视觉、指针和键盘方向一致，动态方向结果正确。未把读取次数换算成耗时或帧率，也未合并 Segmented、Rate 优化。代表性业务页面、选项规模、指针频率与设备布局耗时 trace 仍须用户提供，此外部条件不阻塞 D010 归档。
- **V-C06-03 · O084**　Group 内 Checkbox 缺少 value 时，Vue `defaultValue=true` 渲染为选中并可独立变更，React 的对应项为未选中且不触发事件。React 开发模式已有缺值警告。该输入是否为有效产品契约尚不清楚，先核对文档和消费方，再决定是否统一。不能仅以双端不同作为删除行为依据。 **复核（2026-12-11）**　仓内事实已核对，文档将 value 标为可选，所查两端 Group 示例传 value；Chromium 缺值样本复现 Vue 可切换、React 未选中且无事件。仓外用法与是否统一由用户决定；此项不构成 O084 的前置门槛。
- **V-C06-04 · O083**　O083 试作只修改内存中的 dist 文本，尚未经过 tsup 正式重建、真实安装包、SSR 与组合回归。若标纯引发 Group 静态标记或 displayName 丢失、或正式消费者结果无变化，则该试作不满足验收。报出的 gzip 差额不能直接视为发布收益。 **复核（2026-12-11）**　原文事实已核对，现有 gzip 差额来自内存试作。O083 实施后用正式构建与安装包复测体积、SSR、组合组件静态标记和 displayName，并以最终消费者结果判断收益。 **复核（2026-12-12）**　已验证。验证对话重新执行 `pnpm build` 与 `pnpm pack`，以 tarball 解包产物按 O003 external 和 gzip level 9 复打包；只导入 Radio / Checkbox 时，Vue gzip 为 2,529 → 1,739、2,220 → 1,713 B，React 为 2,252 → 1,534、2,086 → 1,664 B，且组标记消失。显式 Group 保留 `isFormItemGroupControl` 标记、组件名和 React displayName 描述符；只导入 Group 时 Vue 不变，React RadioGroup / CheckboxGroup 分别增加 10 / 9 B。28 份 SSR 输出与基线逐项相同，17 个安装包组合探针通过。复现输入见 `.local/review/2026-12-11/log/O083-impl.md` 的「待验证项结论」，本次输出在 `.local/review/2026-12-11/scratch/O083/verify/`。
- **V-C07-01 · D013**　MaskInput 的 Vue 在 nextTick 且 DOM 等于结果时恢复 caret，React 仅非受控保存 pendingCaret，见 `packages/vue/src/components/MaskInput.ts:153` 和 `packages/react/src/components/MaskInput.tsx:142`。需在真实浏览器分别观察受控接受/拒绝、选区替换、粘贴和中日韩 IME 前后的 DOM 值与 selectionStart/End。只有相同操作出现可复现差异才定性或登记。 **复核（2026-12-11）**　仓内事实已核对，受控 MaskInput 在 `12/34` 的 1–3 选区粘贴 `9` 后两端值均为 19/34；父级接受时 Vue 光标为 3、React 为 5，拒绝时两端均保持原选区。两端光标位置不同是可复现差异，是否单列为决策由用户定，它不构成 D013 的前置门槛。真实中日韩输入法仍需用户配合验收。 **复核（2026-12-16）**　用户已批准 D013。上述 MaskInput 光标差异不在本决策的改动范围，仓内受控接受与拒绝结论保持不变。真实中文、日文、韩文输入法下的 DOM 值、选区和事件顺序等待人工验收。
- **V-C07-02 · D013**　InputNumber 双端 Enter 提交分支目前未见 composing 检查，见 `packages/vue/src/components/InputNumber.ts:342`、`packages/react/src/components/InputNumber.tsx:275`。用真实中文、日文、韩文输入法记录 compositionstart/end、keydown.isComposing、input、提交事件顺序。若选择候选词 Enter 提前提交或丢字，再登记。不能用合成事件冒充原生输入法验证。 **复核（2026-12-11）**　仓内事实已核对，两端 Enter 分支均未检查 composing。需用户提供真实中文、日文、韩文输入法环境并记录事件、提交与文本；在确认实际差异前不能认定 D013 的 IME 故障。 **复核（2026-12-16）**　用户已批准 D013。普通 Enter 已在 Chromium 双端实测为一次解析、一次提交，两端 Enter 分支仍未新增 composing 检查。真实中文、日文、韩文输入法的 compositionstart/end、keydown.isComposing、input、提交与文本顺序等待人工验收，未以合成事件替代。
- **V-C07-03 · O087**　InputOTP 单格输入时双端 DOM 赋值时机不同，见 `packages/vue/src/components/InputOTP.ts:178`、`packages/react/src/components/InputOTP.tsx:159`。happy-dom 单格受控空值、父级拒绝输入 4 时，两端均发 4 且最终单格和隐藏值为空。真实浏览器多格粘贴、快速连续输入、选区、受控接受及拒绝尚未证明差异。Vue 的 statements/functions/branches/lines 为 61.53/71.42/65.35/63.63%，React 为 77.03/91.30/78.99/80.00%，见 `BASELINE.md:5841` 和 `BASELINE.md:5627`。全局门槛不等于逐文件门槛，差异本身不证明应增删测试。 **复核（2026-12-11）**　已验证。Chromium 的四格样本中，真实粘贴和快速输入在接受及拒绝时两端最终可见值、隐藏值、事件序列和焦点一致；现有覆盖率数字与基线一致。此项不构成 O087 的前置门槛。
- **V-C07-04 · O087**　Textarea autoResize 每次将 height 置 auto 后读取 computed style 和 scrollHeight 再写 height/overflow，见 `packages/core/src/utils/textarea-auto-resize.ts:15`。尚无真实浏览器多输入框、连续输入和布局 trace。若是性能问题，先固定元素数、文字长度、CSS 字体及容器宽度，比较主线程布局时间，再决定是否批处理并检验收缩、min/maxRows 和浏览器尺寸变化。 **复核（2026-12-11）**　仓内事实已核对，自动高度路径确实先重置高度再读取布局。实际元素数、字体、容器与连续输入 trace 需用户提供；测量仅决定性能扩展，不构成 O087 的前置门槛。
- **V-C07-05 · D013**　InputNumber 按钮的 pointerdown 会阻止默认失焦并从 currentValue 开始重复，见 `packages/vue/src/components/InputNumber.ts:299` 和 `packages/react/src/components/InputNumber.tsx:230`。应在真实浏览器验证编辑 42 后单击/长按是否也丢失缓冲。不得把 D013 的键盘结果直接当成按钮实测。 **复核（2026-12-11）**　已验证。Chromium 中未提交的 42 在真实鼠标单击加号后两端均变为 1，长按也从原值开始重复而覆盖缓冲；按键路径与按钮路径均需在 D013 取舍和迁移中分别说明。 **复核（2026-12-16）**　已验证。独立验证在干净基线与候选各完成三轮 Chromium 真实鼠标测试，初值 0、未提交 42 时，基线短按加号均为 1、四步长按均为 1、2、3、4，候选分别为 43 与 43、44、45、46。候选三轮四步提交时间总范围为 0–0.8、358.3–360.4、438.3–449.9、519.2–540.0 ms。松开后只有一个原生 click，无额外提交。自定义草稿只在首次 pointerdown 解析，后续重复步和 click 不重复解析。
- **V-C07-06 · D001**　四个公开 helper 的仓外使用量未知。如不允许移除或无法核实使用方，保留现状，不能把索引中的公开导出当成死代码证明。InputGroup、Addon 既可独立导入也可组合消费，Vue 示例模板不是 TypeScript CallExpression 扫描范围。 **复核（2026-12-11）**　仓内事实已核对，InputGroup 与 Addon 可独立或组合使用，扫描无法覆盖全部模板与仓外消费者。公开 helper 是否移除、兼容期和迁移方案须由用户决定。
- **V-C08-01 · O088、O090、O093**　O088/O090/O093 都有操作或节点计数，但缺少代表性业务数据、真实渲染/滚动交互的耗时及设备差异。实现后用相同数据、同浏览器采集性能轨迹和中位数，再决定是否可感知，不能把节点数或复杂度直接写成帧率或毫秒收益。 **复核（2026-12-11）**　仓内事实已核对，现有数字是节点和操作计数。代表性数据规模、设备和业务操作需用户提供；实现后固定相同数据与浏览器比较轨迹和中位数，方可判定可感知收益。
- **V-C08-02 · O091、O092**　O091 的自动复现是 happy-dom 粘贴事件，还需在浏览器检验真实剪贴板、选中文本与光标范围。O092 的合成外部 DataTransfer 还需真实浏览器拖放核对。两项的当前组件回调结果已实测，浏览器原生交互细节待测。 **复核（2026-12-11）**　已验证。Chromium 选区粘贴后两端均提交 hA 且输入清空，尾部 taillo 丢失；真实鼠标外部空拖放只读标签时 Vue 从 a、b、c 重排为 b、c、a，React 不变。
- **V-C08-03 · D015、D016**　D015/D016 的公开 Core 返回对象/数组变更均需先由用户决定。尚未知晓仓外直接导入的消费比例。保留旧 helper 语义、仅在组件内修复键问题是否足够简单，需比较可审阅的具体实现，不预设增加公开配置。 **复核（2026-12-11）**　仓内事实已核对，仓外直接导入比例未知。用户确定公开返回值契约前，需比较保留 helper 语义与组件内修复的具体候选，并确认调用方及迁移；不预设增加公开配置。 **复核（2026-12-16）**　用户已批准。D015 独立复跑共享 helper 与仅组件修复两案。共享方案的根入口和组件输入均保留 `first`、`second`、`third`。仅组件试作保持根入口旧对象形状，逐记录调用旧 helper 并在组内重映射叶子后，组件输入与共享方案一致，但组件 `filterOption` 收到的对象仍新增 id。按 value 关联三个同值叶会把 id 错配为 `third`、`third`、`third`，嵌套组则仍按现有规则裁剪。四套产物的迁移样本剔除叶选项 id 后与旧 JSON 相同，React `renderOption` 与 Vue `option` slot 参数形状不变，没有新增公开配置。仓外直接导入比例仍未知，本复核覆盖仓内、npm 3.0.3、干净基点、正式候选及隔离安装，不包含下游清单，该未知统计不阻塞已批准的 D015 归档。 **复核（2026-12-16）**　用户已批准。D016 的获批范围仅为 Core 根公开 `getSelectSelectedValues` / `serializeSelectFormValues` 将单选 `null` 从 `[null]` / `['null']` 改为 `[]` / `[]`，`normalizeSelectValue` 及空串、0、字面量 `'null'`、单选数组首项和多选原引用保持，未增加公开配置。四套产物从真实根入口重放 12 组输入，并执行文档迁移断言、legacy 序列化及类型检查。仅组件试作的选中数组可与共享方案一致，既有具名空值守卫也仍提交 `['']`，但旧 Core 根仍返回 `[null]` / `['null']`，不能实现已批准的公开 helper 变更；共享 Core 方案使两个根出口返回 `[]`，双端 32 个 Chromium 场景（含 10 个 SSR/hydrate）与基点一致。仓内生产消费方为 Core Select 工具、Vue Select 和 React Select controller 的选中、缓存与表单路径，Example 无直接调用。仓外直接导入比例与业务依赖清单仍未知，该未知统计不阻塞已批准的 D016 归档。
- **V-C08-04 · O094**　O094 尚未实施，因此删除后的耗时和四项覆盖指标未知。维持四项阈值（statements 83%、functions 84%、branches 76%、lines 85%） 的门槛，不能由当前覆盖推断变更后达标。 **复核（2026-12-11）**　原文事实已核对。O094 实施后在相同配置重跑测试耗时与全局覆盖率，分别达到 statements 83%、functions 84%、branches 76%、lines 85%，并保留 a11y 保护。
- **V-C09-01 · D017**　D017 已用浏览器 AX 树和 CDP activedescendant 验证键盘目标。VoiceOver 或 NVDA 在按组移动时实际朗读的顺序、组名是否重复，需真实读屏跟进。最小补测为 A/B/A 同分样本的一次 Home、两次 ArrowDown 和 Enter。 **复核（2026-12-11）**　仓内事实已核对，归档的 AX 树和键盘选择记录支持现有顺序事实。用户需提供或执行 VoiceOver、NVDA 真实读屏，记录同分 A/B/A 的移动顺序及组名后再定 D017。 **复核（2026-12-16）**　用户已批准。独立验证从干净基点、正式候选和隔离安装包重放双端根及 `/Spotlight` 入口，Chromium DOM、AX 树和 CDP activedescendant 一致；候选的 Home、两次 ArrowDown 均依次定位 A 组 Command 1、A 组 Command 3、B 组 Command 2，Enter 选择 `b1`，重复 shortcut、Core 排名与 limit 保持。真实 VoiceOver 或 NVDA 的播报顺序、组名及组名重复次数未测，按 `.local/review/2026-12-11/scratch/D017/README.md` 的双端夹具等待人工验收。 **复核（2026-12-17，D025）**　已验证自动 DOM 与键盘部分。独立重放发货版、基点、候选和离线安装包的双端根及 `/Spotlight`，非空 A/B/A 同分样本按显示顺序导航，Home 后三次 ArrowDown 依次定位 `a1`、`a2`、`b1`，Enter 选择 `b1`。交换 `recentIds` 不改非空排名、手动活动项 aria ID 或重复快捷键优先级，`limit=2` 时限量外快捷键不触发。空查询更新 `recentIds` 仍按 D018 重算活动项。本记录不构成真实读屏验收，VoiceOver 或 NVDA 的实际播报继续等待人工验收。
- **V-C09-02 · D021、D022**　固定行高窗口在通过脚本独立设置滚动位置时会撤 aria-activedescendant，四端样本从初始 0 滚至 39,000 已复现。虚拟窗口保持有限节点。若要另立发现，需验证预期的非键盘滚动后 Enter、滚回活动项和读屏行为，区分渲染缺目标与允许离屏的逻辑活动项。 **复核（2026-12-11）**　仓内事实已核对，原四端样本是脚本设定滚动位置。真实滚轮样本受鼠标悬停影响：React 两组件 Enter 选中 978，Vue 两组件选中 3；滚回后的活动项记录亦有差异。预期行为与读屏效果需用户确认，不能只凭当前样本另立结论。 **复核（2026-12-16）**　用户已批准。D021 第二轮独立验证以隔离安装包在 Chromium、Firefox、WebKit 各跑双端两组件。脚本 `scrollTop=39000` 后均挂载 17 行、活动 ID 被撤销，Enter 选 `item-0`；单独滚回 0 后挂载 12 行并恢复 Option 0。可信滚轮样本均记录初始 Option 3 指针命中和滚动后的重新命中。Chromium、WebKit 四组件滚至 39,000、挂载 17 行并选 `item-978`，Firefox 受滚轮增量影响实际为 230、18 行并选 `item-9`。滚回时 Chromium、Firefox 均为 0、12 行、Option 3，WebKit 均为 0、12 行且观察时点无活动 ID。该记录只描述本轮样本，正常光标允许逻辑活动项离屏的产品选择保持不变。真实 VoiceOver 或 NVDA 播报未测，等待人工验收；物理 IME 与触屏硬件未测。 **复核（2026-12-16）**　用户已批准。D022 第二轮独立验证重放 226 项 D021 安装包回归，全部通过。脚本滚动与滚回结果同上；可信滚轮在 Chromium、WebKit 四组件均到 39,000 px、17 行并选择 `item-978`，Firefox 均到 230 px、18 行并选择 `item-9`，滚回时 Chromium、Firefox 为 Option 3，WebKit 观察时点无活动 ID。首轮一次 WebKit Vue `identity-hover` 间歇选择 `item-996` 本轮未复现。该记录不另立滚轮焦点语义，自动 DOM/AX 不等于真实读屏；VoiceOver 或 NVDA 播报仍等待人工验收。
- **V-C09-03 · D023、D024、O095**　D023、D024 与 O095 暂无交互耗时、分配与帧率样本。如需按时间排序，最小补测为相同生产 dist、查询和滚动的前后版 Chromium 记录，并控制布局、数据量与观察轮次。O096 实施后才可得删减后的覆盖率与测试用时。 **复核（2026-12-11）**　原文事实已核对。只有需要按时间排序时，才在候选实施前固定生产 dist、查询、滚动和数据量采集可比轨迹；这一性能测量不构成 O095 正确性修复的前置门槛。O096 折并后另测覆盖率与耗时。 **复核（2026-12-17，D023）**　已验证 D023 操作计数。独立复跑使用相同生产构建方式、Chromium 149.0.7827.55、1440×900、1,000 项 md 40 px 和 256 px 列表，覆盖空查询及匹配全部项的 `Option` 查询。React 根与子路径脚本滚动到 39,000 px 时均由 1,017 次 `id` 读取、1 次全表 `map/join` 降为 17 次、0 次，滚回由 1,012 降为 12；可信滚轮在列表内 (49,188) 从 0 滚到 39,000 px 时由 3,052 降为 52，同样没有全表 `map/join`。候选反序和查询变化仍同步身份，第 4 帧后再等 10 帧无追加扫描。本轮没有可重复的端到端耗时、分配或帧轨迹，只报告操作计数，不据此按时间排序；D024 见下一条复核，O095、O096 留待各自实施。 **复核（2026-12-17，D024）**　独立重放基点、npm 3.0.3 和候选各 180 个 Chromium 生产场景，另验证 Escape 后重开。双端根及子路径的 1,000 项非空查询谓词均由 2,000 次降为 1,000 次，Vue Mentions 仅切换 `loading` 的每个方向均由 1,000 次降为 0 次；延迟接受或拒绝在父级接受前为 0 次，接受后为 1,000 次，高亮与弹层跟随已接受查询。本轮只证实调用次数和可观察状态，没有可复现的端到端耗时、分配或帧率轨迹，不据此按时间排序。O095、O096 留待各自任务。
- **V-C10-01 · O097**　O097 的父指针对拍只证明了密集样本和边界等价，稀疏分支出现回退。候选若产生索引，最小补测为当前三个查询规模混合、Tree `filterMode` 两种值和重复 key，用同样 Node/Chromium 口径比较。单个 API 的回调顺序发生变化或末叶样本仍变慢，应调整实现。 **复核（2026-12-11）**　原文事实已核对，现有试作不足以推断索引候选收益。选择候选前按三个查询规模混合、两种 filterMode 和重复 key 对拍并测 Node、Chromium；若回调顺序改变或末叶仍变慢则调整。
- **V-C10-02 · D026、O098、O100**　D026、O098、O100 的 Chromium 样本量化了当前 helper 的调用次数和耗时。实现后按相同 fixture 比较端到端事件和真实项目样式下的帧，分别验证不丢焦点、窗口一致和事件数量。O101 的 React 惰性缓存需测先清空再搜索是否反复构建，以及首次输入时延。 **复核（2026-12-11）**　原文事实已核对。D026、O098、O100 实施后按同一 fixture 比较事件、焦点、窗口和真实样式帧耗时；O101 实施后测清空再搜索时重建次数及首次输入延迟。
- **V-C10-03 · D001**　D001 的命名空间动态键和仓库外 npm 采用情况没有覆盖。动手前在已知消费者和兼容期核实迁移，特别是 `getCascaderOptionPath` 的原对象输出。正式 dist、tarball 和 API/声明差异在获准实施后对照。O102 的 88 B 来自源码消费者试作。 **复核（2026-12-11）**　仓内事实已核对，O102 的差额来自源码消费者试作，不能当作发布收益。需要用户提供已知消费者并决定兼容期；获准实施后核对正式 dist、安装包及声明差异。
- **V-C10-04 · D027**　D027 的首次打开修复需验证 SSR/hydration、实际 Drawer/焦点归还、禁用和受控展开事件，避免以直接添加 `immediate` 改变挂载期事件。O104 合并后重新验证覆盖率和测试墙钟时间。 **复核（2026-12-11）**　原文事实已核对。D027 定案前在 SSR/hydration、Drawer、受控展开和禁用组合记录事件及焦点归还，避免挂载期新增事件；O104 实施后另测覆盖率和耗时，后者不构成 D027 的前置门槛。 **复核（2026-12-17）**　已验证。独立重放 npm 3.0.3、基点和候选各双端 40 个 Chromium 场景。Vue 8 个 SSR 样本从基点全部有 hydration 告警、共 16 条，变为候选 0 个样本、0 条，服务端与挂载后的行标签和活动 ID 逐项一致。40 个 Vue 候选样本挂载期公开模型、open 和展开事件均为 0。受控空/完整展开、接受或拒绝提案、禁用、只读、外部关闭重开及原生键盘通过。实际 Drawer 保留初始焦点，Escape 或选择后归还触发器，隐藏 Drawer 不抢焦点，三引擎真实 Example E2E 6 条通过。O104 后的全量单测为 583 文件 10,609 条、55.72 s，覆盖模式为 579 文件 10,573 条、75.60 s。statements 84.90%、functions 88.39%、branches 77.00%、lines 88.15%，四项门槛均通过。
- **V-C11-01 · O105**　**Calendar 单格文本的缓存收益。** 同月受控更新仍逐格执行格式化。合法 en-US 的 formatter 构造在热路径为零。只有实际交互 trace 中日期格式化的独立占比稳定超过采样分辨率，才值得试用由年月、周起始、locale 各自控制的静态日期元数据。最小补测用既有打开面板，在同一浏览器重跑文末 42 格的原／试作对照，同时切 locale、周起始、月和年，验收本地化数字与完整日期名称。 **复核（2026-12-11）**　仓内事实已核对，formatter 构造不在当前热路径。用户需提供代表性页面和交互 trace，确认格式化超过采样噪声后再对比缓存；文本缓存探索不构成 O105 事件分组的前置门槛。
- **V-C11-02 · D032**　**CronEditor 重复解析的实际成本。** `describeCronExpression` 和 `describeNextCronRun` 各 parse 一次，源位置 `packages/core/src/utils/cron-editor-utils.ts:607`、648–650、680–688、741–751。保持表达式不变、只切 class，在模拟 `2096-03-01` 下，普通 `* * * * *` 每提交 2 次 parse、1 次 `cronDayMatches`。闰日 `0 0 29 2 *` 为 2 次 parse、2,921 次日期匹配，结果为 2104-02-29。每端三轮各 120 次，普通中位 React 0.00、Vue 0.00–0.10 ms（P90 0.10），稀疏分别为 0.20、0.20–0.30 ms（P90 0.30）。真实命中频次和重复解析可分离耗时尚无样本。最低成本对照为同一提交只解析一次供两段消费，继续按当下的本地时间查 next run。只更新样式类不能改变草稿与规则语义，且独立于 D032 的 SSR 修复。 **复核（2026-12-11）**　仓内事实已核对，两条描述路径各解析一次，记录的耗时仅限原采样。真实表达式命中频率需用户提供；仅在对照确认收益且保持当下本地时间语义时扩展，此测量不构成 D032 的前置门槛。 **复核（2026-12-17）**　用户已批准。独立浏览器重放确认候选 SSR 和首次 hydration 的下次运行格式化调用均为 0，有效表达式仅在挂载后格式化 1 次；两条描述路径与 Core 公共 helper 未改，没有引入全请求去重。真实表达式命中频率和可分离解析成本仍缺，等待代表性页面输入，不构成 D032 的前置门槛。
- **V-C11-03 · D031**　**TimePicker 的锚定可见性。** 原样式补测能看到两端在未定位时聚焦失败。独立 bare fixture 与真实组件 Demo 的 portal、参考元素布局有差别。最小补测在现有 picker E2E 的 Drawer 和示例页中，分别记录打开、`data-positioned`、CSS `visibility` 与 `focusin`，直接记录组件自动聚焦，用首次可见与首次获焦的先后顺序，确定 D031 应修改 TimePicker 的聚焦时机，还是共享浮层的定位完成通知。 **复核（2026-12-11）**　原文事实已核对。Chromium 里两端已构建示例页的 timepicker-01 与源码构造的 Drawer 内 TimePicker 夹具结果相同：`focus()` 都在 `data-positioned=false`、面板 `visibility:hidden` 时调用，返回时焦点仍在输入框，面板可见后也没有面板内的 focusin。两端组件已读 `overlay.positioned`（`packages/vue/src/components/TimePicker.ts:782`、`packages/react/src/components/TimePicker.tsx:118`）。现有 `e2e/picker-focus.spec.ts` 的 Drawer 场景由脚本聚焦面板首个可聚焦元素，不记录自动聚焦的先后，定案前要在它的完整组合上按打开、`data-positioned`、`visibility` 与 focusin 补记顺序。 **复核（2026-12-17）**　已验证。独立重放基点与候选的真实 Example / Drawer 各 144 个 Chromium 场景，基点 144 条记录完整但面板自动聚焦为 0；候选 144 条均在面板可见且 `data-positioned=true` 后调用一次小时控件聚焦，并产生唯一匹配的原生 `focusin`。候选第一、二、三轮从可见到 `focusin` 的页面内中位数分别为 0.3、0.2、0.2 ms，不含 Playwright 自动等待的退避。改动只落在 TimePicker 内部 helper，共享定位与 `inert` 未改，V-K05-03 无需另补消费者回归。
- **V-C12-01 · D033、D034**　**真实页面成本。** `packages/core/src/utils/schema-form-utils.ts:211` 的展平被模型、规则、条件和布局路径多次调用，`:298` 在每条规则 overlay 上线性查字段。现有证据能确认调用形状，不能证明页面卡顿、实际输入规模或优化收益。 `BASELINE.md` 第 7267–7272 行的 10/30/50 字段微基准是独立纯校验，整表中位数分别为 0.003959/0.013542/0.023333 ms，不是 SchemaForm 渲染。最低成本补测：使用现有浏览器、代表性 schema 字段/组/overlay 数及更新频率，分别采集初次与更新 render trace。若热点不占显著耗时或改善在噪声内，放弃优化。 **复核（2026-12-11）**　仓内事实已核对，已有 10、30、50 字段数字是纯校验而非页面渲染。用户需提供代表性 schema 和更新频率，再测初次与更新 trace；性能探索不构成 D033、D034 语义修复的前置门槛。 **复核（2026-12-17）**　用户已批准。D033 的独立浏览器重放已验证双端整条覆盖、动态更新和校验与提交一致性，普通 Form 的独立条件合并保持不变。代表性 schema 和更新频率仍缺，本轮未采集初次或更新 render trace，也不做性能探索。该研究不阻塞 D033 归档，留待本项获得输入后处理。 **复核（2026-12-17）**　已验证。D034 独立重放确认双端只读字段遵循有效显示条件并跳过字段校验，普通可编辑字段、只读值依赖、输入快照和输出映射保持契约，SSR/hydration 一致。页面内计时分三次记录了显示条件及只读切换，仅用于语义核对，不作为性能收益。代表性 schema 和更新频率仍缺，本轮未采集初次或更新 render trace，也不做性能探索。该研究不构成 D034 的前置门槛或归档阻塞，留待获得输入后处理。
- **V-C12-02 · D001**　**仓外导出使用。** 仅凭仓内扫描无法证明 D001 的公开符号无第三方消费者。需要调用方迁移确认及发布决定，无法精确估计压缩收益。 **复核（2026-12-11）**　仓内事实已核对，现有扫描不能证明公开符号无外部消费者。用户确认调用方迁移和发布策略前，不能据此删除或估算实际压缩收益。 **复核（2026-12-20）**　用户已批准，渠道为破坏性版本。D001.11 已收回获批 30 名（schema-form 子路径 3 名、Core 根 24 值与 3 类型），保留名与其余出口不变。27 个值名对 3.0.3 发布包与独立重建基点各重放 94 组，另按迁移说明独立对照 45 组，取值、诊断与对象引用一致，3 个类型名按声明诊断核对，发布门禁全部通过。压缩收益按本仓 size:check 口径为 Core full gzip 269,335 → 268,589 B，仓外实际收益无法据此估计。仓外下游清单与调用方迁移确认仍缺，等待人工验收。
- **V-C12-03 · D011**　**受控 `null` 契约。** `packages/core/src/types/form.ts:238` 和 `packages/core/src/types/schema-form.ts:243` 的值类型不包含 null。探针可确认当前 JavaScript 非类型输入的两端差异，不能据此断言应支持哪种 null 语义。如要支持，应先定契约，再覆盖外部 controller、编辑和 reset。 **复核（2026-12-11）**　仓内事实已核对，类型未包含 null；JavaScript 样本中 Form 的 Vue 保留 B、React 变空，SchemaForm 的 Vue 回到 seed、React 变空。是否支持 null 由用户决定；此项不构成 D011 的前置门槛。 **复核（2026-12-16）**　用户已批准。批准内容仅为 D011 的 RadioGroup、CheckboxGroup、Slider 解绑行为，并未决定 Form / SchemaForm 的整表 `null` 契约。第二轮独立重放与首轮输出一致，Form 的 Vue 保留 B、React 变空，SchemaForm 的 Vue 回到 seed、React 变空。D011 控件矩阵另行核对了 `null` 与 `undefined` 的既有差异，没有扩大公开类型或契约。是否支持整表 `null`，以及外部 controller、编辑和 reset 的目标语义仍需下游确认与人工验收。本项不阻塞 D011 归档。
- **V-C06-05 · D037**　Slider 先 pointermove 到 A，再在 B 正常松开，中间不送 move。记录两端预览、提交值、change 次序，与 pointercancel 对照；以该样本决定是否纳入正常末点契约。 **复核（2026-12-11）**　仓内事实已核对，两端 pointerup 与 pointercancel 样本均停在最后一次 move 的 70，末点 90 未进入值；事件分别为 Vue update、React change。是否把正常松开位置纳入契约由用户决定。 **复核（2026-12-18）**　已验证。D037 保留 Slider 现有结算方式。Chromium 中两端从 0 移动到 70 时只显示预览，不再移动而在 90 松开，React 的 `onChange` 和 Vue 的 `update:modelValue` 各只提交一次 70。改为 `pointercancel` 时恢复 0，不提交。基点与候选一致，3.0.3 取消时仍保留 70。
