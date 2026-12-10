# 发布入口与体积

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

固定 external、压缩方式和消费者后，隔离框架反馈、Core 聚合与具体组件初始化带入的静态依赖。

## 前置与顺序

保持根、子路径和类型条件可用。先复核同口径预算与安装包，再改边；命令式首次使用、SSR、具名导入分别取样。

## 任务表

| 编号 | 波次 | 端          | 任务                                                                   | 来源    | 可观察验收                                                         |
| ---- | ---- | ----------- | ---------------------------------------------------------------------- | ------- | ------------------------------------------------------------------ |
| O001 | W1   | 双端        | Vue 和 React 根入口按名消费单个组件时，拆包会提前载入反馈容器          | T02-F01 | 根导入 Button 不静态加载三个反馈容器，显式调用仍能加载。           |
| O002 | W1   | Core        | Core 根入口只取主题或 tokens 时仍保留英文预设及无关组件初始化          | T02-F02 | 主题与 tokens 单独导入接近叶入口，完整根导出与对象恒等。           |
| O003 | W1   | 文档·生成器 | Size Limit 对同类入口使用不同 external，超限定位混入框架与 Core 的成本 | T02-F03 | 同类入口使用一致 external，逐项复算九个超限。                      |
| O004 | W1   | 测试        | 源码别名通过时，运行时发布子路径仍可能从清单消失                       | T02-F04 | 移除发货子路径时安装包检查失败；源码别名仍独立验证。               |
| O005 | W1   | 文档·生成器 | API 生成模块保留无调用的导出，包含 CLI 从未消费的别名表                | T02-F05 | 生成物逐字节相同，CLI 对已有名、别名和未知名的解析一致。           |
| O006 | W1   | 文档·生成器 | 发布 smoke 为 Button 与 i18n 维护两份等价的 esbuild 执行流程           | T02-F06 | Button 和语言样本仍能分别发现串包，压缩统计口径相同。              |
| O068 | W1   | 双端        | Vue 单独消费 Avatar 仍带入 AvatarGroup 的 Popover 实现                 | C02-F01 | 只导入 Vue Avatar 不携带 Popover；组内注入 Symbol 与现有导出同一。 |
| O083 | W1   | 双端        | 单独消费 Radio 或 Checkbox 时仍打入相应 Group                          | C06-F01 | 只导入 Radio 或 Checkbox 不保留相应 Group，显式 Group 仍工作。     |
| O122 | W1   | 双端        | 仅在预览时使用的 ImagePreview 进入 Upload 子路径首屏                   | C15-F08 | 首次默认预览前不请求预览实现，打开一次且可恢复焦点。               |
| O136 | W1   | 双端        | Vue 菜单具名消费保留未使用的组合组件初始化                             | C17-F08 | 正式产物单取子项可剪去未用构造，同时导入父子行为一致。             |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

### O001 Vue 和 React 根入口按名消费单个组件时，拆包会提前载入反馈容器

- **现状**　`packages/vue/src/index.ts:12,259–277`、`packages/react/src/index.tsx:10,259–272` 同时导出 Button、三个命令入口和三个容器。两个 tsup 的 `onSuccess`（Vue `tsup.config.ts:25–35`、React `tsup.config.ts:23–33`）让 `scripts/rewrite-framework-root-index.mjs:237–318` 写回 ESM 根入口。 复核补充（2026-12-10）：默认 loading 的 SVG 路径在两端复打包后仍存在；运行时仅在 loading 且未提供自定义图标时构造。
- **实施**　在生成的 ESM 出口处先拆开命令式实现和根容器的共享静态块，保留首次调用前的动态边界。用同一参数在内存逐一屏蔽三个命令入口，任一屏蔽均把 Button 从 6 个静态文件降到 4 个。暂时屏蔽三条容器根导出的归因对照为 Vue 1,872 B、React 1,461 B，各 2 个文件。该对照用来定位可回收的部分。只改成直接 re-export 三个 Root 的对照仍为 Vue 6,230 B、React 5,324 B，各 6 文件。建立可兼容的块边界后，Button 的静态差额目标约 3.8–4.4 kB gzip，且只算一次。未验证兼容实现的节省。 复核补充（2026-12-10）：内存试作，只把命令对象移到独立模块不改变 Button 的静态闭包；让三个 Root 的懒加载实现各引用一份私有容器块后，Button 根导入降为 2 个文件、Vue 1,872 B、React 1,459 B gzip，静态输入不含容器和 overlay。实际构建需验证容器定义重复一份的代价。
- **收益（估算依据）**　双端多种不使用反馈 API 的根命名导入都有 3.4–4.5 kB gzip 可定位的差额。实际可减字节取决于能否在保持懒加载的同时拆开这组共享依赖。
- **消费方与回归**　两份根 barrel、各子路径、发布的三种容器及命令包装、ConfigProvider 和 overlay，首次 clear 的根与子路径载入数据见 O173。保留 Message 和 notification 首次调用前关闭与 clear 的行为、LoadingBar 排队顺序、SSR 无宿主导入副作用、两端焦点与 aria 接线。相关用例为 `tests/core/imperative-side-effects.spec.ts`、两端 `Message`、`Notification`、`LoadingBar` spec 和发布 SSR。在真实产物里验证根与子路径可混用。聚合文档 Examples、`README.md:107`、Skill performance recipe 已存在子路径建议。
- **本地验证**　`pnpm quality:release`、`pnpm test:special`。

