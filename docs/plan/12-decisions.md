# 公开契约与破坏性变更决策

[路线图](../ROADMAP.md) · [对账与验收](00-scope.md) · [波次与待定方向](14-waves.md)

105 条来源归入 64 项决策。每项等待用户选择保留、弃用或迁移，以及适用版本。候选涉及已发布的名字、默认行为、可观察的事件、渲染回调或安装包元数据。既有调用可被影响，即使 TypeScript 签名相同。

**发布方式**　下文每项沿用同一发布方式：先在 3.0.3 与真实下游重放给定调用，按被批准的差异给出迁移说明，预览版验证再进约定的破坏性版本。仅在用户另定为缺陷修复、接受兼容影响并确认版本时，按选定渠道发布。逐项保留未批准的出口和旧行为。对组件跑所属测试与示例，涉及公开名的还要重建 API 报告、声明与文档，核对根和子路径消费，按发布门禁验收。

### D001 收窄已发货但仓内未见跨文件生产消费的导出

**选择范围**　只评估零使用和文件外仅测试两类。纯再导出和基线登记证明名字已发货；同文件内部使用且在外部另有测试的归入测试类。仅在定义文件使用的名字留在原出口：它们仍服务真实计算或类型签名，只收回名字增加下游迁移成本，现有证据没有相应的产物收益。计数按来源发现，批准按具体名字。仓内情况不能决定仓外使用。

**收益与风险**　可减少需要维持的命名导出与兼容承诺。纯类型不减 JavaScript 字节，仍由组件使用的实现继续留在闭包。应用的根与子路径 import、namespace 读取及类型引用都可能失效，应先迁到下列等价入口或应用内表达式。没有完整替代时保留旧版本或自己的兼容实现；不得把两个相近但不等价的函数直接替换。来源中的量只对各自子集有效。 复核补充（2026-12-11）：Chromium 里发货包的 `exportChartPng` 成功路径输出 image/png，尺寸随 scale 放大，背景与前景像素正确，下载文件名正确；仓内无生产调用与缺成功覆盖是两个独立事实。下文五个旧图表入口在仓内的其余引用只有 Core 的四个 spec 与 `benchmarks/core-utils.bench.ts` 的两个基准，Demo、Skill 与 MCP 快照没有引用。

#### 未编号的公开名

- 表格逻辑边 `packages/core/src/utils/w9-data.ts:415` 的 `logicalEdge(fixed)` 为零引用，纳入本项，以 `fixed === "start" ? "inline-start" : "inline-end"` 迁移。
- 保留 C12 的 12 个仅文件内使用的名字：FormConditionOperator、FormWizardValidateResult、SchemaFormOption、FormItemClassOptions、FormItemLabelClassOptions、resolveFormLabelAlign、StepValidationOutcome、SCHEMA_FORM_WIDGET_TYPES、clampSchemaFormColumns、isSchemaFormWidgetType、schemaFormFieldRules、mergeSchemaFormValuesByPath。另保留 runStepValidation、collectSchemaFormDefaults、mapSchemaFormValuesIn；文件外虽只见测试，定义文件仍用它们做步校验、默认值和入模转换，缺乏撤销这些独立入口的等价收益。
- 保留 C27 未编号的 12 名。GaugeArc 没有经核对的对等公开类型；getSunburstLabelPoint 提供独立标签定位；GAUGE_ANIMATION_DURATION_MS、valueToGaugeAngle、computeGaugeTicks 是仪表盘可独立用的时长与刻度规则。其余七名 DEFAULT_HEATMAP_EMPTY_FILL、DEFAULT_HEATMAP_CANVAS_THRESHOLD、interpolateColor、resolveChartColorHex、interpolateColorOklch、DEFAULT_SUNBURST_START_ANGLE、DEFAULT_SUNBURST_END_ANGLE 服务本文件实现。
- 保留 C32 的 15 个 `@expcat/tigercat-core/workflow-designer` 子路径名。五个另见于测试：applyWorkflowDesignerView、cloneWorkflowDesignerActors、collectWorkflowStepKeys、duplicateWorkflowStepAfterPath、workflowDesignerCardClasses。十个只见于定义/再导出：EMPTY_WORKFLOW_DESIGNER_STEPS、WORKFLOW_APPROVER_SOURCE_TYPES、WORKFLOW_AUTO_DECIDES、WORKFLOW_DESIGNER_KIND_COLORS、WORKFLOW_EMPTY_APPROVERS、resolveWorkflowDesignerFieldPermission、workflowDesignerCardSelectedClasses、isWorkflowDesignerNestedControl、workflowDesignerTabClasses、workflowDesignerTabSelectedClasses。独立子路径已有公开契约，尚未验证直接替代，根清理也不会使该子路径退役。
- C19、C20、C21、C24、C25、C26、C29 仅在定义文件使用的 56、50、37、36、16、17、23 名沿用同一保留规则。clearActiveListDrag 可显式清除活动会话，单个拖动实例的 endDrag 无法代替，保留。

#### K01-F01 · Core 根发布两个无仓内消费者的渲染值判定工具

旧调用是 `import { isPlainDataRecord, textFromUnknown } from '@expcat/tigercat-core'`，两个名字均属于 Core 根的运行时和声明 API。删除后没有同名库入口。

由用户决定公开面去留。删除路径适合破坏性版本。调用方先把具名导入移到应用自己的兼容函数，补迁移说明后移除文件和再导出，并重跑公开 API 快照生成。兼容函数按原语义排除数组、当前 realm 的 DOM `Element`、带 symbol 型 `$$typeof` 的对象及 `__v_isVNode === true` 的对象，只接收原型为 `Object.prototype` 或 `null` 的对象。文本函数保留字符串（含空字符串）、有限数字和 bigint 的原有结果，其他输入返回 `undefined`。业务消费者可按自身输入缩小判断。

定位：`packages/core/src/index.ts:12`。

#### K01-F02 · Core 根仍发布 ImageGroup 两端均已绕过的 src 映射

旧调用为 `import { getImageGroupSrcs } from '@expcat/tigercat-core'` 后执行 `getImageGroupSrcs(items)`。替代式为 `items.map(({ src }) => src)`，可继续使用公开的 `ImageGroupItem` 类型。

由用户决定是否在破坏性版本收回导出。先给消费端替换导入与调用的迁移示例，确认空数组、重复 URL、输入顺序与新数组返回值，再删函数并更新 API 快照。

定位：`packages/core/src/utils/group-utils.ts:143`。

#### K02-F09 · 无仓内调用的 inline 主题读取和写入仍是 Core 公共 API

旧调用从 `@expcat/tigercat-core` 导入 `setThemeColors`、`getThemeColor`，例如 `setThemeColors({ primary: color })` 与 `getThemeColor('primary')`。两者支持可选宿主并默认用文档根。迁移须先由用户决定公开面去留。

若用户批准破坏性版本，先记迁移。消费方按旧调用选用显式元素或浏览器 `document.documentElement`，在应用边界做 SSR 守卫。写一次颜色可换成 `setCssVarsCached(el, { [THEME_CSS_VARS.primary]: color })`，多色只映射存在于 `THEME_CSS_VARS` 的非空值。读换成 `getComputedStyle(el).getPropertyValue(THEME_CSS_VARS.primary).trim() || undefined`。使用当前作用域和 inline 优先级的代码应保留这个元素定位与写入方式。命名主题切换可继续使用 ConfigProvider 或 scope。应用先迁调用，再从 Core 收回两项包装函数并更新 API 和文档。

定位：`packages/core/src/theme-runtime/index.ts:208`、`packages/core/src/theme-runtime/index.ts:245`、`api-reports/public-api-baseline.json:2578`。

#### K02-F10 · 组件名过渡表已脱离双端真实组件路径

旧调用从 Core 根导入 `getComponentTransition`、`componentTransitionMap`，例如 `getComponentTransition('Modal')` 或 `componentTransitionMap.Dropdown`。在清理两项公开导出前由用户选择兼容策略。

若批准收回，先把按组件名的静态调用迁到 `getTransitionClasses(type)`，例如 Modal → `getTransitionClasses('fade')`，Dropdown → `getTransitionClasses('scale')`。读取 `componentTransitionMap.Dropdown` 可直接使用 `'scale'`。动态查找或依赖修改此表的应用应自持映射。映射为 Modal → fade，Drawer、Notification → slide-right，Collapse → collapse，Dropdown、Tooltip、Popover、Popconfirm → scale，Message → slide-down，未知名回落 fade。消费迁移后删表和包装函数，同步移除表自身的测试。

定位：`packages/core/src/utils/transition.ts:162`、`packages/vue/src/components/Modal.ts:517`、`packages/react/src/components/Modal.tsx:413`。

#### K05-F09 · Core 根仍发布七个无仓内生产调用的焦点和浮层函数

用户决定后再在主版本处理根导出和迁移文档。两个专用文件及其公开类型如同时退出，连同其余五个函数约 250 物理行。减量按源码计，包闭包、tree-shaking、gzip 和 tarball 收益留给实现前后对比。下表列测试、源码 JSDoc 和迁移细节。

定位：`packages/core/src/index.ts:12`、`packages/core/src/utils/index.ts:334`。

