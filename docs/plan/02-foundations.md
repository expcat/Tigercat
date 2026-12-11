# 主题、语言与基础展示

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

收拢渲染工具、主题变量与词典的重复工作，修复基础组件的状态、语义与文档归属。

## 前置与顺序

不删除公开 helper。先拆纯主题转换与插件依赖，再测 provider 提交；先确认 CLI 迁移命中真实语言子路径，再退掉旧源码注册表。

## 任务表

| 编号 | 波次 | 端   | 任务                                                      | 来源    | 可观察验收                                                           |
| ---- | ---- | ---- | --------------------------------------------------------- | ------- | -------------------------------------------------------------------- |
| O007 | W1   | Core | Core 的样式合并与数组归一化维护两份同序遍历               | K01-F03 | 两端根样式在嵌套数组和 falsy 输入时保持原合并顺序。                  |
| O008 | W1   | 双端 | Vue 等待事件监听器时重复实现 Promise 收尾                 | K01-F04 | 同步、异步及抛错监听均按原约定结算一次。                             |
| O009 | W1   | 双端 | React hooks 与 Vue utils 的内部聚合文件没有导入方         | K01-F05 | 内部聚合文件移除后框架现有入口和类型仍可导入。                       |
| O010 | W5   | 测试 | 类名与 React 受控状态测试重复相同的可观察行为             | K01-F06 | 同一状态转移只挂载一次，保留受控拒绝与类名顺序断言。                 |
| O011 | W5   | 测试 | Core 入口源码 spec 收集时依赖 dist 并重复样式断言         | K01-F07 | 源码 spec 不依赖 dist；安装包另验真实导出。                          |
| O012 | W1   | Core | Tailwind 样式入口经主题注册器加载五个用不到的预设         | K02-F01 | Tailwind 闭包排除五个额外预设，七种预设仍可同步注册。                |
| O013 | W1   | Core | 加载主题预设时提前计算只供评审使用的 accent scale         | K02-F02 | 冷加载不求评审用色阶；显式评审产生相同结果。                         |
| O014 | W1   | 双端 | 一次 ConfigProvider 更新生成两遍主题变量并重复写入样式    | K02-F03 | 一次 provider 提交只生成并写入一份主题变量。                         |
| O015 | W1   | 双端 | 嵌套 provider 更新的监听范围和 scope 生命周期不一致       | K02-F04 | 无关父更新不重写内层；相同宿主合法更新保持 scope 和节点。            |
| O016 | W1   | Core | 全量和嵌套主题变量重复遍历五段配置                        | K02-F05 | 两种变量转换生成相同键值、动效与 easing。                            |
| O017 | W1   | Core | 单独加载 tokens.css 时减少动态效果规则漏掉三项复位        | K02-F06 | 仅加载 tokens.css 时减少动效模式也复位动画延迟、过渡延迟和滚动行为。 |
| O018 | W1   | Core | token 生成器保留已退出的 component registry 路径          | K02-F07 | 重跑生成器得到相同 token 文件，无退出路径。                          |
| O019 | W5   | 测试 | modern 主题测试复制插件和 scope 的断言                    | K02-F08 | 保留插件和 scope 独有的断言，删除重复后四项覆盖达标。                |
| O020 | W1   | Core | 旧 DatePicker 语言注册表只由测试加载                      | K03-F01 | 正式单语言包与日期回退仍可加载，旧注册表无生产或测试导入。           |
| O021 | W1   | Core | Gallery 或 ImageCropper 取一个标签时解析七个语言段        | K03-F02 | 单读 Gallery 或裁剪标签不解析无关段；默认和覆盖文本相同。            |
| O022 | W1   | Core | 分页与徽标模板缺少占位符时仍创建 Intl 格式器              | K03-F03 | 模板无占位符时不创建 Intl，带占位符和零值仍正确格式化。              |
| O023 | W5   | 测试 | 两份 Core i18n spec 重复断言同一组回退与自定义文案        | K03-F04 | 同一回退只验证一次，保留自定义文案与独立 locale 行为。               |
| O024 | W1   | Core | locale scope reset 后旧 handle 的 dispose 会删掉新 handle | K03-F05 | reset 后销毁旧 handle 不移除新 handle。                              |
| O025 | W1   | Core | 空白自定义文案吞掉 Layout 跳转链接和 Sidebar 的默认名称   | K03-F06 | 空白自定义值回落，Layout 与 Sidebar 的可访问名称非空。               |
| O026 | W1   | Core | 语言入口的 ASCII 转义放大 Core 的未压缩发布体积           | K04-F01 | 实际发货 JS 的非 ASCII 文本正确，raw 与 gzip 分开记录。              |
| O027 | W1   | Core | 只导入语言类型也会解析 Floating UI 的声明                 | K04-F02 | 单取 locale 类型的声明图不加载 Floating UI，类型消费仍可编译。       |
| O028 | W5   | 测试 | 语言词典的逐包存在性用例重复遍历同一组键                  | K04-F03 | 遍历一次保留各包完整键与独有结构断言。                               |
| O029 | W1   | Core | 正式词典的聚合文件只有源码目标且未被使用                  | K04-F05 | 按包名分别导入各语言成功，源码聚合无活跃消费。                       |
| O064 | W2   | 双端 | FullscreenButton 覆盖调用方的 disabled                    | C01-F01 | 外部 disabled 的全屏按钮不可点击也不触发请求。                       |
| O065 | W2   | 双端 | Vue CopyButton 未遵守调用方取消点击                       | C01-F02 | 消费方取消点击后 Vue 不复制、不发成功。                              |
| O066 | W2   | 双端 | iframe 目标的全屏状态与退出操作使用了错误文档             | C01-F03 | 在 iframe 内进入及退出的是目标所属文档的全屏。                       |
| O067 | W5   | 测试 | 两端 Button 有重复且不能验证标题所述行为的测试            | C01-F04 | 保留能区分禁用、加载和键盘行为的断言，减少重复挂载。                 |
| O069 | W2   | 双端 | Alert 在首屏关闭、绘制后打开时漏掉状态区域                | C02-F02 | 首屏未打开的 Alert 在绘制后开启也有状态区。                          |
| O070 | W2   | 双端 | React Divider 的空 Fragment 被当成有标签的分隔线          | C02-F04 | 空 Fragment 的 Divider 与无标签分隔线的语义一致。                    |
| O071 | W2   | 双端 | React AvatarGroup 无法计入 memo 包装的 Avatar             | C02-F05 | memo 包装的 Avatar 计入 max 并产生正确的 +1 名称。                   |
| O072 | W5   | 测试 | Result 的 Core 几何用例只把一个常量与自身比较             | C02-F06 | Result 用真实几何输出验证，移除常量自比。                            |
| O073 | W2   | 双端 | 单独导入扩展图标仍携带内置注册表                          | C03-F01 | 只取扩展图标不拉入内置注册表，整注册表的别名与注册仍可用。           |
| O074 | W2   | 双端 | 状态变化时两端二维码重复生成相同 SVG 路径                 | C03-F02 | 仅状态变化时不重建同一 QR SVG path，内容变化正确重绘。               |
| O075 | W2   | 双端 | 纠错重编码时八种掩码重复放置相同数据                      | C03-F03 | 八种掩码复用放置结果，矩阵、评分及选中掩码逐项一致。                 |
| O076 | W5   | 测试 | 两端水印生命周期测试使用四次固定等待                      | C03-F04 | 观察到真实水印变化再断言，卸载后不再更新。                           |
| O077 | W2   | 双端 | 同源 iframe 内的打印根会在外部样式加载前触发打印          | C04-F01 | 目标文档样式完成后才调用 print，保留失败与清理路径。                 |
| O078 | W5   | 测试 | AppShell 测试没有触发侧栏和页签的状态接线                 | C04-F03 | 测试真实点击侧栏和页签，断言状态/事件确实变化。                      |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

### O007 Core 的样式合并与数组归一化维护两份同序遍历

- **现状**　`coerceStyleValue` 的 Array 分支与 `mergeStyleValues` 的 rest 参数循环均按输入顺序递归归一化、跳过无效项、展开嵌套数组。空输入都返回 `undefined`，差别是前者保留单元素数组，后者返回该元素。用当前 Core 根产物做 8 个候选对照样本，覆盖空输入、无效值、cssText、样式对象、单值和多层嵌套，结果一致并保留样式对象引用。 定位于 `packages/core/src/utils/style-values.ts:31`。
- **实施**　Core 的 `mergeStyleValues(...inputs)` 调用 `coerceStyleValue(inputs)`，仅当结果为单元素数组时解包。原 18 行函数改约 4 行。保留两种返回形态、cssText 与对象的合并顺序、对象引用和两套公开签名。
- **收益（估算依据）**　合并约 14 行物理源码，归一化规则只维护一份。没有运行时加速测量。
- **消费方与回归**　直接调用共 127 次，分布于 95 个 Vue 组件文件和 React `Popconfirm.tsx:208`。`coerceStyleValue` 无其他仓内直接调用，两名均从 Core 根发货。典型场景是 Vue Button 透传样式、Modal 遮罩和主体、InputOTP 根节点，以及 React/Vue Popconfirm 内容层。嵌套样式的先后影响最终 Vue DOM 和 SSR 序列化。已有组件 spec、Modal 浏览器用例与两端 Popconfirm 示例继续验证调用接线。API、例子源与生成器无须调整。 `packages/core/src/utils/helpers/index.ts:17` · `packages/react/src/components/Popconfirm.tsx:208` · `packages/vue/src/components/Popconfirm.ts:252` · `e2e/components.spec.ts:12`
- **本地验证**　`pnpm exec vitest run tests/react/Popconfirm.spec.tsx`。

### O008 Vue 等待事件监听器时重复实现 Promise 收尾

- **现状**　`emitWithReturn` 的同步错误分支 `:120–127` 和普通分支 `:129–135` 都等待所有 thenable，按监听器顺序取首个拒绝原因。差异在等完且没有异步拒绝时，同步错误继续传播，普通分支返回 fulfilled 值数组。原始 coverage 显示 `:121` 的同步错误无 thenable 分支命中 1 次，`:125`、`:133` 的拒绝分支命中 0 次。 定位于 `packages/vue/src/utils/emit-with-return.ts:119`。
- **实施**　无 thenable 时按原样返回 `undefined` 或 `Promise.reject(syncError)`。其余共用一个 `allSettled` 收尾，先抛异步拒绝，接着处理储存的同步错误，最后返回 fulfilled 值。处理器顺序、当前 vnode、once 记账和 Vue `handleError` 调用时机按现状保留。
- **收益（估算依据）**　把两个 `Promise.allSettled` 和各自的拒绝查找合为一次，约减少 5–6 行源码。没有运行时加速测量。
- **消费方与回归**　Vue 调用为 `ActivityFeed.ts:286,578,710`、`InfiniteScroll.ts:87`、`CommentThread.ts:269,369`、`ChatWindow.ts:310`。旁支 `hasEmitHandler` 由 `ChartTooltip.ts:136`、`DataTableWithToolbar.ts:209`、`TaskBoard.ts:205`、`ChatWindow.ts:220`、`CommentThread.ts:301–304` 直接消费。React 对应组件直接调用 prop 回调，接线位置为 `ActivityFeed.tsx:205,411`、`InfiniteScroll.tsx:83`、`CommentThread.tsx:215`、`ChatWindow.tsx:180`。两端相关 Demo 与组件文档由原组件维护。此模块无包导出或全局 DOM 依赖，键盘与无障碍断言由原组件 spec 保留。
- **本地验证**　`pnpm exec vitest run tests/vue/{ActivityFeed,InfiniteScroll,CommentThread,ChatWindow}.spec.ts`、`pnpm test:group:advanced --framework vue`、`pnpm test:group:composite --framework vue`。

### O009 React hooks 与 Vue utils 的内部聚合文件没有导入方

- **现状**　`packages/react/src/hooks/index.ts:1–5` 再导出五个 hook，React 根在 `src/index.tsx:385–401` 直接导入叶，组件及 tests alias 也直达叶。`packages/vue/src/utils/index.ts:1–2` 再导出 overlay 和 flatten-vnodes，组件直接导入对应叶。对 2,776 个纳入审查的 Git 跟踪代码文件用已安装 TypeScript `preProcessFile(text, true, true)` 枚举导入与再导出，从导入者目录归一化相对路径，两个聚合目标均为 0 条入边，另用 `rg` 核对别名和动态路径。
- **实施**　直接删两个文件，保留原有叶导入、SSR 接线与公开 hooks 子路径。不计发货字节收益。
- **收益（实测依据）**　可去掉 2 个无人导入的源文件，物理共 7 行。
- **消费方与回归**　React 的发布入口由根具名导出生成，含 `./useControlledState`。Vue flatten 由 Layout、Divider、AvatarGroup、Result、SplitButton、Steps、Breadcrumb、Masonry、Tabs、Splitter、Carousel 调用，调用点见末节。弹层例 `Popover.ts`、`Modal.ts` 从 overlay 叶导入。公开 Demo、技能文档、类型入口和 E2E 使用既有叶或包 API。 `scripts/lib/public-components.mjs:755`
- **本地验证**　`pnpm api:baseline:check`、`pnpm exports:check`、`pnpm exec vitest run tests/react/useControlledState.spec.tsx tests/vue/{LayoutSections,Tabs,Popover}.spec.ts`。

### O010 类名与 React 受控状态测试重复相同的可观察行为