| 框架  | Button 根 / 子路径 gzip B | Table 根 / 子路径 gzip B | LineChart 根 / 子路径 gzip B |
| ----- | ------------------------: | -----------------------: | ---------------------------: |
| Vue   |             6,230 / 1,710 |          37,465 / 33,608 |               13,636 / 9,474 |
| React |             5,321 / 1,296 |          35,603 / 32,200 |               12,170 / 8,569 |

### O002 Core 根入口只取主题或 tokens 时仍保留英文预设及无关组件初始化

- **现状**　`packages/core/src/index.ts:12–16` 星号展开 utils、types、theme-runtime、themes 和 tokens。`packages/core/src/themes/index.ts:26` 与 `packages/core/src/tokens/index.ts:19–24` 公开两个样本。B00 对 `defaultTheme`、`designTokens` 的根命名消费分别记录 27,171 和 28,144 B gzip（`BASELINE.md:2270–2313`）。
- **实施**　将 Core 的主题叶和 token barrel 设为内部构建入口，发布根显式从对应产物 re-export `defaultTheme` 和 `designTokens`，其余导出沿用原聚合实现。既有 `packages/core/package.json` 出口和源码 API 可沿用。内存双阶段对照从同一输入 27,180 B 降至 2,484 B，28,156 B 降至 1,433 B，分别相差 24,696 和 26,723 B gzip。全量根消费 309,647 B 对 309,601 B，4,246 个运行时导出名逐项相同。它们给出两种独立小消费的估计，不能相加为应用或 tarball 的节省。 复核补充（2026-12-10）：隔离试作（`.local` 副本，tsup 8.5.1）里对照构建与发货 dist 逐字节相同；试作后 `defaultTheme` 27,171 → 2,486 B、`designTokens` 28,144 → 1,431 B gzip，全量根消费 309,612 → 309,610 B，4,246 个运行时导出名与取值、5,812 个导出的类型内容逐项相同，主题对象恒等。代价是 Core tarball 由 74 个文件、packed 982,516 B 增到 85 个文件、1,107,951 B，未打包环境下根静态闭包由 15 个文件增到 19 个。正式 tsup 构建只需让薄根参与声明生成，`index.d.ts` 为 130.8 KB 的具名再导出。
- **收益（估算依据）**　现有两个单符号消费各约 27–28 kB gzip。保留 4,246 个运行时导出名的内存对照已做到各小于 3 kB。正式 tsup 与声明产物仍需验证。
- **消费方与回归**　涉及两端依赖的 Core 根、主题范围及 Tailwind、token 文档、CLI doctor 的现有入口清单、SSR 和独立 locale 子路径。用一轮多入口编译共享同一主题对象，确认例如根 `defaultTheme` 与原路径共用同一个对象。公开的 `index.d.ts` 和 `tokens.css`、主题及 locale 契约应继续照常工作。聚合保持单一来源，脚本沿 `scripts/lib/public-components.mjs:666–739` 管理入口。Core 源文件里的星号和 `api:baseline` 扫描逻辑可一并保持，避免因入口重排引入声明漂移。
- **本地验证**　`pnpm api:baseline:check`、`pnpm exports:check`、`pnpm tokens:check`、`pnpm exec vitest run tests/core/design-tokens.spec.ts tests/core/themes-manager.spec.ts`、`pnpm quality:release`。

### O003 Size Limit 对同类入口使用不同 external，超限定位混入框架与 Core 的成本

