# 示例平台与预览

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

稳定沙箱 iframe 高度与编辑态，缩小首次预览闭包，去除重复读取与元数据资源。

## 前置与顺序

不移动编号 Demo 的物理目录，不缩窄编辑器允许的导入。先验证首次闭包，再分开验证草稿失效、跨预览共享和 registry。

## 任务表

| 编号 | 波次 | 端   | 任务                                                   | 来源    | 可观察验收                                                                                                                        |
| ---- | ---- | ---- | ------------------------------------------------------ | ------- | --------------------------------------------------------------------------------------------------------------------------------- |
| O265 | W4   | Demo | 静止的预览持续触发自身的 iframe 高度测量               | T04-F01 | 静止预览的高度测量会停止，真实内容改高仍会同步。                                                                                  |
| O266 | W4   | Demo | Button 子路径在预览中解析为整个框架包入口              | T04-F02 | Button 子路径预览只加载所需闭包，编辑后可使用全部允许导入。                                                                       |
| O267 | W4   | Demo | React 首次编辑草稿就清空已运行预览的状态               | T04-F03 | 未点击运行时编辑草稿不替换 iframe，不丢失已运行状态。                                                                             |
| O268 | W4   | Demo | 同一页面的多个预览重复读取和解析相同构建资源           | T04-F04 | 同页多个预览对相同资源仅取读/解析一次。                                                                                           |
| O269 | W5   | 测试 | SSR 产物检查接受缺少日期输入的根页                     | T04-F05 | 删去 SSR 根页日期输入会使检查失败。                                                                                               |
| O270 | W4   | Demo | 离线编译检查与 Worker 接受的模块输出不同               | T04-F06 | 离线与 Worker 对同一份编译输出接受或拒绝一致。                                                                                    |
| O271 | W4   | Demo | registry 为已经同步导入的 demo.json 再发一份 raw chunk | T04-F07 | registry 不发未消费的元数据 raw chunk，导航及预览仍可用。                                                                         |
| O278 | W4   | Demo | 组合原语 Demo 的预览视口持续增高                       | I01-F07 | 没有任何交互时，两端 use-chart-interaction/02 的预览 iframe 高度在内容稳定后保持不变，悬停打开的 tooltip 在指针移开之前保持打开。 |
| O303 | W4   | Demo | 示例沙箱里点「导出 Excel」解析不到 data-export 资源    | I01-F32 | 两端生产预览点「导出 Excel」下载 report.xlsx，内容与直接消费构建产物的下载一致。                                                  |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

### O265 静止的预览持续触发自身的 iframe 高度测量

- **现状**　`examples/example/shared/playground/sandbox.ts:100–141` 每次测量写入并恢复 html、body 的 minHeight，`:49–82` 临时调整并恢复面板内节点，`:405–426` 用观察所有属性的 MutationObserver 调用同一帧调度器。相同高度只跳过发送消息，已写入的 style 仍会触发下一次测量。用基线 `browser-probe.mjs` 加载真实 `#/modal` 的 `modal-01`，等待 800 ms 后在对应 iframe 内计数，关闭态两端每 1 s 各 100 次 rAF、400 条 style 变更。
- **实施**　测量结束时消费这次同步测量自行产生的属性记录，保留应用自身的属性、子树和尺寸观察。用浏览器临时替换同一个 srcdoc 模板，在 `measureHeight()` 后对本实例的 MutationObserver 调用 `takeRecords()`，其余代码相同。打开后的三个 1 s 窗口，两端观察到的 rAF、style 变更和 getComputedStyle 都降为 0，实测 iframe 高度仍为 72 → 197 → 72 px，包含打开和 Escape 关闭。该对照只覆盖此输入。
- **收益（实测依据）**　单个静止的内嵌窗口在两端持续占用帧回调并读写布局，打开 Modal 后同一回调的工作量增加。
- **消费方与回归**　两端 DemoBlock、Modal、Drawer、Message、Notification 和普通预览均走此文档。短窗口的面板限高、固定视口、Toast 空间以及应用在展示期间的尺寸变化需要验证。保留两端 iframe 焦点、ARIA、父文档隔离和 resize 接线。
- **本地验证**　`pnpm exec vitest run tests/core/playground-sandbox.spec.ts tests/core/overlay-demo-viewport.spec.ts`、`pnpm exec playwright test e2e/components.spec.ts e2e/playground.spec.ts --project=chromium`。