- **现状**　逐对核对归一化函数收到的值、React hook 收到的更新与各 spec 断言。三个文件的重复位置与保留断言见下表。
- **实施**　合并相同输入和输出断言。各层保留能够捕获原回归的最小用例，具体对应如下。
- **收益（估算依据）**　三个文件从 55 条收敛至 46 条，候选减少 9 条。B00 默认模式三文件的窗口依次是 4.055 ms、7.104 ms、104.624 ms。这是各文件执行窗口，删除用例后的墙钟和覆盖率需再测。 `BASELINE.md`
- **消费方与回归**　Core 类名工具由两端广泛调用，这次只减少重复输入用例。React hook 的 50 个组件文件直接导入叶，稳定 setter 进入 `Select/state.ts:177,279,359`、`ImageCropper.tsx:232,367` 的依赖列表。显式子路径还由 React Demo 使用，Vue Demo 演示自身的 `ref/computed` 方案。此改动涉及 spec，公开类型、Demo、两个框架的 SSR/浏览器契约和生成器无改动。 `examples/example/react/src/examples/use-controlled-state/01/App.tsx` · `examples/example/vue3/src/pages/UseControlledStateDemo.vue` · `skills/tigercat/references/shared/api-summary.md:10` · `BASELINE.md`
- **本地验证**　`pnpm exec vitest run tests/core/{class-names,coerce-class-value,compose-classes}.spec.ts tests/react/useControlledState.spec.tsx`、`pnpm test:coverage:report`。

| 用户可观察行为与层              | 最小方案与保留回归                                                                                                                                                                                                                                                                   |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Core 字符串连接、过滤与空白     | `class-names.spec.ts:30–41` 的 JavaScript 表达式先求值再传参，落入 `:6–8` 的字符串连接和 `:20–25` 的真假值路径。`:65–68` 与 `:6–8` 输入相同且断言更弱。保留已含 `0` 的混合输入 `:20–22`，删独立 `:53–55`。保留空输入、内部空白、正负数和 Tailwind 特殊字符。                         |
| Core Vue 型 class 数组及字典    | 删 `coerce-class-value.spec.ts:102–104,108–121` 的 4 条。`:18–20` 保留相同字符串，`:28–30` 保留纯字符串数组，`:50–52,58–60` 保留真假键和全假字典。深层数组和字符串与 map 混用仍由 `:73–85,123–129` 验证。`compose-classes.spec.ts` 单独保护归一化接线。                              |
| React 受控 prop 跟随和组件接线  | 删 `useControlledState.spec.tsx:43–52` 一条，`:71–83` 已断言相同 prop 更新路径并追加释放控制。`:85` 标题写了内部 `setState`，实际 `:91–94` 只观察返回值及回调，可以按行为命名。`:149–159` 的 setter 恒等是文档承诺，`:169–193` 用点击观察 Switch 的 `aria-checked`，两条有独立价值。 |
| React hook 回调、提交与归一化   | 保留同一批 updater、无变化通知抑制、四种受控空值、最新回调、额外参数、无回调时提交，以及 numeric 和 fresh-reference 两种 `postState`。B00 为 17 条全部通过，hook 35/35 statements、19/19 branches。                                                                                  |
| Vue、React 组件绑定与浏览器/SSR | Vue 的 `modelValue`、FormItem 接线及 React 的事件参数分别由组件 spec 保护。原生焦点、Tab 与 Shift+Tab、ARIA 宣告、SSR guards、交互组件 axe 接线与独立 axe 套件照跑。需要补实际子路径契约时，可并入 O004 的发布门禁。                                                                 |

### O011 Core 入口源码 spec 收集时依赖 dist 并重复样式断言

- **现状**　`tests/core/foundation-entry.spec.ts:16–19` 在顶层读忽略的 `packages/core/dist/index.js`，只有 `:28` 的成品 Tailwind 导入检查用它。根 `package.json:33–34` 的两个测试入口直接运行 Vitest，配置将 Core 包名映射到源码。
- **实施**　将成品 Tailwind 导入检查移入现有打包安装验证 `verifyInstalledPackages`，从实际安装包的 Core 根目标读 JS，沿用已有 `./tailwind` 正向导入。源码 spec 保留 `:25–27,29,32–37` 的边界，把 `row-reverse` 断言加到已有布局 CSS case，删除第三个 case。
- **收益（估算依据）**　解除此 spec 对未跟踪构建文件的收集期依赖，现有 3 个 case 可合为 2 个，少 5 条重复断言。B00 默认模式全文件窗口 2.382 ms，且 B00 先构建 Core。 `BASELINE.md`
- **消费方与回归**　Core 根与 Tailwind 子路径服务两端 SSR、主题与示例 CSS，安装 smoke 已有两端 SSR 和 Tailwind 子路径。`release:check` 的 `sideEffects` 检查只涵盖 Vue/React，Core 的 `sideEffects: false` 断言应继续保留。现有类型、组件 E2E、示例与生成器无需迁移。 `scripts/publish-check.mjs:613` · `scripts/check-release-readiness.mjs:39`
- **本地验证**　`pnpm exec vitest run tests/core/{foundation-entry,layout-utils,theme-css-var-aliases}.spec.ts`、`pnpm quality:release`、`pnpm test:coverage:report`。

### O012 Tailwind 样式入口经主题注册器加载五个用不到的预设

- **现状**　`./tailwind` 经 `tailwind-entry.ts:14` 进入插件。插件直接用 `defaultTheme`、`highContrastTheme`，另从 `manager.ts` 导入三个纯转换函数。 `packages/core/src/tailwind-entry.ts:14` · `packages/core/src/tailwind-plugin.ts:4` · `packages/core/src/themes/manager.ts:14` B00 `./tailwind` 入口文件 9,447 B 原始、2,620 B gzip，静态闭包 14 个文件、573,703 B 原始、逐文件 gzip 第 9 级相加 135,431 B。
- **实施**　把 `resolvePresetThemeConfig`、`themeConfigToCssVars`、`themeTransitionValue` 及其必要依赖移到 Core 的纯主题转换文件。插件直接导入，注册器沿用并保留原导出和全部七项同步注册。五个额外预设的基线归因为 16,540 B 原始，默认和高对比两项共 4,091 B 仍使用。实际消费者能否避开共享 chunk、locale 与其他模块的去留，以及整包 tarball 收益，按重打包结果分别记录。
- **收益（估算依据）**　两个内置主题足以生成默认样式和增强对比样式。其余五个预设在当前静态闭包中贡献 16,540 B 原始 JS，该值用于归因，重打包后的原始字节和 gzip 节省量待测。
- **消费方与回归**　Vue 和 React 的 ConfigProvider 仍能直接用七个名字。QRCode 共用主题解析，示例的默认插件与 `createTigercatPlugin({ preset: modernTheme })` 仍能同步生成主题。复核暗色选择器、强制颜色、增强对比、减少动态效果和 SSR 导入。沿用 Core 根类型、Tailwind 子路径及生成文档的 API 契约。 `packages/core/src/themes/index.ts:8` · `packages/core/src/utils/qrcode-utils.ts:93` · `skills/tigercat/references/theme.md`
- **本地验证**　`pnpm size`、`pnpm exec vitest run tests/core/{modern-theme,theme-css-var-aliases,themes-manager,reduced-motion,w9-foundation,qrcode-utils}.spec.ts`、`pnpm quality:release`。

### O013 加载主题预设时提前计算只供评审使用的 accent scale

- **现状**　七个主题文件顶层构造 `*ThemeScale`。默认预设直接读取生成的 `runtimeThemeColors` 等字段，另外六个预设用自己的 light/dark 值。 定位于 `packages/core/src/themes/default/theme.ts:2`、`packages/core/src/themes/modern/theme.ts:2`、`packages/core/src/themes/preset-review.ts:8`。
- **实施**　评审模块按名称读取现有 knobs，仅在 `reviewPreset(preset)` 对内置名执行一次派生。删除每个预设文件的顶层派生。继续接受普通评审输入，保留已公开的 `reviewNamedPreset(preset, scale)`。用独立模块实例采样首载或记调用次数，显式评审单个命名预设应只派生一次。实际冷载耗时需要隔离采样。
- **收益（估算依据）**　仅加载默认预设少算 1 次，加载七个内置预设少算 7 次。O012 若已缩小插件闭包，插件的启动计算由 2 次变为 0 次。属于模块首次求值的次数，尚无毫秒数据。
- **消费方与回归**　主题注册、ConfigProvider、Tailwind 和 Demo 的 light/dark 值应保持一致，默认主题仍经生成 token。不改变已注册自定义主题、未知名的通常警告结果，以及显式评审提供的 scale。Core 根与插件继续支持 SSR 导入。公共 API、文档及 token 生成器无需改变。 `tests/core/w9-foundation.spec.ts:48`
- **本地验证**　`pnpm exec vitest run tests/core/{w9-foundation,theme-contrast,design-tokens,themes-manager,modern-theme}.spec.ts`、`pnpm api:baseline:check`。

### O014 一次 ConfigProvider 更新生成两遍主题变量并重复写入样式

- **现状**　Vue 文档接线 `ConfigProvider.ts:154–178`、React `ConfigProvider.tsx:156–165` → Core document handle `document-config.ts:159–172` → owner paint `103–115`。两端嵌套接线在 Vue `181–211`、React `131–154`。B00 的 manager 29 个用例窗口为 48.165 ms、document-config 7 个为 16.231 ms、Vue provider 25 个为 105.071 ms、React provider 29 个为 138.939 ms，均为各 spec 文件窗口。 定位于 `packages/vue/src/components/ConfigProvider.ts:154`、`packages/react/src/components/ConfigProvider.tsx:131`、`packages/core/src/utils/document-config.ts:103`。
- **实施**　初次创建嵌套 scope 时用已有构造选项及一次 `apply()`。更新和文档挂载令两个 provider 通过 Core 一次提交已验证的主题与色系，直接 setter、独立 handle 和它们现有的同步回调继续照旧。一次 provider 提交少做一遍两种 scheme 的转换、序列化和赋值。
- **收益（估算依据）**　当前实测一次有效提交每个 scope 有 2 次样式赋值。合并后目标为 1 次，双层初次挂载由 4 次变为 2 次。未测布局、帧率或耗时。
- **消费方与回归**　保留合法/未注册主题分支、同文档 owner 的争用与回退、`document=false`、`auto` 的宿主继承、body/host 色系、SSR 和卸载后恢复。确认 provider 后代和命令式反馈读取的 locale/方向/主题一致，两个 ConfigProvider 示例切换继续有效。公开 `TigerThemeScope` 实现方无需增加必填成员。 `packages/core/src/utils/document-config.ts:128` · `packages/core/src/themes/manager.ts:200` · `skills/tigercat/references/theme.md`
- **本地验证**　`pnpm exec vitest run tests/core/{document-config,themes-manager,w9-theme-nest}.spec.ts tests/vue/ConfigProvider.spec.ts tests/react/ConfigProvider.spec.tsx`。

### O015 嵌套 provider 更新的监听范围和 scope 生命周期不一致

- **现状**　Vue 的 watch 以返回新对象的 getter 为来源，读取内层主题与 `props.colorScheme ?? parent.value.colorScheme`。内层未显式指定色系时，父 config 重新合并即使实际色系不变，显式指定主题的内层仍调用 `setTheme` 和 `setColorScheme`。沿用 O014 的成品探针，外层只改主题为 `modern` 或只改 `locale/direction` 时，Vue 内层写 2 次且保留节点，React 内层写 0 次。 定位于 `packages/vue/src/components/ConfigProvider.ts:181`、`packages/react/src/components/ConfigProvider.tsx:131`、`packages/core/src/themes/manager.ts:427`。
- **实施**　Vue 用分开的、按值比较的观察源记录宿主、内层自有主题和实际色系。React 将 host 生命周期与合法主题/色系的参数更新分开，使同一 host 上的合法更新保留 scope。首次标记以及未注册名目前可观测的差异由下述实页验证确认需求，优化先维持现状。
- **收益（估算依据）**　Vue 可跳过只改父主题或 locale 的内层样式事务。React 在继承色系或合法主题变化时可保留内层 scope id 和样式节点。应用次数按 O014 单列。首次绘制、真实用户负载与耗时待测。
- **消费方与回归**　保持两端 locale context 更新、显式嵌套主题的继承、auto 按祖先规则解析、`document=false`、React StrictMode 清理、Vue SSR 和侦听停止。验证 iframe Demo 和依赖最近主题宿主的弹层。关闭或卸载时节点和属性仍归正确 owner。保留两端生命周期覆盖及 a11y 测试。 `packages/core/src/themes/manager.ts:165` · `tests/core/w9-theme-nest.spec.ts:76` · `skills/tigercat/references/theme.md:22`
- **本地验证**　`pnpm exec vitest run tests/core/{document-config,w9-theme-nest}.spec.ts tests/vue/ConfigProvider.spec.ts tests/react/ConfigProvider.spec.tsx`。

### O016 全量和嵌套主题变量重复遍历五段配置

