# 浮层、反馈与导航

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

让浮层订阅、焦点、滚动锁与实际面板文档一致，使菜单、标签与分页响应真实输入。

## 前置与顺序

不重写全套浮层或菜单。先校准文档、锚点与顶层 dismiss，再验证组件 iframe、嵌套、关闭恢复；受控搜索展示先决策。

## 任务表

| 编号 | 波次 | 端   | 任务                                                                               | 来源    | 可观察验收                                                                                                                                                                                       |
| ---- | ---- | ---- | ---------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| O038 | W5   | 测试 | Core 焦点 spec 的同类输入与模拟集成可收为 30 例                                    | K05-F10 | 合并为 30 例，保留焦点边界、回退及两端组件覆盖。                                                                                                                                                 |
| O124 | W2   | 双端 | React Drawer 每次渲染面板时重复扫描同一层栈                                        | C16-F01 | 每次 Drawer 面板更新复用同一层栈快照。                                                                                                                                                           |
| O125 | W2   | 双端 | React Tour 忽略已解析的 Portal 目标，跨文档步骤和错误层落在应用文档                | C16-F02 | Tour 在目标 iframe 文档渲染步骤与错误层。                                                                                                                                                        |
| O126 | W2   | 双端 | Drawer 取消缩放或卸载时留下指针监听                                                | C16-F04 | 取消缩放或卸载后，后续指针不能继续改变宽度。                                                                                                                                                     |
| O127 | W2   | 双端 | Vue Popover 在关闭或禁用滚动关闭时仍处理每次捕获 scroll                            | C16-F05 | 关闭或禁用 closeOnScroll 的实例不监听，打开后仍能关闭。                                                                                                                                          |
| O128 | W5   | 测试 | 两端 Popover 重复用点击渲染验证字符串 title 与 content                             | C16-F06 | 每端一个点击用例同时验证字符串标题与内容。                                                                                                                                                       |
| O129 | W2   | 双端 | 两端 Drawer 的其他实例开关后，已打开的面板仍显示旧遮罩与推开位置                   | C16-F07 | 其它实例开关会同步更新已打开 Drawer 的 push 和遮罩。                                                                                                                                             |
| O130 | W2   | 双端 | 初始打开的 Dropdown 在 Escape 后丢失焦点                                           | C17-F01 | 初始打开的 Dropdown 按 Escape 归还真实触发器焦点。                                                                                                                                               |
| O131 | W5   | 测试 | 合并 Dropdown 重复验证默认关闭与禁用点击的用例                                     | C17-F02 | 一次挂载覆盖默认关闭与禁用点击，保留独有键盘行为。                                                                                                                                               |
| O132 | W2   | 双端 | Vue ContextMenu 配置式子菜单悬停展开后方向键无法进入                               | C17-F03 | 悬停打开的配置子菜单可按方向键进入，焦点落在可用项。                                                                                                                                             |
| O133 | W2   | 双端 | iframe 内触发的 ContextMenu 关闭后将焦点归还 iframe 元素                           | C17-F05 | iframe 内触发的右键菜单关闭后焦点回到原触发元素。                                                                                                                                                |
| O134 | W2   | 双端 | 配置式菜单的按字母查找跨越已展开的菜单层级                                         | C17-F06 | 字母查找限于当前展开层，父子同首字母不会串层。                                                                                                                                                   |
| O135 | W2   | 双端 | 大菜单每次方向键导航都预读全部 typeahead 标签                                      | C17-F07 | 方向键不预读全部标签；字符输入仍按层查找。                                                                                                                                                       |
| O137 | W2   | 双端 | iframe 内右击时 ContextMenu 忽略触发文档的视口偏移                                 | C17-F09 | 右击 iframe 内元素时菜单与指针位置对齐。                                                                                                                                                         |
| O138 | W2   | 双端 | 方向键移动后更新选中项会让 Vue Menu 产生两个 Tab 停靠点                            | C18-F02 | 改变选中项后只保留一个 Tab 停靠点。                                                                                                                                                              |
| O139 | W2   | 双端 | 两端 Menu 与 NavigationMenu 把带 Ctrl、Alt 或 Meta 的字符当作字母导航              | C18-F03 | Ctrl/Alt/Meta 加字符不进入 typeahead，普通字符仍工作。                                                                                                                                           |
| O140 | W2   | 双端 | 同一次键盘打开切换 mega 时，React NavigationMenu 按上一个模式聚焦                  | C18-F04 | 键盘打开并切换 mega 时焦点进入当前模式的第一项。                                                                                                                                                 |
| O141 | W5   | 测试 | 合并 React NavigationMenu 指示条的两次相同挂载                                     | C18-F05 | 一次挂载覆盖指示条 class、尺寸、位移与 resize。                                                                                                                                                  |
| O142 | W2   | 双端 | 键值含引号时菜单失去焦点或主导航指示条渲染失败                                     | C18-F06 | 含引号的键可聚焦，指示条正确定位且无选择器异常。                                                                                                                                                 |
| O143 | W2   | 双端 | 大菜单搜索反复扫描用户已展开的键                                                   | C18-F07 | 搜索只遍历展开键集合一次，命中与原打开顺序相同。                                                                                                                                                 |
| O144 | W2   | 双端 | 双端 Breadcrumb 菜单关闭时仍重复计算折叠索引                                       | C19-F01 | 关闭菜单时不再反复派生折叠索引；打开后顺序正确。                                                                                                                                                 |
| O145 | W2   | 双端 | React 可关闭标签把可聚焦的关闭按钮嵌入 role=tab                                    | C19-F02 | 关闭按钮与 tab 不形成嵌套交互；关闭、禁用及焦点均受保护。                                                                                                                                        |
| O146 | W5   | 测试 | Tabs 重复验证懒挂载首帧，Collapse 同级展开用例保留空用的帧调度器                   | C19-F03 | 懒挂载首帧只验一次，Collapse 无空帧夹具。                                                                                                                                                        |
| O147 | W2   | 双端 | Vue Tabs 在尺寸稳定的根节点更新中逐项重复读几何                                    | C19-F04 | 尺寸稳定的 Vue Tabs 更新不重复测量；真实 resize 仍更新。                                                                                                                                         |
| O148 | W2   | 双端 | Tabs 溢出把数字键与同文本字符串键合并                                              | C19-F05 | 数字与同文本字符串键分别保留正确激活和溢出身份。                                                                                                                                                 |
| O149 | W2   | 双端 | More 挤占测量口使 Tabs 扩宽后仍保留溢出                                            | C19-F06 | 扩宽后能收回 More，收窄后按实际容量重新折叠。                                                                                                                                                    |
| O150 | W2   | 双端 | Tabs 从 More 选中标签后焦点留在触发器                                              | C19-F07 | 从 More 选择后焦点跟随激活标签。                                                                                                                                                                 |
| O151 | W2   | 双端 | Tabs 把带 Ctrl、Alt、Meta 的导航键当作普通切换                                     | C19-F08 | 带修饰键的导航不切 tab，裸方向键仍正确。                                                                                                                                                         |
| O152 | W2   | 双端 | Pagination 默认省略号仍枚举所有隐藏页                                              | C19-F09 | 默认省略只生成可见页；显示序列与边界相同。                                                                                                                                                       |
| O153 | W2   | 双端 | Vue Pagination 常规模式缺少随页码更新的实时状态                                    | C19-F10 | Vue 常规模式更换页码时更新实时状态文字。                                                                                                                                                         |
| O154 | W2   | 双端 | Breadcrumb 折叠项丢失标记内容的名称与当前页语义                                    | C19-F11 | 折叠当前页仍保留原标记的名称与 aria-current。                                                                                                                                                    |
| O155 | W2   | 双端 | React Pagination 的省略号跳转按钮没有操作                                          | C19-F12 | 操作 React 省略号聚焦跳页输入；提交之前不翻页。                                                                                                                                                  |
| O172 | W2   | 双端 | Vue NotificationContainer 按位置共用 outlet 登记，挂载时相互覆盖并在换位后留下旧层 | C22-F01 | 同位置多通知实例与换位不覆盖登记，卸载无旧层。                                                                                                                                                   |
| O173 | W2   | 双端 | 首次只调用 clear 仍载入三套反馈实现，SSR 的根代理也载入下一层                      | C22-F02 | 首次单独 clear 不加载实现；之后首次有效调用仍可用。                                                                                                                                              |
| O174 | W5   | 测试 | 用真实发货隔离检查替换 12 个命令式反馈源码文本断言                                 | C22-F03 | 真实发布消费能发现 eager 引入，替代 12 处源码文本断言。                                                                                                                                          |
| O175 | W2   | 双端 | 两端 LoadingBar 首次 error 在减少动态效果模式下没有状态节点                        | C22-F04 | 减少动态效果时首次 error 存在可读取的状态区。                                                                                                                                                    |
| O176 | W2   | 双端 | ConfigProvider 卸载丢失命令式确认框，调用方的 Promise 一直未结算                   | C22-F05 | 宿主卸载后确认 Promise 只结算一次，另记录 toast onClose。                                                                                                                                        |
| O177 | W2   | 双端 | 两端 LoadingBar 忽略同源 iframe 中显式传入的 HTMLElement 容器                      | C22-F06 | 显式 iframe HTMLElement 在自身文档承载 LoadingBar。                                                                                                                                              |
| O178 | W2   | 双端 | React 命令式 Modal 在已有 Core 确认事件外又维护一份取消标记                        | C22-F07 | 同步、异步 preventDefault 及事件形状与既有双端契约一致。                                                                                                                                         |
| O288 | W1   | Vue  | Vue Tour 的目标与 Tour 同次渲染出现时这次打开不滚入视区                            | I01-F17 | 目标元素与 Tour 在同一次渲染里出现时，Vue Tour 这次打开把目标滚入视区，读数与 React 相同；其余打开路径的读数不变。                                                                               |
| O289 | W1   | 双端 | 采纳进另一份文档的节点不被任何跨 realm 判断认出                                    | I01-F18 | 在另一份文档创建、被采纳进层所在文档的节点（如 FloatButtonGroup 面板里的按钮）被跨 realm 判断认出，点它时面板按 closeOnAction 关闭，两端读数与同文档相同；O282、O284 的跨文档层读数不变。        |
| O290 | W1   | 双端 | FloatButtonGroup 的面板固定挂在模块所在文档，不随组件所在文档                      | I01-F19 | FloatButtonGroup 的面板挂在组件根所在的文档：组件位于同源 iframe 文档 B 时面板落在 B 并按 B 的视口定位，两端读数相同；同文档与 SSR 输出不变。                                                    |
| O291 | W1   | Vue  | Vue 5 个组件的 emits 校验器用 instanceof Event，层挂在另一份文档时开发模式报警告   | I01-F20 | 层挂在同源 iframe 文档 B 时，Checkbox、Radio 的 change 与 Link、Breadcrumb、PageHeader 的 click 在 Vue 开发模式不再报无效事件参数的警告，事件照常发出；同文档与生产行为不变。                    |
| O292 | W1   | 双端 | 层在文档 B、指针在兄弟 iframe 文档 C 时点外关闭收不到事件                          | I01-F21 | 按 14 篇方向行的选择：纳入兄弟 frame 时，层在 B、指针在兄弟文档 C 按下，createDismissLayer 的 onDismiss 与两端浮层的点外关闭各触发 1 次，A、B 上的读数与 Escape 归属不变；维持现状时以文档了结。 |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

### O038 Core 焦点 spec 的同类输入与模拟集成可收为 30 例

- **现状**　B00 默认模式 `focus-utils.spec.ts` 为 41 例、19.504 ms。候选原用例的 case duration 合计约 1.4 ms。本次 306 个现有用例通过提供了改前参考。 定位于 `tests/README.md:60`、`tests/core/focus-utils.spec.ts:35`。
- **实施**　合并现有实现同类断言保留每种输入和输出，预计 41 → 30。合并后仍执行保留的断言。节省毫秒数需用改动前后同模式测量。
- **收益（估算依据）**　以现状的操作数为对照，实施后记录实际差值。
- **消费方与回归**　双端生命周期、菜单键盘/Tab、静态 ARIA/axe 和真实浏览器行为保留。
- **本地验证**　`pnpm test:a11y`、`pnpm test:coverage:report`。

两端相似的用例各自保护框架接线，下表所列浮层 spec 予以保留。B00 列是默认模式的单文件用例数与耗时，单位 ms。

| 范围                                    | B00                                               | 保留的行为                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `overlay-outlet-dismiss`                | React 8 / 313.874，Vue 4 / 171.676                | 保留 NumberKeyboard confirm 和 scrim 均不因焦点重开，ContextMenu Escape 和外部点击，Spotlight Escape 和 mask 重开后分别关闭，嵌套 Modal 确认后父层和可聚焦控件恢复并检查所有权 ARIA。React 另外独有 provider viewport、显式跨 Document、StrictMode 重放、hydration，均保留。 `tests/react/overlay-outlet-dismiss.spec.tsx` · `tests/vue/overlay-outlet-dismiss.spec.ts` |
| `overlay-positioning`                   | React 3 / 26.160，Vue 2 / 72.466                  | 两端分别保留关闭后旧 Promise 被丢弃、开时换 placement/offset 的定位。React 独有延迟 outlet 提交和 rAF 取消。Vue 同类缺节点路径由响应式 refs 恢复。 `tests/react/overlay-positioning.spec.tsx` · `tests/vue/overlay-positioning.spec.ts`                                                                                                                                 |
| `portaled-overlay-lifecycle`            | Core 3 / 17.330，React 2 / 49.038，Vue 2 / 32.010 | Core 保留框架正常卸载归属、丢弃 iframe 与 pagehide。两端正常宿主卸载各留，React pagehide 和 Vue 移除 owner iframe 各有独立接线。 `tests/core/portaled-overlay-lifecycle.spec.ts` · `tests/react/portaled-overlay-lifecycle.spec.tsx` · `tests/vue/portaled-overlay-lifecycle.spec.ts`                                                                                   |
| 独有 SSR、焦点 rebind、ARIA、axe 与 E2E | 收益未计                                          | Vue 保留浏览器全局对象不可读时的 hook spec，React 保留容器替换后 trap 及焦点恢复。保留每端交互组件的 axe 接线、三个独立 axe 套件和浏览器行为断言。 `tests/vue/overlay-ssr.spec.ts` · `tests/react/focus-trap-rebind.spec.tsx` · `tests/README.md:60`                                                                                                                    |

