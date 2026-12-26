# 绘制、图片与文件

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

校正画布与图片会话的输入、清理和文件队列，降低目录窗口内查找成本。

## 前置与顺序

不改公开末点、裁剪框和断点恢复语义。先验证读取和提交的是同一文件，再测窗口与预览；坐标策略走决策篇。

## 任务表

| 编号 | 波次 | 端   | 任务                                                             | 来源    | 可观察验收                                                                                                                                                                                                                                                  |
| ---- | ---- | ---- | ---------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O110 | W5   | 测试 | 两端 Signature 各有一条被现有用例完全覆盖的测试                  | C13-F06 | 两端各少一次重复挂载，保留签名输入与输出断言。                                                                                                                                                                                                              |
| O113 | W2   | 双端 | React ImageCompare 挂入同源 iframe 时拒绝有效手柄                | C14-F05 | 同源 iframe 手柄能完成 75% 拖动，背景点击不拖动。                                                                                                                                                                                                           |
| O114 | W2   | 双端 | Vue ImageCropper 换输出格式时可能用新扩展名交付旧编码            | C14-F06 | 切换格式后扩展名、MIME 与实际编码一致。                                                                                                                                                                                                                     |
| O115 | W2   | 双端 | React ImagePreview 从 Infinity 交回索引控制时短暂提交末图        | C14-F07 | Infinity 回退不临时提交错误末图，仍尊重有效受控索引。                                                                                                                                                                                                       |
| O116 | W5   | 测试 | Vue ImageGroup 的默认 slot 与 class 透传可共用一次挂载           | C14-F08 | ImageGroup 单次挂载同时验证默认 slot 与 class。                                                                                                                                                                                                             |
| O117 | W2   | 双端 | 超过分片上限的文件停在上传中或排队中                             | C15-F01 | 超过分片上限会终结为 error 并通知，队列能继续。                                                                                                                                                                                                             |
| O118 | W2   | 双端 | 自动和手动队列为自定义请求切出两套相同分片                       | C15-F03 | 自定义请求收到原有顺序的分片，手动和自动路径只切一次。                                                                                                                                                                                                      |
| O119 | W2   | 双端 | FileManager 的每个可视项反向扫描整个目录                         | C15-F04 | 可见项从窗口取得源索引，渲染不反向扫描整目录。                                                                                                                                                                                                              |
| O120 | W2   | 双端 | FileManager 网格滚动重建不变的目录行键，并对网格反复读取同一间距 | C15-F05 | 稳定目录滚动复用行键；一轮网格测量只读一次间距。                                                                                                                                                                                                            |
| O121 | W5   | 测试 | FileManager 两端可合并相同目录和配置的首屏测试                   | C15-F06 | FileManager 两端减少重复首屏挂载，保留目录与选项行为。                                                                                                                                                                                                      |
| O123 | W2   | 双端 | 受控 Upload 保持 uid 更换 File 时仍显示旧缩略图                  | C15-F09 | 同 uid 换 File 后显示新缩略图并回收旧 URL。                                                                                                                                                                                                                 |
| O344 | W2   | 双端 | Signature labels.ariaLabel/undoText 纯空白覆盖导致可访问名称缺失 | I01-F73 | 双端 Signature 的 labels.ariaLabel 与 labels.undoText 传入纯空白字符串时回退到本地化默认文案而非渲染空白，顶层 props.ariaLabel/undoText 优先且保持 trim 语义，labels.ariaLabel=" " 与 labels.undoText=" " 下 axe 不再报 aria-input-field-name / button-name |
| O345 | W2   | 双端 | ImageAnnotation 展示 img 缺少 crossOrigin 导致二次网络请求       | I01-F74 | 双端 ImageAnnotation 展示用 img 带 crossOrigin="anonymous"（与 createCropperImageLoader 的 crossOrigin 一致），ready 后同一张 src 不再因 no-cors/CORS 模式差异产生第二次网络请求                                                                            |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

### O110 两端 Signature 各有一条被现有用例完全覆盖的测试

- **现状**　`tests/react/Signature.spec.tsx:147–168` 两条 `readOnly` 测试使用相同 `sampleValue`、绘制并断言无 change、`aria-readonly` 与 `tabIndex=0`。前一条还断言没有 `aria-disabled`。
- **实施**　删除 React 的 `stays focusable when readOnly` 与 Vue 的 `emits update:modelValue after drawing`，保留各自前一条完整测试。不合并双框架接线、axe、SSR、取消及独立状态行为。预计两端共减少 2 例，耗时待测。
- **收益（估算依据）**　可少 2 个用例及各 1 次组件渲染/绘制准备。未测删除后的耗时或覆盖率。B00 整个 React/Vue Signature spec 用例窗口分别为 149.437 / 101.743 ms，不可当作两条用例的节省。
- **消费方与回归**　两端只读可聚焦、ARIA、绘制变化事件与 payload 必须由所保留用例继续保护。两个 axe 调用及独立 a11y 套件保留。B00 `BASELINE.md:5689,5890` 是 statements/functions/branches/lines 的逐文件覆盖快照，不能据此声称删后满足全仓门槛。
- **本地验证**　`pnpm exec vitest run tests/react/Signature.spec.tsx tests/vue/Signature.spec.ts`、`pnpm test:coverage:report`、`pnpm test:a11y`。

### O113 React ImageCompare 挂入同源 iframe 时拒绝有效手柄

- **现状**　React `packages/react/src/components/ImageCompare.tsx:175–194` 在接线 ownerDocument 前调用 `isImageCompareHandleTarget`。Core `packages/core/src/utils/image-compare-utils.ts:170–191` 以当前 Window 的 `Element`/`Node` 判定手柄和 target。200 px 组件中，顶层 React 挂入 iframe 后从 x=100 按下、x=150 移动与松开，位置仍 50，事件 0 次。
- **实施**　在 Core 手柄和 target 的节点判定兼顾当前 Window 与节点所属 Window，参考 `packages/core/src/utils/focus-utils.ts:7–11` 的同源 DOM 判定。保留子节点和文本节点、空 target、背景交互过滤，以及后续 ownerDocument 接线。在失败输入恢复 1 次拖动和 1 次位置更新。
- **收益（实测依据）**　影响顶层运行应用而将组件挂入同源 iframe 的消费方式。该场景 React 拖动完全无效。
- **消费方与回归**　两端 ImageCompare、Core 根 helper、Vue adopt 节点、React portal/跨文档 mount、手柄外的插槽、触摸、SSR、默认拖动和键盘。避免去掉同 Window 检查，否则会影响当前能工作的 Vue adopt 节点。
- **本地验证**　`pnpm exec vitest run tests/core/image-compare-utils.spec.ts tests/react/ImageCompare.spec.tsx tests/vue/ImageCompare.spec.ts`。