- **现状**　`themeConfigToCssVars` 和 `themeConfigOwnCssVars` 都按同一顺序遍历 typography、radius、shadows、spacing、motion，对同一变量名表查找，并用相同的非空及 CSS 值检查。随后都合入 motion shorthand。全量颜色映射额外发出 6 个 breakpoint 变量，嵌套只发显式颜色。 定位于 `packages/core/src/themes/manager.ts:138`、`packages/core/src/themes/manager.ts:179`、`packages/core/src/themes/manager.ts:110`。
- **实施**　只共享非颜色五段的遍历与 motion shorthand 装配，两个公开转换函数仍各自产生原有的颜色初始映射并供应原有 easing。若 O012 先迁出纯转换，可以在同一文件处理这段重复。
- **收益（估算依据）**　可消除一份 9 行的五段遍历，扣除调用和签名大约净减 5–8 行，减少以后增删字段规则时两处维护。没有运行时节省估计。
- **消费方与回归**　文档级 scope、Tailwind 与 QRCode 使用全量链路，Vue/React 嵌套 provider 使用局部链路。保留 CSS 声明顺序、嵌套断点传播和未指定 easing 的继承结果。无 SSR、子路径、Demo props 或生成器变更，双端嵌套的浏览器和 a11y 套件仍提供接线验收。 `packages/core/src/tailwind-plugin.ts:77` · `packages/core/src/utils/qrcode-utils.ts:93` · `packages/core/src/themes/manager.ts:335`
- **本地验证**　`pnpm exec vitest run tests/core/{themes-manager,w9-theme-nest,theme-css-var-aliases,modern-theme,reduced-motion,qrcode-utils}.spec.ts`、`pnpm test:group:basic`、`pnpm api:baseline:check`。

### O017 单独加载 tokens.css 时减少动态效果规则漏掉三项复位

- **现状**　生成器和 Tailwind 的通用 `prefers-reduced-motion: reduce` 使用相同的两个选择器及 6 个带 `!important` 的 motion/transition 变量，`animation-duration: 0ms`、`animation-iteration-count: 1`、`transition-duration: 0ms` 也相同。插件额外在同一个元素选择器写 `animation-delay: 0ms`、`transition-delay: 0ms`、`scroll-behavior: auto`。 定位于 `packages/core/scripts/generate-tokens.mjs:426`、`packages/core/src/tailwind-plugin.ts:94`。
- **实施**　在现有生成器中维护通用 reduced-motion 的两组声明，生成 CSS 时直接渲染，并生成一个供插件内部导入的对象。复用现有生成流程和 motion shorthand 逻辑，保持选择器和优先级。插件仍注册 Carousel、Dropdown、Progress、Marquee 等组件专用媒体规则。若新增的生成中间对象扩大公开 token 输出，收窄到仅供插件内部使用。 复核补充（2026-12-10）：独立 tokens.css 与插件的三项差异已用 Chromium 计算样式复现；后置同权重作者样式可覆盖复位，实现后按实际生成 CSS 复验正常与 reduce 两种偏好。
- **收益（估算依据）**　两个发布入口已实测存在三项差异。共享一份通用规则可统一 6 个变量与 6 个元素声明，补齐 3 个复位值。尚无浏览器计算样式或用户侧耗时测量。
- **消费方与回归**　插件与独立 `./tokens.css` 都是发货入口，Vue 与 React 的 motion-aware 组件共用 CSS。验收延迟和滚动属性的级联，避免补齐复位影响正常媒体偏好，保留动画运行时、焦点、键盘和 SSR 行为。无需改变公共子路径或 Figma/原始 JSON。用生成器更新受影响的产物并复核主题文档。 `BASELINE.md:149` · `skills/tigercat/references/theme.md#motion`
- **本地验证**　`pnpm tokens:build`、`pnpm tokens:check`、`pnpm exec vitest run tests/core/{reduced-motion,animation,transition,design-tokens}.spec.ts`、`pnpm quality:release`。

### O018 token 生成器保留已退出的 component registry 路径

- **现状**　跟踪的 `tokens.json` 顶层只有 primitive、semantic、runtime。生成器仍读取 `rawTokens.component` 并调用 `filterUnreadComponentTokens`，其 allowset 恒为空，之后构造的解析表也没有 component。 定位于 `packages/core/scripts/generate-tokens.mjs:27`、`packages/core/scripts/check-contrast.mjs:99`、`tests/core/w9-foundation.spec.ts:197`。
- **实施**　删除空 allowset、过滤函数、`rawTokens.component` 分支、引用识别/命名的废弃分支及其用例。移除透传 normalizer。在 token 入口注释改用当前三组名称。保留生成的 canonical CSS、Figma reference、对比检查和合约用例。
- **收益（估算依据）**　约 20–30 行生成器与校验脚本代码可删，另可去掉 1 个只覆盖空 allowset 的测试。预期四个生成物逐字节一致，发布体积无预计变化。
- **消费方与回归**　Tailwind 组件样式直接使用运行时的 `--tiger-component-*` 尺寸变量。生成器脚本及过滤函数不在 B00 Core tarball。两端组件、示例和 SSR 依赖的生成结果按字节检查，Figma、CSS、TS、forced colors 四个产物由同一生成器核对。 `packages/core/src/tailwind-plugin.ts:136` · `tests/core/design-tokens.spec.ts:13` · `BASELINE.md:2322`
- **本地验证**　`pnpm tokens:check`、`pnpm exec vitest run tests/core/{design-tokens,w9-foundation,theme-contrast,theme-css-var-aliases}.spec.ts`、`pnpm api:baseline:check`。

### O019 modern 主题测试复制插件和 scope 的断言

- **现状**　对照如下。文件末尾 ChatWindow 的消费断言与双端组件示例有不同责任，继续保留。 定位于 `tests/core/modern-theme-interaction.spec.ts:33`、`tests/core/modern-theme.spec.ts:59`、`tests/core/themes-manager.spec.ts:183`。
- **实施**　按表移两项独有断言，删三个用例和不再需要的捕获插件/清理 setup。保留两端实际接线、初次 DOM scope、dark、SSR、交互、焦点和 ARIA 层的现有覆盖。
- **收益（估算依据）**　可合并 3 个重复用例并保留其两项独有断言，`modern-theme-interaction` 从 4 个减到 1 个，连同重复 setup 大约净减 50–60 行。B00 三个完整文件窗口分别为 18.768 ms、6.079 ms、48.165 ms，删减后的节省没有测量。
- **消费方与回归**　改动限于 Core 测试。继续覆盖发货插件的工厂及默认对象、Core scope、双端示例中的命名主题用法。聚合 coverage 中 branches 为 76.59%，距 76% 阈值 0.59 个百分点，定向用例通过后仍须重跑现有门禁。无类型、Demo、发布路径或生成器调整。 `tests/core/modern-style-components.spec.tsx` · `BASELINE.md:4998`
- **本地验证**　`pnpm exec vitest run tests/core/{modern-theme,modern-theme-interaction,themes-manager,document-config}.spec.ts tests/core/modern-style-components.spec.tsx`、`pnpm test:coverage:report`。

| 可观察行为                                           | 重复用例                                     | 保留层与需补入的断言                                                                                                                            |
| ---------------------------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 默认插件使用默认半径，且无第二套 style 开关          | interaction `42–46`                          | Core modern-theme 检查 `tigercatPlugin`，并对无选项 `createTigercatPlugin()` 使用同组断言                                                       |
| 工厂可在 `:root` 使用 modern 半径                    | interaction `48–52`                          | Core modern-theme 已检查 `--tiger-radius-md:12px`，补入独有 `--tiger-radius-lg:16px`                                                            |
| 用户可在文档切换 modern、default，主题属性和半径跟随 | interaction `54–69`                          | themes-manager 已检查同一切换和无额外 style 属性。旧 interaction 用例只调用 dispose，恢复行为由现有 manager 与 document-config 生命周期用例覆盖 |
| 组件消费变量且无单独 modern class 层                 | interaction `73–79`，modern-style-components | 保留 ChatWindow 的渲染断言和两端 Button/Input/Card 各自的绑定，保留双端 ConfigProvider 生命周期及浏览器、a11y 用例                              |

### O020 旧 DatePicker 语言注册表只由测试加载

- **现状**　13 个正式 locale 各自直接引用相应日期文件的同一个 `datePicker` 对象，文案由每语言一个 29 行日期文件维护。已从各自 manifest ESM 目标导入，确认 13 个日期对象都含 18 个标签、嵌套 id 与顶层相同。旧 barrel 无调用，注册表另外导入全部 13 个日期文件，维护两张 Map，并按小写地区码、语言码选词，例如 `zh` 命中简体。 定位于 `packages/core/src/utils/i18n/locales/zh-CN.ts:6`、`packages/core/src/utils/i18n/datepicker-locales/registry.ts:32`、`packages/core/package.json:37`。
- **实施**　删除这 72 行。把 `datepicker-i18n.spec.ts` 的标签覆盖循环改读已在 Core i18n spec 导入的正式包，可与该文件 13 包日期 id 的循环合并。保留相同键集合、非空、与英文相同的六个 `OK` 例外和直接传裸日期 preset 的验收。去掉仅校验旧 Map 的通用中文用例。以 `defineLocale(overrides, enUS)` 和 `frFR.datePicker` 代替源码别名里的旧法语入口。现有用例漏传必需的 base，运行时会直接返回 override，改后才验证继承。现有日期 spec 的 7 个用例窗口为 3.176 ms，删改后的时间未测。 `tests/core/datepicker-i18n.spec.ts:12` · `tests/core/i18n-locales.spec.ts:309` · `tests/core/i18n-locales.spec.ts:580` · `packages/core/src/utils/i18n/define-locale.ts:10` · `BASELINE.md:4369`
- **收益（实测依据）**　旧 barrel 为 13 行，注册表为 59 行，合计 72 行可删。该分支已从发货 JS 移除，预计生产 gzip 收益为 0 B。
- **消费方与回归**　两端 DatePicker、SchemaForm 的 DatePicker 接线、Core 的 `resolveDatePickerError` 继续使用同一英文日期叶。现用同一套日期键和翻译，保留默认日期、格式化、日历和快捷按钮的可访问名称。Vitest 的旧路径别名只有上述法语用例在运行时使用，在 O020 移除该用例时一并清理该别名，并用 O257 验证迁移后的导入。CLI 用例中的旧路径是迁移输入字符串，迁移逻辑、历史文档和安装 smoke 中的隔离检测继续有各自的作用。 `packages/core/src/utils/datepicker-controller.ts:374` · `vitest.config.ts:70` · `tests/core/w10-shell.spec.ts:17` · `docs/MIGRATION-3.0.md:18` · `docs/MIGRATION.md:1221` · `scripts/publish-check.mjs:965`
- **本地验证**　`pnpm test:group:form -- --filter datepicker`、`pnpm exec vitest run tests/core/{datepicker-i18n,i18n-locales,define-locale}.spec.ts tests/vue/example-zh-cn-locale.spec.ts tests/react/example-zh-cn-locale.spec.tsx`、`pnpm quality:release`。

### O021 Gallery 或 ImageCropper 取一个标签时解析七个语言段

- **现状**　`basicLabel` 每次生成 1 个外层映射、7 个组映射，同时调 7 个 getter。完整语言包让这些 getter 合并各段。 `packages/core/src/utils/i18n/w9/basic-labels.ts:16` · `packages/core/src/utils/locale-utils.ts:199` · `packages/react/src/components/Gallery.tsx:33` · `packages/vue/src/components/Gallery.ts:56` · `packages/react/src/components/ImageCropper.tsx:443` · `packages/vue/src/components/ImageCropper.ts:472` 五个 W9 文件实为 311 行（53 + 101 + 52 + 67 + 38）。
- **实施**　先把 `basicLabel` 改为按组选一个段，固定键直接返回，再在两个 Gallery 中各取一次计数模板。Gallery 按共同使用的 image 段解析 open/list，单图 alt 优先和 `0 / 0` 保留。其他消费者按需要直接使用表中对应的现有 Core getter，例如 React Form 已持有 `validationMessages`，双端 NotificationBell 可复用解析后的未读文案。完整 `getW9DataLabels` 的四次 CodeEditor 读取可用一个局部值降至一次，若需要为其单独优化则有 14 → 11 的解析次数目标。所有数字为调用量，不换算成浏览器 ms。 `packages/react/src/components/Form.tsx:132` · `packages/core/src/utils/i18n/w9/data-labels.ts:70` 复核补充（2026-12-10）：全树合并的性能扩展须先有实际页面证据，本任务只处理取一个语言段的调用。
- **收益（估算依据）**　现状每次取 Gallery 标签实测读取 7 个词典段。两端 Gallery 的计数模板与缩略图回退共用后，N=100 张无 alt 图片在 Gallery 自身一次渲染中的词典段读取可由 721 次降至 1–2 次。页面耗时与其他子组件工作量未测。
- **消费方与回归**　两个框架及上表中的 Core 入口。`basicLabel` 从 image-utils、`getW9DataLabels` 从 w9-data 进入根。保留官方/自定义语言、fallback、可访问名称、键盘导航及 SSR，不改公开对象和主题常量的可写绑定。Gallery 和 ImageCropper 的示例直接消费组件。现有 Gallery 双端测试覆盖计数、缩略图焦点和预览，输入都有 alt，验收可在保留用例中换一张无 alt 的图并断言其按钮使用 `2 / 3` 等当前计数模板。 `tests/react/w9-t02.spec.tsx:175` · `tests/vue/w9-t02.spec.ts:218` · `skills/tigercat/references/examples/gallery.md` · `skills/tigercat/references/examples/image-cropper.md`
- **本地验证**　`pnpm exec vitest run tests/core/{w9-basic,w9-feedback-layout}.spec.ts`、`pnpm test:group:basic -- --filter imagecropper`、`pnpm test:group:data -- --filter w9-t02`。

