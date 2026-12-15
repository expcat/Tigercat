# 主题、语言与基础展示

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

收拢渲染工具、主题变量与词典的重复工作，修复基础组件的状态、语义与文档归属。

## 前置与顺序

不删除公开 helper。先拆纯主题转换与插件依赖，再测 provider 提交；先确认 CLI 迁移命中真实语言子路径，再退掉旧源码注册表。

## 任务表

| 编号 | 波次 | 端   | 任务                                                                   | 来源    | 可观察验收                                                                                                                                                                                                                              |
| ---- | ---- | ---- | ---------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O010 | W5   | 测试 | 类名与 React 受控状态测试重复相同的可观察行为                          | K01-F06 | 同一状态转移只挂载一次，保留受控拒绝与类名顺序断言。                                                                                                                                                                                    |
| O011 | W5   | 测试 | Core 入口源码 spec 收集时依赖 dist 并重复样式断言                      | K01-F07 | 源码 spec 不依赖 dist；安装包另验真实导出。                                                                                                                                                                                             |
| O019 | W5   | 测试 | modern 主题测试复制插件和 scope 的断言                                 | K02-F08 | 保留插件和 scope 独有的断言，删除重复后四项覆盖达标。                                                                                                                                                                                   |
| O023 | W5   | 测试 | 两份 Core i18n spec 重复断言同一组回退与自定义文案                     | K03-F04 | 同一回退只验证一次，保留自定义文案与独立 locale 行为。                                                                                                                                                                                  |
| O028 | W5   | 测试 | 语言词典的逐包存在性用例重复遍历同一组键                               | K04-F03 | 遍历一次保留各包完整键与独有结构断言。                                                                                                                                                                                                  |
| O064 | W2   | 双端 | FullscreenButton 覆盖调用方的 disabled                                 | C01-F01 | 外部 disabled 的全屏按钮不可点击也不触发请求。                                                                                                                                                                                          |
| O065 | W2   | 双端 | Vue CopyButton 未遵守调用方取消点击                                    | C01-F02 | 消费方取消点击后 Vue 不复制、不发成功。                                                                                                                                                                                                 |
| O066 | W2   | 双端 | iframe 目标的全屏状态与退出操作使用了错误文档                          | C01-F03 | 在 iframe 内进入及退出的是目标所属文档的全屏。                                                                                                                                                                                          |
| O067 | W5   | 测试 | 两端 Button 有重复且不能验证标题所述行为的测试                         | C01-F04 | 保留能区分禁用、加载和键盘行为的断言，减少重复挂载。                                                                                                                                                                                    |
| O069 | W2   | 双端 | Alert 在首屏关闭、绘制后打开时漏掉状态区域                             | C02-F02 | 首屏未打开的 Alert 在绘制后开启也有状态区。                                                                                                                                                                                             |
| O070 | W2   | 双端 | React Divider 的空 Fragment 被当成有标签的分隔线                       | C02-F04 | 空 Fragment 的 Divider 与无标签分隔线的语义一致。                                                                                                                                                                                       |
| O071 | W2   | 双端 | React AvatarGroup 无法计入 memo 包装的 Avatar                          | C02-F05 | memo 包装的 Avatar 计入 max 并产生正确的 +1 名称。                                                                                                                                                                                      |
| O072 | W5   | 测试 | Result 的 Core 几何用例只把一个常量与自身比较                          | C02-F06 | Result 用真实几何输出验证，移除常量自比。                                                                                                                                                                                               |
| O073 | W2   | 双端 | 单独导入扩展图标仍携带内置注册表                                       | C03-F01 | 只取扩展图标不拉入内置注册表，整注册表的别名与注册仍可用。                                                                                                                                                                              |
| O074 | W2   | 双端 | 状态变化时两端二维码重复生成相同 SVG 路径                              | C03-F02 | 仅状态变化时不重建同一 QR SVG path，内容变化正确重绘。                                                                                                                                                                                  |
| O075 | W2   | 双端 | 纠错重编码时八种掩码重复放置相同数据                                   | C03-F03 | 八种掩码复用放置结果，矩阵、评分及选中掩码逐项一致。                                                                                                                                                                                    |
| O076 | W5   | 测试 | 两端水印生命周期测试使用四次固定等待                                   | C03-F04 | 观察到真实水印变化再断言，卸载后不再更新。                                                                                                                                                                                              |
| O077 | W2   | 双端 | 同源 iframe 内的打印根会在外部样式加载前触发打印                       | C04-F01 | 目标文档样式完成后才调用 print，保留失败与清理路径。                                                                                                                                                                                    |
| O078 | W5   | 测试 | AppShell 测试没有触发侧栏和页签的状态接线                              | C04-F03 | 测试真实点击侧栏和页签，断言状态/事件确实变化。                                                                                                                                                                                         |
| O279 | W5   | 测试 | Core 语言入口的 dist 字符集没有门禁守住                                | I01-F08 | 语言入口的 dist 文本回退成转义的非 ASCII 字符时 `pnpm publish:check` 失败，当前 UTF-8 产物通过。                                                                                                                                        |
| O296 | W1   | Vue  | 未命名的 standalone dot 显式暴露时 Vue 没有回退名称                    | I01-F25 | 未命名的 standalone dot 显式传 aria-hidden={false} 时两端都输出 aria-label="notification"，AX 树两端一致；其余 23 个官方场景不变。                                                                                                      |
| O297 | W1   | Vue  | Vue 里不经 mergeStyleValues 的 style 写法在无样式时仍输出空的 style="" | I01-F26 | Vue 组件里不经 mergeStyleValues 的每一处 style: 写法都在值没有可序列化声明时不传 style 键；O295 的 93 组件 × 3 输入 SSR 探针无样式时 style="" 为 0、三种输入合计为 0，非空 style 逐个不变，剥离空属性后逐字节相同；Core 与 React 不改。 |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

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