### O266 Button 子路径在预览中解析为整个框架包入口

- **现状**　React `examples/example/react/src/examples/button/01/App.tsx:1` 和 Vue `examples/example/vue3/src/examples/button/01/App.vue:3` 实际使用 Button 子路径，第三个 Demo 另用 ButtonGroup。两端 `src/playground/runtime-tigercat.ts:1–9` 从各自包根再导出并覆盖 Modal 命令，`examples/example/shared/playground/vite-runtime-plugin.ts:37–48` 保留这些入口的完整导出。 复核补充（2026-12-10）：共享 `sandbox.ts:211–217,278–281,295–334` 把框架根和一切框架子路径指向同一个入口，并以该入口的 ConfigProvider 挂载。
- **实施**　用两端 Vite 配置已有的组件子路径事实源，为明确请求的子路径选择对应运行时模块，给壳提供 ConfigProvider 专用入口，根入口继续承接根导入。用 `browser-probe.mjs all button-only` 作规模对照，Vite 的内存 transform 只将两个 runtime-tigercat 入口改为三个子路径的具名再导出（ConfigProvider、Button、ButtonGroup）。同一视口从 Home 进 Button、三块预览加载完，扣除 Home 后按 URL 去重，对每个实际请求的 JS/CSS 文件算 zlib gzip level 9 再求和。React 新增闭包 21 个文件、1,998,010 B 原始、553,342 B gzip，窄入口为 14 个、690,765 B、150,067 B。Vue 由 20 个、2,848,892 B、793,854 B 降为 11 个、1,477,870 B、389,081 B。两端 Button 点击运行和重置均通过。窄入口对照只验证 Button 路由，产物压缩和 HTTP 缓存分开计。
- **收益（估算依据）**　首次进入 Button 的对照减少约 403–405 kB gzip 的 JS/CSS 请求闭包。完整映射方案及其他路由的收益待实现后测量。
- **消费方与回归**　要覆盖成组导出及别名、动态编辑加入新导入、根命令 API、React/Vue Provider 和浮层独立文档。两端 `vite.config.ts:17–24` 已从 `scripts/lib/public-components.mjs` 取子路径与目标。浏览器全路由 sweep、Playground 编辑测试和源码/编译门禁是直接消费者。当前 Home 没有请求编译 worker、框架沙箱入口、Core 沙箱入口或 Tailwind JIT，Button 首次加载没有请求后两者。五包 B00 pack 清单共 1,837 项按路径复查，均无 Playground worker 或沙箱产物。
- **本地验证**　`pnpm quality:examples`、`pnpm exec playwright test e2e/playground.spec.ts e2e/example-runtime.spec.ts --project=chromium`。

### O267 React 首次编辑草稿就清空已运行预览的状态

- **现状**　React `examples/example/react/src/components/DemoBlock.tsx:120–148,190–207,279–283,367–370` 把 `isDirty` 同时用于草稿状态和 build 回调依赖，第一次编辑便把上一次成功的 JS 再做成一个新的 srcdoc。Vue `examples/example/vue3/src/components/DemoBlock.vue:121–161,194–197,252–255` 只在运行成功或语言/主题变化时重建，重建时也会读当前草稿标记。以 `#/button` 的 `button-01` 把「小号」改为另一文案，填入后观察约 800 ms。
- **实施**　两端用提交运行的文件快照决定 JIT，同成功的编译结果一起记录。草稿 dirty 只驱动编辑提示，主题/语言重建读取上一次成功结果自带的标记。针对首次编辑预期少一次应用挂载和一整轮资源处理，React JIT 请求延迟到真正运行新源码。
- **收益（实测依据）**　用户尚未点击运行时，React 会重新挂载应用并加载浏览器 Tailwind JIT。Vue 的草稿编辑没有这次刷新。
- **消费方与回归**　两端 DemoBlock、编译失败时保留的预览、多文件运行、正在编译时的继续编辑、重置和主题/语言切换。用已有请求顺序控制处理不同快照的结果，保持 worker 和 iframe 文档独立。
- **本地验证**　`pnpm exec playwright test e2e/playground.spec.ts --project=chromium`。

### O268 同一页面的多个预览重复读取和解析相同构建资源

