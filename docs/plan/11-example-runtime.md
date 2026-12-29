# 示例平台与预览

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

稳定沙箱 iframe 高度与编辑态，缩小首次预览闭包，去除重复读取与元数据资源。

## 前置与顺序

不移动编号 Demo 的物理目录，不缩窄编辑器允许的导入。先验证首次闭包，再分开验证草稿失效、跨预览共享和 registry。

## 任务表

| 编号 | 波次 | 端   | 任务                                                                           | 来源    | 可观察验收                                                                                                                                                                                                                                                 |
| ---- | ---- | ---- | ------------------------------------------------------------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O267 | W4   | Demo | React 首次编辑草稿就清空已运行预览的状态                                       | T04-F03 | 未点击运行时编辑草稿不替换 iframe，不丢失已运行状态。                                                                                                                                                                                                      |
| O269 | W5   | 测试 | SSR 产物检查接受缺少日期输入的根页                                             | T04-F05 | 删去 SSR 根页日期输入会使检查失败。                                                                                                                                                                                                                        |
| O271 | W4   | Demo | registry 为已经同步导入的 demo.json 再发一份 raw chunk                         | T04-F07 | registry 不发未消费的元数据 raw chunk，导航及预览仍可用。                                                                                                                                                                                                  |
| O278 | W4   | Demo | 组合原语 Demo 的预览视口持续增高                                               | I01-F07 | 没有任何交互时，两端 use-chart-interaction/02 的预览 iframe 高度在内容稳定后保持不变，悬停打开的 tooltip 在指针移开之前保持打开。                                                                                                                          |
| O303 | W4   | Demo | 示例沙箱里点「导出 Excel」解析不到 data-export 资源                            | I01-F32 | 两端生产预览点「导出 Excel」下载 report.xlsx，内容与直接消费构建产物的下载一致。                                                                                                                                                                           |
| O367 | W4   | 工具 | Dev 模式示例沙箱把 Vite CSS JS 包装模块当纯 CSS 内联导致 Tailwind 样式全部失效 | I01-F96 | 示例站 vite dev 下沙箱 iframe 的 style 元素内容为有效 CSS（含 .block、.h-full 与 preflight），不再混入 export default / __vite__updateStyle 等 JS 模块代码；dev 预览图表 svg 计算样式 display 为 block，布局与生产构建一致；生产构建沙箱样式加载行为不变。 |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

### O267 React 首次编辑草稿就清空已运行预览的状态

- **现状**　React `examples/example/react/src/components/DemoBlock.tsx:120–148,190–207,279–283,367–370` 把 `isDirty` 同时用于草稿状态和 build 回调依赖，第一次编辑便把上一次成功的 JS 再做成一个新的 srcdoc。Vue `examples/example/vue3/src/components/DemoBlock.vue:121–161,194–197,252–255` 只在运行成功或语言/主题变化时重建，重建时也会读当前草稿标记。以 `#/button` 的 `button-01` 把「小号」改为另一文案，填入后观察约 800 ms。
- **实施**　两端用提交运行的文件快照决定 JIT，同成功的编译结果一起记录。草稿 dirty 只驱动编辑提示，主题/语言重建读取上一次成功结果自带的标记。针对首次编辑预期少一次应用挂载和一整轮资源处理，React JIT 请求延迟到真正运行新源码。
- **收益（实测依据）**　用户尚未点击运行时，React 会重新挂载应用并加载浏览器 Tailwind JIT。Vue 的草稿编辑没有这次刷新。
- **消费方与回归**　两端 DemoBlock、编译失败时保留的预览、多文件运行、正在编译时的继续编辑、重置和主题/语言切换。用已有请求顺序控制处理不同快照的结果，保持 worker 和 iframe 文档独立。
- **本地验证**　`pnpm exec playwright test e2e/playground.spec.ts --project=chromium`。

### O269 SSR 产物检查接受缺少日期输入的根页