| Getter                    | 单次读取 | 实际使用方与使用字段                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------- | -------: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `basicLabel`              |        7 | 上述 Gallery、ImageCropper。ImagePreview 组与 QRCode 组还有 Core 或双端测试消费，保留根导出与所有组。                                                                                                                                                                                                                                                                                                                                                                                                     |
| `getW9FormLabels`         |       10 | `packages/react/src/components/Form.tsx:351` / `packages/vue/src/components/Form.ts:411` 只取 `errorSummary`。                                                                                                                                                                                                                                                                                                                                                                                            |
| `getW9DataLabels`         |       14 | `packages/react/src/components/NotificationBell.tsx:58` / `packages/vue/src/components/NotificationBell.ts:62` 只取未读模板。双端 `packages/react/src/components/AssigneePicker.tsx:56` / `packages/vue/src/components/AssigneePicker.ts:62` 用目录空态、列表名和 `table.selectionCountText`。双端 Table `packages/react/src/components/Table/w9-panel.tsx:59` / `packages/vue/src/components/Table/w9-panel.ts:54` 用本表标签。Core `packages/core/src/utils/w9-data.ts:1316` 用 `common.dragMoveText`。 |
| `getFeedbackLayoutLabels` |        9 | `packages/react/src/components/Sidebar.tsx:91` / `packages/vue/src/components/Sidebar.ts:120` 用 common 的展开、收拢标签。 `packages/react/src/components/Resizable.tsx:382` / `packages/vue/src/components/Resizable.ts:335` 用 `imageEditor.cropSizeText`。                                                                                                                                                                                                                                             |
| `getNavLabels`            |        5 | `packages/react/src/components/popup-menu-items.tsx:109`、Vue `packages/vue/src/components/ContextMenu.ts:670` / `packages/vue/src/components/Dropdown.ts:258` 只取 `common.dangerText`。Core 默认参数另读公开的 `navLabels.dangerItem`。 `packages/core/src/utils/popup-menu-utils.ts:76`                                                                                                                                                                                                                |

### O022 分页与徽标模板缺少占位符时仍创建 Intl 格式器

- **现状**　13 个正式语言的分页总数模板都只有 `{total}`。Core `formatPaginationTotal` 总是先取 plural，再计算 3 个数字，即便模板没有 start、end 或 plural。 定位于 `packages/core/src/utils/locale-utils.ts:168`、`packages/core/src/utils/locale-utils.ts:303`、`packages/core/src/utils/locale-utils.ts:893`。 复核补充（2026-12-10）：分页基线在无占位模板下同样构造 3 个 NumberFormat 和 1 个 PluralRules。
- **实施**　让每次替换只在命中其占位符时执行数字或复数格式化，沿用首次替换以及 total、start、end、plural 的顺序。徽标 `{plural}` 仍采用英文 `s` 规则，分页复数仍给 Intl category。带四个占位符的模板保持 3 + 1，有 count、没有 plural 的 badge 为 1 + 0。无需全局 formatter 缓存。 `tests/core/pagination-utils.spec.ts:67`
- **收益（估算依据）**　实际观测分页全量模板缺少范围和复数项时仍创建 3 个 NumberFormat、1 个 PluralRules。最小改动后同输入预期为 1 个 NumberFormat、0 个 PluralRules。应用总耗时待测。
- **消费方与回归**　Core `packages/core/src/utils/pagination-utils.ts:231`，双端 Pagination `packages/react/src/components/Pagination.tsx:292` / `packages/vue/src/components/Pagination.ts:492`、List `packages/react/src/components/List.tsx:405` / `packages/vue/src/components/List.ts:475`、Table `packages/react/src/components/Table/render-pagination.tsx:44` / `packages/vue/src/components/Table/render-pagination.ts:42` 走总数模板，Table 的组合组件 DataTableWithToolbar 沿用。双端 Badge `packages/react/src/components/Badge.tsx:60` / `packages/vue/src/components/Badge.ts:170`、CommentThread `packages/react/src/components/CommentThread.tsx:539` / `packages/vue/src/components/CommentThread.ts:788`、NotificationCenter `packages/react/src/components/NotificationCenter.tsx:504` / `packages/vue/src/components/NotificationCenter.ts:684` 依靠徽标格式保持标签或 ARIA。固定相同 Node/Intl 版本验证 SSR 与客户端文案，保留用户传的范围模板和局部 locale。 `skills/tigercat/references/examples/pagination.md`
- **本地验证**　`pnpm exec vitest run tests/core/pagination-utils.spec.ts`。

### O023 两份 Core i18n spec 重复断言同一组回退与自定义文案

- **现状**　两份 Core spec 各调相同公开 getter，有下列重叠。`define-locale.spec.ts` 的「新 section」用的是已经存在的 `enUS.drawer`，只重复覆盖覆写。 定位于 `tests/core/define-locale.spec.ts:53`、`tests/core/define-locale.spec.ts:85`、`tests/core/i18n-locales.spec.ts:423`。
- **实施**　将 5 个重叠 Core 用例收进对应的 custom-text-labels 保留用例，再将 `defineLocale` 的两条伪覆盖并入真实 override 现有用例、删除多余样本。Test windows 为 Core i18n 46 个用例 20.084 ms、custom Core 43 个 13.147 ms、defineLocale 8 个 3.464 ms。Vue/React custom 分别是 29 个 255.599 ms 和 28 个 131.578 ms，示例各 5 个 72.201 ms 和 67.390 ms。这些是各文件最早开始到最后结束的用例窗口，不能估作墙钟节省。 `BASELINE.md:4264` · `BASELINE.md:4365` · `BASELINE.md:4410` · `BASELINE.md:4874` · `BASELINE.md:4706`
- **收益（估算依据）**　合并 Core 的 5 对用例，另有 2 个 `defineLocale` 用例的标题声称覆盖未构造的输入。现有路径窗不足以推算删后时间或覆盖率。
- **消费方与回归**　保留两端 ConfigProvider 同步、异步和防竞态接线测试，测试中的 DOM 与 a11y 验收也仍在各端执行。Scope 旧 handle 的用例归 O024，旧 DatePicker 词典用例归 O020。V8 中 locale-utils 是 161/172 statements、110/111 functions、82/103 branches、149/155 lines，locale-merge 已有 32/33 branches。全仓 branches 76.59%，阈值 76%，差 0.59 个百分点。实现后要看保留用例和覆盖率。 `tests/vue/ConfigProvider.spec.ts:117` · `tests/react/ConfigProvider.spec.tsx:193` · `BASELINE.md:4998` · `BASELINE.md:5412` · `BASELINE.md:5364`
- **本地验证**　`pnpm exec vitest run tests/core/{i18n-locales,custom-text-labels,define-locale}.spec.ts tests/vue/custom-text.spec.ts tests/react/custom-text.spec.tsx`、`pnpm test:coverage:report`。

| 用户可观察行为                                                 | 重复对照                                                                                   | 保留的验证                                                                                                                                                     |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Code 回退到英文，完整 zh-CN 对象给中文，而只有 id 的对象用英文 | `tests/core/i18n-locales.spec.ts:330` 与 `tests/core/custom-text-labels.spec.ts:143`，2 对 | 在 custom-text-labels 验默认、zh-CN 与实例覆盖，迁入独有的滚动区名字 `Code` / `代码`。                                                                         |
| ColorPicker 回退到英文，完整对象决定触发名称                   | `tests/core/i18n-locales.spec.ts:350` 与 `tests/core/custom-text-labels.spec.ts:275`，2 对 | 保留默认语言对照、`Color swatches`、zh-TW/ja-JP 的两个不同值和三层实例覆盖。后两份词典的字面值由 O028 的语言预设数据用例验证。                                 |
| `defineText` 只返回提供的文案，不补默认字段                    | `tests/core/i18n-locales.spec.ts:567` 与 `tests/core/custom-text-labels.spec.ts:354`，1 对 | custom-text-labels 合并结构断言和空输入，保留缺省 `locale`、`direction`、`datePicker`，以及 `tests/core/i18n-locales.spec.ts:458`。                            |
| 框架实例和 Provider 的优先级及 ARIA                            | `tests/react/custom-text.spec.tsx:25` 与 `tests/vue/custom-text.spec.ts:25`                | 两端分别渲染 Modal、Pagination、Select 等，验证 context 传递、`labels`、显式文字 props 和键盘/ARIA。保留 Vue 独有的 InfiniteScroll loading、两端实际事件序列。 |
| 官方语言贯穿示例                                               | `tests/react/example-zh-cn-locale.spec.tsx` 与 `tests/vue/example-zh-cn-locale.spec.ts`    | 两端分别挂载自己的 playground Demo、ConfigProvider 和真实子组件，保留英文默认、简繁切换、局部覆盖与数据到 DOM 的回归路径。                                     |

### O024 locale scope reset 后旧 handle 的 dispose 会删掉新 handle

- **现状**　`reset()` 清空栈并把 `nextId` 归零，`dispose()` 按捕获条目的 id 找索引。实际发货入口创建 A、reset、创建 B 后 `getLocale().common.okText` 是 `B`；随后销毁旧 handle A，`getLocale()` 变为 `undefined`。 定位于 `packages/core/src/utils/i18n/global-locale.ts:23`、`packages/core/src/utils/i18n/index.ts:22`、`api-reports/public-api-baseline.json:1003`。
- **实施**　用 `stack.indexOf(entry)` 找当前 handle 对应对象，移除内部 id 和计数器。查找仍为线性。继续从最上面取有效语言，已清理的 handle 重复 dispose 与跨 scope 调用互不影响。用原 spec 补一个 reset → 新 handle → dispose 旧 handle 的回归，可捕获已复现的错误。
- **收益（实测依据）**　以条目本身标识所有者，可去掉递增 id、reset 计数和 id 匹配，避免异步清理旧 handle 时使新语言丢失。未发现仓库内的组件调用。
- **消费方与回归**　发货 Core 根、可能使用此公开 API 的服务端请求作用域及应用显式持有的 handle。仓内的两个框架使用各自 context 与 document-config 持有文档 owner，这条错误没有出现在现用 ConfigProvider 链路。不涉及组件 props、焦点、ARIA、Demo 或发布子路径。 `packages/core/src/utils/document-config.ts:128` · `BASELINE.md:5362`
- **本地验证**　`pnpm exec vitest run tests/core/global-locale.spec.ts`。

### O025 空白自定义文案吞掉 Layout 跳转链接和 Sidebar 的默认名称

- **现状**　`resolveLocaleText` 拒绝空白候选。两个调用把同一个候选同时用作 fallback，最终仍返回空白。 定位于 `packages/core/src/utils/locale-utils.ts:1`、`packages/core/src/utils/locale-utils.ts:661`、`packages/react/src/components/Layout.tsx:155`。
- **实施**　分别将现有默认值 `Sidebar`、`Skip to main content` 作为 `resolveLocaleText` 的 fallback，将可选本地化文案只传为候选。去掉两处重复读取，并保留有效翻译的原文字和跳转目标。
- **收益（实测依据）**　两个 getter 各重复读取一次同一字段，修复后无有效文案的顶层跳转链接与默认 Sidebar 恢复可访问名称。
- **消费方与回归**　两个函数由 Core 根公开。保持双端顶层 Layout 真正拥有 main 时画跳转链接、嵌套 Layout 的规则，以及 Sidebar `aria-labelledby`、显式 `aria-label` 和地标类型的行为。双端 LayoutSections 已保护目标 id 的 SSR/DOM 一致性、语言包与 Sidebar 名称、地标和 axe。 `api-reports/public-api-baseline.json:2464` · `packages/core/src/utils/layout-utils.ts:184` · `tests/react/LayoutSections.spec.tsx:200` · `tests/vue/LayoutSections.spec.ts:169` · `skills/tigercat/references/examples/layout.md`
- **本地验证**　`pnpm test:group:layout -- --filter LayoutSections`。

### O026 语言入口的 ASCII 转义放大 Core 的未压缩发布体积

- **现状**　Core tsup 以同一份入口表编译 13 个子路径，esbuild 省略 `charset`，默认写 ASCII。泰语源码 778 个字符串叶的 UTF-8 合计 28,181 B，进 dist 后单文件 74,879 B，出现 8,898 处四位 `\u` 转义。英文入口引用共享 chunk，静态闭包两文件，原始 30,337 B、逐文件 gzip 之和 8,843 B。 定位于 `packages/core/tsup.config.ts:4`、`scripts/lib/public-components.mjs:684`、`packages/core/src/utils/i18n/locales/th-TH.ts:8`。
- **实施**　在 Core tsup 的 `esbuildOptions` 设置 `charset: 'utf8'`，保持现有入口与词典字面量。直接获取 dist 时，泰语少 26,696 B 原始 / 768 B gzip，阿语少 30,687 B / 906 B。下游重打成 ASCII 时，拿新的 UTF-8 zh-CN dist 按 B00 复打为 33,900 B / 10,103 B，当前为 33,900 B / 10,104 B。下游自行设置 UTF-8 才能得到上表右列的字符集差值。 `packages/core/tsup.config.ts:4`
- **收益（实测依据）**　Core 完整包的 unpacked 减少 110,187 B（2.61%），packed 减少 7,306 B（0.74%）。应用重打包的传输量取决于下游编译的字符集。收益主要来自泰语、阿语及中日韩语。
- **消费方与回归**　全部 Core 用户、Vue 与 React 的独立语言入口与 ConfigProvider，及 Node SSR 的真实包消费。两端安装 smoke 的 zh-CN 正向标记匹配成品里的 `\u4ECA\u5929`。实测现有 smoke 参数会把 UTF-8 成品重新转义成该标记。若同步调整 smoke 字符集，应验同一文案对应的两种编码，继续阻断混入其他语言与旧注册表。两端日期、RTL 和标签值用既有测试验收，导出、声明、Skill 和示例用法无需变更。 `scripts/publish-check.mjs:912–931` · `packages/core/package.json:37`
- **本地验证**　`pnpm quality:release`、`pnpm size:check`。