| 可观察行为                                          | 建议及保留的回归捕获                                                                                                                                                                                                                                                                                                                |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `isHTMLElement` 排除非元素，接受正常和跨 realm 元素 | 五个拒绝 case 合为一个，仍断言 null、undefined、对象、字符串、数字。保留真实元素及跨 realm case，连同可聚焦类型判定。 `tests/core/focus-utils.spec.ts:35`                                                                                                                                                                           |
| `focusElement` 和 `restoreFocus` 的空值返回         | 各把 null/undefined 合为一个 case，保留两种输入。保留真实 focus/restore、`preventScroll`、不可聚焦和抛错覆盖。 `tests/core/focus-utils.spec.ts:105` · `tests/core/focus-utils.spec.ts:181`                                                                                                                                          |
| `focusFirst` 找到首个有效候选并返回它               | 三个成功 case 收为对 `[null, undefined, first, second]` 同时断言返回值和 `document.activeElement`。无有效候选和空数组合为一例，保留两个输入。 `tests/core/focus-utils.spec.ts:143`                                                                                                                                                  |
| Modal 移入/还原焦点，菜单首项获焦                   | 删两个直接组合 helper 的模拟流程。Core 仍断言原语，双端真实 Modal 的关闭和卸载还原捕获接线回归，真实菜单及 Core 的 DOM 顺序、隐藏子菜单、环绕、晚挂载用例捕获菜单后退。 `tests/core/focus-utils.spec.ts:218` · `tests/react/Modal.spec.tsx:397` · `tests/vue/Modal.spec.ts:459` · `tests/react/overlay-outlet-dismiss.spec.tsx:180` |

### O124 React Drawer 每次渲染面板时重复扫描同一层栈

- **现状**　`packages/react/src/components/Drawer.tsx:468–478` 的模板取 x 和 y 时对相同 layerId、placement 同步调用两次。Vue 在 `packages/vue/src/components/Drawer.ts:598–608` 先取一次结果再读两个轴。
- **实施**　React 在现有面板渲染分支求值一次并复用坐标，保留零位移过滤与推开、跟手的组合顺序。已有 id 的 N 层输入，单个面板在该表达式中从 2N 次条目查阅和 2 个结果对象降至 N 次查阅和 1 个对象。以 4 层且 1 个面板重渲染作静态对照，为 8 → 4 次条目查阅，另有相同的 mask 查询，后者排除在计数外。
- **收益（估算依据）**　收益限于有 layerId 且渲染面板的那一次 React 执行，按扫描次数估计。用户耗时和帧率未采样。
- **消费方与回归**　React `Drawer` 根及子路径、嵌套 Drawer 示例和两端视觉推开行为。核对同向、异向、0 位移、嵌套退出及跟手。SSR 不额外访问 DOM。保留双端 Drawer 的焦点、Escape、ARIA/axe 与 E2E 的 Drawer 内 picker 焦点。
- **本地验证**　`pnpm exec vitest run tests/react/Drawer.spec.tsx tests/vue/Drawer.spec.ts tests/core/w9-feedback-layout.spec.ts`。

### O125 React Tour 忽略已解析的 Portal 目标，跨文档步骤和错误层落在应用文档

- **现状**　`packages/react/src/components/Tour.tsx:166,351,515` 仅取隐藏 anchor 并漏传 target。`packages/react/src/utils/overlay.ts:172–194` 已根据 anchor 的 ownerDocument 解析 viewport 目标。
- **实施**　React 两个 Tour 分支沿同端 Modal/Drawer 传入既有 viewport target。可修复 2 条分支（步骤与错误层）在有 provider 与无 provider 两种挂载下共 4 个跨文档组合的挂载。Vue provider 路径由 O035 已有方案处理。
- **收益（实测依据）**　两条渲染路径在各自一个同源 iframe 控制场景复现。错误文档会成为对话框的实际 owner。
- **消费方与回归**　React Tour 根与组件子路径、provider 和嵌套 layer host、加载报错对话框、Tour 的焦点恢复、目标豁免、滚动锁与 ARIA/axe。同文档保留 outlet，SSR/hydration 依现有 Portal。同步验证 `examples/example/{react,vue3}/src/examples/tour/` 中步骤和加载路径。跨文档 Escape 订阅由 O034 验收。
- **本地验证**　`pnpm test:a11y`、`pnpm test:group:feedback`。

### O126 Drawer 取消缩放或卸载时留下指针监听

- **现状**　React `packages/react/src/components/Drawer.tsx:559–582`、Vue `packages/vue/src/components/Drawer.ts:762–786` 都向 window 添加 move 与 up，唯一清理在自己的 up 回调，没有取消或卸载清理。Chromium 固定右侧 Drawer 初始 320 px，分隔条 x=800 按下、x=780 移动至 340 px 并反映在 aria-valuenow。合成 `pointercancel` 后再移动至 x=730，两端仍变为 390 px。
- **实施**　为每个实例保留当前缩放会话的同一个释放函数，正常结束、当前指针取消、关闭或卸载均收口。保留已显示的最后有效宽高和每端现有 clamp，不消费取消后的移动。同一场景在取消或卸载后少 2 个残留监听与后续无效更新。
- **收益（实测依据）**　两端各复现 `pointercancel` 后继续改宽及卸载后两个全局监听仍在。
- **消费方与回归**　Drawer 根与子路径、两端 resizable 示例及分隔条的 aria-valuenow、viewport 上限与键盘调宽。若复用 Core 文档会话，需验证它的 Escape 预防默认行为和选择锁与现行 Drawer 相容。保留无拖动时的 Escape、关闭和焦点，保持 SSR 守卫。
- **本地验证**　`pnpm test:group:feedback`。

### O127 Vue Popover 在关闭或禁用滚动关闭时仍处理每次捕获 scroll

- **现状**　`packages/vue/src/components/Popover.ts:95–101` setup 即安装，回调里再查可见与配置。React `packages/react/src/components/Popover.tsx:100–105` 只在两条件满足时订阅。Chromium 用两端各 32 个实例，20 个关闭且禁用、10 个关闭但启用、2 个打开其中只有 1 个启用。
- **实施**　Vue 随 `closeOnScroll && currentVisible` 的变化协调现有捕获监听，保留 SSR 守卫与卸载时释放。稳定状态 N 个实例中 A 个可见且启用时，单次 scroll 的调用数由 N 次降到 A 次。每次显示或配置变更新增的订阅操作与渲染耗时另行测量。
- **收益（实测依据）**　计数限于 window 捕获 scroll，节省的是入口回调次数。真实滚动速率、布局和帧时未测。
- **消费方与回归**　Vue Popover 根、子路径、AvatarGroup 的 Popover 消费、滚动容器及 provider 内弹层。React 为行为对照。保留受控下 emit 时序、锚定定位的滚动订阅、键盘/焦点、Popover 的 axe 接线与 SSR。现有内外滚动的捕获行为沿用。
- **本地验证**　`pnpm test:group:feedback`、`pnpm test:group:composite`、`pnpm exec vitest run tests/vue/Avatar.spec.ts`。

### O128 两端 Popover 重复用点击渲染验证字符串 title 与 content