- **现状**　`scripts/lib/ssr-artifacts.mjs:5–22` 在所有产物 HTML 的拼接字符串中查日期。`examples/nextjs/app/page.tsx:9–15` 与 `examples/nuxt/app.vue:29–34` 的说明段落都含同一日期。用 `git archive HEAD examples/nextjs examples/nuxt` 在 scratch 取同一提交，链接现有 node_modules 后分别运行本机 `next build`、`nuxt build`，产物的根页均有 1 个 `input[value="2024-01-15"]`。
- **实施**　在 Next 的 `.next/server/app/index.html` 与 Nuxt 的 `.output/public/index.html` 检查真实的日期输入和值，沿用其余 CSS/图表标记。保留 `tests/core/ssr-frameworks.spec.ts:48–90,93–159` 的独立树稳定输出和两端 hydration 绑定测试。收益为给两种构建恢复同一个失效的输入契约。
- **收益（实测依据）**　替换一条失真的格式检查，真实 DatePicker 预渲染缺失时两端的构建验收才能失败。
- **消费方与回归**　`scripts/check-ssr-examples.mjs:49–55` 和 `scripts/publish-check.mjs:212–228` 同用产物 helper，后者用已打包的库。跟随真正的产物根页、输入属性与格式，避免把 Next 的序列化 payload 或任何说明文字当作输入。
- **本地验证**　`pnpm example:ssr:check`、`pnpm publish:check --skip-build`、`pnpm test:coverage:report`。

### O271 registry 为已经同步导入的 demo.json 再发一份 raw chunk

- **现状**　React `examples/example/react/src/playground/registry.ts:9–17,45–48` 与 Vue `examples/example/vue3/src/playground/registry.ts:9–17,45–48` 用同步 glob 读取所有元数据，又用 raw glob 包含全部 JSON，运行时才排除同一个文件名。在 `registry-probe.mjs` 用当前两端 Vite 配置、`write:false`，对照仅给 raw glob 加排除 `!../examples/*/*/demo.json`。React 排除了 421 个 raw chunk（129,288 B 原始、114,637 B gzip），registry 230,431 → 188,639 B，gzip 56,236 → 51,688 B。
- **实施**　两端在 raw glob 中排除元数据文件，保留源码中用于演示的其余 JSON。两个对照的编号 App raw 入口数仍为 421/420，合计减少 341,760 B 原始 JS，其中首个路由 registry 各减少约 4.5 kB gzip。
- **收益（实测依据）**　两端生产 JS 共去掉 841 个从未使用的 raw chunk，首次加载 Demo 路由的 registry 也变小。
- **消费方与回归**　两端 DemoPage、动态文件加载和侧栏路由继续使用同一个 metadata 条目。`scripts/validate-example-sources.mjs:118–146`、`scripts/validate-example-compile.mjs:26–47`、`scripts/generate-api-docs.mjs:1419–1437` 与 `tests/mcp/mcp-routing.spec.ts:70–92` 都直接读磁盘注册文件。仅调整 Vite raw glob 时这些入口保有原文件。
- **本地验证**　`pnpm quality:examples`、`pnpm exec playwright test e2e/example-runtime.spec.ts --project=chromium`。

### O278 组合原语 Demo 的预览视口持续增高