- **现状**　`packages/core/src/utils/print-layout-utils.ts:150` 用根节点的 ownerDocument 建打印 iframe。:183 克隆该文档样式节点，:185 却用执行代码所在 realm 的全局 `HTMLLinkElement` 判断，:265-275 在未收集到待加载资源时立即打印。两个场景各有 2 个请求等待。 复核补充（2026-12-14）：O281 实现报告确认，PrintLayout 根经 React Portal 渲染在同源 iframe 文档里时同样命中这一处（React 的 Portal 在目标文档创建节点，`<link>` 副本通不过应用 realm 的 `HTMLLinkElement`），探针要包含这条入口。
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

### O279 Core 语言入口的 dist 字符集没有门禁守住

- **现状**　O026 让 Core 的 tsup 以 `charset: 'utf8'` 输出（`packages/core/tsup.config.ts:15`），13 个 `dist/locales/<id>.js` 直接保存原始非 ASCII 文本，raw 合计 525,180 → 415,072 B，unpacked 少 110,187 B。现有门禁都看不到字符集回退：`pnpm size:check` 的 Size Limit preset 把入口重打成 ASCII，Vitest 走源码，`pnpm publish:check` 只在匹配 zh-CN 标记前用 `decodeNonAsciiEscapes`（`scripts/publish-check.mjs:998`）解码，ASCII 与 UTF-8 两种拼写都算通过。tsup 的 `charset` 若被删掉或改回默认，`pnpm quality:release`、`pnpm test`、`pnpm size:check` 与 `pnpm publish:check` 全部仍然通过，只有包体积测量能看到 unpacked 多出约 110 kB。来源是 O026 实现报告（2026-12-14）的范围外发现。
- **实施**　在 `scripts/publish-check.mjs` 现有的 Core tarball 冒烟里加一条断言：解包后 13 个 `dist/locales/<id>.js` 的文本里没有码点不小于 U+0080 的 `\xNN` 或 `\uNNNN` 转义序列，失败时列出文件与第一处序列。断言读解包产物的原文，不经过 `decodeNonAsciiEscapes`。先临时去掉 `packages/core/tsup.config.ts` 的 `options.charset = 'utf8'` 并重建，确认断言失败；再恢复并重建，确认通过。不改 tsup 配置，不新增依赖，不改生成物。
- **收益（实测依据）**　没有运行时收益。O026 的 unpacked 差 110,187 B（4,744,862 → 4,634,675 B）此前没有任何门禁守住，本项把它交给 `pnpm publish:check`。
- **消费方与回归**　只改本地发布检查脚本，不改包产物、exports 与测试。`pnpm publish:check` 在当前 UTF-8 产物上继续通过，tarball 冒烟与四个示例的结果不变。
- **本地验证**　`pnpm publish:check --skip-build`、`pnpm format:check`。

### O296 未命名的 standalone dot 显式暴露时 Vue 没有回退名称

- **现状**　未命名的 standalone dot 显式传 `aria-hidden={false}` 时，React `packages/react/src/components/Badge.tsx` 的 `aria-label` 取 `ariaLabelProp || (isDot && !ariaLabelledbyProp ? statusLabels.badgeLabel : undefined)`，输出回退 `aria-label="notification"`；Vue `packages/vue/src/components/Badge.ts` 的 `aria-label` 只取调用方的 `attrs["aria-label"]`，无名称。覆盖模式的 dot 两端都有 sr-only「notification」，差异只在 standalone 下可见（O294 的 X4 场景）。来源是 O294 实现报告（2026-12-15）的范围外事实，用户 2026-12-15 答复「登记为一个任务」。
- **实施**　Vue Badge 的 `aria-label` 在 `hideFromAT` 为假、调用方没传 `aria-label` 与 `aria-labelledby` 且 `isDot` 时输出 `statusLabels.value.badgeLabel`，与 React 的回退条件相同。不改公开签名与导出。
- **收益（实测依据）**　O294 的 X4 场景两端 AX 名称一致。未测耗时。
- **消费方与回归**　两端 `Badge.spec`（O294 的用例守住 S4 的现有读数，X4 的用例按新行为更新）、D003 / O294 的 AX 探针（`scratch/O294/probe-ax.mjs`，X4 两端都应有名为「notification」的节点）。四项覆盖率阈值与 a11y 保护不变。
- **本地验证**　`pnpm exec vitest run tests/vue/Badge.spec.ts tests/react/Badge.spec.tsx`、`pnpm test:group:basic`，加 `scratch/O294/probe-ax.mjs` 的 24 场景两端对照。