- **现状**　两端 DemoBlock 的 IntersectionObserver（React `DemoBlock.tsx:100–114`，Vue `DemoBlock.vue:234–247`）以 500 px 提前启动可见区附近的块。`examples/example/shared/playground/sandbox.ts:223–267,278–285` 每次生成文档创建局部 URL Map、调用 fetch().text()，并对每个 JS 资源重跑 es-module-lexer。用 `browser-probe.mjs` 在 1440 × 1000 视口、无编辑的 `#/button` 记录 host fetch，React 3 个预览共 108 次调用，36 个 URL 各三次，其中一个 CSS。 复核补充（2026-12-10）：探针显示主题变化时每块重建一次并各读一遍资源，`#/button` 每块 host fetch React 36 次、Vue 33 次；与滚动锁同写法的根节点 style 写入只做每块一次快照，不重建。
- **实施**　让生产站点按绝对的内容哈希 URL 共用成功或正在读取的源码，以及 JS 的导入记录。读取出错清掉对应 Promise，开发模式保持实时读取。逐文档的 import map、模块替换、Blob 和实例留在当前作用域。以现状闭包预计少 72/66 次读文本，以及 70/64 次 JS 词法解析。即便使用 O266 的 Button 窄入口对照，仍分别观察到 60 次/20 个 URL、42 次/14 个 URL，说明闭包变小后仍有 40/28 次重复读取。交互时间、HTTP 字节与缓存占用留待实现实测。
- **收益（估算依据）**　三块真实 Button 预览在现状每端都有同一个资源集合的三次读取。首次进入一个含多个预览的页面就会触发。
- **消费方与回归**　两端各 DemoBlock，启用 Tailwind 后首次读取的新资源、换主题/语言和重试、Vite serve/HMR 以及带独立状态的 Modal、反馈容器。按 URL 缓存源码和记录有额外父文档内存占用，验收时观察目录切换的累计大小。
- **本地验证**　`pnpm exec vitest run tests/core/playground-sandbox.spec.ts tests/core/example-shell-locale.spec.ts`、`pnpm exec playwright test e2e/playground.spec.ts --project=chromium`。

### O269 SSR 产物检查接受缺少日期输入的根页

- **现状**　`scripts/lib/ssr-artifacts.mjs:5–22` 在所有产物 HTML 的拼接字符串中查日期。`examples/nextjs/app/page.tsx:9–15` 与 `examples/nuxt/app.vue:29–34` 的说明段落都含同一日期。用 `git archive HEAD examples/nextjs examples/nuxt` 在 scratch 取同一提交，链接现有 node_modules 后分别运行本机 `next build`、`nuxt build`，产物的根页均有 1 个 `input[value="2024-01-15"]`。
- **实施**　在 Next 的 `.next/server/app/index.html` 与 Nuxt 的 `.output/public/index.html` 检查真实的日期输入和值，沿用其余 CSS/图表标记。保留 `tests/core/ssr-frameworks.spec.ts:48–90,93–159` 的独立树稳定输出和两端 hydration 绑定测试。收益为给两种构建恢复同一个失效的输入契约。
- **收益（实测依据）**　替换一条失真的格式检查，真实 DatePicker 预渲染缺失时两端的构建验收才能失败。
- **消费方与回归**　`scripts/check-ssr-examples.mjs:49–55` 和 `scripts/publish-check.mjs:212–228` 同用产物 helper，后者用已打包的库。跟随真正的产物根页、输入属性与格式，避免把 Next 的序列化 payload 或任何说明文字当作输入。
- **本地验证**　`pnpm example:ssr:check`、`pnpm publish:check --skip-build`、`pnpm test:coverage:report`。

### O270 离线编译检查与 Worker 接受的模块输出不同