- **现状**　`.size-limit.json:20–43` 的两端 Button、Menu 无 `ignore`。`:44–70,84–97` 的 DatePicker、Table、TimePicker 与 `:254–273` 的 LoadingBar 排除 Core 和 Floating UI。以 Vue Button 的同一组件入口为例，Size Limit 为 34,555 B gzip，B00 外置 Core/Vue、独立文件压缩口径下为 1,710 B。 定位于 `tests/README.md:125–132`、`scripts/publish-check.mjs:78–81,742–817,847–855`。
- **实施**　明确诊断配置中每种检查的依赖边界，同类组件与现有发布 smoke 使用一致的对应框架/Core external。若保留含依赖的 full 场景，显式标明它覆盖的成本。按同提交同口径重新记录代表入口与阈值，再处理具体超限。48 项的采样面可继续使用，缺失的 319 个去重目标不构成独立缺陷。本发现量化的是可比性和覆盖数，预计节省生产 bundle 字节为 0。
- **收益（实测依据）**　目前 48 条诊断中 8 条显式配置 `ignore`、40 条省略。统一口径后，同类入口可比较打包体积，9 个超限可按相同的依赖边界逐项复核。
- **消费方与回归**　Size Limit 诊断用户、Release Skill 及 `tests/README.md:129–132` 的发布约定。复用 `exports.import` 检查采样路径与已有 alias 一致。避免把诊断的预算边界变更传入 tarball 的 Button 隔离检查，类型、E2E 和 SSR 契约不涉及修改。
- **本地验证**　`pnpm size`、`pnpm size:check`、`pnpm quality:release`。

### O004 源码别名通过时，运行时发布子路径仍可能从清单消失

- **现状**　`tests/core/published-subpath-aliases.spec.ts:2–11` 加载 React `useFullscreen` 和两端 `notification`。`vitest.config.ts:27–64,74–81` 手写指到源码的运行时别名。仅在内存将 React barrel 中的 `useFullscreen` 来源从 `./hooks/useFullscreen` 改为 `./components/FullscreenButton` 后，根名和 componentSubpaths 仍相同，`buildFrameworkPackageExports` 从 7 个 runtime 路径降到 6，丢失 `./useFullscreen`。
- **实施**　在既有安装 smoke 用现成 `importFromTemp` 验证这 8 个路径（两端 `/useFullscreen`、`/notification`、`/Message`、`/LoadingBar`）的固定导出名与可调用成员，覆盖原 3 个断言在真实包上的语义后移除专门源码 spec。API 快照利用当前 facts 收录已有 framework runtime 子路径，让后续主动增删显式进入 diff。hook 与命令式的生命周期、焦点、ARIA 和 axe 用例仍由现有组件层测试承担。可直接归因的源码用例窗口以上限约 1.5 ms 计，完整进程墙钟变化未测。
- **收益（实测依据）**　现有 1 个 source spec 的三条 typeof 断言看不到发布路径失效。两个框架的 13 个 runtime 子路径也未在当前公共 API 快照形成独立条目。改动价值是防止生成后静默丢出口，源码用例只减少 1 个。
- **消费方与回归**　两个框架的 manifest、Vitest 别名、SSR/真实 tarball 消费、FullscreenButton 和命令式 feedback 消费方、生成的 API 快照与已有类型检查。Vitest 别名按实际源码使用方核对，测试模式见 O251。命令式反馈的安装包隔离和双端行为分别按 O174 与现有组件 spec 验收。`/Message` 与 `/LoadingBar` 已有两端源码行为 spec，保持这些 spec 对源绑定的覆盖。包级检查只取导出和值，避免在 SSR 上触发 DOM。
- **本地验证**　`pnpm quality:release`、`pnpm test:coverage:report`。

### O005 API 生成模块保留无调用的导出，包含 CLI 从未消费的别名表