| 旧根调用与发布基线                                                                                  | 文档、示例及测试消费                                                                                                                      | 如决定移除时的迁移                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createDismissLayer(element, options)` · `api-reports/public-api-baseline.json:927`                 | `w9-focus-primitives` 两层 Escape 及外部指针。 `tests/core/w9-focus-primitives.spec.ts:37`                                                | 若接受新栈规则，改用 `registerEscapeDismiss` 与自己的 `pointerdown` 生命周期。原来按最后 bind 判顶，`escape:false` 会挡住更早条目，外部指针每层独立，bind/unbind 可重复。新栈按层节点与层级判顶并检查 `defaultPrevented`。依赖旧语义时需在消费方保留原规则。 `packages/core/src/utils/dismiss-layer.ts:40` · `packages/core/src/utils/overlay-utils.ts:379` |
| `buildTriggerHandlerMap(trigger, handlers, framework)` · `api-reports/public-api-baseline.json:290` | 仅定义和源码类型注释。 `packages/core/src/utils/floating-popup-utils.ts:148`                                                              | 要保留原事件集时直接映射旧键，包括 Vue 与 React 的 hover 大小写和 focus 事件。接受新增交互时才换 `buildOverlayTriggerHandlerMap`，其 click 增加 blur，hover 包含启用和焦点处理。 `packages/core/src/utils/overlay-trigger.ts:118`                                                                                                                           |
| `createFloatingIdFactory(prefix)` · `api-reports/public-api-baseline.json:938`                      | 源码 JSDoc 示例，`a11y-utils` 测独立计数序列。 `packages/core/src/utils/floating-popup-utils.ts:132` · `tests/core/a11y-utils.spec.ts:28` | 每个原工厂创建独立 `createAriaIdScope()`，用 `scope.next({ prefix: 'tiger-' + prefix })` 发号。保持前缀和每工厂从 1 起算。                                                                                                                                                                                                                                  |
| `getCyclicIndex(length, current, direction)` · `api-reports/public-api-baseline.json:1966`          | `picker-utils` 测 wrap、起始游标 `-1` 和空列表。 `tests/core/picker-utils.spec.ts:164`                                                    | 在调用方内联现有 `length <= 0 ? -1 : (current + direction + length) % length`。原接口只接收已筛选的长度，保留向前/后和原负游标结果。 `packages/core/src/utils/picker-utils.ts:95`                                                                                                                                                                           |
| `getPickerTriggerKeyAction(key, expanded)` · `api-reports/public-api-baseline.json:2339`            | `picker-utils` 测四种动作。 `tests/core/picker-utils.spec.ts:151`                                                                         | 把同一映射写入 trigger 键盘处理器。Enter/空格翻转，开态 Escape 关闭，闭态上下键打开，其余 `none`。 `packages/core/src/utils/picker-utils.ts:260`                                                                                                                                                                                                            |
| `createRovingFocus(items, options)` · `api-reports/public-api-baseline.json:985`                    | `w9-focus-primitives` 测禁用项、键盘移动和首尾。 `tests/core/w9-focus-primitives.spec.ts:10`                                              | 迁到消费方 roving tabindex 控制器，保留三种 orientation、默认横向且循环、遇禁用项跳过、Home/End、`preventDefault` 和 `onActive`。调用者自己把 active ID 绑定到 DOM。 `packages/core/src/utils/roving-focus.ts:50`                                                                                                                                           |
| `focusLastMenuItem(container)` · `api-reports/public-api-baseline.json:1537`                        | 无直接用例。菜单 End 测试覆盖底层定位动作。 `tests/core/focus-utils.spec.ts:353`                                                          | 改成 `focusMenuItem(container, 'last')`，保持布尔值和过滤行为。 `packages/core/src/utils/focus-utils.ts:265`                                                                                                                                                                                                                                                |

#### K06-F05 · W9 表单函数

22 个函数分组迁移见表。保留同文件签名使用的 TextFragment、CaretAnchor、CheckedStrategy、SignatureHistory 四个具名类型，以及生产组件使用的 formErrorSummary、collapsedTagSummary 和 FormErrorSummaryItem。逐名收窄，保留依赖类型和仍在使用的边界断言。

定位：`packages/core/src/index.ts:12`、`packages/core/src/utils/index.ts:207`、`api-reports/public-api-baseline.json:399`。

| 旧调用和源码起始行      | 仅测试调用                                                                  | V8 零调用                                                                   | 迁移时应保留的行为                                                                                                                                                                                                                                      |
| ----------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 文本、分页 11–39        | `highlightMatchFragments`                                                   | `paginateItems`、`pageCount`                                                | 自有高亮保留 `TextFragment` 结构、trim、忽略大小写并输出原文片段。分页改用消费方的数组切片/页数计算，复用 1 基页、无效输入默认与取整规则时保留原代码。                                                                                                  |
| Transfer 42–53          | `moveTransferOneWay`                                                        | —                                                                           | 用已公开的 `moveTransferItems(direction, targetKeys, selectedKeys, dataSource)`，外层保留单向 guard 及反向时复制 `targetKeys`、返回空 `movedKeys`。                                                                                                     |
| 插入、乱序、提及 55–116 | `insertTextAtCaret`、`shuffleInPlace`、`deleteMentionBeforeCaret`           | `mentionAtCaret`、`caretAnchorFromMirror`                                   | 本地实现闭合选择区间与新光标，乱序仍复制输入并接受自定义随机源。两个 mention 方法用公开的 `parseMentions(text, prefix)` 加各自的区间或相邻结束位置判定。删除仍返回 value/caret/deleted。锚点保留 `left` 与 `top + lineHeight` 以及 `CaretAnchor` 结构。 |
| 选项、级联 118–158      | `filterCheckedPaths`                                                        | `readOptionRecord`                                                          | 消费方保留指派 key、数值/字符串 value、缺省 label、严格 boolean disabled 的归一化。路径裁剪保留复制、严格前缀比较与 `CheckedStrategy` 三种模式。                                                                                                        |
| 颜色、排序 160–182      | —                                                                           | `pushRecentColor`、`cycleColorFormat`、`eyeDropperAvailable`、`reorderList` | 分别本地处理大小写去重和限长、hex/rgb/hsl 轮转、当前 scope 能力检测、复制后索引移动。无效索引与相同索引仍返回副本。                                                                                                                                     |
| 上传 185–201            | `filesFromDirectoryList`                                                    | `filesFromClipboard`                                                        | 从原生列表筛掉仅以空类型零大小 `directory` 表示的占位符。剪贴板仅取 file 项的非空 `getAsFile()`，空输入返回空数组。                                                                                                                                     |
| 签名 203–265            | `pressureLineWidth`、`signatureUndo`、`signatureRedo`、`signatureInkBounds` | `limitSignatureStrokes`                                                     | 保留压力钳制/缺省力值、保留尾部笔划、带 padding 的边界以及 `SignatureHistory<T>` 的泛型前后栈语义。现有 `undoSignatureStroke` 面向 `SignatureSession`。                                                                                                 |

#### K07-F07 · Core 根暴露 14 个无仓内生产调用的图表辅助符号

旧调用为 `import { … } from '@expcat/tigercat-core'`，下表逐项给出迁移。是否回收公开面及发布时点由用户决定。

取得决定后，在破坏性版本按使用情况收回获批的具名导出。无调用实体可直接删除。仓内仍需的测试与基准功能沿原源文件直读，避免增设公开兼容子路径。14 项为公开面收缩的上限，其中 7 项有直接表达式替代，可少约 35–40 行实体与注释。缓存与雷达回收若保留仓内用法只计导出，PNG 约 70 行只在决定停止包内 PNG 能力后才可能删除。

定位：`packages/core/src/index.ts:12`、`packages/core/package.json:21`。

| 旧具名调用或值                                                                                           | 仓内证据                                                                                                           | 获批后的迁移                                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `chartYAxisOrientation(dir)`、`logicalChartPadding(padding, dir)`                                        | `a11y.ts:40–60`，B00 两函数各 0 次                                                                                 | 调用方计算 `rtl` 时为 `right`，其余为 `left`。保持 `normalizeChartPadding` 后仅在 `rtl` 交换左右。                                                                                        |
| `chartAccessibleName(explicit, title, fallback)`、`chartTokenColorMix(space, base, amount)`              | `a11y.ts:62–69,99–101`，B00 各 0 次                                                                                | 调用方保留 `explicit?.trim() \|\| title?.trim() \|\| fallback`，按原次序生成 `color-mix(in <space>, <base> <amount>, var(--tiger-series-color))`。                                        |
| `getScatterHoverSize(size)`、`DONUT_ENTRANCE_KEYFRAMES`                                                  | `color.ts:158–160,214–219`，前者 0 次，后者值为 `''`                                                               | 半径用 `size + 2`。需要旧值时可用空串，动画继续由实际 `DONUT_ENTRANCE_CLASS` 和 Tailwind keyframes 提供。                                                                                 |
| `DEFAULT_DONUT_INNER_RADIUS_RATIO`                                                                       | `polar.ts:30`，`chart-layout.spec.ts:516–519` 作输入                                                               | 需要旧比例时在调用方显式指定 `0.6`。                                                                                                                                                      |
| `clearChartAxisTickCache()`、`getChartAxisTickCacheSize()`、`clearPieArcCache()`、`getPieArcCacheSize()` | `axis.ts:91–97`、`path.ts:61–67`。`chart-utils.spec.ts:46–47,208,242,435,446`，B00 每种 clear 118 次、size 各 2 次 | 仓内测试直导源文件。外部若要验证返回几何，可测具体 tick/arc 输出并用独立进程隔离。共享缓存的清空和大小内省没有等价公开替代，依赖该能力时先保留旧版。                                      |
| `getRadarPoints(data, options)`                                                                          | `path.ts:279–318`，B00 命中 4 次来自 `chart-utils.spec.ts:590–619`，另有 2 个基准。图表走 `layoutRadar`            | 外部若需要原一维数据的坐标和索引，保留旧实现，或以 `polarToCartesian` 重建相同角度、max 回退、原始索引及非法值过滤。组件使用的 `layoutRadar` 接收不同的系列与指标数据。                   |
| `exportChartPng(svg, options)`、`downloadChartPng(svg, options)`                                         | `chart-export-utils.ts:68–119`，后者内部调前者。B00 分别 1 次，为 `browser-only-guards.spec.ts:65,96` 的 SSR 用例  | 需要 PNG 时，消费方先通过公开 `serializeChartSvg` 或 `getChartSvgDataUrl` 接到自己的 Canvas PNG 转码与下载，保留尺寸、scale、背景、文件名和失败语义。可改用 SVG 时用 `downloadChartSvg`。 |

#### K08-F06 · 视口判定

四个文件外仅测试的值进入候选。isMobile({width}) 改为有限宽度小于 768。isTablet({width}) 改为有限宽度在 [768, 1024) 内。无宽度均返回 false。getViewportWidth 先取有限显式宽度，再取 getWindow 注入的窗口，最后取浏览器窗口，SSR 无窗口时返回 undefined。TIGER_VIEWPORT_BREAKPOINTS 可在应用保留原表 xs 0、sm 640、md 768、lg 1024、xl 1280、xxl 1536、xxxl 1920。保留同文件签名使用的 ViewportQueryOptions。

定位：`packages/core/src/utils/index.ts:214`、`api-reports/public-api-baseline.json:2658`。

#### K09-F03 · Core 根发布两个仓内闲置的值数组和一个测试专用转调

三个名称均属发货 Core 根的值导出。删改必须先获用户决定。

获批后删除两个数组和转调。旧调用 `applyWorkflowFieldPermissionsFromStep(schema, step, mode)` 迁到同根的 `applyWorkflowFieldPermissions(schema, step?.fieldPermissions, mode, step?.kind)`，包括 `step` 缺省的情况。需要数组的代码从对应联合类型声明本地只读数组，保持状态顺序 `pending, active, approved, rejected, canceled, blocked` 和模式顺序 `initiate, approve, readonly`，可用 `as const satisfies readonly WorkflowTaskStatus[]` 或相应的 `WorkflowFieldPermissionMode` 校验。依赖旧导入和跨模块共享同一数组对象的外部代码可在迁移后升级。

定位：`packages/core/src/utils/workflow-runtime.ts:41`、`packages/core/src/utils/workflow-field-permissions.ts:23`、`packages/core/src/utils/workflow-field-permissions.ts:164`。

#### K10-F07 · Core 根仍公开七个组件未消费的表格与虚拟表 helper

旧版从 `@expcat/tigercat-core` 具名导入下表函数。由用户决定是否回收和发布时点。

先按下表迁移旧调用，再在批准的破坏性版本删获批具名出口。只有自测/基准使用的行为按用途迁移，保留与已发布组件实际接线有关的断言。83 行是候选函数定义范围，净减量取决于获批清单。

定位：`api-reports/public-api-baseline.json:2667–2670,2694,3087,4366,4374`。

| 旧调用                                                                     | 位置和用途                                             | 获批后的迁移                                                                                                                                                             |
| -------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `getVirtualTableRowWindow(top, viewport, count, height, overscan, header)` | `virtual-table-utils.ts:209–219`                       | 从原 Core 根用 `calculateVirtualRange(top, Math.max(0, viewport - Math.max(0, header ?? 0)), count, height, overscan)`，继续用 exclusive end。                           |
| `getVirtualTableSpacerHeights(range, itemHeight)`                          | `virtual-table-utils.ts:247–256`                       | 用 `range.offsetTop` 及 `Math.max(0, range.totalHeight - range.end * rowHeight)`，rowHeight 仅接受正的有限值，其他取 0。                                                 |
| `getVirtualTableFixedInfo(columns)`                                        | `virtual-table-utils.ts:393–399`，固定列 spec 与 bench | 用 `getFixedColumnOffsets(columns)`。若消费方用枚举顺序，按原来的 startOffsets、endOffsets、hasFixedColumns、minTableWidth 次序构造对象。                                |
| `isTableCellEditable(editable, cells, columnKey, sourceIndex)`             | `table-controller.ts:241–250`                          | 在应用中以 `editable && (!cells \|\| cells[columnKey]?.includes(sourceIndex) === true)` 保持源下标语义。                                                                 |
| `resolveTablePageRow(indices, data, keys, sourceIndex)`                    | `table-controller.ts:585–597`                          | 先 `indices.indexOf(sourceIndex)`，页下标非负、record 为真且 key 非 undefined 才返回旧的四个字段，否则返回 null。                                                        |
| `resolveTableVirtualStrategy(options)`                                     | `w9-data.ts:24–36`，W9 spec                            | 应用只在 `virtual` 为真且 variableRowHeight、spannedCells、expandable、groupBy 均为假时返回 `window`，其余为 `passthrough`。两端 Table 可通过组件 API 继续决定实际窗口。 |
| `groupDataByColumn(data, groupBy, columns)`                                | `table-group-utils.ts:67–85`，group spec               | 从同一根调用 `resolveGroupCellValue`，在应用按输入遍历放进 `Map<string, T[]>`，保留组首次出现及组内顺序、空值空串和列映射。                                              |

#### C02-F07 · 基础展示辅助函数

候选只含有文件外测试的 9 名。resolveKbdAccessibleName(keys, separator) 改为 `formatKbdCombo(keys, separator) || undefined`。escapeHighlightKeyword 直接返回原输入。resolveTextAlign、isCssPaintValue、resolveResultHeadingLevel、normalizeHighlightKeywords、resolveHighlightCaseSensitive、resolveHighlightGlobal、mergeHighlightRanges 迁至应用内等价小函数，以当前实现核对 token、大小写、空值与范围重叠。保留仅文件内的 resolveTextSize、resolveTextWeight、resolveTextColor、resolveDividerColorToken、isDividerHorizontal。普通 kbd 不以格式化字符串充当 aria-label。

定位：`packages/core/src/index.ts:12`、`packages/core/src/utils/index.ts:37`、`packages/core/src/utils/styles/index.ts:53,62,100-102,124`。

#### C03-F05 · 水印覆盖判定函数没有仓内调用但仍从 Core 根导出

需用户决定是否回收。旧调用为 `import { watermarkOverlayCoversHost } from '@expcat/tigercat-core'`。目前没有同契约的替代导出。需要此判定的应用只能在迁移前保留原版本，或在应用内复制并维护原判定及其私有数字解析逻辑，再改为从本地模块导入。必须保留 computed style、透明度阈值、背景图、尺寸与 inset 判断，不能用简单的 DOM 存在性替代。

若用户明确选择破坏性清理，移除该判定及只供它使用的 `readStyleNumber`，由生成器更新 API 基线和必要迁移说明。否则保持现状。不能因为仓内零调用或覆盖率低断定外部无人调用，`renderWatermarkCanvas` 与 `renderWatermarkDataUrl` 具有不同同步、异步及回退契约，不并入此候选。

定位：`packages/core/src/utils/watermark-utils.ts:317`、`packages/core/src/utils/watermark-utils.ts:327`、`packages/core/src/utils/styles/index.ts:126`。

#### C04-F04 · 容器 CSS 生成器

候选只有 `containerBreakpointCss()`。现有输出含无名容器的六条规则，消费者升级前将完整输出保存为自己的样式。`tigerContainer`、`CONTAINER_BREAKPOINT_NAMES`、`ContainerBreakpointName` 用于同文件生成或映射，保留具名出口。

定位：`packages/core/src/utils/container-breakpoints.ts:8-29`、`packages/core/src/utils/index.ts:338`、`api-reports/public-api-baseline.json:848`。

#### C04-F05 · 响应式网格宽度

候选四名。`resolveResponsiveAlign(value,width)` 改为 `resolveResponsiveValue(value ?? "top", width, "top")`，justify 的默认值为 start。`readThemeBreakpointMap` 无自定义根时换 `readThemeBreakpointMinWidths()`，自定义根读取原 CSS 变量并回退 token。`resolveActiveGridBreakpoint` 在应用保留 xs 至 2xl 顺序、每项覆盖值与最后匹配项规则。`readThemeBreakpointPx` 在定义文件供断点表调用，保留。

定位：`packages/core/src/utils/grid.ts:80`、`packages/core/src/utils/styles/index.ts:52`、`packages/core/src/utils/index.ts:37`。

#### C05-F06 · Core 根导出三个仓内没有调用的布局辅助函数

从 `@expcat/tigercat-core` 删除 `descriptionsTitleDomId`、`resolveListRowKey`、`isCornerResizeHandle` 会使现有导入失败，外部调用者未知。替换旧 `descriptionsTitleDomId(scopeId)` 为 `'tiger-descriptions-title-' + scopeId.replace(/:/g, '')`。旧 `resolveListRowKey(item, rowKey, index)` 替换为先计算 `typeof rowKey === 'function' ? rowKey(item, index) : item[rowKey]`，再 `raw ?? index`。旧 `isCornerResizeHandle(handle)` 替换为 `['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(handle)`。原导入和函数本身无法保留，迁移要更新消费方代码。执行前由用户决定。

仅在用户确认后删除这三个函数定义，使 barrel 不再导出它们。保留 barrel 和其他导出。实现主体和 corner Set 在源文件共占 22 行（含括号和空行），该数字不是产物节省。不要把 `resolveListRowKey` 机械替换进现有双端 List：其函数式 key 返回 nullish 时会回退 index，而组件当前相关分支可能不同，须另行证明兼容。消费方使用替代式后重新生成受影响的 API 基线及文档。

定位：`packages/core/src/utils/descriptions-utils.ts:56`、`packages/core/src/utils/list-utils.ts:138`、`packages/core/src/utils/resizable-utils.ts:70`。

#### C07-F05 · 四个 Core 公开 helper 在仓内无生产调用

旧调用可从 `@expcat/tigercat-core` 导入 getInputNumberStatusClasses、getInputNumberFocusRingColor、normalizeNumberKeyboardValue、getNumberKeyboardAction。删除后必须迁移。前两者的消费方须保留需要的 status→Tailwind class 映射。normalize 可替换为 `value == null ? '' : String(value)`。action 可按 key.type 对 delete、confirm 分支返回对应值，其余返回 input。外部消费未知，应先确认并由用户决定是否移除。

仅在外部用量确认及用户同意后，移除这四个定义及专属测试。保留仍供 wrapper 使用的状态映射、NumberKeyboardAction 类型和混合测试的其余断言，按生成规则重建 API baseline。预计维护代码减少 17 行。tree-shaking 本可能已去掉未引用符号，节省字节待独立打包对照。

定位：`packages/core/src/utils/input-number-utils.ts:55`、`packages/core/src/utils/input-number-utils.ts:59`、`packages/core/src/utils/number-keyboard-utils.ts:83`。

#### C08-F10 · 六个 Core 公开 helper 在仓内无生产调用

这六个名称当前均可从 `@expcat/tigercat-core` 根入口导入。删除将令既有导入及类型检查失败，执行前由用户决定。旧调用和等价替代如下，仓外消费者需先迁移：

仅在用户同意且迁移完成后删除六个定义，以及 `tests/core/select-utils.spec.ts:292` 的专属调用和对应断言。保留同一测试中的分组、creatable 与活动行对齐断言、共享 SELECT_TRIGGER_PAD_Y、getFieldMessageClasses 和 fixedSizeStrategy。源定义最多减少 24 行，不把源码长度、根入口基线差额或共享代码当成打包实测收益。Node 成品对六组迁移表达式已作输出对照，并验证隐藏值数组引用相同。删除后的包体尚未测量。

定位：`packages/core/src/utils/select-utils.ts:263`、`packages/core/src/utils/select-utils.ts:275`、`packages/core/src/utils/tags-input-utils.ts:121`。

| 旧调用                                                            | 替代与迁移要点                                                                                                                                                                                                  |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getSelectSizeClasses(size)`                                      | 由调用方保留映射 `sm → text-sm py-1.5`、`md → text-base py-2`、`lg → text-lg py-2.5`，按 size 取值。这不是其他完整 trigger class 的等价替换。                                                                   |
| `getSelectPanelStyle(listHeight)`                                 | 使用 ``{ maxHeight: `${listHeight}px` }``，保留原数值转字符串行为。                                                                                                                                             |
| `formatTagRejectAnnouncement(template, rejection)`                | 使用 `template.replace('{tag}', rejection.tag).replace('{reason}', rejection.reason)`，保留每个占位符只替换第一次的行为和顺序。                                                                                 |
| `getTagsHiddenValues(tags)`                                       | 直接使用 `tags`。原函数返回同一数组引用，不应自动复制或连接。                                                                                                                                                   |
| `getTagsInputErrorClasses(size)`                                  | 从 Core 根入口导入 `getFieldMessageClasses`，调用 `getFieldMessageClasses(size, 'error')`。省略 size 时仍默认 `md`。                                                                                            |
| `getSelectVirtualRange(top, height, count, itemHeight, overscan)` | 从 Core 根入口导入 `fixedSizeStrategy`，调用 `fixedSizeStrategy(itemHeight).getRange(top, height, count, overscan === undefined ? 5 : overscan)`。保留参数顺序、默认 overscan、包含末端的范围以及无效高度语义。 |

#### C09-F11 · 四个 C09 Core 根导出没有仓内生产调用

变更候选。从 @expcat/tigercat-core 根删这四个具名导出需用户决定。先按下表迁移仓外调用和测试，再同时更新 Core 根运行时与声明基线。

按下表迁移，移除四个声明及过时引用。getMentionsActiveIndex 现有两个导航边界断言改用实际使用的 getPickerNavigationIndex 并保留原输入。当前 dist 比较验证了下表的等价表达式，共 92 个断言。声明与函数体移除约 21 行，Core 根树摇和 gzip 按 T02 口径复测。

定位：`tests/core/mentions-utils.spec.ts:127–128`、`packages/core/src/index.ts:12`、`packages/core/src/utils/index.ts:49,145,169,192`。

| 旧根导出与位置                                                                                                     | 仓内消费                                    | 等价迁移                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AUTO_COMPLETE_INVALID_VALUE · `packages/core/src/utils/auto-complete-utils.ts:36`                                  | 无生产或测试                                | 在应用内保留同文案 `'This value can’t be shown.'`，或用应用自己的本地化文案。                                                                                             |
| coerceAutoCompleteFormValue(value) · `packages/core/src/utils/auto-complete-utils.ts:257`                          | 无生产或测试                                | `sanitizeAutoCompleteExternalValue(value).value`                                                                                                                          |
| resolveAutoCompleteActiveIndex(items, current, activeFirst) · `packages/core/src/utils/auto-complete-utils.ts:396` | 无生产或测试                                | `items.length === 0 ? -1 : activeFirst ? getInitialPickerActiveIndex(items, true) : current >= items.length ? -1 : current`。保留合法范围外的正索引回退和既有负索引语义。 |
| getMentionsActiveIndex(options, current, key) · `packages/core/src/utils/mentions-utils.ts:219`                    | `tests/core/mentions-utils.spec.ts:127–128` | `getPickerNavigationIndex(options, current, key)`，沿用默认禁用跳过及不循环。                                                                                             |

#### C10-F08 · 13 个 Core 根导出缺少可达的仓内生产消费者

变更候选。13 项都由 `@expcat/tigercat-core` 根发布，逐项迁移如下。需确认外部使用情况和兼容政策后再移除。组件根与子路径仍沿用现有 API。

先合入 O102，公布下表迁移并保留一个合适的兼容周期。获准移除时优先只删这 13 项。把滚动别名的现有断言切到 `tree-utils` 的规范导出。保留生产链路上的 21 项，也继续保留供两端调用和发行的一行样式/行高包装。`getCascaderOptionPath` 与 `getCascaderDisplaySegments` 的 8 组对拍通过解析前缀和迁移函数的引用等价检查。缺失尾、中段或根时，后者为未解析项补 `String(value)`，直接互换会改变返回值和类型。前者以 `String` 取各级第一个匹配，显式叶若仍含 `children` 也继续走，空标签保留。

定位：`packages/core/src/utils/index.ts:142,175,178`、`packages/core/src/index.ts:12`、`packages/core/package.json:27–31`。

| 归类       | 旧 Core 根导出与位置                                                                                | 迁移表达式                                                                                                         |
| ---------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 零引用     | `cascaderTrailingSlotClasses` · `packages/core/src/utils/cascader-utils.ts:61`                      | 使用 Core `selectTrailingSlotClasses`。                                                                            |
| 零引用     | `getCascaderPanelStyle(height)` · `packages/core/src/utils/cascader-utils.ts:142`                   | 使用 `({ maxHeight: String(height) + 'px' })`。列样式 helper 还返回 `height`，若要匹配原返回值，只取 `maxHeight`。 |
| 零引用     | `getCascaderOptionPath(options, path)` · `packages/core/src/utils/cascader-utils.ts:205`            | 本地 `optionPath(options, path)`，实现见下。保持原选项对象和首个匹配，遇到缺失立即停止。                           |
| 零引用     | `getCascaderOptionsAtLevel(options, path, level)` · `packages/core/src/utils/cascader-utils.ts:350` | `getCascaderColumns(options, path.slice(0, level))[level]?.options ?? []`。                                        |
| 零引用     | `getTransferButtonClasses(disabled)` · `packages/core/src/utils/transfer-utils.ts:96`               | Core `resolveButtonClasses({ variant: 'outline', size: 'sm', disabled })`。                                        |
| 零引用     | `treeSelectSearchClasses` · `packages/core/src/utils/tree-select-utils.ts:48`                       | 使用 Core `selectSearchInputClasses`。                                                                             |
| 零引用     | `treeSelectSearchWrapClasses` · `packages/core/src/utils/tree-select-utils.ts:49`                   | 使用 Core `selectSearchWrapClasses`。                                                                              |
| 零引用     | `treeSelectTrailingSlotClasses` · `packages/core/src/utils/tree-select-utils.ts:53`                 | 使用 Core `selectTrailingSlotClasses`。                                                                            |
| 零引用     | `getTreeSelectDropdownClasses(virtual)` · `packages/core/src/utils/tree-select-utils.ts:86`         | 直接使用 Core `treeSelectDropdownClasses`。原参数不会改变返回值，传入有副作用表达式时在调用处保留求值。            |
| 仅测试     | `getTreeSelectVirtualAlignScrollTop(...args)` · `packages/core/src/utils/tree-select-utils.ts:506`  | Core `getTreeVirtualAlignScrollTop(...args)`。                                                                     |
| 仅测试     | `alignTreeSelectVirtualScroll(...args)` · `packages/core/src/utils/tree-select-utils.ts:507`        | Core `alignTreeVirtualScroll(...args)`。                                                                           |
| 不可达分支 | `cascaderSearchInputClasses` · `packages/core/src/utils/cascader-utils.ts:55`                       | O102 落地后使用 Core `selectSearchInputClasses`。                                                                  |
| 不可达分支 | `cascaderSearchWrapClasses` · `packages/core/src/utils/cascader-utils.ts:56`                        | O102 落地后使用 Core `selectSearchWrapClasses`。                                                                   |

```ts
import { findCascaderOption, type CascaderOption, type CascaderValue } from '@expcat/tigercat-core'

function optionPath(options: CascaderOption[], path: CascaderValue): CascaderOption[] {
  const result: CascaderOption[] = []
  let siblings = options
  for (const value of path) {
    const match = findCascaderOption(siblings, value)
    if (!match) break
    result.push(match)
    siblings = match.children ?? []
  }
  return result
}
```

#### C11-F09 · 14 个 Core 根导出在仓内没有引用

变更候选。旧入口均为 `@expcat/tigercat-core` 具名导入。下表给出逐项迁移。先由用户决定是否收窄根入口及目标版本，外部仍需原行为的应用可在升级前固定在 3.x。

删除已批准的零引用声明或到根的显式再导出。可直接替代的 API 写准确等价式，只有 legacy 行为的迁移由应用保有该小段适配。变更前后的旧调用与迁移如下。

定位：`packages/core/src/index.ts:12`、`packages/core/src/utils/index.ts:36–40`、`packages/core/src/utils/styles/index.ts:28–47`。

| 旧符号及位置                                                                                            | 升级前迁移                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `isSameCalendarDay(a,b)`，`packages/core/src/utils/calendar-controller.ts:286`                          | `isSameDay(a,b)`。                                                                                                                                                                                                                                                                                              |
| `calendarGridClasses`，`packages/core/src/utils/calendar-utils.ts:46`                                   | 样式使用 `'grid grid-cols-7'`。                                                                                                                                                                                                                                                                                 |
| `calendarUnitSegments(value,unit)`，`packages/core/src/utils/date-utils.ts:1031`                        | 用本地 `parseCalendarUnitLocal(value,unit)`（D001），有效时用本地年、月、日、时、分。其中年用 `String`，其他四段补两位。无效时返回五段空字符串。                                                                                                                                                                |
| `calendarUnitFromSegments(s,unit)`，`packages/core/src/utils/date-utils.ts:1043`                        | 本地 `buildSegments(s,unit)` 沿用 `new Date(Number(s.year), (Number(s.month \|\| '1') \|\| 1)-1, Number(s.day \|\| '1') \|\| 1, Number(s.hour \|\| '0'), Number(s.minute \|\| '0'))`，整数年份小于 1、非整数或时间戳无效返回 `null`，其余接 `formatCalendarUnitLocal(date,unit)`。保留 Date 的进位语义。        |
| `toggleCalendarUnitValue(values,next)`，`packages/core/src/utils/date-utils.ts:1058`                    | `values.includes(next) ? values.filter(x => x !== next) : [...values,next]`。                                                                                                                                                                                                                                   |
| `shiftCalendarMonth(y,m,delta)`，`packages/core/src/utils/date-utils.ts:1062`                           | `const d = new Date(y,m+delta,1)`，返回 `{year:d.getFullYear(),month:d.getMonth()}`，月从 0 起。                                                                                                                                                                                                                |
| `isDatePickerRangeComplete(v)`，`packages/core/src/utils/datepicker-controller.ts:34`                   | `v[0] != null && v[1] != null`。                                                                                                                                                                                                                                                                                |
| `datePickerBaseClasses`，`packages/core/src/utils/datepicker-styles.ts:7`                               | 样式使用 `'relative inline-block w-full'`。                                                                                                                                                                                                                                                                     |
| `formatTimeDisplay(h,m,s=0,format='24',showSeconds=false)`，`packages/core/src/utils/time-utils.ts:196` | `formatTimeDisplayWithLocale(h,m,s,format,showSeconds)`，locale 留空以保留英文周期标签。                                                                                                                                                                                                                        |
| `getCurrentTime(showSeconds=false)`，`packages/core/src/utils/time-utils.ts:352`                        | `const d = new Date()` 后调用 `formatTime(d.getHours(),d.getMinutes(),d.getSeconds(),showSeconds)`。                                                                                                                                                                                                            |
| `isTimePickerRangeComplete(value)`，`packages/core/src/utils/timepicker-controller.ts:137`              | `Boolean(value && value[0] && value[1])`，需要类型收窄时在应用声明成 `value is [string,string]`。                                                                                                                                                                                                               |
| `mobileSelectColumnCount(format,seconds)`，`packages/core/src/utils/timepicker-controller.ts:608`       | `visibleTimePickerColumns(format,seconds).length as 2 \| 3 \| 4`。                                                                                                                                                                                                                                              |
| `resolveTimePickerNow(now,constraints)`，`packages/core/src/utils/timepicker-controller.ts:707`         | 仅需要提交时用 `commitTimePickerNow(range,now ?? new Date(),constraints)`，它还验证禁用时间。需要原 `{text,parts,aligned}` 时，以 `now ?? new Date()` 取本地时分秒，调用 N001 的 `alignTimeToStepLocal(parts,constraints)` 构造格式化文本及三段是否都未改变的布尔值。依赖开发告警的应用在本地保留 legacy 告警。 |
| `getTimePickerPeriodButtonClasses(selected)`，`packages/core/src/utils/timepicker-utils.ts:167`         | `getTimePickerItemClasses(selected,false)`。                                                                                                                                                                                                                                                                    |

#### C11-F11 · 33 个 Core 根导出的唯一直接外部消费来自测试

变更候选。从根收回需用户批准。先迁移对应测试与实际仓外调用，保留底层仍有生产调用的定义。没有等价公开入口的低层算法提供应用内迁移或版本保留。

保留生产内部调用，把需要直接覆盖算法的现有测试改为相对源码 fixture 或从保留公开入口断言相同边界。仅测试且准备删除定义时，先转移仍有价值的验证，再做根入口和迁移变更。以下 33 项都单独给出迁移。

定位：`tests/core/admin-upstream-utils.spec.ts:27`、`tests/core/w9-forms.spec.ts:103–106`、`tests/core/pagination-utils.spec.ts:108`。

| 旧调用、定义                                                                                                                                             | 生产去向与升级前替代                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `getCalendarEventsForDate(events,date)`，`packages/core/src/utils/calendar-utils.ts:137`                                                                 | 活，`buildCalendarDateCellExtra({date,events,inCurrentMonth:true,today:false,selected:false,disabled:false}).events`，原序和新数组保留。                                                                                                                                                                                                                           |
| `getCountdownParts(ms)` :66、`padCountdownNumber(n,width=2)` :77，`packages/core/src/utils/countdown-utils.ts:66`                                        | 活，依次用 `createCountdownPayload(ms).parts`、`String(Math.max(0,Math.floor(n))).padStart(width,'0')`。                                                                                                                                                                                                                                                           |
| `defaultCronExpression` :28、`defaultCronPresetValues` :30，`packages/core/src/utils/cron-editor-utils.ts:28`                                            | 前者只测试，用 `'* * * * *'`。后者是默认选项工厂活输入。按 `getDefaultCronPresets(labels).map(x => x.value)` 读取。原地改默认数组者迁到各实例显式 `presets`，或用自己的五项数组，范围从全局改为实例。                                                                                                                                                              |
| `getCronExpressionParts(s)` :98、`normalizeCronExpression(s)` :134、`getCronFieldValue(s,field)` :139，`packages/core/src/utils/cron-editor-utils.ts:98` | parts 和 field 活、normalize 仅测试。依次可用 `s.trim().split(/\s+/).filter(Boolean)`、再 `.join(' ')`、`parts.length === 5 ? parts[cronFieldMetas.findIndex(x => x.key === field)] : undefined`，空串仍为空。                                                                                                                                                     |
| `parseCronFieldControl(raw)` :160、`seedCronFieldDraft(raw,sticky)` :198，`packages/core/src/utils/cron-editor-utils.ts:160`                             | 都活。需要表达式中的草稿就用 `seedCronFieldDrafts(expression,stickyMap)[field]`。需要孤立 token 时应用本地 `parseCronFieldControlLocal(raw)` 按 `*`、`*/n`、数字、`a-b`、custom 五种旧结构解析，`seedCronFieldDraftLocal(raw,sticky)` 用它填数字草稿并保留旧 sticky/空值规则。                                                                                     |
| `buildCronFieldValue(control,meta)`，`packages/core/src/utils/cron-editor-utils.ts:267`                                                                  | 仅测试。已有合法草稿时用 `buildCronFieldValueFromDraft(draft,meta)`。仍需旧缺数回退时用本地 `buildCronFieldValueLocal(control,meta)`，按 mode 产 token，数为 null 或非有限时保留非空 `raw.trim()`，否则用 `*/1`、`String(meta.min)`、整段范围。custom 分支为 `raw.trim() \|\| '*'`。                                                                               |
| `validateCronExpression(s)` :323、`validateCronField(value,meta,labels)` :420，`packages/core/src/utils/cron-editor-utils.ts:323`                        | 都活。整式用 `validateCronExpressionWithLabels(s)`。单字段通用调用用本地 `validateCronFieldLocal(value,meta,labels)`，保留 required、逗号项次序、首个错误与自定义元数据。内置字段可验整式并取 `getCronFieldIssue(result,meta.key)?.message ?? null`。                                                                                                              |
| `parseCronSchedule(s)` :607、`nextCronRun(s,from)` :648，`packages/core/src/utils/cron-editor-utils.ts:607`                                              | 都活。人类提示可继续 `describeCronExpression` / `describeNextCronRun`。原本读取规则集合或下一运行时的应用，先移植成 `parseCronScheduleLocal(s)` 与 `nextCronRunLocal(s,from)` 或接入已有的等价 Unix 5 段调度器。用 Sunday 0/7、DOM 与 DOW 的 OR、无效日期、闰日和 DST 比较前后返回值。                                                                             |
| `toAsciiDigits(text)`，`packages/core/src/utils/date-utils.ts:49`                                                                                        | 活，日期输入直接用 `parseDate(text,format,locale)`。独立文本规范化使用本地 `toAsciiDigitsLocal(text)`，按既有 `ND_DIGIT_BASES` 对 Unicode 十进制字符映射为 0–9，其余字符保留。                                                                                                                                                                                     |
| `formatDateWithLocale(date,locale,options)`，`packages/core/src/utils/date-utils.ts:358`                                                                 | 仅测试。应用本地先对空/无效日期返回空串，缺 locale 用 `formatDate(date)`，其余用 `Intl.DateTimeFormat(locale,options).format(date)`，沿用 `{year:'numeric',month:'2-digit',day:'2-digit'}` 缺省选项，捕获非法 locale/option 后仍用 `formatDate`。                                                                                                                  |
| `normalizeDate(d)` :387、`getDaysInMonth(y,m)` :467、`getFirstDayOfMonth(y,m)` :478，`packages/core/src/utils/date-utils.ts:387`                         | 都活。分别用 `const copy=new Date(d); copy.setHours(0,0,0,0)` 并返回 copy、`new Date(y,m+1,0).getDate()`、`new Date(y,m,1).getDay()`。                                                                                                                                                                                                                             |
| `clearCalendarMonthDaysCache()` :501、`getCalendarMonthDaysCacheSize()` :505，`packages/core/src/utils/date-utils.ts:501`                                | 仅测试的共享 Map 探针。仓内测试相对源码导入并验证 48 上限、时间戳复用及独立对象。应用把缓存批次清理和观测移到自己的缓存对象 `map.clear()` / `map.size`。仍需控制 Tigercat 进程全局缓存的仓外调用应保留这两个公共名字或固定旧版，独立 cache 无法操作包内 Map。                                                                                                      |
| `getMonthNames(locale)` :690、`getDayNames(locale,weekStartsOn=0)` :746，`packages/core/src/utils/date-utils.ts:690`                                     | month 为标题 fallback 活函数，day 为测试链。应用本地在有效 locale 用 `Intl.DateTimeFormat(locale,{month:'long'})` 格式化 `new Date(2020,i,1)`，或以 2021-08-01 为星期日格式化后 7 日的 `weekday:'long'`，按 N001 轮转并保留默认英文／非法 locale 回退。                                                                                                            |
| `isToday(d,now=new Date())` :788、`getDatePickerCalendarCellState(input)` :849，`packages/core/src/utils/date-utils.ts:788`                              | 仅测试链。前者用 `isSameDay(d,now)`。需要完整旧 cell state 的应用本地 `getDatePickerCalendarCellStateLocal(input)` 用 `formatDate`、`isSameDay`、本地午夜和首尾比较，保留 `isCurrentMonth`、`isDateDisabled` 回调及 `now=null` 禁止今日标记的原语义。                                                                                                              |
| `formatCalendarUnit(d,u,tz)` :915、`parseCalendarUnit(s,u)` :938，`packages/core/src/utils/date-utils.ts:915`                                            | 仅测试及零引用包装。单纯无时区日历日用 `formatDate(d,'yyyy-MM-dd')` 与 `toCalendarDate(s)`。需 week/quarter/year/datetime 的用应用本地 `formatCalendarUnitLocal(d,u,tz)`、`parseCalendarUnitLocal(s,u)`，沿用旧格式正则、ISO 周所属年、当地/时区年月日及可选偏移、无效入参。                                                                                       |
| `parseTypedDatePickerValue(s,format,range,locale)`，`packages/core/src/utils/datepicker-controller.ts:291`                                               | 仅测试。完整提交改 `resolveTypedDatePickerCommit(s,format,range,locale,bounds)` 并处理结果。需要未校验单边的旧形状则应用先 trim，空串返回 `null`，单值用 `parseDate`，范围用 `/\s+-\s+/` 分段并分别 `parseDate`，缺右侧为 `null`。                                                                                                                                 |
| `parseTypedTimePickerValue(s,format,seconds,range,labels)`，`packages/core/src/utils/timepicker-controller.ts:262`                                       | 活。完整提交用 `resolveTypedTimePickerCommit(s,constraints,range,labels)`，单边或需要无 constraints 的解析用本地 `parseTime(chunk,{periodLabels:labels})` 加 `formatTime`，保留 `/\s+-\s+/` 分段和 N001 的 `clampTimeRangeLocal`。                                                                                                                                 |
| `isHourOptionDisabled(h,c,period)` :360、`isMinuteOptionDisabled(m,c,draft)` :380，`packages/core/src/utils/timepicker-controller.ts:360`                | 都活。调用方已持有面板输入时从 `buildTimePickerColumns({instanceId,draft,constraints:c,labels,periodLabels})` 读对应 option `disabled`。需任意单值探测时用本地 `isHourOptionDisabledLocal(h,c,period)` 迭代其可映射的 24 小时、分钟和秒，`isMinuteOptionDisabledLocal(m,c,draft)` 迭代草稿或全部小时与秒，实质为每个候选都命中 N001 的 `isTimeSlotDisabledLocal`。 |
| `getTimePickerOptionAriaLabel(n,unit,locale,overrides)`，`packages/core/src/utils/timepicker-utils.ts:30`                                                | 仅测试。改为 `const labels=getTimePickerLabels(locale,overrides)` 与 `String(n).padStart(2,'0') + ' ' + labels[unit]`。继续断言 2 小时的 `02 Hour` 和自动聚焦 option 的真实 aria-label。                                                                                                                                                                           |

#### C12-F03 · 三个 SchemaForm 子路径导出在仓内没有调用

旧入口是 `@expcat/tigercat-core/schema-form`，若经用户决定后移除：`mergeSchemaFormConditions(schema, overlay)` 可改为同子路径 `collectSchemaFormConditions(schema, overlay)`。`fieldConditionOf(field)` 改为 `field.condition`。`schemaFormExtraClasses` 可用根入口 `classNames('tiger-schema-form__extra', getFieldMessageClasses('md', 'hint'))` 生成等值字符串。保留现有导出也可避免迁移。

只有用户认可破坏性迁移时，删除这三个对外名字及各自无内部用途的定义、更新公共基线与迁移说明。合计 3 个公开名、13 行定义及 3 条 barrel 项，gzip 变化未测。保留仍在生产内部使用的 `mergeSchemaFormValuesByPath` 与其他符号。

定位：`packages/core/src/utils/schema-form-utils.ts:64`、`packages/core/src/schema-form.ts:30`、`api-reports/public-api-baseline.json:5954`。

#### C13-F07 · 四组工具有 11 个 Core 根导出没有仓内生产引用

根入口 `@expcat/tigercat-core` 现可具名导入这些名字。移除将使仓外应用编译或运行失败，须先调查消费并由用户决定版本与迁移。没有证据证明外部无调用。

如获批收回这些根名字，先把仍需测试的规则转为保留入口或源码级测试。不动 77 个有跨文件生产引用的函数及 23 个文件内活函数。旧调用迁移如下：`seedColorPickerHsva(v)` → `parseColorToHsva(v)`。`parseColorInput(v,f,a)` → 先 `parseColorToHsva(v)`，非空再 `formatHsva(hsva,f,a)`，参数缺省沿原函数。`normalizeColorSwatchValue(v)` → `v.trim().toLowerCase()`。`getColorSwatchOptionKey(o)` → `${o.groupIndex}-${o.index}-${o.value}`。`hsvaToRgb(x)` → `{...hsvToRgb(x.h,x.s,x.v),a:Math.max(0,Math.min(1,x.a))}`。两个工具前后遍历可在应用内按 `defaultImageAnnotationTools` 和原 `indexOf`、模运算保留首项及空表回退 `select`。索引夹取按原规则 `count<=0 ? -1 : index>=0 && index<count ? index : 0`。3 个常量分别迁为应用本地 `'Enter a valid color.'`、`180`、`'This signature can’t be shown.'`，展示文案优先使用 locale。最多收回 11 个名字。不估算包字节。

定位：`packages/core/src/utils/index.ts:148,184–185,258`。

#### C14-F09 · 图片工具与类型有 16 个 Core 根导出退役候选

旧的 Core 根具名导入是真实发货契约。组件用法可迁移到相应框架入口。直接调用者按下述逐项迁移。先调查仓外并决定弃用期、目标版本及要移除的子集，由用户决定。

从实际仓外消费最少的一组开始弃用，迁移表如下。一组最多涉及上述 16 个名字。纯类型为 0 JS B，七个别名原本指向仍使用的 class，闭包或 tarball 的实际差异需单入口对照。按迁移表保留被替代行为的测试，然后才清理批准退役的导出。

定位：`packages/core/src/index.ts:12–13`。

| 旧 Core 根导入                                                                                                                                     | 升级做法                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `validateUploadFile`                                                                                                                               | 文件非空时调用 `validateFileSize(file,maxSize)`，超限时由应用构造 Error。要维持旧默认措辞可用 `formatBytes`。                                                                                                                                                                                                        |
| `readFileAsDataUrl`                                                                                                                                | 应用用 `FileReader.readAsDataURL` 及 load/error 路径，保留所需的 Promise 返回值与读取错误。                                                                                                                                                                                                                          |
| `isImageCompareInteractiveTarget`                                                                                                                  | 普通组件继续让 ImageCompare 自己判定手柄。写自定义 pointer 入口时，用自己的交互选择器与 `closest`，保留手柄内子节点的优先级。                                                                                                                                                                                        |
| `calculateTransform`                                                                                                                               | 如需要原 `translate(xpx, ypx) scale(s)` 格式，将该 CSS 字符串构造留在应用。                                                                                                                                                                                                                                          |
| `getPreviewNavState`                                                                                                                               | 正常列表长度用 `getLightboxNavState(currentIndex,total,false)`，保留非循环首末规则。若调用方传非列表长度，先规范化该输入。                                                                                                                                                                                           |
| `cropOutputSize`                                                                                                                                   | 需要原有几何时以 `normalizeRotation` 归一，四舍五入到最近 90°，第 1、3 象限交换宽高。`cropCanvas` 以自己的输出坐标约定工作，不能直接代替此宽高 helper。                                                                                                                                                              |
| `imageViewerBackdropClasses`、`imageViewerImgClasses`                                                                                              | 对应换成 `imagePreviewWrapperClasses`、`imagePreviewImgClasses`。                                                                                                                                                                                                                                                    |
| `imageViewerToolbarClasses`、`imageViewerToolbarBtnClasses`、`imageViewerNavBtnClasses`、`imageViewerCloseBtnClasses`、`imageViewerCounterClasses` | 对应换成 `imagePreviewToolbarClasses`、`imagePreviewToolbarBtnClasses`、`imagePreviewNavBtnClasses`、`imagePreviewCloseBtnClasses`、`imagePreviewCounterClasses`。                                                                                                                                                   |
| `ImagePreviewTrigger`                                                                                                                              | 如应用仍保存旧的两值配置，可在应用保留 `'click' \| 'hover'` 联合类型。当前 Image 分别用 `preview` 与 `zoomOnHover` 开关。                                                                                                                                                                                            |
| `ImageGroupProps`、`CropUploadProps`                                                                                                               | React 从 `@expcat/tigercat-react/ImageGroup` 和 `/CropUpload` 导入同名 props。Vue 从 `@expcat/tigercat-vue/ImageGroup` 导入 `VueImageGroupProps`，从 `/CropUpload` 导入 `CropUploadProps` 或 Vue 推断型 `VueCropUploadProps`。跨框架数据模型若只依赖旧的共同字段，保留该字段子集类型，并由框架各自绑定回调和 class。 |

LIGHTBOX_SWIPE_THRESHOLD 留给 O115 复用，不在候选中。

#### C15-F07 · FileManager 和 Upload 各有一个仅供现有测试调用的 Core 根导出

应用的旧 Core 根导入 `sliceBreadcrumbPath(path, index)` 可替换为 `path.slice(0, index)`。`getUploadButtonClasses(disabled)` 可替换为从同一根导出调用 `resolveButtonClasses({ variant: 'outline', size: 'sm', disabled })`。使用实际框架 Upload 的按钮继续走各端 Button。用户决定是否弃用和何时退役。

按调用方调查决定先弃用还是保留。正式退役后可删两个透传实现和专属测试的 3 个断言场景，实际导航与按钮样式仍由现有组件测试保护。保留 `path.slice` 的负端点和越界截取语义以及 `resolveButtonClasses` 的 disabled 编排。

定位：`packages/core/src/utils/file-manager-utils.ts:404–409`、`tests/core/file-manager-utils.spec.ts:382–389`、`packages/core/src/utils/upload-utils.ts:323–325`。

#### C16-F08 · 弹层辅助函数

只收 5 个零调用值。`drawerResizeAxis` 对物理 top/bottom 返回 height、left/right 返回 width，逻辑边先经过 `resolveDrawerPlacement`。`isModalSheetSwipeCloseGesture(g)` 改为 `g?.direction === "down"`。`sheetDragTransform` 在应用按轴用带 sign 的 `clampSheetDragDistance(distance)` 组装原 translate3d。`getPopconfirmCancelButtonClasses`、`getPopconfirmOkButtonClasses` 改用 sm/outline 取消和 sm/primary + danger 确认按钮，依赖精确字符串的应用先自管 class。其余 9 个同文件使用的值保留，`subscribeDrawerLayers` 另有层栈订阅用途，也保留。

定位：`packages/core/src/index.ts:12`、`packages/core/src/utils/index.ts:37,216`、`packages/core/src/utils/styles/index.ts:83–94,128`。

#### C17-F04 · 收敛旧 ContextMenu 定位锚点的四个 Core 根导出

撤去 `@expcat/tigercat-core` 根导出 `CONTEXT_MENU_POINT_SIZE`、`getContextMenuPointStyle`、`getContextMenuPointFromEvent`、`getContextMenuPointFromElement`，需用户决定后实施。

旧 `getContextMenuPointFromEvent(event)` 换 `getContextMenuOpenPoint(event, null)`，旧 `getContextMenuPointFromElement(el)` 换 `getContextMenuOpenPoint(null, el)`，调用前仍验证参数存在。删除旧 CSS helper 与尺寸常量，把两个坐标读取留作私有或就地读取。支持虚拟参考的消费方用 `createContextMenuVirtualReference(point, contextElement)`，它不产生节点或 CSS。需要原来的 DOM 锚点需自留 fixed、`left/top`、1 px 宽高、0 px margin/padding/border 与 `pointer-events: none`，并用本地的 `1` 替换常量。虚拟参考不能保留实体盒尺寸及祖先 transform 对 fixed 元素的作用。

定位：`tests/core/context-menu-utils.spec.ts:8,15–17,40,56,62,66–67`、`packages/core/src/utils/context-menu-utils.ts:66–83,140–185`、`packages/react/src/components/ContextMenu.tsx:420–426,476–490`。

#### C18-F08 · Menu 样式片段

只收 menuBaseClasses、menuLightThemeClasses、menuDarkThemeClasses、menuCollapsedClasses。迁移到 `getMenuClasses(mode, theme, collapsed)`。只消费某片段或依赖顺序的应用将 3.0.3 对应 class 抽成自己的常量。其余 13 个仅定义文件内使用的片段继续公开。

定位：`packages/core/src/utils/menu-utils.ts:22–179,198–292`、`api-reports/public-api-baseline.json:3429–3458,4918–4926`。

#### C18-F09 · 撤去 NavigationMenu 的三个未供组件使用的 Core 根工具

为撤去 `shouldSkipNavigationMenuOpenDelay`、`initNavigationMenuRovingTabIndex` 与 `isNavigationMenuBarItem` 的 Core 根导出，执行前由用户决定。

从根 import 迁出三名。旧 `shouldSkipNavigationMenuOpenDelay(last, now, duration)` 可本地写 `last > 0 && now - last < duration`，保留调用方输入的时钟。`initNavigationMenuRovingTabIndex(root)` 可先用保留的 `getNavigationMenuBarItems(root)` 取有效项，优先选首个 tabindex 为 0 的元素，其次取首项，给它设 0、其余设 −1，再返回该元素或 null。旧 `isNavigationMenuBarItem(el)` 改 `el.hasAttribute(NAVIGATION_MENU_BAR_ITEM_ATTR)`。组件的受控停靠状态不能代替仓外代码对任意 DOM 的就地初始化及返回项。依赖这个副作用的应用先替换调用，再删除 import 并升级。

定位：`packages/core/src/utils/navigation-menu-utils.ts:117–125,151–159`、`tests/core/navigation-menu-utils.spec.ts:63–65`。

#### C18-F10 · 收窄 typeahead 两个只供测试直接调用的 Core 根导出

为停止公开 `isTypeaheadHighlight` 和 `typeaheadShortcutColumn`，执行前由用户决定。

旧 `isTypeaheadHighlight(label, query)` 可本地先令 `needle = query.trim().toLocaleLowerCase()`，再求 `Boolean(needle) && label.trim().toLocaleLowerCase().startsWith(needle)`。旧 `typeaheadShortcutColumn(shortcut)` 可用 `shortcut?.trim() || null`。组件的缓冲匹配消费方继续用 `createTypeaheadHighlight`。它有超时、循环起点与跳过禁用项，不能直接替代无状态前缀判定。定制应用先替换两种调用和空结果处理，再去除旧 import 并升级。保留当前 matcher、dom marker 和已公开的匹配结果类型。

定位：`packages/core/src/utils/typeahead-highlight.ts:43–53`、`tests/core/w9-t07.spec.ts:96–97`、`api-reports/public-api-baseline.json:3109,5514`。

#### C19-F16 · 七个无仓内生产消费者的导航辅助函数仍从 Core 根发货

以下旧调用都先从 `@expcat/tigercat-core` 具名导入，B00 根 ESM 与公开 API 基线均有对应名称。迁移后先替换消费端导入与行为测试，再在获准的破坏性版本收回对应导出。执行前由用户决定每个名称的去留。

先按下表迁移旧调用，再仅收回用户批准的根导出，预计收回 1–7 个符号。原签名直接替换有语义差异时，消费端先做兼容并保留现有行为验证。

定位：`tests/core/w9-t07.spec.ts:77`、`tests/core/pagination-utils.spec.ts:76–77`、`packages/react/src/components/Collapse.tsx:67`。

| 旧调用                                                     | 替代调用与迁移                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `togglePanelKey(key, keys, accordion)`                     | 采用 `collapseLevelKeys(keys, key, accordion)`，参数次序改变。正常单键 accordion 等价。若调用方传多键且关闭活动项，旧 helper 保留其他键。需要该行为时，用 `isPanelActive(key, keys)` 加 `keys.filter(k => String(k) !== String(key))` 在应用层保留旧分支，其余分支走 `collapseLevelKeys`。 |
| `getNextAccordionHeaderIndex(headers, currentKey, action)` | 先求 `headers.findIndex(h => !h.disabled && h.key === currentKey)`，再调用 `getCollapseHeaderTarget(headers, index, action)`。保留空集合、禁用跳过、缺键时首个可用项和环绕。                                                                                                               |
| `getInitialCollapseContentStyle(expanded)`                 | 需要公开的初始值时内联 `{ maxHeight: expanded ? 'none' : '0px', opacity: expanded ? '1' : '0' }`。                                                                                                                                                                                         |
| `createCollapseTransitionController(el, options)`          | 组件用户让 `CollapsePanel` 负责显示/卸载。依赖原 DOM 动画的用户先在应用迁入 3.0.3 的控制器，保留 MIT 许可、`update`、`dispose`、观察、帧取消与 reduced motion，再迁离旧导入。当前组件的卸载行为无法保留该独立动画语义，控制器需要单独迁移窗口。                                            |
| `nextTabOrder(keys, from, to)`                             | 在调用端复制数组，用 `String` 匹配起止位置，缺项或同索引返回副本，否则以 `splice` 移除并插到原目标索引。依赖同文数字/字符串等价的消费者保留 `String` 比较。                                                                                                                                |
| `defaultTotalText(total, range)`                           | 用 `formatPaginationTotal(getPaginationLabels().totalText, total, range)`，替换两个导入，保留默认语言与格式化。                                                                                                                                                                            |
| `formatPaginationLiveText(template, current, total)`       | 仅标准 `{current}`/`{total}` 且允许本地化时，用 `formatPaginationPageIndicator(template, current, total)`。旧 `{page}` 别名、重复占位与原 `String` 数字显示需要在调用端原样替换三类占位，再迁入新格式。                                                                                    |

#### C20-F09 · 六个无仓内生产调用的滚动辅助函数从 Core 根发货

六个旧调用都从 `@expcat/tigercat-core` 具名导入。迁移后才能收回用户逐名批准的导出。

消费方先按下表换导入并跑等价断言。用户批准后再在破坏性版本移除对应根导出与仅为旧 API 存在的实现，最多收回 6 个名称。

| 旧调用                                                             | 替代调用与迁移                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `findActiveAnchor(links, container, bounds = 5, targetOffset = 0)` | 有浏览器时用 `findActiveAnchorAtOffsetLine(links, topForHref, getContainerScrollTop(container) + targetOffset + bounds)`，`topForHref` 用 `getAnchorTargetElement(href)` 后取 `getElementOffsetTop(element, container)`，缺元素给 null。无浏览器保留 `links[0] ?? ''`。观察器的最近距离策略会提前选中后一个标题，依赖最后越线时沿用本替代。 |
| `getScrollSpyTargetHrefs(items)`                                   | 用 `getEnabledScrollSpyItems(items).map(item => item.href)`，保持递归、禁用和空 href 过滤顺序。                                                                                                                                                                                                                                             |
| `getScrollSpyItemByHref(items, href)`                              | 用 `flattenScrollSpyItems(items).find(item => item.href === href)`，保持首匹配、depth 和允许查到禁用项。                                                                                                                                                                                                                                    |
| `resolveSectionActiveHref(controlled, detected)`                   | 调用处使用 `controlled == null \|\| controlled === '' ? detected : controlled`，保留非空控制值优先与空字符串回退。                                                                                                                                                                                                                          |
| `scrollAreaHasFocusable(root)`                                     | 需要旧匹配时使命中 `root?.querySelector('a[href],button,input,select,textarea,iframe,[tabindex]:not([tabindex="-1"])') != null`，保留 iframe 与该函数的简化匹配语义。                                                                                                                                                                       |
| `resolveScrollSpySectionModel(options)`                            | 换成同形 `createSectionScrollModel(options)`，保留三个字段、容器和 reduced motion 求值。                                                                                                                                                                                                                                                    |

#### C21-F09 · 25 个缺少仓内跨文件生产调用的 Carousel 与 Marquee 名称从 Core 根发货

移除下表现有的 Core 根具名导出需由用户决定。Carousel/Marquee 组件、props、事件和子路径无需改动。

先发布迁移说明并让消费者替换根导入，再按用户选定的破坏性版本移除 25 个公开名。仍供同文件使用的声明保留。把原 helper 层的测试改验证保留的公开行为，确认覆盖后再移除。需要兼容精确字符串、边界或旧克隆索引的消费者按表迁移。

定位：`packages/core/src/index.ts:12`、`packages/core/src/utils/index.ts:37`、`packages/core/src/utils/styles/index.ts:103,111`。

每行的旧名目前均可从 `@expcat/tigercat-core` 具名导入。

| 旧名或旧调用                                           | 迁移表达式                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `import type { CarouselVisibilityDocument }`           | 用 `NonNullable<ReturnType<NonNullable<CarouselAutoplayControllerOptions['getDocument']>>>` 取得同一回调文档形状。                                                                                                                                                                                                                                                                                                                                                               |
| `getCarouselDisplayIndex(index, n, looping)`           | 旧克隆布局先取 `clamped = clampSlideIndex(index, n)`，再取 `looping ? clamped + 1 : clamped`。                                                                                                                                                                                                                                                                                                                                                                                   |
| `resolveCarouselLoopSnap(display, n)`                  | 旧克隆布局用 `n <= 1 ? null : display === 0 ? n : display === n + 1 ? 1 : null`。                                                                                                                                                                                                                                                                                                                                                                                                |
| `getCarouselLoopTarget(from, to, n, looping)`          | 真实节点轨道改用 `resolveCarouselWindowTransition({ from, to, count: n, looping, source: 'step' })` 的 `base`、`toOffset`。若保留旧克隆轨道，取 `a = clampSlideIndex(from, n)`、`b = clampSlideIndex(to, n)`，再取 `wrapNext = looping && a === n - 1 && b === 0`、`wrapPrev = looping && a === 0 && b === n - 1`。返回 `{ logicalIndex: wrapNext ? 0 : b, displayIndex: !looping ? b : wrapNext ? n + 1 : wrapPrev ? 0 : b + 1, needsSnap: Boolean(wrapNext \|\| wrapPrev) }`。 |
| `getScrollTransform(display, dir)`                     | 取 `offset = (Number.isFinite(display) ? display : 0) * 100`，再取 `(isCarouselRtl(dir) ? 'translateX(' : 'translateX(-') + offset + '%)'`，以保持 CSS 字符串。只用标准轨道样式的调用改用 `getCarouselAxisTransform(display, 'horizontal', 1, dir)`。                                                                                                                                                                                                                            |
| `getCarouselTouchPoint(touches)`                       | 取 `p = getGestureTouchPoint(touches)`，返回 `p ? { x: p.x, y: p.y } : null`。                                                                                                                                                                                                                                                                                                                                                                                                   |
| `isCarouselHorizontalLock(start, current)`             | 改为 `isCarouselAxisLock(start, current, 'horizontal')`。                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `resolveCarouselTabKeyboardNavigation(key, axis, dir)` | 改为 `resolveCarouselKeyboardNavigation(key, dir, axis)`。                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `getCarouselDotsOrientation(position)`                 | 用 `position === 'left' \|\| position === 'right' ? 'vertical' : 'horizontal'` 生成原方向。                                                                                                                                                                                                                                                                                                                                                                                      |
| `getCarouselCloneAttributes()`                         | 仍自管旧克隆的轨道用 `{ 'data-tiger-carousel-clone': '', 'aria-hidden': true, inert: true } as const`。                                                                                                                                                                                                                                                                                                                                                                          |
| `MARQUEE_DURATION_VAR`                                 | 样式索引改用 `'--tiger-marquee-duration'`。                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `MARQUEE_COPIES_VAR`                                   | 副本数 CSS 变量改用 `'--tiger-marquee-copies'`。                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `MARQUEE_GAP_VAR`                                      | 间距样式索引改用 `'--tiger-marquee-gap'`。                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `MARQUEE_INLINE_SIGN_VAR`                              | 水平方向 CSS 变量改用 `'--tiger-marquee-inline-sign'`。                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `MARQUEE_COPY_INDEX_VAR`                               | 单份克隆的 CSS 变量改用 `'--tiger-marquee-copy-index'`。                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `marqueePauseHoverClasses`                             | 精确类片段用 `'tiger-marquee-pause-hover'`。                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `marqueePauseFocusClasses`                             | 精确类片段用 `'tiger-marquee-pause-focus'`。                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `marqueeReverseClasses`                                | 精确类片段用 `'tiger-marquee-reverse'`。                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `marqueeStaticClasses`                                 | 精确类片段用 `'tiger-marquee-static'`。                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `marqueeCloneClasses`                                  | 精确类片段用 `'tiger-marquee-clone'`。                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `isMarqueeVertical(dir)`                               | 取 `d = resolveMarqueeDirection(dir)`，判断 `d === 'up' \|\| d === 'down'`。                                                                                                                                                                                                                                                                                                                                                                                                     |
| `isMarqueeReverse(dir)`                                | 取 `d = resolveMarqueeDirection(dir)`，判断 `d === 'end' \|\| d === 'down'`。                                                                                                                                                                                                                                                                                                                                                                                                    |
| `resolveMarqueeDuration(duration)`                     | 用 `getMarqueeTrackStyle({ duration })['--tiger-marquee-duration']` 保留缺省与非法数值回退。                                                                                                                                                                                                                                                                                                                                                                                     |
| `resolveMarqueeGap(gap)`                               | 用 `getMarqueeTrackStyle({ gap })['--tiger-marquee-gap']` 保留长度格式与回退。                                                                                                                                                                                                                                                                                                                                                                                                   |
| `shouldLoopMarquee(repeat)`                            | 用 `resolveMarqueeRepeat(repeat) >= 2` 保留默认和上下限。                                                                                                                                                                                                                                                                                                                                                                                                                        |

getScrollTransform 是 `docs/MIGRATION.md:313` 和 `CHANGELOG.md:222` 中的 RTL 位移参照。批准迁移时同步替换现行迁移说明。

#### C22-F08 · 反馈辅助函数与类型

只收下表 20 个文件外仅测试的名字。59 个仅定义文件内使用的值和类型全部保留，其中 LoadingBarProps、MessageProps、NotificationProps、NotificationActionContext、NotificationAction 有明确组件文档消费。

定位：`packages/core/src/index.ts:12`、`packages/core/src/utils/helpers/index.ts:24`、`packages/core/src/utils/index.ts:352`。

| 旧 Core 名字                         | 迁移表达式或调用                                                                                                                                                                                                                                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DEFAULT_LOADING_BAR_ARIA_LABEL`     | `getLoadingBarNoticeText('loading')`，无 locale 时得到相同缺省文本。                                                                                                                                                                                                                                         |
| `LOADING_BAR_START_PERCENTAGE`       | 本地 `const startPercentage = 8`。若跟随 Controller 行为，浏览器中 `controller.start()` 后读 `controller.getState().percentage`。                                                                                                                                                                            |
| `LOADING_BAR_MAX_TRICKLE_PERCENTAGE` | 本地 `const trickleMax = 94`。                                                                                                                                                                                                                                                                               |
| `LOADING_BAR_TRICKLE_INTERVAL_MS`    | 本地 `const trickleIntervalMs = 200`，测试可直接验状态更新。                                                                                                                                                                                                                                                 |
| `LOADING_BAR_FINISH_HIDE_DELAY_MS`   | 本地 `const finishHideDelayMs = 300`。组件测试可等待宿主消失来断言实际结束。                                                                                                                                                                                                                                 |
| `loadingBarContainerBaseClasses`     | `getLoadingBarContainerClasses()`。                                                                                                                                                                                                                                                                          |
| `createInitialLoadingBarState`       | `createLoadingBarController().getState()`。                                                                                                                                                                                                                                                                  |
| `clampLoadingBarPercentage`          | `clamp(p)`。需要整数 ARIA 值的调用改用 `getLoadingBarProgressValue(p)`。                                                                                                                                                                                                                                     |
| `resolveLoadingBarColor`             | 对类型内的输入用 `color ?? 'primary'`。接收外部数据时用 `['primary', 'success', 'warning', 'danger', 'info'].includes(color ?? '') ? color : 'primary'`。                                                                                                                                                    |
| `resolveLoadingBarHeight`            | `typeof height === 'number' && Number.isFinite(height) && height > 0 ? height : 2`。                                                                                                                                                                                                                         |
| `resolveLoadingBarFillColor`         | `status === 'error' ? 'danger' : (color ?? 'primary')`，外部颜色先按上行校验。                                                                                                                                                                                                                               |
| `resolveLoadingBarAriaLabel`         | `getLoadingLabel(locale, ariaLabel?.trim())`。                                                                                                                                                                                                                                                               |
| `getLoadingBarColorClasses`          | 进度填充用 `getLoadingBarFillClasses('loading', color)`，它同时带基础 class。只需要颜色 class 时应用维护 `bg-[color:var(--tiger-primary)]` 等对应的色表，danger 用 `--tiger-error`。                                                                                                                         |
| `nextLoadingBarTricklePercentage`    | 常规进度用 `createLoadingBarController()` 的自身 trickle。需保留精确手算时，设 `p = clamp(current)`、`s = Number.isFinite(sample) ? Math.max(0, Math.min(1, sample)) : 0.5`，然后 `p >= 94 ? 94 : Math.min(94, p + Math.max(0.5, (94 - p) * 0.08 * (0.4 + s)))`，`sample = random()` 仅在 p 小于 94 时求值。 |
| `resolveLoadingBarMountTarget`       | `resolveImperativeMountTarget(container)`。                                                                                                                                                                                                                                                                  |
| `formatProgressPercent`              | `new Intl.NumberFormat(locales, { style: 'percent', maximumFractionDigits: 0 }).format(clamp(p) / 100)`。                                                                                                                                                                                                    |
| `clampPercentage`                    | `clamp(p)`。                                                                                                                                                                                                                                                                                                 |
| `skeletonBaseClasses`                | `getSkeletonClasses('text', 'none', 'circle', { omitWidth: true, omitHeight: true })`。                                                                                                                                                                                                                      |
| `skeletonAnimationClasses`           | 标准骨架用 `getSkeletonClasses(variant, animation)`。只取动画类时 `({ pulse: 'tiger-motion-aware tiger-skeleton-pulse', wave: 'tiger-motion-aware tiger-skeleton-wave', none: '' })[animation]`。                                                                                                            |
| `skeletonVariantSizeClasses`         | 用 `getSkeletonClasses(variant, 'none')` 获取骨架及默认几何 class。直接读取原尺寸记录的调用把宽高放在本地尺寸表再按 `sizes[variant]` 取值。                                                                                                                                                                  |

#### C23-F16 · Tree 与虚拟滚动

19 个文件外仅测试、4 个零引用中，保留 TreeSelect 依赖的规范迁移目标 getTreeVirtualAlignScrollTop，余 22 名进入候选。12 个仅在定义文件内使用的名字保留。公开 TreeProps 由文档生成器读取。

定位：`packages/core/src/utils/index.ts:43–44,186,251`、`packages/core/src/types/index.ts:70,142,189`、`packages/core/src/index.ts:12–13`。

文件外仅测试。表中的不带旧名的表达式可替换外部导入，源码中的内部消费可用原叶文件局部定义。

| 旧名与定义位置                                                         | 文件外实际引用                                                                         | 迁移表达式与归宿                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tree-controller.ts:213 shouldLoadTreeNode`                            | `tests/core/tree-controller.spec.ts:194`                                               | 先 `id = treeKeyId(node.key)`，再用 `gateBranchLoad({ isLeaf: node.isLeaf, hasChildren: nodeHasChildren(node), hasLoadData, loaded: loadedIds.has(id), loading: loadingIds.has(id) }) === 'load'`。旧函数对 disabled 不设门禁，等价调用不传 disabled。                                  |
| `tree-utils.ts:495 getLeafKeys(tree)`                                  | `tests/core/tree-utils.spec.ts:227`                                                    | 应用本地 `const leafKeys = (nodes: TreeNode[]): TreeNodeKey[] => nodes.flatMap(n => n.isLeaf === true \|\| !n.children?.length ? [n.key] : leafKeys(n.children))`。                                                                                                                     |
| `tree-utils.ts:543 getDescendantKeys(node, options)`                   | 同文件 :232,238                                                                        | 应用本地 `const descKeys = (n: TreeNode, skip: boolean): TreeNodeKey[] => (n.children ?? []).flatMap(c => skip && c.disabled ? [] : [c.key, ...descKeys(c, skip)])`，以 `options?.skipDisabled === true` 调用。disabled 会跳过整个子树。                                                |
| `tree-utils.ts:707 getCheckedKeysByStrategy(state, tree, strategy)`    | 同文件 :288–314                                                                        | `resolveOutwardCheckedKeys(state, tree, strategy, false)`。原函数继续在叶文件被调用。                                                                                                                                                                                                   |
| `tree-utils.ts:802 checkedSetsFromState(state)`                        | 同文件 :364                                                                            | `({ checkedSet: new Set(state.checked), halfCheckedSet: new Set(state.halfChecked) })`。                                                                                                                                                                                                |
| `tree-utils.ts:812 getTreeVirtualAlignScrollTop(top, i, px, viewport)` | `tests/core/tree-select-utils.spec.ts:140–141` 经 `getTreeSelectVirtualAlignScrollTop` | 保留规范根供 D001 迁入与本文件 `alignTreeVirtualScroll` 使用。纯计算可用 `i < 0 \|\| px <= 0 \|\| viewport <= 0 ? top : scrollTopForVirtualAlign({ scrollTop: top, viewport, offset: i * px, size: px, align: 'auto' })`。                                                              |
| `tree-utils.ts:289 TreeKeyboardContext`                                | `tests/core/tree-utils.spec.ts:457`                                                    | `type TreeKeyboardContext = Parameters<typeof getTreeKeyboardAction>[0]`，叶文件保持参数类型。                                                                                                                                                                                          |
| `tree-utils.ts:374 treeNodeWrapperClasses`                             | 同文件 :67                                                                             | 本地 `'select-none'`。                                                                                                                                                                                                                                                                  |
| `tree-utils.ts:376 treeNodeContentClasses`                             | 同文件 :68–69                                                                          | 本地 `'flex items-center px-2 py-1.5 rounded tiger-motion-aware transition-colors duration-200 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tiger-focus-ring)]'`。Tree 行继续由 `getTreeNodeClasses` 组装。 |
| `tree-utils.ts:379 treeNodeHoverClasses`                               | 同文件 :70,99–101,113,118                                                              | 本地 `'hover:bg-[var(--tiger-tree-node-hover,var(--tiger-outline-bg-hover))]'`。组件用 `getTreeNodeClasses`。                                                                                                                                                                           |
| `tree-utils.ts:382 treeNodeSelectedClasses`                            | 同文件 :71,115                                                                         | 本地 `'bg-[color-mix(in_srgb,var(--tiger-primary)_10%,transparent)] text-[var(--tiger-primary)]'`。组件用 `getTreeNodeClasses`。                                                                                                                                                        |
| `tree-utils.ts:387 treeNodeDisabledClasses`                            | 同文件 :72,117                                                                         | 本地 `'opacity-50 cursor-not-allowed'`。组件用 `getTreeNodeClasses`。                                                                                                                                                                                                                   |
| `tree-utils.ts:391 treeNodeExpandIconClasses`                          | 同文件 :74                                                                             | 本地 `'inline-flex items-center justify-center w-6 h-6 min-w-6 min-h-6 p-0 border-0 bg-transparent text-current tiger-motion-aware transition-transform duration-200 motion-reduce:transition-none'`。完整两态样式用 `getTreeNodeExpandIconClasses(expanded)`。                         |
| `tree-utils.ts:394 treeNodeExpandIconExpandedClasses`                  | 同文件 :75,125                                                                         | 本地 `'rotate-90'`，或用 `getTreeNodeExpandIconClasses(true)` 取得完整样式。                                                                                                                                                                                                            |
| `tree-utils.ts:398 treeNodeCheckboxClasses`                            | 同文件 :76                                                                             | 本地 `'me-2 shrink-0'`。                                                                                                                                                                                                                                                                |
| `tree-utils.ts:406 treeNodeChildrenClasses`                            | 同文件 :79,85                                                                          | 本地 `'ms-6'`。                                                                                                                                                                                                                                                                         |
| `tree-utils.ts:412 treeLineClasses`                                    | 同文件 :83–84,108–109                                                                  | 本地 `'border-s border-[var(--tiger-border)]'` 或用 `getTreeIndentSlotClasses(slot)` 取得完整分支样式。                                                                                                                                                                                 |
| `virtual-list-utils.ts:193 exclusiveRangeToInclusive(range)`           | `tests/core/virtual-list-strategies.spec.ts:19`                                        | `({ startIndex: range.start, endIndex: range.end - 1, offsetTop: range.offsetTop, totalHeight: range.totalHeight })`，内部仍为 :214,290 服务，保留空区间 endIndex 为 -1。                                                                                                               |
| `infinite-scroll-utils.ts:9 infiniteScrollContainerClasses`            | `tests/core/infinite-scroll-utils.spec.ts:115`                                         | `getInfiniteScrollContainerClasses('vertical')` 或本地 `'tiger-infinite-scroll relative overflow-auto'`，内部基础样式继续存在。                                                                                                                                                         |

零引用。没有仓内直接读取，也没有通过发布文档生产使用。

| 旧名与定义位置                                                                          | 迁移表达式                                                                                                             |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `tree-controller.ts:58 resolveTreeKeyList(keys)`                                        | `({ controlled: keys !== undefined, keys: keys ?? EMPTY_TREE_KEYS })`。复用 Core 的 `EMPTY_TREE_KEYS` 保留共享空数组。 |
| `tree-controller.ts:161 resolveDisplayedExpandedKeys({ expandedKeys, autoExpandKeys })` | `uniqueTreeKeys([...expandedKeys, ...autoExpandKeys])`，保留 typed key 去重顺序。                                      |
| `tree-utils.ts:50 treeExpandedStateFromKeys(keys)`                                      | `Object.fromEntries(Array.from(keys, key => [treeKeyId(key), true])) as TreeExpandedState`。                           |
| `tree-utils.ts:56 treeExpandedKeysFromState(state)`                                     | `Object.keys(state).filter(key => state[key])`。旧结果是已编码字符串，回迁不解码。                                     |

#### C24-F12 · 十一个无仓内生产消费者的公开表格名称可作为回收候选

旧版以具名导入访问以下 10 个 Core 根名称，另一个经 `@expcat/tigercat-core/utils/table-export`。移除会使既有导入和类型检查失败，不能无兼容层保留。先审计真实下游并按下列等价表达式迁移，再由用户决定候选及版本。

11 个候选包括 10 个根名称和 1 个 CSV 子路径名称。原 6 个根旧值迁移表达式分别为：`tableContainerClasses` → `'relative w-full overflow-auto'`。`tableResponsiveTableClasses` → `'max-sm:min-w-max'`。`tableResponsiveCardListClasses` → `'hidden max-sm:grid max-sm:gap-3 max-sm:p-3'`。`TABLE_STICKY_HEADER_Z_INDEX` → `20`。`getTableResponsiveCardListClasses(bp)` → `({sm:'hidden max-sm:grid max-sm:gap-3 max-sm:p-3',md:'hidden max-md:grid max-md:gap-3 max-md:p-3',lg:'hidden max-lg:grid max-lg:gap-3 max-lg:p-3'})[bp === undefined ? 'sm' : bp]`。`resolveTableRecordKey(record, sourceIndex, rowKey, getRowKey)` → `resolveTableRowKeys([record], rowKey === undefined ? 'id' : rowKey, getRowKey, sourceIndex)[0]!`。CSV 子路径 `tableExportButtonClasses` → 应用常量 `'inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-[var(--tiger-radius-md)] border border-[var(--tiger-border)] text-[var(--tiger-text)] bg-[var(--tiger-surface)] hover:bg-[var(--tiger-surface-muted)] transition-colors'`。另 4 个旧调用迁移为下列应用内表达式：`reorderTableColumnsByKey(columns, fromKey, toKey)` → `moveColumns(columns, fromKey, toKey)`。`reorderTableRowsByKey(data, fromKey, toKey, getKey)` → `moveRows(data, fromKey, toKey, getKey)`。`getRowKey(record, rowKey, index)` → `rowKeyOf(record, rowKey, index)`。`createTableRowKeyCache(rowKey)` → `makeCache(rowKey)`：

定位：`packages/core/src/utils/table-utils.ts:28,43–45,65–69,128–130,596`、`packages/core/src/utils/table-controller.ts:181–223`、`packages/core/src/utils/table-utils.ts:1233–1288`。

```js
import {
  readTableRowKeyValue,
  allocateTableFallbackRowKey,
  resolveTableRowKeys
} from '@expcat/tigercat-core'

const moveColumns = (columns, fromKey, toKey) => {
  if (fromKey === toKey) return columns
  const next = [...columns]
  const from = next.findIndex((column) => column.key === fromKey)
  const to = next.findIndex((column) => column.key === toKey)
  if (from < 0 || to < 0) return columns
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}
const moveRows = (data, fromKey, toKey, getKey) => {
  if (fromKey === toKey) return data
  const keys = data.map((record, index) => getKey(record, index))
  const from = keys.indexOf(fromKey)
  const to = keys.indexOf(toKey)
  if (from < 0 || to < 0) return data
  const next = [...data]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}
const rowKeyOf = (record, rowKey, index) =>
  readTableRowKeyValue(typeof rowKey === 'function' ? rowKey(record) : record[rowKey]) ??
  allocateTableFallbackRowKey(index, new Set())
const makeCache = (rowKey) => {
  const cache = new WeakMap()
  return {
    get(record, index) {
      const isObject = typeof record === 'object' && record !== null
      if (isObject && cache.has(record)) return cache.get(record)
      const raw = typeof rowKey === 'function' ? rowKey(record) : record[rowKey]
      const key = readTableRowKeyValue(raw)
      if (key === undefined) return allocateTableFallbackRowKey(index, new Set())
      if (isObject) cache.set(record, key)
      return key
    },
    getMany(records, indexOffset = 0) {
      return resolveTableRowKeys(records, rowKey, undefined, indexOffset)
    }
  }
}
```

保留文件内被生产路径使用的值、类型和所有未获批名称。按批准名单计算净差。

#### C25-F11 · Core 再导出 26 个无仓内生产路径消费的回收候选

22 个来自 VirtualTable 工具、2 个来自 exchange 工具，原来从 Core 根导入。2 个从 `@expcat/tigercat-core/utils/data-export` 导入。移除会使 JS 具名导入和 API 提取失败。先核实仓外用户，依下列迁移表达式逐个批准。保留只在定义文件内使用的名称。基线只登记。

先迁移现有根调用与子路径调用，按获批名字收回公开出口。26 个候选的替代表达式如下。使用 Core 保留出口的调用保持同一 TS/JS 输入。常量如消费方扫描 Tailwind classes，请在应用自己的文件里声明完整字面量。

定位：`packages/core/src/index.ts:12`、`packages/core/src/utils/index.ts:248,289,346–347`、`packages/core/package.json:113–116`。

| 旧具名导出                                                               | 等价迁移表达式或调用                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `exportData(cols, rows, fmt, opt)`                                       | 按 fmt 调留在同子路径的 `exportDataToXlsx(cols, rows, opt)`、`exportDataToCsv(cols, rows, opt)`、`exportDataToMarkdown(cols, rows, opt)`。动态输入在未知 fmt 分支保持抛出 `new Error('Unknown export format: ' + String(fmt))`，如需要同时保留 devWarn。 |
| `DATA_EXPORT_FORMATS`                                                    | `const formats: readonly DataExportFormat[] = ['xlsx', 'markdown', 'csv']`，保留旧枚举顺序。                                                                                                                                                             |
| `printExchangeTokens`                                                    | `const printTokens: PrintExchangeTokens = { marginMm: 16, pageBreak: 'auto' }`，保留对象身份和可写属性类型。                                                                                                                                             |
| `createExportStream(rows, { chunkSize })`                                | 用下方 `chunks(rows, chunkSize)` 保留迭代器、尾块与非法大小报错。                                                                                                                                                                                        |
| `resolveVirtualTableWidth(width)`                                        | `typeof width === 'number' && Number.isFinite(width) && width > 0 ? width : 'auto'`。若需开发诊断，在非空且不等于 `'auto'` 的字符串沿用 `devWarn('VirtualTable.width', ...)`。                                                                           |
| `scrollTopToRevealVirtualTableRow(input)`                                | 用下方 `revealScrollTop(input)`，保留 sticky header 下方的可见带。                                                                                                                                                                                       |
| `resolveVirtualTableRowIdentities(rows, rowKey, getRowKey)`              | `const used = new Set<string>(); rows.map((row, i) => resolveVirtualTableRowIdentity(row, i, getRowKey ?? rowKey, used))`，保留原共享集合。                                                                                                              |
| `nextEnabledRowIndex(count, from, isDisabled)`                           | 用下方 `firstEnabled(count, from, isDisabled)`，环绕并回退起点。                                                                                                                                                                                         |
| `getVirtualRowKey(row, i, rowKey)`                                       | `resolveVirtualTableRowIdentity(row, i, rowKey).domKey`。                                                                                                                                                                                                |
| `resolveVirtualTableSelectedKeys(value)`                                 | `Array.isArray(value) ? value : []`，在 `value !== undefined && !Array.isArray(value)` 时可继续发原开发诊断。                                                                                                                                            |
| `getNextVirtualTableSelection({ type, selectedKeys, key })`              | `type === 'radio' ? [key] : getNextTableSelectAllKeys(selectedKeys, [key], !selectedKeys.some(item => tableRowKeyId(item) === tableRowKeyId(key)))`。                                                                                                    |
| `getVirtualTableContainerClasses(bordered, className)`                   | `[virtualTableContainerClasses, bordered && virtualTableBorderedClasses, className].filter(Boolean).join(' ')`。                                                                                                                                         |
| `getVirtualTableRowClasses(i, striped, selected)`                        | `[virtualTableRowClasses, virtualTableRowHoverClasses, striped && i % 2 === 1 && virtualTableRowStripedClasses, selected && virtualTableRowSelectedClasses].filter(Boolean).join(' ')`。                                                                 |
| `getVirtualTableFixedCellStyle(key, info, kind = 'body')`                | 用下方 `legacyStickyStyle(key, info, kind)`，保留两侧出现同名时 start 优先。                                                                                                                                                                             |
| `getVirtualTableFixedCellClasses(o)`                                     | `getTableFixedCellClasses({ ...o, view:'virtual-table', stripedActive:o.striped && o.rowIndex % 2 === 1, hoverable:o.hoverable ?? true, selectedClassName:virtualTableFixedCellSelectedClasses })`。                                                     |
| `getVirtualTableFixedHeaderCellClasses(column, fixedInfo, stickyHeader)` | `getTableFixedHeaderCellClasses({ view:'virtual-table', column, fixedInfo, stickyHeader })`。                                                                                                                                                            |
| `getVirtualTableFixedColumnPosition(column, fixedInfo)`                  | `getFixedColumnPosition(column, fixedInfo)`。                                                                                                                                                                                                            |
| `DEFAULT_VIRTUAL_COLUMN_WIDTH`                                           | `150`。                                                                                                                                                                                                                                                  |
| `EMPTY_VIRTUAL_TABLE_ROWS`                                               | `const emptyRows: readonly never[] = Object.freeze([])`。                                                                                                                                                                                                |
| `EMPTY_VIRTUAL_TABLE_COLUMNS`                                            | `const emptyColumns: readonly never[] = Object.freeze([])`，与 rows 各自保有身份。                                                                                                                                                                       |
| `virtualTableHeaderClasses`                                              | `[tableHeaderBackgroundClasses, 'sticky top-0 z-20 [&_th]:border-b [&_th]:border-[var(--tiger-border)]/30'].join(' ')`。                                                                                                                                 |
| `virtualTableHeaderCellClasses`                                          | `'px-4 py-3 text-start text-xs font-semibold uppercase tracking-wider text-[var(--tiger-text-secondary)] overflow-hidden'`。                                                                                                                             |
| `virtualTableRowFocusClasses`                                            | `'outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tiger-focus-ring)]/40'`。                                                                                                                                         |
| `virtualTableCellClasses`                                                | `'px-4 py-0 text-sm text-[var(--tiger-text)] whitespace-nowrap'`。                                                                                                                                                                                       |
| `virtualTableEmptyClasses`                                               | `'absolute inset-0 flex items-center justify-center py-12 text-sm text-[var(--tiger-text-secondary)]'`。                                                                                                                                                 |
| `virtualTableLoadingClasses`                                             | `'absolute inset-0 flex items-center justify-center bg-[var(--tiger-table-bg,var(--tiger-surface))]/60 z-20'`。                                                                                                                                          |

```js
import {
  getFixedColumnStyle,
  TABLE_FIXED_CELL_Z_INDEX,
  TABLE_FIXED_HEADER_Z_INDEX
} from '@expcat/tigercat-core'

function* chunks(rows, size) {
  if (!Number.isInteger(size) || size <= 0) throw new Error('chunkSize must be a positive integer')
  let part = []
  for (const row of rows) {
    part.push(row)
    if (part.length !== size) continue
    yield part
    part = []
  }
  if (part.length) yield part
}

function revealScrollTop(input) {
  const pixels = (value) => (Number.isFinite(value) ? Math.max(0, value) : 0)
  const top = pixels(input.scrollTop)
  const viewport = pixels(input.viewportHeight)
  const header = pixels(input.headerHeight)
  const height = pixels(input.itemHeight)
  if (!height || !viewport) return top
  const start = Math.max(0, input.index) * height
  const end = start + height
  if (start >= top + header && end <= top + viewport) return top
  if (start < top + header) return Math.max(0, start - header)
  return Math.max(0, end - viewport)
}

function firstEnabled(count, from, isDisabled) {
  if (count <= 0) return 0
  const start = ((from % count) + count) % count
  for (let step = 0; step < count; step++) {
    const index = (start + step) % count
    if (!isDisabled(index)) return index
  }
  return start
}

function legacyStickyStyle(key, info, kind = 'body') {
  const fixed = key in info.startOffsets ? 'start' : key in info.endOffsets ? 'end' : undefined
  const zIndex = kind === 'header' ? TABLE_FIXED_HEADER_Z_INDEX : TABLE_FIXED_CELL_Z_INDEX
  return fixed ? getFixedColumnStyle({ key, fixed }, info, zIndex) : undefined
}
```

#### C26-F11 · Core 两个图表 helper 与 Vue Waterfall 类型别名可回收

原 Core 根的具名函数和 Vue 根/Waterfall 子路径的具名类型均发货，先迁移外部 import，获批后再收回。

用户批准后移除获批的两段 Core 包装和一个框架类型别名与其根再导出。迁移分别如下，保留原始返回对象值、索引采样、Waterfall 公开组件及标准 Props。

定位：`packages/core/src/utils/w9-data.ts:428–435,544–550`、`packages/core/src/utils/table-controller.ts:583`、`packages/vue/src/components/WaterfallChart.ts:18`。

| 旧调用                                                                            | 迁移                                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `chartSeriesForHitTest(data, threshold, getValue)`                                | `downsampleSeriesData(data, threshold, getValue).map(({ item }) => item)`，由 Core 用具名导入。                                                                                                                                                                |
| `domainExtentIncludingHidden(values)`                                             | `values.reduce<{ min: number; max: number } \| null>((acc, x) => !Number.isFinite(x) ? acc : acc ? { min: Math.min(acc.min, x), max: Math.max(acc.max, x) } : { min: x, max: x }, null) ?? { min: 0, max: 0 }`。保留正负零、非有限处理、零回退与不填充的边界。 |
| `import type { VueWaterfallChartProps } from '@expcat/tigercat-vue'` 或对应子路径 | `type WaterfallInstanceProps = InstanceType<typeof import('@expcat/tigercat-vue/WaterfallChart').WaterfallChart>['$props']`。                                                                                                                                  |

#### C27-F08 · Core 根可收敛五个有同等入口的图表别名或薄包装

由用户决定执行和迁移版本。

保留 `layoutFunnel`、`layoutHeatmap`、`chartLabelFill`、`layoutSunburst`、`layoutTreeMap` 及现有类型，获准后按下表迁移 spec、基准和下游具名导入，再移除旧名字。四段薄包装删除后减少导出面与维护位置，对组件单项闭包的体积影响待同口径对比。

定位：`packages/core/src/utils/funnel-chart-utils.ts:70,173`、`packages/core/src/utils/heatmap-chart-utils.ts:199–212,478–483`、`packages/core/src/utils/sunburst-chart-utils.ts:240–245`。

下表的旧入口均从 `@expcat/tigercat-core` 具名导入。新入口从同一包根导入。移除后旧模块导入、公开声明与用旧名访问 namespace 的行为消失。函数包装的对象身份、反射得到的 `.name`、栈帧随调用切换，原数值和几何可保持。

| 旧调用                                 | 替换与迁移步骤                                                                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `computeFunnelSegments(data, options)` | 把导入改名为 `layoutFunnel`，替换调用和 Core spec。当前两个名字的值同一，可在实现中以 `layoutFunnel` 唯一公开入口保留原函数体。 |
| `computeHeatmapCells(data, options)`   | 改导入 `layoutHeatmap`，在原消费点读返回的 `.cells`。旧函数直接返回数组。                                                       |
| `heatmapLabelFill(fill)`               | 改导入 `chartLabelFill`，保持 hex、相对 OKLCH、回落值。                                                                         |
| `computeSunburstArcs(data, options)`   | 改导入 `layoutSunburst`，替换等价 spec 和基准标签及调用，保留基准输入规模。                                                     |
| `computeTreeMapNodes(data, options)`   | 改导入 `layoutTreeMap`，同样先更新 spec 与基准再删包装。                                                                        |

#### C28-F09 · 甘特与组织图

候选为 2 个零使用别名与 8 个文件外仅测试的名字。15 个仅定义文件内使用的类型、常量与 helper 保留。ganttPxToMs、shiftGanttTaskDates 已在 `CHANGELOG.md:1090` 向外说明，应提供迁移期。moveGanttTaskByPx 继续公开。

定位：`packages/core/src/index.ts:12–13`、`packages/core/src/index.ts:12`。

- 零使用引用 2 个，只有定义、发布或登记证据。`layoutGantt`（`gantt-utils.ts:564`）、`layoutOrgChart`（`org-chart-utils.ts:307`）。
- 文件外仅有测试使用 8 个。`ganttPxToMs`、`shiftGanttTaskDates`、`applyGanttTaskDateOverlay`、`getGanttDependencyPath`、`createGanttTimelineTicks`、`formatGanttDate`（`gantt-utils.ts:151,186,252,272,440,483`）。`normalizeOrgChartData`、`getOrgChartLinkPath`（`org-chart-utils.ts:166,183`）。其中像素换算与日期平移在历史变更日志有外部说明，overlay 在定义文件内也无调用。 `tests/core/gantt-utils.spec.ts` · `tests/core/org-chart-utils.spec.ts` · `CHANGELOG.md:1090`
- `import { layoutGantt, layoutOrgChart } from '@expcat/tigercat-core'` 可直接换为同包 `computeGanttLayout, computeOrgChartLayout`，或用具名导入别名保持本地名称。
- 有任务数据时，`createGanttTimelineTicks/formatGanttDate` 迁到 `computeGanttLayout(...).ticks`，`getGanttDependencyPath/getOrgChartLinkPath` 读取布局的 `dependencies/links` 条目，`normalizeOrgChartData(data)` 迁到 `Array.isArray(data) ? data : [data]`。外部对任意孤立坐标或日期直接取得路径、刻度或格式时，布局输出不能覆盖所有调用形态，需保留旧版本或自行维护现有规则。
- 拖动有像素位移与时间轴范围时用 `moveGanttTaskByPx` 替换组合调用 `ganttPxToMs/shiftGanttTaskDates`。仅转换或已有毫秒位移的 Core 调用方可把对应纯逻辑留在应用，保留非法域返回 0、当地日历日取整、边界及值类型。图表调用方用 React `onDataChange`、Vue `update:data` 将下一数组写回，替代 `applyGanttTaskDateOverlay`。独立 overlay 若依赖空 map 返回原数组、原始 id 匹配和双 base 日期过期判断，应在应用维护同一规则，利用仍公开的 `ganttDateValuesEqual`。 `packages/core/src/utils/gantt-utils.ts:137` · `packages/core/src/types/gantt.ts:56`

#### C29-F07 · 两个无仓内生产调用的公开编辑器导出可迁移后删除

两个均为已发布的 Core 根具名值，执行前由用户决定是否、何时移除。

逐项迁移后，只删除获批准的名称。

定位：`packages/core/src/utils/rich-text-editor-utils.ts:131`、`packages/core/src/utils/code-editor-utils.ts:37`、`packages/core/src/utils/index.ts:232`。

| 旧调用                                                               | 替代方式与迁移                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `import { defaultToolbar } from '@expcat/tigercat-core'`             | 使用组件默认 toolbar，或 `createDefaultRichTextToolbar(getRichTextEditorLabels(locale))` 再做自定义，其中 `locale` 是现有语言对象。需要数组恒等的消费方在本地保存一次结果。工厂会给出实际标签，旧空标签和旧共享可变数组的行为不会自动保留。依赖自定义/空标签者把所需条目移入自己的 toolbar 配置。 |
| `import { codeEditorHighlightClasses } from '@expcat/tigercat-core'` | 默认编辑器直接使用现有样式。用于自制 DOM 时先把原值 `p-3 font-mono text-sm leading-[1.625rem] pointer-events-none` 迁到本地常量，Tailwind 扫描纳入原有应用源码。                                                                                                                                  |

### D002 11 个语言子路径同时发布同一对象的 default 和具名导出

**来源**　K04-F04

**公开面与调用方迁移**　破坏性。拟统一为具名导出时，11 个子路径失去已有 default。须由用户决定主版本迁移。

**现状**　用真实包名对 13 个 `exports.import` 解析并加载。en-US 只提供 `enUS`，zh-CN 只提供 `zhCN`。 定位于 `packages/core/src/utils/i18n/locales/ar-SA.ts:926`、`api-reports/public-api-baseline.json:5933`、`scripts/generate-api-baseline.mjs:80`。

**待选方案**　若选定主版本收口，在这 11 份语言源码只保留具名并重新生成 Core JS/DTS。旧 `import arSA from '@expcat/tigercat-core/locales/ar-SA'` 改为 `import { arSA } from '@expcat/tigercat-core/locales/ar-SA'`。原本使用自定义变量名时写 `import { arSA as locale }`。动态 `const { default: arSA } = await import(path)` 改成对应的具名解构，或用 `import(path).then(({ arSA }) => arSA)`。直接给 ConfigProvider 的模块 Promise／loader 继续通过具名解析。应用自定义词典的 default loader 支持仍保留。用户需接受原 ESM default 导入、重导出声明及 `module.default` 不再可用。 `packages/core/src/utils/locale-utils.ts:104` · `packages/core/src/types/locale.ts:1480`

**收益与风险**　低，实测。用发货 ESM 在内存移除同对象的别名行和导出说明，每个目标约少 54 B 原始、24–30 B 逐文件 gzip，合计 594 B 原始。具名 re-export 已能消除别名，适合做 API 一致性候选。 仓外 JS／TS 的静态 default 与动态解构、双端 Provider 及 SSR 懒加载。迁移说明列出 11 个具名映射。发布 smoke 直接读取实包的 ESM namespace 和声明条件，API 快照本身无法暴露本次变化。日期与 RTL 的示例仍走同一具名对象。

### D003 命名覆盖徽标在两端产生不同无障碍树

**来源**　C02-F03

**公开面与调用方迁移**　破坏性。此项为需用户决定的候选：相同的 `standalone=false`、`content=5`、`aria-label='Unread'` 现有调用在 Vue 与 React 的无障碍树不同。统一任一方都改变既有消费的可观察语义。应由用户决定标签属于覆盖徽标还是宿主、与自动计数如何共存，再确定迁移和兼容策略。旧调用为 `<Badge standalone={false} content={5} aria-label="Unread">Inbox</Badge>`。若采用 Vue 式命名语义，需保留现有 React 隐藏语义的调用方可显式传 `aria-hidden={true}`。若采用 React 式隐藏语义，需保留现有 Vue 命名语义的调用方可显式传 `aria-hidden={false}`。这些迁移均以前述覆盖能力保留为前提，还须检查宿主名称与自动计数。

**现状**　`packages/vue/src/components/Badge.ts:110-118,129-145,152-177` 对有名称覆盖徽标保留名称且不默认隐藏，同时输出 sr-only 本地化计数。`packages/react/src/components/Badge.tsx:73-88,97-103` 默认隐藏所有覆盖徽标并移除其 `aria-label` 和 `aria-labelledby`，同样输出 sr-only 计数。 复核补充（2026-12-10）：外部 aria-labelledby 的 Chromium AX 实测与 aria-label 的两端差异一致，按钮名称未被覆盖。

**待选方案**　先确定唯一语义：例如保留调用方名称时明确其承载节点、默认计数是否还应单独暴露。或把覆盖图形视为装饰并把调用方名称绑定到约定宿主。完成用户决定后，在两端统一执行该策略并保留显式 `aria-hidden`、standalone 数字、命名 dot、隐藏数值及本地化行为。方案须避免假定在普通 span 上添加名称就能获得跨浏览器一致语义。预计消除 1 组两端行为分歧，未测用户影响面。

**收益与风险**　中，实测。常规 Vue/React 数字覆盖徽标可复现实际 Chromium 无障碍树差异。还未实测各种读屏器播报。这个收益是两端契约可一致，不计性能或体积。 可能改变命名 overlay 的节点、名称和重复计数。宿主可能本身是 button，不能吞掉原有按钮名称、焦点或子树。检查 `aria-label`、`aria-labelledby`、`aria-hidden=true/false`、dot、showZero、locale 与插槽/children，覆盖 NotificationBell、Menu、FloatButton 和示例。若公开约定改变，更新组件文档、示例和迁移说明及对应生成物。

- **复核补充（2026-12-15）**　用户于 2026-12-11 批准候选并同意进入破坏性版本，于 2026-12-12 选定「默认隐藏」方向。已实现，自动门禁通过，等待人工验收。具体项为 VoiceOver / NVDA / JAWS 对缺省隐藏与显式 `aria-hidden={false}` 的实际播报、显式暴露的命名徽标与 sr-only 计数是否重复播报，以及仓外 Vue 命名覆盖徽标调用的迁移核对。本决策保留在决策篇，等待验收后归档。

### D004 省略 collapsed 的独立 Vue Sidebar 点击后不改变折叠状态

**来源**　C04-F02

**公开面与调用方迁移**　破坏性候选。把 Vue 的省略 `collapsed` 改为非受控会改变现有点击后的可观察行为。需用户决定是否统一。想保留原来的只发事件行为，旧调用 `<Sidebar collapsible @update:collapsed="handler" />` 应迁至显式 `<Sidebar :collapsed="false" collapsible @update:collapsed="handler" />`，或由父组件以 `v-model:collapsed` 控制。

**现状**　`packages/vue/src/components/Sidebar.ts:45` 默认 `collapsed=false`，:70-74、:118-131 只读取该 prop 并发出相反值。`packages/react/src/components/Sidebar.tsx:45` 使用受控/非受控状态，:101 点击时更新。

**待选方案**　若用户选择统一，在 Vue Sidebar 区分省略值与显式布尔：省略时使用初始 false 的本地状态，显式传值时保持只请求变更。统一以有效状态驱动类、宽度、ARIA、inert 和 SidebarContext，保留 `update:collapsed`。修改一个组件的状态接线，不复制 React 实现。收益为一条双端行为一致性，不宣称行数下降。

**收益与风险**　中，实测。双端独立 Sidebar 的默认可交互行为可一致。外部项目依赖 Vue 当前行为的数量未知。无体积或运行时节省估计。 可能影响仅监听事件但未传值的 Vue 独立调用方。动态受控切换、`collapsedWidth="0px"`、内层 Menu、SSR 初值和 AppShell 均需保持一致。`tests/react/LayoutSections.spec.tsx:160` 覆盖显式受控，`tests/vue/LayoutSections.spec.ts:107` 覆盖宽度与 inert，尚缺省略值点击。需检查两端 layout 示例和生成文档的行为说明、docs:api、类型与子路径。现有示例 `skills/tigercat/references/examples/sidebar.md:20` 显式传值。

### D005 List 虚拟模式仍提前构造全部分页结果

**来源**　C05-F01

**公开面与调用方迁移**　破坏性候选：组件签名不变，但虚拟模式下公开 React `renderItem`/`item`/`meta`/`actions` 回调、Vue item/renderItem/meta/actions 插槽及双端函数式 `rowKey` 不再为视窗外条目预先执行。旧用法 `<List virtual renderItem={(item, i) => …} />` 或 `<List virtual><template #item="{ item, index }">…</template></List>` 的调用次数不能保持。迁移时把写状态、统计、数据预处理等副作用从渲染回调移到数据更新处。需要按实际展示统计时放在行组件挂载逻辑。执行前由用户决定。

**现状**　Vue `packages/vue/src/components/List.ts:404`、`packages/vue/src/components/List.ts:423` 先对全部分页结果调用 `renderListItem`，`packages/vue/src/components/List.ts:439` 的 virtual 分支却丢弃该数组并再次按窗口调用。React `packages/react/src/components/List.tsx:341`、`packages/react/src/components/List.tsx:360`、`packages/react/src/components/List.tsx:377` 同样。实际浏览器以 `pagination=false`、高度 80 px、行高 20 px、overscan 0 挂载 10,000 行，DOM 仅 4 个 listitem。

**待选方案**　在双端 List 的 grid 或普通列表分支才 map 数据，virtual 分支仅使用 VirtualList 请求的行。grid 与 virtual 同时启用仍维持 grid 优先。保留原 sourceIndex、key、分页、拖放和渲染结果。对上述 10,000 行案例，可避免每次 List render 对视窗外 9,990 条作无用构造。渲染周期次数、时间和真实可节省量待改后测。

**收益与风险**　高，估算：只在开启 virtual 且当前分页结果较大时影响显著。现状调用次数实测，优化后数量和时延尚未实测。不是 DOM 数量或每帧耗时的测量。 Vue slots、React `renderItem`/slots 和函数式 `rowKey` 可能依赖额外调用。影响虚拟 List 的滚动、焦点、键盘、远程分页与用户 Demo。需保留 SSR、空数据、loading、grid 优先和两个框架 aria 接线。不改子路径与导出，是否同步示例及 API 文档取决于用户选择的新调用约定。

### D006 Masonry 每个条目的尺寸通知都全量测量所有条目

**来源**　C05-F02

**公开面与调用方迁移**　破坏性候选：把逐条通知合批将改变 React `<Masonry onLayout={handler}>` 和 Vue `<Masonry @layout="handler">` 的公开事件次数与时机。旧调用每次测量都可能触发，新约定建议每个尺寸通知批次最多一次、携带最终 `MasonryLayoutDetail`。逐条事件不能原样保留，依赖次数的消费方须改为读取最终布局或自行观察条目。`relayout()` 仍同步测量并通知。执行前由用户决定。

**现状**　两端分别在 `packages/vue/src/components/Masonry.ts:134`、`packages/react/src/components/Masonry.tsx:112` 遍历全部子项读取 border rect，在 `packages/vue/src/components/Masonry.ts:166`、`packages/react/src/components/Masonry.tsx:140` 给每项订阅。`packages/core/src/utils/scroll-area-utils.ts:598` 对每项调用 `observeSize`，`packages/core/src/utils/responsive.ts:87` 每次新建一个 ResizeObserver。浏览器 600 px 容器、3 列 shortest、每项高 80–84 px、监听 layout：100 项挂载时 Vue/React 各 10,200 次条目 rect，200 项各 40,400 次，分别建立 101/201 个观察器（含 1 个根观察器）。

**待选方案**　在 Masonry 范围内将所有条目交给一个 ResizeObserver，每个原生投递批次合并为一次全量 `measure`，保留媒体 load/error、动态条目增删及同步 `relayout`。React 在实际观测目标不变时避免因 children 数组身份变化重建订阅。200 个条目同批初始通知的条目 rect 理论上可由 40,000 次降至约 200 次，额外初始测量另计。这是操作数估算，不是已实现或时间收益。不要改变被其他组件使用的 `observeScrollAreaSize` 全局语义。

**收益与风险**　高，估算：影响大量条目同时首次挂载或改变尺寸的场景。浏览器实测以下读取与事件数量，修改后的耗时、帧率和事件节省待测。 `onLayout`/`layout` 事件消费方及 `packages/core/src/types/masonry.ts:62` 的 detail 契约受影响。保留两种布局、列响应式、图像/视频加载与错误、条目替换或同 key 子节点变化的监听、卸载、无 RO、SSR 和 a11y。可能需同步 API 文档与示例。无须改公开类型或 exports。

### D007 Slider 的取消拖动仍提交预览值

**来源**　C06-F03

**公开面与调用方迁移**　破坏性候选。旧调用中默认值 30 的 Slider 拖到 70 后按 Escape 或收到 pointercancel，Vue `update:modelValue(70)` / React `onChange(70)` 各调用一次。若改为取消不提交，依赖取消事件保存数据的调用方应改为监听正常 pointerup 提交或显式保存。应先由用户决定取消契约与迁移。

**现状**　`packages/core/src/utils/drag.ts:499`、`packages/core/src/utils/drag.ts:525`、`packages/core/src/utils/drag.ts:530` 对 pointercancel/Escape 传 `cancelled:true`，`tests/core/drag.spec.ts:587`、`tests/core/drag.spec.ts:606` 断言此契约。Vue `packages/vue/src/components/Slider.ts:316` 和 React `packages/react/src/components/Slider.tsx:388` 均忽略 payload，直接提交 preview。Chromium 两端非受控 30→70：真实鼠标拖动后真实 Escape 均显示 70 且事件各 [70]。

**待选方案**　让两端框架接线读取共享拖动会话的 cancelled，取消时清除 preview、关闭拖动状态且不 commit。正常 pointerup 保持现状，无须修改 Core 算法。可避免每次此类取消造成的 1 次提交。未测总使用频次或耗时。

**收益与风险**　高，实测。真实 Escape 与合成 pointercancel 均复现错误提交。是否将 Escape 定义为回滚需产品确认，不能把共享 helper 的 cancelled 字段单独当成产品文档。 双端单值/范围、pushApart、FormItem onChange、受控父是否接受、键盘和 pointer capture 清理。`examples/example/react/src/examples/slider/01/App.tsx:11`、`examples/example/react/src/examples/slider/02/App.tsx:11` 代表单值及范围消费者。取消是事件行为变更，不删 props/导出。需检查公开交互文档及发布门禁。

### D008 Slider 轨道一次 pointerdown 会调用消费方两次

**来源**　C06-F04

**公开面与调用方迁移**　破坏性候选。现有 `onPointerDown` / Vue `onPointerdown` 在轨道一次按下接收两次。修正后只接收一次。依赖两次回调的调用方须去掉重复计数或改为自身显式处理。用户决定后再改事件语义。

**现状**　Vue `packages/vue/src/components/Slider.ts:261` 先调 attrs 回调再查 defaultPrevented，轨道及外层命中区域分别接同一逻辑，见 `packages/vue/src/components/Slider.ts:548`、`packages/vue/src/components/Slider.ts:561`。React 对应 `packages/react/src/components/Slider.tsx:349`、`packages/react/src/components/Slider.tsx:400`、`packages/react/src/components/Slider.tsx:482`。

**待选方案**　各框架将轨道和外围的同一次冒泡统一处理一次，保留 thumb 独立命中、先给消费方取消的能力和 pointer capture。不能仅吞掉所有已取消事件而破坏其他来源的取消约定。预期每次相关轨道按下减少 1 次消费方回调，尚无时间收益测量。

**收益与风险**　中，实测。每次点击轨道从两次回调降至预期一次的潜力明确，消费方回调的实际耗时未知。 双端原生指针属性、轨道/滑块/外围命中、被外部 preventDefault、disabled/readOnly、表单与多指捕获。相关 Slider 示例及透传 attrs 的调用者。无 Core 值计算变化。需检查公开事件文档与 a11y/浏览器接线。

### D009 Vue Slider 与 Rate 在值未变化时仍发变更事件

**来源**　C06-F05

**公开面与调用方迁移**　破坏性候选。旧 Vue Slider 在当前 30 的位置按下抬起仍发 `update:modelValue(30)`。旧 Vue Rate 当前值 0 按 Home 发 update 和 change 各一次。若去重，依赖无变化事件执行副作用的调用方应迁移到 pointer/key 事件或显式操作回调。先由用户决定。

**现状**　Vue Slider 在 `packages/vue/src/components/Slider.ts:210` 仅当 preview 为 null 才对相同值返回，而按下轨道即建立 preview。React `packages/react/src/components/Slider.tsx:311` 无此额外条件。

**待选方案**　在 Vue 各自的提交边界比较实际当前值。Slider 对相同单值或范围应先清空 preview 再返回，Rate 对相同结果不发两事件，保留 allowClear 真正从非零变零的交互。现状每个对应动作分别可避免 1 次或 2 次事件，无毫秒或帧率估计。

**收益与风险**　中，实测。两个触发路径分别会产生一次和两次多余通知。实际消费者运行成本未测。 双端组件、FormItem 变更与验证、受控拒绝更新、范围数组的值相等而非引用相等、键盘边界和 Rate allowHalf/allowClear。`examples/example/react/src/examples/rate/03/App.tsx:11` 显示清除模式，Vue 对应示例需复验。不动 Core 公共计算及其他事件。

### D010 CSS 继承 RTL 时 Slider 的视觉位置、指针和键盘方向不一致

**来源**　C06-F06

**公开面与调用方迁移**　破坏性候选。旧的 CSS-only RTL 页面中，值 30 的 thumb 位于 left 30%，点击它会请求 70。Vue 右方向键请求 31、React 请求 29。修复后位置和产生值会改变。若调用方已有手工反转或转换，须移除该补偿，用户决定后实施。

**现状**　两端显示位置的方向来自最近 `dir` 属性或配置：`packages/vue/src/components/Slider.ts:218`、`packages/react/src/components/Slider.tsx:299`。位置信息按 RTL 翻转见 `packages/core/src/utils/helpers/slider-utils.ts:285`。

**待选方案**　两端以一致的有效书写方向驱动视觉位置、指针与键盘，保留显式 dir、ConfigProvider、SSR 和方向动态变化语义。Vue 键盘也用同一方向。此次每次误击可避免一次从 30 到 70 的跳变，未测发生频率。

**收益与风险**　高，实测。此触发条件下按当前位置点击也会发生跳值。具有显式 `dir` 或 ConfigProvider 的页面不应被推断为同样出错。 单值/范围、轨道与 thumb、RTL/LTR、dir 属性、配置优先级、SSR hydration 和运行时改变方向。所有 Slider props 与事件签名保持，事件数值改变须迁移。参照双端 Slider 示例与现有 Segmented RTL 测试。涉及公开交互说明时同步文档。

### D011 Vue 三种受控值解除绑定后回退到旧初值

**来源**　C06-F07

**公开面与调用方迁移**　破坏性候选。旧 Vue RadioGroup/CheckboxGroup 先受控 b→c 再把 modelValue 设为 undefined，会回到 defaultValue a/[a]。Slider 从 30→70 解除后回到最初受控 30。修复为保留最后显示值会改变这些 props 的转换语义。依赖旧重置行为者可在解除前显式设置期望值或重新挂载，用户决定后实施。

**现状**　Vue RadioGroup 的内部值只以 defaultValue 初始化并在非受控交互写入，见 `packages/vue/src/components/RadioGroup.ts:112`、`packages/vue/src/components/RadioGroup.ts:145`。CheckboxGroup 对应 `packages/vue/src/components/CheckboxGroup.ts:93`、`packages/vue/src/components/CheckboxGroup.ts:118`。Slider 30→70→undefined Vue 变 30、React 保持 70。

**待选方案**　在三个 Vue 组件当前状态边界保留最后已接受、经现有 FormItem helper 解析后的显示值。解除绑定时继承该快照，不保存父组件拒绝的请求，数组须避免共享可变引用。各组件做局部同步即可，不预设新通用状态层。现状 3 个已复现切换场景均有一次跳值，可避免的实际次数待测。

**收益与风险**　中，实测。跨框架行为及三个 Vue 组件的一致跳值均已测，影响限于受控向非受控转换。不能仅凭这一例推断全部表单转换。 RadioGroup、CheckboxGroup、Slider、带 name 的 FormItem、受控 null 与 undefined、受控值被父拒绝、范围数组及重置。React hook 作对照，不能改变独立组件的默认值契约。相关单组示例、类型、双端测试和 SSR 均需复核，公开状态语义变化需文档/发布检查。

### D012 VueSliderProps 接受字符串默认值，但运行时将其显示为下界

**来源**　C06-F08

**公开面与调用方迁移**　破坏性候选。`packages/vue/src/components/Slider.ts:55` 导出的 VueSliderProps 声明 `defaultValue?: number | string | [number,number]`，但组件运行时只接受 Number/Array。如果选择收紧公开类型，旧 `defaultValue: '50'` 使用方须改为数值 50。如果选择兑现原类型，需扩展运行时 prop 并将有效字符串解析为数字。两种公共 prop 方案由用户决定。

**现状**　Vue 根入口公开 VueSliderProps（`packages/vue/src/index.ts:19`），组件运行时声明在 `packages/vue/src/components/Slider.ts:101`，默认值原样写进 internalValue（`packages/vue/src/components/Slider.ts:157`），非 number 的单值最终按下界显示（`packages/vue/src/components/Slider.ts:76`）。受控 modelValue 路径在 `packages/vue/src/components/Slider.ts:140` 经 coerceSliderFormValue。

**待选方案**　若选支持已公开的字符串，Vue 运行时接纳 string，并对默认值与受控值使用相同的现有解析规则后再初始化。或明确弃用并收紧 VueSliderProps。两者均不新增平行解析器。一个已复现初始化显示错误可消除，用户使用量未知。

**收益与风险**　中，实测。传入字符串的默认值不被显示，普通 number 或数组不受这条证据影响。 Vue 组件推导类型与显式 VueSliderProps、根和 `/Slider` 子路径、空/非法字符串、min/max、range、SSR 和 FormItem 种子。Core 与 React 目前只承诺数字/数组，不能未经决定扩大跨框架公共类型。需要同步生成 API 声明、reference 和迁移说明。

### D013 InputNumber 输入尚未提交时方向键按旧值步进并覆盖编辑值

**来源**　C07-F01

**公开面与调用方迁移**　破坏性候选。旧调用如默认值为 5 的 InputNumber，聚焦输入 42 后按 ArrowUp，Vue 的 update:modelValue 和 React 的 onChange 当前收到 6。建议在有效编辑值上按步进得到 43，事件值和显示值都会改变。依赖旧行为的调用方需在按键前显式提交或重置为所需基值并调整回调。具体中间态策略与是否变更由用户决定。

**现状**　Vue 输入只更新 displayValue，方向键却以 currentValue 计算，见 `packages/vue/src/components/InputNumber.ts:323` 和 `packages/vue/src/components/InputNumber.ts:342`。React 对应 `packages/react/src/components/InputNumber.tsx:253` 和 `packages/react/src/components/InputNumber.tsx:275`，公共步进见 `packages/core/src/utils/input-number-utils.ts:557`。

**待选方案**　在双端键盘步进边界读取有效编辑缓冲，复用现有 parser、精确字符串数值及步进/提交 helper，仅发一次最终提交事件。Home/End 及原有边界不顺带更改。空串、负号、单独小数点等中间态不可盲目当作有效数字，先明确其步进规则。消除已复现的两端各一次覆盖。按钮重复步进的真实交互另测，不把未经确认的收益累计。

**收益与风险**　中，实测。happy-dom 双端探针均重现 42 被 6 覆盖。适用范围是已编辑但尚未提交时步进，实际用户频率未测。 两端 InputNumber、FormItem、formatter/parser、字符串大整数、precision、min/max、snapToStep、键盘和无障碍数值。输入框与格式化示例、SSR、文档和 API 行为说明须复核。保持未接受的受控请求与最终提交的区别。 复核补充（2026-12-11）：Chromium 真实鼠标下，未提交 42 后单击加号，两端都变为 1 并发出 change；长按从原值起逐次步进（Vue 1–5，React 1–6），同样覆盖编辑缓冲。按钮路径与键盘路径都要纳入取舍和迁移。

### D014 Vue NumberKeyboard 外部 keydown 的取消发生在组件处理之后

**来源**　C07-F02

**公开面与调用方迁移**　破坏性候选。Vue `<NumberKeyboard @keydown.prevent="handler" ...>` 当前按 5 仍更新为 5。建议让外部处理先执行并尊重 defaultPrevented，与 React 对齐，则该写法不再输入。依赖当前行为者可移除 `.prevent`。若处理器依赖更新事件先发生，应改为在 update:modelValue 后处理。是否更改由用户决定。

**现状**　Vue 先调用内部处理，再转发 attrs 中的 keydown，见 `packages/vue/src/components/NumberKeyboard.ts:237` 和 `packages/vue/src/components/NumberKeyboard.ts:380`。React 先调用 onKeyDown 再检查 event.defaultPrevented，见 `packages/react/src/components/NumberKeyboard.tsx:229`。

**待选方案**　只调整 Vue group 的事件接线：转发一次外部处理器，未取消时再处理键盘。保留未取消的方向键、数字、删除、确认和事件参数。减少一处双端可见差异，无法据此估计应用数量或耗时。

**收益与风险**　中，实测。happy-dom 中 Vue 的外部处理器执行一次但已发出 5，React 相同取消条件下不发值、隐藏字段保持空。差异涉及使用原生键盘和取消处理器的消费方，使用频率未测。 Vue 内联与弹层 NumberKeyboard、监听 keydown 的 FormItem 或外部应用、焦点移动、ARIA、禁用及只读、事件冒泡和弹层关闭。检查 React 对照、两端现有 axe、SSR、示例与文档。弹层键盘取消另与 O033 的滚动锁和 O034 的 Escape 所属文档对照。

### D015 optionFields 归一化丢弃显式 id 导致过滤后选项状态重建

**来源**　C08-F06

**公开面与调用方迁移**　破坏性候选。旧公开调用 `normalizeSelectOptions([{name:'Ada',id:'a',note:'Pilot'}], {label:'name',value:'id',description:'note'})` 返回 `[{label:'Ada',value:'a',description:'Pilot'}]`。若统一保留原始字符串 id，替代返回包含 `id:'a'`，无法保持依赖原有精确对象结构的行为。用户须在实施前决定是否更改公共返回契约。深相等或序列化消费方需显式剔除 id，并确保同一列表中 id 唯一。原组件使用方可先自行转成含 id 的 SelectOption 并省略 optionFields，规避现象。

**现状**　`packages/core/src/types/select.ts:43–45` 把 id 定义为稳定列表键。`packages/core/src/types/select.ts:56` 的 SelectOptionFields 无 id 映射。传 `{label:'label',value:'value'}` 后 React #4→#5，Vue #2→#3。

**待选方案**　若批准破坏性方案，在 Core 归一化时保留已有合法原始 id，组件继续沿用当前 key 规则。每次过滤保留同一选项局部状态。原始字段映射自定义 id 的扩展可另行决策。不主张一次改造所有选项模型。节省渲染时间未测。

**收益与风险**　中，实测。使用字段映射和自定义有状态选项的过滤场景，两端稳定 id 失效并触发子项重建。实际受影响消费方数量未知。 公开 Core 根导出及可能的包外直接调用、两端 Select、精确相等测试、类型/声明和自定义 renderOption/slot。核对重复 id、分组、remote/filter、SSR、示例和 skills/tigercat/references。公开对象形状变更应同步生成 api baseline、必要文档与 MCP 快照，并先由用户确认迁移。

### D016 Core 把受控空值 null 当成选中项并序列化成字符串

**来源**　C08-F07

**公开面与调用方迁移**　破坏性候选。当前公开 `getSelectSelectedValues(null,false)` 返回 `[null]`，`serializeSelectFormValues(null,false)` 返回 `['null']`。拟改为都返回 `[]` 后，这两种返回行为不再保留。实施前由用户决定。依赖旧数组的调用方应显式处理 null，确需旧序列化时自行返回 `['null']`，并更新精确相等断言。

**现状**　`packages/core/src/types/select.ts:10` 定义 SelectValue 为 string 或 number，`packages/core/src/types/select.ts:14` 明确 null 为受控单选空值。`packages/core/src/utils/select-utils.ts:471` 将 null 判空，`packages/core/src/utils/select-utils.ts:498` 仅排除 undefined 后将 null 强制断言成 SelectValue，`packages/core/src/utils/select-utils.ts:949` 再对其 String 转换。

**待选方案**　若用户批准公开行为变化，在 getSelectSelectedValues 排除 null 和 undefined，保持 `''`、0、多选及受控语义。下游序列化自然得到空数组。收益是消除 1 种非法数组元素及其字符串化，包外依赖规模未知。

**收益与风险**　低，实测。公开 helper 对合法输入违反声明的 `SelectValue[]` 元素类型。两端组件隐藏表单目前有额外空值守卫，未证实组件表单输出受影响。 Core 公开导出、两端 Select 的选中判断与缓存、表单隐藏值及仓外直接调用。保留空字符串选项、受控 null 和非受控 undefined 的区别，检查 SSR、类型、技能文档与 API baseline。此候选不声称两端表单目前序列化了 null。

### D017 Spotlight 按组显示结果时方向键会跨组跳过屏幕上的下一项

**来源**　C09-F01

**公开面与调用方迁移**　破坏性变更候选。双端 Spotlight 的方向键、Home、End、Enter 将按当前显示次序工作。按排名位置模拟键盘的调用方应更新断言，命令定位用 item.key 或现有 shortcut。需要保留全局排名导航次序的列表可以统一分组或省略 group。

**现状**　Core 先按分数排序和 limit 截断，再分配 flatIndex 和聚组，`packages/core/src/utils/spotlight-utils.ts:178–205`。React 和 Vue 分别按 flatResults 处理方向键和 Enter，按 groups 渲染，`packages/react/src/components/Spotlight.tsx:264–315,377–399` 和 `packages/vue/src/components/Spotlight.ts:227–245,345–376,456–484`。三行的视觉 y 为 176、212、284 px。

**待选方案**　组件用已生成的 groups 顺序派生单个导航列表，初始化、上下键、首尾键、Enter、活动项滚动和悬停采用同一列表。保留 Core 的 flatResults 排名、组内顺序和 limit 结果集。三个样本修正两次 ArrowDown 的目标和一个 End 目标，组数和挂载节点数相同。

**收益与风险**　中，实测。影响两个框架的交错分组、键盘选择和可访问性焦点。 核对跳过 disabled、键盘循环、重复 shortcut 仍取原有命令、指针、aria-activedescendant 和选项 ID。消费方为两端根和 /Spotlight、spotlight Demo 以及 Spotlight 单测和 React SSR spec。若文档补充导航顺序，同步 spotlight 手写参考和发布检查。

### D018 Vue Spotlight 更新 recentIds 后可把禁用结果显示为活动项

**来源**　C09-F02

**公开面与调用方迁移**　破坏性变更候选。Vue 在可见结果因 recentIds 更改而重排时重算活动项。旧集成若按重排后的索引断言 Enter，应按 item.key 校验选中命令，或在更新完成后明确导航。

**现状**　Vue 搜索 computed 读取 recentIds，重置活动项的 watch 列出 query、items、filterItem、limit 和默认活动设置，漏了 recentIds。React 以同一 searchState 为状态变更依据，`packages/vue/src/components/Spotlight.ts:176–187,217–225,322–335` 和 `packages/react/src/components/Spotlight.tsx:142–175`。

**待选方案**　让 Vue 活动项 watch 读取派生搜索状态与 open、defaultActiveFirstItem，复用现有重置函数和现有禁用跳过。此输入由禁用活动项及零次选择变为一项合法焦点及一次选择。复核活动索引数值相同而目标变更时的滚动。

**收益与风险**　中，实测。只更新一个产品已支持的 prop 即能让 Vue Enter 无动作。 recentIds 文档见 `packages/core/src/types/spotlight.ts:61–65`。两端初始 recentIds 用例位于 `tests/react/w9-t07.spec.tsx:297`、`tests/vue/w9-t07.spec.ts:140`。应保留 open/close、默认活动关闭、受控 query 和滚动。受影响的消费者从 Vue 根与 /Spotlight、spotlight Demo 接入。

### D019 AutoComplete 悬停后替换候选会令 Enter 提交另一选项

**来源**　C09-F03

**公开面与调用方迁移**　破坏性变更候选。悬停过的候选在同一查询更新后优先保留原身份。调用方给异步结果传稳定且唯一的 id，同值选项尤其需要 id。按旧数组位置判断选择的集成改查 select payload。

**现状**　键盘写 activeIndex 和 activeKey，鼠标只写索引。数据更新时两端把旧 activeKey 传给 Core，`packages/react/src/components/AutoComplete.tsx:332–340,532–536,601–603`、`packages/vue/src/components/AutoComplete.ts:339–343,534–542,645–647`、`packages/core/src/utils/auto-complete-utils.ts:278–300`。

**待选方案**　沿用现有 autoCompleteOptionIdentity 和双端键盘的索引与身份更新，在悬停接受 enabled 项时同步两者。该样本少一次错误提交。保留组件既有空候选、自由输入和原选项消失时的回退。

**收益与风险**　中，实测。一次合法候选刷新会改变用户提交的值，Vue 与 React 一致。 检查 defaultActiveFirstOption=false、重复 value 的不同 id、受控 searchValue、悬停与异步更新、disabled 以及 select 和值更新的相对顺序。消费方是两端根和 /AutoComplete、auto-complete Demo、表单绑定和专用 spec。

### D020 Mentions 异步重排保留索引并将另一项插入正文

**来源**　C09-F04

**公开面与调用方迁移**　破坏性变更候选。异步替换结果会优先保留高亮的有效候选身份。远端搜索结果应给同一用户稳定 id，无 id 时应有可区分的 value。接收 select 和提交文本的调用方按候选值和触发前缀校验。

**现状**　React 与 Vue 在 filteredOptions 更新后保留仍处于合法范围且可用的数值索引。Enter 直接取更新后的同位置候选，`packages/react/src/components/Mentions.tsx:207–214,395–407`、`packages/vue/src/components/Mentions.ts:368–374,439–455`。

**待选方案**　记录本次触发会话高亮的 id，未提供 id 时用 value 作为查找依据，和 DOM 渲染键的索引回退区分。在同一会话替换候选时找回有效的同一项，已删除或禁用才用现有首个 enabled 项回退。新 query、触发位置变化和关闭仍遵循各自的初始化规则。样本消除一次错提及。

**收益与风险**　中，实测。同一搜索会话可能提及另一个人，两端一致。 `packages/core/src/utils/mentions-utils.ts:50–52` 的 DOM 键允许位置回退。应保留两端缩减列表、loading 与 empty、过滤回调、异步搜索事件、IME 和光标替换范围。消费方为根和 /Mentions、mentions Demo、表单和文本编辑器。避免为了共用身份代码把 AutoComplete 的自由输入或关闭语义带进 Mentions。

### D021 固定窗口用配置高度对齐，真实视窗改变后 End 跳不到可见末项

**来源**　C09-F05

**公开面与调用方迁移**　破坏性变更候选。双端 AutoComplete、Mentions 的 listHeight 及外部布局会得到正确的滚动、末项定位和可见高度。依赖锚定菜单撑到浮层最大高度的页面应显式配置所需 listHeight 并复核 dropdownClassName 的尺寸覆盖。全屏路径仍按真实可用高度滚动。

**现状**　AutoComplete 和 Mentions 共用固定窗口，行高从 Select 取 32/40/48 px，见 `packages/core/src/utils/auto-complete-utils.ts:91–128` 和 `packages/core/src/utils/select-utils.ts:85–88,181–183`。计算用 listHeight，挂载节点有内联 height 和共享 flex-1，浮层限制锚定模式的可用高度，见 `packages/react/src/components/internal/useFixedVirtualWindow.ts:20–42`、`packages/vue/src/components/internal/useFixedListWindow.ts:24–58`、`packages/core/src/utils/select-utils.ts:108–117`、`packages/core/src/utils/anchored-overlay.ts:175–185`。

**待选方案**　把挂载后真实滚动元素的 clientHeight 用于窗口与键盘对齐，随面板几何变化更新，挂载前以现有 listHeight 回退。锚定路径使配置的面板上限起作用，全屏路径按真实布置测量。当前 1,000 项、md 40 px、listHeight=256，桌面四端实际 clientHeight 750，End 被限制到 scrollTop=39,250，只挂载 976–992，缺少末项和 ARIA 引用。只读 CSS 对照 max-height=256 后四端实际 256，End 到 39,744，999 挂载且可见。相同对照在 1024×225 实际只有 207 px，End 仍停在 39,744，999 已挂载但不在可视区。390×768 无 CSS 对照时，AutoComplete 为 713 px、Mentions 为 766 px，四端均缺末项引用。收益估计为这些路径恢复一个正确的末项焦点和滚动位置。

**收益与风险**　中，实测。四个组件路径在常规桌面和窄屏视口均能复现键盘与 ARIA 问题。 `packages/core/src/types/auto-complete.ts:130–134`、`packages/core/src/types/mentions.ts:124–128` 定义公开尺寸。影响两端根和子路径、锚定/全屏、紧邻视窗边缘、不同 size、触屏内容窗、样式覆盖、空结果及 SSR。真实桌面滚动到 39,000 时四端都只挂载 17 个 option，维持窗口按真实视窗行数与 overscan 增长。

### D022 React 受控重开固定窗口时旧切片落在视窗外

**来源**　C09-F06

**公开面与调用方迁移**　破坏性变更候选。React 受控 open=false→true 时会恢复与切片一致的位置。把关闭重开当作滚动重置的集成，若确需从首项开始，应有意识地重置会话或用 React key 重挂载组件，并验证焦点恢复。

**现状**　React 把新节点绑定到 ref 对象，写 scrollTop 的 layout effect 只依赖 activeIndex、count、enabled、itemHeight 和 viewport，`packages/react/src/components/internal/useFixedVirtualWindow.ts:16–49`。Vue 每次 bindRef 写入已存位置，`packages/vue/src/components/internal/useFixedListWindow.ts:65–70`。四端用 1,000 项、md 40 px，打开后滚到 39,000，保留查询、候选和活动索引，仅切换外部 open。

**待选方案**　React 固定窗口在滚动节点真实挂载时写回保存值，读取浏览器实际夹取的 scrollTop 与渲染范围同步，沿用现有键盘对齐函数。256 px 控制样本由 0 个可见选项恢复到 Vue 对照的 7 个。只在绑定及几何变化时同步，普通滚动由现有监听更新。

**收益与风险**　中，实测。两类 React 弹层在特定受控重开时可显示一个无可见候选的列表。 检查关闭时渲染卸下、切换无结果或 loading、行数减少导致截断、首开和非虚拟列表。React 两个根与子路径、相应 Demo 消费固定窗口。保留浮层焦点和 SSR 守卫，沿用 Vue 写入滚动位置的行为作为对照。

### D023 React AutoComplete 每次滚动重建全部候选身份

**来源**　C09-F07

**公开面与调用方迁移**　破坏性变更候选。若按选项数组引用缓存结果，原地修改且沿用原引用的调用方应改为替换数组和有变化的对象，例如 setOptions(prev => prev.map(...))，保留稳定 id。若将窗口更新隔离，父级以原引用重渲染仍可检查变化。

**现状**　React AutoComplete 每次渲染执行 filteredOptions.map(autoCompleteOptionIdentity).join，值用于候选同步 effect，`packages/react/src/components/AutoComplete.tsx:227–251,332–340`。滚动更新同一外层组件，`packages/react/src/components/internal/useFixedVirtualWindow.ts:43–49`。React AutoComplete 读 1,000 个不同 id、合计 2,034 次。

**待选方案**　让候选身份同步由候选更新触发，避免仅视窗滚动的渲染做完整身份遍历。沿用稳定候选引用及现有 activeKey 的重新定位。若需保留同引用重渲染行为，隔离窗口渲染。此样本的滚动阶段目标是消除每次渲染 1,000 项 map 和 join，仍允许当前挂载行的 id 读取。未量化时间或 GC。

**收益与风险**　中，估算。现状全列表读取实测，节省量按跳过完整遍历推算。 React 根和 /AutoComplete 的动态 candidates、disabled、受控 query、SSR、外部状态替换及浏览器 pointer。先确认 D019 的身份测试，再评估是否需要保留原地修改、重复 id 与值碰撞的行为。Vue 已以 computed 派生和 watch 同步，`packages/vue/src/components/AutoComplete.ts:234–249,339–343`。

### D024 AutoComplete 与 Mentions 在单次输入重复执行过滤回调

**来源**　C09-F08

**公开面与调用方迁移**　破坏性变更候选。两组件 filterOption 函数的调用次数会减少。依赖谓词副作用的调用方应迁移到查询事件。AutoComplete 使用 React onSearchChange 或 Vue update:searchValue，Mentions 使用 React onSearch 或 Vue search。Core filterAutoCompleteOptions、filterMentionOptions、shouldOpenMentions 的公开返回与参数保留。

**现状**　AutoComplete 在输入 handler 和渲染派生列表过滤，`packages/react/src/components/AutoComplete.tsx:227–229,466–475`、`packages/vue/src/components/AutoComplete.ts:234–236,472–481`。Mentions 的 query handler 与派生列表也重复，`packages/react/src/components/Mentions.tsx:186–189,216–244,255–284`、`packages/vue/src/components/Mentions.ts:193–195,310–334`。

**待选方案**　一次候选派生同时供列表与新查询的首活动项使用。Mentions 的开闭判断仅传已有 query，移除只用于 filteredCount 的 watch 内过滤，保留所需的打开事件接线。样本每次非空输入可省 1,000 次谓词，Vue 仅切 loading 可省 1,000 次。AutoComplete 空查询及 filterOption=false 返回原数组，Mentions 在 filterOption=false 复制数组且空查询会执行自定义谓词。保留这两组 Core 契约，`packages/core/src/utils/auto-complete-utils.ts:191–202`、`packages/core/src/utils/mentions-utils.ts:115–132`。

**收益与风险**　中，估算。现状谓词次数实测，节省量由去重次数推算。 保留外置过滤、前缀空查询、loading 和 empty UI、受控搜索更新被拒绝或延迟、异步候选和 IME。React/Vue 根与 /AutoComplete、/Mentions、专用 spec、Core 用例和 Demo 都消费相关接口。shouldOpenMentions 现有兼容参数有 Core 用例，`tests/core/mentions-utils.spec.ts:104–111`。

### D025 Spotlight 非空查询仍按 recentIds 打破同分并改变限量结果

**来源**　C09-F12

**公开面与调用方迁移**　破坏性变更候选。实现公开 recentIds 的空查询合同会改变非空查询同分的显示位置，并可能改变 limit 内的结果。希望非空同分时按自定义顺序的调用方先排列 items，仍由相关度排序决定不同分数。

**现状**　`packages/core/src/types/spotlight.ts:61–65` 明确 recentIds 只影响空查询。React 与 Vue 无条件先重排 items，`packages/react/src/components/Spotlight.tsx:142–148`、`packages/vue/src/components/Spotlight.ts:178–187`。

**待选方案**　两端遵循 Core 的归一化空查询约定，仅该分支向搜索传最近项排序。保留非空同分的原数组顺序、普通模糊排名和排序后的 limit。recentIds 存在且查询非空时每次搜索少一次 Map、数组复制及排序，未测运行时间。

**收益与风险**　中，实测。公开 prop 的作用范围与文档一致，另可免非空查询的最近项排序。 两端根与 /Spotlight、类型和生成 props 参考以及近期命令快捷键示例。确认空白查询、受控 query 和默认值、空查询最近项、filterItem 按项行为及快捷键优先级。Core orderSpotlightWithRecent 继续供已显式调用者使用。

### D026 TreeSelect 首次键入打开时重复计算同一查询

**来源**　C10-F02

**公开面与调用方迁移**　破坏性变更候选。以纯谓词为 `filterFn` 契约时类型无需改动，同一查询的谓词执行次数会减少。旧写法 `filterFn={(query,node) => { report(query); return matches(query,node) }}` 可将 `report` 移到 React `onSearch={report}`、Vue `@update:search-value="report"` 或外部查询状态的监听，并令 `filterFn` 只返回匹配布尔值。需要观察程序传入的查询变更时，由设置该值的调用方记录。展开事件仍沿原有入口发出。

**现状**　React `useMemo` 依赖 `expandedSet` 等输入，打开 effect 只依赖 `[isOpen]`，设置展开后用当前闭包中的旧 Set 再独立解析，见 `packages/react/src/components/TreeSelect/state.ts:240–257,285–291,495–516`。Vue `computed` 后另外监听打开，先同步设展开再用更新后的 Set 独立解析，见 `packages/vue/src/components/TreeSelect.ts:296–309,416–421,701–720`。在关闭的 4,210 节点样本按 `R`，同查询双端各 3 次解析、3 次过滤、12,630 次 `getParentKeys`。

**待选方案**　让组件的列表、打开初始化取同一轮派生。先把与展开无关的匹配集合和自动展开按树、查询、谓词共用，再从当轮实际生效的展开集合选择可见项。相同成员的内部展开 Set 可保留其身份，同时保留外部展开通知。让打开边沿继续只初始化一次活动项，避免把整个搜索结果当成打开 effect 的触发项。目标数据下相同查询 3→最多 1 次过滤与自动展开，预填查询已有匹配时点击打开可复用已有结果。次数是验收目标，毫秒以两项改动后的组件实测为准。

**收益与风险**　高，实测。当前一次行为有 1–3 次解析，具体取决于是否同时修改查询及展开所有权。去重后的时延取决于 O097 的单次成本。 双端根及 `/TreeSelect` 的 `open`、`expandedKeys`、`defaultSearchValue`、`filterFn`、键入打开、受控回调、活动项和虚拟滚动。Vue 非受控设置同步生效，React effect 持有渲染快照。受控父级接受或拒绝展开、以及两端的 `onExpand` / `update:expandedKeys` 与 `expand` 都要保留。

### D027 Vue TreeSelect 以打开状态挂载时跳过展开和焦点初始化

**来源**　C10-F09

**公开面与调用方迁移**　破坏性变更候选。受影响的是 Vue `/TreeSelect` 的 `defaultOpen=true` 或初始 `open=true` 的 DOM 和焦点行为。旧调用若要求预展开的面板不在挂载时抢焦点，可改为初始关闭，由现有控制流选择打开时机。若需面板已展开且保留自定展开状态，使用受控 `expandedKeys`。若批准同时修正自动聚焦，已展开但保持外部焦点的调用方须在挂载后显式恢复外部焦点。无需变更 props 类型。

**现状**　Vue 的 `localOpen`/`isOpen` 从 props 取初值，挂载时的初始 activeKey 为 `undefined`。`packages/vue/src/components/TreeSelect.ts:261–265,282,304–308,701–720` 的两处 watch 都没有 `immediate`。

**待选方案**　让 Vue 初始打开和关闭变打开走同一套展开和活动项初始化，使用当轮生效的展开值，并在挂载后执行已有焦点逻辑。默认展开属于初始化，优先保留挂载期 `update:open`、`expand` 及模型事件的原行为，明确受控展开仍由调用方决定。可见已选叶从 0→1，活动项和焦点可测。Vue Cascader 的带 `immediate` 打开 watch 已用该原则处理已选路径，普通已打开单选目标可参照其测试。

**收益与风险**　中，实测。初始打开后深层已选项不可见，搜索框和 `aria-activedescendant` 均未得到普通打开时的状态。 Vue 的公开 `open`、`defaultOpen`、`defaultExpandedKeys`、`expandedKeys`、`searchable`、`disabled`、`readOnly`，初始有查询、SSR/hydration、Dialog/Drawer 焦点和受控/非受控回调。需保留 SSR 安全和禁用时的正常焦点管理。`tests/vue/TreeSelect.spec.ts:97` 的 `defaultOpen` 用例改查询后才断言 active。祖先断言用鼠标开，见 `tests/vue/TreeSelect.spec.ts:187`。

### D028 Calendar 日视图每次更新仍扫描隐藏的 12 个候选月

**来源**　C11-F02

**公开面与调用方迁移**　破坏性变更候选。可见日期的可用性保持相同，`disabledDate(date)` 在日视图少收到未展示月份的探测。消费方把请求、计数或状态更新移到自己的数据层或 `onPanelChange`，日期谓词只返回候选日是否禁用。

**现状**　`packages/react/src/components/Calendar.tsx:226–243` 和 `packages/vue/src/components/Calendar.ts:328–341` 在日视图都计算年网格的 roving 项。`packages/core/src/utils/calendar-controller.ts:105–122` 迭代 12 月，`packages/core/src/utils/calendar-utils.ts:204–214` 直到第一个可用日期前逐日构造 `Date`。2026 年、只有 1 月可用、在 1 月 6 日与 7 日间切换受控值，Vue 由 419 降到 84 次谓词调用，React 由 838 降到 168 次。

**待选方案**　只在 `mode === 'year'` 时解析可聚焦月份。沿用 `isCalendarMonthDisabled` 的全月判定和年网格键盘路径。按实测谓词调用量下降约 80%，收益随消费方谓词成本变化。

**收益与风险**　低，实测。单次渲染少 335 次用户谓词调用和相应日期创建。廉价谓词的三轮计时均为 0.10 ms 中位数、0.20 ms P90，未量出时延下降。 两端 Calendar 默认日视图、受控年视图、全部禁用时默认 roving 位置、方向键及 DatePicker 传入的禁用包装，后者位于 `packages/react/src/components/DatePicker.tsx:100` 和 `packages/vue/src/components/DatePicker.ts:585`。用户谓词的调用位置和次数原先可观察。

### D029 React Calendar 跨月目标禁用后在后续翻页抢回焦点

**来源**　C11-F03

**公开面与调用方迁移**　破坏性变更候选。React 使用一次性跨月聚焦，组件无需改 props。应用若需要在条件解禁后把焦点移到某一日，应在那次主动导航完成后明确聚焦目标，避免依赖失效的历史导航。

**现状**　`packages/react/src/components/Calendar.tsx:245–253` 仅在找到启用按钮并聚焦后清 `pendingFocusIsoRef`，第 272 行在跨月时设置。`packages/vue/src/components/Calendar.ts:255–259` 用一次 `nextTick`。

**待选方案**　在尝试一次 DOM 查询前消费 ref。目标不存在或禁用时结束该次聚焦。成功时仍聚焦对应 ISO。改动一处 React effect，保留键盘语义和 Vue 的执行时机。

**收益与风险**　中，实测。消除键盘导航失败后点击翻页按钮时的焦点转移。 React Calendar 及内嵌 DatePicker，用户 `disabledDate` 和 `onPanelChange` 同时变化，月边缘补位格、`Alt+PageDown` 和 RTL 都复用此链。焦点兜底策略可继续由当前 roving 网格控制。

### D030 Calendar 空面板和移除受控时钟的行为两端不一致

**来源**　C11-F04

**公开面与调用方迁移**　破坏性变更候选。React 在有选中值、无有效 today 的边界提前展示选中月。Vue 在受控 `now` 被撤下时从客户端时钟恢复今日标记。固定日期回放或截图继续传稳定 `now`，有固定选中月且需要隐藏今日标记时，可传该视图的 42 格以外的有效日期。

**现状**　`packages/react/src/components/Calendar.tsx:115–120` 随 `nowProp` 变化读取挂载后的系统时钟，`packages/vue/src/components/Calendar.ts:120–127` 只在挂载时发现 `now` 无效才设 wall clock。浏览器用当日作首个有效 `now`，再撤下，React 保持一个 `aria-current="date"`，Vue 从一个变零，两者均保持 42 格。Vue 0→42 格，React 仍为 0 格。

**待选方案**　两端在空 view 时都用同一个初始视图 helper。Vue 仅在挂载及 `now` 转为缺失或无效时更新时钟快照。已有视图继续按 `followCalendarValue` 的年月日判断，维持用户已翻到的月份。范围为两端各一段初始化接线。

**收益与风险**　低，实测。恢复一个实际 prop 切换场景的 ARIA 标记，并统一两个初始化分支。 两端 Calendar、DatePicker 的内嵌 Calendar、SSR 首屏与 hydration。服务端仍使用调用者传入的有效选中值或时钟建立面板，客户端负责读取 wall clock。依赖 DOM 今日标记或自动选中月份的用例要检查视觉和 ARIA。

### D031 TimePicker 打开时两端在缺少 matchMedia 时聚焦不同列

**来源**　C11-F05

**公开面与调用方迁移**　破坏性变更候选。应用不需改 props，键盘流程或测试若约定聚焦 `select`，应在可见移动布局断言 `Hour`，桌面断言选中或首个启用的 hour option。嵌入自定义文档时以实际渲染布局为准。

**现状**　`packages/core/src/utils/timepicker-controller.ts:29–34` 在无浏览器或无 `matchMedia` 时返回桌面，Vue 由 `packages/vue/src/components/TimePicker.ts:368–385` 调用。React `packages/react/src/components/TimePicker.tsx:74–95` 走相反的无 API 分支。Chromium 1280/500 px 原样式下，打开时均在 `data-positioned=false` 且面板 `visibility:hidden` 上尝试聚焦，之后焦点落到 `BODY`。 复核补充（2026-12-11）：Chromium 里两端已构建示例页的 timepicker-01 与源码构造的 Drawer 内 TimePicker 夹具结果相同，`focus()` 都在面板隐藏时调用并落空。两端组件已把 `overlay.positioned` 写到 `data-positioned`（`packages/vue/src/components/TimePicker.ts:782`、`packages/react/src/components/TimePicker.tsx:118`）。

**待选方案**　两端以面板当前可聚焦的 hour option 或 native select 为共同候选，等可见并定位后的首个必要提交执行一次，切换 start/end 仍按该分支重新选候选。用现有 overlay 可见性和焦点工具判断成功，保持关面板取消及按键恢复。用可见性选择可覆盖缺 `matchMedia` 的两档，保持当前 640 px CSS 分支。

**收益与风险**　中，实测。缺少媒体查询 API 的宿主不再因框架默认值而尝试聚焦 CSS 隐藏的控件。也复现了定位前调用 `focus()` 的共同失败。 两端 TimePicker 单值及范围、默认打开、独立 overlay portal 和同源 iframe。若修改共享定位或 `inert`，按 V-K05-03 核对定位前的焦点，并验证关闭后不会重新聚焦旧面板。`tests/setup.ts:31` 默认 mock 媒体，`tests/react/TimePicker.spec.tsx:18` 和 `tests/vue/TimePicker.spec.ts:15` 都有桌面 mock。`e2e/picker-focus.spec.ts:95–111` 手动聚焦面板项才按 Escape。

### D032 CronEditor 的下次运行提示在跨时区 hydration 时不匹配

**来源**　C11-F07

**公开面与调用方迁移**　破坏性变更候选。若将下次运行提示推迟到挂载，SSR 仍有表达式摘要，首屏 HTML 暂无具体下次运行时间。需要服务端输出确定时间的应用可显式按服务端时区生成独立提示，或让提供提示的一端使用应用统一的时钟与时区。

**现状**　`packages/react/src/components/CronEditor.tsx:505–506`、`packages/vue/src/components/CronEditor.ts:523–525` 在首屏调用 `packages/core/src/utils/cron-editor-utils.ts:741–751`，由同文件 :648–674 用本地 `new Date()`、本地日期与小时字段计算。固定 `2026-01-05T12:00:00Z` 和 `0 9 * * *`。

**待选方案**　SSR 和首次 hydration 都渲染确定性的静态规则摘要。仅在 mounted/effect 后向摘要追加由客户端时间计算的下一次运行。不引入 ticking 或新 props。可消除复现场景的两端 hydration 恢复路径。

**收益与风险**　中，实测。两个框架在服务端和客户端时区不同的同一时刻均出现 hydration mismatch。 两端 CronEditor 的有效表达式摘要、表单初值、无效表达式和本地化标签。动态内容出现时不能清掉草稿、重置 focus、改变隐藏表单值或引入重复播报。公开的纯 helper 只涉及 D001 的独立迁移决策。

### D033 SchemaForm 同名条件覆盖在渲染和校验时被字段原条件反向覆盖

**来源**　C12-F01

**公开面与调用方迁移**　破坏性候选。旧调用在 `field.condition` 与 `conditions[field.name]` 同名冲突时实际按原字段条件显示和校验。若恢复注释所述 overlay 优先，行为会变化。需要保留旧效果的调用方可删除冲突的 overlay 条目，或把该条目设为原 `field.condition`。用户决定后再调整。

**现状**　`packages/core/src/utils/schema-form-utils.ts:306` 明确先收集字段条件再按名称由 overlay 覆盖。`packages/react/src/components/SchemaForm.tsx:219`、`packages/vue/src/components/SchemaForm.ts:470` 却将原始 `field.condition` 传给 FormItem，而 Form 已拿到收集后的条件（React `packages/react/src/components/SchemaForm.tsx:357–358`、`:436`，Vue `packages/vue/src/components/SchemaForm.ts:322–323`、`:542`）。传给 FormItem 的是原始 `field.condition`，见 React `packages/react/src/components/SchemaForm.tsx:225` 与 Vue `packages/vue/src/components/SchemaForm.ts:478`。

**待选方案**　在两端 SchemaForm 到 FormItem 的接线中，对每个名字传递收集后的有效条件，保持整条 overlay 按同名字段获胜，并让显示与注册使用同一份条件。保留无 overlay 时字段原条件的行为。已复现的两种框架、各 1 个冲突输入可恢复一致。实际使用频率与节省时间未知。

**收益与风险**　高，实测。两端在同时存在同名条件且条件结果相反时均表现错误，能改变字段是否出现及提交是否通过。影响限于这类冲突，未测受影响应用数量。收益是恢复两端的条件契约，不主张性能收益。 同名条件的 show/disable/required、字段名变化、条件动态替换、外部 controller、隐藏字段与异步校验均受影响。双端 SchemaForm、FormItem、示例及 `skills/tigercat/references/` 的条件说明需核对。DOM 可见性、焦点、ARIA、SSR 与默认条件均需保持原有契约。实现涉及公开语义，应走发布检查。只读分支另见 D034。

### D034 SchemaForm 的只读字段无视隐藏条件且可能被条件必填阻止提交

**来源**　C12-F02

**公开面与调用方迁移**　破坏性候选。旧调用的 `readOnly:true` 字段在 `showWhen` 为假时仍显示，`requiredWhen` 为真且值为空时可能使提交无效。调整为条件控制显示且只读字段不参与校验，会改变现有显示及 `valid/errors`。依赖始终显示的调用方应移除该字段隐藏条件。依赖校验的调用方应把校验移到宿主逻辑。需用户决定后实施。

**现状**　`packages/core/src/types/schema-form.ts:83` 承诺只读字段显示为文本且不校验。两端 `packages/react/src/components/SchemaForm.tsx:203`、`packages/vue/src/components/SchemaForm.ts:441` 在 FormItem 之前直接返回静态文本，未查询 `shown`，也没有注册禁用状态。

**待选方案**　在 SchemaForm 的只读渲染路径读取与普通字段相同的有效显示条件，并在现有表单/引擎接线处排除只读字段的校验，同时保留其文本格式、模型值与输出映射。不要把普通可编辑字段也排除。当前已测 2 框架 × 2 种症状，实际影响范围待测。

**收益与风险**　高，实测。两端各有两个明确复现：本应隐藏的只读文本显示，以及不可编辑的空只读字段阻止提交。影响限于只读与条件组合，仓外频率未知。 字段级及 overlay 条件、嵌套路径、外部 controller、动态只读切换、依赖只读值的其他字段条件、映射结果、提交与焦点顺序均要复核。涉及两端 SchemaForm、Form、Core 条件求值、工作流宿主与 SchemaForm 示例。复核 SSR、键盘/ARIA、i18n、组件参考文档及公开行为，避免借机修改权限模型。

### D035 ColorPicker 取消拖动时仍提交预览色

**来源**　C13-F01

**公开面与调用方迁移**　破坏性。旧调用在 Escape 或 `pointercancel` 后仍收到 React `onChange` / Vue `update:modelValue`，非受控值也被更新。改为取消后不提交会改变事件与表单值。依赖这一结果的调用方应在普通松开时处理颜色，或增加自己的显式确认。是否改变此行为由用户决定。

**现状**　`packages/react/src/components/ColorPicker.tsx:365–395`、`packages/vue/src/components/ColorPicker.ts:340–371` 的 `onEnd` 无条件提交 pending，`packages/core/src/utils/drag.ts:499–503,525–534` 在 Escape 和 pointercancel 传 `cancelled=true`。真实浏览器 plane 从 `#ff0000` 拖至预览 `#cc2929`，两端 Escape、合成 pointercancel 和正常松开均回调一次 `#cc2929`。

**待选方案**　两端 Picker 的结束回调读取 `payload.cancelled`。取消时清预览并恢复已提交值，普通 pointerup 仍提交。每次被取消会话减少一次颜色提交，改善次数取决于实际取消次数。

**收益与风险**　中，实测。现状两端各一次取消拖动均提交一次并使非受控值变化。取消后不提交的结果尚未实现，没有用户发生频率统计。 React/Vue 的受控与非受控、FormItem 的 `onChange`、空值和原色、拖动中禁用/只读、打开浮层的 Escape 与焦点/关闭顺序均须保留各自契约。检查 `examples/example/{react,vue3}/src/examples/color-picker/` 和公开 props 文档。无导出形状变化。

### D036 ImageAnnotation 在结束前丢弃尚未绘制的自由笔画转角

**来源**　C13-F03

**公开面与调用方迁移**　破坏性。以前相同输入可能提交起点与终点组成的直线。保留帧中最后采样后，`onChange` / `update:modelValue` 的 path 点集与保存数据会不同。依赖旧点集的消费方需核对保存、撤销或几何处理，是否更改由用户决定。

**现状**　`packages/core/src/utils/image-annotation-utils.ts:115–152` 的帧合并器保留最后一个 pending。`packages/react/src/components/ImageAnnotation.tsx:357–400`、`packages/vue/src/components/ImageAnnotation.ts:312–353` 在提交前直接 `cancel()`，然后追加松开坐标。

**待选方案**　两端在确认正常结束、仍可编辑且工具未变后，先 `flush()` 待处理帧并读取更新的绘图状态，再追加终点并提交。取消或失效仍丢弃。此方案只保留最后一个 pending move，不恢复同帧先前已被合并的点。本次对照最多多保留 1 点。

**收益与风险**　中，实测。指定同一组浏览器事件时，先刷新 RAF 的对照比未刷新多保留 1 个转角。实际修复后的页面与真实设备出现该帧时序的概率未测。 两端 React ref / Vue 响应状态、不同工具、`minSize` 和最小点距、受控数据、事件顺序、撤销及保存。快速输入、pointercancel、切换工具/禁用时不可误提交。检查两端 ImageAnnotation Example、SVG/ARIA 与移动端指针行为，公开类型不变。

### D037 正常结束拖动时采用哪个坐标

**来源**　C13-F04、C14-F02

**公开面与调用方迁移**　破坏性。给正常结束的笔迹追加末点会改变 `onChange` / Vue `update:modelValue`、`onEnd` payload 的 `strokes` 及 SVG/PNG 输出。消费方若按点数或终点处理签名需核对。是否改变采样契约由用户决定。

**现状**　React `packages/react/src/components/Signature.tsx:353–401`、Vue `packages/vue/src/components/Signature.ts:327–345,364–387` 结束时只传 pointerId，Core `packages/core/src/utils/signature-utils.ts:142–176` 的 finish 不读坐标。浏览器先原生 down `(10,20)`、move `(60,40)`，再合成 pointerup `(140,80)`，两端 payload 均只有 `[(10,20),(60,40)]`，SVG 是 `M 10 20 L 60 40`。

**待选方案**　在两端正常结束且 pointerId 匹配时，用现有 `getPoint` 把 `payload.currentX/currentY` 转为逻辑坐标，若与已有末点不同则追加，再走原 `finishSignatureStroke`。取消仍丢弃活动笔迹。每次坐标不同时增加最多一个保存点。

**收益与风险**　中，实测。指定不同松开坐标的可复现场景下，两端均忽略一个笔迹终点。追加后的效果及真实鼠标或触控的发生率未测。 双端 `begin/change/end` 时序、相同坐标避免零长度重复点、点击成点、DPR 和 resize、受控回显、撤销、导出 SVG/位图及 canvas。修改内容数据但不改变类型或事件参数形状，Example 与数据持久化消费方需核对。

**公开面与调用方迁移**　破坏性。现有 ImageCompare `onChange` / 受控 position 更新和 ImageCropper `onCropChange` / 受控 rect 更新停在最后一次 move。采用不同的正常松开坐标会多一次更新并改变最终位置、裁剪输出。受控调用方按新值更新相应 prop，依赖逐次事件计数的保存或撤销逻辑按最终值归并。同坐标和取消时保持当前事件数。由用户决定该行为是否变更。

**现状**　`packages/core/src/utils/drag.ts:455–471,499–502,519–533` 提供实际结束坐标与 `cancelled`。React ImageCompare `packages/react/src/components/ImageCompare.tsx:190–206`、Vue `packages/vue/src/components/ImageCompare.ts:280–299`、React ImageCropper `packages/react/src/components/ImageCropper.tsx:337–365`、Vue `packages/vue/src/components/ImageCropper.ts:310–344` 只在 move 计算几何。两端 200 px 比较器在 x=100 按下、120 移动、170 松开，均停在 60，松开坐标对应 85。 复核补充（2026-12-10）：同一 `drag.ts` 的另外两个消费方行为不同。Resizable 与 Splitter 的正常松开都已按 up 坐标再提交一次；Resizable 的 Escape 与 pointercancel 回到起始宽度，Splitter 的 pointercancel 提交取消点位置并发 resize-end，只有 Escape 回到起始尺寸。 复核补充（2026-12-10）：Tree 的提案只取最后一次 dragover 的行与位置，真实浏览器在 drop 位置先派发 dragover，最后 move 与 up 不同行只在合成事件下出现，Tree 这一项没有可观察差异。 复核补充（2026-12-10）：Slider 不同，Chromium 里最后 move 为 70、结束坐标为 90 时，两端正常松开与 pointercancel 都停在 70。

**待选方案**　每端每组件让现有 move 解析也处理正常结束，并在与最后已提交值不同的情况下提交。结束先后顺序与 O050 的清理一起验收。每次符合条件的拖动补 1 次几何提交，取消增量为 0。无需引入跨框架调度器。

**收益与风险**　中，实测。两端各复现 ImageCompare、裁剪框移动、东南缩放三个入口。合成序列定量说明位置差，实际发生频率待测。 四个拖动绑定、比较器的 RTL/纵向/步进和 slider ARIA、裁剪比例/最小尺寸、受控的变更去重、CropUpload 确认所用的最后结果、两端示例和键盘路径。`preventDefault`、disabled 和卸载沿用各端契约。

同一决定适用于 Modal 标题拖动、Drawer 缩放、ScrollArea 滑块。Drag、List 和 FileManager 共用的重排控制器须另验目标命中。TaskBoard 使用独立控制器，卡片/列头同时覆盖 HTML5 与触摸路径。Resizable、Splitter（V-C05-04）、Slider（V-C06-05）和 Tree（V-C23-07）先重放最后一次 move 与 up 不同的情形；pointercancel、touchcancel 单独断言。Carousel 与 Gantt 已使用松开坐标。

### D038 Vue ImageCropper 以越界受控裁剪框渲染和输出

**来源**　C14-F03

**公开面与调用方迁移**　破坏性。旧 Vue 调用传入越界或小于最小值的 `cropRect` 时，公开的裁剪框与 `getCropResult().cropRect` 可保留原坐标。对齐 React 后会按有效显示尺寸、最小尺寸和当前比例约束它。消费方把持久化或外部坐标映射到当前显示区域，可以先用 Core `constrainCropRect`。有意要在图外补白的调用方应在自己的输出 Canvas 做该步骤。是否修改受控值的现行解释由用户决定。

**现状**　React `packages/react/src/hooks/useControlledState.ts:46–58` 在读取时执行 React `packages/react/src/components/ImageCropper.tsx:176–189` 的 normalize，生成结果用该框 `:298–313`。Vue `packages/vue/src/components/ImageCropper.ts:160–177` 对提交路径使用约束，`:372–395,556,641–648` 在读取受控值、渲染和导出时可用原值。

**待选方案**　在 Vue 当前框的读取点复用既有 `constrainCropRect`，以同一有效框作为手势起点、绘制框和输出框。首次尺寸未就绪时不提前提交归一值。至少统一本探针中的两组输出，将零宽输入的一次拒绝改成最小尺寸的有效结果。

**收益与风险**　中，实测。相同受控数据的可见框和返回结果不同，零宽时 Vue 还有一次裁剪失败。 Vue ImageCropper、经 `cropperProps.cropRect` 的 Vue CropUpload、旧裁剪框坐标持久化、宿主 resize、比例预设、非受控路径、Composition ref 和两端示例。受控 prop 渲染本身不应发 `cropChange` 或 `update:cropRect`。

### D039 断点记录可跳过另一文件或另一分片配置的数据

**来源**　C15-F02

**公开面与调用方迁移**　破坏性。现有 `resumable: true` 把进度关联到 `name:size:lastModified`，重新选择同元数据的文件也可沿用已完成的索引。提议将组件内重试限制在同一条目、文件和分片计划，新的选择从头上传。使用者应保留同一条目并调用 `retry` 来接续本地记录。有跨选择或跨实例接续需求时，由应用的 `customRequest` 根据服务端上传会话判断哪些分片可用。继续传出原格式 `resumeKey`，调整跳过行为前由用户决定。

**现状**　`packages/core/src/utils/upload-queue-utils.ts:31–33` 的公开 key 只含元数据。`packages/core/src/utils/upload-controller.ts:84,242–281,429–445` 按该字符串保留索引，成功后清除，删除条目不会清除，带 URL 的响应是单次尝试里的局部值。Node 25.5.0 上一个 8 B 文件用 2 B 分片，索引 0 成功并返回 URL，接着索引 1 报错。

**待选方案**　共享控制器按条目维护分片计划和已完成记录，校验 File 恒等与规范化分片尺寸，复用该计划时保留最后一个可用响应，在移除、成功或释放时结束记录。所测更换尺寸场景把缺失的一个 4 B 分片发回，真正的原计划重试仍少发 1 个已完成分片。修订类型源注释和生成的 API 说明，注明会话范围。

**收益与风险**　中，实测。在暂停后更换分片尺寸或替换同元数据文件时，控制器可在未提交该文件完整字节的情况下报告成功。同一文件重试还可能失去先前收到的 URL。 两端 Upload 的 `retry`、`queue` 并发及 `customRequest` 消费 `resumeKey` 和分片索引的调用方。保留同一尝试中最后一个含可用 URL 的响应、FormItem/native submit 所用最终 URL、错误和取消语义。无包子路径增删。

### D040 React Modal 和 Drawer 在触摸移动与松手同批时按旧距离决定关闭

**来源**　C16-F03

**公开面与调用方迁移**　破坏性，公开关闭回调的触发条件变化。旧调用如 `<Modal open={open} mobileSheet onOpenChange={setOpen} onCancel={cancel} onClose={close} />` 与 `<Drawer open={open} placement="bottom" onOpenChange={setOpen} onClose={close} />` 在同批手势中由上一次提交的非零距离决定是否关闭。修复后保留调用方式，按手势当前距离决定，旧的误关或漏关序列无法同时保留。依赖这些事件做持久化或导航的调用方按真实关闭请求更新受控状态，并复测同批越过阈值及回撤。由用户决定变更。

**现状**　React `packages/react/src/components/Modal.tsx:387–416` 将跟手距离写入 state，再在结束回调读最近一次渲染的非零 `sheetOffset`，会挡住已到达的移动。Vue `packages/vue/src/components/Modal.ts:486–518` 读同步 ref。Core `packages/core/src/utils/gesture-utils.ts:219,231–240` 的阈值 35%，400 px 面板门槛为 140 px。 复核补充（2026-12-10）：Drawer 同形，React `packages/react/src/components/Drawer.tsx:370–398` 的 `sheetOffset` 与 Vue `packages/vue/src/components/Drawer.ts:459–480` 的同步 ref 给出相同翻转，回调为 open:false 或 update:false 后接 close。

**待选方案**　在 React 事件处理器里同步记录最新的跟手距离以供释放判定，渲染 state 继续驱动画面。复位、touchcancel 和下次起手同步清理事件侧值。保持 Vue、Core 的阈值、回撤、滚动守卫、减弱动态效果和零值后备规则。这会消除上述每次错误关闭或漏关的一组回调。

**收益与风险**　中，实测。对 400 px 的 Modal 和底部 Drawer，在两种阈值交叉方向均复现关闭判定翻转。实际触摸硬件的触发频率未采样。 React Modal 和 Drawer 根、子路径、受控回调、触屏与对应示例。Drawer 保留 RTL、全屏与非底部关闭轴及实际面板尺寸判定。保留拖标题模式、手势来源守卫、可滚正文、嵌套 Escape、焦点、ARIA/axe 和 SSR。此项仅修同批 move 的陈旧值，稳定非零跟手值优先于不同的松开坐标属于另一项产品决策。

基线保留「非零跟手优先」：先修移动与松手在同一批时误读旧值。改用松开位置或改变关闭阈值另按 D037 的用户决定。

### D041 Modal 与 Popconfirm 的旧确认请求能关闭同实例重新打开的面板

**来源**　C16-F09

**公开面与调用方迁移**　破坏性，改变受控重开后公开关闭回调的触发条件。旧调用如 `<Modal open={open} showDefaultFooter onOk={save} onOpenChange={setOpen} onClose={logClose} />`、`<Popconfirm open={open} onConfirm={save} onOpenChange={setOpen} />`，Vue 用 `v-model:open`、`@ok` 或 `@confirm`。替代调用保持这些 props/事件，异步工作完成后只允许关发起它的当前面板。需要所有请求完成都记录或导航的调用方，应在处理函数的 Promise 结算处记录结果。如业务有意让旧请求关闭新面板，由确认动作的调用方显式更新受控 open。修复后不能依赖组件替旧请求发新的关场事件，执行前由用户决定。

**现状**　React `packages/react/src/components/Modal.tsx:254–275`、`packages/react/src/components/Popconfirm.tsx:148–172`，Vue `packages/vue/src/components/Modal.ts:395–425`、`packages/vue/src/components/Popconfirm.ts:139–141,161–183`，四处 await Core `packages/core/src/utils/confirm-action.ts:32–44` 后直接修改 pending 并请求关闭，缺少打开周期校验。Chromium 让第一次确认 Promise 悬置，受控 open 先 false 再 true，中间确认没有可见 dialog。

**待选方案**　四处在各自绑定层把 pending 与结算归于当前一次打开和当前确认，关闭或卸载使旧请求失效，重开清理上一次 busy。过期结果不能清除当前 pending、发关闭或恢复焦点。Core 只判成功、拒绝、false、preventDefault，继续保持纯结算逻辑。对照场景每次消除一组误关回调。

**收益与风险**　中，实测。对四个组件实现各复现 1 次确认、1 次受控关闭重开、1 个迟到结算使新面板被关。另有 8 条未重开的成功/失败对照。 Modal 与 Popconfirm 双端根、子路径、默认 footer、自定义 footer 的 ok/cancel、Popconfirm 挂载到 WorkflowTimeline 和组件示例。保留 Vue Modal 多 handler 与 preventDefault 的判断以及正常 confirm 的事件顺序。保持当前面板内的点击防重、忙时禁用动作、可用 Escape 与焦点恢复、受控/非受控、SSR 和 axe。

### D042 受控 openKeys 的 Vue Menu 在父级回写前藏起搜索结果

**来源**　C18-F01

**公开面与调用方迁移**　受控 openKeys 签名保持，但父级延迟或忽略回写时搜索结果的可见性会改变。可选择临时展示 searchResult.expandKeys，或严格跟随父级传值。Vue 调用通过 @update:openKeys 回写 :open-keys，React 也回写相应受控值。希望完全控制展示的消费者先验证延迟与拒绝两种输入。

**现状**　Chromium 149.0.7827.55，Apple M4 arm64，Node 25.5.0，esbuild 0.28.1 用双端组件源码与 B00 Core ESM。用 inline Menu 渲染 Home 与 Administration → Roles，控制 `openKeys=[]`，将父级回写延后到下一步操作。 定位于 `packages/react/src/components/Menu/state.ts:122–141,171–185`、`packages/vue/src/components/Menu.ts:333–357,384–396,867–869`、`packages/core/src/utils/menu-controller.ts:116–135`。

**待选方案**　让 Vue 注入给子树的、用于渲染的打开键使用现有 `resolveDisplayedOpenKeys`。传入当前 `openKeys` 与基线 `searchResult.expandKeys`。继续用受控值做开关事件与搜索回写的协调，搜索清空时展示随查询和父级回写收敛。可复用 1 个现有 helper，消除 1 处双端时序差异。

**收益与风险**　中，实测。受控 Vue Menu 的命中项在查询首次提交后即可访问，恢复夹具中的 1 条被隐藏的结果分支。 Vue Menu/SubMenu 的受控与非受控、`openMultiple=false`、搜索清空、已有展开项、折叠与 popup。消费 `v-model:open-keys` 的 `examples/example/vue3/src/examples/menu/04/App.vue:146`、`05/App.vue:118` 与 React 对应示例均保留同样的回写步骤。父级有意延迟回写时，Vue 搜索期间的树展示会立即并入祖先。ARIA、过渡和 SSR 用同一展示值。

### D043 Tabs 溢出菜单可激活已经禁用的标签

**来源**　C19-F13

**公开面与调用方迁移**　破坏性。旧调用是在 `disabled` 的 `TabPane` 进入 More 后点击该项，两端仍发 `tab-click`/`onTabClick`、`change`/`onChange`，Vue 也发 `update:activeKey`。修复后该入口不发。执行前由用户决定。依赖旧事件的消费方应把确实可选的标签设为 `disabled={false}` / `:disabled="false"`，再通过 More 选择。仅需独立动作时把它移到专门的按钮，并从该动作更新受控键，保留真正禁用标签的原声明。

**现状**　React `packages/react/src/components/Tabs.tsx:205–219,632–638` 和 Vue `packages/vue/src/components/Tabs.ts:273–293,728–737` 的标签有禁用状态，Dropdown items 只带 key 与 label，`handleTabClick` 本身不判禁用。Chromium 将禁用的 Gamma 收进 More 后，Gamma 的标签有 `aria-disabled=true`，菜单项无该属性。

**待选方案**　从同一标签记录读取 label 与 disabled，映射到 Dropdown 已支持的 `disabled`，禁用项仍可表明存在但不执行选择。React 现有 label 映射可复用，Vue 可以在原有查找中复用命中的记录。验收把两个端各一次意外激活和焦点停靠点丢失降至 0。

**收益与风险**　中，实测。两端各复现一次禁用项意外激活。活动键落到禁用项时 tablist 失去 `tabIndex=0` 的入口。 双端 Tabs/TabPane、Dropdown、AppShell、受控键，竖向与小容器。明确初始受控键指向禁用项的公开行为交给现有受控入口。说明事件语义，验证禁用菜单项键盘跳过、鼠标不会选中、有效项仍只发原事件，SSR 的首次打开状态一致。

### D044 Pagination 未配置快速跳转校验时双端采用不同默认值

**来源**　C19-F14

**公开面与调用方迁移**　破坏性。建议统一为显式启用，Vue 原调用 `<Pagination show-quick-jumper />` 的输入会在停顿后被夹紧。需要保留旧体验的消费方先改成 `<Pagination show-quick-jumper :quick-jumper-validation="{}" />`，原预算可用 `{ delay: 120, timeout: 250 }` 具名保留，再随版本切换。React 保持可用的 `<Pagination showQuickJumper quickJumperValidation={{}} />`。执行前由用户决定默认行为。

**现状**　React `packages/react/src/components/Pagination.tsx:184–197,245–260` 在未给配置时不创建调度器，Vue `packages/vue/src/components/Pagination.ts:328–342,433–446` 在未给配置时也创建，Core `packages/core/src/utils/pagination-utils.ts:81–140` 的默认 delay 为 120 ms、timeout 为 250 ms，idle 机制可延后回调。在 Chromium 中，100 条、每页 10 条、填 `99` 后等待 450 ms，默认 React 输入仍 `99`，Vue 已变 `10`，两端页面均仍为 1 且无 change。

**待选方案**　Vue 在 prop 缺省时和 React 一样不启用调度器，有配置才创建。取消逻辑、blur/Enter 提交、夹紧目标页和空值按现状设计保留。在未配置的组件中键入无需创建延时任务。不把 120 ms 等待当作性能节省。

**收益与风险**　中，实测。同一输入的编辑行为现在跨两端不同。统一后未请求输入中途改写的 Vue 路径每次输入少一次调度，提交仍归一化。 Vue 根和 Pagination 子路径，以及 List 接线、快速跳转示例、`packages/core/src/types/pagination.ts:85–94`、生成的分页 Props 与 i18n。移除、替换配置和组件卸载时取消前一任务，验证组合输入、有无 native idle 的平台、渲染与事件的初始值。文档中指明新默认与保留旧行为的写法。

### D045 受控页码配合内部 pageSize 时，一次尺寸更改发两条 Pagination 事件

**来源**　C19-F15

**公开面与调用方迁移**　破坏性。旧调用先传 `current={10}` 或 `:current="10"`、开启 `showSizeChanger`，省略 `pageSize`。当用户将每页 10 条改为 20 条、页码夹到 5 时，原来尺寸回调和 page change 都能收到 `(5,20)`。执行前由用户决定。要跟踪尺寸更改导致的夹紧，先把这条逻辑移到 React `onPageSizeChange` 或 Vue `@page-size-change`，Vue 受控页码用 `v-model:current`，普通导航继续监听 `onChange` / `@change`。

**现状**　React `packages/react/src/components/Pagination.tsx:178–182,209–233` 和 Vue `packages/vue/src/components/Pagination.ts:367–378,399–429` 的尺寸处理说只报告尺寸事件，但内部 size 更新让 `totalPages` 改变，旧受控 current 仍在，夹紧 effect/watch 又发 change。Chromium 中 `total=100`、`current=10`、无 `pageSize`、选 20：React 顺序为 size(5,20)、change(5,20)，Vue 为 size(5,20)、update:current(5)、change(5,20)，显示页均为 5。

**待选方案**　在归一化通知入口识别当前一次本地尺寸事务已经报告的夹紧结果，抑制匹配的重复 change。Vue 仍恰好一次通知 `update:current`。外部改 `total`、`current` 或别的页大小导致新无效页时保留单次归一化。每次已复现的尺寸操作少一次导航回调。无需改受控判定、props 或事件签名。

**收益与风险**　中，实测。两端各一次选择都额外发出一条页面导航事件。同时监听两个入口的消费者会看到两次相同页码和条数的数据。 双端 Pagination、List 与 Table 各自的分页交接、外部数据获取、Vue 双 v-model 与 React 回调中同步提交新 current。验证同一批次同时改总数与尺寸、父层拒绝同步、快速连续操作与卸载，避免留下全局抑制条件。更新事件说明和迁移指南。

### D046 Vue Tree 在父级延后回写时只报告最后完成的加载键

**来源**　C23-F13

**公开面与调用方迁移**　破坏性。Vue `update:loadedKeys` 的完整数组契约需要由用户决定。旧调用 `@update:loaded-keys="appendKeys"` 若把最后一项当本次完成项，切换为 `@load="(node) => appendKey(node.key)"`，并用 `v-model:loaded-keys` 接受完整键数组。先迁移按增量消费的监听，再启用与 React 对齐的 payload。

**现状**　Vue `packages/vue/src/components/Tree.ts:400–418` 已登记整个 loadedMap，`update:loadedKeys` 只把当前节点添到 props。React `packages/react/src/components/Tree/state.ts:337–358` 把现有 props 和整个 applied Map 的原始键去重。

**待选方案**　Vue 从已存在的 loadedMap 加 props 生成下一完整集合，并复用 typed key 还原与去重。按完成顺序逐次通知，`load(node, children)` 继续表达单节点。当父级最终采用第二次 payload 时，a 的丢失从 1 个变 0 个。此方案与切换 treeData 后清理加载映射分开。

**收益与风险**　中，实测。同批两个完成时，延后回写的 Vue 父级可遗漏一个已经完成的 key。 Vue `/Tree`、包根、受控 `loadedKeys`、自定义保存和 analytics、懒加载示例与事件文档。保留数字/字符串同文本键、父级预报已加载键、旧树数据迟到请求、孤立失败与节点级 `load`。React 现有同批 case 在 `tests/react/Tree.spec.tsx:941`。

### D047 双端 Tree 对同一非空查询重复全树筛选

**来源**　C23-F14

**公开面与调用方迁移**　破坏性。共用匹配结果会减少公开 `filterFn` 的调用次数。旧式 `filterFn={(query, node) => { report(query); return matches(query, node) }}` 可把 `report` 迁到 React `onSearch`、Vue `@update:search-value`，或程序设置 `searchValue` 的调用点。先让 `filterFn` 只返回布尔值，再启用匹配复用。若先只优化未传自定义谓词的内置匹配，可保留旧回调的访问频次。

**现状**　React `packages/react/src/components/Tree/state.ts:238–272` 与 Vue `packages/vue/src/components/Tree.ts:327–356` 各有一条渲染匹配和一条展开通知路径。两条都调用 Core `filterTreeNodes`，展开通知路径通过 `packages/core/src/utils/tree-controller.ts:197–207`。用双端成品挂载 1,000 节点、100 px 虚拟视窗、40 px 行高，外部查询 `Hit`、展开 `branch`、`autoExpandParent=false`。

**待选方案**　每组树、查询、谓词和模式只派生一次 matched，再让现有展开回写用同轮结果。将稳定匹配和自动展开与受控展开快照分开，保留查询清空时恢复的旧键。样本的单次查询谓词 2,000→1,000、React 仅改变展开时 1,000→0。祖先搜索可复用 O097 的共同方案，耗时不重复记。

**收益与风险**　中，实测。输入同一个查询执行两次全树谓词，React 还在仅修改展开键时执行一次。 双端 `/Tree` 和根、默认和自定义过滤、`subtree`、`match-only`、`autoExpandParent` 切换、实时懒加载数据、受控父级接受/拒绝展开、键盘焦点及 SSR。Vue 当前 watch 未侦听 `autoExpandParent`，修改触发条件之前单独核对。保留 `onExpand`、`update:expandedKeys`、清空查询时恢复次序，核对 Tree 搜索 Demo 和组件生成文档。

### D048 Vue Tree 在受控拖放获父级接受之前先显示重排序

**来源**　C23-F15

**公开面与调用方迁移**　破坏性。若 Vue 改为由 `treeData` 的父级回写决定顺序，旧式 `<Tree :tree-data="items" draggable />` 依赖的本地重排序会改变。先迁移为 `<Tree v-model:tree-data="items" draggable />`，或以 `@update:tree-data="acceptTree"` 在校验获准后更新父级状态，再调整内部受控路径。是否切换由用户决定。

**现状**　Vue `packages/vue/src/components/Tree.ts:597–617` 先写内部 `dropTree`，再 emit `update:treeData` 与 `drop`。React `packages/react/src/components/Tree/state.ts:614–639` 只在未传 `treeData` 或已有内部 `dropTree` 时提交本地顺序。 复核补充（2026-12-10）：成品上复现，父级立即接受时双端在 drop 当拍呈现新顺序；延迟接受或拒绝时 Vue 当拍显示新顺序，React 保持旧顺序到回写。

**待选方案**　若选择父级控制，由两端端口以相同的 `treeData` 所有权决定内部提交，保留 `applyTreeDrop` 的位置与校验。同一个已受控但未接受的操作只发提议事件，待回写才重排。已有可观察差异由一对变为零，运行时节省可忽略。

**收益与风险**　中，实测。父级要审核、等待保存或拒绝移动时，两端呈现不同的顺序。 Vue `/Tree` 与根、拖放和懒加载的组合、Vue `@drop` 与 `v-model:tree-data`、React `onDrop` 与 `onTreeDataChange`，以及虚拟视窗边缘自动滚动和焦点。两端 tree/02 懒加载 Demo 已回写 treeData（`examples/example/vue3/src/examples/tree/02/App.vue:31`、`examples/example/react/src/examples/tree/02/App.tsx:31`）。早期拖放调用若依赖自动落树需迁移。保留 disabled/self drop、重复 key 防护和父级立刻接受的体验。

### D049 卡片显示时仍执行完整隐藏表格及 Vue 的重复标题渲染

**来源**　C24-F07

**公开面与调用方迁移**　破坏性。旧调用为传 `responsiveMode="card"` 的双端 Table，可继续使用相同 props。但隐藏表格上的 `column.render`/Vue 单元格 slot 及 Vue `title-inline` 二次调用将消失，不能保留依赖其次数、顺序或副作用的旧行为。迁移应让渲染函数保持纯计算，把副作用移至事件或生命周期。实施前由用户决定。

**现状**　React `packages/react/src/components/Table.tsx:550,651–693,710–711`、Vue `packages/vue/src/components/Table.ts:525–529,619,635–636` 先调用表头/表体/summary，再决定是否插入表格。卡片时有效表格行窗口为 false。Chromium 成品稳定 1,000 行 × 4 列，更改 `cardFieldGap` 后 React 共调用列 render 8,040 次、Vue 4,032 次，卡片窗口分别 5 / 8 行。

**待选方案**　两端只在实际显示表格树时创建表体及相关 render 结果。Vue 内联标题复用已计算内容。以 1,000×4、单次表格构造推导至少避免 4,000 次不可见 cell render。真实更新次数、time/GC 和 O191 修复后的窗口大小另测，不把 Vue 标题的那一次与整表数量混加。

**收益与风险**　高，估算。卡片窗口内仍按整页渲染隐藏表体，规模越大浪费越大。实测的是调用次数而非时间，节省须试作测量。 Vue slot、React column renderer、summary、受控 props、隐藏表中的副作用、SSR、响应式切换、卡片选择与可聚焦节点。不能在条件分支里改变 React hooks 调用顺序。真实可见表格时的渲染不能减少。

### D050 React 表格切换到卡片后可见记录与选择键错位

**来源**　C24-F08

**公开面与调用方迁移**　破坏性。旧调用示例为 `<Table virtual responsiveMode="card" cardItemHeight={40} onSelectionChange={...} />`，用户先滚表格再进入卡片。修复后相同调用无需改 props，但 `onSelectionChange`、展开、点击或自定义卡片上下文会收到显示行对应的键/源下标，无法保留旧的错位输出。消费方应删除针对错位键的补偿并按真实记录核对。执行前由用户决定。

**现状**　React `packages/react/src/components/Table.tsx:831–868,887–904` 用 `cardHeightWindow.start` 切片，却因卡片时 `effectiveVirtual=false` 把映射 index 从 0 开始。Vue `packages/vue/src/components/Table.ts:744–770` 使用 cardStart。Chromium 30 行、表格虚拟滚动至 400 px 后切卡片，两端范围均 `8-15`、首卡 `row-8`。

**待选方案**　React 以卡片切片起点加 offset 查页键和源下标，供点击、选择、展开和 renderCard 复用。上述选择目标 0 修正为 8。独立确认跨页/排序后的无障碍序号应取页内还是源下标，不把两种语义混同。

**收益与风险**　高，实测。切换后用户可能选择或操作另一条记录。 React 根与子路径、受控选择和展开、重复记录及缺键、分页/排序、表格卡片切换、ARIA、VirtualTable 上层。Vue 的可见行键是本输入的对照，不意味着所有场景两端下标约定一致。

### D051 任一列格式化器改变了其他列的 CSV 值与列集合

**来源**　C24-F09

**公开面与调用方迁移**　破坏性。旧调用是在 Table `columns` 任一项配置 `cellFormatter` 并使用 `exportable`。建议保留调用方式但只格式化该列，其他列按原记录导出。这样不能保留旧版把其他日期/对象导成空串和额外导出操作列的结果。若下游确需旧格式，迁移时给相关列显式配置 `cellFormatter: () => ''`，且在输入记录中显式提供原本缺失的操作字段。执行前由用户决定具体 CSV 合同。`packages/core/src/types/table.ts:319–320` 的“Objects are not dumped”与 CSV helper 的对象 JSON 规则应先统一释义。

**现状**　React `packages/react/src/components/Table/state.ts:586–615`、Vue `packages/vue/src/components/Table/state.ts:523–559` 只要有一个 formatter 就把所有列转成字符串记录。`packages/core/src/utils/w9-data.ts:302–338` 对无 formatter 的 Date/对象返回空串，并为每列构造字段。

**待选方案**　按原记录先决定可导出的显示列，仅对有 formatter 的列调用它。其他列交现有 CSV 规范化。分别测试空数据、非字符串、dataKey、隐藏、render-only 和 page/all/selected。复现样本恢复两个非目标列值并不再多一操作列。无时间收益声明。

**收益与风险**　高，实测。修改一个字段的格式器即影响其他字段，可造成下载数据丢失或 CSV 列数变化。 两端 Table `onExport`/下载、下游 CSV 导入/schema、数据对象序列化、选中导出、重复 dataKey、注入防护和大小限制。保留 BOM、CRLF、文件名与 SSR。Core 两个公开 helper 对 selected 但缺 processed key 的回退语义不同（`table-controller.ts:313–329`、`w9-data.ts:315–338`），不能未经决定擅自合并。

### D052 固定布局下受控列宽被 colgroup 的原始宽度覆盖

**来源**　C24-F10

**公开面与调用方迁移**　破坏性。旧调用如 `<Table tableLayout="fixed" columnLockable columnWidths={{name:200}} columns={[{key:'name',width:80}, ...]} />`。修复后同一调用应采用受控宽度，无法保留之前 80 px 的结果。依赖旧样式的消费方应移除覆盖、或把 `columnWidths.name` 显式设为 80。执行前由用户决定宽度优先级。

**现状**　Core 类型 `packages/core/src/types/table.ts:888–889` 声明 controlled width 与测量共享。两端 header `packages/react/src/components/Table/render-header.tsx:132–140`、`packages/vue/src/components/Table/render-header.ts:105–113` 优先 `widthMap`，body `render-body.tsx:330–334` / `render-body.ts:272–276` 仍用 `column.width`。Chromium 加 `.table-fixed{table-layout:fixed;width:160px}`，两列原始宽均 80、`columnLockable=true`：`columnWidths.name` 从 200 改 60 时，th 行内样式随之变 200→60 px，但 col、th、td 实际宽均一直为 80 px，两端结果相同。

**待选方案**　在列的受控宽度、声明宽度和测量值之间确定唯一优先级，供 header、body、colgroup、sticky 偏移与列窗口一致消费，同时避免 ResizeObserver 反馈循环。样本中 col 应按受控值从 200 变为 60 px，header/body 随浏览器固定布局规则响应并对齐。实测几何允许因剩余空间分配而不同。跨布局、列窗口和真实主题下幅度待测。

**收益与风险**　中，实测。受控宽度不能可靠生效，尤其固定列/列窗口使用不同宽度源。 双端 Table 和组合组件、锁列及列窗口、percentage/auto 宽、受控更新、RTL、几何测量、SSR。需区分内容最小宽造成的正常拉伸。Demo/Props 引用见 `skills/tigercat/references/shared/props/table.md:75`，若说明有变由 `pnpm docs:api` 生成而非手改。

### D053 无格式化器导出仍先读取并转换整张格式化矩阵

**来源**　C24-F11

**公开面与调用方迁移**　破坏性。旧调用是未配置 `cellFormatter` 的 `exportable` Table。新调用无需改 props，但每格不再为被丢弃的格式化矩阵先读取一次。对于有副作用或每次返回不同值的 getter，旧读取次数和 CSV 输出可能不同。迁移为稳定快照或显式 formatter，执行前由用户决定。

**现状**　React `packages/react/src/components/Table/state.ts:586–613` 与 Vue `packages/vue/src/components/Table/state.ts:523–557` 都先求 `resolveFormattedExportRows` 和 `resolveTableExportRecords`，之后才判断是否有 formatter。实际成品在 1,000 行 × 40 列、无 formatter、每字段计数 getter、导出 all：两端各读取 80,000 次并生成 1,001 行 CSV。加一个 formatter 的另一分支各读取 40,000 次、formatter 调 1,000 次。

**待选方案**　在选择格式化分支之前判断 displayColumns：无 formatter 仅求原始记录并序列化，有 formatter 仅求该路径需要的行。无 formatter 样本字段读取理论目标 80,000→40,000。不得改变 selected 缺键语义、列可见性与 CSV 安全处理。

**收益与风险**　中，估算。稳定数据时读取次数有实测，CPU/内存和异步下载体验没有计时对照。 两端 Table `onExport`、page/selected/all、具有 getter 的数据模型、排序/过滤/隐藏列、空数据、SSR 与下载。对不同 helper 的 selected 缺键回退必须独立保留。不要把 formatter 分支的读取节约与 D051 的修正重复计量。

### D054 VirtualTable 缺省 overscan 使 Vue 多挂载行

**来源**　C25-F01

**公开面与调用方迁移**　破坏性。建议 VirtualTable 两端共同缺省为 2。Vue 现有省略 `overscan` 的调用若依赖 5 的预渲染带，升级前显式写 `:overscan="5"`。子路径用法及显式数值的含义保持。需用户决定变更时机。

**现状**　两端包装均用 `?? 2`（`packages/react/src/components/VirtualTable.tsx:42–49`、`packages/vue/src/components/VirtualTable.ts:49–59`）。Vue 在包装层解析 `props: tableProps` 时已取缺省 5（`packages/vue/src/components/VirtualTable.ts:13–17`、`packages/vue/src/components/Table/props.ts:239`）。`virtual` 探针用 200 px 视口、40 px 实测行高、无分页。

**待选方案**　在 VirtualTable 包装层为 Vue 覆盖这一个 prop 的默认值，依据两端已写入的回退值 2，同时给共享 `VirtualTableProps` 属性补公开默认说明。Table 自己用 5（`packages/react/src/components/Table.tsx:113`、`packages/vue/src/components/Table/props.ts:239`）。前述 Vue 样本分别减少 3、6 个数据行节点。横向中间列也读同一数值，未把节省叠加计数。

**收益与风险**　中，实测。30 行的实挂载对照中，改用显式 2 对应 Vue 首屏 10 → 7 行、滚到 400 px 时 15 → 9 行。React 用同一默认。只量化挂载节点，滚动平滑度待测。 React/Vue 子路径与根、Vue 声明、VirtualTable Demo、焦点导航、SSR 首屏和横向列窗口。视口边缘滚动时缓冲变小，高负载页面按实际滚动验证。共同 props 的 JSDoc 走 `docs:api`，Vue prop 默认变更核对 `api:baseline`。 复核补充（2026-12-11）：滚动平滑度已补测。Chromium 149、5,000 行 × 8 列 VirtualTable、400 px 视口、每格渲染成本约 62 µs，5 轮：Vue 缺省 5 时顶部挂载 15 行，每帧 4 行滚 200 帧与每帧 16 行滚 150 帧的帧间隔 p95 为 19.2 / 20 ms，超过 20 ms 的帧为 7 / 17 帧；显式 2 时顶部挂载 12 行，p95 均为 10.4 ms，没有超过 20 ms 的帧。React 缺省 2 时 p95 均为 10.1 ms、没有超过 20 ms 的帧，显式 5 时超过 20 ms 的帧为 7 / 9 帧。聚焦首行后连按 120 次 ArrowDown，四种配置的焦点都逐行到第 120 行且始终在视口内，滚动位置序列相同。四种配置都没有超过 50 ms 的帧。

### D055 工具栏缺省分页与显式空配置的回写不同

**来源**　C25-F04

**公开面与调用方迁移**　破坏性。建议让省略与传 `{}` 一致。现有监听方要把首个 pageSize 改变逻辑接到 `onPageSizeChange` / `@page-size-change`。需要保留旧页码的调用方改由受控 `pagination.current` 决定搜索后的页码。旧版本立即可用 `pagination={{}}` 或 `:pagination="{}"` 取得预期行为。需用户决定发布时机。

**现状**　文档承诺默认开启、pageSize 10，改大小只发 size 事件，且本地搜索回第一页（`skills/tigercat/references/shared/props/data-table-with-toolbar.md:18`、`packages/core/src/types/table-toolbar.ts:310–323`）。两端对省略的配置置 null，跳过重置，并把前一个 size 初始化为 undefined（`packages/react/src/components/DataTableWithToolbar.tsx:125–129,226–244,255–258,309–315`、`packages/vue/src/components/DataTableWithToolbar.ts:146–150,232–250,261–280,320–326`）。`pages` 探针用 30 行、23 行匹配 `Match`，第 2 页搜索后，省略继续显示 `Match 10`，空配置显示 `Match 0` 且多发 `{current:1,pageSize:10}`。

**待选方案**　从 Table 同一默认分页来源初始化前一 size、页码与开启状态，只有 `false` 短路。保持 `current` 受控回写、局部状态、remote 和已有大小选择事件边界。每次有影响的交互恢复一次正确回写，未估计请求量或耗时。

**收益与风险**　中，实测。两端缺省时均漏发一次回到第一页的事件，且第一次选择每页条数发错事件。超过一页数据的本地搜索和依赖分页事件发请求的用法可观察。 两端 wrapper、独立 Table 与 Pagination、远程查询、受控分页和默认不传的现有 Demo。应核对后续 prop 刷新只在实际 size 改变时更新比较基准，避免新配置引用触发额外视图重算。

### D056 移除 query 控件后已提交条件仍过滤数据

**来源**　C25-F06

**公开面与调用方迁移**　破坏性。曾通过保留已提交条件并移除控件来继续筛选的调用方，改由父级把有效条件显式交给工具栏 `filters` 或父级数据查询，再移除 `query`。迁移后行为有明确来源，需用户决定兼容窗口。

**现状**　当前字段约束的是 draft 的读取、事件与摘要（`packages/core/src/utils/table-toolbar-utils.ts:243–255`、`packages/react/src/components/DataTableWithToolbar.tsx:203–219,559–581`、`packages/vue/src/components/DataTableWithToolbar.ts:606–638`）。本地视图仍合并全部旧的 submittedQuery（`packages/react/src/components/DataTableWithToolbar.tsx:211–219`、`packages/vue/src/components/DataTableWithToolbar.ts:220–227`）。

**待选方案**　本地视图按当前生效的 query 字段键读取已提交的标量。折叠时保留条件，移除字段才停止应用。保留 draft/submit/reset 的生命周期。对照移除后恢复另一条可见记录，不新增第二套查询状态。

**收益与风险**　中，实测。两端能出现控件与摘要均已消失、仍少一半行且用户无处重置的状态。 两端 query API、Vue `getQueryValues`、动态 fields、折叠摘要、remote submit/reset 和 `filtersExtra` 的数据源。定义同键工具栏过滤与 query 条件的优先级时，先保留当前有效字段的行为。

### D057 自定义导出在两列共用 dataKey 时覆盖格式化值

**来源**　C25-F07

**公开面与调用方迁移**　破坏性。最小修复建议在准备自定义载荷时拒绝重复的有效字段键，沿现有 `onError` / `@error` 报告。旧调用若确实要写两列，给两列各用独立 `dataKey` 并从原行复制原值，如 `rows.map(row => ({ ...row, before: row.v, after: row.v }))`，两列分别读 `before`、`after`。内置格式原本可写出两列，仍可直接使用。上线前由用户决定从静默覆盖改为报错。

**现状**　`sanitizeDataExportRows` 在每个列上调用 formatter 后写 `next[column.dataKey || column.key]`（`packages/core/src/utils/data-export-value.ts:157–174`），而内置按列取值并写每格（`packages/core/src/utils/data-export-value.ts:176–185`、`packages/core/src/utils/data-export-utils.ts:380–391`）。`dataExport` 探针用不同 key 为 before/after、共用字段 v，formatter 按列前缀返回。

**待选方案**　在 Core 自定义载荷转换处以同一 `dataKey || key` 做一次必要的列校验，保留输出对象形状、单列多个格式和 formatter 调用契约。别名迁移后两列各保住一个值。对故意重复字段的下游负担未估计，不登记改成新载荷的收益。

**收益与风险**　中，实测。双端内置 CSV 样本保有两个不同的格式化值，自定义路径只保有末列对应的一个值，输出可能在无错误提示的情况下失真。 Vue/React DataExport、`/utils/data-export` 公开 `sanitizeDataExportRows` 与共享 TableColumn、工具栏选中行导出示例、单按钮和多格式菜单、错误事件与 busy 解锁。注意列隐藏或 render-only 列先被剔除，仅检查实际导出列。Table 自带 CSV 无需采用拒绝规则。

### D058 导出等待首帧时 Vue 会使用后来替换的导出数据

**来源**　C25-F08

**公开面与调用方迁移**　破坏性。共同语义建议取触发时的列、数据、文件名及策略引用。当前 Vue 调用者若要导出异步刷新后的结果，先等待更新完成再触发 `export(format)`。需要用户决定从发生时刻的旧行为切换的版本。

**现状**　React click/ref 的闭包在 `yieldDataExportFrame` 前已有 props，之后仍用这些值（`packages/react/src/components/DataExport.tsx:105–145,147–162`）。Vue 首帧后读取 `props.customExport`、列、数据、格式化设置，内置路径在等待模块后才读取（`packages/vue/src/components/DataExport.ts:151–196`）。

**待选方案**　Vue 在接受导出请求时先捕获当前输入引用，再进入共用异步序列。保留先显示 busy、浏览器让步和仍可重试的 promise。目标是一笔请求与一组输入一致，不引入整表复制或冻结记录。

**收益与风险**　中，实测。两端相同点击流程可能导出不同批次的数据或文件名，影响工具栏快速切筛选或替换数据的调用。 两端程序化导出和按钮、Vue 异步数据、局部隐藏列、formatter、customExport、错误和完成事件。对同一引用原地修改的调用方，捕获引用不保证深快照。按现有数据契约验收。

### D059 Area 堆叠会丢弃同值不同类型的横坐标数据

**来源**　C26-F04

**公开面与调用方迁移**　破坏性。Core 根 `stackSeriesData` 的结果也会改变。受影响的是同一字符串化值出现不同原始类型的输入。旧调用保持函数签名。确实希望分属两列时，先给两种类别传互异的字符串，例如 `n:1` 与 `s:1`。依赖当前零填充结果的外部调用需先显式清理重复键或固定旧版本，由用户决定迁移。

**现状**　`packages/core/src/utils/chart/format.ts:34–76` 对 x 值并集按 `String(x)` 去重，系列 lookup 却用原始 x 读写，另一类型会得到合成 `y:0`。`packages/core/src/utils/chart/layout.ts:616–639` 只为原始 datum 建交互点。 复核补充（2026-12-11）：发货 Core 的 `stackSeriesData` 收到数字 1 的值 2 和字符串 1 的值 3 时，第二系列返回补零点 y0=2、y1=2。

**待选方案**　Core 同一 lookup 中用并集相同的 key 规范，为 lookup 返回真实 datum，正常保留原始 x、引用及序号。保持系列内部同 key 取首项、缺位合成零、分开正负累加，预计两处 key 读写局部替换。Core 对象 x 的字符串碰撞、同系列的重复 x 和输入次序应按契约复核。

**收益与风险**　中，实测。保留实际数据及可命中、可聚焦的标记，与分类坐标现有键口径一致。 Core `stackSeriesData`、`layoutAreaSeries`，双端 Area `stacked` 全数据域、点回调、键盘、tooltip formatter 与数值/分类 x，Demo 及文档。旧版本混合同键的可见零带在修复后可能变为真实带。

### D060 触摸取消后下一次看板拖动会移动上一次的卡

**来源**　C30-F01

**公开面与调用方迁移**　破坏性。旧 React `onCardMove` / Vue `@card-move` 及列数据回调在取消后的下一次成功拖动可能提交上一次的卡。修复后由第二次手势的源卡决定 `cardId`，取消本身没有移动提案。消费方按最终事件的卡 ID 和列写入，按取消结束这一手势，允许下一次触摸独立提交。由用户决定发布此行为变更。

**现状**　两端卡、列头只绑定 start/move/end。Core 监听板内的非被动 `touchmove`，仅检查 tracker 的 `engaged`，`onTouchEnd` 保留该值。 Core 位置为 `packages/core/src/utils/task-board-drag.ts:293–301`（板级非被动 `touchmove`）与 `packages/core/src/utils/task-board-drag.ts:441–449`（`cardTouchEnd`），tracker 的 `onTouchEnd` 在 `packages/core/src/utils/task-board-utils.ts:528–532` 保留 `engaged`，三个文件都没有 `touchcancel` 监听。定位于 `packages/react/src/components/TaskBoard.tsx:114`、`packages/react/src/components/TaskBoard.tsx:345`、`packages/vue/src/components/TaskBoard.ts:363`。

**待选方案**　在控制器现有板级监听中让活跃手势的 `touchcancel` 进入已有取消收尾，同时撤掉待执行的触摸 RAF，随 dispose 解绑。滚动拦截同时要求 tracker 的 `active && engaged`。按探针每次取消归零 1 个残留拖动标记，恢复随后的列体滚动，把第二次手势的 1 次错误提交改为 1 次正确提交。

**收益与风险**　中，实测。两端各复现 1 次错误卡片提交。普通完成后，紧接的列体滚动事件也会被仍处于 engaged 的旧会话拦截。 双端 TaskBoard 卡片与列头、受控和非受控列、异步移动校验、移动端列体滚动、普通放下、Esc、键盘和卸载。沿用 tracker 公开的结束快照，保持 SSR 在挂载前不触 DOM。使用包根或 TaskBoard 子路径的双端看板 Demo 都需验收。 复核补充（2026-12-11）：移动端列体滚动验收分两类情形分别记触发率。Chromium 模拟触摸下，落在卡片间 12 px 间隙的滑动会被调整到下一张卡并变成拖动；拖动提交过一次后，列体上的滑动全部被 preventDefault，点一张卡后才恢复滚动。

### D061 触摸放到另一块看板时，来源看板的同名列会收卡

**来源**　C30-F02

**公开面与调用方迁移**　破坏性。旧调用在空白处或另一看板的同 ID 列放下，可能收到源看板的移动与列数据回调。采用板内命中后，此类放下没有提交。依赖旧行为的调用方可将意图中的列放在同一 TaskBoard。需要真正跨板移动的应用可在已有自定义交互中明确维护两块受控 `columns`，以各板身份和卡 ID 提交。由用户决定发布此行为变更。

**现状**　`findColumnFromPoint` 收到 `boardEl` 后从全局 `document.elementFromPoint` 查最近列，类型化列 ID 在共享 WeakMap。控制器有命中才写目标，空白命中继续持有旧目标。a1 从 A 的列 a 拖到 B/b，等两帧后在**同一坐标**松手，双端事件均为 A 的 `[a1,a,b,0]`，B 为 0 次。 定位于 `packages/core/src/utils/task-board-utils.ts:547`、`packages/core/src/utils/task-board-utils.ts:408`、`packages/core/src/utils/task-board-drag.ts:427`。

**待选方案**　在 TaskBoard 控制器判定触摸列属于本板，排除嵌套板自己的列。未命中本板有效列时用现有 `setDropTarget` 清空，保留公开 `findColumnFromPoint` 入口。探针中的板外移动各由 1 次错提案降为 0 次，板内有效移动仍提交 1 次。

**收益与风险**　中，实测。双端每次复现均多提交 1 次源板移动。外部板数据保持原状，错误落点是源板内的列。 双端 TaskBoard 与控制器、嵌套板、自定义卡片和列 footer、同名数字/字符串列、空列、过滤索引映射、WIP、`beforeCardMove`、受控回写。保留每板 ID 及 HTML5 DataTransfer 校验，DOM 查询仍限于挂载后的浏览器。Drag 的 `crossContainer` 属于自己的公开契约。 复核补充（2026-12-11）：验收加入移动端列体滚动，两类情形与触发率记法见 D060。

### D062 ActivityFeed 日期组在服务端与浏览器跨日时 hydration 不匹配

**来源**　C31-F04

**公开面与调用方迁移**　缺省或无效 timeZone 下服务端日期组的首屏日界改变。迁移为两端显式传入同一有效 IANA 时区，例如 timeZone="Asia/Shanghai" 或 timeZone="UTC"。时间值使用带偏移的 ISO 或 epoch。需要本地日期者决定挂载后再切浏览器时区，并单独验证无偏移字符串及 DST。

**现状**　双端 `groupByDate` 在首次渲染直接调用 Core `groupActivityByDate`。无效或缺省时区使 `resolveCallerTimeZone` 返回 null 后，`activityDateTitle` 使用宿主本地 `Date` 字段。 定位于 `packages/react/src/components/ActivityFeed.tsx:389`、`packages/vue/src/components/ActivityFeed.ts:545`、`packages/core/src/utils/w9-data.ts:1341`。

**待选方案**　在 ActivityFeed 日期组入口统一约定首屏日期使用有效显式时区或稳定的 UTC，挂载后缺省才改用浏览器时区。无效的显式值使用确定性日期桶，行时钟照现行规则留空。Core 的公开 `groupActivityByDate(items, timeZone)` 调用默认语义可继续保留，范围限日期组接线。对已带偏移的 ISO、epoch 或 Date，以独立于宿主的年月日生成首屏标题。按冻结的输入预计消除 SSR 恢复路径，并保留无日期项、已有标题和组内顺序。

**收益与风险**　中，实测。以同一条 ISO 活动复现两个框架的跨时区 hydration 修复和标题变动。 双端根和 `/ActivityFeed` 的 `groupByDate`、服务端 HTML 与 JavaScript 禁用场景、显式区域日期对象和 ISO 输入、深夜跨日和 DST、初始公告、组按钮与列表焦点。没有偏移量的日期时间字符串还会在 Date 解析时读取宿主时区，进入实现前单独核对接收契约。后续变更需同步时区 Props 文档与迁移，检查生成文档和 Demo。 `skills/tigercat/references/shared/props/activity-feed.md` · `packages/core/src/utils/date-utils.ts:960`

### D063 Comment 显式必填时仍发出缺少意见的动作事件

**来源**　C33-F05

**公开面与调用方迁移**　破坏性。修复会改变 `commentRequired: true` 的 Comment 调用时点与 payload。旧宿主若依赖立即事件来打开自有意见表单，可为该项显式传 `commentRequired: false`，保留宿主收集，再按节点政策向 reducer 传非空意见。切换内建收集时改为消费 `payload.comment`，并移除第二个宿主弹框。

**现状**　契约声明非空意见在事件前必填。Core `shouldOpenWorkflowActionLayer` 对必填为真，`shouldShowWorkflowActionCommentInput` 先因 comment 返回假，`getWorkflowActionConfirmCopy` 返回 null。 定位于 `packages/core/src/types/workflow-action-bar.ts:41`、`packages/core/src/types/workflow-timeline.ts:461`、`packages/core/src/utils/workflow-timeline-utils.ts:1037`。

**待选方案**　让 shared comment-required 判定在必填时产生一致的意见框和确认 copy，两端直接和 More 沿用已有 `assertWorkflowActionComment`、payload、错误和清理流程。可用现有 comment label 和 required 文案。无有效必填要求的 Comment 仍用现有即时提交语义。若调整对外导出的 Core 文案／意见框 helper，迁移说明记录显式必填输入的新返回值。 `packages/core/src/utils/workflow-timeline-utils.ts:1161` · `packages/core/src/utils/workflow-timeline-utils.ts:1266`

**收益与风险**　中，实测。直接按钮和 More 两条入口能履行必填约定，避免 UI 发出缺 payload 的动作后由 Runtime 拒绝。触发条件是 Comment 的 item、bar 标志或经 buttonPolicy 转换的单项要求。 独立 ActionBar、Timeline 内建条、Shell 与 Viewer Demo 的宿主动作、早前把 Comment 事件当 opener 的外部消费者。按钮层优先级为 item → bar → 动作默认，reducer 仍以当前节点政策为准。两层分别验。保留 More 锚点、失效 item 关闭、Escape 与焦点恢复，保持 Vue/React 共用文案和 aria-required。 `examples/example/react/src/examples/workflow-detail-shell/01/App.tsx:82` · `examples/example/vue3/src/examples/workflow-detail-shell/01/App.vue:82` · `e2e/interaction.spec.ts:85`

### D064 MCP 随包和镜像的两份元数据重复发布 404 个 SHA-256 摘要

**来源**　T03-F03

**公开面与调用方迁移**　破坏性。直接读取 `snapshot/version.json` 或 Pages `version.json` 的消费方须把 `files` 查询迁到相邻 `manifest.json.files`。`version`、`commit`、`algorithm` 与原有文件地址可继续使用。字段移除前由用户决定。

**现状**　`scripts/write-mcp-manifest.mjs:16–54` 将同一份排序后的哈希对象写入两处，由 `scripts/sync-mcp-snapshot.mjs:11–22` 与 `.github/workflows/deploy.yml:68–77` 共用。复算了 404 个文件的 SHA-256，两份 `files` 的键和值与实物完全一致。`version.json` 51,234 B，`manifest.json` 51,218 B，前者多 `commit` 字段。

**待选方案**　以 `manifest.json` 为唯一哈希清单，生成脚本只在 `version.json` 保存 `version/commit/algorithm`。新版 CLI/MCP doctor 对带版本元数据的包检查 `manifest.json` 可读、结构及版本相符。遇到旧版的完整 `version.files` 继续识别并校验。隔离包 `version.json` 由 51,234 B 降到 66 B。npm pack 同为 410 文件，从 255,968/1,226,304 B 压缩/解包降到 237,246/1,175,136 B。最终 doctor JS 的差额待构建核对。

**收益与风险**　中，实测。隔离 pack 仅精简 `version.json`，减少 18,722 B 压缩、51,168 B 解包。该差额来自资源，已发货的入口 JS 没有参与对照修改。 Pages 对外链接 `version.json`，徽章当前只取 `.version`（`examples/mcp/index.html:282–285,321–330`）。`packages/mcp/src/index.ts:14` 暴露 `packagedSkillRoot`，包外脚本可直接读元数据。应在同一发布说明标出 `manifest.json` 及切换方式，再更新 writer 的两处产物和 doctor。旧 CLI 在无 `files` 时只比版本。纯仓库 `--root` 的诊断可无包元数据，远程则应继续拒绝版本、manifest 或正文摘要不符的镜像。