- **现状**　Vue worker 在 `examples/example/vue3/src/playground/compiler.worker.ts:20–34` 对 SFC 输出执行 `transformModule`，离线 `scripts/validate-example-compile.mjs:50–64` 的 Vue 分支于 :54 直接返回 `compileVueFile`。后者源码 `examples/example/vue3/src/playground/vue-sfc.ts:12–15,23–29` 说明仍有 TS。当前两端 841 个已登记模块能通过离线检查，扫描 App 入口未找到这类相对字面动态导入。
- **实施**　Worker 和离线脚本调用同一 SFC/TS 擦除路径。已有 runtime 模块重写器 `sandbox.ts:254–260` 按 lexer 的 `d` 区分静态与动态引号范围，bundle 重写使用同一规则。扩充既有 sibling-file 用例覆盖字面动态导入和 JavaScript 语法，门禁检查最终模块语法。消除一个 SFC 分支的契约重复，并可在进入 iframe 前发现这个输出差错。
- **收益（实测依据）**　用一份实际的每文件编译路径对齐门禁和浏览器，同时在已有测试保护最终模块能够执行。
- **消费方与回归**　Vue scoped CSS、模板与 script setup、React JSX、含 TS 类型的源码、两端的多文件示例和编译诊断。保持 CSS/JSON 收集、找不到 sibling 的报错和非字面动态表达式的现有行为。
- **本地验证**　`pnpm exec vitest run tests/core/example-shell-compiler.spec.ts`、`pnpm example:compile:check`、`pnpm exec playwright test e2e/playground.spec.ts --project=chromium`。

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

## 测试空档与折并

SSR 产物验收需真的缺失或出现日期输入。复验两端 Modal/01 时等待 `openDemo` 与 iframe ready，再查父壳的 dialog 数。20 条运行时路由在 Firefox/WebKit 配置按项目跳过，默认 E2E 只启动 Chromium 桌面/移动，不能借此认定其它浏览器已过。只有 SSR 检查属于测试发现。

## 跨组件核对

同一 iframe 的自激测量由共享 sandbox.ts 修一次。先确定预览资源闭包，再避免草稿误触发重建，再共享多个预览的读/解析；分别计数。registry 仅计从未加载的 raw chunk，不与 Button 窄入口差值相加。两端 Core 沙箱入口各约 56 kB gzip，Home/Button 首次并不请求，与库包 Core 根不同。T04 七条均不改变公开 API。

## 待验证

每项的编号后列出受影响的任务或决策。探索性测量只挡对应的扩展或收益认定。

- **V-T04-01 · O268**　`examples/example/shared/themes.ts:56–93` 每个 DemoBlock 各自读取 CSS 变量并监听根节点的 class/style，双端挂载入口分别见 React `DemoBlock.tsx:116–118`、Vue `DemoBlock.vue:248–255`。尚缺一次实际主题变化、一次无关 style 写入分别引起的计算/重建计数。在同一长示例页加载多块后，区分真正的 token 变化与其它属性写入，再判断是否需要复用快照和监听。 **复核（2026-12-10）**　已验证。引用的行号属实，`observeDemoTheme` 的回调在快照不变时直接返回。用 Vite 内存构建的生产包在 Chromium 1440 × 1000 下挂计数探针，`#/table` 8 块、`#/button` 3 块各对应 8 个和 3 个观察器。与滚动锁同写法的一次根节点 style 写入合为 1 个属性批次，每块 1 次回调、1 次快照，不写 `srcdoc`、不重载 iframe、不读资源，8 块页回调合计 React 2.6–2.8 ms、Vue 1.4–3.1 ms。应用自己的暗色开关和主题预设切换各合为 1 个批次，每块 1 次回调、2 次快照并重建一次，host fetch React 每块 36 次、Vue 每块 33 次，8 块页首次回调到末次 iframe load 为 558–671 ms。复用快照和监听能省的是每批每块一份的相同快照，约 732–744 次 `item()` 加 113 次 `getPropertyValue()`；主题变化时每块重建一次并各读一遍资源，是 O268 的对象。
- **V-T04-02 · O266**　尚未取得保留全部可编辑导入的 O266 闭包实测。Button 窄入口的差值取自对照构建。最小补测是在实现既有子路径映射后选 Button、Modal 和包含 Core 导入的路由，分别复测全量入口、子路径和编辑后主动导入。 **复核（2026-12-10）**　原文事实已核对。Button 窄入口的差值出自 `browser-probe.mjs` 的 `button-only` 对照，它用 Vite transform 插件把两个 runtime-tigercat 入口改成三个子路径的具名再导出，两端数字重算一致；`code-editor/03/App.tsx:2` 含 Core 根导入。留到 O266 实现后，选 Button、Modal 和含 Core 导入的 Code Editor 路由，按同一口径（1440 × 1000、从 Home 进路由、三块加载完、扣除 Home、按 URL 去重、zlib gzip level 9）复测全量入口、子路径和编辑后主动导入三类请求的闭包。