- **现状**　全跟踪路径引用中，`scripts/lib/public-components.mjs:560–565,593–598,741,1040–1042,1085–1089` 的 `kebabToPascal`、`propsToPublicComponents`、`REQUIRED_CORE_PACKAGE_EXPORTS`、`getDocTarget`、`CLI_ADD_RESOLUTIONS` 及 `scripts/lib/docs-api.mjs:1220–1222` 的 `isCommandApiComponent` 只命中定义。公共面由 `scripts/generate-api-baseline.mjs:188–214` 读取三包源码入口及子路径事实。
- **实施**　删除以上 6 个已确认无消费者的声明，CLI 现行映射是唯一生效的来源。`scripts/sync-package-exports.mjs` 已有的 CLI JSON 流程继续承载组件清单和迁移映射。约 24 条源码行及相关失效注释，无运行时或 tarball 字节收益。
- **收益（实测依据）**　可移除 6 个内部闲置声明约 24 行，并清除会被误当作事实源的 CLI 映射。
- **消费方与回归**　docs/API、exports、CLI add 与 doctor、两个 Demo、Vitest 别名及其发布 config 改写。生成物应保持一致。用现有 CLI 的 add、doctor 和模板测试核对交互结果、兼容别名顺序、大小写与输出。
- **本地验证**　`pnpm docs:api:check`、`pnpm api:baseline:check`、`pnpm exports:check`、`pnpm exec vitest run tests/core/docs-api.spec.ts tests/core/cli.spec.ts`。

### O006 发布 smoke 为 Button 与 i18n 维护两份等价的 esbuild 执行流程

- **现状**　`scripts/publish-check.mjs:802–826` 的 `bundleInstalledImport` 从 `specifier` 与 `importName` 组成一段 JS。`:942–963` 的 `bundleInstalledSource` 接收 JS。
- **实施**　保留 `bundleInstalledSource` 为共同执行点，Button 调用只负责提供原入口字符串。为当前 4 个 Button 和 5 个 i18n 场景继续使用原 external 和断言。减少一份易漂移的配置与错误分支，无 bundle 节省或测试提速结论。
- **收益（实测依据）**　两处编译设置和错误处理完全重叠，现有 helper 可承接两个调用点。预计省 15–20 行，运行次数不变。
- **消费方与回归**　双端根及 Button 子路径、Core `defineText` 和带或不带中文 locale 的 DatePicker、真实安装与 SSR 仍从原 smoke 调用。根/子路径预算与语言禁止标记保留。
- **本地验证**　`pnpm quality:release`。

### O068 Vue 单独消费 Avatar 仍带入 AvatarGroup 的 Popover 实现

- **现状**　`packages/vue/src/components/Avatar.ts:21,106` 仅为注入组上下文引用 AvatarGroup。`packages/vue/src/components/AvatarGroup.ts:27,31,48,94,144` 在同一模块创建 Symbol 和 `defineComponent`，并引用 Popover。React 为 2,222 / 1,015 B。
- **实施**　将 Vue 的组注入键和类型移到一个轻量模块，让 Avatar 与 AvatarGroup 引用同一键，并从现有 AvatarGroup 子路径继续再导出该键。保留组内 size、shape、itemClass、溢出 Popover 和 SSR 契约。内存试验以单 Symbol 虚拟模块替换 Avatar 一条导入，源码输出从 17,688 / 6,580 B 降到 2,737 / 1,159 B。它没有实现真实共享模块，需正式构建验证。
- **收益（估算依据）**　相同参数的 Vue 源码单组件内存对照从 6,580 降到 1,159 gzip B，相差 5,421 B。这是只替换 Avatar 的依赖边的归因试验，不是正式构建后的实测节省。实际消费 AvatarGroup 或同一浮层时，共享代码可能已被应用使用，不能重复累计。
- **消费方与回归**　`packages/vue/src/components/AvatarGroup.ts:82-94` 与 `packages/vue/src/components/Avatar.ts:105-117` 必须取得同一 Symbol。已有组级 size/shape、单头像覆盖、溢出名单、Popover 键盘及焦点行为不可丢失。检查双端 Avatar spec、Vue 真实子路径、SSR、示例、声明和导出生成。通过 Popover 的现有组件测试复验溢出名单打开、Escape 关闭与焦点恢复。发货产物的实际 chunk 划分及依赖去重仍待测。
- **本地验证**　`pnpm exec vitest run tests/vue/Avatar.spec.ts tests/react/Avatar.spec.tsx`、`pnpm test:group:basic --framework vue`、`pnpm quality:release`。

### O083 单独消费 Radio 或 Checkbox 时仍打入相应 Group