- **现状**　两端组合原语 Demo（React `examples/example/react/src/examples/use-chart-interaction/02/App.tsx:33–36`，Vue `examples/example/vue3/src/examples/use-chart-interaction/02/App.vue:65–68`）给 `ChartCanvas` 传 360×240，`responsive` 默认开启（React `packages/react/src/components/ChartCanvas.tsx:30`，Vue `packages/vue/src/components/ChartCanvas.ts:49`），宿主带 `h-full`（React `:96`，Vue `:136`），SVG 尺寸取自宿主的实测尺寸。示例站的预览按内容高度调整 iframe 高度（React `examples/example/react/src/components/DemoBlock.tsx:234`）。预览 iframe 一进入视口并开始有动画帧，SVG 高度就在没有任何交互时增长：3 秒采样内 React 从 264 涨到 868 px（约 199 px/s），Vue 从 292 涨到 1504 px（约 398 px/s），更长的运行里 React 到过 2,200 px 以上。悬停打开 tooltip 后柱顶随之下移越过指针，tooltip 约 1 到 1.8 秒后自行关闭；`locator.hover` 与 `scrollIntoViewIfNeeded` 等待元素稳定的操作在这个 Demo 上超时。推断（未验证）：预览容器按内容撑高，画布又跟随容器高度，两者互相推动。原因没有查，全仓文档与 findings 里没有已有记录。`ec0ae878a` 上仍如此，与 O045 的改动无关。来源是 O045 实现报告（2026-12-13）的范围外发现。
- **实施**　先确定反馈环在哪一侧：`ChartCanvas` 的响应式测量在高度不受约束的宿主里，还是 sandbox 按内容高度同步 iframe 高度（`examples/example/shared/playground/sandbox.ts:100–141`）。在产生环的一侧切断，让测量结果不依赖由它自己撑大的高度；库侧与示例侧都要改时分别说明。只改 Demo 的写法时写明库侧的宿主约束。修复后在同一批 Demo 上重取 3 秒采样。
- **收益（实测依据）**　示例站里这个 Demo 的高度稳定，悬停 tooltip 在指针移开之前保持打开，Playwright 的 hover 类操作可用。未测耗时。
- **消费方与回归**　两端 DemoBlock、其他使用 `responsive` 的图表 Demo（Line、Area、Bar 等）、O265 的高度测量、`ChartCanvas` 的响应式尺寸与 `onResolvedSizeChange`。短窗口的面板限高、固定视口与 Toast 空间沿用 O265 的回归面。
- **本地验证**　`pnpm exec vitest run tests/react/ChartSubComponents.spec.tsx tests/vue/ChartSubComponents.spec.ts tests/core/playground-sandbox.spec.ts`、`pnpm exec playwright test e2e/playground.spec.ts --project=chromium`。

### O303 示例沙箱里点「导出 Excel」解析不到 data-export 资源

- **现状**　D001.16 验证（2026-12-20，报告 `.local/review/2026-12-11/log/D001.16-verify.md`）在两端生产预览的 data-export 路由点第二组「导出 Excel」，界面显示「导出失败」，没有下载。基点 `bef2a33c8` 与当时的工作区相同：Vue 与 React 都在 Vite 预加载阶段抛 TypeError，沙箱里的 blob 模块不能解析 `/Tigercat/vue/assets/data-export-*.js` 或 `/Tigercat/react/assets/data-export-*.js`，序列化没有执行。两端示例分别从 `examples/example/vue3/src/examples/data-export/01/App.vue:3`、`examples/example/react/src/examples/data-export/01/App.tsx:2` 导入 DataExport。组件在点击时动态导入 `@expcat/tigercat-core/utils/data-export`（Vue `packages/vue/src/components/DataExport.ts:34`，React `packages/react/src/components/DataExport.tsx:37`）。生产示例的 Vite `base` 是 `/Tigercat/vue/` 与 `/Tigercat/react/`（`examples/example/vue3/vite.config.ts:56`，`examples/example/react/vite.config.ts:68`）。沙箱把宿主取到的模块内联成 blob 时，只改写以 `./`、`../` 或 `http(s):` 开头的说明符（`examples/example/shared/playground/sandbox.ts:257`），以 `/` 开头的绝对资源路径留在 blob 模块里。同一份示例源码放到普通 Vite 里直接消费各框架构建产物和三份 Core 产物时，六份 `report.xlsx` 都是 3658 字节且逐字节一致，含两行姓名，并排除了隐藏列。库的导出本身可用，失败只出现在示例沙箱的生产预览。来源是该验证报告的范围外发现，用户于 2026-12-20 批准登记。 后续 O265/O266 实测补充：包根导入 `Message` / `notification` 及 `DataExport` 动态 chunk 除 `/Tigercat/...` 绝对路径外，还因 Vite `__vitePreload` helper 位于主站入口 chunk、动态 chunk 反向引用主站入口导致 iframe 内 `SecurityError: replaceState`，同属本任务根因（不另立任务）。
- **实施**　让生产预览在内联模块时能解析站点 `base` 下的绝对资源，至少覆盖 DataExport 这次动态导入，使点击「导出 Excel」执行序列化并下载文件。不改 DataExport 的公开回调、列过滤和 xlsx 内容。直接消费构建产物的 Vite 路径保持 3658 字节、两行姓名、排除隐藏列。若改写范围扩大到其他绝对路径，写明还会内联哪些动态 chunk，并确认开发模式仍是实时读取。
- **收益（实测依据）**　示例站 data-export 页的 Excel 导出从显示「导出失败」变为可下载。未测耗时。
- **消费方与回归**　两端 DemoBlock、sandbox 的 import map 与 blob 内联（O266、O268、O270）、生产构建里变成绝对 URL 的其他动态导入、CSV 与 Markdown 导出，以及开发模式预览。O265 的高度测量不在本任务。
- **本地验证**　`pnpm exec vitest run tests/core/playground-sandbox.spec.ts`。两端生产预览点「导出 Excel」得到 `report.xlsx`，并与直接消费构建产物的下载对照。`pnpm exec playwright test e2e/playground.spec.ts --project=chromium`。