### O297 Vue 里不经 mergeStyleValues 的 style 写法在无样式时仍输出空的 style=""

- **现状**　O295 把经 `mergeStyleValues` 的 130 处收口后，Vue 里还有一类 `style` 写法不经 `mergeStyleValues`，直接把 `attrs.style`、`normalizeStyle` 的结果或按条件算出的对象传给 `style:`，无样式时同样输出 `style=""`（`h()` 只要带 `style` 键就输出空串，O294 已实证）。O295 的 SSR 探针（`scratch/O295/ssr-probe.mjs`，93 个组件 × 3 种输入）改后无样式时仍输出 `style=""` 的有 5 处：CropUpload 1、DataTableWithToolbar 3、FormWizard 1，三种输入合计 15 处。管理对话按 `scratch/O295/ssr-after.json` 核对残留元素：CropUpload 与 FormWizard 的是 Icon 的 wrapper span（`packages/vue/src/components/Icon.ts:123–130`，`normalizeStyle([attrs.style])` 再经 Core 的 `resolveIconWrapperStyle`，无 `color` 时返回 `{}`）；DataTableWithToolbar 的 3 处是 Table 的 wrapper div、table 与 th（`Table.ts:1075` 的 `wrapperStyle` 无 `maxHeight` 时为 `{}`，`Table.ts:613` 的三元落到 `undefined`，`Table/render-header.ts:116` 的 `widthStyle` 无列宽时为 `undefined`；`Table/render-body.ts:278` 的 td 同理）。其余同类站点探针没覆盖：`Table.ts:519/642/1059`、`CodeEditor.ts:225–228` 与 `MarkdownEditor.ts:237–244` 的 `computed(() => ({ ...props.style, ...attrs.style }))`、`CopyButton.ts:44`、`ImagePreview.ts:402,580`、`Select.ts:991,1018`。无样式时每个元素多 9 字节，无行为影响，React 没有。来源是 O295 实现报告（2026-12-15）的范围外事实，管理对话用 O295 的探针输出核对了残留元素，用户 2026-12-15 答复「登记为一个 Vue 任务」。
- **实施**　用 O295 的 `styleProp`（`packages/vue/src/utils/style-prop.ts`）逐站点收口。先 `rg -n "style:" packages/vue/src/components` 列出不经 `mergeStyleValues` 的 `style:` 站点，逐个判断无样式时值是否会是没有可序列化声明的 `undefined`、`{}` 或值全为 `undefined` 的对象，会的改成 `...styleProp(value)`。Icon 的 wrapper 与 Table 的 wrapper、table、th、td 是已确认的残留来源，优先；每处只碰 `style` 这一项。不改公开签名与导出，不改 Core。要动公开面时停下报告。
- **收益（实测依据）**　O295 探针的三种输入合计 `style=""` 15 → 0，无样式时每个元素少 9 字节，Vue 的 SSR 输出在空样式上与 React 一致。未测耗时。
- **消费方与回归**　Icon 与 Table 被大量组件内嵌。O295 的 93 组件 × 3 输入 SSR 对照（`scratch/O295/ssr-probe.mjs before|after` 加 `compare.mjs`，改前基线用 HEAD 重建）是主门禁：无样式 `style=""` 为 0，非空 style 逐个不变，剥离空属性后逐字节相同。`tests/vue/style-prop.spec.ts`、Icon 与 Table 的 spec、O294 的 Badge 用例、D003 / O294 的 AX 探针不受影响。四项覆盖率阈值与 a11y 保护不变。
- **本地验证**　`rg -n "style:" packages/vue/src/components` 逐站点确认；`pnpm exec vitest run tests/vue/style-prop.spec.ts tests/vue/Icon.spec.ts tests/vue/Table.spec.ts` 加改动组件的 spec；O295 的 SSR 探针对照；`pnpm test:group:basic` 与其他受影响分组。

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
- **V-K02-01 · O012**　**O012 分包后的实际 gzip、locale 去留和发货大小。** 可证伪条件是移除源码边后，实际入口仍可达五个预设，或消费重打包 gzip 无改善。原始归因是 16,540 B，已识别另一条独立 locale 源码链。实现后仅在隔离 Core 产物用 B00 相同入口、externals 和压缩算法比较，同跑 `pnpm size`。若共享 chunk 仍包含额外输入，先从新 metafile 核对闭包。整包大小以 npm 的 packed/unpacked 实值比较。 `BASELINE.md:2270` **复核（2026-12-10）**　原文事实已核对。当前插件仍经主题管理器到达额外预设，16,540 B 是基线原始字节归因。O012 实施后在隔离 Core 产物中按 B00 入口、external 和 gzip 规则比较 metafile、locale 可达性及 packed/unpacked 大小。 **复核（2026-12-14）**　已验证。在 HEAD `5d5aa151b` 的基线副本与当前重建 dist 上按 B00 相同 external 和 gzip level 9 复测，Tailwind 静态闭包原始 / 逐文件 gzip 相加为 573,761 / 135,416 → 549,700 / 130,866 B，五个额外预设与 `manager.ts` 均消失，locale 归因保持 53,103 B。消费方正包原始 / gzip 为 56,591 / 14,412 → 55,889 / 14,200 B，`pnpm size` 的 Core tailwind 为 14,546 → 14,347 B，Core (full) 为 273,248 → 274,101 B。`pnpm pack` 的 packed 为 1,117,738 → 1,117,814 B，unpacked 为 4,746,724 → 4,747,078 B，dist JS 减少 47 B。两个可证伪条件均未触发，locale 链仍由插件内其他工具到达，与注册器无关。复现输入见 `.local/review/2026-12-11/log/O012-verify.md`。
- **V-K02-02 · O013、O014、O015**　**O013–O015 在浏览器中的冷载、提交耗时与首次绘制。** 可证伪条件包括首次绘制前两端均正确解析嵌套 portal，或减少写入后代表性更新耗时无可测改善。最低成本是在已有成品页用可用浏览器的同一 viewport 和 OS，分别记录首个子级 mount/layout callback、首帧前 scope 属性、第一帧背景/色系及默认打开的弹层实际宿主。沿用 O014 两层输入，再用 10 个嵌套主题宿主作为放大样本。固定浏览器与 CPU 条件，分开记录首次模块导入与既有页面上的切换，预热后交替采集 20 次旧/新 dark-light 提交的同步更新和下一帧，报告毫秒中位数与波动。可先复现现状，再在实现后对照。未注册名的两端差异已复现，是否需要统一取决于库希望承诺的错误输入行为。 **复核（2026-12-10）**　原文事实已核对。已核对双端 provider 的 scope 接线；Vue 继承色系时父配置重算可触发两次写入。开工前需固定浏览器和 viewport 记录当前首帧、portal 宿主与布局；实现后同设备交替采集 20 次旧新切换的同步及下一帧耗时。
  **复核（2026-12-14）**　已记录开工前基线与 O013 对照。Chromium 149 headless、1280×800，两端 ConfigProvider 01 两层 provider 与 10 层主题宿主各采 10 次冷载、20 次交替提交；首帧前 scope 属性、背景与色系、默认打开 Tooltip 的实际宿主等 44 项非计时字段一致，页面错误与警告为 0。O013 冷载的 `deriveAccentScale` 求值次数从默认预设 1、七预设 7、Tailwind 插件 2、Core 根 7 降为 0，显式评审每次派生 1 次；浏览器耗时处于采样波动内，不据此申报提速。减少 provider 写入后的代表性更新耗时仍留 O014、O015 验证，本项尚未整项验收。探针与原始结果见 `.local/review/2026-12-11/scratch/O013/`。
  **复核（2026-12-14）**　O014 对照已验证。同一 Chromium 149 headless、1280×800 与 Apple M4 上复测三轮，每页每轮 10 次冷载、20 次交替 dark-light 提交。两层示例与 10 宿主页的冷载 style 写入分别为 6 → 3、22 → 11，提交为 4 → 2、22 → 11。10 宿主页的同步提交中位数 Vue 为 2.5–2.6 → 1.65–2.0 ms，React 为 2.05–2.1 → 1.55–1.7 ms，三轮前后区间均不重叠，满足本项在 O014 的可测改善条件。首次绘制与下一帧耗时处于采样波动内，三轮各 44 项非计时字段全部一致，切换后的最终状态一致。V-K02-02 仍保留 O015 对照，暂不整项验收。探针与原始结果见 `.local/review/2026-12-11/scratch/O014/`。
  **复核（2026-12-14）**　已验证。O013–O015 的对照已齐全。O015 在同一 Chromium 149 headless、1280×800 与 Apple M4 上前后交替采集三轮，每页每轮 10 次冷载、20 次交替提交；冷载读数不变，首帧、嵌套 portal 宿主与布局等每轮 44 项非计时字段一致，最终状态去掉自增 scope id 后 19,509 字符逐字相同。O014 已满足代表性更新耗时的可测改善条件。O015 的 React 10 宿主页每次提交属性写入 81 → 51、scope 标记 21 → 11、样式节点增删 10/10 → 0/0，同步提交中位数 1.60 → 1.30 / 1.35 ms，但最小—最大区间有重叠，不单独申报确定提速；Vue 在这条路径上没有冗余写入，耗时不变。验证对话复跑实施后一轮，计数与上述结果一致。探针与原始结果见 `.local/review/2026-12-11/scratch/O015/`。