- **现状**　`tests/react/Popover.spec.tsx:75–103,167–194`、`tests/vue/Popover.spec.ts:86–126,183–224` 各跑四个场景。带 title 的两次均用默认点击与字符串内容，Rendering 场景断言 title、content 都可见，Props 场景只断言 title。B00 默认模式这两个文件分别 32 case、824.857 ms 与 32 case、772.196 ms，单位为测试文件窗口，见附录原行。
- **实施**　每端保留 Rendering 的 title + content 断言和无 title 的 content 断言，后者使用默认 trigger。显式 click 的开关路径由现有 React `:228`、Vue `:273` 用例维持。删除两个 Props 重复用例后各 30 case。删后覆盖率待复测。
- **收益（估算依据）**　每端 2 个重复场景可收口，合计减少 4 次测试组件装载、4 次 userEvent 点击及对应的等待。尚未测量时长差。
- **消费方与回归**　保留双端自定义 title/content（ReactNode 与 Vue slot）、锚定 Portal、hover/focus/manual、controlled/open 回调、嵌套层、Escape 与点击外部的焦点区别、各自的 axe 调用和独立 a11y 套件。Core 的 token/箭头两项及 E2E 的浏览器行为保持各自原来的验证层。
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/react/Popover.spec.tsx tests/vue/Popover.spec.ts tests/core/popover-utils.spec.ts`、`pnpm test:a11y`、`pnpm test:coverage:report`。

### O129 两端 Drawer 的其他实例开关后，已打开的面板仍显示旧遮罩与推开位置

- **现状**　`packages/core/src/utils/drawer-utils.ts:193–228,240–263` 维护普通数组并在注册、释放时发布变更。React `packages/react/src/components/Drawer.tsx:272–292,440–447,468–478` 与 Vue `packages/vue/src/components/Drawer.ts:295–327,598–608,689–697` 均只保存本实例的 id，未监听其他层变更。上层打开稳定 4 帧后 Core 已返回下层 mask=false、x=-180，实际仍有 2 张，下层 transform 为空。
- **实施**　在双端 Drawer 的浏览器开层生命周期接入现有 `subscribeDrawerLayers`，把其他实例注册、释放接到当前层的刷新，两端各一次通知接线和清理。保留内部栈顺序。React 的快照使用可观察的派生值或更新信号，直接返回同一可变数组无法使其更新。上述序列中遮罩数由 1 → 2 → 0 修为 1 → 1 → 1，且无需更新下层 props。
- **收益（实测依据）**　双端各用两个独立控制的同向 Drawer 复现。上层打开时有两张遮罩且下层未推开，上层关闭后下层可停在旧位置且无可见遮罩。
- **消费方与回归**　两端 Drawer 根、子路径、独立和嵌套示例。校验 mask=false、不同物理边、RTL、受控开关、卸载与 SSR，以及订阅随关闭清理。按 O033 核对滚动锁次数，按 O034、O036 验证 Escape 只关闭顶层且下层焦点恢复。保留 Dialog 角色与 axe。层表未来若按 ownerDocument 隔离，由共享层任务负责。
- **本地验证**　`pnpm exec vitest run tests/react/Drawer.spec.tsx tests/vue/Drawer.spec.ts tests/core/drawer-utils.spec.ts tests/core/w9-feedback-layout.spec.ts`。

### O130 初始打开的 Dropdown 在 Escape 后丢失焦点

- **现状**　C01 用真实键盘在两端分别测过两条路径。设置 `defaultOpen`、聚焦菜单项后按 Escape，菜单关闭且焦点变为 `BODY`。 定位于 `packages/react/src/components/SplitButton.tsx:174–184`、`packages/vue/src/components/SplitButton.ts:223`、`packages/react/src/components/Dropdown.tsx:182–191,219–234`。
- **实施**　仅在 Escape 关闭且焦点来自菜单时，已有焦点记录缺失则回落到当前已连接且可聚焦的触发元素。保留已有记录的优先级和滚动保护。收益以两端各一个焦点结果衡量。
- **收益（实测依据）**　两端 SplitButton 的初始打开路径都能恢复键盘使用者的操作位置，修复目标为两个已复现的失败场景。
- **消费方与回归**　SplitButton、AppShell 经 Tabs、DataExport、WorkflowTimeline 与直接使用的 Dropdown。确认 Tab 的焦点移交、点击外部、悬停重开保护及自定义触发元素继续按原路径处理。
- **本地验证**　`pnpm test:group:navigation`、`pnpm exec playwright test e2e/picker-focus.spec.ts`。

### O131 合并 Dropdown 重复验证默认关闭与禁用点击的用例

- **现状**　React `tests/react/Dropdown.spec.tsx:113–126` 在默认 click 模式只断言没有菜单节点，`:91–111` 已作同一断言并继续验证 ArrowDown、Escape 与焦点。`:398–413` 和 `:164–181` 都渲染禁用的 click Dropdown 并点击触发按钮，后者还断言原生 disabled。C17 定向运行中这三个用例的 1.066、1.053、0.990 ms。
- **实施**　React 删独立默认关闭与重复禁用用例，Vue 把菜单容器缺失断言并入首次渲染用例。两端合计 87 个 Dropdown 用例中净减 3 个。同步删重复用例内的闲置变量即可。
- **收益（实测依据）**　可减少 3 个重复入口用例。当前定向 Vitest JSON 的三个用例 duration 合计约 3.11 ms，为单次用例窗口。改后总耗时和删后覆盖率待复测。
- **消费方与回归**　保留双端真正 hover、焦点回归、禁用项、a11y、Tab、portal、SSR 相关用例，以及 ContextMenu 和 Core 测试。Vue ContextMenu 当前逐文件 branches 66.50%、lines 80.33%，本建议不从该文件移除覆盖。见 `BASELINE.md:5021,5799`。
- **本地验证**　`pnpm exec vitest run tests/react/Dropdown.spec.tsx tests/vue/Dropdown.spec.ts`、`pnpm test:coverage:report`、`pnpm test:a11y`。

### O132 Vue ContextMenu 配置式子菜单悬停展开后方向键无法进入

- **现状**　Chromium 149.0.7827.55，macOS arm64，Node 25.5.0。以 3 个根项、1 个子项的 `items` 打开菜单，悬停 Tools 展开，聚焦 Tools，再用实际 ArrowRight（LTR）或 ArrowLeft（RTL），焦点在两种方向都留在 Tools。 定位于 `packages/vue/src/components/ContextMenu.ts:547–560,573–620`、`packages/react/src/components/popup-menu-items.tsx:133–145`。
- **实施**　Vue 配置式分支在面板已挂载时直接聚焦该层第一个可用项，首次挂载继续由 nextTick 路径处理。消费请求时校验当前分支 key，覆盖两个实测失败路径。 复核补充（2026-12-10）：两端事件顺序差异已定位到源码行，是否统一由用户决定，未定前不改事件顺序。
- **收益（实测依据）**　恢复配置式子菜单从指针切换到键盘的两个方向场景，LTR 与 RTL 各一。
- **消费方与回归**　Vue ContextMenu 的 `items` 用户、组合条目以及嵌套和 RTL Demo。保留同层只开一个配置式分支、禁用项不可进入、关闭子菜单归还触发项焦点。两端声明式子菜单及关闭机制各自验收。
- **本地验证**　`pnpm exec vitest run tests/vue/ContextMenu.spec.ts tests/react/ContextMenu.spec.tsx`、`pnpm exec playwright test e2e/context-menu.spec.ts`。

### O133 iframe 内触发的 ContextMenu 关闭后将焦点归还 iframe 元素

- **现状**　双端应用根和 ConfigProvider 在文档 A，使用 React Portal / Vue Teleport 将触发元素渲染进同源 iframe 文档 B。无近端 host 时菜单按约定挂回 A。关闭后 B 的 activeElement 为 BODY。核对 `packages/react/src/components/ContextMenu.tsx:451,460` 与 `packages/vue/src/components/ContextMenu.ts:806,820`。
- **实施**　记录打开前的活动元素时把当前触发元素的 `ownerDocument` 传给现有 `captureActiveElement`。根组件挂载后才能取得跨文档触发 ref，Vue 初始打开的 immediate watcher 要核对这一时序。沿用原有关闭和还焦点路径。两端共恢复 2 条已确认的跨文档根关闭路径。
- **收益（实测依据）**　恢复两个框架从同源 iframe 打开并关闭根菜单时的原触发焦点。
- **消费方与回归**　两端 ContextMenu 的右击、Shift+F10、初始或受控打开、焦点原本在其它控件的情况，以及组合 ContextMenuSub 的两级关闭。使用 ownerDocument 的同时保留 SSR 短路和对原有焦点元素的优先级。
- **本地验证**　`pnpm exec vitest run tests/react/ContextMenu.spec.tsx tests/vue/ContextMenu.spec.ts`、`pnpm exec playwright test e2e/context-menu.spec.ts`。

### O134 配置式菜单的按字母查找跨越已展开的菜单层级

- **现状**　在 Chromium 149.0.7827.55 中将 `portal=false`，菜单数据为 Alpha、Tools（子项 Zebra）、Omega。两端 Dropdown 和 ContextMenu 用方向键展开 Tools 后，把焦点移回父层 Alpha 并真实键入 `z`，4 个组合都跳到 Zebra。把焦点放在 Zebra 并输入 `a`，4 个组合都跳回父层 Alpha。 定位于 `packages/react/src/components/popup-menu-items.tsx:36–62`、`packages/vue/src/components/Dropdown.ts:512–550`、`packages/vue/src/components/ContextMenu.ts:631–643,858–879`。
- **实施**　查找使用与方向键相同的本层可用项集合，复用 `packages/core/src/utils/focus-utils.ts:171–189` 的 `getMenuItems`，按照事件所属的最近菜单处理。Vue ContextMenu 的配置式子层接入同一查找，父层遇到子菜单事件时跳过本层查找，保留应用自己的冒泡监听。共消除 8 次实测的跨层焦点移动。
- **收益（实测依据）**　消除 4 个组件与框架组合中从父层跳进子层和从子层跳回父层的 8 条焦点路径。
- **消费方与回归**　两端 Dropdown、ContextMenu 的配置式子菜单，Vue 已有声明式查找和 React 浮层子菜单。保留方向键、Home/End、Space/Enter 单多选、禁用项、可编辑控件、RTL 和浮层键盘接线。确保 Vue `tests/vue/Dropdown.spec.ts:515–539` 的外层按键消费继续可观察。 复核补充（2026-12-11）：`tests/vue/Dropdown.spec.ts:515–539` 这条用例在当前检出有计时性间歇失败，`pnpm exec vitest run tests/vue/Dropdown.spec.ts` 单独重跑 16 次失败 6 次，每次只有这一条，失败时按 End 后焦点停在 First。原因在 Vue 3.5.39 的事件包装函数 `createInvoker`（`@vue/runtime-dom/dist/runtime-dom.cjs.js:672–678`）。事件先到菜单项自身的 `onKeydown` 时写入 `e._vts = Date.now()`，之后的 Vue 监听在 `e._vts <= invoker.attached` 时直接返回。用例挂载后同步派发按键，按键与监听挂载落在同一毫秒时，包装层的 `handleMenuKeyDown`（`packages/vue/src/components/Dropdown.ts:710`）和根元素透传的应用监听（`packages/vue/src/components/Dropdown.ts:731–745`）都被跳过。只读探针里挂载后同步按键 540 轮失败 3 轮，失败轮次的时间戳都不晚于监听挂载时间，`defaultPrevented` 为 false，根元素的处理函数未被调用。通过的 537 轮都晚于挂载时间，处理函数都被调用。等到下一毫秒再按键的 270 轮全部通过。实现本任务前先单独重跑该文件。这条用例失败时，在挂载后等到下一毫秒再派发按键，通过即为此计时问题，仍然失败才是回归。
- **本地验证**　`pnpm exec playwright test e2e/context-menu.spec.ts`、`pnpm test:group:navigation`。

### O135 大菜单每次方向键导航都预读全部 typeahead 标签

- **现状**　`packages/react/src/components/popup-menu-items.tsx:36–49`、`packages/vue/src/components/ContextMenu.ts:858–872`、`packages/vue/src/components/Dropdown.ts:512–542` 先查 DOM、读取所有文本及禁用状态，再在 `packages/core/src/utils/typeahead-highlight.ts:29–32` 拒绝非打印键。Chromium 149.0.7827.55 在同一实际组件 DOM 上分别放 50/500 个同层选项，用浏览器内同步分派 ArrowDown。500 项每键读数 500 对 0，四组配对差中位数 0.058、0.058、0.067、0.067 ms，MAD 0–0.008 ms。
- **实施**　在三个 renderer 查节点前先判断 `isTypeaheadCharacter(event.key)`，非候选键继续交由既有方向键、关闭和选中 handler。当前契约用纯键值判断，修复时保持同一修饰键语义。测量边界只含同步事件处理和聚焦，不含菜单创建、定位、绘制或网络。
- **收益（估算依据）**　四个组件与框架组合每次 ArrowDown 预读 50 或 500 个标签。500 项时内存对照每键的配对差中位数为 0.058–0.067 ms，实际发布与页面帧率收益待测。
- **消费方与回归**　两端 Dropdown、ContextMenu，特别是 Vue 组合菜单、React 的共享列表。保护方向键、Home/End、Escape、Tab、Space/Enter、输入法使用和可打印键结果。保留 `focus-utils.ts:119–126` 的条件和现有键路由。
- **本地验证**　`pnpm test:group:navigation`。

### O137 iframe 内右击时 ContextMenu 忽略触发文档的视口偏移

- **现状**　Chromium 149.0.7827.55，两端使用现成 Sandbox CSS、默认 placement 和 offset。对 iframe B 内触发按钮真实右击，B 的事件坐标为 (400,12)，B 视口相对于 A 的原点为 (0,24)。B 无近端 host 时面板落在 A，两个框架都写入 x=400、y=12 px，而在 A 的正确点是 (400,36)。 定位于 `packages/react/src/components/ContextMenu.tsx:419–426,485–490`、`packages/vue/src/components/ContextMenu.ts:787–792,843–853`、`packages/core/src/utils/context-menu-utils.ts:66–83,157–162`。
- **实施**　在计算浮层位置之前，给现有虚拟参考同步触发节点所属文档的 contextElement，交现有定位库换算 iframe 坐标，不手写固定偏移。已测的两端场景各少 24 px 坐标误差。
- **收益（实测依据）**　两端在触发与面板跨文档时都可恢复菜单相对鼠标的位置。探针夹具的误差为 24 CSS px，实际误差随 iframe 位置变化。
- **消费方与回归**　React 和 Vue ContextMenu 的右击、Shift+F10、外部 open、SSR 与默认定位，尤其是嵌套同源、滚动、原点非零和 transform。保留同文档坐标、近端 host、碰撞避让和重新右击移动点。
- **本地验证**　`pnpm exec playwright test e2e/context-menu.spec.ts`、`pnpm exec vitest run tests/react/ContextMenu.spec.tsx tests/vue/ContextMenu.spec.ts`。

### O138 方向键移动后更新选中项会让 Vue Menu 产生两个 Tab 停靠点

- **现状**　同一 Chromium 夹具，inline 菜单 Alpha、Beta、Gamma，受控 `selectedKeys=['alpha']`。真实 Tab 进入 Alpha，ArrowDown 把焦点移动到 Beta，双端 tabindex 均为 `[-1,0,-1]`。 定位于 `packages/vue/src/components/Menu.ts:372–381,592–634,675–692`、`packages/core/src/utils/menu-utils.ts:809–838`、`packages/react/src/components/Menu/state.ts:154–168`。
- **实施**　先让 Vue 根层用一个响应式活动 key 作为 tabindex 的来源。方向键、Home/End、字母匹配在现有 DOM 候选集确定目标后写该 key，复用 `resolveMenuTabStopKey` 的 `current`，只在目标删除或禁用时回退到选中或首个可用项。根层同一次动作由渲染更新 tabindex。子层的独立停靠、portal 和首次进入焦点用现有键路由验收，再决定是否同批迁移。夹具少 1 个错误的 Tab 停靠点。
- **收益（实测依据）**　恢复根菜单单停靠点，复入后只需一次 Tab 即可离开。
- **消费方与回归**　根级项和 SubMenu 标题都消费 Menu context。覆盖数字与字符串键、组合 children、禁用、过滤重排、内联子层与 popup 的 Home/End、RTL、Escape 还原。保留键盘焦点与选中键的独立语义、SSR 初始停靠。
- **本地验证**　`pnpm test:group:navigation`、`TIGER_A11Y=1 pnpm exec vitest run tests/react/Menu.spec.tsx tests/vue/Menu.spec.ts`。

### O139 两端 Menu 与 NavigationMenu 把带 Ctrl、Alt 或 Meta 的字符当作字母导航

- **现状**　同一 Chromium 探针以 Alpha、Beta 为候选，从 Alpha 实际用 Playwright 键盘输入。两端 Menu 项、NavigationMenu 顶栏 Link 和 Trigger 都在 Control+b、Alt+b、Meta+b 后把焦点移到 Beta，页面末端的 keydown 监听观察到 `defaultPrevented=true` 与对应修饰位。六组的 `b` 和 Shift+B 对照正常匹配 Beta，共 30 个样本。 定位于 `packages/core/src/utils/focus-utils.ts:119–126`、`packages/react/src/components/Menu/menu-item.tsx:87–104`、`packages/vue/src/components/Menu.ts:596–607`。
- **实施**　在四个组件文件的 typeahead 入口以现有 `isTypeaheadCharacter(event.key, event)` 守住候选查询。React Link/Trigger 可复用同一内部判断。继续由当前路径处理方向键、Enter、Space 和 Escape。组合键保持焦点且不提前消费，普通字母和 Shift 仍做不区分大小写的前缀匹配。匹配器无需改变签名。
- **收益（实测依据）**　六种组件与框架组合各恢复三种组合键，共 18 条焦点和事件路径。
- **消费方与回归**　Menu 叶项与 NavigationMenu 顶栏链接和触发器，两个框架的调用方自定义 keydown、禁用和 ARIA 路由。复查使用 AltGraph 的布局和输入法以免误判带修饰位的实际文本输入。弹出菜单与 Tree 共用 matcher，分别用 O134 的分层菜单和 O181 的树行验证按字母导航。
- **本地验证**　`pnpm test:group:navigation`。

### O140 同一次键盘打开切换 mega 时，React NavigationMenu 按上一个模式聚焦

- **现状**　Vue 的 `mega` ref 声明在 `packages/vue/src/components/NavigationMenu.ts:759`，render 从 :838 开始，在 :841 写入。:777–780 的 nextTick 回调读取最新 `mega.value`。
- **实施**　React 保持打开时的聚焦请求，在实际面板的 mode 提交后从该次已提交的值选焦点原语。最小试作可让回调读取 layout effect 同步的模式 ref，并在消费时确认面板仍属于当前 item。复用 `focusFirstNavigationMenuPanelItem` 的普通菜单与自然 tab 顺序，恢复样本 2/2。
- **收益（实测依据）**　修复同一提交中切换面板形态时的两条焦点路径。
- **消费方与回归**　React NavigationMenuItem、Trigger、Content，联动 `onValueChange` 或受控 `value`，以及接入 viewport、portal 或多级焦点的消费者。保留相同 item 已打开时再次按 ArrowDown 聚焦、晚挂载回退、Escape 还原、非 mega 的 menuitem 语义。Vue 不需要额外 ref。
- **本地验证**　`pnpm test:group:navigation`、`TIGER_A11Y=1 pnpm exec vitest run tests/react/NavigationMenu.spec.tsx tests/vue/NavigationMenu.spec.ts`。

### O141 合并 React NavigationMenu 指示条的两次相同挂载

- **现状**　`tests/react/NavigationMenu.spec.tsx:308–321,323–352` 用相同 props、List、Item、Trigger 和 `current="products"` 分别挂载。第一例只断言一次 indicator 的定位、高度和主题类名，第二例取得同一 DOM，断言 resize 前后的 start 和 size。
- **实施**　在 :323 的首次挂载后、替换 DOMRect 前保留 :320 的 class 断言，复用后续同一指示条节点。React NavigationMenu 文件从当前 40 例减至 39 例，省 1 次挂载和清理。
- **收益（实测依据）**　合并 1 个用例，保留样式和几何的全部 5 个断言。当前单独样式用例的用例内计时普通模式 0.894 ms、axe 模式 0.847 ms。删后总耗时和删后覆盖率待复测。
- **消费方与回归**　保留 :283–306 的数值 1 与字符串 "1" 的查找、:323–352 两个尺寸与 resize 步骤、Vue 对应指示条 spec 和两端键盘、ARIA 与 axe 用例。按原覆盖率表头核对 `BASELINE.md:5021,5649`。React `Menu/submenu.tsx` 当前为 statements 140/195（71.79%）、functions 21/29（72.41%）、branches 139/182（76.37%）、lines 131/174（75.28%），这次合并范围限于另一个组件的指示条。
- **本地验证**　`pnpm exec vitest run tests/react/NavigationMenu.spec.tsx`、`pnpm test:coverage:report`、`TIGER_A11Y=1 pnpm exec vitest run tests/react/NavigationMenu.spec.tsx`。

### O142 键值含引号时菜单失去焦点或主导航指示条渲染失败

- **现状**　Chromium 对照把两项 Menu 的 Beta 键设为 `team"blue`。ArrowDown 后 Vue 将焦点与 tabindex 一起移到 Beta。 定位于 `packages/react/src/components/Menu/menu-item.tsx:116–127`、`packages/react/src/components/NavigationMenu.tsx:792–827`、`packages/vue/src/components/NavigationMenu.ts:81–90,916–927`。
- **实施**　用常量属性选择器收集元素，再以 `getAttribute` 与现有类型标识比较。React Menu 已收集同层可用按钮，直接在同一集合找目标。NavigationMenu 指示条测量和订阅共用各自组件文件的查找，保持原有可见范围及匹配规则。夹具中焦点与 tabindex 一致，两个指示条恢复。
- **收益（实测依据）**　恢复 React Menu 的方向键聚焦和两端 NavigationMenu 的指示条，共 3 条已失败路径。
- **消费方与回归**　受影响的是 React Menu 项和 SubMenu 标题的键盘路径、两端 NavigationMenuList 的 current 指示条、配置式与组合式消费方。保留数字 1 与字符串 "1" 的区别、禁用选择、嵌套范围、RTL 几何、portal 和 SSR 初始渲染。相关公开类型、选中值和回调原样通过。
- **本地验证**　`pnpm test:group:navigation`、`TIGER_A11Y=1 pnpm exec vitest run tests/react/Menu.spec.tsx tests/vue/Menu.spec.ts tests/react/NavigationMenu.spec.tsx tests/vue/NavigationMenu.spec.ts`。

### O143 大菜单搜索反复扫描用户已展开的键