- **现状**　`packages/vue/src/components/RadioGroup.ts:34`、`packages/vue/src/components/RadioGroup.ts:62`、`packages/vue/src/components/CheckboxGroup.ts:21`、`packages/vue/src/components/CheckboxGroup.ts:46` 将上下文与 `markFormItemGroupControl(defineComponent(...))` 放在同一组合文件。React 对应 `packages/react/src/components/RadioGroup.tsx:44`、`packages/react/src/components/RadioGroup.tsx:197`、`packages/react/src/components/CheckboxGroup.tsx:30`、`packages/react/src/components/CheckboxGroup.tsx:139`，随后给组设置 displayName。Vue Radio 实测 6,456 B / gzip 2,529 B，Checkbox 5,804 / 2,220。
- **实施**　只让没有外部可观察副作用的组构造可被 tree-shaking 消除，同时保留已消费 Group 的标记、名称和上下文。已有 dist 内存对照：给 Vue 外层标记和内层 defineComponent 标纯。React 将标记及 displayName 合到带纯标记的初始化表达式。子组件消费者的组渲染标记消失，Vue Radio 变 3,984 / 1,739、Checkbox 4,058 / 1,713。React Radio 3,230 / 1,534、Checkbox 3,469 / 1,664，分别少 gzip 790、507、718、422 B。相应 Group 单独消费的 Vue 体积不变，React 增 10、9 gzip B。这只是对 dist 的内存试作，不是完成实现。
- **收益（估算依据）**　已实测当前消费者包及仅改变组初始化表达式的内存试作。正式构建与真实安装收益尚未验证。四个结果对应四个独立单组件消费者，不能相加。
- **消费方与回归**　需保留 FormItem 对 group 的静态识别及组内 children/options、焦点与 ARIA。关注两端组件子路径、根入口、SSR 和 `examples/example/react/src/examples/checkbox/02/App.tsx:20` 等组合用法。构建器必须保留标纯注释，不能以删除公开组或抽离第二套组实现换体积。最终需核查导出、类型及生成的 API 文档/基线。
- **本地验证**　`pnpm quality:release`。

### O122 仅在预览时使用的 ImagePreview 进入 Upload 子路径首屏

- **现状**　React `packages/react/src/components/Upload.tsx:388–395,706–712`、Vue `packages/vue/src/components/Upload.ts:360–367,781–789` 只在组件端默认预览有源且打开时渲染 ImagePreview。现有 `dist/components/Upload.mjs` 同时有组件实现的具名绑定和 ImagePreview chunk 的裸导入。只改具名边为 `import()` 时，动态新增文件约 100 B，主要预览代码仍在静态闭包。
- **实施**　以现成 ImagePreview 组件为懒载入边界，框架各用自己的异步组件接线。生成的 Upload 子路径按实际依赖消除预览裸导入，确认根入口与组合消费没有另外把预览提前拉入。只用 Upload 的文本表或自定义 `onPreview` 时，以外置 Core 的 2.0–2.2 kB gzip 初始差额为估计。加载预览后的净增为 826–859 B 左右，以实包重测。
- **收益（估算依据）**　外置 Core 的单组件复打包，默认态静态 gzip 可少 2,233 B（Vue）或 2,044 B（React）。打开预览时下载额外文件，访问全部功能的合计字节会上升。npm tarball 减量未测。
- **消费方与回归**　两端 Upload 的文本、图片卡、内置预览、自定义 `onPreview`、对象 URL 回收、FormItem 和 SchemaForm 消费、SSR、焦点/滚动锁、连续点击与关闭。浏览器加载失败和组件卸载后到达的结果需要按现行错误与回收约定收尾。子路径声明与既有静态 ImagePreview 直接导入继续可用。
- **本地验证**　`pnpm exec vitest run tests/react/{Upload,ImagePreview}.spec.tsx tests/vue/{Upload,ImagePreview}.spec.ts`、`pnpm quality:release`。

### O136 Vue 菜单具名消费保留未使用的组合组件初始化

- **现状**　Vue `packages/vue/src/components/ContextMenu.ts:77,135,223,534,719` 与 `packages/vue/src/components/Dropdown.ts:68,126,335` 以对象字面量调用 `defineComponent`，发货 ESM 同一模块里的调用没有纯标记。已安装 Vue 3.5.39 的 `@vue/runtime-core/dist/runtime-core.esm-bundler.js:1690–1695` 对对象参数直接返回原有对象。
- **实施**　仅给这两个 Vue 文件的对象式构造加能保留到 ESM 的纯标记，沿用当前共享上下文与公开入口。试作只在 esbuild onLoad 对现有 dist 文本加标记，没有移动模块。子路径 ContextMenu 静态从 17,205 原始 B / 6,233 gzip B 到 13,173 / 5,243，包根具名同组件从 26,434 / 10,559 到 22,410 / 9,524。子路径 ContextMenuItem 从 17,209 / 6,235 到 2,196 / 1,092，DropdownItem 从 14,952 / 5,705 到 3,296 / 1,440。各是单消费者分母，不相加。
- **收益（估算依据）**　仅消费 Vue ContextMenu 子路径具名根组件的样本少 990 gzip B。子组件独用有更大下降。数值来自内存对照，待正式构建和安装包复测。
- **消费方与回归**　Vue 的四个 ContextMenu 和三个 Dropdown 根/子路径具名及现有默认入口、注入 symbol、组件定义名和 SSR。ContextMenu 与全部三子件一起使用的对照仍是 6,252 gzip B，Dropdown 根和 AppShell 对照不变，因为根真实需要条目 renderer。React 的模块形状另有顶层 `displayName` 和 `forwardRef`，本试作没有更改。
- **本地验证**　`pnpm quality:release`。