### O367 Dev 模式示例沙箱把 Vite CSS JS 包装模块当纯 CSS 内联导致 Tailwind 样式全部失效

- **现状**　DemoBlock.vue（:41，:132）与 DemoBlock.tsx（:24，:137）以 import stylesheetUrl from @demo-shared/sandbox.css?url 取得地址并传给 sandbox.ts 的 readStylesheet（sandbox.ts:316–331，经 readSandboxResource fetch 原文后直接插入内联 style 标签）。Vite dev 对非 ?inline/?raw 的 CSS URL 请求返回的是 JS 包装模块（含 __vite__updateStyle 调用与 export default 字符串），生产构建 ?url 才返回真实 .css 文件。O278 报告在 dev 沙箱实测 style 内是 JS 代码导致 .block/.h-full/preflight 全失效、svg 退化为 inline（O278 的 ChartCanvas 修复只是消除高度正反馈，dev 预览仍缺 Tailwind 布局样式）。
- **实施**　只改 examples/example/shared/playground/sandbox.ts 的样式读取逻辑（必要时同步 tests/core/playground-sandbox.spec.ts 增补用例）：在 readStylesheet 中识别非纯 CSS 响应（Content-Type 为 javascript 或正文含 __vite__updateStyle / export default 包装），改为请求该 CSS 的 ?inline（或 ?raw）版本并提取导出字符串（保留生产构建真实 .css 响应的直通与 contentHashedAssetKey 缓存语义不变），确保插入内联 style 的始终是纯 CSS 文本。不修改 DemoBlock 组件、不改生产构建产物路径、不新增依赖。
- **收益（以实测为准）**　dev 预览沙箱恢复 Tailwind 与 preflight 布局（.block、.h-full、flex/grid 间距等），dev 与生产预览渲染一致；以 dev 下沙箱内 getComputedStyle(svg).display === block 和 .h-full 规则命中作为可观察验收。
- **消费方与回归**　所有使用 sandbox.css?url 的 DemoBlock dev 预览、主题/语言切换样式缓存、非哈希 URL 实时读取测试（playground-sandbox.spec.ts 既有 keeps non-hashed dev resource URLs live across document rebuilds 契约）、生产构建沙箱 CSS 内联与哈希缓存、ChartCanvas 响应式高度。硬前置 O303，排在 O303 归档之后实施以避免与 O303 在 sandbox.ts 的改动冲突。
- **本地验证**　pnpm exec vitest run tests/core/playground-sandbox.spec.ts、pnpm quality:examples、pnpm build 后在真实 vite dev 端口用 Playwright 探针打开双端 #/use-chart-interaction 或 #/bar-chart 沙箱确认 style 内不含 __vite__updateStyle 且 .block / .h-full 生效、svg display 为 block，同时复核生产 vite preview 下样式仍正常。