- **V-K02-03 · O017**　**O017 浏览器级联。** 可证伪条件是实际应用仅靠 `tokens.css` 时其他规则已复位三项，或补齐后作者样式覆盖公共规则。用单一元素和显式非零延迟复现，分别加载发货 `tokens.css` 和 Tailwind 插件生成的 CSS，模拟 `reducedMotion: 'reduce'`，按 computed style 记录各属性值。组件专用规则另保留现有 a11y 断言。 **复核（2026-12-10）**　已验证。Chromium 单元素实测 tokens.css 仍为 2 s、3 s、smooth；插件对应规则及内存补齐后为 0 s、0 s、auto。后置同权重作者样式又可覆盖复位；O017 实现后须按实际生成 CSS 复验正常与 reduce 两种偏好。
- **V-K02-04 · O019**　**O019 删除后的覆盖率。** B00 是未改代码的快照。任一总体覆盖低于既有阈值，或迁移的两个插件断言缺失，均不接受精简。最低成本先跑定向 spec，再按既有设置跑覆盖率门禁。 `BASELINE.md:4998` **复核（2026-12-10）**　原文事实已核对。现有插件与 scope 断言和 B00 均为修改前结果。O019 实施后先跑定向 spec，再跑现有 Coverage 门禁；保留两项独有断言，四项总体覆盖须分别达到 83%、84%、76%、85%。
- **V-K03-01 · O021**　**全 locale 合并在用户页面是否值得收口。** `mergeTigerLocale` 有 80 个允许字段，传单个完整包也分配一个新外层对象并访问整个白名单。只在两边都为普通对象时才进入递归，未改的 section 保持引用。合并结果接 DatePicker getter 的同一成品探针，输入 zh-CN Proxy 被读取 81 次，80 个不同键。直接将同一包交给该 getter 只读 `datePicker` 一次。生产源码字面调用为 React 95 处/92 文件、Vue 97 处/92 文件。该日期 getter 先创建一个英文基值的浅拷贝，普通对象形状的日期段与实例覆盖各再创建至多一份。两个 DatePicker 都以 memo 或 computed 复用这些结果，日期网格单元格共用已解析的标签。对非 memo 例子如 React Form 错误摘要、React AssigneePicker render 和 Vue NotificationBell 的标签函数，先按 O021 收口已证实的重复读取。只有在实际界面复现频繁重新合并且有可重复的 ms 改善时，才值得收口全树合并。最低成本是同一个已建 Demo，固定语言对象与一段局部覆盖，分别采集与语言无关的更新、切换语言各 20 次，记录调用次数、同设备中位数及波动，验证嵌套继承、修改可见性和参考身份。没有超过采样波动的差异即可证伪。 `packages/core/src/utils/i18n/locale-merge.ts:151` · `packages/react/src/components/DatePicker/state.ts:106` · `packages/vue/src/components/DatePicker.ts:170` **复核（2026-12-10）**　原文事实已核对。实测合并读取 81 次、80 个键，日期 getter 单独读取一次；源码实际调用 React 95 处、Vue 97 处，各 92 文件。扩展全树合并前在同一成品 Demo 分别采集无关更新和语言切换各 20 次，记录次数、耗时波动及引用身份。
  **复核（2026-12-14）**　O021 开工前的前提已复现。同一 Proxy 探针测得单取 Gallery 或 ImageCropper 标签读取 7 个词典段，N=100 张无 alt 图片时 Gallery 自身一次渲染读取 721 次；Gallery 示例页已留下 N=10、100 的页面基线。全 locale 全树合并是否值得收口本任务没有回答，未采集无关更新与语言切换各 20 次及引用身份，条目保留。探针与原始结果见 `.local/review/2026-12-11/scratch/O021/`。