## 测试空档与折并

基于安装包验证根与子路径的 Button、Table、LineChart 及命令式反馈。源码别名不能证明发布路径存在。清单的 `import` 与 `types` 均须能解析。正对照保留 Group、容器和 API 共同导入；分包后仍需首帧、SSR 与延迟调用检查。

## 跨组件核对

### 九项超限与消费样本

B00 的 Size Limit 表（`BASELINE.md:71–125`）中，以下为实测 gzip / 预算，单位 B。Core full 280,546 / 230,000，Vue full 525,232 / 434,000，React full 567,249 / 477,000。Vue Menu 69,395 / 62,000，React Menu 62,521 / 56,000，Vue ContextMenu 57,228 / 56,000，Vue NavigationMenu 58,552 / 58,000，Core tailwind 14,206 / 8,000，Core zh-CN 10,087 / 8,000。先报告 external 和压缩方式；只对同一实际消费者做前后相减。

下表列审查时以相同 esbuild 选项打包具名导入的补证。数字为根减子路径的 gzip B，顺序 Vue / React。保留基线输入复测；各消费者都可能包括相同的五个额外静态文件，整列不能求和。

| 样本（审查组）                 | 实测与归属                                                                                                                                                                                                                                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AppShell、菜单（C04、C17–C20） | AppShell 可触达 Tabs；Vue Menu / NavigationMenu 共 66 个内存样本。只给 AnchorLink 对象式构造加 pure，试作少 1,640 gzip B；ScrollArea、ScrollSpy 对照为 0。归 Vue 构造注解任务。                                                                                                                     |
| 图片与浮层（C14、C16、C17）    | 英文 chunk 需保留 label fallback 后单测。用 C16 六组件与 C17 菜单分别取根、子路径正反对照，容器和组合子项须可独立导入。                                                                                                                                                                             |
| 文件、滚动（C15、C21）         | Upload 4,254 / 3,723，FileManager 4,514 / 4,013，Carousel 4,520 / 4,013，Marquee 4,578 / 4,084。Carousel/Marquee 的八组 pure 对照收益均为 0。                                                                                                                                                       |
| 反馈（C22）                    | 首次只调 clear：DOM 子路径新增 3–6 文件、2,101–7,651 gzip B，根新增 3 文件、979–1,562 B；SSR 根新增 2 文件、577–600 B，子路径 0。子路径先到 Root 代理，首次命令仍可能动态加载实现，修正 B00 :2215 的简写。                                                                                          |
| 树与列表（C23）                | Tree 4,541 / 4,015，VirtualList 4,578 / 4,085，InfiniteScroll 4,526 / 4,019。六组样本共享根归因。                                                                                                                                                                                                   |
| 导出与声明（C25）              | 两端 DataExport 对 Core `/utils/data-export` 同时有静态与动态 external 边；复测纯 custom 路径，暂不报可省字节。Vue VirtualTable 声明 18,901 B，React 411 B；缩短需保持 Vue props、slots 的类型能力。                                                                                                |
| 图表（C26、C27）               | C26 十个入口、C27 的 32 个根/子路径样本：根六个静态输出、子路径一个，动态新增零。Waterfall 与 Sankey 的 React 子路径无 react-dom；C27 另七个带提示的图仍外置 react-dom。Core external，不能据此给公开 helper 报 Core 字节。                                                                         |
| Gantt、OrgChart（C28）         | 八个样本，4,521 / 4,010、4,514 / 4,003。Vue 声明分别 9,096 / 6,791 B，React 1,667 / 1,305 B；复核 DefineComponent 重复展开的类型等价性。                                                                                                                                                            |
| 编辑器（C29）                  | `readDocumentOwnerLocale` 单取时无 manager 字节，叶子 308 raw / 220 gzip B。Core 根 96,287 / 27,258 B，另含富文本聚合。内联 Core 的 Code 消费者为 Vue 102,088 / 29,128、React 100,702 / 28,789。富文本转出在 `packages/core/src/utils/index.ts:233,236,239,242,245` 与 `utils/styles/index.ts:99`。 |
| 拖放、通知（C30、C31）         | Drag 4,524 / 4,013，TaskBoard 4,518 / 4,015。NotificationBell 未做同类根减子路径；Bell 与 Popover、Icon 的交集和减去 Center 的差集重叠。只内联 Core 时注册表源块两端各 11,779 raw B，图标所有权归基础篇。                                                                                           |
| 工作流（C32、C33）             | Designer 4,511 / 4,014，Viewer 4,371 / 4,019；ActionBar 4,246 / 3,554，Timeline 4,232 / 3,535，Shell 4,523 / 4,012。ActionBar 与 Timeline 共入口；Vue 两处 pure 试作令单取 ActionBar 子路径从 20,168 到 14,855 gzip B，根从 24,414 到 19,209。完整 Timeline、Shell 与同时导入两者为零差值。         |
| CLI/MCP（T03）                 | 两个单入口分别为 100,075 / 21,981 与 54,525 / 13,714 raw/gzip B。Rollup 后仅入口整体精确对齐，不能把前置 metafile 的 doctor、migrate 等归因当作最终节省。                                                                                                                                           |