### O114 Vue ImageCropper 换输出格式时可能用新扩展名交付旧编码

- **现状**　Vue `packages/vue/src/components/ImageCropper.ts:372–395` 在 Canvas 编码前读 `props.outputType`，await 后为文件再次读取。React `packages/react/src/components/ImageCropper.tsx:298–313` 的同一次调用使用捕获值。
- **实施**　在 Vue 调用 Canvas 前读取一次输出类型，编码和命名复用该值。两次读取变一次，在复现用例修正一个文件名。浏览器对未知 MIME 的编码回退是另一输入。
- **收益（实测依据）**　单次在途导出期间更改格式会产生 MIME 与文件扩展名不同的结果。
- **消费方与回归**　Vue ImageCropper 公开 ref、依文件后缀分类的上传或保存流程。CropUpload 会用 `withCropFile` 改用原文件名，该契约另见 `packages/core/src/utils/crop-upload-utils.ts:25–33`。显式质量、比例和 ROI 仍按调用时的值。
- **本地验证**　`pnpm exec vitest run tests/vue/ImageCropper.spec.ts tests/react/ImageCropper.spec.tsx tests/core/image-utils.spec.ts`。

### O115 React ImagePreview 从 Infinity 交回索引控制时短暂提交末图

- **现状**　React `packages/react/src/components/ImagePreview.tsx:125–128,158–167` 为内部状态各写一份钳制，`Infinity` 经 Math.min 落到末图。Vue `packages/vue/src/components/ImagePreview.ts:156–166` 用 Core `clampLightboxIndex`。
- **实施**　React 两处使用现有 `clampLightboxIndex(currentIndex ?? 0, resolved.length)`，Vue 的重复有限数守卫可直接交给同一 helper。若同次整理默认值，双端可引用值为 48 的 `LIGHTBOX_SWIPE_THRESHOLD`，继续导出同名常量。预计移除本输入中 1 次错误提交。
- **收益（实测依据）**　边界输入下 React 多提交一次错误图和计数，可以一起消除两处独立钳制。
- **消费方与回归**　双端 ImagePreview、Image 和 ImageGroup 子预览、Gallery 的打开与键盘聚焦、重置 transform、轮播和 alt/计数、SSR 与下载。使用常量替换默认字面量时检查生成的默认值文档。
- **本地验证**　`pnpm exec vitest run tests/core/image-lightbox.spec.ts tests/react/{ImagePreview,ImagePreview.ssr,w9-t02}.spec.tsx tests/vue/{ImagePreview,ImagePreview.ssr,w9-t02}.spec.ts`、`pnpm exec playwright test e2e/interaction.spec.ts`。

### O116 Vue ImageGroup 的默认 slot 与 class 透传可共用一次挂载

- **现状**　`tests/vue/ImageGroup.spec.ts:16–27` 用默认 slot 的自定义子元素检查 group 角色、名称和 slot 落点。`:181–190` 用相同的纯 group/slot 挂载检查 attrs class 与 base class，均不传 `className`。
- **实施**　在 `:16` 的命名容器用例加入现有 attrs class 输入和两条 class 断言，删 `:181` 那次独立挂载。这样保留 attrs-only、双来源合并、默认 slot 与名称断言，省一次 setup 与 render。
- **收益（估算依据）**　可少 1 个 case 和 1 次 render。B00 Vue ImageGroup 的 12 例文件窗口合计 97.582 ms。删除后的次数、覆盖率和时间尚未测量。
- **消费方与回归**　Vue 默认 slot/attrs 与 ARIA。保留独立 axe、React 透传 id/data 用例、预览受控和注册顺序、重复 src 删除、空或杂合子节点测试，及 Gallery 的键盘组合用例。
- **本地验证**　`pnpm exec vitest run tests/vue/ImageGroup.spec.ts`、`TIGER_A11Y=1 pnpm exec vitest run tests/vue/ImageGroup.spec.ts`、`pnpm test:coverage:report`。

### O117 超过分片上限的文件停在上传中或排队中

- **现状**　`packages/core/src/utils/upload-queue-utils.ts:12–16,35–46` 在分片数量超过 10,000 时抛错。`packages/core/src/utils/upload-controller.ts:238–243,293–319,346–354,367–404` 在文件状态更新后计算分片。用 B00 Core 成品、Node 25.5.0、同步记录的自定义请求和简单数组 host，选 10,001 B 文件、`chunkSize=1`。
- **实施**　在共享控制器为每个文件准备分片时捕获上限错误，用原有约定更新条目为 `error` 并通知调用方。自动选择和手动 `submit` 的队列采用同一个准备/派发入口，单个错误文件由自己的状态收尾。复现输入每次有 1 个条目进入终态，队列同批的有效文件仍能上传。
- **收益（实测依据）**　共享控制器的两条入口各留一个无法继续的条目，双端 Upload 均消费该控制器。
- **消费方与回归**　双端 Upload 的选择、drop、受控列表、错误播报、手动 `submit` 和自定义请求。队列目前发布 `chunks`，保留成功构造后的结构和进度通知。公开的 `createUploadChunks` 和 `createUploadQueueItem` 继续按原约定对超限抛错，错误转换在组件共享控制器做。
- **本地验证**　`pnpm exec vitest run tests/core/upload-utils.spec.ts tests/react/Upload.spec.tsx tests/vue/Upload.spec.ts`。

### O118 自动和手动队列为自定义请求切出两套相同分片

- **现状**　`packages/core/src/utils/upload-queue-utils.ts:8–28,35–46` 在创建队列项时执行 `File.slice`。自动 `packages/core/src/utils/upload-controller.ts:293–303` 和手动 `:378–388` 的 worker 仍走 `uploadOne`，`:242–243` 重建分片。Node 25.5.0 上给单个 12 B File 计 `slice`，`chunkSize=2`、队列开启，自动和手动各发生 12 次切片，全部在首次请求前完成。
- **实施**　在共用队列准备入口留存本次规划的 File、分片尺寸和不可变 Blob 载荷，worker 在计划匹配时使用各分片，公开队列项和 request 的描述对象继续各自交付，避免消费回调的对象修改影响另一侧。File 或有效尺寸发生变化时以当前请求配置重做规划，保留现有默认 XHR 的队列载荷。复现每次 12 → 6 次 `slice`，6 次网络请求不变。
- **收益（估算依据）**　队列每个多分片文件能少构造一次 Blob 切片序列。实测为分片构造次数，暂无主线程耗时和内存节省值。
- **消费方与回归**　双端 Upload 的 `processFiles` 和 `submit`、`onQueueChange` 的分片载荷、自定义请求、默认 XHR、`onChunkProgress`、重试分片记录和受控 fileList 更换 File。避免将现行 `createUploadQueueItem` 降成缺少公共 `chunks` 的对象。
- **本地验证**　`pnpm exec vitest run tests/core/upload-utils.spec.ts tests/react/Upload.spec.tsx tests/vue/Upload.spec.ts`。