- **现状**　`packages/core/src/utils/menu-controller.ts:89–101` 已为上一次查询打开键建集合，随后对每个新查询祖先用 `isKeyOpen` 扫描全部用户打开键，比较使用 `menuKeyId`。见 `packages/core/src/utils/menu-utils.ts:313–315,341–355`。每批调用数 5 键 3,000 次、50 键 1,500 次、500 键 220 次、2,000 键 24 次。
- **实施**　在现有 `userKeys` 上用 `menuKeyId` 建一次 Set，只用于过滤新增搜索打开键。保留两个输出数组原顺序、`openKeys` 去重位置，以及新增项重复出现时 `searchExpandKeys` 的返回契约。500 与 2,000 键小试作的耗时差值只估计这一处计算。
- **收益（估算依据）**　纯计算试作在 500 个用户展开键和 500 个查询祖先键时中位数由 1.301 ms 降至 0.077 ms，每次少约 1.224 ms。页面的输入延迟和帧时间待测。
- **消费方与回归**　两端 Menu 的程序控制打开、搜索清空与用户一直打开的分支，尤其数字键与字符串键并用。额外分配一个与用户打开键数量成比例的集合。小菜单的耗时两组区间重叠。公开 helper 的行为由保持原始输入输出的对照检查。
- **本地验证**　`pnpm exec vitest run tests/core/menu-controller.spec.ts tests/react/Menu.spec.tsx tests/vue/Menu.spec.ts`。

### O144 双端 Breadcrumb 菜单关闭时仍重复计算折叠索引

- **现状**　React `packages/react/src/components/Breadcrumb.tsx:262–263,292–300` 和 Vue `packages/vue/src/components/Breadcrumb.ts:305–309,334–345` 先求渲染槽，再无条件求一次 `collapsed`，只有展开菜单才消费后者。设置 `maxItems` 后，`packages/core/src/utils/breadcrumb-utils.ts:126–150` 已为渲染槽调用过 `getBreadcrumbCollapsedItems`。
- **实施**　把两端第二次分组推迟到展开分支，并将 Core 全量索引构造移进直接返回分支。以 100 项、`maxItems=4` 且菜单关闭为可复现输入，分组调用从 2 次降到 1 次，源码推导可省两次各 100 个元素的全量索引填充和一次 99 步分组循环。100 项且省略 `maxItems` 时少填充 100 个索引。保留公开 helper 签名和菜单开放时的内容。
- **收益（估算依据）**　常规关闭状态每次渲染可少一次分组计算。以源码循环次数计，尚无页面毫秒收益。
- **消费方与回归**　两端 Breadcrumb/BreadcrumbItem 的根、子路径和 AppShell 消费方。保留首尾、分隔符、键盘打开、Escape 回焦、折叠项链接的 href/target/rel、受控 props 更新和 SSR 的初始关闭标记。现有 Breadcrumb spec、axe 和两端 breadcrumb 示例是对应入口，公开 API 和生成器无需迁移。
- **本地验证**　`pnpm exec vitest run tests/core/breadcrumb-utils.spec.ts tests/react/Breadcrumb.spec.tsx tests/vue/Breadcrumb.spec.ts`、`TIGER_A11Y=1 pnpm exec vitest run tests/react/Breadcrumb.spec.tsx tests/vue/Breadcrumb.spec.ts`。

### O145 React 可关闭标签把可聚焦的关闭按钮嵌入 role=tab

- **现状**　React `packages/react/src/components/Tabs.tsx:206–248` 把原生 `button` 放进 `role="tab"` 内，未对按钮写 `disabled` 或 `tabIndex`。关闭回调在 `:198–199` 遇到禁用项立即返回。
- **实施**　让 React 真正的关闭按钮成为标签的兄弟控件，并沿用其布局、可访问名与关闭回调，禁用项不提供可聚焦的关闭入口。保留标签上的 Delete/Backspace、关闭焦点交接和独立命名按钮。以上述 fixture 验收 2 个 axe 违规节点降至 0，核对原来可用的关闭动作仍可聚焦和调用。
- **收益（实测依据）**　两项可关闭标签均触发 axe 的 `nested-interactive`，其中一项已标记 `aria-disabled`，其关闭按钮仍能成为焦点目标。
- **消费方与回归**　React 根和 Tabs/TabPane 子路径、可编辑 Tabs Demo、AppShell/NotificationCenter 的非可编辑场景、Tailwind 卡片/纵向标签布局及隐藏项的可见性。更新将按钮位置写死的断言，保留 `onEdit`、无障碍名称、焦点回到下一项和关闭不激活该项的行为测试。验证 SSR 同样输出合法结构，现有 props、事件和公开导出不需迁移。
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/react/Tabs.spec.tsx tests/vue/Tabs.spec.ts`。

### O146 Tabs 重复验证懒挂载首帧，Collapse 同级展开用例保留空用的帧调度器

- **现状**　`tests/react/Tabs.spec.tsx:1020–1034,1036–1058` 与 `tests/vue/Tabs.spec.ts:923–936,938–963` 在各自端共享非受控 `defaultActiveKey="1"` 与 `lazy` 的相同两项输入，较长用例已在首次点击前断言第二项内容未挂载。两份 Collapse spec 的 `:12–33` 是相同 scheduler，React 从未调用，Vue 在 `tests/vue/Collapse.spec.ts:663–685` 只 stub，从未 flush。
- **实施**　删 React Tabs `:1020` 与 Vue Tabs `:923` 的独立用例，把首项已挂载的断言并入各自 `:1036` 与 `:938` 的访问序列。保留用例依次捕获首项丢失、未访问项过早挂载、访问后不挂载和切走后被提前卸载。React Tabs `:817` 的受控、按角色断言单独保留，`:835` 保留省略 lazy 的相反默认。删 Collapse 两份 spec 的 scheduler、对应的 `afterEach` 和 Vue stub，保留 `tests/react/Collapse.spec.tsx:612` 与 `tests/vue/Collapse.spec.ts:663` 的两次真实点击和首项仍展开断言。B00 的文件窗口与定向复测见报告末节。
- **收益（估算依据）**　双端 Tabs 各少一次相同夹具的独立挂载，合计 2 个 case。双端 Collapse 清掉 44 行重复 helper、本地清理钩子和 Vue 的 3 行空用替身，保留原行为用例。
- **消费方与回归**　保留双端 Tabs/TabPane 与 Collapse/CollapsePanel 的受控、销毁、原生焦点、键盘、ARIA 和 axe 入口，保留 Core transition controller 的独立 API 测试直至公开面决定。保持示例、类型、SSR 和发布路径。React 已知 axe 失败归 O145。
- **本地验证**　`pnpm exec vitest run tests/react/Tabs.spec.tsx tests/vue/Tabs.spec.ts tests/react/Collapse.spec.tsx tests/vue/Collapse.spec.ts`、`pnpm test:coverage:report`、`TIGER_A11Y=1 pnpm exec vitest run tests/react/Tabs.spec.tsx tests/vue/Tabs.spec.ts`。

### O147 Vue Tabs 在尺寸稳定的根节点更新中逐项重复读几何

- **现状**　Vue `packages/vue/src/components/Tabs.ts:473–509,525–551` 在 `onUpdated` 和 ResizeObserver 回调都读每项 rect、轴向 gap 和 scrollport 尺寸。React `packages/react/src/components/Tabs.tsx:425–482` 也逐项读，但更新 effect 跟随 `tabItems`、活动键和轴的依赖。在 Chromium 149.0.7827.55（arm64）中，`perf` 固定 `type=pills`，20/100 项，容器分别为 2,020/10,020 px，稳定后逐帧切换两个无对应 CSS 规则的根节点 className。
- **实施**　保留 Vue 的 `onUpdated(focusPendingTab)`。将溢出测量交给已存在的尺寸观察与必要的更新触发，先核对新旧标签节点集合并更新观察，活跃键、轴和不具备 `ResizeObserver` 时仍保留测量路径。上面的对照只去掉钩子，用于度量开销，不能直接作为改动。该 fixture 的验收收益是从每次读 20/100 个 rect 降至 0，耗时待同机前后证实。
- **收益（实测依据）**　固定尺寸的 100 项、10 次根节点 className 更新触发 1,000 次标签 `getBoundingClientRect`，内存对照降至 0。该输入未测得布局计数、帧或耗时改善。
- **消费方与回归**　Vue 的 Tabs/TabPane 根、子路径及 AppShell、水平和垂直标签。已隐藏项无法直接测真实新尺寸，增删、重排、字体、标签变化、活动项留在可见集、无 ResizeObserver 和首次 hydration 都要验证。保留焦点与指示条，相关 CSS 与公开 API 维持现有契约。
- **本地验证**　`pnpm exec vitest run tests/vue/Tabs.spec.ts tests/core/tabs-utils.spec.ts`。

### O148 Tabs 溢出把数字键与同文本字符串键合并

- **现状**　`packages/core/src/utils/tabs-utils.ts:136–156,536–547` 中，`isKeyActive` 用 `formatTabKey` 区分 `1` 与 `'1'`，溢出保留与集合去重改用 `String`。React `packages/react/src/components/Tabs.tsx:369–377,428–442,457–461` 使用带类型的渲染键和结果比较，但尺寸缓存用 `String`。Chromium 把 100 px 的数字 `1`、144 px 的字符串 `'1'` 和第三项放进 150 px 容器，分别从外部激活两种键，双端均显示头两项，More 只列第三项，scrollWidth 244 px，scrollport 为 React 113 px、Vue 91 px。
- **实施**　测量缓存、内部溢出入参和结果比较、Vue vnode 键统一使用 `formatTabKey`。在组件接线层把已有的带类型 DOM 键传给 `resolveTabListOverflow`，输出还原为原类型后供 More 与激活使用。对于上述重复文本但不同类型的两项，窄容器只保留正确的活动项，另一项可从 More 访问。宽容器重排后保留活动面板 DOM 和输入焦点。
- **收益（实测依据）**　双端在窄容器中把两张独立标签同时保留在 scrollport，并从 More 丢掉其中一张。Vue 重排同名异类型键的面板时还发生失焦与输入值重置。
- **消费方与回归**　两端 Tabs/TabPane 及使用控制键的 AppShell，SSR id、lazy 面板、overflow 缓存、关闭/重排新旧键。相同类型同键仍视为重复。保护纯数字与纯字符串集合、带冒号或空格的键、活动项保留和禁用项的默认选择。无需更新生成器。
- **本地验证**　`pnpm exec vitest run tests/core/tabs-utils.spec.ts tests/react/Tabs.spec.tsx tests/vue/Tabs.spec.ts`。

### O149 More 挤占测量口使 Tabs 扩宽后仍保留溢出

- **现状**　Core `packages/core/src/utils/tabs-utils.ts:517–525,551–575` 指定 `resolveTabListOverflow` 的默认 `moreSize=0`，因为 More 位于测量口外。React `packages/react/src/components/Tabs.tsx:447–455,609–643` 和 Vue `packages/vue/src/components/Tabs.ts:495–503,716–741` 以 `tablist.clientWidth` 测量，More 与 tablist 为同一 flex 导航内的兄弟。Chromium 固定四项各 100 px。
- **实施**　区分无 More 的候选容量与已显示 More 的剩余容量。用稳定的导航轴尺寸扣除新增等永久控件与间距判断是否全放得下，只有仍溢出时使用 More 占据空间后的 scrollport 给各项分配容量。保留当前公开 `moreSize` 的用法。直接给已扣过 More 的 scrollport 再扣一次会加大回滞。405 px 的收窄后结果应与首次渲染一致。
- **收益（实测依据）**　相同外宽的可见标签取决于是否经历过窄容器，单个 fixture 中恢复应显示的 1 项并移除多余的 More。
- **消费方与回归**　双端 Tabs、TabPane 与 AppShell，More 文案宽度、右到左、纵向列表、可编辑新增按钮和 `tabBarExtraContent`。保留活动项优先和键盘通道，SSR 初始标记、无尺寸时和水合后分别核对。受影响的 CSS 例子包括垂直 tabs 和 EditableTabsDemo。
- **本地验证**　`pnpm exec vitest run tests/core/tabs-utils.spec.ts tests/react/Tabs.spec.tsx tests/vue/Tabs.spec.ts`。

### O150 Tabs 从 More 选中标签后焦点留在触发器

- **现状**　React `packages/react/src/components/Tabs.tsx:493–513,632–642`、Vue `packages/vue/src/components/Tabs.ts:439–470,728–737` 从 More 选择只调用 `handleTabClick`。Chromium 里，四项在 270 px 容器中把 Gamma 和 Delta 收到 More。
- **实施**　被选有效项落为当前且已显示时，复用已有待聚焦路径，把焦点交给该标签，协调 Dropdown 的关闭回焦时序。Escape 仍把焦点送回 More，受控父层拒绝换键或目标不存在时保留 More。两端都可以在选中后直接按方向键继续操作 tablist。
- **收益（实测依据）**　两端选中有效项后，焦点仍在 More，方向键无法继续操作当前标签。
- **消费方与回归**　两端 Tabs/TabPane、Dropdown、AppShell 和带溢出的可编辑 Tabs。验证受控同步、异步接受及拒绝、只剩一项溢出、选中后 More 移除，以及 SSR 与菜单回焦竞态。事件语义保持现状。
- **本地验证**　`pnpm exec vitest run tests/react/Tabs.spec.tsx tests/vue/Tabs.spec.ts tests/react/Dropdown.spec.tsx tests/vue/Dropdown.spec.ts`、`TIGER_A11Y=1 pnpm exec vitest run tests/react/Tabs.spec.tsx tests/vue/Tabs.spec.ts`。

### O151 Tabs 把带 Ctrl、Alt、Meta 的导航键当作普通切换

- **现状**　React `packages/react/src/components/Tabs.tsx:147–190` 和 Vue `packages/vue/src/components/Tabs.ts:210–257` 只将 `event.key`、方向与轴传给 `getTabKeyboardDelta`，命中后直接 `preventDefault`。Chromium 中 Ctrl+End 从 Alpha 移到并激活 Delta，Alt+Left 从 Beta 到 Alpha，Meta+Right 从 Beta 到 Gamma，三种都发 click/change。
- **实施**　在两端导航键分支接受 delta 前跳过 Ctrl、Alt、Meta。把 Vue `:257` 的 `activation !== 'manual'` 交给 React 已调用的 `tabActivationSelectsOnArrow`，保留箭头移动与手动激活的区别。以两个端各三个组合为基线，预期 6 次误切和默认事件拦截清零。 复核补充（2026-12-10）：Vue Steps 四个交互 spec 只监听 `onUpdate:current`，实现时在原用例里补 `change` 断言。
- **收益（实测依据）**　Chromium 中两端各三个有修饰键的导航输入都会误切活动项，并标为 `defaultPrevented`。
- **消费方与回归**　两端 Tabs/TabPane、AppShell、`activation="manual"`、纵向和 RTL、已有 Delete/Backspace 及 Enter/Space 入口。保留现有 `CSS.escape` 焦点定位与可见非禁用项的环绕，SSR 无事件路径。无需更新生成器。
- **本地验证**　`pnpm exec vitest run tests/core/tabs-utils.spec.ts tests/react/Tabs.spec.tsx tests/vue/Tabs.spec.ts`。

### O152 Pagination 默认省略号仍枚举所有隐藏页

- **现状**　React `packages/react/src/components/Pagination.tsx:336–373` 和 Vue `packages/vue/src/components/Pagination.ts:546–589` 都在 `ellipsisJump` 分支前调用 `paginationEllipsisPages`。该函数在 `packages/core/src/utils/pagination-utils.ts:349–363` 递增遍历区间，每个页做一次 `includes`。用 B00 Core 根 ESM，Node v25.5.0 arm64，100/1,000/10,000 页取中点，各五轮，每轮分别 300/150/20 次，两段隐藏页枚举中位数为 0.0017/0.0434/3.3365 ms。
- **实施**　两端仅在开启 `ellipsisJump` 后求隐藏页。React 传外层 `forEach` 的 tokens，含两个省略号时分组计算从 3 次变 1 次。可进一步在现有 Core helper 里只与上一个结果比较：遍历页数递增，夹紧结果单调，重复只能相邻。公开数组值、顺序和独立引用保持。对 10,000 页默认模式，预期每次少建两段数组且少做约 2,496 万次元素比较。开启时由平方级变逐项比较，仍保留读屏所用隐藏页文字。
- **收益（实测依据）**　总页数 10,000、当前第 5,000 页时，双端非 simple 渲染都构造 9,993 个隐藏页序号。仅两次函数调用在 Node Core ESM 的中位数合计 3.337 ms。关闭 `ellipsisJump` 时没有消费这些序号。
- **消费方与回归**　双端 Pagination 和内置 Table、List 分页，0 页、紧邻首尾、`showLessItems`、simple、`ellipsisJump` 的输入和 sr-only 内容，以及 SSR 大数据量。保留异常数值的钳制、页按钮顺序和本地化文案，无需更新公开声明或生成器。
- **本地验证**　`pnpm exec vitest run tests/core/pagination-utils.spec.ts tests/react/Pagination.spec.tsx tests/vue/Pagination.spec.ts`。

### O153 Vue Pagination 常规模式缺少随页码更新的实时状态

- **现状**　React `packages/react/src/components/Pagination.tsx:467–485` 输出一个 `sr-only`、`aria-live="polite"` 的 `<span>`，调用 `formatPaginationPageIndicator`。Vue `packages/vue/src/components/Pagination.ts:528–545,699–709` 只在 simple 分支渲染可见指示文本，常规 nav 无相同节点。
- **实施**　Vue 常规 nav 增加一个与 React 同口径、由 `labels.pageIndicatorText` 与当前页、总页、locale 生成的礼貌状态节点。按每个已显示的非 simple 分页一条验收，并检查改变页码后它随同更新。simple 模式继续用已有可见状态。无需新增文案或 prop。
- **收益（实测依据）**　React 非 simple 的页面状态会更新 aria-live 文本，Vue 对应的可访问树输入缺一条状态。未用真实读屏器验证播报。
- **消费方与回归**　Vue Pagination 根、子路径和内置 List/Table、现有中文和 RTL locale、labels 覆盖与 SSR。验证初始水合以及 `disabled`、`hideOnSinglePage` 和 simple，避免同一个组件重复声明状态。实际屏幕阅读器的播报次数需另做人工核对。
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/react/Pagination.spec.tsx tests/vue/Pagination.spec.ts`。