## 测试空档与折并

SSR 产物验收需真的缺失或出现日期输入。复验两端 Modal/01 时等待 `openDemo` 与 iframe ready，再查父壳的 dialog 数。20 条运行时路由在 Firefox/WebKit 配置按项目跳过，默认 E2E 只启动 Chromium 桌面/移动，不能借此认定其它浏览器已过。只有 SSR 检查属于测试发现。

## 跨组件核对

同一 iframe 的自激测量由共享 sandbox.ts 修一次。先确定预览资源闭包，再避免草稿误触发重建，再共享多个预览的读/解析；分别计数。registry 仅计从未加载的 raw chunk，不与 Button 窄入口差值相加。两端 Core 沙箱入口各约 56 kB gzip，Home/Button 首次并不请求，与库包 Core 根不同。T04 七条均不改变公开 API。

## 待验证

每项的编号后列出受影响的任务或决策。探索性测量只挡对应的扩展或收益认定。

- **V-T04-01 · O268**　`examples/example/shared/themes.ts:56–93` 每个 DemoBlock 各自读取 CSS 变量并监听根节点的 class/style，双端挂载入口分别见 React `DemoBlock.tsx:116–118`、Vue `DemoBlock.vue:248–255`。尚缺一次实际主题变化、一次无关 style 写入分别引起的计算/重建计数。在同一长示例页加载多块后，区分真正的 token 变化与其它属性写入，再判断是否需要复用快照和监听。 **复核（2026-12-10）**　已验证。引用的行号属实，`observeDemoTheme` 的回调在快照不变时直接返回。用 Vite 内存构建的生产包在 Chromium 1440 × 1000 下挂计数探针，`#/table` 8 块、`#/button` 3 块各对应 8 个和 3 个观察器。与滚动锁同写法的一次根节点 style 写入合为 1 个属性批次，每块 1 次回调、1 次快照，不写 `srcdoc`、不重载 iframe、不读资源，8 块页回调合计 React 2.6–2.8 ms、Vue 1.4–3.1 ms。应用自己的暗色开关和主题预设切换各合为 1 个批次，每块 1 次回调、2 次快照并重建一次，host fetch React 每块 36 次、Vue 每块 33 次，8 块页首次回调到末次 iframe load 为 558–671 ms。复用快照和监听能省的是每批每块一份的相同快照，约 732–744 次 `item()` 加 113 次 `getPropertyValue()`；主题变化时每块重建一次并各读一遍资源，是 O268 的对象。 **复核（2026-12-29，O268）**　已验证。O268 资源缓存合入后在同一生产构建（基点 worktree vs 改后主仓 `vite build`）Chromium 1440 × 1000 `#/button` 独立复测：向根节点写入无关 style 后 React/Vue 均 0 次 host fetch、0 次词法解析，3 块 `srcdoc` 不变；真实暗色切换 3 块各重建 1 次且 `html.dark` 生效，重建对已缓存资源新增 fetch 由基点 React 196 / Vue 187 次降为 0，预设「现代」与语言 English 切换同样 0 次并各自生效。
- **V-T04-02 · O266**　尚未取得保留全部可编辑导入的 O266 闭包实测。Button 窄入口的差值取自对照构建。最小补测是在实现既有子路径映射后选 Button、Modal 和包含 Core 导入的路由，分别复测全量入口、子路径和编辑后主动导入。 **复核（2026-12-10）**　原文事实已核对。Button 窄入口的差值出自 `browser-probe.mjs` 的 `button-only` 对照，它用 Vite transform 插件把两个 runtime-tigercat 入口改成三个子路径的具名再导出，两端数字重算一致；`code-editor/03/App.tsx:2` 含 Core 根导入。留到 O266 实现后，选 Button、Modal 和含 Core 导入的 Code Editor 路由，按同一口径（1440 × 1000、从 Home 进路由、三块加载完、扣除 Home、按 URL 去重、zlib gzip level 9）复测全量入口、子路径和编辑后主动导入三类请求的闭包。 **复核（2026-12-29，O266）**　已验证。基点 `df02d78ce` 隔离 worktree 用 Vite 直接构建两端示例站，对改后主仓 `pnpm quality:examples` 产物，按同一口径（Chromium headless 1440 × 1000、zh-CN、base `/Tigercat/<fw>/`、从 Home 同文档导航进路由、前 3 块预览 ready 且网络静默 1 s、扣除 Home、按 URL 去重、仅计 `.js`/`.css`、zlib gzip level 9 求和）独立实测三类请求闭包（文件 / 原始 B / gzip B）。全量入口 → 子路径首次进入：React Button 25 / 2,043,944 / 570,406 → 64 / 919,396 / 228,840（gzip −341,566 B，−59.9%），Vue Button 24 / 2,895,136 / 811,440 → 64 / 1,706,425 / 468,155（−343,285 B，−42.3%），两端均满足 ≥300,000 B 硬判据；React Modal 26 / 2,047,736 / 571,915 → 95 / 1,064,773 / 284,735（−287,180 B），Vue Modal 25 / 2,897,294 / 812,588 → 94 / 1,851,635 / 523,183（−289,405 B）；含 Core 根导入的 React Code Editor 26 / 2,201,747 / 622,406 → 77 / 1,694,234 / 471,165（−151,241 B），Vue Code Editor 25 / 3,052,935 / 863,323 → 78 / 2,471,114 / 708,665（−154,658 B）。Button 首屏 `playground-runtime/` 闭包 React 51 文件 / 206,699 B / 75,601 B gz、Vue 54 / 207,889 / 76,289，最大公共 chunk 24,869 B / 8,445 B gz；根入口 `tigercat-*.js`（React 12,172 B、Vue 13,497 B）与基点根 chunk（744,136 / 800,116 B）均不在六组请求清单（含编辑后累计）里，壳只拉 `tigercat-ConfigProvider`。编辑后主动导入（首块分别新增 `DatePicker`、`Badge`、`Tag` 子路径并点运行，iframe 内目标节点各 1 个、`pageErrors=[]`、控制台无 error）：新增请求 React Button 20 / 371,119 / 105,982、Vue Button 19 / 371,304 / 105,268、React Modal 3 / 276,996 / 70,407、Vue Modal 3 / 277,823 / 70,605、React Code Editor 3 / 276,380 / 70,320、Vue Code Editor 3 / 276,846 / 70,460；基点编辑后新增均为 1 / 273,910 / 69,077（dirty 触发的 Tailwind JIT，两端相同），扣除后纯组件增量 1,243–36,905 B gz。编辑后累计闭包子路径方案仍低 149,998–307,094 B gzip。Button 点击运行、重置后「小号」恢复并点击通过；生产与 dev 下混合导入（`/Button`、`/DatePicker`、成组 `/Menu`、别名 `/AnchorLink` 与根 `Empty`、`Message`）全部渲染，壳 zh-CN locale 穿透到根入口 `Empty` 显示「暂无数据」，根 `Message.success` 弹出。复现脚本 `.local/review/2026-12-11/scratch/O266/verify/measure-closure.mjs`（配套 `measure-lib.mjs`、`context-probe.mjs`，结果 `closure-{base,after}.json`、`closure-summary.json`）。