### O119 FileManager 的每个可视项反向扫描整个目录

- **现状**　React `packages/react/src/components/FileManager.tsx:435–437,561–570,589–625` 与 Vue `packages/vue/src/components/FileManager.ts:542–565,589–592` 先切窗口，再为每个可视对象对全部 `processedItems` 调 `indexOf`。B00 两端成品，Chromium 149.0.7827.55，10,000 条唯一 key 的稠密目录、40 px 列表行、240 px 容器、关闭排序并显示隐藏项。滚至 80% 时两端均渲染索引 7991–8005 共 15 项，捕获 15 次 `indexOf`，按返回位置求和为 119,985 个元素位置。
- **实施**　渲染时传 `window.start + localIndex`，完整列表以 0 为起点。使用切片中的项和该索引绑定原有处理函数。正常唯一 key 数据上，80% 列表样本的反查从 15 次降至 0，每项增加一次常数加法。明确同层重复 key 输入的既有约束，避免在此优化内暗改任何已支持的标识语义。
- **收益（估算依据）**　消除大目录后端窗口中的线性查找，当前实测为调用次数与输入位置推算的元素比较数，耗时和帧收益待测。
- **消费方与回归**　两端 FileManager 的虚拟列表和网格、`data-option-index`、roving tabindex、`data-drag-index`、过滤/排序后的 `applyFileManagerReorder`、当前目录事件及 SSR 首屏。选用两端 file-manager 示例校验与 `w9-bind` 组合入口。
- **本地验证**　`pnpm exec vitest run tests/core/file-manager-utils.spec.ts tests/react/{FileManager,w9-bind}.spec.tsx tests/vue/{FileManager,w9-bind}.spec.ts`。

### O120 FileManager 网格滚动重建不变的目录行键，并对网格反复读取同一间距

- **现状**　React `packages/react/src/components/FileManager.tsx:362–415`、Vue `packages/vue/src/components/FileManager.ts:387–431,575–592` 在 scroll/measure 更新中重新 map 全部键。`packages/core/src/utils/file-manager-utils.ts:611–633` 由每 4 键构建行键，重复调用 `setItemKeys` 后再查范围。浏览器构造 10,000 项、4 列、40 px 项、8 px gap、240 px 容器。
- **实施**　把目录模型和列数驱动的行键准备从每次窗口查询移开，查询读取已按当前目录和列数准备的行键。保留 Core 公开 `windowFor(keys, ...)` 的现有实时输入语义，内部快路径使用稳定的组件模型并有失效验证。两端在测量循环外读取同一网格间距，逐项 rect 继续用于最大行高。上述稳定目录窗口预计消除 3 次全量 map 和 7,500 次行键创建，间距读取目标是 172 → 3 次。帧耗时未测。
- **收益（估算依据）**　目录和列数稳定时省去每次范围更新的全量键准备，并把同一网格父节点的间距读取降到每个测量批次一次。
- **消费方与回归**　双端 FileManager 的目录替换、同层重排、搜索排序、列数切换、尺寸更新、图片/文本改变行高、空态重挂载、底部跟随和 PageUp/PageDown。两端当前测量调度各自保留。公开 Core 策略的其他组件与基准沿用原签名。
- **本地验证**　`pnpm exec vitest run tests/core/{file-manager-utils,virtual-list-strategies}.spec.ts tests/react/FileManager.spec.tsx tests/vue/FileManager.spec.ts`。

### O121 FileManager 两端可合并相同目录和配置的首屏测试

- **现状**　`tests/react/FileManager.spec.tsx:28–47,159–162` 与 `tests/vue/FileManager.spec.ts:23–50,182–187` 各重复两组 setup。显式 `showHidden` 的两次挂载分查 `src`、`README.md` 和 `.env`。
- **实施**　两端各保留一个显式 `showHidden` 用例、一个默认配置用例，合并各自的可观察断言。预计 React 39 → 36 例、Vue 38 → 35 例。B00 同文件窗口 React 196.931 ms、Vue 176.842 ms，窗口含其他用例，需定向复测后才能归因给这 6 次挂载。
- **收益（估算依据）**　两端各少 3 个 case、3 次 mount。用例合并后的时间和覆盖率需复测。
- **消费方与回归**　保留两端 locale breadcrumb、深层 path、空态、键盘 focus/选择、当前目录重排、Vue ResizeObserver 清理和 axe。Core 目录过滤/排序用例保留其参数分支，两个框架保留自己的 DOM 绑定断言。
- **本地验证**　`pnpm exec vitest run tests/react/FileManager.spec.tsx tests/vue/FileManager.spec.ts`、`TIGER_A11Y=1 pnpm exec vitest run tests/react/FileManager.spec.tsx tests/vue/FileManager.spec.ts`、`pnpm test:coverage:report`。

### O123 受控 Upload 保持 uid 更换 File 时仍显示旧缩略图

- **现状**　`packages/core/src/utils/upload-utils.ts:533–556` 只按 uid 记 URL，遍历列表时会保留已见 uid。React `packages/react/src/components/Upload.tsx:320–326,338–347` 和 Vue `packages/vue/src/components/Upload.ts:240–252,338–339` 的现有刷新均走该缓存。三阶段加卸载各创建、撤销 2 次，稳定 uid 的替换没有新 URL。
- **实施**　缓存条目同时记 File 标识，既有 uid 保持同一 File 时复用 URL。当前本地 File 更换时为新 File 建 URL，在旧预览使用结束后按现有所有权撤销旧 URL。复现时一轮替换由 0 次更新成为 1 次正确的缩略图更新，回收时机随打开的预览状态验证。
- **收益（实测依据）**　两端消费者在同一个条目上替换图片内容都会保留过期缩略图，旧 Blob 继续由缓存持有。
- **消费方与回归**　两端 Upload 的受控 `fileList`、多次进度更新（同一 File）、图片卡、内置与自定义预览、外部 URL 和 allowlist、卸载。需核对预览窗口已打开后替换，以及外部 URL 不归组件撤销的现有示例。
- **本地验证**　`pnpm exec vitest run tests/react/Upload.spec.tsx tests/vue/Upload.spec.ts`。