### O154 Breadcrumb 折叠项丢失标记内容的名称与当前页语义

- **现状**　React `packages/react/src/components/Breadcrumb.tsx:107–155,299–333` 和 Vue `packages/vue/src/components/Breadcrumb.ts:125–164,344–398` 的可见项正常渲染 children/slot，显式 `current` 生成 `aria-current="page"`。折叠路径把内容投影成纯标量，React 只取直接字符串/数字，Vue 的 slot 返回单个 VNode 时也走回退。
- **实施**　组装折叠菜单项时沿用实际可见内容的文本或可渲染节点，显式 current 跟随同一条记录维护 `aria-current`。保留无内容时的 href 回退。上述 4 项夹具中，每端恢复一项名称和当前页标记。是否把折叠 current 的原生链接也变为惰性，另核对真实消费行为后决定。
- **收益（实测依据）**　两端各复现一项可访问名退回到 URL，一项显式当前页在折叠后无 `aria-current`。
- **消费方与回归**　双端 Breadcrumb/BreadcrumbItem 与 AppShell。图标、数字 children、多节点 slots、空项回退、href/target/rel、链接 safe address、普通回调、菜单按键和 SSR。保持现有 links 语义，回归聚焦预期限定显式 current 所在节点。
- **本地验证**　`pnpm exec vitest run tests/core/breadcrumb-utils.spec.ts tests/react/Breadcrumb.spec.tsx tests/vue/Breadcrumb.spec.ts`、`TIGER_A11Y=1 pnpm exec vitest run tests/react/Breadcrumb.spec.tsx tests/vue/Breadcrumb.spec.ts`。

### O155 React Pagination 的省略号跳转按钮没有操作

- **现状**　React `packages/react/src/components/Pagination.tsx:344–364` 在 `ellipsisJump` 下渲染具名 button 和 input，button 未绑定点击。Vue `packages/vue/src/components/Pagination.ts:551–583` 在 button 的点击处理里焦点移向同一行的 input。
- **实施**　React 绑定原生 button 的点击，定位当前省略号容器内的输入并聚焦，沿用 Vue 可观察结果。一个 handler 同时修复已复现的键盘和鼠标入口，保留键入后的原跳页逻辑。
- **收益（实测依据）**　React 的键盘 Enter 和鼠标点击都停在省略号按钮。Vue 的同两种操作会进入紧邻的跳页输入。
- **消费方与回归**　React Pagination 根、子路径、`ellipsisJump` 可选路径与内置分页，检查双边省略号分别聚焦相邻输入、禁用时无动作、从外部聚焦和两个同名按钮各自命中对应输入。保留 SSR 及数量文案，不需更新生成器。
- **本地验证**　`pnpm exec vitest run tests/react/Pagination.spec.tsx tests/vue/Pagination.spec.ts`。

### O172 Vue NotificationContainer 按位置共用 outlet 登记，挂载时相互覆盖并在换位后留下旧层

- **现状**　Vue NotificationContainer 每次渲染传入 `notification-${props.position}`。Core outlet 按 id upsert 和 remove，Vue 挂载桥在更新时写入当前 id，卸载只删除最后的 id。 定位于 `packages/vue/src/components/NotificationContainer.ts:249`、`packages/vue/src/utils/overlay-outlet.ts:66,117`、`packages/core/src/utils/overlay-outlet.ts:35`。
- **实施**　让 Vue NotificationContainer 沿用 MessageContainer 的实例 id，在 setup 分配、在渲染与卸载期间保持稳定，位置仅决定容器布局。改动预计 2–4 行。复现场景由两实例共用 1 个登记变成各有 1 个，单实例换位及卸载后旧登记由 1 降为 0。
- **收益（实测依据）**　同一个 Vue ConfigProvider 下，声明式容器丢失整组通知，移动位置后也可能保留已卸载的旧通知。
- **消费方与回归**　覆盖声明式容器的默认 portal、`portal:false`、位置变化、Provider 卸载、关闭按钮与通知 action 的现有回归。命令式 FeedbackHost 已把同位置通知归入单个 `portal:false` 容器，现有队列顺序、动画及 ARIA 契约需要保留。公开入口及 Props 无改动。 `packages/vue/src/components/FeedbackHost.ts:112` `tests/vue/Notification.spec.ts`
- **本地验证**　`pnpm exec vitest run tests/vue/Notification.spec.ts tests/vue/Message.spec.ts tests/react/Notification.spec.tsx`。

### O173 首次只调用 clear 仍载入三套反馈实现，SSR 的根代理也载入下一层

- **现状**　在独立 Node 25.5.0 进程用 `registerHooks({load})` 跟踪 package.json 的 ESM 目标。先加载该框架根入口或命令子路径，再仅调用一次 `clear()`，等待 180 ms。根入口首次命令动态导入 Root 代理，代理再导入实现；公开命令子路径直接指向 Root 代理，首次调用仍可能加载实现。定位于 `scripts/rewrite-framework-root-index.mjs:58`、`packages/vue/src/components/MessageRoot.ts:63`、`packages/react/src/components/NotificationRoot.tsx:68`。
- **实施**　先让生成根的三个转发入口在 SSR 首次发命令时也直接返回。浏览器保留现有转发，Root 代理的首次纯清理复用 Core 活动作用域查询和队列清理，按位置清理的逻辑维持一处。LoadingBar 在未加载且从未入队时直接返回。已有 open 在途时，让 clear 留在同一条执行顺序上。独立首次清理场景下，SSR 根最多免 2 个文件、约 0.56–0.59 KiB gzip。DOM 子路径若完全避开实现闭包，每条路径上界为表中 2,101–7,651 B。DOM 根的外层 Root 代理仍需载入，只可能省去对应实现 chunk 的 401–962 B。实际节省需重构后复测相同入口，文件传输和网页启动时间未测。
- **收益（估算依据）**　首次调用 `clear()` 新求值的 ESM 字节为实测，分离清理后的实际交付尺寸待实现测量。
- **消费方与回归**　支持从公开 Core 函数创建的当前作用域消息与通知、notification 的按位置清理、onClose、同一同步块内 open/clear/open、根和子路径混用、LoadingBar 的 start 计数与立即关闭返回句柄。首次空 clear 不应改变已定义的浏览器或 SSR 返回形状。React LoadingBar 实现引用的 `react-dom/client` 是 peer external，体积数字不含该 peer。改写真实入口涉及 Vue/React 构建，后续需检查 tarball。 `packages/core/src/utils/feedback-scope.ts:159` `BASELINE.md:4223`
- **本地验证**　`pnpm test:special`、`pnpm quality:release`、`pnpm exec vitest run tests/react/LoadingBar.spec.tsx tests/vue/LoadingBar.spec.ts`。

| 框架与环境 | 入口   | Message 文件 / 原始 B / gzip B | notification 文件 / 原始 B / gzip B | LoadingBar 文件 / 原始 B / gzip B |
| ---------- | ------ | -----------------------------: | ----------------------------------: | --------------------------------: |
| Vue DOM    | 根     |                3 / 2,625 / 979 |                   3 / 2,865 / 1,050 |                 3 / 4,514 / 1,528 |
| Vue DOM    | 子路径 |             6 / 23,794 / 7,108 |                  6 / 27,141 / 7,651 |                 3 / 7,176 / 2,305 |
| React DOM  | 根     |                3 / 2,627 / 979 |                   3 / 2,867 / 1,052 |                 3 / 4,634 / 1,562 |
| React DOM  | 子路径 |             6 / 23,535 / 6,792 |                  6 / 26,710 / 7,361 |                 3 / 6,109 / 2,101 |
| Vue SSR    | 根     |                2 / 1,600 / 577 |                     2 / 1,728 / 588 |                   2 / 1,489 / 600 |
| React SSR  | 根     |                2 / 1,601 / 578 |                     2 / 1,729 / 589 |                   2 / 1,490 / 600 |
| 两端 SSR   | 子路径 |                      0 / 0 / 0 |                           0 / 0 / 0 |                         0 / 0 / 0 |

### O174 用真实发货隔离检查替换 12 个命令式反馈源码文本断言

- **现状**　同文件 14 例。前 12 例按四个容器的词片段禁用、四个实现的相对 import 字面量、四组根 barrel 的固定声明格式分组。 定位于 `tests/core/imperative-side-effects.spec.ts:40`、`tests/core/imperative-side-effects.spec.ts:149`、`scripts/publish-check.mjs:742`。
- **实施**　复用现有 release 的安装与 bundler 夹具，按框架各一条检查纯容器静态闭包与命令入口动态闭包，断言冷导入容器或命令入口都不求值命令实现、不创建宿主，真正 open 后才由已挂载 Provider 显示反馈。按产物可达边及实际 DOM 验收，不依赖本地 import 字符串。保留两条源码入口挂载回归及现有等待。预计从 fork spec 移除 12 轮 hooks，发布层新增 2 轮入口检查，净耗时留给替代实现的同模式前后比较。
- **收益（估算依据）**　B00 的 12 个用例窗口为默认 54.596 ms、special 42.315 ms，分别对本组每个 case 的 duration 求和，包含 `beforeEach` 和 `afterEach`。这是受影响窗口，替代断言和门禁总耗时待测。
- **消费方与回归**　`vitest.config.ts:97–116` 从覆盖率模式排除本 spec、React Notification、Vue Message、Vue Notification，四项仍经 special 独立运行。保留后两条挂载、两端容器生命周期、关闭动作、键盘、角色、实时区域和独立 axe。覆盖阈值为四项阈值（statements 83%、functions 84%、branches 76%、lines 85%），当前测试通过不代表变更后的覆盖率。通知、消息和反馈 Provider 的运行时实现与根、子路径、生成包入口均应受验收。 `vitest.config.ts:97` `BASELINE.md:5004`
- **本地验证**　`pnpm test:special`、`pnpm test:coverage:report`、`pnpm test:a11y`、`pnpm quality:release`。

### O175 两端 LoadingBar 首次 error 在减少动态效果模式下没有状态节点

- **现状**　Core 的 `error` 在无活动 start 时仍发布 error，随后 `scheduleHide` 在 reduced motion 下同步 `hideNow(true)`，保留 notice 并将 visible 设为 false。两实现仅在 visible 时调用并执行 `syncHost`。 定位于 `packages/core/src/utils/loading-bar-utils.ts:259`、`packages/vue/src/components/LoadingBar.ts:102`、`packages/react/src/components/LoadingBar.tsx:115`。
- **实施**　两端命令接线以 `visible || notice` 判定是否需要宿主，复用已有的仅状态分支。已挂载时保留其实际目标，结束时形成 1 个短时状态节点，无可见进度条。评估移除的时间是否足够形成可观察的 live region 更新，再决定是否调整仅 notice 的清理节拍。保留无事可做的 finish/clear、分组 start 计数和正常的完成过渡。
- **收益（实测依据）**　只需启用减少动态效果并首次调用 `LoadingBar.error()`，状态文本就从可用变为缺失，影响两端命令消费方。
- **消费方与回归**　LoadingBar 根/子路径、两端独立宿主、局部挂载、RTL 与 locale、进度条 ARIA、减少动态效果及宿主及时卸载。文档声明开始、失败、结束各说一次。既有 Core 定时器成功语义与浏览器的 status DOM 是两个验收层。 `tests/core/loading-bar-utils.spec.ts:180` `tests/vue/LoadingBar.spec.ts` `tests/react/LoadingBar.spec.tsx`
- **本地验证**　`pnpm exec vitest run tests/core/loading-bar-utils.spec.ts tests/vue/LoadingBar.spec.ts tests/react/LoadingBar.spec.tsx`、`pnpm test:a11y`。

### O176 ConfigProvider 卸载丢失命令式确认框，调用方的 Promise 一直未结算