| 语言入口            |            发货入口 ASCII → UTF-8 |        下游具名消费 ASCII → UTF-8 |
| ------------------- | --------------------------------: | --------------------------------: |
| en-US（入口薄文件） |                 66 / 73 → 66 / 73 |   24,888 / 8,445 → 24,871 / 8,451 |
| zh-CN               | 39,255 / 10,405 → 30,295 / 10,004 |  33,900 / 10,104 → 24,940 / 9,656 |
| zh-TW               | 39,462 / 10,525 → 30,433 / 10,111 |  34,053 / 10,200 → 25,024 / 9,738 |
| ja-JP               | 48,832 / 11,098 → 35,114 / 10,623 | 43,423 / 10,802 → 29,705 / 10,284 |
| ko-KR               | 44,656 / 10,724 → 33,416 / 10,277 |  39,247 / 10,424 → 28,007 / 9,931 |
| th-TH               | 74,879 / 11,506 → 48,183 / 10,738 | 69,470 / 11,231 → 42,774 / 10,440 |
| vi-VN               | 41,143 / 10,207 → 34,336 / 10,012 |   35,734 / 9,900 → 28,927 / 9,666 |
| id-ID               |   31,928 / 9,500 → 31,917 / 9,506 |   26,519 / 9,149 → 26,508 / 9,151 |
| es-ES               |   33,563 / 9,924 → 33,066 / 9,915 |   28,154 / 9,599 → 27,657 / 9,589 |
| fr-FR               | 35,154 / 10,077 → 34,052 / 10,061 |   29,745 / 9,751 → 28,643 / 9,717 |
| de-DE               | 33,761 / 10,058 → 33,352 / 10,060 |   28,352 / 9,708 → 27,943 / 9,706 |
| pt-BR               |   34,139 / 9,933 → 33,187 / 9,911 |   28,730 / 9,612 → 27,778 / 9,584 |
| ar-SA               | 68,342 / 11,362 → 37,655 / 10,456 | 62,933 / 11,092 → 32,246 / 10,108 |

### O027 只导入语言类型也会解析 Floating UI 的声明

- **现状**　13 个发货 `locales/<id>.d.ts` 的第 1 行导入共享的 `TigerLocale`，第 2 行裸导入 `@floating-ui/dom`。共享 `locale-PCqhhkwu.d.ts` 第 1 行从该包具名导入 `MiddlewareData`、`ReferenceElement`、`Middleware`，同文件含定位 wrapper 的声明。正常安装时通过，读取 Core 声明 72,082 B 和 Floating UI 的 dom/core/utils（4 文件，共 34,514 B）。 定位于 `packages/core/src/types/locale.ts:1`、`packages/core/src/types/datepicker.ts:5`、`packages/core/src/types/timepicker.ts:2`。
- **实施**　把 `FloatingPlacement` 字符串联合挪到纯类型叶，并让日期、时间类型直接取该类型。原 `utils/floating.ts` 显式重导出同名类型。隔离副本以原 tsup 多入口配置跑 `--dts-only` 后，13 个入口均少 27 B 且保持声明导出，语言声明的共享文件从 71,885 B 降至 64,834 B。上述 ar-SA 探针改读试作，Core 声明为 65,004 B，Floating UI 声明 0 文件。隐藏 Floating UI 时也通过。30 个 Core 声明的 unpacked 字节合计 1,580,134 → 1,578,723 B，包内还有根定位 API 的类型，静态测得的消费闭包差额不能乘 13 算包体。 `packages/core/src/utils/floating.ts:44` · `packages/core/src/utils/index.ts:59`
- **收益（实测依据）**　隔离试作下单个语言的 TypeScript 声明闭包减少 41,592 B 和 4 个外部声明文件。Core 全部声明原始 B 减少 1,411，JS 运行时收益为 0 B。编译耗时未测。
- **消费方与回归**　影响所有独立 locale 类型消费者与两端 DatePicker、TimePicker 的类型接线。试作的根类型探针仍能消费 `FloatingPlacement`、`FloatingResult`、`TigerLocale`，且根仍解析真实 Floating UI 类型。正式落地应保持两个框架根的类型、布局位值和定位 API。示例调用不需要迁移。DTS 继续由构建生成，API 报表用生成器核对。
- **本地验证**　`pnpm api:baseline:check`、`pnpm quality:release`。

### O028 语言词典的逐包存在性用例重复遍历同一组键

- **现状**　现有遍历以 en-US 的字符串路径为基准，只检查 12 个非英文包的所需路径和意外照搬英文。独立存在性用例同时保护英文键。Select 用例另禁止 4 个专属层级键进 Select。 定位于 `tests/core/i18n-locales.spec.ts:126`、`tests/core/i18n-locales.spec.ts:223`、`tests/core/i18n-locales.spec.ts:309`。
- **实施**　把 6 个存在性用例收进现有叶遍历，保留需要稳定的英文路径和 Select 反向断言。保留各端和 Core 的具体译文、调用及回退验收。用现有实现核对原回归。
- **收益（实测依据）**　重叠。6 个用例有 27 个非日期字段的逐包 `toBeDefined`，其中 12 × 27 = 324 条对非英文包的断言已被现有叶遍历包含。B00 中这 6 个用例的 duration 加总 2.568 ms，含 Select 否定断言，删改后墙钟与覆盖率尚未测量。 `BASELINE.md:4410`
- **消费方与回归**　第 38 行法语日期别名和旧注册表用例按 O020 单独迁移。保留 Core 合并、显式覆盖、方向与真实双端 Provider 的接线、SSR、ARIA 和日期焦点，不改发布路径、示例及生成器。基线 B00 词典文件各为 1/1 statements，只说明加载了对象。 `BASELINE.md:5365` · `tests/vue/example-zh-cn-locale.spec.ts` · `tests/react/example-zh-cn-locale.spec.tsx`
- **本地验证**　`pnpm exec vitest run tests/core/i18n-locales.spec.ts tests/core/datepicker-i18n.spec.ts tests/vue/example-zh-cn-locale.spec.ts tests/react/example-zh-cn-locale.spec.tsx`、`pnpm test:coverage:report`。

| 原断言或回归                                                                                                                                                                        | 保留的验收                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pagination 总数、Table 查找、ColorPicker 三项、Common 结束文字、QRCode 四项与 Timeline 待定，以及 Select 8 项、Cascader 和 TreeSelect 各 4 项有定义（223–258、276–282、293–307 行） | 现有叶遍历查每个非英文包缺键。将 27 条既有路径对 en-US 做一次集中断言，覆盖英文单独漏键与 13 包同时删键。现有 en-US／zh-CN 的 Select 和 ColorPicker 具体文案仍保留。 |
| Select 混入 `levelLabel`、`backText`、`expandAriaLabel`、`collapseAriaLabel`（245–248 行）                                                                                          | 保留四项禁止语义，对包括 en-US 在内的每个包检查。这个断言也能捕获所有包同时误加和显式 `undefined`。                                                                  |
| 日期包 id 不符或日期键缺少（309–314 行与日期专用 spec）                                                                                                                             | 沿 O020 保留 id 校验，把日期专用的 18 个键、非空和六个 `OK` 例外放到正式包矩阵一次执行。单独保留真实 getter 对裸日期 preset、顶层 id 优先及局部覆盖的行为。          |

### O029 正式词典的聚合文件只有源码目标且未被使用

- **现状**　`locales/index.ts:12–24` 转接 13 个具名，Core 根 i18n 选择独立子路径。tsup 和 exports 都由逐 id 表生成，未登记该聚合入口。 定位于 `packages/core/src/utils/i18n/locales/index.ts:12`、`packages/core/src/utils/i18n/index.ts:6`、`scripts/lib/public-components.mjs:684`。
- **实施**　移除内部聚合文件，以现有入口事实表维护发布子路径。Vitest 的前缀仍服务 13 个单语言源码导入。日期旧聚合文件的生命周期属于 O020。
- **收益（实测依据）**　可移除 `locales/index.ts` 的 24 行重复清单，现有发布物体积收益为 0 B。
- **消费方与回归**　仓内无实际聚合消费，外部公开导入已有 13 个按语言入口。O257 用真实安装包验证迁移器为旧导入生成的语言子路径和具名绑定。
- **本地验证**　`pnpm exports:check`、`pnpm api:baseline:check`、`pnpm exec vitest run tests/core/i18n-locales.spec.ts`、`pnpm quality:release`。

### O064 FullscreenButton 覆盖调用方的 disabled

- **现状**　`packages/react/src/components/FullscreenButton.tsx:49` 先展开原生属性再写入 `disabled={!supported}`。 `packages/vue/src/components/FullscreenButton.ts:82` 展开 attrs 后也仅按 `supported` 写入禁用值。
- **实施**　合并能力状态与调用方禁用状态，处理 Vue 原生布尔属性的表达。预计两端各修正一处属性赋值，不声称包体或耗时下降。
- **收益（实测依据）**　避免明确禁用的按钮仍触发点击及全屏请求，未估算性能收益。
- **消费方与回归**　消费方是两端公开组件及其原生按钮属性。需要保留不支持全屏时的禁用、未禁用时操作、SSR 和无障碍属性。以前依赖禁用按钮仍响应点击的代码会观察到行为改变。
- **本地验证**　`pnpm exec vitest run tests/react/FullscreenButton.spec.tsx tests/vue/FullscreenButton.spec.ts`。

### O065 Vue CopyButton 未遵守调用方取消点击

- **现状**　`packages/vue/src/components/CopyButton.ts:28` 的内部处理不读取事件， `packages/vue/src/components/CopyButton.ts:48` 经 `mergeProps` 合并调用方处理。 `packages/react/src/components/CopyButton.tsx:32` 调用用户处理后检查 `defaultPrevented`。Chromium 中两端调用方均执行一次 `preventDefault()`：React 写入剪贴板 0 次、成功事件 0 次。
- **实施**　Vue 内部处理接收原点击事件并在 `defaultPrevented` 时返回，保持调用方处理仅执行一次。无需修改共享剪贴板工具，也无可量化的包体或运行时收益。
- **收益（实测依据）**　消除 Vue 与 React 的复制行为差异，未估算性能收益。
- **消费方与回归**　Vue 中曾依赖 `@click.prevent` 后仍复制的调用方会看到变化。保留未取消时的成功、失败反馈及禁用行为。`copyTextToClipboard` 还被两端 Text、Code 使用，本问题不要求修改这些消费者或共享工具。
- **本地验证**　`pnpm exec vitest run tests/react/CopyButton.spec.tsx tests/vue/CopyButton.spec.ts tests/core/copy-text.spec.ts`。

### O066 iframe 目标的全屏状态与退出操作使用了错误文档

- **现状**　`target` 类型接受元素或返回元素的函数，见 `packages/core/src/types/fullscreen.ts:10`。 `packages/core/src/utils/fullscreen-utils.ts:25` 的全屏元素读取、 `packages/core/src/utils/fullscreen-utils.ts:56` 的退出以及 `packages/core/src/utils/fullscreen-utils.ts:71` 的事件订阅均使用全局 document。
- **实施**　从目标元素取得 `ownerDocument`，使状态判断、退出和事件订阅使用同一文档。无目标时保留原有全局文档语义，并保留 SSR 与浏览器前缀处理。目标变化时应清理旧订阅。预计修复两端按钮和公开 `useFullscreen` 的同一生命周期，无包体或速度收益估计。
- **收益（实测依据）**　修复支持传入元素时同源 iframe 目标的全屏生命周期，未估算性能收益。
- **消费方与回归**　两端 FullscreenButton 和公开 `useFullscreen` 消费 Core 全屏工具，这些 Core 工具也经公开入口导出。需保持默认全局目标、目标切换和已有调用兼容。如果实现需要改变公开签名，应同步核对 API 报告及发布门禁。
- **本地验证**　`pnpm exec vitest run tests/core/admin-upstream-utils.spec.ts tests/react/FullscreenButton.spec.tsx tests/vue/FullscreenButton.spec.ts`、`pnpm test:group:navigation`、`pnpm quality:release`。

### O067 两端 Button 有重复且不能验证标题所述行为的测试

- **现状**　`tests/react/Button.spec.tsx:45` 已验证 submit/reset，而 `tests/react/Button.spec.tsx:56` 的同一 JSX 重复写入 `type="reset" type="submit"`，后者覆盖前者。 `tests/vue/Button.spec.ts:43` 已验证 submit/reset，而 `tests/vue/Button.spec.ts:58` 同一对象重复写入 type，且 `rerender` 未等待。此次定向运行中这两个用例分别耗时约 1.07 ms、0.76 ms，仅是单次用例时间。
- **实施**　各删除一例重复用例，在现有 Vue 类型测试内补一个默认 `button` 类型断言。保留既有 submit/reset 和真实表单交互用例。仅就这两处预计减少 2 例，不预测总门禁时间或覆盖率变化。
- **收益（估算依据）**　预计少 2 个测试用例，耗时收益不可从单次观测可靠外推。
- **消费方与回归**　测试维护者受影响。不得删除两端各自的表单、无障碍、SSR 或交互覆盖。全仓 V8 分支基线 76.59%、门槛 76%，删除后应检查真实覆盖变化。
- **本地验证**　`pnpm exec vitest run tests/react/Button.spec.tsx tests/vue/Button.spec.ts`、`pnpm test:coverage:report`。