### O344 Signature labels.ariaLabel/undoText 纯空白覆盖导致可访问名称缺失

- **现状**　packages/vue/src/components/Signature.ts:115-119 与 packages/react/src/components/Signature.tsx:127-131 计算合并标签时，顶层 props.ariaLabel / undoText 使用 ariaLabel?.trim() || labelsOverride?.ariaLabel 回退，而 labels.ariaLabel 与 labels.undoText 直接原样取 props.labels?.ariaLabel / labelsOverride?.ariaLabel，未经 trim 空白判断；Core packages/core/src/utils/locale-utils.ts 的 getSignatureLabels 对 clearText 做了 overrides?.clearText.trim() 判断，但返回 {...section} 中的 ariaLabel 与 undoText 若由 overrides（labels）传入纯空白会直接覆盖 section 默认英文值。结果顶层 ariaLabel=" " 会回退默认文案，而 labels={{ ariaLabel: " ", undoText: " " }} 会渲染 aria-label=" " 和文字为单个空格的按钮。O108 验证报告在 Chromium + axe（wcag2a/2aa）下实测该组合基点与改后均报 2 条违规：aria-input-field-name（画布无名称）与 button-name（撤销按钮无名称）。
- **实施**　在双端 Signature 的标签合并处（packages/vue/src/components/Signature.ts 与 packages/react/src/components/Signature.tsx）对 ariaLabel 与 undoText 采用与 clearText 一致的空白归一：优先取非空白的顶层 props.ariaLabel?.trim() / ariaLabel?.trim()（保留顶层非空白值时维持现有 trim 结果语义，核对现有测试是否期望 trim），顶层为空白或未传时回退到非空白的 labels?.ariaLabel（若希望保留 labels 非空白原串空格可参考 clearText 写法：`typeof labels?.ariaLabel === 'string' && labels.ariaLabel.trim() ? labels.ariaLabel : undefined`），都为空时回退 undefined 交给 Core getSignatureLabels 的 section 默认值（核对 Core getSignatureLabels 在 overrides 不含空白 ariaLabel 时 section.ariaLabel 来自 locale.signature 合并值）。同时检查 Core getSignatureLabels 的 overrides 分支是否会让调用方直接调用 getSignatureLabels(locale, { ariaLabel: " " }) 也返回空白——若 overrides 传入空白字符串，在 Core getSignatureLabels 内对 ariaLabel / undoText 同样做非空白回退（回退到 locale?.signature?.ariaLabel 非空白值或 section 默认 enUS 值），使组件与直接调用 Core helper 行为一致。注意不要改动 clearText 现有的 locale.common.clearText 回退边界（V-C13-06 明确本项不改 Provider common 回退），也不要顺手删改 locale-utils.ts 中无关项。
- **收益（以实测为准）**　labels={{ ariaLabel: " ", undoText: " " }}（以及单个 tab/换行/nbsp 之外纯空格）下 axe violations 由 2 条降为 0，画布 aria-label 与撤销按钮文案回退为有效默认文案；合法非空白 labels 原样生效。
- **消费方与回归**　消费方为通过 labels 对象自定义 Signature 无障碍名称与按钮文案（例如从外部 JSON/配置下发 labels）的业务。核对顶层 ariaLabel / undoText / clearText props 与 labels 同名键的优先级不变（顶层非空白仍优先）、aria-labelledby 存在时画布 aria-label 仍让位、clearText 既有 O108 回归用例与 V-C13-06 边界不变。
- **本地验证**　在 tests/vue/Signature.spec.ts 与 tests/react/Signature.spec.tsx 新增用例：labels={{ ariaLabel: " ", undoText: " " }} 时画布 aria-label 等于默认本地化 ariaLabel 且 trim 后非空、撤销按钮 textContent trim 后等于默认 undoText，axe（TIGER_A11Y=1 口径）无 aria-input-field-name / button-name 违规（基点上失败）；补充顶层 ariaLabel 非空白与 labels.ariaLabel 非空白优先级、labels.ariaLabel 空白但顶层 ariaLabel 非空白时仍用顶层值的断言。若改 Core getSignatureLabels 则在 tests/core/ 对应 locale/signature 测试中补纯空白 overrides 回退用例。跑双端 Signature spec 与 form 分组（核对 scripts/lib/component-test-groups.mjs 中 Signature 所属分组）、TIGER_A11Y=1、pnpm build 与两次 pnpm size:check、types:check、lint、prettier。

### O345 ImageAnnotation 展示 img 缺少 crossOrigin 导致二次网络请求