- **现状**　`enqueueConfirmModal` 将 resolve/reject 留在所属 scope 的记录内，DOM 关闭处理与 `destroyAllConfirmModals(scope)` 才会结算。Vue onBeforeUnmount 停用 scope 与三个订阅，React layout cleanup 只停用作用域，两端都未清理该 scope 的确认队列。外层再打开并 destroyAll，外层以 `Error: cancel` 拒绝，510 ms 后内层仍 pending。 定位于 `packages/core/src/utils/feedback-scope.ts:247`、`packages/core/src/utils/feedback-scope.ts:293`、`packages/vue/src/components/FeedbackHost.ts:88`。
- **实施**　在两端宿主真正销毁时传入自己的 scope 复用 `destroyAllConfirmModals`，保留停用逻辑，避免取“当前活动”而取消外层队列。原样复用记录的 settled 守卫。一个卸载场景由 1 个悬挂确认降为 0。用同一场景核对 toast 的定时回调约定，任何改变 onClose 触发时机的方案单独验收。
- **收益（实测依据）**　嵌套 Provider 因路由或条件卸载后对话框消失，等待该调用的异步流程没有完成或收到取消信号。
- **消费方与回归**　`confirmModal` 及 info/success/warning/error 四种变体、await/catch、ConfigProvider 的内外层、延迟返回的 onOk、SSR/hydration 与 React 开发阶段额外 effect 重放。生命周期清理需要区分真正销毁、React Strict Mode 的模拟清理和 depth 依赖变化。普通显式确认、Cancel 和 destroyAll 沿用当前返回和错误。同一 Modal 或 Popconfirm 重开后，旧确认请求能否关闭新面板见 D041。 `packages/vue/src/components/Modal.ts:799` `packages/react/src/components/Modal.tsx:575`
- **本地验证**　`pnpm test:group:feedback`、`pnpm exec vitest run tests/react/ConfigProvider.spec.tsx tests/vue/ConfigProvider.spec.ts`。

### O177 两端 LoadingBar 忽略同源 iframe 中显式传入的 HTMLElement 容器

- **现状**　`resolveImperativeMountTarget` 只用当前全局 `HTMLElement` 做判断。另一 Window 的 HTMLElement 未通过，从非字符串分支回到默认 overlay。 定位于 `packages/core/src/utils/imperative-host.ts:43`、`packages/core/src/types/loading-bar.ts:44`。
- **实施**　Core resolver 复用已有的 `isHTMLElement` 跨 realm 校验。创建挂载节点时用已决议元素的 ownerDocument。现有页面从 1 个错位宿主改为 1 个目标宿主。维持 CSS 选择器、非法选择器回退、匹配不到选择器、显式目标切换及框架卸载，预计修改 3–6 行。文档 locale 与主题归属另按其既有约定核实。 `packages/core/src/utils/focus-utils.ts:7`
- **收益（实测依据）**　受影响消费为通过同一套 Vue/React 命令控制同源 iframe，宿主当前出现在应用文档。
- **消费方与回归**　使用公开 LoadingBar 根入口或子路径的两端、公开 Core `createImperativeHost`、SSR、无 Provider 的默认路径及同页切换目标。跨文档 CSS 与 locale 同样通过现有玩法验证。现有 Core DOM spec 和双端 LoadingBar spec 继续覆盖非法选择器与生命周期。 `tests/core/imperative-host.dom.spec.ts` `tests/vue/LoadingBar.spec.ts` `tests/react/LoadingBar.spec.tsx`
- **本地验证**　`pnpm exec vitest run tests/core/imperative-host.dom.spec.ts tests/core/imperative-host.spec.ts tests/vue/LoadingBar.spec.ts tests/react/LoadingBar.spec.tsx`。

### O178 React 命令式 Modal 在已有 Core 确认事件外又维护一份取消标记

- **现状**　两端 Modal 创建 Core `createDismissActionEvent()` 的简单对象，`settleDismissAction` 按同一对象当前的 `defaultPrevented`、回调返回 false 或 Promise 拒绝决定继续打开。Vue FeedbackHost 把该对象原样交给命令回调。 定位于 `packages/core/src/utils/confirm-action.ts:11,32`、`packages/vue/src/components/FeedbackHost.ts:49`、`packages/react/src/components/FeedbackHost.tsx:114`。
- **实施**　两端命令接线透传 Modal 已创建的事件并存回 `okResult`。在命令宿主内部标注 Core 事件契约，处理 React 声明只公开 `preventDefault` 的类型边界与 Vue 的 `as never`，无需修改组件公开声明。React 每次命令确认由构造两个事件对象和两份布尔状态降为 Core 的一个对象和一份状态。
- **收益（实测依据）**　两端回调契约已实测一致，预计可删掉 React 包装的 10 行局部标记和转发逻辑。
- **消费方与回归**　两端的五种命令式 Modal、声明式 Modal 的公开 onOk 现有类型、异步确认、布局取消、取消和 destroyAll 的错误码。继续保留 delay/false/reject、事件和 a11y 的双端覆盖。 `packages/core/src/utils/feedback-scope.ts:234`
- **本地验证**　`pnpm exec vitest run tests/react/Modal.spec.tsx tests/vue/Modal.spec.ts tests/core/w9-feedback-layout.spec.ts`。

### O288 Vue Tour 的目标与 Tour 同次渲染出现时这次打开不滚入视区

- **现状**　O283 之后 Vue Tour 在 `overlayActive` 的 `pre` 刷新 watcher 里滚入（`packages/vue/src/components/Tour.ts:177–204` 的 `scrollOpeningTarget`）。目标元素与 Tour 在同一次渲染里才出现时（例如 `open` 与目标面板由同一次状态变化产生、目标经 Teleport 插入），`pre` 阶段找不到目标，这次打开不滚入（O283 验证对话的边界探针：targetTop 1181，React 782），关闭仍回打开前的位置。React 在提交后的布局 effect 里滚入，没有这个问题。来源是 O283 验证报告（2026-12-14）的边界读数第二项，用户 2026-12-15 答复「登记两个任务」。
- **实施**　目标在 `pre` 阶段不存在时，延后到本次渲染提交后（`post` 或 `nextTick`）再滚入，滚入后再取锁，保持「滚入 → 取锁 → 激活焦点范围」的顺序与 O283 的读数不变；找不到目标时维持现状。不改公开 props、事件与默认值，不改 Core。只有把锁推迟到提交之后才能做到、从而改变 O283 记下的取锁时机时，停下报告。
- **收益（实测依据）**　边界探针的 targetTop 1181 → 782，与 React 相同；O283 的 `verify-run.log` 与 `verify-steps.log` 逐项不变。未测耗时。
- **消费方与回归**　Vue Tour 的打开、关闭、换步、挂载时即 `open: true` 的 hydrate 路径、报错层与连续开关；`useVueBodyScrollLock` 的其他调用方不变。四项覆盖率阈值与 a11y 保护不变。
- **本地验证**　`pnpm exec vitest run tests/vue/Tour.spec.ts`、`pnpm test:group:feedback`，加 Chromium 探针（复用 `scratch/O283/boundaries.mjs`）。

### O289 采纳进另一份文档的节点不被任何跨 realm 判断认出

- **现状**　O282、O284 后 Core 公开的 `isHTMLElement`（`packages/core/src/utils/focus-utils.ts:7`）、Core 私有的 `node-realm.ts`（`isNodeOfAnyRealm` `:14`）与两端私有的 `utils/node-realm.ts` 都是先按本 realm `instanceof`，再按 `ownerDocument.defaultView` 上的构造器回退。在文档 B 创建、被采纳（移入）文档 A 的节点保留 B realm 的原型，`ownerDocument` 已指向 A，两种判断都不成立。O284 的 Chromium 探针里这是 40 个跨文档样本中唯一与同文档不一致的一个：两端 FloatButtonGroup 的 `handleActionClick`（React `FloatButton.tsx:341`、Vue `FloatButton.ts:378`）因 `target instanceof Element` 为假直接返回，点采纳进面板的按钮时面板不按 `closeOnAction` 关闭。来源是 O284 实现报告（2026-12-15）登记的范围外事实，用户 2026-12-15 答复「四项都登记」。
- **实施**　跨 realm 的节点判断改为不依赖构造器身份：按 `nodeType`、`namespaceURI`（或沿原型链找构造器）识别，Core 的 `isHTMLElement` 与 Core、两端的 `node-realm.ts` 一起改，两端 FloatButton 的 `handleActionClick` 改用新判断。O282、O284 已验证的站点读数不变。`isHTMLElement` 是 Core 公开导出，变化只对采纳节点放宽（原先返回 false 的现在返回 true）；要新增或改名公开导出时停下报告。不做与采纳节点无关的站点扩展。
- **收益（实测依据）**　O284 的 Chromium 探针里点采纳进面板的按钮后面板关闭，与同文档一致（40 个样本里与同文档一致的从 39 个到 40 个），其余 39 个读数不变。未测耗时。
- **消费方与回归**　`scratch/O282/`、`scratch/O284/` 的 Chromium 站点表与读数（Core 40 个站点、两端 37 个组件文件）；焦点作用域与 `getFocusableElements` 对另一份文档节点的读数（O273、O281）；两端 FloatButton 的 `closeOnAction`；`tests/core/focus-utils.spec.ts`、两端 `FloatButton.spec`。四项覆盖率阈值与 a11y 保护不变。
- **本地验证**　`pnpm exec vitest run tests/core/focus-utils.spec.ts tests/react/FloatButton.spec.tsx tests/vue/FloatButton.spec.ts`、`pnpm test:group:core`、`pnpm test:group:navigation`，加 Chromium 探针（复用 `scratch/O284/` 的站点探针）。

### O290 FloatButtonGroup 的面板固定挂在模块所在文档，不随组件所在文档

- **现状**　两端 FloatButtonGroup 的面板用 `resolveViewportPortalTarget()` 不传文档（React `FloatButton.tsx:377`、Vue `FloatButton.ts:465`），固定挂到模块所在的 `document`；组件本身位于同源 iframe 文档 B 时面板仍渲染进 A，fixed 定位按 A 的视口计算。Modal、Drawer、Tour 等按锚点或目标所在文档挂载（O035、O273）。来源是 O284 实现报告（2026-12-15）登记的范围外事实，用户 2026-12-15 答复「四项都登记」。
- **实施**　面板按组件根所在文档挂载：把 `groupRoot`（或组的容器元素）的 `ownerDocument` 传给 `resolveViewportPortalTarget`（`packages/core/src/utils/anchored-overlay.ts:56`，已接受 `doc` 参数），SSR 与 `portal: false` 的输出不变。需要改 `resolveViewportPortalTarget` 的签名或新增公开导出时停下报告。不顺带改采纳节点的判断（归 O289）。
- **收益（实测依据）**　Chromium 探针里组件挂在文档 B 时面板落在 B 的 overlay 目标，位置按 B 的视口计算；同文档读数不变。未测耗时。
- **消费方与回归**　两端 FloatButton 的 `portal` 默认行为与示例站里的 float-button Demo；`tests/react/FloatButton.spec.tsx`、`tests/vue/FloatButton.spec.ts`、`tests/core/ssr-frameworks.spec.ts` 的 SSR 字节。四项覆盖率阈值与 a11y 保护不变。
- **本地验证**　`pnpm exec vitest run tests/react/FloatButton.spec.tsx tests/vue/FloatButton.spec.ts tests/core/anchored-overlay.spec.ts`、`pnpm test:group:navigation`，加 Chromium 探针（组件挂在同源 iframe 文档 B，读面板的 `ownerDocument` 与位置）。

### O291 Vue 5 个组件的 emits 校验器用 instanceof Event，层挂在另一份文档时开发模式报警告

- **现状**　Vue 的 emits 校验器用本 realm 的构造器判断事件对象：`Checkbox.ts:86`、`Radio.ts:80`（`event instanceof Event`），`Link.ts:61`、`Breadcrumb.ts:122`、`PageHeader.ts:147`（`event instanceof MouseEvent`）。层挂在同源 iframe 文档 B 时事件对象由 B 的窗口创建，校验返回 false，Vue 开发模式发出无效事件参数的警告，事件仍照常 emit，生产无警告。按源码推断，O284 实现报告登记时未实测。来源是 O284 实现报告（2026-12-15）登记的范围外事实，用户 2026-12-15 答复「四项都登记」。
- **实施**　先在 Chromium 实测（层在 B 时五个事件是否警告，记下条数）。校验改为跨 realm 判断（按事件所属窗口的构造器回退，或用 Core 现成的判断），不改公开 emits、类型与触发时机。React 没有对应校验器，不改。
- **收益（实测依据）**　开发模式的警告按实测从登记的条数到 0，事件载荷与同文档相同。未测耗时。
- **消费方与回归**　五个组件的 spec 与 `basic`、`form`、`navigation` 分组的 Vue 侧；SSR 字节不变。四项覆盖率阈值与 a11y 保护不变。
- **本地验证**　`pnpm exec vitest run tests/vue/Checkbox.spec.ts tests/vue/Radio.spec.ts tests/vue/Link.spec.ts tests/vue/Breadcrumb.spec.ts tests/vue/PageHeader.spec.ts`、`pnpm test:group:form -- --framework vue`、`pnpm test:group:navigation -- --framework vue`、`pnpm test:group:basic -- --framework vue`，加 Chromium 探针（层在 B，五个事件各触发一次，统计控制台警告）。

### O292 层在文档 B、指针在兄弟 iframe 文档 C 时点外关闭收不到事件

- **现状**　O285 后 `createDismissLayer`（`packages/core/src/utils/dismiss-layer.ts:79`）与两端浮层的点外关闭都监听 `collectOverlayListenerDocuments([element])`（`anchored-overlay.ts:62`）的结果：模块文档、层所在文档与各自的顶层文档。兄弟 iframe 文档 C 不在集合里，层在 B、指针在 C 按下时 `onDismiss` 与两端 Dropdown 都不关闭（O285 实测，已作为已知限制写进 CHANGELOG 的 O285 条目与 `docs/MIGRATION-3.0.md`）。同文档的层在点击 iframe 时也不关闭，是 DOM 事件不跨文档的通用限制。来源是 O285 验证报告（2026-12-15），用户 2026-12-15 答复「四项都登记」。
- **实施**　方向见 14 篇「开工前要先定方向」的「兄弟 iframe 的点外关闭」。纳入时：`collectOverlayListenerDocuments` 加入顶层文档内各同源 iframe 的 `contentDocument`（跨源时为 null，自然跳过），`createDismissLayer` 与两端浮层随之覆盖，监听集合在每次打开时重算。Escape 与层栈仍只在层所在文档（O034）。维持现状时任务以文档了结。
- **收益（实测依据）**　Chromium 探针里 C 上按下时 `onDismiss` 0 → 1、两端 Dropdown 关闭；A、B 的读数与 O285 的 112 条跨文档 Escape 记录不变。未测耗时。
- **消费方与回归**　`tests/core/w9-focus-primitives.spec.ts`（`createDismissLayer`）、`tests/core/anchored-overlay.spec.ts`、两端 `Dropdown.spec`；O034 的跨文档 Escape 读数。四项覆盖率阈值与 a11y 保护不变。
- **本地验证**　`pnpm exec vitest run tests/core/w9-focus-primitives.spec.ts tests/core/anchored-overlay.spec.ts tests/core/overlay-utils.spec.ts`、`pnpm test:group:navigation`、`pnpm test:group:feedback`，加 Chromium 探针（复用 `scratch/O285/`）。