### O069 Alert 在首屏关闭、绘制后打开时漏掉状态区域

- **现状**　`packages/core/src/utils/alert-utils.ts:109-138` 要求首屏后的非 error、有内容 Alert 使用 `role=status` 和 `aria-live=polite`。`skills/tigercat/references/shared/props/alert.md:16` 也描述首屏后新插入。 复核补充（2026-12-10）：迟到 title 的 role 与 aria-live 缺失只是已复现的 DOM 事实，播报契约仍待用户决定。
- **实施**　两端在实际从不显示变为显示时依据当前 paint 状态确定插入语义，复用 Core 的 `resolveAlertLive`。保留首屏可见静态内容安静、无内容不设 live、error 的 `role=alert`、调用方 role 覆盖、倒计时与受控事件。受影响的是一个已复现输入路径，实际朗读和改动行数未测。
- **收益（实测依据）**　两端受控 Alert 都受影响。在模拟首屏前创建、绘制后打开的场景，实际 DOM 均缺少承诺的状态区域。没有实测屏幕阅读器朗读。
- **消费方与回归**　Vue/React Alert、受控 `open`、SSR/hydration、重新关闭再打开和动态内容均可能依赖现状。保留关闭焦点、倒计时暂停、slot/action、图标隐藏和独立 axe。`packages/core/src/utils/env.ts:1-2` 的 `isBrowser()` 要求 window 与 document，而 React `Alert.tsx:98` 只检查 document。正常浏览器两者同真，只有 document 的混合环境不等价，不能把它作为本发现的根因。
- **本地验证**　`pnpm exec vitest run tests/core/alert-utils.spec.ts tests/vue/Alert.spec.ts tests/react/Alert.spec.tsx`。

### O070 React Divider 的空 Fragment 被当成有标签的分隔线

- **现状**　`packages/core/src/utils/divider.ts:157-161` 遇到非数组对象即判有标签。React `packages/react/src/components/Divider.tsx:31,53-69` 直接传 children。
- **实施**　在 React 端判断标签前递归摊平 Fragment，像 React 渲染一样忽略 null 和布尔值，再沿用 Core 的字符串空白规则。保留数字 0、有效文本和真实元素作为标签。只改 React 判断，不合并 Vue/React VNode 处理。具体减少或增加的源码行数未测。
- **收益（实测依据）**　React 常见的条件 JSX 包在 Fragment 中时，可生成空标签的 separator。Vue 对等空 Fragment 是隐藏的装饰线。
- **消费方与回归**　React 条件 children、嵌套 Fragment、具名分隔线、水平/竖直、渐变和调用方样式。Vue 行为作为对照保留。自定义组件是否最终渲染空值无法静态判断，不把任意组件展开执行。保留双端 ARIA、axe、SSR 和现有示例。
- **本地验证**　`pnpm exec vitest run tests/react/Divider.spec.tsx tests/vue/Divider.spec.ts`。

### O071 React AvatarGroup 无法计入 memo 包装的 Avatar

- **现状**　`packages/react/src/components/AvatarGroup.tsx:35-38,66-102` 仅看直接节点类型的 `displayName` / `name`。`React.memo(Avatar)` 对象的自身 displayName 在本机为 undefined，实际 Avatar 在其内部类型。
- **实施**　只对 React 可识别的一层 memo 包装的真实 Avatar 增加识别，沿现有计数、溢出名和 sr-only/Popover 路径。不要递归执行或猜测任意自定义组件。先确认实现不会引入 Avatar 与 AvatarGroup 的有害循环依赖。预计修复 1 个已复现的包装场景，无运行时收益测量。
- **收益（实测依据）**　两个 React memo 头像在 `max=1` 时均显示、没有 +1。相同直接 Avatar 有 +1 和 sr-only 折叠项。影响面取决于应用是否 memo 化头像。
- **消费方与回归**　必须保留非 Avatar 子节点、Fragment、显式 size/shape、max=0、名称与溢出 Popover 行为。谨防凭任意对象的 type 或可伪造名称误计非头像。Vue 任意包装和用户修改 displayName 的支持边界需单独决定。React SSR、类型及 a11y 接线继续验证。
- **本地验证**　`pnpm exec vitest run tests/react/Avatar.spec.tsx tests/vue/Avatar.spec.ts`。

### O072 Result 的 Core 几何用例只把一个常量与自身比较

- **现状**　`tests/core/result-utils.spec.ts:75-79` 先验证 `RESULT_ICON_SIZE_PX > 0`，再断言该常量等于自身，不能观察宽高。实际绑定在 `packages/vue/src/components/Result.ts:87-88,124-125` 和 `packages/react/src/components/Result.tsx:55-56`。
- **实施**　把正值断言并入任一现有框架的几何用例，再删除 Core 这 1 个 case 与自比较。两端几何渲染、其他状态图标、HTTP 文本和 a11y 测试保留。减少一份 setup，不声称具体提速。
- **收益（估算依据）**　可减少 1 个 Core case 和 1 条恒真断言，保留正值与双端实际宽高断言。没有测过删除后的耗时或覆盖率。B00 中整个 `result-utils` 12 个 case 的文件窗口为 10.447 ms，而非该单例耗时，见 `BASELINE.md:4264,4478`。
- **消费方与回归**　只调整测试，不改 RESULT 常量、公开 API、SSR、Demo 或生成物。两框架必须继续各测实际容器，避免只检查常量后无法发现一端错绑宽高。全局 coverage branches 距阈值很近，修改后需重测。
- **本地验证**　`pnpm exec vitest run tests/core/result-utils.spec.ts tests/vue/Result.spec.ts tests/react/Result.spec.tsx`、`pnpm test:coverage:report`。

### O073 单独导入扩展图标仍携带内置注册表

- **现状**　`packages/core/src/utils/icons/registry.ts:51` 的共享定义、`packages/core/src/utils/icons/registry.ts:58` 的整体对象、`packages/core/src/utils/icons/registry.ts:208` 的 `Object.keys` 和 `packages/core/src/utils/icons/registry.ts:293`、`packages/core/src/utils/icons/registry.ts:294`、`packages/core/src/utils/icons/registry.ts:344`、`packages/core/src/utils/icons/registry.ts:416`、`packages/core/src/utils/icons/registry.ts:421` 从对象读取的别名，保留了整个对象。`packages/core/src/utils/icons/registry.ts:265` 注释和 `tests/core/icon-extended.spec.ts:32` 描述单图标可摇树，但该测试只验证名字不在 `iconNames`。
- **实施**　在 Core 注册表构造与纯初始化上标注可消除的初始化，避免未消费的快照及五个别名读取让整个对象存活。内存试验将对象、名字快照及别名的无副作用初始化包为可摇树表达式，并给共享 `squares2x2` 标纯。保留 `iconRegistry` 同一可变对象、别名对象身份、`iconNames` 初始化时快照、未知名及自定义 registry 的语义。实际 tsup 多入口拆包和真实消费者仍需同参数复测，该差额与 O002 的 Core 根消费者样本分别报告。
- **收益（估算依据）**　当前本地发布产物的单独 `rocketIcon` 为 12,503 B 原始 / 4,457 B gzip。内存中的源码两阶段对照从 12,499 / 4,454 B 到 527 / 315 B，相差 11,972 B 原始 / 4,139 B gzip。后者不是重建发布包所得，也不是使用 `Icon name` 或整个注册表的节省。
- **消费方与回归**　`packages/core/src/utils/icons/registry.ts:229` 的 `createIconRegistry().register` 拒绝覆盖现有内置名，但公开 `iconRegistry` 未冻结，可直接替换属性。`packages/core/src/utils/icons/registry.ts:258` 的自定义 `get` 在回退内置对象前被调用，具名常量是初始化时的对象引用。探针对修改属性、内置拒绝注册、外部自定义 `get`、引用身份、全部导出值和原型名做了对照，不能据此把按名查询直接改为固定常量。双端 Icon、ConfigProvider、Menu、Spotlight、Text、FullscreenButton 及使用 Icon 的组件受影响。`examples/example/{react,vue3}/src/examples/icon/03/` 同时消费注册表与 rocket，因此仍需要内置表。Core 根和 `./icons/registry` 子路径、SSR、类型声明、`skills/tigercat/references/shared/props/icon.md:30` 与 Example 的契约均保留。无需改生成器事实源。
- **本地验证**　`pnpm exec vitest run tests/core/icon-extended.spec.ts tests/core/icon-registry.spec.ts tests/react/Icon.spec.tsx tests/vue/Icon.spec.ts`、`pnpm quality:release`。

### O074 状态变化时两端二维码重复生成相同 SVG 路径

- **现状**　`packages/react/src/components/QRCode.tsx:51` 与 `packages/vue/src/components/QRCode.ts:56` 按 value、errorLevel 缓存矩阵，然而两端分别在 `packages/react/src/components/QRCode.tsx:105`、`packages/vue/src/components/QRCode.ts:93` 每次渲染调用 `packages/core/src/utils/qrcode-utils.ts:72` 逐格拼接路径。内存缓存版为矩阵 1/1/2 次、路径 1/1/2 次。React 原版 P10–P90 为 0.391–0.650 ms、缓存版 0.118–0.203 ms。
- **实施**　两端分别基于已缓存的成功编码结果缓存 `qrDarkModulesPath`，失败仍不画矩阵。只在 value 或纠错等级改变后重新计算。实验中 active → expired 的相同路径避免一次完整拼接，纠错变化仍重新编码和绘制。无需改公共 Core API。
- **收益（估算依据）**　当前重渲染确实再次遍历矩阵。500 字节和 H 级纠错的 happy-dom 内存对照中，React 单次状态更新中位数 0.437 → 0.155 ms，Vue 0.337 → 0.058 ms。数据为本机虚拟 DOM 的 50 次样本和 8 次预热，非浏览器帧耗时或实际用户节省。
- **消费方与回归**　React/Vue QRCode 的尺寸、状态遮罩、刷新事件、icon、颜色、locale、attrs/ref、错误和 SSR 均保留，`packages/core/src/utils/qrcode-utils.ts:71` 的四模块静区不变。内存对照验证同一 SVG 路径、viewBox、无障碍名称和状态文字，不能替代真实浏览器扫描。示例在 `examples/example/{react,vue3}/src/examples/qrcode/`，无生成 API 变化。
- **本地验证**　`pnpm exec vitest run tests/react/QRCode.spec.tsx tests/vue/QRCode.spec.ts tests/core/qrcode-utils.spec.ts tests/core/qrcode-format.spec.ts`。

### O075 纠错重编码时八种掩码重复放置相同数据

- **现状**　`packages/core/src/utils/qrcode-encoder.ts:465` 先确定版本与交错字节，`packages/core/src/utils/qrcode-encoder.ts:477` 到 `packages/core/src/utils/qrcode-encoder.ts:483` 对同一基础网格克隆八次后重复 `placeData`，掩码、格式、版本和评分才因候选而异。计数从每组 8 次变 1 次。500 字节 M 级中位数 2.568 → 2.486 ms，P10–P90 为 2.496–2.629 和 2.424–2.582 ms。
- **实施**　在画完功能图形后对基础矩阵放置一次交错数据，再为每个掩码克隆并分别执行掩码、格式、版本和评分。保留最低评分及同分选择顺序、矩阵、错误和接口。减少 7 次相同放置，整体仍要做 8 次掩码评分，不将 7/8 误称为总编码耗时节省。
- **收益（估算依据）**　`placeData` 每次编码由 8 次降为 1 次。Node 单进程的内存原型中，500 字节 H 级中位数 5.002 → 4.538 ms，P10–P90 分别为 4.892–5.220 和 4.433–5.015 ms。80 字节 H 级为 0.873 → 0.883 ms，没有测出改善。真实浏览器及负载的收益待测。
- **消费方与回归**　`packages/core/src/utils/qrcode-utils.ts:44`、`packages/core/src/utils/qrcode-utils.ts:57` 分别向公开的 `generateQRMatrix` 和两端 QRCode 提供结果。公开编码/解码和 `BASELINE.md:5446` 的编码器覆盖率都不能代替独立扫描器。`tests/core/qrcode-format.spec.ts:42` 独立验证两份 format 位，`tests/core/w9-basic.spec.ts:39` 覆盖纠错级差异。双端示例、四模块静区、UTF-8、容量错误和 SSR 不变，不涉及生成 API。
- **本地验证**　`pnpm exec vitest run tests/core/qrcode-format.spec.ts tests/core/qrcode-utils.spec.ts tests/core/qrcode-utils.browser.spec.ts tests/core/w9-basic.spec.ts tests/react/QRCode.spec.tsx tests/vue/QRCode.spec.ts`。

### O076 两端水印生命周期测试使用四次固定等待