- **现状**　packages/vue/src/components/ImageAnnotation.ts 的 loadImage 调用 Core createCropperImageLoader().load(props.src, ...)，该 loader（packages/core/src/utils/image-utils.ts:915-965）内部创建 `new window.Image()` 并设置 `img.crossOrigin = "anonymous"` 预加载图片，成功后只把 naturalWidth/naturalHeight 写入状态，丢弃了已加载的 img 实例；随后渲染分支（Vue 约 742 行 `h('img', { src: props.src, ... })`、React 对应 ImageAnnotation.tsx 展示 `<img>`）重新用 `src={props.src}` 创建展示 img，且未设置 crossOrigin。packages/react/src/components/ImageAnnotation.tsx 同样没有 crossOrigin。对比 packages/vue/src/components/ImageCropper.ts:583-584 与 packages/react/src/components/ImageCropper.tsx:507，ImageCropper 的展示 img 明确设置了 crossorigin/crossOrigin="anonymous"。由于 loader 用 CORS 模式（`Sec-Fetch-Mode: cors`、带 `Origin` 头）加载、展示 img 用 no-cors 模式加载，两种 fetch mode / credentials mode 在 HTTP 缓存中属于不同 cache key（或触发 Vary: Origin 差异），O112 验证在 Chromium 正式 dist 实测 A、B、C 三个 URL 除 loader 各 1 次请求外，展示 img 又各发起 1 次请求（每组 4 次 HTTP 请求而非 2 次），慢网/大图上双倍消耗带宽并延迟底图显示；在按 Origin 头返回 ACAO 的对象存储上，第二次 no-cors 请求还可能命中不带 ACAO 的缓存变体导致跨域加载异常。
- **实施**　在 packages/vue/src/components/ImageAnnotation.ts 的展示 img props 中加入 `crossorigin: "anonymous"`（Vue h() 中用 `crossorigin` 或 `crossOrigin` 均可，核对现有 ImageCropper.ts 用 `crossorigin` 保持一致），在 packages/react/src/components/ImageAnnotation.tsx 的展示 `<img>` 加 `crossOrigin="anonymous"`（与 ImageCropper.tsx 一致）。先核对展示 img 当前 `src` 在切换 src / loadAttempt 重试时是否与 loader 同步切换（若切图瞬间旧 img 残留旧 src 属既有渲染行为，本次只补 crossOrigin，不改重试/加载状态机结构；同时确认 SSR 输出的 `<img>` 标签会增加 crossorigin="anonymous" 属性，按预期在 CHANGELOG 说明属非破坏性缺陷修复）。不要改变 loader 的 crossOrigin 策略（不放开成 no-cors，避免影响未来 canvas 导出/像素读取安全性）。
- **收益（以实测为准）**　Chromium 正式 dist 下每张新 src 的总 HTTP 请求数从「loader 1 次 + 展示 img 1 次（共 2 次/图）」降为「仅 loader 1 次/图」；展示 img 的 `crossOrigin` 属性为 `anonymous`，底图加载完成时间与状态 ready 对齐。
- **消费方与回归**　消费方为所有使用 ImageAnnotation 加载远程图片的场景，尤其是跨域对象存储、需要 CORS 才能正常展示或后续结合 canvas 使用的业务。注意 SSR HTML 快照若有硬编码 `<img>` 字符串断言需同步更新（属于新增 crossorigin 属性而非结构变化），核对 ready/error 状态切换、aria-hidden、alt 与 class 保持不变，并检查 docs:api:check / SSR hydrate 0 mismatch。
- **本地验证**　在 tests/vue/ImageAnnotation.spec.ts 与 tests/react/ImageAnnotation.spec.tsx 补充断言：组件进入 ready 后展示的 `img` 元素 `getAttribute("crossorigin")` / `crossOrigin` 为 `"anonymous"`（基点上失败）。在 Chromium 本地 HTTP 服务（支持 CORS，响应带 Access-Control-Allow-Origin 与 Origin 镜像，缓存头 Cache-Control: max-age=60）上用正式 dist 实测：设置 src=A 待 ready 稳定后，服务端收到的 A 请求数由基点的 2 次降为 1 次；切换 src=B 同样只新增 1 次请求；重试按钮触发 loadAttempt 后的请求行为符合预期（浏览器缓存内命中则 0 次额外网络请求或符合 Cache-Control 语义）。跑 ImageAnnotation 与 ImageCropper 相关 spec、TIGER_A11Y=1、对应分组、SSR/hydrate 对照、pnpm build 与两次 pnpm size:check、types:check、lint、prettier。

## 测试空档与折并

保留 Signature 的值、末点与取消，ImageGroup 把默认 slot 与 class 透传放入一次真实挂载；FileManager 在同一目录配置上合并首屏检查，保留网格、键盘、上传失败与独立 axe。受控 Upload 在父级立即接受、延迟接受和拒绝三种场景分别断言请求、进度、成功和最终文件。

## 跨组件核对

拖动末点的共同决定见 D037。正常 up 不等于 cancel。Upload 的延迟或拒绝回写只复现/定方向；缩略图 uid 相同但 File 替换、分片超限、重复切片可以单独验收。

## 待验证

每项的编号后列出受影响的任务或决策。探索性测量只挡对应的扩展或收益认定。