## 测试空档与折并

保留 Drawer 在 `tests/vue/feedback-ssr.spec.ts` 与 `tests/react/feedback-first-paint.spec.tsx` 的保护。Spotlight 的 mask 必须产生第二次关闭，归测试设施篇。React Tabs 的可关闭 tab 在全量嵌入 axe 下有两个 `nested-interactive` 节点（`tests/react/Tabs.spec.tsx:871–891`）；修语义后同时验证启用、禁用、关闭按钮及键盘。Collapse 的方向键、RTL 与焦点还原、Menu 数字键 1 与字符串 "1"、禁用 More 项均应有真输入。命令式确认的同步及异步 preventDefault 两端已一致，消除 React 额外包装时保留两类。

## 跨组件核对

全屏 Loading 的 Escape 与滚动锁纳入顶层 dismiss/锁计数；ColorPicker 在 iframe 的 Escape 仍需独立复现，ContextMenu 已验证。确认容器卸载后 Promise 未结算，内层 toast 的 onClose 仍触发一次；如需更改关闭时机，先写独立验收。WorkflowTimeline 的直接按钮和 More 各有一处 Popconfirm（React :585,655、Vue :703,754）。

## 待验证

每项的编号后列出受影响的任务或决策。探索性测量只挡对应的扩展或收益认定。