- **现状**　`tests/react/Watermark.spec.tsx:172`、`tests/react/Watermark.spec.tsx:185` 和 `tests/vue/Watermark.spec.ts:193`、`tests/vue/Watermark.spec.ts:205` 以定时器等待节点同一性、样式剥离或移除。两个“after painting”用例手写 `backgroundImage`，未驱动实际画图完成。
- **实施**　两端沿用各自 `mockPainting` 与现成帧调度器，驱动待处理帧并等待相应异步结果，然后断言真实绘制后的同一节点。对剥离或移除节点仍分别断言相应行为，处理已有帧和微任务。去掉 4 次固定等待，保留双端独有的挂载与 DOM 断言，不新增测试框架或删除 Core 用例。
- **收益（估算依据）**　现有四处各 50 ms，顺序等待的面值合计 200 ms。由于文件并发和调度，不能当作全量墙钟节省。B00 中 React / Vue 两文件的用例时间分别为 175.527 / 160.785 ms，见 `BASELINE.md:4701`、`BASELINE.md:4869`。
- **消费方与回归**　React 的样式剥离、Vue 的节点移除并不相同，均需保留。现有 image 失败回退、旧请求失效、Vue 响应式数组与两端 a11y 断言不能被 Core 测试替代，React ref/children 和 SSR 合约也需保留。`BASELINE.md:5522` 中 watermark-utils 的 statements/functions/branches/lines 为 71.49%/80%/49.41%/75.13%，不是删代码依据。总体 branch 76.59%，阈值 76%，见 `BASELINE.md:5005`。测试调整后的覆盖率尚未测。
- **本地验证**　`pnpm exec vitest run tests/react/Watermark.spec.tsx tests/vue/Watermark.spec.ts tests/core/watermark-utils.spec.ts`、`pnpm test:a11y`、`pnpm test:coverage:report`。

### O077 同源 iframe 内的打印根会在外部样式加载前触发打印

- **现状**　`packages/core/src/utils/print-layout-utils.ts:150` 用根节点的 ownerDocument 建打印 iframe。:183 克隆该文档样式节点，:185 却用执行代码所在 realm 的全局 `HTMLLinkElement` 判断，:265-275 在未收集到待加载资源时立即打印。两个场景各有 2 个请求等待。
- **实施**　在 Core 以克隆节点本身的标签类型或其所属文档 realm 识别 link，维持既有 load/error 等待、图片等待和 afterprint 清理。不引入第二套打印实现。修正一个条件、覆盖两框架共用路径。没有可证明的字节或耗时节省。 复核补充（2026-12-10）：零覆盖的分支保留，是否存在其他缺陷不能仅凭覆盖率判断。
- **收益（实测依据）**　影响通过 Vue 或 React PrintLayout 的公开 `print()` 打印位于同源子文档中的内容，且该文档使用外部样式表时的打印结果。主文档路径作了对照。尚未量化实际消费者数量，不能据此推算性能或体积收益。
- **消费方与回归**　两端 PrintLayout 与其 `PrintPageBreak` 子路径共享此实现。保留主文档、SSR 空根、`<style>`、constructed stylesheets、CSS 自定义属性、延迟图片、资源错误及 afterprint 清理契约。需要真实浏览器的跨 realm 回归。相关示例在 examples/example/vue3/src/examples/print-layout/ 与 examples/example/react/src/examples/print-layout/。不改变导出和生成物。
- **本地验证**　`pnpm exec vitest run tests/core/print-layout-utils.spec.ts tests/vue/PrintLayout.spec.ts tests/react/PrintLayout.spec.tsx`、`pnpm test:group:advanced`。

### O078 AppShell 测试没有触发侧栏和页签的状态接线

- **现状**　`tests/react/AppShell.spec.tsx:12` 和 `tests/vue/AppShell.spec.ts:11` 各有 5 条，其中只有 3 条渲染 AppShell，检查页面、活动 panel 与 extras，均不点击侧栏按钮或切换页签。`packages/react/src/components/AppShell.tsx:77`、:105 和 `packages/vue/src/components/AppShell.ts:47`、:106 分别处理页签和侧栏。B00 覆盖映射对应处理语句为 0 次，`BASELINE.md:5543` 的 React statements/functions/branches/lines 分别为 61.11%/60.00%/85.71%/68.75%，`BASELINE.md:5762` 的 Vue 为 77.50%/85.71%/82.14%/78.78%。
- **实施**　每端补最少一个围绕组合交互的用例，覆盖非受控点击、事件及选中状态。再以参数或最小受控断言确认未接受前 DOM 不变。保留 Sidebar、Tabs 各自的键盘、ARIA、axe 与组件单测，避免重复实现子组件测试。增加的测试时间未测，不能宣称精简后的覆盖率或耗时。
- **收益（实测依据）**　两端组合状态交互各有独立接线，但当前专用 spec 中这两条接线未被触发。补充行为断言可降低回归风险，不声称减少测试时间或代码量。
- **消费方与回归**　AppShell 两端组合 Layout、Sidebar、Tabs、PageHeader。两个独立组件的全部键盘、焦点与 a11y 接线不能因为本项合并而删掉。测试仅使用公开组件、按钮和 tab 的用户可观察结果，不改生产 API 或生成物。
- **本地验证**　`pnpm exec vitest run tests/vue/AppShell.spec.ts tests/react/AppShell.spec.tsx`、`pnpm test:coverage:report`。

## 测试空档与折并

按钮保留 disabled、事件取消和 iframe 全屏退出。Watermark 用可观察的重绘代替固定等待。AvatarGroup 的溢出名称、Alert 首屏与延后打开、Result 真实渲染、AppShell 侧栏和 tabs 操作都要由真实组件覆盖。类名、词典回退和主题变量由 Core spec 验一次，provider 保留挂载、切换与嵌套订阅。

## 跨组件核对

Gauge 的私有 easeOutCubic 与 `packages/core/src/utils/statistic-utils.ts:59–62` 对照等价后可复用。W9 标签每次解析的四次读取要在工作流 Demo 上复验。日期消费从 ActivityFeed 的 `w9-data.ts:1341,1363` 到 `date-utils.ts:960`；`composite-time-utils.ts:7` 只接 caller-clock，图表月份格式化另由 Heatmap 与 w9-chart-bind 消费。Vue Designer、Viewer、Timeline、ActionBar、Shell 的根样式均是真实样式合并消费者。

## 待验证

每项的编号后列出受影响的任务或决策。探索性测量只挡对应的扩展或收益认定。

- **V-K01-01 · D001**　**外部对 Core 具名导出的依赖**　仓内搜索和 B00 只能证明当前仓内的调用状态。若已知下游项目对任一具名符号有导入或依赖其类型，直接删除的假设即被推翻。最低成本是获准后在维护者可访问的下游清单中按原名查具名导入，跑已有 consumer smoke，决定是否保留，以及迁移发布时点。涉及 D001。 **复核（2026-12-10）**　仓内事实已核对。D001 包含仍公开的 Core 具名导出，仓内零调用不能代表外部零依赖。下游清单、访问授权和破坏性迁移取舍须由用户提供或决定；定案前维持现有公开契约。
- **V-K01-02 · O010、O011**　**去重后的覆盖率与测试时间**　若删去建议 case 后有原分支失去覆盖或全局跌破任一门槛，按差分收回对应删除。最小补测是定向跑变动 spec，再以同一 Coverage 模式比较 `coverage-final.json`，按同一 reporter 重测文件窗口。B00 只度量改动前。涉及 O010、O011。 **复核（2026-12-10）**　原文事实已核对。B00 是删改前结果；O010 的混合输入已含 0。实施后以同一 Coverage 模式比较 coverage-final.json 和各文件窗口，statements、functions、branches、lines 分别不低于 83%、84%、76%、85%，分支缺失须收回删除。
- **V-K01-03 · O002**　**纯函数入口的可保持兼容的构建形态**　如果 T02 的内部入口试作使发布根的纯函数输入仍带相同初始化，或使根导出、声明和当前子路径身份漂移，就推翻其对这两个样本的适用性。最低成本是在 T02 的同一内存对照中补两条具名消费，成功后再隔离编译 Core 验证发货。实际 gzip 差额以实现产物重测为准。 **复核（2026-12-10）**　原文事实已核对。内存叶入口具名消费的 gzip 分别为 190 B 和 1003 B，日期 getter 仍含英文默认；这不是正式包。O002 定案前须逐项核对根导出、声明、子路径及对象身份，实施后隔离编译并用同口径重测实际发货。
  **复核（2026-12-11）**　已验证。实施后隔离构建与正式 Core dist 的 80 个文件逐字节相同。根导出 4,246 个，非函数取值与函数元数据无漂移，26 个 exports 键的 50 个条件目标齐全，类型内容等价且子路径对象关系不变。defineText 与 getDatePickerLabels 分别为 27,199 和 27,238 B gzip，仍含英文预设及聚合初始化；按原判据，不认定这套构建形态适用于这两个纯函数样本。O002 只申报主题与 tokens 的实测收益。