- **V-C13-01 · D037**　**Signature 连续绘制的实际耗时与无损替代。** 100 次按序的真实 Playwright mousemove、480×180 逻辑画布、DPR 1、单笔输入下，React/Vue 各有 100 次 `clearRect`、累计 5,050 次 `lineTo`。观察到这次每次移动均导致重绘，不能推及所有调度或用户。`packages/core/src/utils/signature-utils.ts:142–160,327–359` 每次复制活跃点并重放，未测非插桩 ms、掉帧或设备分布。最低成本是同样本比对浏览器 trace 中多轮脚本/绘制时间与 P90。增量绘制需证明半透明笔色的 round cap/join、与完整重放的像素、DPR、resize、undo、受控回显及输出一致。若收益落在噪声内或无法保留画面，则不引入额外缓存层。 **复核（2026-12-11）**　原文事实已核对。100 次移动两端均是 100 次清屏和 5,050 次连线；绘制性能探索不构成 D037 末点决策的前置门槛。若开展增量绘制，实施前同输入录未插桩多轮 trace 和画面像素对照，实现后再比较。
- **V-C13-02 · D035**　**Picker rect 是否造成可测强制布局。** 本机真实 down 加 10 个 mousemove 两端各读取 SV `getBoundingClientRect` 11 次。`ColorPicker.tsx:365–376` / `ColorPicker.ts:340–351` 每次取新值。调用次数不是强制布局次数。用同一真实页面和滚动、resize、popover 移动场景，trace 比较 layout 次数/耗时与同步几何准确性。无重复 layout 或改进落在噪声内则不缓存。 **复核（2026-12-11）**　原文事实已核对。两端 down 加 10 次移动各读 11 次矩形，读取不等于强制布局；缓存布局探索不构成 D035 取消提交决策的前置门槛。若开展该优化，实施前测滚动、resize 和浮层移动的布局与坐标准确度。
- **V-C13-03 · D035**　**ColorSwatch 重复颜色解析是否为热点。** `packages/core/src/utils/color-swatch-utils.ts:70–79,131–148`、React `ColorSwatch.tsx:120–136,229–266`、Vue `ColorSwatch.ts:102–130,250–298` 的选择、tone 和 paint 存在多个解析路径。Vue `computed` 与 React render 的重算触发不同。固定默认和 100/1,000 自定义颜色、选中位置与受控更新次数，计解析调用及浏览器多轮耗时。没有超出波动的页面收益就不加缓存。 **复核（2026-12-11）**　原文事实已核对。插桩下默认 12 色首挂两端各解析 38 或 60 次，1,000 色分别为 3,002 或 5,000 次；受控切换按选中位置变化。该解析探索不构成 D035 取消提交决策的前置门槛。若开展缓存，实施前还需未插桩多轮与候选对照，收益未超波动不缓存。
- **V-C13-04 · O109**　**ImageAnnotation 页面耗时与位图背景。** O109 只量谓词次数，没比较实现前后帧耗时。`img` 和 SVG 是两个节点，render 路径重建并不能证明图片重新解码或 paint。对 100/1,000 个固定点数的形状录制未插桩的 Scripting、Layout、Paint、解码和合成，并与待实现的 Map 对照。耗时未超波动时不声称帧率提升。 **复核（2026-12-11）**　原文事实已核对。Vue 首挂 100/1,000 条分别比较 5,050/500,500 次；本次 React 首挂各发生两轮，分别为 10,100/1,001,000 次。Map 尚未实现，留到 O109 实现后同输入比较未插桩脚本、布局、绘制与解码；不由节点重建推断重新解码。 **复核（2026-12-26，O109）**　O109 部分已验证（基于返工后无跨渲染缓存的实现，验证对话独立实测）。Chromium 149.0.7827.55 正式 dist（根入口与子路径各一遍）、800×600 PNG 位图预热、固定 4 顶点矩形、`showLabels=false`，无插桩 CDP trace、每 cell 16 对交替采样（共 16 个 cell）：1,000 条 Scripting 中位数 Vue 首挂 88.03–90.11→6.51–6.90 ms、受控更新 87.82–87.87→6.03–6.56 ms，React 首挂 7.33–7.66→4.55–4.56 ms、受控更新 7.49–7.54→4.66–4.79 ms，各 cell 配对差值 95% CI 均不跨 0。100 条 Scripting Vue 1.56–1.71→0.91–1.01 ms，React 0.64–0.84→0.63–0.78 ms（React 首挂配对 95% CI 跨 0）。Layout 各 cell 中位数约 0.02–0.15 ms（前后次数中位数 1–1.5→1–1.5），Paint 约 0.04–0.15 ms（次数中位数 2→2），前后基本持平。位图预热后各 cell 解码耗时中位数均为 0.00 ms（decodeCount 中位数首挂 0–0.5→0–0.5、受控更新 1→1，无前后倍增）；另在真实 HTTP PNG 页面直接核对，受控更新到 100 / 1,000 条后 `<img>` 与 `<svg role="listbox">` 节点引用均与更新前相同（`imgSame`/`svgSame` 均 true，基点与改后一致），不由节点重建推断重新解码。raster 中位数约 0.23–0.40 ms、合成提交更新档约 3.2–3.3 ms，前后未见显著差异；更新档 wallMs 含两个 rAF 对齐（约 19.9 ms）。100 条不声称帧率提升。本项仅约束 O109。
- **V-C13-05 · D037**　**Signature 原生松开尾点频率。** D037 已用合成 up 给出可重复外显，尚无真实笔设备在 pointerup 前不发最终 move 的频率。录制原生坐标与数据再判断优先级，不把合成事件当统计。 **复核（2026-12-11）**　仓内事实已核对。合成 pointerup 只证明指定输入可重现末点缺失；频率取决于用户提供真实笔设备的原生轨迹及目标场景，无法由此次样本估计。在设备验收前不把该频率用于判断优先级。 **复核（2026-12-18）**　用户已批准。Chromium 中用 CDP 发送可信鼠标按下、移动、松开，另用真实鼠标按下和移动后合成 pointerup。给定不同末点时两端均从保存两点改为三点，同点松开仍为两点。按要求跳过真实笔，原生轨迹中末点与最后一次移动不同的频率等待人工验收。
- **V-C13-06 · O108**　**common.clearText 经 Provider 的回退。** Core 单独 `getSignatureLabels({common:{clearText:'Erase'}})` 实测 `Clear`，但 Provider 合并默认 signature 的优先关系按 V-K03-03 用部分 locale、完整语言包及组件局部覆盖进行对照。不由 O108 假定解决。 **复核（2026-12-11）**　已验证。双端仅设 common.clearText 仍显示 Clear；signature 文案优先于 common 与实例 labels，独立 clearText 和组件局部 locale 各自生效，完整中文包显示「清除」。O108 的实例 labels 修复不等于改变 Provider 的 common 回退。
- **V-C14-01 · D038**　**Vue 裁剪手势向父级冒泡。** `packages/react/src/components/ImageCropper.tsx:328–338` 调 `stopPropagation`，Vue `packages/vue/src/components/ImageCropper.ts:303–318` 只调 `preventDefault`。现有探针给父级加冒泡监听，在 Vue 的移动和缩放各收到一次 `defaultPrevented=true`，React 为 0。尚未找到现有父级实际在此事件再启动一场拖动。最低补测是带真实父级拖动接线的组合页，检查同一次按下是否启动两个会话，以及父级判断 `defaultPrevented` 后能否解决。直接给 Vue 增加 stopPropagation 会影响依赖冒泡的消费方，确认应用场景后由用户决定。 **复核（2026-12-11）**　仓内事实已核对。合成指针样本中，Vue 父级不检查 defaultPrevented 时与裁剪会话同时移动，检查后只剩裁剪；React 未启动父会话。真实应用是否依赖冒泡及是否修改需用户决定；该探索不构成 D038 的前置门槛。
- **V-C14-02 · D037**　**每次 move 的布局与提交成本。** 两端比较器在 move 读取当前位置和边界，裁剪器即时提交，ImagePreview 手势同步更新。当前只计终点行为。需要同一页面、可复现的指针速率和组件规模，对比 render、布局和长帧，确认是否值得缓存、合并帧或调整事件语义。新方案还须满足 D037 的最终坐标和取消验收。 **复核（2026-12-11）**　原文事实已核对。现有末点探针不提供每次 move 的布局或长帧数据；性能探索不构成 D037 末点行为决策的前置门槛。若考虑缓存或合帧，实施前录固定速率 trace 和对照；涉及最终坐标或取消的改动仍须满足 D037。
- **V-C14-03 · O112**　**请求取消的收益边界。** O112 已证实本地待响应 HTTP 数量。若需要生产流量或耗时估计，最小补测是 Chromium 与 WebKit 的慢速固定字节流，分别观测接收字节、关闭时机及同 URL 共享缓存请求。按各浏览器本地对照验证。 **复核（2026-12-11）**　原文事实已核对。当前切换清回调并推进 generation，但未终止 pending Image 请求；无法用已完成或共享缓存请求外推字节收益。留到 O112 实现后在 Chromium、WebKit 分别测慢速流关闭时机、接收字节与同 URL 共享缓存。 **复核（2026-12-26，O112）**　O112 部分已验证（该条仅约束 O112，无其他未完成任务引用；非 O112 范围外不重复关闭）：验证对话在本地 HTTP/1.1 固定速率慢流（响应头后立即写合法 SVG 开标签，每 40 ms 写 4,110 B 填充，持续 6 s 后补齐闭合标签；`Cache-Control: no-store`）上独立实测。① **关闭时机与字节（切换 A→C 在挂起 500 ms 时发生，5 轮独立对照）**：Chromium 149.0.7827.55 改前 5/5 不提前关闭（不取消自然跑完时切换后约 5.53 s 才 `close`，服务端写 590,902–595,005 B，CDP `dataReceived` 595,197 B）；改后 5/5 在切换后 1–3 ms 提前关闭，服务端 socket 写出 49,619–53,730 B 后停止增长（业务字节 49,300–53,403 B），CDP `Network.dataReceived` 累计 49,300–53,403 B，`Network.loadingFailed` 5/5 为 `canceled: true`（`net::ERR_ABORTED`），`loadingFinished` 为 0，随后 `dispose()` 重复调用幂等。卸载 `dispose()` 慢流改后 3/3 在 dispose 后 1 ms 内关闭（改前 0/3 提前关闭）。Firefox 151.0 改后切图 5/5 在 0–1 ms 内提前关闭、卸载 3/3 在 0 ms 关闭且 0 回调。WebKit 26.5 改前与改后切图 5/5、卸载 3/3 均不提前关闭底层慢流（改前与改后自然跑完均需约 5.51–5.54 s、服务端写约 590,902–595,005 B，WebKit 本地流量收益为 0），但改后旧 URL `onLoad` 为 0、仅新图 C 交付 1 次 `onLoad`、卸载后回调为 0。② **同 URL 共享请求与缓存**：两个 loader 同时请求同一在途 URL 时 Chromium 与 WebKit 网络层均合并为 **1** 个 HTTP 请求，`l1.dispose()` 不取消该共享请求，服务端放开后 `l1` 收到 0 次回调、`l2` 正常收到 1 次 `onLoad`。`Cache-Control: max-age=300` 首次加载完成并 `dispose()` 后再次加载，Chromium、Firefox 与 WebKit 服务端均只收到 **1** 次 HTTP 请求，第二次 `transferSize=0`（Firefox `encodedBodySize` 116 B 本地命中报告），两次加载 `onLoad` 各 1 次。③ **已完成可读**：已交付的成功 Image 在随后 `load()` 与 `dispose()` 后 `src` 属性不变、`naturalWidth×naturalHeight` 保持 120×80、Canvas 读回像素 `[0, 170, 0, 255]` 前后完全一致。④ **收益边界结论**：本地直连 HTTP/1.1 下，Chromium 与 Firefox 对 500 ms 时点之后的慢流字节几乎全额截断（每条约少传 54 万 B）；WebKit 无网络字节节省、仅有停止过期回调与释放引用的收益。公网链路、反向代理缓冲与 HTTP/2 流重置下的端到端流量/耗时收益本次未实测，不据此推断生产数值。
- **V-C14-04 · O116、D001**　**公开 API 与测试变更的实效。** 无法凭仓内静态引用推断 D001 的仓外消费。需要用户认可迁移窗口，并在同一列口径重测批准的发布差异。O116 未删除测试，删后覆盖率与默认/axe 用例窗口待实现。两端 CropUpload 成功确认有浏览器证据，其组件 spec 仍缺整条成功链的专用用例，接受 O111 实现时可把成功像素与文件名合在同一个验收中。 **复核（2026-12-11）**　仓内事实已核对。ImageGroup 的 attrs-only 和双来源 class 均有独立现存断言；D001 仓外消费与迁移窗口仍需用户决定。O116 实施后另按原口径复测四项覆盖率与 a11y，O111 验收再核对成功像素和文件名。 **复核（2026-12-20）**　用户已批准，渠道为破坏性版本。D001.11 已收回获批 30 名，27 个值名对 3.0.3 发布包与独立重建基点各重放 94 组、另按迁移说明独立对照 45 组均一致。React ImageGroup 比 Core 类型多接受回调、Vue CropUpload 用事件而非回调字段，两处差异经源码核对并写入迁移说明，ImageGroupProps 与 CropUploadProps 类型定义保留在源文件。本树四项覆盖率 85.61 / 77.82 / 89.18 / 88.84 与 a11y 45 条复跑通过。仓外消费与迁移窗口的下游确认仍缺，等待人工验收。O116 实施后的覆盖率与 a11y 复测、O111 验收的成功像素与文件名核对留待对应任务。 **复核（2026-12-26，O111）**　O111 部分已验证：验证对话在 Chromium 149.0.7827.55 正式 dist（基点 `319c73e2df8fe801d22262e0198fc4c3c0ef57f7` 隔离 worktree 直调 tsup 构建 vs 改后主仓 `pnpm build`）对 React/Vue × 根入口与 `/CropUpload` 子路径共 4 组实测，在 `cropperProps.src` 为红色 120×80 图片时选择绿色文件 `chosen-A.png`（120×80）：基点 4 组 `onCropComplete`/`crop-complete` 交付像素中心均为 `[255, 0, 0]`（错裁 `cropperProps.src`）而文件名为 `chosen-A.png`；改后 4 组中心像素均为所选文件的 `[0, 200, 0]`、文件名 `chosen-A.png`、尺寸 96×64，且 `getAttribute('src')` 与会话 blob URL 一致（4/4 true）。两端 spec 各新增的完整成功链专用用例在基点失败（恰 2 条失败）、改后通过（3 文件 31/31）。O116 实施后的覆盖率与 a11y 复测及 D001 仓外消费与迁移窗口的下游确认仍缺，本条继续保持开放。
- **V-C15-01 · D011**　**受控 Upload 的延迟或拒绝更新契约。** React `packages/react/src/components/Upload.tsx:201–216,283–290` 在 render 把 live ref 切回传入列表。Vue `packages/vue/src/components/Upload.ts:203–225,255–276` 在微任务结束待定列表。Core `packages/core/src/utils/upload-controller.ts:113–124,148–156,274–281` 向当前列表写入成功和进度。Chromium 发货版从 `fileList=[]` 选择一个 4 B 文本文件，用本地请求桩发送 35% 和成功。未回写且无额外 render 时，React 仍发送进度和成功，Vue 均不发送；未回写且中途外层重渲染时，两端均不发送。实施前用真实消费者的异步接收逻辑确认未接收的文件是否应获得请求完成通知，以及在提交新 prop 前的进度如何处理。统一两端将改变事件或上传时机，先明确契约。 **复核（2026-12-11）**　仓内事实已核对。两端立即接受均成功；延迟或拒绝时通知随端及额外 render 不同，具体复现结果见本项修正。上传消费者的接收约定需用户提供；该探索不构成 D011 三种表单控件解除绑定决策的前置门槛。 **复核（2026-12-16）**　用户已批准。批准内容仅为 D011 三种表单控件的解绑行为，Upload 不在实现范围内。第二轮 Chromium 双端 immediate、ignore、rerender-ignore、late 共八场景重放与首轮 JSON 逐值一致。两端立即接受均收到进度和成功。无额外 render 的拒绝中 React 仍发送 35% 进度和成功，Vue 均不发送。中途重渲染的拒绝中两端均不发送成功。延迟接受最终均成功，Vue 不发送该次 35% 进度，React 发送。真实上传消费者仍需确认未接收文件的完成通知、提交新 prop 前的进度及延迟接收约定，并人工验收目标行为。本项不阻塞 D011 归档。 **复核（2026-12-18）**　已验证 D039 保留既有请求和通知策略。Chromium、Firefox、WebKit 各用 4 B 文本在双端根入口和 `/Upload` 重放立即接受、拒绝、拒绝并重渲染、延迟接受。整传和两片续传的请求、列表提议及通知在 3.0.3、基点和候选中逐值一致。真实消费者的接收约定仍待确认和人工验收。
- **V-C15-02 · O119、O120**　**大目录的真实滚动时间。** O119/O120 已测调用频次。最低补测为同一真实示例、固定大小目录与滚动输入、不装计数 hook，分别量列表和网格的 commit/布局、滚动帧与内存。新增、删除、重排、列数变化与可观察的同引用 key 更新型输入用于校验准备阶段的失效规则。 **复核（2026-12-11）**　原文事实已核对。10,000 项列表在 80% 位置双端均有 15 个可视项；网格插桩记录两端各 3 次全目录 map 与 7,500 个行键。计数不是滚动耗时；O119/O120 开工前需录未插桩基线及变更失效输入，实现后同场景比较。
- **V-C15-03 · O122**　**异步预览与打包。** O122 内存对照只验证当前成品两条导入边的归因。实践时从真实发布目标验证 native ESM 和消费者 splitting 行为。一旦使用批量组件、SchemaForm 或用户自己也导入 ImagePreview，需要单独量初始闭包。对象 URL 切换、关闭、首次交互时间和 WebKit 需要真实页面。 **复核（2026-12-11）**　原文事实已核对。现有结果是成品导入边归因，并非实现后的真实发布与浏览器效果。留到 O122 实现后，从发布目标比较 native ESM、消费者 splitting 与组合导入闭包，并在真实页面测 URL 切换、关闭、首次交互及 WebKit。 **复核（2026-12-12）**　已验证。从 `pnpm pack` 解包产物测得 Upload 子路径的 native ESM 静态闭包 Vue 10 → 8 个文件、66,970 → 36,593 B，React 11 → 9 个文件、64,252 → 35,449 B，均不含预览实现。Rollup / Rolldown 的同参数消费者首屏 gzip 分别为 Vue 8,843 → 5,704 / 8,832 → 5,698 B，React 8,562 → 5,819 / 8,541 → 5,798 B，预览均进入延后块；同时静态导入 Upload 与 ImagePreview 时首屏增加 Vue 94 / 163 B、React 445 / 506 B。Next 16.2.10 Turbopack 的 React 首屏也不含预览，预览独立为 9,906 raw / 3,648 gzip B，含 Next 运行时的整页初始 gzip 为 224,107 → 241,960 B，分包代价不能计作组件减量。真实 Vite 页面在 Chromium 与 WebKit 均完成两个对象 URL 的切换、关闭、焦点恢复和再次打开，预览块首次点击前请求 0 次、点击后 1 次、页面错误 0 次。最终一轮从点击到对话框可见 / 获得焦点为 Vue 25 / 47 ms（Chromium）、49 / 58 ms（WebKit），React 806 / 821 ms、817 / 837 ms；基线分别为 Vue 21 / 43、19 / 28 ms，React 22 / 45、24 / 32 ms，React 首次懒加载存在约 0.8 秒的可观察延迟。Image、ImageGroup、Gallery 的既有静态预览闭包及 FileManager 的无预览闭包前后不变。 **复核（2026-12-12）**　已验证。React 每次打开预览的延迟已修正，加载改在点击处理函数中并缓存进行中的 Promise 与已加载组件，渲染路径不再挂起。Playwright 自动等待口径下，修正后 React 第一、二、三次打开在 Chromium 为 55 / 20 / 21 ms、WebKit 为 49 / 21 / 21 ms，Vue 分别为 58 / 20 / 21 ms 与 40 / 20 / 20 ms。页面内从 click 到 dialog:in-dom 的口径下，React 为 19 / 2 / 2 ms 与 10 / 4 / 4 ms，Vue 为 17 / 2 / 3 ms 与 11 / 4 / 3 ms。原先约 0.8 秒里约 300 ms 是 React 19.2.7 对挂起后重试的节流，约 500 ms 是 Playwright 自动等待的退避间隔。
- **V-C15-04 · O121、D001**　**可见性与覆盖率。** D001 先调查仓外路径和直接导入。O121 折并用例后在本地复跑四项覆盖率与 a11y。Vue 的 Upload、FileManager 声明分别大于 React 对应声明，按 V-T02-03 核对包内重复类型表达及可保持等价的压缩范围。 **复核（2026-12-11）**　仓内事实已核对。Vue 声明差额已由 V-T02-03 按同名组件和展开类型归因；压缩试作没有排期，不构成 O121 或 D001 的前置门槛。仓外导入与迁移取舍需用户输入；O121 折并后再测四项覆盖率和 a11y。 **复核（2026-12-20）**　用户已批准，渠道为破坏性版本。D001.12 收回 sliceBreadcrumbPath 与 getUploadButtonClasses，两名对 3.0.3 发布包与基点源码重放 10 组边界输入，含负端点、越界截取、空路径与 disabled 编排，旧调用与迁移表达式取值一致。本树四项覆盖率 statements 85.63%、functions 89.22%、branches 77.84%、lines 88.86% 与 a11y 45 例复跑通过。仓外下游清单与调用方迁移确认仍缺，等待人工验收。O121 折并后的四项覆盖率与 a11y 复测留待该任务。