- **V-K05-01 · O034**　iframe detach 后备观察器对多个 Document 的所有权。Core `layersByFrame` 可记录多 frame，后登记的不同 `ownerDocument` 会接替唯一观察器。Chromium 中同一个 Core 实例显式登记两个不同父文档的同源 owner 后，原生 pagehide 仍立即清理。若先登记的用户监听拦截 pagehide 回调，第一层会保留到第二个 Document 发生 DOM 变更，单 owner 对照相同拦截下仍立即清理。Vue/React 生产调用默认取模块的 `window`。 `packages/core/src/utils/portaled-overlay-lifecycle.ts:7。公共 helper 的后备窗口已复现，正常的框架调用尚缺可见失败样本。实际逃出清理时核对 ownerView 来源、原生 pagehide 送达以及是否共用 Core 实例，再定是否按 Document 保留独立观察器。 **复核（2026-12-10）**　已验证。存档的多 owner 记录 4 行与原文一致：单 owner 不论是否拦截 pagehide 都立即清理；同一实例先后登记两个不同父文档的 owner、先登记的监听又拦截 pagehide 时，第一层保留到第二个 Document 发生 DOM 变更。`packages/core/src/utils/portaled-overlay-lifecycle.ts:55`的`retainPortaledOverlay(layer, ownerView = window)` 用模块级单例观察器，`watchFrame`遇到不同的 ownerDocument 才先停掉旧观察器。两端生产调用`packages/react/src/utils/overlay.ts:144`、`packages/vue/src/utils/overlay.ts:174`都不传第二个参数，owner 只有模块`window`。框架调用不会出现接替，O034 不需要按 Document 另留观察器。
- **V-K05-02 · O035**　Vue outlet 的 `div.contents` 可否让位给 keyed Fragment。Vue 每个登记项多一个实体元素，React 每项是 keyed Fragment。已核实 DOM 数差 1/项。 `packages/vue/src/utils/overlay-outlet.ts:37` · `packages/react/src/utils/overlay-outlet.tsx:39`。对照一项 keyed Fragment 的 SSR 输出、hydrate DOM 重用、显隐/替换、组合样式和焦点树。若语义兼容，可减少每个登记项一个元素。 **复核（2026-12-10）**　原文事实已核对。React 的 keyed Fragment 在 `packages/react/src/utils/overlay-outlet.tsx:39`，原文的 `:31` 指向组件的结束括号，已更正。补测留到 O035 开工时，届时在 Vue 侧试作一项 keyed Fragment，对照 SSR 输出、hydrate 的 DOM 重用、登记项显隐与替换、组合样式和焦点树，五项都与现有 `div.contents` 相同才采用。 **复核（2026-12-12）**　已验证。复跑 `node .local/review/2026-12-11/scratch/O035/trial/run.mjs` 退出码 0；试作把登记项的包装从 `h('div', { key, class: 'contents' }, node)` 换成 `h(Fragment, { key }, [node])`，五项里只有组合样式相同，按规则不采用。单项 SSR 输出多一对注释锚点、少一个 div；hydrate 的节点重用、丢失和新建数相同，但 DOM 结构不同；低层登记项增删时 Fragment 变体的层节点本身多出增删记录；Tailwind 开关两态的组合样式相同；toast+modal 与 stacked 的 inert 集合不同，Tab 序列相同。输出在 `scratch/O035/trial/out/summary.txt`。
- **V-K05-03 · O034**　初次定位前的 Tab 出界行为。React 针对 `isPositioned` 接 Tab 监听，Vue 面板节点出现后已能接。两端已有定位和键盘 spec 未在未定位窗口做同场景对照。 `packages/react/src/utils/overlay.ts:728` · `packages/vue/src/utils/overlay.ts:607`。人为延迟首个定位 Promise，触发 Popover/Popconfirm 后在首个计算结果前发 Tab 与 Shift+Tab，记录 focus 和是否 dismiss。复现实际差异后再决定共享守卫。 **复核（2026-12-10）**　已验证。扣住首个定位 Promise，用真实按键在带发货样式和无样式两种条件下触发 Popover 与 Popconfirm，再发 Tab 与 Shift+Tab。带发货样式时未定位面板是 `visibility: hidden`，两端面板内 `focus()` 都不成立，焦点留在触发器，Tab 与 Shift+Tab 原生走到相邻按钮并关闭浮层，两端相同。无样式时可复现差异：未定位的 Popconfirm 按 Tab，React 焦点到 BODY、Vue 到触发器后一项；按 Shift+Tab，React 到面板前一项、Vue 到触发器前一项，两端都不 dismiss。定位完成后两端一致。默认路径没有用户可达的差异，共享 Tab 守卫没有依据。
- **V-K05-04 · O038**　测试中的等待及 Spotlight 的第二次回调断言。`flushFrames` 使用两个零延迟 timer。两端独立 Spotlight spec 连续使用同一 close spy，第二次 mask 断言可能被前一次 Escape 满足。provider 版用例已分次打开，并断言最终关闭。 `tests/utils/frame-scheduler.ts:42` · `tests/react/Spotlight.spec.tsx:132` · `tests/vue/Spotlight.spec.ts:123`。如修改这些测试，mask 前清 spy 或断言调用差量，保留独立挂载和 provider 行为。逐处只移除可由用户可观察条件代替的等待，同模式跑定向测试确认稳定性，再比较耗时。 **复核（2026-12-10）**　原文事实已核对。两个零延迟 timer 在 `tests/utils/frame-scheduler.ts:42–46` 的 `flushOverlayOutsideDismiss`，两端 `closes on Escape and mask click` 用例的起点是 React 第 132 行、Vue 第 123 行。留到 O038 实现后，用同一测试模式把两端 Spotlight spec 各跑 5 次，全部通过后再与改动前的 JSON duration 比较耗时。
- **V-K05-05 · O030、O031**　浮层用户耗时和私有 helper 的发布体积增量。基线有监听、订阅和锁计数。B00 无定位工作负载，公开候选尚未实现。 `BASELINE.md:7137`。性能实现后用同一浏览器、滚动嵌套列表、相同采样范围对比每次打开和更新的耗时分布。若用户选择删除公开导出，用同提交对照实际入口图和发布清单，分别计 raw、gzip 和 tarball。 **复核（2026-12-10）**　原文事实已核对。`BASELINE.md:7137` 起的运行时微基准只有虚拟列表等样本，没有浮层定位、外部点击或滚动锁的工作负载。留到 O030、O031 实现后，用同一浏览器在滚动嵌套列表场景下对比每次打开和更新的耗时分布；若用户决定删除公开导出，再用同提交对照实际入口图和发布清单，分别计 raw、gzip 和 tarball。 **复核（2026-12-14）**　已验证 O030 部分。在同一个 Chromium 149 进程里对 React production 的受控 Popover 各跑 12 次打开、每次 10 次独立更新，触发器位于 120 行双层滚动列表。页内 `performance.now()` 分开记录 `flushSync` 同步提交、零延迟等待和两个 rAF，更新间 15 ms 退避不计入。打开同步耗时中位数 1.50 → 1.70 ms、范围 1.20–2.10 → 1.40–1.90 ms，含等待的 settle 中位数 19.9 → 20.1 ms，差值处于采样波动内。120 次更新的同步耗时中位数 0.60 → 0.30 ms、范围 0.30–1.20 → 0.10–0.80 ms，settle 中位数 13.6 → 13.2 ms；每次更新的监听添加 / 移除 / 延迟任务由 1 / 1 / 1 降为 0 / 0 / 0。React (full) gzip 259,037 → 259,084 B（+47 B），7 个相关子路径增加 48–79 B，48 项均在预算内。`useClickOutside` 不是公开导出，删除公开导出的 raw、gzip、tarball 对照条件不成立。 **复核（2026-12-14）**　已验证 O031 部分，O030 与 O031 均已完成。在同一个 Chromium 149 进程里对双端 production 受控 Popover 各跑 12 次打开、每次 10 次 resize 定位更新，触发器位于 120 行双层滚动列表；页内 `performance.now()` 分开记录同步提交与固定 settle 等待，更新间 15 ms 退避不计入。React 打开同步耗时中位数 2.6 → 2.6 ms、范围 2.4–11.2 → 2.2–10.6 ms，Vue 2.5 → 2.5 ms、范围 2.3–12.2 → 2.0–10.3 ms；120 次更新的同步耗时中位数两端均 0.3 → 0.3 ms，React 范围 0.1–0.6 → 0–0.4 ms，Vue 0.1–1.1 → 0.1–1.0 ms，差值处于采样波动内，不申报确定提速。每次打开的同步定位计算 2 → 1，更新均保持 1 次。Vue (full) gzip 262,554 → 262,552 B（−2 B），React (full) 259,084 → 259,080 B（−4 B），Core 不变，48 项均在预算内。`useFloating`、`useVueFloating`、`autoUpdateFloating` 均不在包入口、exports 或 API 基线中，删除公开导出的 raw、gzip、tarball 对照条件不成立。
- **V-C16-01 · D040**　**触摸松开点与真机频率**　D040 保留现有“非零跟手优先”策略。Chromium 记录中，400 px 面板最后一次移动为 50 px、松开改为 180 px，两端 Modal 与底部 Drawer 都保持打开。跟手为 0 时均走手势距离后备并关闭。需要决定同类触摸动作以最终触点还是已显示跟手位置结算，再验收零值、反向回撤和可滚正文。复跑两份 sheet 探针并记录移动端真实 `touchmove`/`touchend` 到达顺序，是区分 D040 陈旧值和端点策略的最低成本补测。 **复核（2026-12-10）**　仓内事实已核对。重跑两份 sheet 探针共 24 行，与存档逐行相同：400 px 面板最后一次移动 50 px、松开改为 180 px 时，两端 Modal 与底部 Drawer 的 `events` 都为空；跟手为 0 时都走手势距离后备并关闭。35% 阈值与结算函数在 `packages/core/src/utils/gesture-utils.ts:219,231–240`。其余取决于用户定结算策略，并提供移动端真机上 `touchmove` 与 `touchend` 的到达顺序，在此之前 D040 保持现有策略和迁移要点不变。
- **V-C16-02 · O124、O127、O128**　**运行时耗时与测试删后覆盖率**　O124 的扫描次数和 O127 的合成 scroll 回调没有真实帧时估计。需要以实际滚动输入、同一视口、同一挂载和打开比例测 trace、订阅切换与渲染次数，才可评估用户耗时。O128 在真实删除用例并复跑 V8 之前没有可报告的覆盖率差或时间差。 **复核（2026-12-10）**　原文事实已核对。B00 没有 Drawer 层栈或 Popover 捕获 scroll 的样本，`BASELINE.md:7156` 写明浏览器的 render、update、scroll 与帧率没有采样。留到 O124、O127 实现后，用真实滚动输入在 32 个实例、2 个打开、1 个启用的场景下采 trace，对比订阅切换与渲染次数；O128 删除用例后按同一测试模式复跑 V8，并核对四项覆盖率阈值。
- **V-C16-03 · 暂无排期任务**　**Vue 声明的可兼容变更**　全包发布声明的归因方法见 V-T02-03。现有样本补齐 6 对的 AST 字节。需先用隔离的声明构建检查 root、子路径和 Volar 的 props/emits、默认值、slots 与组件 exposes。在类型夹具上若任一原有表达式的推断丢失，就不能用较短的签名作为替代。 **复核（2026-12-10）**　原文事实已核对。本项讲的是全包发布声明的归因，与 O004 处理的运行时子路径无关，约束对象已改标为暂无排期任务。归因同 V-T02-03。补测留到为声明折叠登记任务之前，届时用隔离的声明构建检查根入口、子路径和 Volar 的 props/emits、默认值、slots 与组件 exposes；任一原有表达式的推断丢失，就不采用较短的签名。
- **V-C16-04 · O125**　**跨文档关闭验收**　实现 O125、O034、O035 后，在 B 内的真实 Tour 按 Escape 验证焦点归还和宿主文档的一次关闭。O129 复用全局层数组，跨 Document 多个 Drawer 各自应如何计算栈、遮罩与推开须用两个文档分别验证，并按 O034、O035 核对 Escape 订阅与宿主归属。已有双 Drawer 样本只覆盖同一文档。 **复核（2026-12-10）**　原文事实已核对，前置任务更正为实现 O125、O034、O035 之后：O125 的实施写明跨文档 Escape 由 O034 验收，Vue provider 路径由 O035 处理。留到三者实现后，在 B 内的真实 Tour 按 Escape 验证焦点归还和宿主文档只关闭一次；用两个文档各开一个 Drawer 验证 O129 的栈、遮罩与推开，并按 O034、O035 核对 Escape 订阅与宿主归属。
- **V-C17-01 · O131**　**测试删后门禁。** O131 的现有用例和耗时已核对。删后覆盖率、a11y 和整个测试命令的墙钟需按同模式复测。B00 全仓 statements 84.49%、functions 87.95%、branches 76.59%、lines 87.80%，branches 余量 0.59 个百分点。见 `BASELINE.md:5004–5011`。 **复核（2026-12-10）**　原文事实已核对。`BASELINE.md:5004–5011` 的 B00 四项为 statements 84.49%、functions 87.95%、branches 76.59%、lines 87.80%，branches 高于 76% 门槛 0.59 个百分点。留到 O131 实现后，用同一测试模式和覆盖率配置复跑全量，四项分别不低于 83%、84%、76%、85%，axe 零违规，并比较整个测试命令的墙钟。
- **V-C17-02 · O132**　**配置项与声明式菜单混用、选择事件契约。** React 同时渲染非空 `items` 和声明式菜单，Vue 显式菜单节点覆盖由 `items` 生成的菜单。Vue Dropdown 的勾选项点击按 `select` 再 `check` 发出，Space 只发 `check`。React 共享 renderer 对勾选只发 `onCheck`，普通项才发 `onItemSelect`。Vue 嵌套的勾选 `select` 已有定向用例保护。是否统一需先确认产品契约、实际公开调用和迁移方式。最低成本是查认可的文档与调用并在四个组件各重放普通项、Space 和指针选择。见 `packages/react/src/components/Dropdown.tsx:422–447`、`packages/react/src/components/ContextMenu.tsx:554–590`、`packages/react/src/components/popup-menu-items.tsx:65–76,206–218`、`packages/vue/src/components/Dropdown.ts:174–197,312–326,619–647`、`packages/vue/src/components/ContextMenu.ts:925–940`、`tests/vue/Dropdown.spec.ts:709–744`。 **复核（2026-12-10）**　仓内事实已核对。Vue Dropdown 的勾选项点击先发 `click`，父组件转成 `select`，再发 `check`；Space 只发 `check`，见 `packages/vue/src/components/Dropdown.ts:174–197,312–326`。React 的勾选项在点击与 Space、Enter 下都只调 `onCheck`，普通项才调 `onSelect`，见 `packages/react/src/components/popup-menu-items.tsx:60–78,204–218` 与 `packages/react/src/components/Dropdown.tsx:422–447`。生成的 Props 文档只列回调名，不写顺序。仓内用到勾选项的只有两端 dropdown 03 示例，都没绑回调。其余取决于用户定产品契约，在此之前 O132 保留两端现有的事件顺序。
- **V-C17-03 · O135、O136**　**正式产物和真实使用成本。** O135 的浏览器同步耗时覆盖受控输入规模，生产页面应以真实条数和频率复测。O136 要用正式构建检查标记、SSR 和安装消费者，同参数比较具名子路径和组合用法。React 单一叶组件消费也保留整组的静态标记，需先验证保留 `displayName` 和共享 context 的最小改法及最终字节，才能单独排期。 **复核（2026-12-10）**　原文事实已核对。O136 的 990 gzip B 等数字来自 esbuild 在 onLoad 里给 dist 文本加标记的内存对照。React 单一叶组件消费也保留整组标记的问题没有排期任务。留到 O135、O136 实现后，用正式构建确认发布产物带标记，按各自 external 口径比较具名子路径与组合用法并复跑 Size Limit；O135 用真实条数和频率复测浏览器同步耗时。React 叶组件的最小改法在单独排期前先验证。 **复核（2026-12-12）**　O136 部分已验证。正式构建与安装包均保留 ContextMenu 与 Dropdown 的 8 处纯标记；从安装包按 O003 与审查试作 external 同参数比较，具名子路径可剪去未用构造，ContextMenu 与三个子件、Dropdown 根与条目的 O003 单文件产物前后逐字节相同。176 份 SSR 输出与基线逐字节一致，Chromium 中 28,227 项交互快照无差异。O135 的真实条数和频率浏览器同步耗时留到 O135 实现后。
- **V-C18-01 · O140**　O140 的同提交 `mega` 切换当前用 `portal=false` 隔离。实现后把同一夹具切到默认 portal 和共享 viewport，核对第一个自然 Tab 停靠/第一个 menuitem、焦点归还和晚挂载时序。 **复核（2026-12-10）**　原文事实已核对，当前用例用 `portal=false` 隔离。留到 O140 实现后，把同一夹具切到默认 portal 和共享 viewport，核对第一个自然 Tab 停靠在第一个 menuitem、焦点归还和晚挂载时序。
- **V-C18-02 · O141、D001**　O141、D001 的删后覆盖率待复测。O141 保留五个指示条断言，D001 仅在用户决定后考虑撤去旧公开名。全量覆盖率和 axe 阈值以测试配置与下列 B00 原行为准。Vue Menu 的 `tests/vue/Menu.spec.ts:248–262` 用的其实是字符串 "1"、"2"，并只检查初始选择和一次事件负载。保留该绑定用例，可在已有 fixture 插入数字 1 并断言两者的 DOM 和事件差异。当前没有证据支持删除。 **复核（2026-12-10）**　原文事实已核对。`tests/vue/Menu.spec.ts:248–262` 的用例标题写的是区分数字 1 和字符串，夹具里两个 itemKey 实际都是字符串，只断言初始选择和一次事件负载。留到 O141 实现后，用同一测试模式复跑全量覆盖率与 axe，四项分别不低于 83%、84%、76%、85%；D001 部分待用户决定是否撤去旧公开名之后再测。
- **V-C18-03 · O143**　O143 的用户输入到呈现窗口需要应用级样本。两端各渲染一棵 500 和 2,000 祖先规模的可搜索树，分别记录查询变更的 CPU、DOM 和帧窗口，保留纯 setter 对照。若实际交互瓶颈在重新渲染，纯计算的改善仅归该 helper。 **复核（2026-12-10）**　原文事实已核对。1.301 ms 降到 0.077 ms 是纯计算试作，不含渲染。留到 O143 实现后，两端各渲染一棵 500 与 2,000 祖先规模的可搜索 Menu，记录查询变更的 CPU、DOM 和帧窗口，并保留纯 setter 对照；瓶颈若落在重新渲染，收益只归该 helper。
- **V-C18-04 · O136**　O136 关联的构建注解只在内存试作。实现阶段需确认发布产物确有标记，并按各自 external 口径复测正式消费和 Size Limit。O003 处理四个预算与其他组件的口径。其他根导出的评估范围见 D001，仓外意图待明确，例如 `MenuPermissionChecker` 仍服务两个 schema 公共函数签名，`NavigationMenuListProps` 仍是一个可单独消费的 Core 类型。 **复核（2026-12-10）**　原文事实已核对。`MenuPermissionChecker` 定义在 `packages/core/src/utils/menu-schema-utils.ts:10`，同文件第 20、85、207 行仍在使用；`NavigationMenuListProps` 在 `packages/core/src/types/navigation-menu.ts:100`，由两端根导出。留到 O136 实现后，用正式构建确认发布产物带标记，按各自 external 口径复测正式消费和 Size Limit。 **复核（2026-12-12）**　已验证。正式构建及 `pnpm pack` 解包后的两个目标模块中 8 处 `defineComponent` 调用全部带纯标记。安装包按 O003 external 复打包，单取 ContextMenu、ContextMenuItem、DropdownItem、DropdownMenu 的 gzip 为 6,233 → 5,243、6,235 → 1,092、5,705 → 1,440、5,706 → 798 B；两种组合用法产物逐字节不变。审查试作 external 及 Rollup、Rolldown 同样剪去未用构造，组合原始字节不变。Size Limit 48 项中 45 项通过，三项 Core 超限不变，Vue (full) 262,205 / 263,000 B、React (full) 258,923 / 259,000 B。
- **V-C19-01 · O146**　**O146 的删后覆盖率与耗时。** 基线两条候选 Tabs 用例的默认 JSON duration 分别为 React 3.648 ms、Vue 8.718 ms，约 12.366 ms 为该次已存在用例窗口之和。保留的用例先各补一条首项初始断言，再比较两个模式及完整覆盖率。B00 分支只超全仓门槛 0.59 pp，删后仍需用相同模式核对，现有度量不代表删后覆盖或墙钟。 **复核（2026-12-10）**　原文事实已核对，React 3.648 ms 与 Vue 8.718 ms 两条 duration 与 B00 记录一致。留到 O146 实现后，先给保留的两条用例各补一条首项初始断言，再用同一测试模式和覆盖率配置比较两个模式，四项覆盖率分别不低于 83%、84%、76%、85%。
- **V-C19-02 · O147**　**O147 的实际帧收益。** 固定宽下移除一次更新钩子的内存对照只降低几何读取数，未降低布局次数或提交 p95。以真实标签增删、文案变化、定位方向、已经隐藏的标签再次显示、容器放大和无 ResizeObserver 的路径跑前后对照。观察未重新布局也能完成焦点迁移，确保每个新标签正确进入监听。只在同输入可复现的帧差异上申报耗时。 **复核（2026-12-10）**　原文事实已核对。几何读取 1,000 次降到 0 次来自固定尺寸 className 切换的内存对照。留到 O147 实现后，用真实标签增删、文案变化、定位方向、隐藏标签再次显示、容器放大和无 ResizeObserver 六条路径做前后对照，只在同输入可复现的帧差异上申报耗时。
- **V-C19-03 · D044、D045**　**Pagination 焦点策略和播报。** 在 Chromium 让 `defaultCurrent=9` 的下一页按钮按 Enter 到末页，因当前焦点按钮被原生禁用，两端焦点变为 `BODY`。普通快速跳转提交后 React 到活动页按钮，Vue 留在输入框。待确定实际推荐的键盘停靠点、浏览器和读屏器组合，再决定是否调整末页与跳转焦点。O153 的 live region 基线只观察 DOM，缺真实读屏器的播报时序。 **复核（2026-12-10）**　仓内事实已核对。`pagination-focus` 记录里从第 9 页到末页时两端 `active` 都是 BODY，Vue 常规翻页全程 `live` 为空。其余取决于用户定键盘停靠点、要支持的浏览器和读屏器组合，并提供一次真实读屏器验收，在此之前 D044、D045 保留现有的焦点与播报行为。
- **V-C19-04 · O154**　**Breadcrumb 的折叠当前页是否应有 href。** O154 证实 `current=true` 时折叠菜单仍保留原生跳转而可见项是 span，方案先恢复语义。若要改变既有菜单路径，先检查真实中间 current 的消费方式，再决定是否为该组合保留可导航行为。 **复核（2026-12-10）**　仓内事实已核对。`breadcrumb-menu` 的 current 用例里地址是 `http://c19.test/base#current`、`events` 为空、焦点回到触发器；两端折叠项都渲染 `<a>`，见 `packages/react/src/components/Breadcrumb.tsx:324–333`、`packages/vue/src/components/Breadcrumb.ts:385–397`。仓内消费方都只在末项写 `current`。其余取决于用户定折叠项的 `current` 是否保留原生跳转，在此之前 O154 只恢复名称和 `aria-current`，折叠项仍渲染 `<a>`。
- **V-C19-05 · O151**　**双端事件测试空档。** Collapse 两端现有组件 spec 都没发 ArrowDown/Up、Home/End。已在 Chromium 跑 `Alpha→Gamma→Alpha`、End、Home、ArrowUp，跳过中间 `aria-disabled` 的 Beta，且 Beta 自身不激活，未观察行为缺陷。`getCollapseHeaderTarget` 的组件调用收到的记录均是 `{ disabled: false }`，禁用由 DOM 查询的过滤保证。Core `getNextAccordionHeaderIndex` 的禁用夹具属于另一个公开 helper，不能代表此分支。Tabs 的 Vue 同名关闭用例仅发 Delete，Backspace、竖排 ArrowDown/Up 和 Home/End 仅 React 覆盖，`activation="manual"` 也有框架侧覆盖差异。Vue Steps 四个交互 spec 只 spy `onUpdate:current`（`tests/vue/Steps.spec.ts:232,257,279,300`），源码在 `packages/vue/src/components/Steps.ts:454–455` 同时发 `change`。如实现相关改动，优先在对应入口扩充原行为用例。上述缺口不作为删除测试的依据。 **复核（2026-12-10）**　已验证。`tests/vue/Steps.spec.ts:232,257,279,300` 四行都是 `'onUpdate:current': onChange`，`packages/vue/src/components/Steps.ts:454–455` 先发 `update:current` 再发 `change`，四个 spec 都没有监听 `change`。原文的裸行号已补上文件路径。O151 改动 Steps 时在原用例里补 `change` 的断言。
- **V-C22-01 · O175**　O175 的实际辅助技术朗读。已验证 status DOM 是否加入。实现后用真实屏读器在 reduce 模式下各执行一次首次 error 和一次已 start 的 finish，确认准确播报且无重复。 **复核（2026-12-10）**　仓内事实已核对。两端的 `error()` 在 `packages/vue/src/components/LoadingBar.ts:102`、`packages/react/src/components/LoadingBar.tsx:115`。其余取决于用户用真实读屏器验收：在 reduce 模式下各执行一次首次 `error` 和一次已 `start` 后的 `finish`，确认播报准确且无重复。验收前 O175 只申报 status DOM 的变化。
- **V-C22-02 · O173、O174**　O173/O174 实施后的收益。以当前实测的增量闭包与 12 例时间窗口为基线，替换后采集相同打包模式、测试模式和覆盖率。 **复核（2026-12-10）**　原文事实已核对。冷启动 `clear()` 探针用 24 个进程重跑，各格的文件数与 gzip 和 O173 的表逐格相同，例如 Vue DOM 根为 3 个文件、979 B gzip；O174 的 54.596 ms 与 42.315 ms 与 B00 一致。留到 O173、O174 实现后，采集相同打包模式、测试模式和覆盖率，与本基线比较。
- **V-C22-03 · D001**　D001 的仓外使用。公开根有现成消费者，当前仓无法证实第三方使用频度。用户逐项决定收窄范围后才做迁移与发布验证。 **复核（2026-12-10）**　仓内事实已核对。D001 列出的候选名在仓内都只出现在定义文件和测试里，源码里仍有引用的名字都是迁移表里保留的替代入口。抽 41 条迁移表达式在发货 dist 上做 316 个用例的新旧输出对照，0 处不一致。其余取决于用户逐项给出仓外使用情况并决定收窄范围，在此之前 D001 只登记，不迁移，不改发布面。
- **V-K05-06 · O034**　ColorPicker 在 iframe 内开面板，先按内层 Escape，再在外层按，记录哪一层收到关闭以及卸载后的监听。菜单已有 iframe Escape 样本，ColorPicker 的绑定仍需独立验证。 **复核（2026-12-10）**　已验证。在应用文档和同源 iframe 文档里各放一个触发器，于 iframe 内打开 ColorPicker 面板后先在 iframe 内按 Escape，再到应用文档的触发器上按，并检查卸载后的监听。React 在两份文档各登记一个 Escape 监听，iframe 内按 Escape 时事件已 `defaultPrevented`、面板关闭、`onOpenChange(false)`、焦点回触发器。Vue 只在应用文档登记，iframe 内按 Escape 不处理，到应用文档再按才关闭并发 `update:open(false)`。有无 ConfigProvider 结果相同，卸载后两份文档都没有残留的 keydown 监听和面板。Vue 侧需要 O034 处理，React 侧不需要。附带事实：两端触发器都没有设 `inert`。 **复核（2026-12-12）**　已验证。O034 实施后，Vue 的 Select、AutoComplete、Cascader、ColorPicker、DatePicker、Mentions、TimePicker、TreeSelect 面板在同源 iframe 内时，应用文档与面板文档各登记 1 个 Escape 条目。Select 与 ColorPicker 的真实 Chromium Escape 均 `defaultPrevented`、发出 `update:open(false)`、关闭并回焦触发器，React 行为保持。打开期间换文档只解绑旧面板文档并登记新文档；锚定样本卸载后，应用文档与两个 iframe 文档的栈和原生 keydown 监听均为 0。