- **V-K03-02 · O021、O022**　**两个调用量优化的实际页面耗时。** O021 当前已有 N=100 的公式和单次查词次数，尚无 Chrome trace。最低成本是在同一已有 Gallery 示例用本地稳定图片及无 alt 的条目，按 N=10、100 在同浏览器比较选择下一张时的 Scripting ms 中位数和波动，确认焦点及缩略图可访问名称。O022 先继续使用 Node Intl 计数。需要页面结论时用既有分页或表格 Demo，固定数据、模板和浏览器，比较换页/切语言前后。两项均可被“调用按预期下降，耗时仍落在波动内”证伪。B00 已有大表格与虚拟表格基准，里面没有这两项的专测。 `BASELINE.md` **复核（2026-12-10）**　原文事实已核对。当前分页即使模板无占位也创建 3 个 NumberFormat 和 1 个 PluralRules；W9 各 getter 的读取次数已复现。O021、O022 实施后同浏览器对照 N=10、100 的 Gallery 与分页页面，记录 Scripting ms 波动并复核焦点及名称。
  **复核（2026-12-14）**　O021 部分已复测，O022 尚未实施，整项保留。Chromium 149 每个配置采集 3 轮×20 次点击。React N=10、100 的 Scripting 中位数为 2.662 → 2.445、7.146 → 6.373 ms，差值均小于各自标准差。Vue 3.5.39 以 Promise 微任务调度刷新，本机 CDP `ScriptDuration` 不计这部分时间，因此改用页面内同步窗口，N=10、100 的中位数为 1.35 → 1.10、2.50 → 1.30 ms；N=100 三轮分别由 2.50、2.45、2.50 降为 1.30、1.30、1.30 ms，`TaskDuration` 中位数 12.726 → 11.938 ms，仍在大于差值的采样波动内。每次点击后的焦点、`aria-current`、计数、缩略图与列表名称前后逐项相同，控制台错误为 0。原始结果见 `.local/review/2026-12-11/scratch/O021/browser/results-verify.json`。
  **复核（2026-12-14）**　已验证。O021 的 Gallery 页面结论见上条。O022 以同一 Chromium 149、1280×800 和固定 en-US / zh-CN 模板对照两个 Pagination 的换页与切语言，基线由 Vite `load` 钩子只替换 `locale-utils.ts` 为 `fa891a2a0` 版本。双端各采 3 轮，每轮换页与切语言各 20 次并单列前三次。React 的 Scripting 中位数为 1.416 → 1.328、2.399 → 2.235 ms，Vue 以包含 Promise 刷新的 TaskDuration 判定，中位数为 6.001 → 5.784、6.989 → 6.740 ms，四项差值均小于采样标准差，不申报确定提速。240 次交互的文案、页码、按钮名称与焦点状态前后一致，控制台错误为 0。Node 探针的 108 个输入输出不变，NumberFormat 215 → 167、PluralRules 108 → 69，整项两个任务均已复测。原始结果见 `.local/review/2026-12-11/scratch/O022/`。