- **V-K02-01 · O012**　**O012 分包后的实际 gzip、locale 去留和发货大小。** 可证伪条件是移除源码边后，实际入口仍可达五个预设，或消费重打包 gzip 无改善。原始归因是 16,540 B，已识别另一条独立 locale 源码链。实现后仅在隔离 Core 产物用 B00 相同入口、externals 和压缩算法比较，同跑 `pnpm size`。若共享 chunk 仍包含额外输入，先从新 metafile 核对闭包。整包大小以 npm 的 packed/unpacked 实值比较。 `BASELINE.md:2270` **复核（2026-12-10）**　原文事实已核对。当前插件仍经主题管理器到达额外预设，16,540 B 是基线原始字节归因。O012 实施后在隔离 Core 产物中按 B00 入口、external 和 gzip 规则比较 metafile、locale 可达性及 packed/unpacked 大小。
- **V-K02-02 · O013、O014、O015**　**O013–O015 在浏览器中的冷载、提交耗时与首次绘制。** 可证伪条件包括首次绘制前两端均正确解析嵌套 portal，或减少写入后代表性更新耗时无可测改善。最低成本是在已有成品页用可用浏览器的同一 viewport 和 OS，分别记录首个子级 mount/layout callback、首帧前 scope 属性、第一帧背景/色系及默认打开的弹层实际宿主。沿用 O014 两层输入，再用 10 个嵌套主题宿主作为放大样本。固定浏览器与 CPU 条件，分开记录首次模块导入与既有页面上的切换，预热后交替采集 20 次旧/新 dark-light 提交的同步更新和下一帧，报告毫秒中位数与波动。可先复现现状，再在实现后对照。未注册名的两端差异已复现，是否需要统一取决于库希望承诺的错误输入行为。 **复核（2026-12-10）**　原文事实已核对。已核对双端 provider 的 scope 接线；Vue 继承色系时父配置重算可触发两次写入。开工前需固定浏览器和 viewport 记录当前首帧、portal 宿主与布局；实现后同设备交替采集 20 次旧新切换的同步及下一帧耗时。
- **V-K02-03 · O017**　**O017 浏览器级联。** 可证伪条件是实际应用仅靠 `tokens.css` 时其他规则已复位三项，或补齐后作者样式覆盖公共规则。用单一元素和显式非零延迟复现，分别加载发货 `tokens.css` 和 Tailwind 插件生成的 CSS，模拟 `reducedMotion: 'reduce'`，按 computed style 记录各属性值。组件专用规则另保留现有 a11y 断言。 **复核（2026-12-10）**　已验证。Chromium 单元素实测 tokens.css 仍为 2 s、3 s、smooth；插件对应规则及内存补齐后为 0 s、0 s、auto。后置同权重作者样式又可覆盖复位；O017 实现后须按实际生成 CSS 复验正常与 reduce 两种偏好。
- **V-K02-04 · O019**　**O019 删除后的覆盖率。** B00 是未改代码的快照。任一总体覆盖低于既有阈值，或迁移的两个插件断言缺失，均不接受精简。最低成本先跑定向 spec，再按既有设置跑覆盖率门禁。 `BASELINE.md:4998` **复核（2026-12-10）**　原文事实已核对。现有插件与 scope 断言和 B00 均为修改前结果。O019 实施后先跑定向 spec，再跑现有 Coverage 门禁；保留两项独有断言，四项总体覆盖须分别达到 83%、84%、76%、85%。
- **V-K03-01 · O021**　**全 locale 合并在用户页面是否值得收口。** `mergeTigerLocale` 有 80 个允许字段，传单个完整包也分配一个新外层对象并访问整个白名单。只在两边都为普通对象时才进入递归，未改的 section 保持引用。合并结果接 DatePicker getter 的同一成品探针，输入 zh-CN Proxy 被读取 81 次，80 个不同键。直接将同一包交给该 getter 只读 `datePicker` 一次。生产源码字面调用为 React 95 处/92 文件、Vue 97 处/92 文件。该日期 getter 先创建一个英文基值的浅拷贝，普通对象形状的日期段与实例覆盖各再创建至多一份。两个 DatePicker 都以 memo 或 computed 复用这些结果，日期网格单元格共用已解析的标签。对非 memo 例子如 React Form 错误摘要、React AssigneePicker render 和 Vue NotificationBell 的标签函数，先按 O021 收口已证实的重复读取。只有在实际界面复现频繁重新合并且有可重复的 ms 改善时，才值得收口全树合并。最低成本是同一个已建 Demo，固定语言对象与一段局部覆盖，分别采集与语言无关的更新、切换语言各 20 次，记录调用次数、同设备中位数及波动，验证嵌套继承、修改可见性和参考身份。没有超过采样波动的差异即可证伪。 `packages/core/src/utils/i18n/locale-merge.ts:151` · `packages/react/src/components/DatePicker/state.ts:106` · `packages/vue/src/components/DatePicker.ts:170` **复核（2026-12-10）**　原文事实已核对。实测合并读取 81 次、80 个键，日期 getter 单独读取一次；源码实际调用 React 95 处、Vue 97 处，各 92 文件。扩展全树合并前在同一成品 Demo 分别采集无关更新和语言切换各 20 次，记录次数、耗时波动及引用身份。
- **V-K03-02 · O021、O022**　**两个调用量优化的实际页面耗时。** O021 当前已有 N=100 的公式和单次查词次数，尚无 Chrome trace。最低成本是在同一已有 Gallery 示例用本地稳定图片及无 alt 的条目，按 N=10、100 在同浏览器比较选择下一张时的 Scripting ms 中位数和波动，确认焦点及缩略图可访问名称。O022 先继续使用 Node Intl 计数。需要页面结论时用既有分页或表格 Demo，固定数据、模板和浏览器，比较换页/切语言前后。两项均可被“调用按预期下降，耗时仍落在波动内”证伪。B00 已有大表格与虚拟表格基准，里面没有这两项的专测。 `BASELINE.md` **复核（2026-12-10）**　原文事实已核对。当前分页即使模板无占位也创建 3 个 NumberFormat 和 1 个 PluralRules；W9 各 getter 的读取次数已复现。O021、O022 实施后同浏览器对照 N=10、100 的 Gallery 与分页页面，记录 Scripting ms 波动并复核焦点及名称。
- **V-K03-03 · O108**　Signature 实例 labels.clearText 的覆盖已定位。另以 ConfigProvider 单设 common.clearText、signature.clearText、两者均设三种输入验证回退优先级与实例 label。 **复核（2026-12-10）**　已验证。两端 SSR 均为：只设 common.clearText 仍显示 Clear；设 signature.clearText 则优先显示该值；实例 labels.clearText 被覆盖，独立 clearText 生效。O108 应保留其余 locale 回退，并以相同输入验证修复后结果。
- **V-K04-01 · O026**　**8 kB 的兼容表示。** 已知同词典、同形状的现有编码方案在 Size Limit 是 9,637–10,087 B。若 8,000 B 为独立要求，最低成本是在内存比较一个保留全部键和值的具体表示，按相同 preset 测实际 JS、解码/初始化和懒加载边。需要逐项比对 13 包的导出、原生 ESM 对象与属性、可读写语义以及独立子路径的依赖。产物测量含解码器后仍大于 8,000 B，或使单语言依赖英文整包，即可否定该方案。基线没有此类实现证据。 **复核（2026-12-10）**　仓内事实已核对。现有同形编码样本为 9,637–10,087 B，未证明存在 8,000 B 内的兼容方案。是否把 8,000 B 作为独立要求取决于用户；若要求保留该门槛，开工前另测具体表示、解码器与 13 包对象和子路径身份。
- **V-K04-02 · O028**　**测试合并后的实际成本。** B00 和基线定向测试都基于原测试，其中 2.568 ms 是被合并用例的原窗口。实现后在同 Node 和 Vitest 模式比较保留矩阵是否捕获表中反例，再测 Coverage 和用例窗口。完整进程耗时未估算。 **复核（2026-12-10）**　原文事实已核对。B00 的 2.568 ms 是现有六个用例的加总窗口，并非删后节省。O028 实施后按相同 Node、Vitest 与 reporter 验证保留矩阵能捕获反例，再比较覆盖和用例窗口，不把文件窗口当进程耗时。
- **V-C01-01 · O001**　Button 的 spinner 静态导入只在 loading 默认图标实际使用时构造。复打包保留这条默认路径，区分初始可达与运行时创建，未证实 gzip 可省。 **复核（2026-12-10）**　已验证。两端普通按钮均无 SVG，默认 loading 有 SVG，自定义 loading 图标时无默认 SVG；复打包结果仍含 spinner 标记。该结果区分代码静态可达和运行时创建，不能推算 O001 可节省的 gzip。
- **V-C02-01 · O069**　**Alert 内容迟到。** 同一实例若在首屏已插入空容器，绘制后才写入 title，标志仍是首次创建时的 false。最低成本先用 happy-dom 验证 DOM role，再在浏览器与读屏器对照“先有空 live 区域再更新”和“同时加入 role 与内容”的实际播报。若产品只承诺节点首次插入时播报，不能直接认定这是缺陷。O069 只解决已经确认的 closed→open 情形。 **复核（2026-12-10）**　仓内事实已核对。两端同一空容器在模拟首绘后写入 Saved，role 和 aria-live 均仍为空。是否承诺迟到内容播报需用户明确，并须真实浏览器及读屏器验收；在此之前 O069 仍只处理已确认的 closed→open。
- **V-C02-02 · D003**　**Badge 的 `aria-labelledby` 和其他 AT。** 源码与 `aria-label` 走同一隐藏条件，但基线 Chromium 只实测了 `aria-label`。以真实外部 id、显式隐藏覆盖及原生按钮宿主逐一采集 AX 树和读屏输出。若命名节点不进入 AT 或宿主名称被覆盖，应修订 D003 的最终策略。 **复核（2026-12-10）**　仓内事实已核对。Chromium AX 树中，缺省隐藏时 React 徽标无外部命名 generic 节点、Vue 有；显式 false 两端均有、true 均无，按钮均保持 Inbox。最终策略及其他读屏器播报须由用户验收后决定。
- **V-C02-03 · O071**　**AvatarGroup 一般包装与改名。** Vue 自定义包装及 React 自定义包装、修改 displayName 均未计数，已作 SSR 探针。但普通包装不一定承诺被视作直接 Avatar，且无法安全推断任意组件渲染内容。应先明确文档和预期，再决定是否另立方案。O071 只建议直接 memo。 **复核（2026-12-10）**　仓内事实已核对。SSR 中 React 直接 Avatar 有 +1，memo、一般包装和改名无 +1；Vue 一般包装也无 +1。是否承诺一般包装或改名需用户先确定；O071 现有 memo 修复可独立验证，不预设任意组件的渲染内容。
- **V-C02-04 · O014**　**Statistic 首帧。** Vue `packages/vue/src/components/Statistic.ts:93-96` 在 mounted，React `packages/react/src/components/Statistic.tsx:55-79` 在 layout effect 启动。两端均把未设 duration 交给 `packages/core/src/utils/statistic-utils.ts:57,72–75` 的 800 ms 默认。未采真实浏览器第一帧。固定 reduced-motion、初值、动画时长和 viewport，以相同 SSR/hydration 页面逐帧记录。若首帧无差异，不登记性能收益。 **复核（2026-12-10）**　原文事实已核对。100、800 ms 的 Chromium SSR/hydration 样本中，两端早期 rAF 都从 100 变至 0，reduce 均保持 100；常量位于第 57 行。rAF 采样不能确认实际首屏像素，扩展前仍须记录首屏；O014 是 ConfigProvider 任务，不应因此阻塞。
- **V-C02-05 · O068**　**发布级体积和运行时性能。** O068 的虚拟 Symbol 试验没有完整真实构建或多入口身份验证。先以实际发货产物按相同 external 和 gzip 复测单 Avatar 与同时消费 AvatarGroup 的情况。若无收益或身份不同，试验不能作为交付收益。没有真实工作负载、毫秒或帧率采样，本组不登记运行时加速。 **复核（2026-12-10）**　原文事实已核对。虚拟 Symbol 试验仍只是源码内存模拟，不能代表正式多入口。O068 实施后以真实 dist、同一 external 和 gzip 重测 Avatar 单独消费及与 AvatarGroup 同时消费，并检验跨入口身份与运行行为。 **复核（2026-12-11）**　已验证。正式构建与真实 tarball 的 530 个 dist 文件逐字节一致，按 O003 的 external 与 gzip level 9 复打包，只消费 Vue Avatar 从 17,663 / 6,585 B 降到 2,737 / 1,159 B（raw / gzip），不含 Popover；只消费 AvatarGroup 为 14,939 / 5,731 B，gzip 比基线多 5 B，同时消费 Avatar 与 AvatarGroup 为 17,685 / 6,599 B，gzip 多 14 B。子路径之间、根入口与子路径混用及 esbuild splitting 后的注入键同一，组内继承、单头像覆盖、溢出名单打开、Escape 关闭、焦点恢复与 SSR 均通过；未做毫秒或帧率采样，不登记运行时加速。
- **V-C03-01 · O076**　**动态水印的主题切换。** `packages/react/src/components/Watermark.tsx:92`、`packages/vue/src/components/Watermark.ts:102` 无条件把 theme 和 colorScheme 纳入重绘依赖。既有 mock canvas 对照：两端以 `content='Demo'` 和显式 `font.color='#112233'` 切 light → dark，mock canvas 绘制次数 1 → 2。默认主题色同样 1 → 2，而修改 rowGap 后数目仍为 2，CSS size 确实更新。默认文字色经 `packages/core/src/utils/watermark-utils.ts:24`、`packages/core/src/utils/watermark-utils.ts:50` 解析主题，图片加载失败也回退到文字。因此不能一律移除主题依赖。最小补测是在真实浏览器比较明确固定色、默认 CSS 变量色、加载成功及失败图片的像素、渲染时间和同时变化的 props。只有固定色场景收益足以覆盖条件分支及缓存失效成本时才考虑优化。 **复核（2026-12-10）**　原文事实已核对。两端固定色和默认色切主题时 mock 绘制均为 1→2；再改 rowGap 绘制维持 2 且尺寸变化。水印运行时扩展前需在真实浏览器比较固定色、变量色及图片成败的像素和耗时；O076 本身仅为测试等待精简。
- **V-C03-02 · O073**　**发布流水线的单图标结果。** O073 对照是源码内存两阶段 esbuild 模拟，并非实际 tsup 多入口产物。真实发布构建、其他 bundler、聚合 chunk 和 consumer 同时导入注册表时节省可能不同。最低成本是实施后构建单包并对真实 dist 重跑脚本。 **复核（2026-12-10）**　原文事实已核对。当前两阶段 esbuild 数据不等于真实 tsup 多入口发布效果。O073 实施后对真实 dist 用同输入重打包单图标和同时导入注册表的消费者，核对聚合 chunk、其他 bundler 和注册表别名行为。
- **V-C03-03 · O074、O075**　**二维码真实性能。** 两项运行时数据来自 Node/happy-dom 或纯源码、有限样本和指定 80/500 字节。未实测浏览器帧、真实设备、扫码器和生产输入分布。若真实负载以短码或少量更新为主，应重新评估优先级。 **复核（2026-12-10）**　仓内事实已核对。现有结果只覆盖指定 80/500 字节和 Node/happy-dom 样本，不能代表生产频率。真实输入分布、目标设备和扫码器须由用户提供并验收；实施后在固定设备比较帧耗时、矩阵及可扫码性。
- **V-C04-01 · D004**　D004 的 Vue 不传值但监听事件的外部消费者数量及意图未知。若必须维持现有事件驱动契约，应保留当前行为并在双端文档中明确差异，而不是直接改变默认。受控与非受控切换也需在实现后单测。 **复核（2026-12-10）**　仓内事实已核对。Vue 不传值但监听更新的外部用法及意图未知。用户需提供可访问下游并决定是否保留事件驱动契约；定案后再实现并测试受控与非受控切换、双端行为和迁移说明。
- **V-C04-02 · D001**　D001 中容器断点 CSS 生成器和响应式断点辅助函数是潜在破坏性清理，仓库搜索无法证明外部没有消费者。先查授权可访问的下游，若存在使用方需迁移或保留。对两项不推算 bundle 降幅。 **复核（2026-12-10）**　仓内事实已核对。容器断点 CSS 生成器和网格响应断点辅助函数均是 D001 中的公开候选；仓内调用不代表外部无消费者。须由用户提供可访问下游并决定保留或迁移；未作选择前不删除，也不推算 gzip。
- **V-C04-03 · O001**　AppShell 默认不传 tabs 时仍静态加载 Tabs 链。要提出拆分方案，先在真实应用比较动态加载、tab 首次出现、SSR/hydration 和 bundle 差异。当前测量没有前后修改版，无法声称可减掉哪一部分 gzip。 **复核（2026-12-10）**　仓内事实已核对。两端 AppShell 静态依赖 Tabs，未传 tabs 不能证明打包器剔除该链。比较动态加载、首次展示、SSR/hydration 与 bundle 需要用户提供真实应用及负载；此前不登记可节省 gzip。
- **V-C04-04 · O077**　`print-layout-utils.ts` 除 O077 外，B00 未覆盖的语句包括空根或缺失 frame、body attrs、外链 load/error、constructed stylesheet 与不可读异常、lazy 图片、祖先 CSS 变量及 print 失败/资源 Promise 分支。现有 `tests/core/print-layout-utils.spec.ts:59` 只覆盖内联样式和 afterprint。覆盖不足本身不证明这些路径可删除，也未逐项证实其他缺陷。 **复核（2026-12-10）**　已验证。B00 原始 statementMap 确认缺失 frame、body 属性、外链事件、constructed stylesheet、lazy 图片、CSS 变量和 print/Promise 分支均有零命中；现有测试使用内联样式及 afterprint。零覆盖不能证明可删除。