框架根、Core 根、组件组内静态边、示例沙箱是不同测量对象。命令式反馈首次 clear 的增量归反馈篇；计算共享 chunk 的同一份字节只归一个消费样本。

## 待验证

每项的编号后列出受影响的任务或决策。探索性测量只挡对应的扩展或收益认定。

- **V-T02-01 · O001**　O001 的兼容修复仍需证明。归因对照表明同时有根容器导出和命令动态路径时共享内容进入静态闭包。最小补测是在不改导出集合和调用顺序的内存试作上，前后比较双端 Button 的 `metafile`，再从真实包检查只调用一种反馈 API 时的初始与延后载入字节。如果容器或 overlay 仍在普通组件静态闭包，试作即未达成目标。现有记录也没有浏览器冷缓存请求或帧耗时，不能据此申报运行时收益。 **复核（2026-12-10）**　已验证。同一 esbuild 0.28.1 参数下归因全部复现：逐一屏蔽 Message、notification、LoadingBar 的动态导入，Button 根导入各降为 4 个静态文件；三条全屏蔽降为 1 个文件、Vue 1,709 B、React 1,299 B gzip；只去三条容器再导出为各 2 个文件、1,872 与 1,461 B；改成直接再导出三个 Root 仍为 6 个文件、6,230 与 5,324 B。试作一把三个命令对象原样移入独立模块并由根静态再导出，双端 Button 仍为 6 个文件、6,230 与 5,321 B，三个容器与 overlay 仍在静态闭包，未达成目标。试作二保持根入口文本、导出集合与调用顺序不变，只让三个 Root 的懒加载实现各引用一份私有容器块：Button 降为 2 个文件、Vue 1,872 B、React 1,459 B gzip，静态输入只剩 Button 块、其两个依赖、根入口和 tiger-config。同一次试作里 Table、LineChart、Select、Modal+Tooltip 的静态差额为 Vue 3.2–3.8 kB、React 2.9–3.2 kB gzip，ConfigProvider 为 1.7 与 1.4 kB。真实包只取一种反馈 API 时，根导入初始 6 个文件、延后 2 个，Vue 的 Message、notification、LoadingBar 分别为 4,854 加 648、4,851 加 689、4,886 加 1,078 B gzip，React 为 4,360 加 652、4,354 加 690、4,394 加 1,087 B；对应子路径初始 1 个文件、延后 1 个，Vue 为 343 加 2,279、341 加 2,638、374 加 1,333 B，React 为 344 加 2,060、341 加 2,417、371 加 1,173 B。试作二的代价是容器定义出现两份，同时使用根容器导出和命令 API 时静态与延后载入各含一份。真实构建、容器身份、根与子路径混用和浏览器冷缓存请求留到 O001 实现后验证，本项不申报运行时收益。
- **V-T02-02 · O002**　O002 的内部入口试作尚未生成正式声明与 tarball。可证伪条件是任一现有 Core 导出、类型条件、主题对象恒等或后置 root 具名体积与对照不符。最低成本是隔离构建 Core 并校验 `exports.import`、`index.d.ts`、两条具名消费和完整根导出集合。 **复核（2026-12-10）**　已验证。在 `.local` 副本里用 tsup 8.5.1 做隔离构建，对照构建与发货 dist 的 69 个文件逐字节相同。试作把主题叶与 token barrel 设为内部入口、发布根改为薄根后：26 个出口键的 50 个条件目标齐全，4,246 个运行时导出名与取值逐项相同，内置主题范围取到的对象与根导出全等。同参数消费 `defaultTheme` 27,171 → 2,486 B、`designTokens` 28,144 → 1,431 B gzip，全量根消费 309,612 → 309,610 B，与内存对照相差 2 B 以内。类型面包根 5,812 个导出（4,246 个值、1,569 个类型）的导出名、值与类型属性和类型内容逐项相同，引用全部导出的消费者在两端都通过 `tsc --noEmit`。薄根直接参与声明生成时 `index.d.ts` 是 130.8 KB 的具名再导出，不重复 1.3 MB 的聚合类型。代价是 tarball 由 74 个文件、packed 982,516 B 增到 85 个文件、1,107,951 B（声明两阶段生成并手写三行 `index.d.ts` 时为 1,075,257 B），未打包环境下根静态闭包由 15 个文件增到 19 个。正式构建、`publish:check` 和两端发布声明留到 O002 实现后复核。
- **V-T02-03 · 暂无排期任务**　Vue 发布声明比 React 多 674,092 B unpacked（851,679 对 177,587。`BASELINE.md:2320–2324`）。需先逐文件归因到根声明或共有类型折叠，确认能在保持 Props 与 slots 类型的情况下减量。最低成本是重用 B00 tarball 清单，对齐 `index.d.mts` 和两端同名组件声明的大小、导出与重复类型。当前不申报发布或 TypeScript 编译收益。 **复核（2026-12-10）**　归因已完成。851,679 与 177,587 B 与当前 dist 的 173 和 174 份声明一致。差额 674,092 B 中 668,245 B 落在两端同名的 165 份组件声明：Vue 有 161 份把运行时 props 选项整体展开在 `vue.DefineComponent<vue.ExtractPropTypes<{…}>>` 里，从 `ExtractPropTypes` 到文件末尾合计 722,562 B；React 同名声明有 162 份引用 Core 或共享声明块的类型，例如 Table 为 18,632 对 1,342 B、VirtualTable 为 18,901 对 411 B、Pagination 为 11,051 对 1,048 B。根 `index.d.mts` 为 16,540 对 14,757 B，composables 与 hooks 为 5,000 对 6,205 B。减量试作留到为声明折叠登记任务之前，届时在隔离构建里保持 Props 与 slots 类型，比较类型检查结果和声明字节数。本项原先标的约束对象是 O004，O004 只处理运行时子路径清单，已改标；当前没有排期任务承接，不申报发布或 TypeScript 编译收益。
- **V-T02-04 · O002**　`chunk-FDP3ACVY.js` 的 30,271 B 原始文件同时包含 en-US 与 DatePicker 英语文本，Core 根静态闭包含该 chunk。若想量化在仍使用默认语言的组件里缩减 locale 的潜力，应保留真实 label fallback 做单语言消费者复打包，只在对照中替换一条依赖边。整块原始或 gzip 字节不足以估计可减量。 **复核（2026-12-10）**　已验证。`packages/core/dist/chunk-FDP3ACVY.js` 现为 30,271 B，其中 DatePicker 英文段 664 B、en-US 全量包 29,607 B，共 80 个顶层段。把 Core 根一并打包、保留全部 label fallback、只把引用该块的依赖边改指向裁剪包后：Vue Button 子路径由 30,106 B gzip 降到 22,778 B（只留闭包内 getter 读到的 10 段）和 21,559 B（全量包清空），Vue Table 为 92,811 降到 87,855 和 84,311 B（25 段），Core 根 `defaultTheme` 为 27,171 降到 19,853 和 18,616 B。即默认语言消费者里 en-US 全量包约占 8.5 kB gzip，只留被读到的段可省 5.0–7.3 kB gzip。Core 保持 external 时这部分字节留在 Core 根闭包里，不计入组件入口。取得这项减量需要改变默认 label fallback 的装载方式，当前没有排期任务；O002 的主题与 token 入口试作不依赖它。