- **V-K03-03 · O108**　Signature 实例 labels.clearText 的覆盖已定位。另以 ConfigProvider 单设 common.clearText、signature.clearText、两者均设三种输入验证回退优先级与实例 label。 **复核（2026-12-10）**　已验证。两端 SSR 均为：只设 common.clearText 仍显示 Clear；设 signature.clearText 则优先显示该值；实例 labels.clearText 被覆盖，独立 clearText 生效。O108 应保留其余 locale 回退，并以相同输入验证修复后结果。
- **V-K04-01 · O026**　**8 kB 的兼容表示。** 已知同词典、同形状的现有编码方案在 Size Limit 是 9,637–10,087 B。若 8,000 B 为独立要求，最低成本是在内存比较一个保留全部键和值的具体表示，按相同 preset 测实际 JS、解码/初始化和懒加载边。需要逐项比对 13 包的导出、原生 ESM 对象与属性、可读写语义以及独立子路径的依赖。产物测量含解码器后仍大于 8,000 B，或使单语言依赖英文整包，即可否定该方案。基线没有此类实现证据。 **复核（2026-12-10）**　仓内事实已核对。现有同形编码样本为 9,637–10,087 B，未证明存在 8,000 B 内的兼容方案。是否把 8,000 B 作为独立要求取决于用户；若要求保留该门槛，开工前另测具体表示、解码器与 13 包对象和子路径身份。 **复核（2026-12-14）**　O026 实施后 zh-CN 发货入口 raw / gzip 为 30,295 / 10,004 B，Size Limit 按自身 ASCII preset 复打仍为 10,087 B。本次未将 8,000 B 作为独立要求，预算按实测向上整 kB 重记为 11 kB。8,000 B 内兼容表示仍无达标证据，本项不记为已验证。
- **V-K04-02 · O028**　**测试合并后的实际成本。** B00 和基线定向测试都基于原测试，其中 2.568 ms 是被合并用例的原窗口。实现后在同 Node 和 Vitest 模式比较保留矩阵是否捕获表中反例，再测 Coverage 和用例窗口。完整进程耗时未估算。 **复核（2026-12-10）**　原文事实已核对。B00 的 2.568 ms 是现有六个用例的加总窗口，并非删后节省。O028 实施后按相同 Node、Vitest 与 reporter 验证保留矩阵能捕获反例，再比较覆盖和用例窗口，不把文件窗口当进程耗时。
- **V-C01-01 · O001**　Button 的 spinner 静态导入只在 loading 默认图标实际使用时构造。复打包保留这条默认路径，区分初始可达与运行时创建，未证实 gzip 可省。 **复核（2026-12-10）**　已验证。两端普通按钮均无 SVG，默认 loading 有 SVG，自定义 loading 图标时无默认 SVG；复打包结果仍含 spinner 标记。该结果区分代码静态可达和运行时创建，不能推算 O001 可节省的 gzip。
- **V-C02-01 · O069**　**Alert 内容迟到。** 同一实例若在首屏已插入空容器，绘制后才写入 title，标志仍是首次创建时的 false。最低成本先用 happy-dom 验证 DOM role，再在浏览器与读屏器对照“先有空 live 区域再更新”和“同时加入 role 与内容”的实际播报。若产品只承诺节点首次插入时播报，不能直接认定这是缺陷。O069 只解决已经确认的 closed→open 情形。 **复核（2026-12-10）**　仓内事实已核对。两端同一空容器在模拟首绘后写入 Saved，role 和 aria-live 均仍为空。是否承诺迟到内容播报需用户明确，并须真实浏览器及读屏器验收；在此之前 O069 仍只处理已确认的 closed→open。
- **V-C02-02 · D003**　**Badge 的 `aria-labelledby` 和其他 AT。** 源码与 `aria-label` 走同一隐藏条件，但基线 Chromium 只实测了 `aria-label`。以真实外部 id、显式隐藏覆盖及原生按钮宿主逐一采集 AX 树和读屏输出。若命名节点不进入 AT 或宿主名称被覆盖，应修订 D003 的最终策略。 **复核（2026-12-10）**　仓内事实已核对。Chromium AX 树中，缺省隐藏时 React 徽标无外部命名 generic 节点、Vue 有；显式 false 两端均有、true 均无，按钮均保持 Inbox。最终策略及其他读屏器播报须由用户验收后决定。 **复核（2026-12-15）**　用户已批准。验证对话在当前构建上重新采集 24 个场景 × 2 端的 Chromium AX 树，使用真实外部 id、原生 button 宿主并核对显式 `aria-hidden` 的 true / false。缺省命名覆盖徽标在两端均无带名 generic 节点，计数与 dot 名称由跟在宿主之后的 sr-only 文本提供。16 个覆盖场景的 button 名称均为 Inbox、可聚焦、子树不变。显式 false 时两端保留调用方名称，true 时两端均隐藏。前提成立，D003 的最终策略无需修订。VoiceOver / NVDA / JAWS 的实际播报，以及 `aria-hidden={false}` + 名称 + sr-only 计数是否重复播报等待人工验收。
- **V-C02-03 · O071**　**AvatarGroup 一般包装与改名。** Vue 自定义包装及 React 自定义包装、修改 displayName 均未计数，已作 SSR 探针。但普通包装不一定承诺被视作直接 Avatar，且无法安全推断任意组件渲染内容。应先明确文档和预期，再决定是否另立方案。O071 只建议直接 memo。 **复核（2026-12-10）**　仓内事实已核对。SSR 中 React 直接 Avatar 有 +1，memo、一般包装和改名无 +1；Vue 一般包装也无 +1。是否承诺一般包装或改名需用户先确定；O071 现有 memo 修复可独立验证，不预设任意组件的渲染内容。
- **V-C02-04 · O014**　**Statistic 首帧。** Vue `packages/vue/src/components/Statistic.ts:93-96` 在 mounted，React `packages/react/src/components/Statistic.tsx:55-79` 在 layout effect 启动。两端均把未设 duration 交给 `packages/core/src/utils/statistic-utils.ts:57,72–75` 的 800 ms 默认。未采真实浏览器第一帧。固定 reduced-motion、初值、动画时长和 viewport，以相同 SSR/hydration 页面逐帧记录。若首帧无差异，不登记性能收益。 **复核（2026-12-10）**　原文事实已核对。100、800 ms 的 Chromium SSR/hydration 样本中，两端早期 rAF 都从 100 变至 0，reduce 均保持 100；常量位于第 57 行。rAF 采样不能确认实际首屏像素，扩展前仍须记录首屏；O014 是 ConfigProvider 任务，不应因此阻塞。
- **V-C02-05 · O068**　**发布级体积和运行时性能。** O068 的虚拟 Symbol 试验没有完整真实构建或多入口身份验证。先以实际发货产物按相同 external 和 gzip 复测单 Avatar 与同时消费 AvatarGroup 的情况。若无收益或身份不同，试验不能作为交付收益。没有真实工作负载、毫秒或帧率采样，本组不登记运行时加速。 **复核（2026-12-10）**　原文事实已核对。虚拟 Symbol 试验仍只是源码内存模拟，不能代表正式多入口。O068 实施后以真实 dist、同一 external 和 gzip 重测 Avatar 单独消费及与 AvatarGroup 同时消费，并检验跨入口身份与运行行为。 **复核（2026-12-11）**　已验证。正式构建与真实 tarball 的 530 个 dist 文件逐字节一致，按 O003 的 external 与 gzip level 9 复打包，只消费 Vue Avatar 从 17,663 / 6,585 B 降到 2,737 / 1,159 B（raw / gzip），不含 Popover；只消费 AvatarGroup 为 14,939 / 5,731 B，gzip 比基线多 5 B，同时消费 Avatar 与 AvatarGroup 为 17,685 / 6,599 B，gzip 多 14 B。子路径之间、根入口与子路径混用及 esbuild splitting 后的注入键同一，组内继承、单头像覆盖、溢出名单打开、Escape 关闭、焦点恢复与 SSR 均通过；未做毫秒或帧率采样，不登记运行时加速。
- **V-C03-01 · O076**　**动态水印的主题切换。** `packages/react/src/components/Watermark.tsx:92`、`packages/vue/src/components/Watermark.ts:102` 无条件把 theme 和 colorScheme 纳入重绘依赖。既有 mock canvas 对照：两端以 `content='Demo'` 和显式 `font.color='#112233'` 切 light → dark，mock canvas 绘制次数 1 → 2。默认主题色同样 1 → 2，而修改 rowGap 后数目仍为 2，CSS size 确实更新。默认文字色经 `packages/core/src/utils/watermark-utils.ts:24`、`packages/core/src/utils/watermark-utils.ts:50` 解析主题，图片加载失败也回退到文字。因此不能一律移除主题依赖。最小补测是在真实浏览器比较明确固定色、默认 CSS 变量色、加载成功及失败图片的像素、渲染时间和同时变化的 props。只有固定色场景收益足以覆盖条件分支及缓存失效成本时才考虑优化。 **复核（2026-12-10）**　原文事实已核对。两端固定色和默认色切主题时 mock 绘制均为 1→2；再改 rowGap 绘制维持 2 且尺寸变化。水印运行时扩展前需在真实浏览器比较固定色、变量色及图片成败的像素和耗时；O076 本身仅为测试等待精简。
- **V-C03-02 · O073**　**发布流水线的单图标结果。** O073 对照是源码内存两阶段 esbuild 模拟，并非实际 tsup 多入口产物。真实发布构建、其他 bundler、聚合 chunk 和 consumer 同时导入注册表时节省可能不同。最低成本是实施后构建单包并对真实 dist 重跑脚本。 **复核（2026-12-10）**　原文事实已核对。当前两阶段 esbuild 数据不等于真实 tsup 多入口发布效果。O073 实施后对真实 dist 用同输入重打包单图标和同时导入注册表的消费者，核对聚合 chunk、其他 bundler 和注册表别名行为。
- **V-C03-03 · O074、O075**　**二维码真实性能。** 两项运行时数据来自 Node/happy-dom 或纯源码、有限样本和指定 80/500 字节。未实测浏览器帧、真实设备、扫码器和生产输入分布。若真实负载以短码或少量更新为主，应重新评估优先级。 **复核（2026-12-10）**　仓内事实已核对。现有结果只覆盖指定 80/500 字节和 Node/happy-dom 样本，不能代表生产频率。真实输入分布、目标设备和扫码器须由用户提供并验收；实施后在固定设备比较帧耗时、矩阵及可扫码性。
- **V-C04-01 · D004**　D004 的 Vue 不传值但监听事件的外部消费者数量及意图未知。若必须维持现有事件驱动契约，应保留当前行为并在双端文档中明确差异，而不是直接改变默认。受控与非受控切换也需在实现后单测。 **复核（2026-12-10）**　仓内事实已核对。Vue 不传值但监听更新的外部用法及意图未知。用户需提供可访问下游并决定是否保留事件驱动契约；定案后再实现并测试受控与非受控切换、双端行为和迁移说明。 **复核（2026-12-15）**　用户已批准。仓内两端 AppShell 与 layout/03 示例均显式传 `collapsed`，没有 Vue 省略 `collapsed` 且带 `collapsible` 的调用。happy-dom 与三轮 Chromium 实测省略时自行切换，显式布尔值只发事件，受控后去掉 `collapsed` 保留最后一次受控值，`collapsedWidth="0px"` 的 `inert` / `aria-hidden` / `tabindex`、内层 Menu、SSR 初值与 Vue hydration 均符合双端契约。显式 `:collapsed="false"` 与 `v-model:collapsed` 迁移路径已执行。仓外 Vue 省略 `collapsed` 且监听事件的调用按迁移说明迁移。
- **V-C04-02 · D001**　D001 中容器断点 CSS 生成器和响应式断点辅助函数是潜在破坏性清理，仓库搜索无法证明外部没有消费者。先查授权可访问的下游，若存在使用方需迁移或保留。对两项不推算 bundle 降幅。 **复核（2026-12-10）**　仓内事实已核对。容器断点 CSS 生成器和网格响应断点辅助函数均是 D001 中的公开候选；仓内调用不代表外部无消费者。须由用户提供可访问下游并决定保留或迁移；未作选择前不删除，也不推算 gzip。
- **V-C04-03 · O001**　AppShell 默认不传 tabs 时仍静态加载 Tabs 链。要提出拆分方案，先在真实应用比较动态加载、tab 首次出现、SSR/hydration 和 bundle 差异。当前测量没有前后修改版，无法声称可减掉哪一部分 gzip。 **复核（2026-12-10）**　仓内事实已核对。两端 AppShell 静态依赖 Tabs，未传 tabs 不能证明打包器剔除该链。比较动态加载、首次展示、SSR/hydration 与 bundle 需要用户提供真实应用及负载；此前不登记可节省 gzip。
- **V-C04-04 · O077**　`print-layout-utils.ts` 除 O077 外，B00 未覆盖的语句包括空根或缺失 frame、body attrs、外链 load/error、constructed stylesheet 与不可读异常、lazy 图片、祖先 CSS 变量及 print 失败/资源 Promise 分支。现有 `tests/core/print-layout-utils.spec.ts:59` 只覆盖内联样式和 afterprint。覆盖不足本身不证明这些路径可删除，也未逐项证实其他缺陷。 **复核（2026-12-10）**　已验证。B00 原始 statementMap 确认缺失 frame、body 属性、外链事件、constructed stylesheet、lazy 图片、CSS 变量和 print/Promise 分支均有零命中；现有测试使用内联样式及 afterprint。零覆盖不能证明可删除。
