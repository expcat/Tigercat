# 窗口、滚动与拖放

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

修复动态高度、滚动及手势订阅的生命周期，按窗口准备数据，覆盖取消与卸载。

## 前置与顺序

先验证共享偏移缓存、异常清理与基准入参，再测 Tree、List、TaskBoard 的绑定；正常松手、取消、父级接受是三个独立场景。

## 任务表

| 编号 | 波次 | 端   | 任务                                                                             | 来源    | 可观察验收                                                   |
| ---- | ---- | ---- | -------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------ |
| O049 | W1   | Core | 可变行高与条目数一起变更时复用旧偏移                                             | K08-F01 | 动态高度与数量一起变更时，新窗口偏移与逐项计算相同。         |
| O050 | W1   | Core | 拖动结束回调抛错时文档监听和选区锁残留                                           | K08-F02 | 结束回调抛错后监听、选区锁和会话都释放。                     |
| O051 | W1   | 双端 | 已卸载的 React hook 与已停止的 Vue scope 仍能启动拖动                            | K08-F03 | 已卸载 hook 或停止 scope 不能再启动拖动。                    |
| O052 | W5   | 测试 | 拖动状态与回调测试可合并六次重复准备                                             | K08-F04 | 少六次重复准备，异常、取消和正常结束受保护。                 |
| O053 | W1   | Core | 拖动默认配置维护两份相同的七个字段                                               | K08-F05 | 默认七个字段在共享控制器和适配入口一致。                     |
| O079 | W2   | 双端 | Vue Masonry 数值或响应式列配置变化都会重绑根观察器                               | C05-F03 | 只改列数时复用根观察器，真实宽度变化仍响应。                 |
| O080 | W2   | 双端 | Vue List 空数据加载时提前插入 Empty                                              | C05-F04 | Vue 空数据 loading 不提前渲染 Empty，结束后可见。            |
| O081 | W5   | 测试 | Masonry 默认渲染的两组断言重复挂载相同输入                                       | C05-F05 | 默认 Masonry 共用挂载，保留容器、条目与布局断言。            |
| O082 | W5   | 测试 | Vue List 网格测试用无效字符串配置边框                                            | C05-F07 | 用有效布尔属性切换 Vue List 边框，两种 class 均断言。        |
| O156 | W2   | 双端 | ScrollSpy 渲染 section 数据属性时重新解析未读的滚动根                            | C20-F01 | 渲染 section 属性时不读取无关滚动根。                        |
| O157 | W2   | 双端 | Affix 无 IntersectionObserver 时同一次滚动重复读三次位置                         | C20-F02 | 无 IO 的单次滚动只读一次位置，固定状态仍正确。               |
| O158 | W2   | 双端 | Affix、Anchor、BackTop 和 ScrollSpy 的 iframe 容器回退到外部窗口                 | C20-F03 | 四个组件在 iframe 解析并监听实际容器，卸载均清理。           |
| O159 | W2   | 双端 | 支持 scrollend 时程序化滚动锁仍接收无操作的 scroll                               | C20-F04 | 使用 scrollend 时程序化锁不订阅空 scroll；无支持时回退有效。 |
| O160 | W5   | 测试 | Anchor Core 测试可合并重复滚动夹具并区分两种激活规则                             | C20-F05 | 一次夹具仍能区分两种激活规则，并验证真实滚动。               |
| O161 | W2   | 双端 | Vue ScrollArea 在原生滚动或尺寸回调前用旧进度计算横向键盘步长                    | C20-F06 | 原生横滚或 resize 后立即按键使用最新进度。                   |
| O162 | W2   | 双端 | BackTop 在溢出祖先内挂载后重绑同一滚动根                                         | C20-F07 | 挂在 overflow 祖先的 BackTop 只订阅一次同一滚动根。          |
| O163 | W2   | 双端 | ScrollSpy 更新活动项时逐条线性查找嵌套深度                                       | C20-F08 | 更新活动项复用嵌套深度，aria-current 与活动节点相同。        |
| O164 | W5   | 测试 | 两端轮播箭头与字幕禁用悬停可各少一次独立挂载                                     | C21-F01 | 两端减少轮播箭头/禁用悬停的重复挂载并保留实际交互。          |
| O165 | W2   | 双端 | 嵌套 Marquee 会改写内层克隆并重复触发外层观察器                                  | C21-F02 | 外层 Marquee 不改内层克隆，嵌套稳定后观察器停止自触发。      |
| O166 | W2   | 双端 | Marquee 只切换暂停状态也会重建所有克隆和内容监听                                 | C21-F03 | 单纯暂停不重建克隆与监听，真实内容变更仍同步。               |
| O167 | W2   | 双端 | Carousel 的两帧过渡任务会在卸载和后续翻页后继续执行                              | C21-F04 | 卸载或第二次翻页后旧两帧任务不再改 DOM。                     |
| O168 | W2   | 双端 | 暂停选项关闭期间离开 Carousel 或 Marquee 会留下过期暂停状态                      | C21-F05 | 暂停选项关闭时离开再打开，不遗留旧暂停状态。                 |
| O169 | W2   | 双端 | Carousel 的 fade 向后切页沿用滚动预摆位并跳过透明度过渡                          | C21-F06 | fade 向后也有 opacity 过渡，reduce 或 speed=0 仍即时。       |
| O170 | W2   | 双端 | Marquee 的工具类覆盖了 reduced-motion 的隐藏克隆与手动滚动                       | C21-F07 | 减少动效时不显示克隆，原稿可以手动滚动。                     |
| O171 | W2   | 双端 | React Carousel 缩短后恢复页数会跳回已经截断的非受控索引                          | C21-F08 | 缩短再恢复页数后，非受控轮播保持已钳制的位置。               |
| O179 | W1   | 测试 | 树微基准的三个搜索 case 跳过真实祖先查找                                         | C23-F01 | 树基准确实查祖先并执行真实类名计算，返回样本有效。           |
| O180 | W2   | 双端 | Tree 懒加载的 busy 状态落到键带前缀的另一行                                      | C23-F02 | 键含前缀时 busy 只落到正在加载的树行。                       |
| O181 | W2   | 双端 | React Tree 把未命中按键两次写入字母导航缓冲                                      | C23-F03 | 一个未命中字符只写入一次缓冲，后续字母查找正确。             |
| O182 | W2   | 双端 | Vue VirtualList 卸载后仍保留滚动容器的尺寸观察                                   | C23-F04 | Vue 动态列表卸载时断开实际滚动容器的尺寸观察。               |
| O183 | W2   | 双端 | InfiniteScroll 在一次重试未完成时仍再次调用加载回调                              | C23-F05 | 连续重试只发一个请求；失败后再点能发第二个。                 |
| O184 | W2   | 双端 | InfiniteScroll 无 IntersectionObserver 时首次成功后不再自动加载                  | C23-F06 | 无 IO 时首次成功后离开再滚入可继续自动加载。                 |
| O185 | W2   | 双端 | React VirtualList 的动态行在尺寸稳定时逐帧重绑 ResizeObserver                    | C23-F07 | React 动态行尺寸稳定时不逐帧解绑重绑。                       |
| O186 | W2   | 双端 | Vue VirtualList 的动态行长高后等待父组件更新才校正窗口                           | C23-F08 | Vue 行长高后无需父级更新就校正窗口。                         |
| O187 | W2   | 双端 | VirtualList 的固定行诊断在通常挂载路径没有可供读取的行                           | C23-F09 | 固定行诊断读取真实挂载行，行高不符时可检测。                 |
| O188 | W2   | 双端 | 动态 VirtualList 滚过 23 个可见项时仍生成 10 万个位置键                          | C23-F10 | 稳定十万项滚动不生成整表位置键，窗口键与高度正确。           |
| O189 | W2   | 双端 | Vue 虚拟 Tree 每次只移动焦点也重建全树视图                                       | C23-F11 | 仅移动焦点不重建全树视图，激活/展开仍正确。                  |
| O190 | W5   | 测试 | VirtualList 的 overscan/动态测量与 InfiniteScroll 的门禁用例可合并为真实状态序列 | C23-F12 | 同一状态序列能识别 overscan、动态测量和 disabled/重试回归。  |
| O231 | W3   | 双端 | 看板卡片数字与同文本字符串 ID 使方向键焦点停在旧卡                               | C30-F03 | 数字与同文本字符串的卡键正确区分，方向键可移到目标卡。       |
| O232 | W3   | 双端 | 每张看板卡片渲染时重新查找整列的 Tab 停靠点                                      | C30-F04 | 每列每次渲染只求一次有效 Tab 停靠 ID。                       |
| O233 | W3   | 双端 | 看板每次拖越先读取目标列所有卡片的矩形                                           | C30-F05 | 拖越仅按实际命中需要读取卡片矩形，插入位置正确。             |
| O234 | W3   | 双端 | 跨容器拖越切换目标时，各项绑定重复扫描同一注册表                                 | C30-F06 | 跨容器切换只访问活跃会话，取消/卸载后注册释放。              |
| O235 | W3   | 双端 | TaskBoard 两端在渲染已过滤的卡片时再次做全文匹配                                 | C30-F07 | 已过滤卡片不再全文匹配，可见集合和高亮完全一致。             |
| O236 | W5   | 测试 | TaskBoard 的四条键盘标题只点按钮，另有一条空挂载                                 | C30-F08 | 减少五个重复或薄用例，真实键盘、校验和移动仍可区分。         |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

### O049 可变行高与条目数一起变更时复用旧偏移

- **现状**　`syncHeights` 先采用新 getter，数量改变时直接复制旧前缀，只从旧、新数量的较小者开始写。数量相同时才比较已有行的高度。Node 25.5.0 用 B00 Core dist 构造两行 `[20,40]`，同步为 `[80,40,30]`，第 0 行高度已读到 80 px，第 1 行偏移仍为 20 px，总高 90 px。 定位于 `packages/core/src/utils/virtual-list-utils.ts:314`、`packages/react/src/components/VirtualList.tsx:97`、`packages/vue/src/components/VirtualList.ts:95`。
- **实施**　让增长、收缩和数量不变共用一遍前缀校验。只复用高度一致的前缀，从首个变化索引补写余下偏移。纯追加仍只写新尾部，继续限制索引并校验输入高度。复现中可消除 60 px 的偏移与总高误差，覆盖范围以实际行数量和高度变化为准。
- **收益（实测依据）**　一个列表更新可以让可见行、内容高度和索引定位同时偏离最新数据。React 与 Vue 的 `getItemHeight` 模式共用根因。
- **消费方与回归**　双端 VirtualList 的 `getItemHeight` 与 `scrollToIndex` 在内。Select 可变选项与 Transfer 各自新建策略，检验构造、查询和零条目的既有契约。固定行高的下拉、Table、VirtualTable 用另一策略。两端 `virtual-list/02` Demo 用 2,000 个已知可变高度，适合复核键盘与定位，新增、删除场景由现有 spec 底下补最小回归。SSR 初始构造、公开类型、入口、生成器保持原契约。 `packages/core/src/utils/select-utils.ts:1002` · `packages/core/src/utils/transfer-utils.ts:51` · `skills/tigercat/references/component-index.md:33`
- **本地验证**　`pnpm exec vitest run tests/core/virtual-list-strategies.spec.ts tests/react/VirtualList.spec.tsx tests/vue/VirtualList.spec.ts`、`pnpm test:group:form`、`pnpm test:group:advanced`。

### O050 拖动结束回调抛错时文档监听和选区锁残留

- **现状**　`pointerup`、`pointercancel`、Escape 都进入 `finish`。它先调 `onEnd` 再 `dispose`。同一异常透出，4 个监听仍在，`userSelect='none'`，后发一次 `pointermove` 仍触发 `onMove`，释放捕获调用 0 次。 定位于 `packages/core/src/utils/drag.ts:474,499`、`packages/core/src/utils/list-reorder.ts:419`。
- **实施**　在共享 `finish` 的 `finally` 执行现有 `dispose`，保留回调顺序和异常传播。每次失败收尾恢复 1 个选区锁引用、清除 4 个监听，有捕获时尝试释放 1 次。原生浏览器能隐式释放捕获，探针计的是程序自身的调用。
- **收益（实测依据）**　共享指针会话有 10 对组件直接使用，另有重排控制器。一次结束异常会让 4 个监听和选区锁继续存活，后续移动仍派发回调。
- **消费方与回归**　直接消费者是两端 ColorPicker、ImageAnnotation、ImageCompare、ImageCropper、Modal、Resizable、ScrollArea、Signature、Slider、Splitter。重排还到两端 Drag、FileManager、List、Tree 及 `use-drag/01` Demo，逐行见调用表。保留 SSR 空句柄、指针 ID、阈值、Escape 与多会话引用计数。原生拖动、键盘、ARIA 和 `e2e/scroll-area.spec.ts` 的行为照测。无公开类型或生成物变更。 `tests/core/drag.spec.ts:488` · `e2e/scroll-area.spec.ts:13`
- **本地验证**　`pnpm exec vitest run tests/core/{drag,list-reorder}.spec.ts`、`pnpm exec playwright test e2e/scroll-area.spec.ts --project=chromium`。

### O051 已卸载的 React hook 与已停止的 Vue scope 仍能启动拖动

- **现状**　React cleanup 释放原控制器后立刻把活控制器写回旧 ref。保存的 `startDrag` 读取新 ref，再经 `list-reorder.ts:275–311` 把会话加入注册表。 定位于 `packages/react/src/hooks/useDrag.ts:73`、`packages/vue/src/composables/useDrag.ts:73`、`packages/core/src/utils/list-reorder.ts:275`。
- **实施**　React 在 cleanup 清空控制器引用，由实际重跑的 effect 或下一次 render 重建。Vue 保留组件卸载钩子，给独立的活动 scope 注册同一 dispose。旧 `startDrag` 只应在所属生命周期内生效。可以避免每次真实卸载预先构造 1 个 React 控制器，并结束 Vue 在已停止 scope 内的 1 个订阅和对应的注册记录，未量化耗时。
- **收益（实测依据）**　公开 hook 的废弃句柄可以重建共享会话。本次只在消费者保留旧句柄或用独立 Vue scope 时复现，仓内组件消费都在组件生命周期内。
- **消费方与回归**　双端 Drag、List、Tree、FileManager 和从包根导入的 useDrag Demo 消费 hook，见调用图。保留 React StrictMode 回放、SSR 首次返回、稳定绑定，Vue `MaybeRefOrGetter` 和组件已有清理时机。根与子路径继续同函数，两端返回类型、Vue DOM 事件拼法、键盘映射和弃用 ARIA 回归均保留。 `packages/react/package.json:977` · `packages/vue/package.json:978` · `tests/react/useDrag.spec.tsx:219` · `skills/tigercat/references/shared/api-summary.md:10`
- **本地验证**　`pnpm exec vitest run tests/react/useDrag.spec.tsx tests/vue/useDrag.spec.ts tests/core/list-reorder.spec.ts`、`pnpm test:group:advanced`、`pnpm test:group:layout`、`pnpm test:group:navigation`。

### O052 拖动状态与回调测试可合并六次重复准备

- **现状**　Core 的两组重复起始动作是同容器开始和同容器投放。Vue 两组是同一项开始和悬停到另一项。 定位于 `tests/core/drag.spec.ts:58`、`tests/vue/useDrag.spec.ts:48`。
- **实施**　在保留用例内并入原断言，少 4 次 Core 与 2 次 Vue 的独立 setup。Core 保留 `:59`，并入 `:72` 的回调次数与 payload 和 `:87` 的原对象变更断言，`:95` 保留无回调路径及清偏移。保留 `:156`，并入 `:171` 对状态复位及 `:184` 对 onDrop 次数的断言，`:179` 保留 idle guard，`:192` 保留无回调的跨容器路径。Vue 保留 `:49` 并入 `:57` 的回调断言，`:84` 接收事件且并入 `:92` 的 `preventDefault` 断言。`:100,132,144` 继续走无事件悬停。每条原回归都能由保留断言触发。 `tests/core/drag.spec.ts:155` · `tests/vue/useDrag.spec.ts:83`
- **收益（估算依据）**　Core `drag` 58→54、Vue `useDrag` 13→11，React 保留 9 条。基线 B00 相关文件窗口为 54.722、24.286、29.237 ms，都是改动前文件窗口，未把用例削减折算成可省的毫秒。
- **消费方与回归**　双端都保留真实 DOM 接线与数据传输。React `:155,179,219` 分别覆盖 props/class、原生 DragEvent 和 StrictMode。Vue `:37,144,158,171` 分别覆盖旧 ARIA 不输出、跨容器、同一对象更新 disabled 与 Vue DOM 事件名。Core 移动数组的纯算法可独立于这些用例验证。两个 hook 的 `moveBetween` 胶水同样未覆盖，现有 Core 测试仍保留结果断言。组件级键盘、a11y、浏览器、Demo、SSR/发布类型照原验证入口执行。 `tests/react/useDrag.spec.tsx:155` · `tests/vue/useDrag.spec.ts:144` · `tests/core/drag.spec.ts:320`
- **本地验证**　`pnpm exec vitest run`、`pnpm exec vitest run tests/core/drag.spec.ts tests/react/useDrag.spec.tsx tests/vue/useDrag.spec.ts`、`pnpm test:coverage:report`。

### O053 拖动默认配置维护两份相同的七个字段

- **现状**　Core `getDefaultDragConfig:310–320` 与 `resolveDragConfig:326–336` 在无配置时同为 `axis='vertical'`、`handleSelector=''`、`dragClass='tiger-drag-active'`、`disabled=false`、`crossContainer=false`、`lockAxis='y'`、`dragThreshold=5`。Node 导入当前 Core 根，两值深相等。 定位于 `packages/core/src/utils/drag.ts:310`、`tests/core/drag.spec.ts:440`。
- **实施**　让 `getDefaultDragConfig()` 返回 `resolveDragConfig()`，保留每次调用的新对象与两个函数名。把 9 行对象字面量换为 1 行，约少 8 行源码。自定义 axis、显式 lockAxis 和默认值继续由解析器决定。
- **收益（实测依据）**　两份默认值当前相等，可把维护点收敛为一处。
- **消费方与回归**　两端 Drag、List、Tree、FileManager 及 useDrag Demo 经重排控制器使用解析结果，鼠标/触控手柄、键盘和跨组拖动都依赖原默认值。SDK 消费者可以继续导入两个函数。无 DOM/SSR 读取、新组件、subpath 或生成物变更。 `skills/tigercat/references/component-index.md:25`
- **本地验证**　`pnpm exec vitest run tests/core/{drag,list-reorder}.spec.ts tests/react/useDrag.spec.tsx tests/vue/useDrag.spec.ts`、`pnpm test:group:layout`、`pnpm test:group:navigation`、`pnpm test:group:advanced`。

### O079 Vue Masonry 数值或响应式列配置变化都会重绑根观察器

- **现状**　`packages/vue/src/components/Masonry.ts:224` 的 watch getter 每次返回新数组，即使 `isResponsiveMap` 的两个布尔值未变也触发 `bindRoot`。`packages/vue/src/components/Masonry.ts:156` 先断开根观察器、直接读一次 rect，再由 `packages/core/src/utils/responsive.ts:116` 同步读一次 rect 并创建 border-box 观察器。真实浏览器以单个稳定子项测试 `3→4`、`4→{xs:1,md:3}`、`{xs:1,md:3}→{xs:2,md:4}`，Vue 每次 1 次创建和断开、3 次根 rect。
- **实施**　保留挂载时无条件观察根和响应式 `columnCount`/`gapPx`。有 ResizeObserver 时无需因配置变化重绑。保留无 ResizeObserver 环境中配置变化时手动重读当前根宽度的现有降级语义。预计每次配置更新避免 1 次根 observer 断开和新建以及两次同步根 rect。原生投递次数与耗时待测。
- **收益（估算依据）**　：只影响 columns/gap 变化时，现状的创建、断开及 rect 数量已实测。实际耗时和修改后节省待测。
- **消费方与回归**　影响 Vue Masonry 配置变更与容器断点切换。无 RO 降级不能随手删除，SSR 无根节点、卸载清理、数字与 map 互换均需保留。React 不需因空依赖数组额外增加监听。无公开导出或生成物变更。
- **本地验证**　`pnpm exec vitest run tests/vue/Masonry.spec.ts tests/core/masonry-utils.spec.ts`。

### O080 Vue List 空数据加载时提前插入 Empty

- **现状**　`packages/vue/src/components/List.ts:414` 只判断空分页结果便渲染 Empty，而 `packages/react/src/components/List.tsx:348` 同时要求 `!loading`。两端 loading 容器会设置 busy/inert 并插入 skeleton，Vue 见 `packages/vue/src/components/List.ts:520`。
- **实施**　Vue 的 Empty 条件加 `!props.loading`，保留既有 busy/inert 与 skeleton。loading 结束且仍为空时才显示原 emptyText。减少空数据加载时一次 Empty 构造，未测时间或字节。不改变非空加载及其他渲染。
- **收益（实测依据）**　：局限于当前分页结果为空且 loading 为真。跨框架差异及 busy DOM 已在双端成品中复现，视觉与用户影响取决于页面样式。
- **消费方与回归**　依赖 loading 期间查询 Empty DOM 的 Vue 测试或样式会观察到变化。验证常规、virtual、grid 分支及响应式结束 loading，确保 SSR 和已有 aria 接线不倒退。无导出或生成物改动。
- **本地验证**　`pnpm exec vitest run tests/react/List.spec.tsx tests/vue/List.spec.ts`。

### O081 Masonry 默认渲染的两组断言重复挂载相同输入

- **现状**　React `tests/react/Masonry.spec.tsx:50` 和 `tests/react/Masonry.spec.tsx:56` 均对 `<Masonry>{itemNodes(LABELS)}</Masonry>` 单独 render。Vue `tests/vue/Masonry.spec.ts:50` 和 `tests/vue/Masonry.spec.ts:58` 也以同一个默认 slot 分别 render。B00 `BASELINE.md:4637`、`BASELINE.md:4805` 分别为 React/Vue 收集 18 项、文件用例耗时 32.941/34.779 ms。
- **实施**　双端各把默认三列断言放进保留的默认 wrapper 测试，删除重复的第二次 render 用例。预计合计少 2 次挂载、2 个被收集用例，每端 18→17，保留所有三种断言。耗时与覆盖率须改后重新测量。
- **收益（估算依据）**　：每个框架少一次相同的测试挂载，节省的 ms 与改后覆盖率未测。不涉及生产运行时。
- **消费方与回归**　保留两端独立用例、响应式、布局事件、resize、SSR、键盘与 axe 接线。不要删除实现特有的额外边界。可能改变失败粒度，不影响组件 API、示例或生成物。
- **本地验证**　`pnpm exec vitest run tests/react/Masonry.spec.tsx tests/vue/Masonry.spec.ts`、`pnpm test:coverage:report`。

### O082 Vue List 网格测试用无效字符串配置边框

- **现状**　`tests/vue/List.spec.ts:222` 测 12 px gutter，却在 `tests/vue/List.spec.ts:230` 原始传入 `bordered: 'none'`。组件 `packages/vue/src/components/List.ts:89` 定义该属性为 Boolean，默认 false。happy-dom 用同一 grid 比较 `'none'` 与 `false`：两者 gap 都是 `12px`，前者根节点有 border 类而后者没有。
- **实施**　从 Vue 该用例删除无关的 `bordered` 属性，使用组件 false 默认值。保留 12 px gap 断言。预计少一行无效测试输入和一次警告，不减少用例，不声称测试耗时收益。
- **收益（估算依据）**　：可少传一个与 gap 无关的属性，并去掉一次 Vue 类型警告。当前警告和实际边框状态已实测，尚未改测试。
- **消费方与回归**　当前测试既不声明也不验证边框意图，仅验证 gap。删除属性会将测试场景从意外带边框变为默认无边框。生产组件、API、示例和生成物不变。
- **本地验证**　`pnpm exec vitest run tests/vue/List.spec.ts`、`pnpm test:coverage:report`。

### O156 ScrollSpy 渲染 section 数据属性时重新解析未读的滚动根

- **现状**　`packages/core/src/utils/section-scroll-utils.ts:20–30` 无条件解析根。`packages/react/src/components/Anchor.tsx:326–339` 只传当前 href，实际读取 href 与 reduced motion。
- **实施**　在三处组件用现有 `sectionScrollBehavior` 和已有 active href 生成属性。React 保留原 motion 采样时机，Vue 保持 render 求值。预计少 3 处 Core model 构造和两处 container 传递。JS、DOM 提交与字节收益未单列。
- **收益（实测依据）**　两端 ScrollSpy 与 React Anchor 可移除三处仅供渲染的模型构造。每次构造少一次滚动根解析，选择器输入少一次文档查询，getter 输入少一次调用。
- **消费方与回归**　ScrollSpy 两端有受控 key 与滚动回写，React Anchor 有 imperative `scrollTo`、SSR 和 reduced motion 分支。保留两端 ScrollSpy data 属性、React Anchor data 属性与其公开 helper 消费者。Vue Anchor 的 data 属性差异未找到生产选择器、CSS 或组件行为消费。
- **本地验证**　`pnpm exec vitest run tests/core/w9-t07.spec.ts tests/react/w9-t07.spec.tsx tests/react/{Anchor,ScrollSpy}.spec.tsx tests/vue/{Anchor,ScrollSpy}.spec.ts`。

### O157 Affix 无 IntersectionObserver 时同一次滚动重复读三次位置

- **现状**　`packages/core/src/utils/affix-utils.ts:362–395` 为同一个根的 scroll 和 window resize 各装两次。已固定时先读 flow/root 得到完整 next，再经 `pinFromFlow` 重读一对，第二套监听再读一对。本机 Apple M4、Node 25.5.0、Chromium 149.0.7827.55，使用同提交 Core ESM，在 440×320 px 元素根将滚动置 600 px，绑定 1 或 16 个已固定实例。
- **实施**　在无 IO 分支使用现成 `calculateAffixState` 的 next 直接提交，保留一个 scroll 和一个 resize 回调。复用一次 bind 初始计算。用同一浏览器将这三处替换在 esbuild 内存中作对照，16 实例的每次 scroll/resize 均由 96 次减为 32 次 rect，bind 由 128 次减为 32 次。观察到 16 次初始 change，固定样式和 teardown 与基线相符。正式实现的耗时收益仍需复测。
- **收益（估算依据）**　收益集中在无 IntersectionObserver 的回退路径。16 个固定实例的源码内存对照，单次 scroll 从 p50 1.6 ms 降到 0.5 ms。
- **消费方与回归**　两端 Affix 和通过 `affix` 消费的 Anchor。保留有 IO 时哨兵与 pinned geometry 更新、上和下偏移、占位、固定后尺寸变化、键盘焦点、SSR 和卸载。Affix 的 `observeSize` 回调需要实测在流内的矩形，单换 content box 无法复现占位、left 和 root 位置。
- **本地验证**　`pnpm exec vitest run tests/core/affix-utils.spec.ts tests/react/{Affix,Anchor}.spec.tsx tests/vue/{Affix,Anchor}.spec.ts`。

### O158 Affix、Anchor、BackTop 和 ScrollSpy 的 iframe 容器回退到外部窗口

- **现状**　`packages/core/src/types/scroll-root.ts:1–15` 已公开这三种对象。`packages/core/src/utils/scroll-root.ts:63–76,151–177,229–255` 比较全局 window 和当前 realm 构造器，Document 返回全局窗口，事件 helper 还能将已解析的异 realm Window 改回全局窗口。本机 Chromium 149.0.7827.55，在 1,000×800 px 父窗口与 421×267 px 同源 iframe 内，用 Core ESM 单独监听解析事件目标。 复核补充（2026-12-11）：双端 Affix、BackTop、Anchor、ScrollSpy 成品在 Chromium、Firefox 151 与 WebKit 26.5 上结果相同，传 iframe 的 Window、Element 或 Document 时监听都落到父窗口；公开 Props 文档没有把支持域限定在应用文档。
- **实施**　由输入的 `defaultView`、`ownerDocument` 或 Window 本身决定所属域，解析和事件 helper 使用同一已选目标。逐个贯通 BackTop 的窗口读数、Affix 的 IO/resize、Anchor 与 ScrollSpy 的窗口识别和 DOM ID 查询。四种错误输入的目标和矩形可恢复到所属子文档。保留同文档的非法/空 selector、null 窗口和 SSR 语义。
- **收益（实测依据）**　跨文档区块的监听、可见门槛与定位当前使用错误的窗口。四类组件共用解析根因。
- **消费方与回归**　跨域访问仍依现有兜底与浏览器权限，同源时匹配传入节点。换 realm 需完整覆盖注册、卸载和滚动写入。Core `isSameScrollRoot`、section model，双端 Affix、Anchor/AnchorLink、BackTop、ScrollSpy 和子路径均受影响。Anchor 标题 ID、history、scrollend 与浏览器 IO 应按滚动/组件所属文档核对。ScrollArea 的 viewport 自身接线由其 spec 保护。
- **本地验证**　`pnpm exec vitest run tests/core/{scroll-root,affix-utils,anchor-utils,back-top-utils,scroll-spy-utils}.spec.ts`、`pnpm test:group:layout`、`pnpm test:group:navigation`。

### O159 支持 scrollend 时程序化滚动锁仍接收无操作的 scroll

- **现状**　`packages/core/src/utils/anchor-utils.ts:450–452,459–469,487–507` 无条件注册 scroll，存在 `onscrollend` 时该回调立刻返回。Chromium 149.0.7827.55 的元素根探针录得注册和删除 `scroll,scrollend`，scrollend 后解锁。临时隐藏能力标志的同输入，仅注册 scroll，发 scrollend 后仍锁定，走 idle 或 2,000 ms safety。
- **实施**　按同一能力将 scroll 与 scrollend 二选一，清理时对称。保留 idle、safety、最后点击获胜、同容器监听以及首次用户滚动门槛。观察器在锁定期间的几何读取与同帧事件顺序见 V-C20-01。
- **收益（实测依据）**　每次点击锁定可少注册和注销各一个监听，支持 scrollend 的滚动过程少一次空回调分派，未量化时间。
- **消费方与回归**　Core 根公开滚动锁，双端 Anchor/ScrollSpy 点击和卸载共用。滚动目标能力与跨 doc 命中由 O158 核验。现有常规和 reduced motion 回写、空滚动时的 safety、SSR、ARIA 与 hash 行为需要保留。
- **本地验证**　`pnpm exec vitest run tests/core/anchor-utils.spec.ts tests/{react,vue}/Anchor.spec.* tests/{react,vue}/ScrollSpy.spec.*`。

### O160 Anchor Core 测试可合并重复滚动夹具并区分两种激活规则

- **现状**　`tests/core/anchor-utils.spec.ts:216–255` 的 4 条只验候选数组包含或接受数字，两处偏移只验不抛错。保留 `:258–267` 的精确几何夹具。
- **实施**　把 `:216–255` 四个输入组的可观察结果收进 `:258`，加入明确改变结果的 bounds、targetOffset 和 scrollTop 对照。让标题 rect top 随 scrollTop 更新，使内容坐标保持 10/50/120 px，分别改变线到 0、50、120，断言 #section1/#section2/#section3。保留空与缺目标。将 `:434`、`:438`、`:442` 的输入归入 `:446`、`:452`、`:458`，继续断言成功 smooth、缺目标不回写及 offset 像素。观察器标题与夹具改为能让较近的线下标题获胜，纯 Core `:155–206` 继续分别锁定两种算法。前 4 条并进原有夹具，滚动组少 3 次独立 setup，共少 7 次。
- **收益（估算依据）**　49 条 Core Anchor 用例可收至 42 条，另改 1 条观察器夹具。7 条候选在本次默认定向的 JSON duration 合计 2.207 ms。删后覆盖、耗时和墙钟需另测。
- **消费方与回归**　保留两个公开算法、ScrollSpy 滚到末尾、点击锁时序和两端 DOM/axe、墨水与焦点。保留 Core 的无可用 DOM、IO/no-IO 路径以及 reduced motion 的单独覆盖。B00 branches 距门槛 0.59 pp。测试合并只有在原命中分支继续出现时交付。
- **本地验证**　`pnpm exec vitest run tests/core/anchor-utils.spec.ts`、`pnpm test:coverage:report`。

### O161 Vue ScrollArea 在原生滚动或尺寸回调前用旧进度计算横向键盘步长

- **现状**　React `packages/react/src/components/ScrollArea.tsx:380–391` 当场重读度量并重算状态，Vue `packages/vue/src/components/ScrollArea.ts:474–480` 将旧 `x.progress` 乘以当前最大距离。本机 Chromium 的 200 px 视口、600 px 内容、物理 left 80，在同一 JS 任务将内容变为 1,000 px 再按 ArrowRight，React 到 120，Vue 到 200。
- **实施**　两端步进以现有 `logicalInlineScrollPosition` 从当前横向三项度量和 RTL 模型求起点。去掉 Vue 旧值耦合，React 同时避免为横向单步额外算完整 thumb 状态，跟随现有 `applyScroll` 处理夹取和回写。
- **收益（实测依据）**　同一正常键盘操作目前两端相差最多 80 px（本次夹具），还可能在按向前键时停在原位。
- **消费方与回归**　RTL 三种模型、滚到起止、Page/Home/End、native bars、双轴、子节点键盘排除和 `onScroll` 实时数据。观察器方面，两端 axis/scrollbarSize 变更均复用原 viewport/content 节点且正确切换可见条。React 复建 observe（2 disconnect、2 observe），Vue 原监听保留且 watch 后 sync。该观察器差异未在当前可达节点路径产生错误。
- **本地验证**　`pnpm exec vitest run tests/core/scroll-area-utils.spec.ts tests/react/ScrollArea.spec.tsx tests/vue/ScrollArea.spec.ts`。

### O162 BackTop 在溢出祖先内挂载后重绑同一滚动根

- **现状**　React `packages/react/src/components/BackTop.tsx:68–102` 第一遍渲染的空 host 产生 window key，effect 已用非空 host 绑定正确祖先，随后可见状态触发真实祖先 key。Vue `packages/vue/src/components/BackTop.ts:102–135,148–154` 的 mounted bind 与 `resolvedKey` 从空 ref 变更的 watch 同向。Chromium 的 400×300 px overflow 祖先与 `visibilityHeight=0` 上，两端都记录 `+outer, -outer, +outer`，window 为零，卸载一次 `-outer`。
- **实施**　用挂载后真正绑定的目标校验重绑，保持同根更新门槛并仅在身份真实变化时重建 controller。复用已有 bound target/visibility controller 状态，避免新增全局订阅抽象。
- **收益（实测依据）**　当前触发条件下每实例可少一次 scroll 解绑/绑定和一次可见性首读。
- **消费方与回归**　显式 target、target getter、selector 或元素改变仍需清理旧 scroll 和待执行帧。默认窗体、原生 button、门槛更新、点击后的滚动行为、转发动效与 SSR 需保持。Anchor 的启动同样录得 `+outer, -outer, +outer`，但其 links 也在同一窗口注册，需用非空 links 和相同配置复测才能等价消除。
- **本地验证**　`pnpm exec vitest run tests/core/back-top-utils.spec.ts tests/react/BackTop.spec.tsx tests/vue/BackTop.spec.ts`。

### O163 ScrollSpy 更新活动项时逐条线性查找嵌套深度

- **现状**　`packages/react/src/components/ScrollSpy.tsx:93,164–193` 与 `packages/vue/src/components/ScrollSpy.ts:120,202–231` 已有按 items 缓存的扁平列表，但每渲染一个 li 又从头以 typed key 搜索 depth。稳定列表和唯一 key 下，500 项需要 125,250 次比较，1,000 项需要 500,500 次。每组 20 次预热、81 次采样，窗口从同步更新到 React flushSync 或 Vue nextTick，含 DOM 提交、不含 paint、实际 IO 或滚动。
- **实施**　复用已有 memo/computed，在扁平化结果上按 `getScrollSpyKeyString` 建一次首匹配深度表，渲染不逐 li 搜索。内存中只改两端的 depth 来源，保留公开 helper 和树结构。500 项下 React p50/p95 从 1.3/1.9 到 0.3/0.5 ms，Vue 从 1.1/1.6 到 0.3/0.4 ms。重新生成 items 的代价、正式产物字节和帧收益未计入。
- **收益（估算依据）**　500 项受控更新 re-render 到框架提交的 Chromium p50，React 1.3 ms、Vue 1.1 ms。内存对照两端均为 0.3 ms。100 项的变化接近时钟分辨率。
- **消费方与回归**　两端 ScrollSpy HTML 的 `data-depth`。嵌套、重复 key 首匹配、数字与字符串区分、disabled、受控/非受控切换、滚动锁和标记更新。直接传递递归层级在重复 key 时会改变现行属性，保留首匹配更稳妥。
- **本地验证**　`pnpm exec vitest run tests/core/scroll-spy-utils.spec.ts tests/react/ScrollSpy.spec.tsx tests/vue/ScrollSpy.spec.ts`。

### O164 两端轮播箭头与字幕禁用悬停可各少一次独立挂载

- **现状**　`tests/react/Carousel.spec.tsx:62–66`、`tests/vue/Carousel.spec.ts:60–67` 的两个按钮存在断言与同端 `tests/react/Carousel.spec.tsx:143–164`、`tests/vue/Carousel.spec.ts:191–211` 的箭头点击使用同样三张幻灯片和 `arrows: true`，后者已经查询并点击 Next。Marquee 的 `tests/react/Marquee.spec.tsx:185–202`、`tests/vue/Marquee.spec.ts:174–193` 各两例都用 `pauseOnHover=false`，文案与子节点形态不影响禁用 hover 的条件。
- **实施**　两端 Carousel 在已保留的 Next 点击用例先查询 Previous，同时 Next 的存在由原点击查询验证，随后保留事件、状态和 inert 断言。两端 Marquee 在各自「禁用 hover 仍可因焦点暂停」的按钮夹具，先验 `data-marquee-pause-on-hover=false`，派发 mouseenter 后验 paused=false，再按原例 focusin 并验 paused=true。少 4 个测试和挂载。改后耗时与覆盖待测。
- **收益（估算依据）**　Carousel React/Vue 分别从 24/22 到 23/21，Marquee 从 27/26 到 26/25。合并 4 个独立挂载，保留其原断言及触发条件。B00 四份文件窗口分别为 256.398、147.085、119.037、85.548 ms，不能按用例数折算为节省毫秒。
- **消费方与回归**　均为上述四份 spec。分别保留 React ref/原生属性、Vue attrs/slots、两端实际箭头事件、生命周期、RTL 键盘、ARIA、独立 axe 与受控行为。保留 Core 的独立 pause 组合与边界，保留 `e2e/mobile-touch.spec.ts:63`。不移动预期值到 helper，避免共同实现与共同断言同时失效。
- **本地验证**　`pnpm exec vitest run tests/react/{Carousel,Marquee}.spec.tsx tests/vue/{Carousel,Marquee}.spec.ts`、`pnpm test:coverage:report`。

### O165 嵌套 Marquee 会改写内层克隆并重复触发外层观察器

- **现状**　两端 `packages/react/src/components/Marquee.tsx:78–80,142–165`、`packages/vue/src/components/Marquee.ts:142–152,190–206` 都连接到 `packages/core/src/utils/marquee-utils.ts:296–306,314–331`。外层用后代选择器匹配所有克隆，将其真实内容连同内层 Marquee 写入内层克隆，后者处于外层观察的 subtree。Chromium 149.0.7827.55 中，各端挂载后内层克隆已有 2 个按钮、外层克隆 3 个，外层后代节点 25 个。
- **实施**　Core 同步函数只选择当前轨道的直接 source 和直接 clone，复用现有克隆复制、去重 ID 和清理。保留由内层内容改变自然触发的外层同步。单次变更探针中，双端各从 11 次受限写入降到 2 次，35 降到 15 个外层后代。不从受限回调外推未限制的运行时间。
- **收益（实测依据）**　双端各嵌套两个 `repeat=2` 的 Marquee，内层一个按钮。只修改按钮文字后，基线外层观察器还收到两次由克隆回写引起的通知，最后一次被探针熔断。直接子节点对照只收到第一次通知，文字仍同步。
- **消费方与回归**　React、Vue 及 Core 根的 `syncMarqueeClones`。公开组件的轨道一直直连自己的一份 source 和多份 clone。Core 手写消费者若省略该轨道结构，需回归核对基线公开注释契约。保留子组件独立更新、横纵布局、克隆的 `inert` / `aria-hidden`、无重复 ID、SSR 首次无副作用与容器卸载。
- **本地验证**　`pnpm exec vitest run tests/core/marquee-utils.spec.ts tests/react/Marquee.spec.tsx tests/vue/Marquee.spec.ts`。

### O166 Marquee 只切换暂停状态也会重建所有克隆和内容监听

- **现状**　`packages/react/src/components/Marquee.tsx:78–80` 的 layout effect 每次提交执行，`packages/vue/src/components/Marquee.ts:142–152` 每次 onUpdated 执行。两处都断开旧监听，再由 `packages/core/src/utils/marquee-utils.ts:296–306,314–331` 复制全部 source 并观察同一个元素。重复数 2/16 时，一次仅改 `paused` 的提交分别深复制 1/15 次并断开、注册各 1 次，MutationObserver 无 source 通知。
- **实施**　同一 source 在挂载时连接一次观察器。源节点变动时由监听同步。克隆份数变动时由 React 依赖和 Vue 后置 watch 同步并初始化新克隆。有原生观察器时复用现有观察器，静态单份可不注册，保留无观察器时的提交同步。对照先只改变触发时机，没有加入单份优化。300 节点、默认两份的 p50 基线是 React 0.20 ms、Vue 0.10–0.20 ms，对照均低于 0.10 ms。小工作量收益接近测量分辨率。
- **收益（实测依据）**　在 Chromium 的单 Marquee 提交探针中，300 个稳定 span、16 份内容时，同一暂停切换使 React 的 p50 从 1.70–1.80 ms 降到计时器分辨率之内，Vue 从 1.80 ms 降到 0.10 ms。对照只改挂载更新时机，生产收益待正式回归。
- **消费方与回归**　React/Vue 的 `marquee/02` 手动暂停示例，两端 `Marquee.spec` 的子树 React/Vue 本地更新、clone 焦点与无重复 ID、`tests/core/marquee-utils.spec.ts` 的样式与边界。异步 observer 与布局前同步的差异需覆盖 SSR 水合、无 MutationObserver 和表单属性值只变 property 的节点，后者可能依赖现有提交时复制。保留受控 `paused`、内部焦点切换、DOM/内容就绪时机和 CSS reduced motion。 复核补充（2026-12-10）：表单节点只改 `value` property 不触发 MutationObserver，克隆要到下一次提交才同步，现有合同不要求立即同步；候选不再随提交复制后，这份滞后同步也会消失，无观察器时的提交同步仍要保留。
- **本地验证**　`pnpm exec vitest run tests/core/marquee-utils.spec.ts tests/react/Marquee.spec.tsx tests/vue/Marquee.spec.ts`（Marquee 的 spec 在 basic 组，`pnpm test:group:layout` 不含）。

### O167 Carousel 的两帧过渡任务会在卸载和后续翻页后继续执行

- **现状**　`packages/react/src/components/Carousel.tsx:226–255,452–464` 与 `packages/vue/src/components/Carousel.ts:258–284,451–460,602–616` 分别发起预摆位和结束归位。无帧句柄，向前归位的内层回调也不检查 plan。Chromium 用手动帧队列令三页有限 Carousel 从 B 回 A 后立即卸载，两端挂载时、卸载后、执行第 1 帧后的待执行数均为 1，第 2 帧后为 0，取消数为 0。
- **实施**　每实例保留一个过渡阶段的帧链和可取消句柄。在新 plan 或瞬时轨道重置取代旧阶段时取消，在卸载时取消。开始时为该阶段分配引用，回调先验证归属。两端 backward、normalize 与 Vue 变更页数时重置使用同一实例内规则。命中一次卸载/替换可避免最多两个已排或后续排入的回调，以本次阶段为单位。不从回调数估算可见帧节省。
- **收益（实测依据）**　两端卸载时都剩一个过渡帧，它又排入一个后继帧。快速反向切页时，旧任务还会提前一帧移除新过渡的 instant 状态。
- **消费方与回归**　React/Vue 的 `carousel/01`、`carousel/02`、`Carousel.spec`、`tests/{react,vue}/w9-render-wire.spec.*` 和移动 E2E。维持真实节点循环排序、焦点、受控索引、滚动/淡入的选择、段中反向及 reduced motion 瞬时归位。保留两阶段，Chromium 单帧对照的 Vue 端丢失真实过渡，在当前 CSS 下复核中途恢复动画的生命周期。
- **本地验证**　`pnpm exec vitest run tests/core/carousel-utils.spec.ts tests/react/Carousel.spec.tsx tests/vue/Carousel.spec.ts`、`pnpm exec playwright test e2e/mobile-touch.spec.ts:63 --project=mobile-chromium`。

### O168 暂停选项关闭期间离开 Carousel 或 Marquee 会留下过期暂停状态

- **现状**　Carousel 的 React `packages/react/src/components/Carousel.tsx:161–167,467–490` 与 Vue `packages/vue/src/components/Carousel.ts:237–245,685–705` 用产品选项和 autoplay 门控写入进入与离开状态。Marquee 的 React `packages/react/src/components/Marquee.tsx:82–114` 与 Vue `packages/vue/src/components/Marquee.ts:233–249` 同样门控 hover 离开，focusout 则会无条件清理实际离开。Chromium 合成入口和离开事件，正常开启时进入使 Carousel 由 1 个待帧变 0。
- **实施**　由进入/离开更新实际 hover/focus，再由已有 Core `isCarouselPaused`、`isMarqueePaused` 组合暂停选项。保留焦点在实例内部转移、React 事件传递、Vue attrs、Carousel 的手动暂停和 Marquee 受控 `paused` 优先级。去除两端四处 hover 离开门控、两处 Carousel focusout 门控。进入行为也应覆盖「进入后才启用」的顺序。
- **收益（实测依据）**　两端的 3 张幻灯片在 hover 或焦点离开后，如果其间关闭过暂停选项或 autoplay，恢复选项仍停在 A，自动播放队列为 0。两端 Marquee 的 hover 路径下，指针已离开，CSS 仍为 paused。
- **消费方与回归**　`carousel/02` 和 `marquee/02` 双端示例。两端组件 spec 对 hover、focus、`paused`、change 及消费者事件。修复作用于动态选项。存在子焦点留在实例内、用户仍手动暂停或减弱运动仍开启时，不应启动。
- **本地验证**　`pnpm test:group:layout`、`pnpm exec vitest run tests/core/marquee-utils.spec.ts tests/react/Marquee.spec.tsx tests/vue/Marquee.spec.ts`（layout 组不含 Marquee）。

### O169 Carousel 的 fade 向后切页沿用滚动预摆位并跳过透明度过渡

- **现状**　React `packages/react/src/components/Carousel.tsx:226–255,261–289,305,344–354,545–608`、Vue `packages/vue/src/components/Carousel.ts:258–309,324,416–438,577–650` 共用窗口计划。后退计划先 `snapPending=true`，由 `packages/core/src/utils/carousel-utils.ts:172–188,536–542` 的规则令同一提交的 fade slide `transition-property: none`。Chromium 实际 CSS 下，A→B 的基线与对照各 6 次均完成双 slide opacity，B→A 逻辑索引均为 A。
- **实施**　将旋转窗口、读 transform 和两个帧阶段限定在滚动模式。fade 由 active slide 和 speed 控制透明度。进入 fade 时取消上次有效的滚动任务并清理 instant，回到 scroll 时从当前逻辑窗口初始化，沿用系统 reduce 与 speed=0。稳态一次反向 fade 提交可少一个两帧任务并恢复原本约定的交叉淡入。
- **收益（实测依据）**　正常动态效果的三页 Carousel、90 ms、B→A，在两端各 6 次基线的淡入用例均无 opacity transitionrun/end。对照只让 fade 跳过滚动计划，两端各 6 次均发出 A/B 两个 slide 的 transitionrun/end。
- **消费方与回归**　双端 `carousel/02` 已实际使用 `effect="fade"`，也是自动播放示例。React/Vue 的键盘、ref、change、受控索引、ARIA、顺序与同页子组件保持。两端效果动态切换、快速反向、CSS 中断、垂直、RTL、系统 reduce 和服务端首帧需验。
- **本地验证**　`pnpm test:group:layout`。

### O170 Marquee 的工具类覆盖了 reduced-motion 的隐藏克隆与手动滚动

- **现状**　`packages/core/src/utils/marquee-utils.ts:31,58,163–175,415,440–452` 同时输出 `overflow-hidden` / `flex` 和 reduce 的 `overflow:auto` / `display:none`。后两条由 `packages/core/src/tailwind-plugin.ts:63,227–229` 写入 base layer，输给 Tailwind utilities layer。Chromium 中每端同一块 200 px 单一内容、`gap=0, repeat=3`，用 Core 成品插件经 Tailwind 4.3.2 编译和各自已构建示例 CSS 双重验证。
- **实施**　在现有组件类名构造中为根和克隆加同层媒体变体 `motion-reduce:overflow-auto`、`motion-reduce:hidden`，或由插件在发出两条声明时处理优先级。保留 Core 样式对象及常量的公开字面量类型。探针用内存提高优先级来证实因果，去除 400 px 克隆滚动宽度。
- **收益（实测依据）**　React/Vue 切到 reduce 后，动画停下，但两份视觉克隆仍占布局，120 px 容器的滚动宽 600 px，横向滚轮无法移到真实内容的后 80 px。CSS 层级对照隐藏克隆，滚动宽 200 px，真实滚轮移动 80 px。
- **消费方与回归**　双端 `marquee/01–04`、Tailwind 插件、静态重复与横纵轨道、具名子路径，以及 `tests/core/marquee-utils.spec.ts:205–218`、React `Marquee.spec.tsx:310–317`、Vue `Marquee.spec.ts:303–310` 的对象级 reduce 检查。恢复普通媒体时应能续滚。探针在 reduce 下操作滚轮再恢复后，CSS 起动但保留旧 scrollLeft=80，需检查恢复后的可视起点，避免出现空窗。保留内容的焦点与 ARIA、SSR/CSR 无额外观察需求。
- **本地验证**　`pnpm exec vitest run tests/core/{marquee-utils,reduced-motion}.spec.ts tests/react/Marquee.spec.tsx tests/vue/Marquee.spec.ts`。

### O171 React Carousel 缩短后恢复页数会跳回已经截断的非受控索引

- **现状**　React `packages/react/src/components/Carousel.tsx:144–149,303–309,344–366` 始终经 postState 截断读取。缩短时 `clamped === currentIndexRef.current`，只更新 requestedIndexRef，未更新 `packages/react/src/hooks/useControlledState.ts:53–58,84–94` 持有的非受控值。Chromium 500 ms、循环、400 px 轨道在转向 C 开始后缩短，React 当下仍有 1 个 transform transition，DOM 顺序 AB，后来静止于 C。
- **实施**　在 React Carousel 的状态层区分存储索引和展示截断值，页数缩短时真正写回非受控索引，布局更新同步重置失效的窗口阶段。保持受控下父值为权威、状态变动与主动请求的事件契约，以及静止与中途读取的窗口差别。复用现有 Core 夹断和窗口计算。回避改写共享受控 hook 的全局行为。
- **收益（实测依据）**　相同三页非受控轮播，在选中 C 后缩到 A/B 并再恢复 C，React 显示 C→B→C，Vue 显示 C→B→B。设 speed=0 仍有差异。两端受控 `currentIndex={2}` 都显示 C→B→C。
- **消费方与回归**　直接消费者为 React Carousel、`carousel/02` ref 控制和更新子项的父组件。保留受控→非受控交接、命令方法、`onBeforeChange/onChange/onCurrentIndexChange` 顺序、零/单页、页数增加时的合法受控值、无限/有限及 RTL。Vue `tests/vue/Carousel.spec.ts:146–189` 的缩长回归已存在。React `tests/react/Carousel.spec.tsx:121–139,209–228,391–460` 覆盖另外三条状态路径。
- **本地验证**　`pnpm exec vitest run tests/core/carousel-utils.spec.ts tests/react/Carousel.spec.tsx tests/vue/Carousel.spec.ts`。

### O179 树微基准的三个搜索 case 跳过真实祖先查找

- **现状**　`benchmarks/tree-virtualization.bench.ts:47–48,60–66` 把命中 Set 当成 `getAutoExpandKeys` 的节点数组，又把匹配范围缩成单个手填 key。`packages/core/src/utils/tree-utils.ts:523–540,785–799` 在这种 JS 调用下遍历的是字符串，三个样本均返回 0 个祖先。其余 3 个展平 case 签名一致，5 层树的根键样本只展平 5 个根。
- **实施**　三个搜索传 `getAutoExpandKeys(tree, matched)`，类名采样用 `getTreeNodeClasses(false, Boolean(node.disabled), false, { active: false, interactive: true })`。副本的 3,905／1,000／5,000 节点样本命中 157／50／100 个键，得到 32／1／1 个祖先。中位数 / p99 由 B00 unit 的 0.134791 / 0.146500、0.022542 / 0.023583、0.106000 / 0.113583 ms，修正后为 2.543709 / 3.008666、0.124708 / 0.133416、2.750021 / 2.807708 ms。修正后依次采样 197／4,005／182 次，RME 0.47%／0.09%／0.17%。类名样本中位数仍为 0.000458 ms，夹具未含禁用行。测量差额描述工作量修正，运行时节省为 0。
- **收益（实测依据）**　修复 7 个基准中 4 个的调用口径，恢复测量工具对树筛选工作的代表性。
- **消费方与回归**　这是两端 Tree 和 TreeSelect 共用算法的基准。源类型已能拒绝旧调用，B00 的 Vitest 转译可执行这些参数。后续宜在基准准备阶段检查匹配和祖先规模，区分根节点样本与整树可见样本。Tree 的 SSR、键盘、i18n、Demo、组件子路径与生成物没有调用这份基准。
- **本地验证**　`pnpm exec vitest bench --run benchmarks/tree-virtualization.bench.ts`。

### O180 Tree 懒加载的 busy 状态落到键带前缀的另一行

- **现状**　React `packages/react/src/components/Tree/state.ts:282,386–407` 为请求存 `treeKeyId(node.key)` 之后将其作为 `loadingKeys`。Vue `packages/vue/src/components/Tree.ts:365,427–444` 做同一转换后发送数组。
- **实施**　在两端向 Core 投影传原始加载键，仍在请求门禁处使用 typed key，或在组件内用同一次编码的键记录投影。优先在边界解码现有集合，复用 `parseTreeKeyId` 对数字/字符串的规则，保持旧 Core 调用方式。本复现纠正两个行状态，暂无可归因执行时间收益。
- **收益（实测依据）**　请求未完成时，真实加载行缺少 spinner 和 `aria-busy`，另一行可误报加载。
- **消费方与回归**　双端包根、`/Tree`、懒加载 Demo、普通及虚拟行、键盘展开发起请求、失败后允许重试、替换树后的旧 Promise 与 SSR。React 的 `tests/react/Tree.spec.tsx:836` 只断言拒绝后 spinner 不在，Vue 同样缺 pending 的 busy 正例。TreeSelect 共用部分懒加载 helper，自行管理加载行，不走这个视图入口。
- **本地验证**　`pnpm exec vitest run tests/core/tree-controller.spec.ts tests/react/Tree.spec.tsx tests/vue/Tree.spec.ts`。

### O181 React Tree 把未命中按键两次写入字母导航缓冲

- **现状**　`packages/react/src/components/Tree/render-row.tsx:123` 与 `packages/react/src/components/Tree.tsx:95–100` 都调用 `handleKeyDown`，`packages/react/src/components/Tree/state.ts:526–560` 在未命中且无键盘动作时允许冒泡。Core `packages/core/src/utils/typeahead-highlight.ts:29–34` 未命中仍保留字符。
- **实施**　沿现有容器委派处理一次，保留从目标行解析 typed key、已处理键的默认取消和 Vue/React 各自焦点调度。稳定无匹配按键的入口 2→1 次，各少一次标签和禁用数组构造。修复后可动态出现的有效前缀可命中，浏览器帧耗时待测。
- **收益（实测依据）**　可见项变化后，正确的多字符前缀在 React 中失配。每个未命中按键还重复遍历可见项以构造两份标签和禁用数组。
- **消费方与回归**　双端包根和 `/Tree`、普通及虚拟行、树内嵌套控件与嵌套树的事件所有权。保留 Arrow/Enter/Space、RTL、拖放、禁用跳过、同字母循环及 `tabindex`。避免取消未处理按键。修饰键与字母导航的组合见 O139，Tree 开启搜索时上方输入也要保留原键盘行为。
- **本地验证**　`pnpm exec vitest run tests/core/tree-utils.spec.ts tests/react/Tree.spec.tsx tests/vue/Tree.spec.ts`。

### O182 Vue VirtualList 卸载后仍保留滚动容器的尺寸观察

- **现状**　`packages/vue/src/components/VirtualList.ts:186–190` 调 `observeSize` 后丢弃句柄。`packages/core/src/utils/responsive.ts:87–109` 返回的函数负责幂等 `disconnect`。固定 20 行、100 px 视窗、40 px 行高的双端成品探针，持有观察目标的替身记录各创建 1 个观察，React 卸载后活跃数 0、断开 1 次，Vue 活跃数 1、断开 0 次，目标已脱离文档。
- **实施**　Vue 保留已有 `observeSize` 返回值，在组件卸载钩子调用。每卸载一实例释放 1 份观察，重复挂载按实例独立收尾。替身统计生命周期次数，浏览器实际保留字节未测。
- **收益（实测依据）**　每次有 ResizeObserver 的 Vue VirtualList 卸载都漏掉一次显式断开，涉及直接消费者和虚拟树等组合组件。
- **消费方与回归**　Vue `/VirtualList` 和根入口，虚拟 Tree、TreeSelect、List、ActivityFeed、CommentThread、ChatWindow 共用。保持固定/已知可变/动态尺寸的现有首读和观察行为、滚动及键盘语义。SSR 仍在挂载后调用 DOM API，缺少 ResizeObserver 时 Core 返回空函数。
- **本地验证**　`pnpm exec vitest run tests/vue/VirtualList.spec.ts tests/vue/Tree.spec.ts tests/vue/TreeSelect.spec.ts`、`pnpm test:group:advanced --framework vue`。

### O183 InfiniteScroll 在一次重试未完成时仍再次调用加载回调

- **现状**　React `packages/react/src/components/InfiniteScroll.tsx:221–229`、Vue `packages/vue/src/components/InfiniteScroll.ts:292–302` 的按钮只看 disabled，先 `reset` 再直接调用。自动路径用 `createInfiniteScrollFlight.canRequest` 检查在途和外部 loading（`packages/core/src/utils/infinite-scroll-utils.ts:246–273,294–298`）。分两次提交点击，回调均为 2 次，按钮仍可用。
- **实施**　保留手工 Retry 绕开 error 与可见门槛的语义，在 reset 前检查 pending 或受控 loading。直至首次重试完成，同一错误状态下的重试调用目标 2→1。完成或失败后可再次主动点击。组件如需展示等待态，应由同一生命周期所有者得知结束。
- **收益（实测依据）**　错误区仍在且上层未及时切换 props 时，第二次点击会启动另一请求。
- **消费方与回归**　双端 `/InfiniteScroll`、根入口、带重试/error 文案或 loading 的 Demo、键盘操作、禁用与 SSR。该错误由组件按钮接线引起，ActivityFeed 直接消费同一 Core flight，重试按钮连点两次会回调两次，纳入 O183 的重复请求验收。CommentThread 保留错误门禁，没有重试按钮。保留 Vue 监听器数组、once、同步异常报告与 React 回调本身。 复核补充（2026-12-10）：请求未完成时卸载，随后 promise 完成，回调数不再增加，卸载时监听已全部移除。
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/core/infinite-scroll-utils.spec.ts tests/react/InfiniteScroll.spec.tsx tests/vue/InfiniteScroll.spec.ts`。

### O184 InfiniteScroll 无 IntersectionObserver 时首次成功后不再自动加载

- **现状**　React `packages/react/src/components/InfiniteScroll.tsx:101–105,113–137`、Vue `packages/vue/src/components/InfiniteScroll.ts:112–155` 的 observer 路径接 `onLeave → noteSentinel(false)`，回退 `checkScroll` 只处理 `shouldLoadMore=true`。Core `packages/core/src/utils/infinite-scroll-utils.ts:252–274,291–293` 的 `awaitingExit` 于是一直为真。双端成品禁用 IntersectionObserver，`root='container'`，clientHeight 100、scrollHeight 1,000、threshold 100，依次滚到 900→100→900，成功 void 回调总数始终 1。
- **实施**　在现有回退检查中用同一个布尔值通知阈值内外，再在进入时保留门禁。样本第二次进入后调用 1→2 次。实现时沿用 Core 主轴、RTL、inverse 与阈值逻辑。 复核补充（2026-12-10）：无 IntersectionObserver 时，`root=null` 与外部元素两种输入都是挂载即回调 1 次、之后滚动不再回调，因为回退监听在 `root=null` 时挂 window，几何量的是组件自身容器，外部 root 元素上没有监听；修回退检查时一并核对监听对象与几何对象这两个取值。
- **收益（实测依据）**　落入滚动监听回退时，滚离阈值又返回无法加载第二页。
- **消费方与回归**　双端 `/InfiniteScroll` 和根、普通与反向加载 Demo、外置 root 的几何仍应单独验证、无 IO 环境及 SSR。保留 disabled、loading、hasMore、error 及短容器门禁和监听销毁。ActivityFeed、CommentThread 共享 flight/observer。禁用 IO 时两者滚入、离开、再滚入的回调计数均为 0→0，O184 同时验证这两条进入与离开路径。
- **本地验证**　`pnpm exec vitest run tests/core/infinite-scroll-utils.spec.ts tests/react/InfiniteScroll.spec.tsx tests/vue/InfiniteScroll.spec.ts`。

### O185 React VirtualList 的动态行在尺寸稳定时逐帧重绑 ResizeObserver

- **现状**　`packages/react/src/components/VirtualList.tsx:267–289` 的内联回调 ref 每次 commit 先断开，再为同一节点新建观察。观察首次发值时对每次正高度都调用 `bumpMeasuredLayout`。Chromium 149.0.7827.55，B00 成品、20×40 px、视窗 120 px、overscan 0，在初始 4 帧之后接着采样 10 帧，无输入且 3 行都 40 px。
- **实施**　让观察订阅和当前 DOM 节点同生命周期，实际测量改变时更新当前策略并重算。把当前 key、index 与 strategy 作为最新绑定读取，保留节点换位等真实 refs 更新。上述稳定窗口的每 10 帧建/断次数目标 30/30→0/0。真实改变首行 40→88 px 时，总高仍应从 800→848 px，保留锚点和命令式对齐。未估真实 CPU 时间。
- **收益（实测依据）**　静止窗口也不断重新观察可见行和提交 React 更新，常驻动态列表会持续承担这种工作。
- **消费方与回归**　React 根、`/VirtualList`、动态/估算高度 Demo 与动态组合消费者。行挪位、同键复用、替换 sizeStrategy、自定义尺寸更新副作用、RO 缺失、卸载和 Strict Mode 需分别核对。Tree 传固定数字行高，不承担此观察风暴。 复核补充（2026-12-11）：现状下 `itemCount` 依次为 1→2→1→2 时 React 可见行为 1→2→1→2，靠每次重渲染重新注册行观察后多出的重渲染读到已同步的键；键在渲染读取 `range`（`packages/react/src/components/VirtualList.tsx:131`）之后的布局 effect（`packages/react/src/components/VirtualList.tsx:150`）里同步。内存里把订阅改成与节点同生命周期、测量不变不重渲染后，同一序列变为 1→1→2→1，多一次同 props 重渲染才恢复，ChatWindow 仍显示追加消息。实现本任务时回归要包含该序列，判据是依次显示 1→2→1→2 行。
- **本地验证**　`pnpm exec vitest run tests/react/VirtualList.spec.tsx tests/core/virtual-list-strategies.spec.ts`。

### O186 Vue VirtualList 的动态行长高后等待父组件更新才校正窗口

- **现状**　`packages/vue/src/components/VirtualList.ts:140–190,267–273` 只在挂载和该组件更新时读行。唯一 ResizeObserver 绑定固定高的视窗，只调用 `readPort`。同一 20 行等高 Chromium 成品夹具通过继承的 CSS 变量把第一行从 40 改为 88 px，视窗仍为 120 px。
- **实施**　给 Vue 可测量窗口中的实 DOM 行接尺寸变化来源，仍用已有 `readMarginBoxBlockSize`、策略更新和锚点校正。处理身份变化和卸载，自然的 DOM 变化即可把 48 px 偏差校正为 0。可复用已稳定的订阅机制，保留现有挂载首测和无 RO 时的更新回退。
- **收益（实测依据）**　已绘制的行异步变高时，后续项和滚动总高继续使用旧的高度。
- **消费方与回归**　Vue 根和 `/VirtualList`、动态高度 Demo，特别是带异步图像、装饰字体、展开插槽或内部状态的行。固定行、`getItemHeight` 和 SSR 仍沿各自分支，不能用观察回调替代受支持的同步首读。动态窗口要保留 key、滚动锚点、slot DOM 和键盘语义。 复核补充（2026-12-11）：Chromium 独立挂载、200 px 视口、40 px 等高行，`itemCount` 依次为 1→2→1→2 时可见行为 1→1→2→1，传不传 `getItemKey` 都一样：渲染期先读 `range`（`packages/vue/src/components/VirtualList.ts:124`），键在 `onUpdated`（`packages/vue/src/components/VirtualList.ts:190`）里才同步，等高行下 `measureVersion` 不变，之后同 props 的父级重渲染也不恢复。ChatWindow 关闭自动滚动时追加的消息因此不显示。本任务实施段只覆盖行长高后的测量与锚点，键同步是否并入本任务由用户决定。
- **本地验证**　`pnpm exec vitest run tests/vue/VirtualList.spec.ts tests/core/virtual-list-strategies.spec.ts`。

### O187 VirtualList 的固定行诊断在通常挂载路径没有可供读取的行

- **现状**　React `packages/react/src/components/VirtualList.tsx:262–308,353–358` 和 Vue `packages/vue/src/components/VirtualList.ts:140–148,245–273` 的固定模式遍历动态分支才记录的 ref。Chromium 149.0.7827.55 用 B00 成品各挂载 20 项、120 px 视窗、每项声明 40 px、其内容高 90 px，真实行 `offsetHeight/scrollHeight=40/90`，组件警告均 0 条。
- **实施**　若保留诊断，为固定行采用仅开发态的提交后测量，复用 Core 的容差与警告去重，不让生产滚动读 `scrollHeight`。这两个明确溢出实例从 0→1 条诊断，正常高度无警告。只清理当前两个空遍历会移除此诊断目标，应与是否保留诊断一起评估。
- **收益（实测依据）**　两端现有开发诊断遗漏确实超出固定行高的内容。
- **消费方与回归**　两端 `/VirtualList`、固定高度 Demo、虚拟 Tree、TreeSelect 的固定行。保留 focus ring 不裁切以及原已观察策略生命周期。共享 `warnFixedRowOverflow` 的两个生产调用都在这两条组件诊断分支，改动后需一起复核。
- **本地验证**　`pnpm exec vitest run tests/core/virtual-list-strategies.spec.ts tests/react/VirtualList.spec.tsx tests/vue/VirtualList.spec.ts`。

### O188 动态 VirtualList 滚过 23 个可见项时仍生成 10 万个位置键

- **现状**　React `packages/react/src/components/VirtualList.tsx:144–155,191–200` 的布局 effect 依赖 scrollTop，Vue `packages/vue/src/components/VirtualList.ts:140–155,186–190` 的更新钩子按同一列表长度生成键。Chromium 149.0.7827.55，B00 成品，100,000 项、600 px、估算及实高 48 px、overscan 5，关闭 RO 隔离键工作。首次挂载及滚动 60 个位置后，两端在有或无 `getItemKey` 时均产生 61 个长度 100,000 的输入数组，末窗仅 23 个 DOM 行。 复核补充（2026-12-10）：`packages/core/src/utils/virtual-list-utils.ts:481–496` 的 `updateItemHeight` 对每行首次测量都前移 `dirtyFrom`（`:495`），随后 `:427–433` 从该行重建到末尾，不限于前段行高变化。Chromium 的 CPU Profile 里 React 每次滚动 `rebuildOffsets` 自身 5.65 ms，大于 `setItemKeys` 的 1.12 ms，键同步不是最大的单项。
- **实施**　仅内置动态策略、未传 getItemKey 时，按当前策略实例和 itemCount 同步位置键一次。首次挂载、数量变化、从显式键切回位置键时都同步，稳定滚动只计算窗口和 anchor。样本 61 个 100,000 长数组降至 1 个，可省 600 万个组件数组元素写入。保留现有 Core 位置键同步后的缩减与再增行为。隐式 Core 模式会在缩减时清除越界测量，直接跳过首次同步会改变这项语义。显式键输入的规范化成本在 V-K08-01 单独测量。
- **收益（实测依据）**　大动态列表仅按位置定位时也在每次滚动提交分配一个全量数组。
- **消费方与回归**　双端 `/VirtualList`、根、估算行高、`itemCount` 增减、0 行、从/到自定义策略、显式数字/字符串、换序、删除、anchor 和命令式滑动。把显式键 memo 在函数引用上的方案会漏掉稳定闭包内数据变更，应另以换序实证。
- **本地验证**　`pnpm exec vitest run tests/core/virtual-list-strategies.spec.ts tests/{react/VirtualList.spec.tsx,vue/VirtualList.spec.ts}`。

### O189 Vue 虚拟 Tree 每次只移动焦点也重建全树视图

- **现状**　`packages/vue/src/components/Tree.ts:358–369` 在视图 computed 读取 `activeKey.value`。Core `packages/core/src/utils/tree-controller.ts:406–456` 重建索引、可见序列和同级 ARIA 位置，却直接用首个可聚焦行作 defaultActiveKey。Chromium 149.0.7827.55 中，用 B00 子路径、1,000 和 10,000 叶项、400 px 视窗、40 px 固定行，初始 focus 后每个夹具派发 30 个 ArrowDown。
- **实施**　仅从 Vue 的 `resolveTreeView` 调用移除无用的 `activeKey`，活动行和真实焦点的处理沿用。已在 esbuild 内存对照做到各 30→0 次，6 个样本中焦点均 Row 1→Row 30，末窗均 20 个 treeitem。耗时差额只归这 30 次 Core 视图重算，端到端收益待测。
- **收益（实测依据）**　开启虚拟化时挂载的树行保持为几十个，普通焦点移动仍重建成千上万个内存行。
- **消费方与回归**　Vue 根、`/Tree`、虚拟和普通 Tree、键盘、点击、typeahead、受控选中/展开、删除当前节点和 SSR。保留真实变更导致的重算、焦点 fallback、typed key 区别、`aria-posinset` 和 lazy load。现有公开 `TreeViewInput.activeKey` 不是本内部改动的删项。
- **本地验证**　`pnpm exec vitest run tests/core/tree-controller.spec.ts tests/vue/Tree.spec.ts tests/react/Tree.spec.tsx`。

### O190 VirtualList 的 overscan/动态测量与 InfiniteScroll 的门禁用例可合并为真实状态序列

- **现状**　两端 `VirtualList.spec` 的默认窗口 React/Vue :56/:61 是 10–25 项，所谓自定义 React/Vue :67/:79 仍传默认值 5，并且只断言 ≥10。两端 :210/:215 的动态估算只断言首次 3,000 px。
- **实施**　把两端 overscan 的默认和 0→5 范围断言合到已有固定窗口 fixture，逐项断言固定窗口边界。将 React 动态样本并入动态估算样本，mock 仅作用于真实会新出现的行，验证滚动前后明确不同的总高与首项。结束还原描述符。把 InfiniteScroll 的 loading 与持续相交合进一次带真实 observer 回调的 fixture，以可滚动区和确实发过一次 load 当正对照。可先减少 2 条重复 overscan、1 条 React 动态单独挂载、2 条 loading 单独挂载，共 5 条。独立的短容器、disabled、exhausted 和 Retry 仍要有触发前后对照并按需共享同一挂载。B00 的相关四 spec 共 318.565 ms 为整文件用例窗口，无法按用例等分为节省。
- **收益（估算依据）**　合并重复挂载后仍能观察失败条件。缺少改后耗时和覆盖率。
- **消费方与回归**　两端分别保留 ref/expose、scroll、焦点、ARIA、方向、错误/重试、Promise、默认 viewport 与显式 root 的观察生命周期。Core 继续测范围算术、锚定、RTL/反向与 fallback 几何。保留六个组件 spec 的 axe 入口、三个独立 a11y 套件与现有浏览器用例。Tree 的条件点击、blockNode 等弱断言另在已查范围列明，不把 Graph 覆盖和 runtime estimate 当删测依据。
- **本地验证**　`pnpm exec vitest run tests/{react/VirtualList.spec.tsx,vue/VirtualList.spec.ts,react/InfiniteScroll.spec.tsx,vue/InfiniteScroll.spec.ts}`、`pnpm test:coverage:report`。

### O231 看板卡片数字与同文本字符串 ID 使方向键焦点停在旧卡

- **现状**　`nextTaskBoardRovingCardId` 按严格相等选中下一张，随后两端把 ID 转成 `String` 后取第一个 DOM 命中，卡片渲染键也转为相同文本。对照数字 `1` 与字符串 `'2'`，方向键能在 Number、String 两节点来回。 定位于 `packages/core/src/types/task-board.ts:8`、`packages/core/src/utils/task-board-utils.ts:455`、`packages/react/src/components/TaskBoard.tsx:127`。
- **实施**　两端使用泳道已用的 `treeKeyId` 区分卡片渲染键和列内焦点查找，保留已有字符串数据属性供定位。混合 ID 的两张卡恢复方向键来回切换，每一步转移焦点 1 次。
- **收益（实测依据）**　两端在同一列有数字 `1`、字符串 `'1'` 时均复现，实际焦点与唯一的 Tab 停靠点分离。
- **消费方与回归**　双端默认渲染与卡片 slot/renderer、过滤、折叠泳道、重排后的焦点、卡内按钮与 link、键盘抓取和 SSR。焦点查找需保留选择器转义或使用同列节点上的值比较，涵盖引号和空格。卡 ID 在事件与源索引中仍按原类型区分。
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/core/task-board-utils.spec.ts tests/react/TaskBoard.spec.tsx tests/vue/TaskBoard.spec.ts`。

### O232 每张看板卡片渲染时重新查找整列的 Tab 停靠点

- **现状**　两端每卡调用 `taskBoardRovingTabIndex`，每次在本列 `visibleCards` 上 `find` 活跃 ID。单列不指定当前焦点时，用 Chromium 拦截仅匹配探针卡组的数组 `find`，React 和 Vue 的 100 / 1,000 张卡均分别得到 100 / 1,000 次 find、10,000 / 1,000,000 次谓词比较，DOM 各保留 1 个 Tab 停靠点。 定位于 `packages/core/src/utils/task-board-utils.ts:468`、`packages/react/src/components/TaskBoard.tsx:105`、`packages/vue/src/components/TaskBoard.ts:344`。
- **实施**　每次列渲染只解析一次有效停靠 ID，按当前可见卡校验已选 ID，否则直接取首卡。每张卡对该 ID 做一次比较。1,000 张卡时，首次渲染和陈旧 ID 的查找从 1,000 次缩至 0 或 1 次，后者至多 1,000 次查找比较，另有原有逐卡等值比较。保留公开 `taskBoardRovingTabIndex` 的签名和一般输入语义。
- **收益（实测依据）**　双端真实挂载的查找次数和 ID 比较次数可直接计数。收益随一列可见卡片数量增长，未折算成整帧时间。
- **消费方与回归**　两端 TaskBoard 的普通列、过滤、折叠泳道、空列回退到列体、`draggable=false`、跨列之后的焦点与渲染 slot/children。计算只依赖当前视图、列 ID 与活跃卡。SSR 和键盘公告沿用现有接线。
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/core/task-board-utils.spec.ts tests/react/TaskBoard.spec.tsx tests/vue/TaskBoard.spec.ts`。

### O233 看板每次拖越先读取目标列所有卡片的矩形

- **现状**　`visibleCardRects` 先查询所有卡片并逐个读 `getBoundingClientRect`，随后 `getDropIndex` 遇到首个满足中心点的卡即返回。HTML5 `cardDragOver` 与触摸 RAF 都调用这条链。两端列体 276 px、卡高 42 px、间距为 Example 的 12 px，视口交叠 5 张。 定位于 `packages/core/src/utils/task-board-drag.ts:149`、`packages/core/src/utils/task-board-drag.ts:336`、`packages/core/src/utils/task-board-drag.ts:427`。
- **实施**　共享控制器按原 DOM 顺序遍历，读取一个矩形即应用同一中心点规则，找到插入点便停止。保留数组版 `getDropIndex` 和同一比较规则。在页面上同一节点列表的 56 组交替 A/B 里，1,000 张的顶端由 1,000→1 次读、中点由 1,000→501，返回索引分别恒为 0、500。顶端纯几何 p50/p95 React 为 0.6/0.9→0/0.1 ms，Vue 为 0.6/1.7→0/0.1 ms。计时分辨率为 0.1 ms，尾端最坏仍需读全部。
- **收益（实测依据）**　活跃拖越中的矩形读取从 DOM 逐次计数，另在相同节点做按需读取对照。两类时间分别记录，整帧与真机触摸收益待测。
- **消费方与回归**　两端看板鼠标与触摸、实际 42 px 之外的不等高卡、占位线、卡内 slot、空列、泳道、过滤与 WIP。沿用列体滚动、DOM 遍历顺序和 `resolveCardDropSourceIndex` 归源映射，以首次布局完成后再读为准。
- **本地验证**　`pnpm exec vitest run tests/core/task-board-{drag,utils,view}.spec.ts tests/react/TaskBoard.spec.tsx tests/vue/TaskBoard.spec.ts`、`pnpm test:group:composite -- --filter TaskBoard`。

### O234 跨容器拖越切换目标时，各项绑定重复扫描同一注册表

- **现状**　`applyDragOver` 在跨容器目标变化时通知所有控制器。每个 React render 读状态，再为每个 item 读同一状态。夹具每个 Drag 4 个 item，一次只拖 1 个，在源容器与第二个容器来回切换，另有同源和同目标负/正对照，每种 16 次模拟 HTML5 dragover 联同随后的更新。 定位于 `packages/core/src/utils/list-reorder.ts:108`、`packages/core/src/utils/list-reorder.ts:182`、`packages/core/src/utils/list-reorder.ts:225`。
- **实施**　沿用文档级注册表与现有通知顺序，按注册顺序派生一份活跃会话列表，让两条查询遍历它。会话开始、替换、结束、清除及活动实例卸载时失效，查询照读实时目标及配置。内存对照在 esbuild 装载 Core dist 时替换局部代码。预热后，48 个控制器切换一次拖越目标时，两端的整表记录访问都只剩 48 次，用于原来的通知。固定跨容器和同源都是 0 次整表访问。这里仍有每次查询最多 1 条活跃记录的工作。22 个单容器/Tree 复核场景输出相同。未换算为毫秒。
- **收益（实测依据）**　同一文档 2/16/48 个 Drag 控制器下在浏览器计实际全注册表访问，并做保留订阅派发的内存对照。收益集中在活动会话少、挂载实例多的页面。
- **消费方与回归**　两端 useDrag、Drag、List、Tree、FileManager，及公开 Core `createListReorderController`。保持同一文档注册顺序、多个会话的拒投规则、订阅与事件次数、同步回调中主动结束或替换、strict effect、跨容器数组提交和拖动标记。按文档隔离，SSR 保持无 registry。
- **本地验证**　`pnpm exec vitest run tests/core/{drag,list-reorder}.spec.ts tests/react/{useDrag,Drag}.spec.tsx tests/vue/{useDrag,Drag}.spec.ts`。

### O235 TaskBoard 两端在渲染已过滤的卡片时再次做全文匹配

- **现状**　Core `filterCards` 对非空查询匹配标题或描述，`resolveTaskBoardView` 先过滤再构造可见卡和泳道。React/Vue 各有 8 行 `cardMatchesFilter`，对相同可见卡片按同一规则做第二次匹配，结果只控制高亮。 定位于 `packages/core/src/utils/task-board-view.ts:38`、`packages/core/src/utils/task-board-view.ts:159`、`packages/react/src/components/TaskBoard.tsx:51`。
- **实施**　视图层继续唯一负责匹配。渲染层按 `Boolean(filterText.trim())` 决定是否给已显示的卡加现有高亮类。删除两份共 16 行谓词，换成每次板渲染一次布尔计算，非空时每 1,000 张渲染卡少 1,000 次重复匹配。
- **收益（实测依据）**　两个完全相同的谓词可移除，减少渲染中每卡一次匹配。按源码体量和运行次数计，未换算成 bundle 或帧收益。
- **消费方与回归**　两端 TaskBoard、复用卡片外层的自定义 slot/renderer、过滤后列内落点、空白与首尾空格、折叠泳道、隐藏列、WIP 源计数及 SSR。查询正文仍按当前大小写折叠处理，使用原查询中的空格做匹配。现有主题高亮类继续供两端消费。
- **本地验证**　`pnpm exec vitest run tests/core/{kanban-utils,task-board-view}.spec.ts tests/react/TaskBoard.spec.tsx tests/vue/TaskBoard.spec.ts`。

### O236 TaskBoard 的四条键盘标题只点按钮，另有一条空挂载

- **现状**　React `:181,642`、Vue `:189,605` 标题声称键盘，实际发送 click 并查不同列的事件或次数。React `:572` 传 `beforeCardMove` 只断言根已挂载，同一端的 `:290` 已实际启动移动、调用校验器并断言拒绝后的事件。 定位于 `tests/react/TaskBoard.spec.tsx:173`、`tests/react/TaskBoard.spec.tsx:634`、`tests/react/TaskBoard.spec.tsx:290`。
- **实施**　保留 React `:173`、Vue `:181` 并纳入被删加卡用例的 `doing`、`done` ID 断言。保留 React `:634`、Vue `:597` 并保留加列恰发一次的断言。默认插入与无监听状态分别有 React `:193`、Vue `:199`，Vue 的监听器数组和 once 由 `:242` 覆盖。React `:290` 保留真实校验器路径，移除 `:572`。WIP 拒绝、`beforeColumnMove=false` 与正常列拖动提交见 V-C30-04。 复核补充（2026-12-11）：WIP 拒绝与 `beforeColumnMove=false` 两条要触发的行为，在现有 happy-dom 环境下经组件 prop 就能触发，前者用 `enforceWipLimit`，后者用返回 false 的 `beforeColumnMove`。正常列拖动在默认矩形下只落到末尾，断言中间落点或原位时给列元素补 `getBoundingClientRect` 并在派发前定义 `clientX`。
- **收益（估算依据）**　拟减 React 3 例、Vue 2 例，合计由 113→108。本次有 axe 的定向运行中，这五条现有 case 时长和约 14.0 ms。仅描述现有个案时间。合并后运行时间和覆盖率待复测。B00 的两个 TaskBoard 文件窗口分别 343.002 / 126.869 ms，11 份均未进最慢 20。 `BASELINE.md:4686` · `BASELINE.md:4853` · `BASELINE.md:4307`
- **消费方与回归**　保留两个框架的受控/非受控、点击接线、真实键盘拖放、公告及角色。React `:464,483` 与 Vue `:464,485` 继续执行 axe 及键盘放下。保留 Drag 两端各 7 条和 DragEnhancements 两端各 15 条。后者覆盖 List、Tree、Modal 的正常接线。
- **本地验证**　`TIGER_A11Y=1 pnpm exec vitest run tests/react/TaskBoard.spec.tsx tests/vue/TaskBoard.spec.ts`、`pnpm test:coverage:report`、`pnpm test:special`。

## 测试空档与折并

Affix 测无 IntersectionObserver 的实际回退；ScrollArea 在原生横滚或 resize 后、事件派发前按键。补 Vue ScrollSpy 的 ctrl+click 与 BackTop 自定义 slot 名称优先级，`tests/core/back-top-utils.spec.ts:93–100` 的 450 是旧夹具。Tree 的 blockNode、checkStrategy、RTL 退出方向要验证实际行和键，去掉节点不存在就跳过的条件。VirtualList 还原 offsetHeight stub，滚前滚后断言不同窗口；InfiniteScroll disabled 后触发相交应无请求。TaskBoard 用真实键盘及移动拒绝取代 root 挂载，复查 React spec 的 :408、:557、:578。Marquee 在 reduce 内滚动再恢复时观察 scrollLeft 与首周期空白。

## 跨组件核对

共享拖动控制器的异常清理、卸载准入与扫描已注册目标分开计。Drag、List、FileManager 共用 list-reorder；Tree 的 drop 读取上次 dragover。ActivityFeed 重试连点及 ActivityFeed/CommentThread 禁用 IO 的滚入—离开—再滚入归 InfiniteScroll。组件生成全量键与 Core 键同步分别计；Vue VirtualList 从 1 项增加到 2 项仍只挂 1 行也需同测。两端 Table 没有逐行 callback ref，包装没有新增 resize/scroll 订阅。

## 待验证

每项的编号后列出受影响的任务或决策。探索性测量只挡对应的扩展或收益认定。

- **V-K08-01 · O188**　**显式动态键的重复同步是否是页面热点**　React `VirtualList.tsx:144–200` 的布局 effect 依赖 `scrollTop`，Vue `VirtualList.ts:140–190` 每次 update 测量。两端先构造全体键。Core `virtual-list-utils.ts:442–468` 再映射、逐项比较、至多两次线性找锚点，前段行高变化还可能按 `:427–432` 重建几乎全部偏移。用 Node 25.5.0 / happy-dom 加 B00 双端成品挂载 100,000 行，600 px / 48 px / overscan 5，稳定 `getItemKey(i) => 'row-'+i`，提交一次 `scrollTop=1440` 的 scroll 事件。React 读取键 100,069 次，Vue 100,047 次。把相同的 100,000 个键再传一遍给 Core `setItemKeys` 时，代理实记 100,000 次输入索引读取，比较走的是另建的规范化数组。这里计的是执行次数。最小补测是在实际浏览器以同组参数分别用稳定键、一次换序及首尾单行高度变更各采样 60 个滚动位置，对照现有代码与跳过稳定键重复归一化的试作。若 p50/p95 主线程时间和错帧处于噪声内，或换序后的锚点/测量保留漂移，收回建议。此处只计 Core 的显式键同步。组件构造数组计入 O188，ResizeObserver 的重绑和动态测量分别在 O185、O186 验收。 `packages/react/src/components/VirtualList.tsx:144` · `packages/vue/src/components/VirtualList.ts:140` · `packages/core/src/utils/virtual-list-utils.ts:441` **复核（2026-12-10）**　原文事实已核对。Core 单次调用读输入下标 100,000 次、比较走另建的规范化数组（`virtual-list-utils.ts:443`、`:447`），与原文一致。Chromium 双端成品真实滚轮 60 格的现状基线已量：同页每次 `setItemKeys` p50 1.3–1.4 ms、p95 1.8–3.0 ms，三轮之间每格均值相差 1.3–1.4 ms，与这次归一化同量级。补测留到 O188 开工前，届时用同组参数、稳定键、一次换序、首尾单行改高各采 60 个滚动位置，对照跳过稳定键重复归一化的试作，比 p50/p95 主线程时间和超 25 ms 的帧数；处于噪声内，或换序后锚点与测量保留漂移，就收回这部分建议。
- **V-K08-02 · O158**　**滚动根的跨文档目标**　`scroll-root.ts:71–76,151–154,229–241,252–255` 使用当前全局 realm 判断 Window、Document、Element，以及祖先遍历终点和事件对象。用已有本机浏览器对同源 iframe 分别传 Window、Element、Document 和从子文档后代自动找根，量出实际事件监听目标与 `getRect()`。若 Affix/Anchor/BackTop/ScrollSpy 已把目标归一到传入文档，或公开文档把支持域限定在应用文档，收回候选。现有主文档 spec 与 O034 的 iframe 浮层样本均未覆盖跨文档滚动根的监听目标。 `packages/core/src/utils/scroll-root.ts:71` · `tests/core/scroll-root.spec.ts:72` **复核（2026-12-11）**　已验证。三个引擎、双端成品里，传 iframe 的 Window、Element 或 Document 时四个组件的 scroll 监听都挂在父窗口，卸载时对称移除，Core 解析根同样返回父窗口，`getRect()` 为 1000×800；省略输入且宿主在 iframe 的滚动容器内时监听落在该容器（421×120），没有 overflow 祖先时回退到父窗口。原因是 `packages/core/src/utils/scroll-root.ts:71–76` 与同文件 `:229–241` 按当前 realm 判断，祖先遍历终点同文件 `:151–154` 比较的是父文档的 html/body；公开 Props 文档只写接受 Selector、Element、Window 或 getter，没有限定到应用文档。组件没有把目标归一到传入文档，候选不收回，O158 的现状成立。
- **V-K08-03 · O049**　**ResizeObserver 第二次及后续的盒尺寸读取**　两种共享 helper 的首读约定不同。若替换为 `borderBoxSize`，需要比对有边框、transform、垂直书写和不提供该字段时的 callback 尺寸，以及初始化同步时机。先在 Chrome 一次稳定挂载与三次 resize 对照 `getBoundingClientRect` 次数和四类响应式组件的尺寸。已归 O031 的首读重复另行保留。若尺寸/时序不等价或者真实 resize 没有布局代价，保留现状。 `packages/core/src/utils/responsive.ts:83` **复核（2026-12-10）**　已验证。现有 `responsive.ts:116–138` 每次挂载读 2 次矩形、之后每次 resize 读 1 次；试作挂载 1 次、resize 0 次，条目不带 `borderBoxSize` 时回退为每次 1 次。尺寸有两处不等价：自身或祖先带 transform scale 时现有报视觉尺寸、试作报布局尺寸，且与试作自己的同步首读不一致；`writing-mode: vertical-rl` 下要把 inlineSize 按 writing-mode 映射，否则宽高互换。真实 resize 有布局代价：页面布局已脏时现有回调内强制同步布局，1 实例 rect-sum p50 14.1 ms、6 实例 23.95 ms，试作 0 ms，到下一帧的总时间相近。判据「尺寸/时序不等价」成立，保留现状。O049 做的是 VirtualList 偏移复用，计划里没有任务做这个替换，不构成 O049 的前置门槛。
- **V-K08-04 · O052、D001**　**精简之后的覆盖与耗时、视口外部消费者**　O052 改动后按同一模式对比分支和窗口，任一保留断言失效即收回对应合并。D001 在授权可查的下游中按五个完整符号找具名导入，找到活跃消费者须先迁移或继续保留。当前实测只覆盖这些变更前的仓库状态。 **复核（2026-12-11）**　原文事实已核对。五个完整符号指 `viewport-utils.ts` 的 isMobile、isTablet、getViewportWidth、TIGER_VIEWPORT_BREAKPOINTS 与类型 ViewportQueryOptions，4 个值现在都能从 Core 根运行时取到，5 个名字都在 API 基线内；D001 只把 4 个值列为候选，类型保留。留到 O052 实现后，按同一模式对比合并前后的分支和窗口，任一保留断言失效即收回对应合并。下游检索部分取决于用户授权可查的下游清单，在此之前 D001 的视口部分保持待定。
- **V-C05-01 · D005**　**List 的子路径依赖能否在保留全部默认功能下变小**：B00 `BASELINE.md:315`、`BASELINE.md:720` 的 Vue/React List JS 静态闭包分别为 10 文件 / 76,602 原始 B / 各文件 gzip 合计 20,178 B 与 10 文件 / 69,049 B / gzip 合计 18,638 B。类型文件和外部 Core 不在该列内。新测实际 consumer rebundle（esbuild 0.28.1，ESM、browser、es2020、minify、treeShaking、splitting，Vue/React/ReactDOM 与 Core external，单组件单输出，Node gzip level 9）：Vue List 28,770 原始 B / 10,041 gzip B，React 25,415 / 9,741。同口径 Vue/React VirtualList 为 4,827/2,026 与 4,650/2,095，Pagination 为 6,793/2,538 与 5,772/2,409。每组件独立构建，这些值不能相加，也不能把闭包总量当可省字节。List 的虚拟化、分页、空态和 loading 都有实际分支，不能仅因静态导入就删除。需要对明确替代方案做有无差分、保留 SSR 和默认契约，再量 gzip、动态请求与真实交互。 **复核（2026-12-10）**　已验证。`BASELINE.md:315`、`BASELINE.md:720` 的 Vue/React List 静态闭包 10 文件 / 76,602 B / gzip 20,178 B 与 10 文件 / 69,049 B / gzip 18,638 B 与原文一致。重跑消费方复打包，Vue List 28,770 原始 B / 10,041 gzip B，React 25,415 / 9,741；同口径 Vue/React VirtualList 为 4,827/2,026 与 4,650/2,095，Pagination 为 6,793/2,538 与 5,772/2,409，数字与原文全部一致。D005 写明不改子路径与导出，只改虚拟分支的构造时机；有无替代方案的差分没有任务承接，不构成 D005 的前置门槛。
- **V-C05-02 · D006**　**Masonry 合批的实际主线程时长及事件兼容性**：D006 已确认重复测量，尚缺生产样式、图片异步加载、真实消费方 `onLayout` 逻辑和 60 帧以上的 Chrome Performance 对照。若单批观察器、渲染相同内容与最终 detail 的前后 p50/p95 主线程时间和错帧在噪声内，应下调收益。事件合并需要用户决定，不能将调用次数直接换算成节省毫秒。 **复核（2026-12-10）**　原文事实已核对。D006 的现状是每项各自调用 `observeSize`（`scroll-area-utils.ts:598`），`responsive.ts:87` 起每次新建一个观察器，100 项与 200 项的条目 rect 读取 10,200 与 40,400 次、观察器 101 与 201 个与原始记录一致；改后的耗时、帧率和事件节省没有数据。补测留到 D006 定案前，届时用生产样式、图片异步加载和带 `onLayout` 逻辑的消费方，在 Chrome Performance 录 60 帧以上，对照单批观察器试作合并前后的 p50/p95 主线程时间与错帧；落在噪声内就下调收益。是否合并事件由用户决定，调用次数不能换算成节省的毫秒。
- **V-C05-03 · D001**　**三个公开 Core 工具的外部使用**：仓内跟踪文件无调用不覆盖 npm 使用、动态字符串或私有消费方。以发布包使用者的静态审查、代码检索或迁移反馈为补充。发现不能迁移的消费者时不应删除。此项仅约束 D001 的决策。 **复核（2026-12-11）**　仓内事实已核对。descriptionsTitleDomId、resolveListRowKey、isCornerResizeHandle 三个函数仍从 Core 根发货，跟踪文件里除 API 基线外只有 `descriptions-utils.ts:56`、`list-utils.ts:138`、`resizable-utils.ts:77` 三处定义，没有其他调用。其余取决于用户能否提供下游的静态审查、代码检索或迁移反馈，在此之前 D001 的这三个名字保持待定，不删除。
- **V-C20-01 · O156、O159**　**Anchor/ScrollSpy 同根重复扫描和滚动锁时间窗。** L=500、四实例的实际派发 p50/p95 是 0.6/0.8 ms，当前测量说明重复布线下几何成本线性增加，浏览器仍在同一同步派发中处理。多容器只滚动其中一个时，其他三个根保持原活动项，不能将其扫描当作可省开销。合并 handler 只省回调，不能直接消除几何扫描。共享几何快照或 rAF 要先验证不同 bounds/offset、滚动回写里的同步 DOM 改写、锁住期间 `last` 更新（`anchor-utils.ts:606–625`，两端回调才查锁）和 IO/MO/resize 同帧顺序。最低成本为两个同根实例监听真实页面的相邻标题，其中首个 callback 同步改标题位置，再对照候选的即时 `aria-current`、回调顺序、布局次数和 p95。独立节流会改变公开回调时间，只有等价窗口可直接排期。 **复核（2026-12-11）**　原文事实已核对。`anchor-utils.ts:606–625` 的 `last`、`gatedEmit`、`onUserScroll` 与两端回调入口先查锁的写法属实。重跑 Core 探针，同根 500 标题、4 个订阅时每次 scroll 读 2,004 次矩形、查 2,000 次 ID，p50/p95 为 0.6/0.8 ms（81 次采样）；四个独立根各两个订阅、只滚其中一个时，其余三个根的活动项保持初值。补测留到有人提出共享几何快照或 rAF 的任务开工前，届时用两个同根实例监听真实页面的相邻标题，让首个回调同步改标题位置，对照候选的即时 `aria-current`、回调顺序、布局次数和 p95。计划里没有任务做这项合并，不构成 O156、O159 的前置门槛；O159 改成 scroll 与 scrollend 二选一后，要在实现时复核锁定期间 `last` 的更新与同帧顺序不变。
- **V-C20-02 · O163**　**同页混列外部标题。** `anchor-utils.ts:556–564,593–601,630–637` 的末尾快捷路径与 IO 注册过滤 root 外标题，普通 scroll 的最近项计算只要求 ID 存在。Chromium 两根夹具中，滚 A 的中段且传 `[#anchor-a,#anchor-b]` 会激活 B，滚到 A 底部改回 A，只传 A 则始终选 A。需要先决定既有混列调用与点击设计是否允许根外标题，然后在同一夹具对照初始、scroll、滚到底、切容器和点击。纯粹增加 `contains` 也须处理无可选项时的首 href 回退。 **复核（2026-12-11）**　仓内事实已核对。`anchor-utils.ts:556–564` 与 `:630–637` 的末尾快捷路径、IO 注册都按 `root.contains` 过滤根外标题，`:593–601` 的最近项计算只要求标题元素存在。Chromium 双端组件与 Core 观察器的两根夹具里，传 `[#anchor-a,#anchor-b]` 时滚 A 的中段激活 B，滚到 A 底部改回 A，只传 A 则始终选 A，IntersectionObserver 可用与禁用结果相同。其余取决于用户是否允许既有混列调用与点击设计带根外标题，在此之前 O163 保持现状；若允许，补 `contains` 时要同时处理没有可选项时回退到首个 href 的分支。
- **V-C20-03 · O158、O162**　**动态 overflow 与更新触发。** 已测初次挂载均监听实际 overflow 元素。把祖先 overflow 改为 visible 并仅更新 class 后，两端 Affix 和 Vue Anchor/BackTop 仍监听旧祖先，React Anchor/BackTop 在后续渲染转到 window。Vue affinity 依赖显式 prop/ref 的响应性，Affix 的监听 key 两端均没有从 live content 推断新根。需要真实 CSS breakpoint 或稳定 getter 返值变化的最小夹具，确定 public contract 何时要求自主迁移并验证旧根 teardown。ScrollSpy 通过首个可用标题找到了实际根，额外变更的 items 引用会促使重新观察，需独立使用稳定 items 把该变量去掉。A/B 先以监听对象为验收再测开销。 **复核（2026-12-11）**　原文事实已核对。在当前成品上重跑同一夹具：初次挂载两端 Affix、Anchor、BackTop 都监听实际的 overflow 祖先；把祖先 overflow 改为 visible、只更新 class 后，两端 Affix 与 Vue Anchor、BackTop 没有任何重新注册，仍监听旧祖先，React Anchor、BackTop 在这次渲染里解绑旧祖先、改挂 window。ScrollSpy 两端由首个可用标题找到显式根，items 引用变化时解绑后重挂同一根。补测留到 O158、O162 开工前，届时用真实 CSS 断点或稳定 getter 返回值变化的夹具，先定公开契约在何时要求自主迁移，再以监听对象和旧根 teardown 为验收去测试作的开销；ScrollSpy 一组要改用稳定的 items 引用。
- **V-C20-04 · O161**　**ScrollArea 重复状态发布的帧收益。** 已核对六度量和事件 payload 的两次额外读取，拖动实际有同步发出及原生 scroll 到达后的同值通知。每次同步处理低于 0.1 ms 中位数。Vue 10,000 节点加入更新提交的 p50 0.6 ms，需以固定尺寸、同值状态和真实拖动隔离更新/布局，验证在继续发每次公开 scroll 且保留即时 payload 的条件下，复用快照，或只跳过结构相同的视图状态提交，确实缩短 p95。另测 ResizeObserver 变更尺寸、双轴 gutter、RTL、JS 回调会同步改位置及 native bars。当前只记录成本，不把 0.6 ms 全计为可省。 **复核（2026-12-11）**　原文事实已核对。在当前成品上重跑同一夹具：每次 scroll 事件读 8 次 viewport 度量，`scrollTop`、`scrollLeft` 各 2 次，其余四项各 1 次；拖动时 move 同步发出 1 次，pointerup 当拍没有新增，原生 scroll 到达后又发 1 次同值通知。同步处理 p50 低于 0.1 ms 的计时精度，Vue 10,000 行含更新提交的 p50/p95 为 0.7/1.3 ms（12-09 的记录是 0.6/1.0 ms）。补测留到 O161 开工前，届时用固定尺寸、同值状态和真实拖动隔离更新与布局，对照复用快照或只跳过结构相同的视图状态提交的试作，看 p95 是否缩短，同时继续发每次公开 scroll 与即时 payload；另测 ResizeObserver 改尺寸、双轴 gutter、RTL、回调同步改位置和 native bars。
- **V-C20-05 · O157、O160、O163**　**删后覆盖与正式产物。** O160 的合并后分支覆盖与墙钟、O157/O163 的正式实现、O136 扩展的正式 Vue 发货 ESM 需在实现时复测。ResizeObserver 第二次及后续通知的盒尺寸按 V-K08-03 验证。当前仅有 Affix 同步 flow/root 读取链的测量。 **复核（2026-12-10）**　原文事实已核对。O136 给 Vue ContextMenu 与 Dropdown 的 `defineComponent` 调用加纯标记；O157 现有的只是内存对照里 Affix 同步 flow/root 读取链的 rect 次数与耗时；O160 的 49→42 条、7 条候选 2.207 ms 都是改动前数字。ResizeObserver 后续通知的盒尺寸已按另一条待验证的结论保留现状，没有需要复测的替换。留到 O157、O160、O163 与 O136 实现后：O160 照 B00 同模式复跑分支覆盖与墙钟并守住 branches 门槛；O157 用 440×320 px 元素根、scrollTop 600 px、1 与 16 个已固定实例复测每次 scroll/resize 的 rect 次数和 p50/p95；O163 用 500 项受控更新复测 p50/p95；O136 用正式 Vue 发货 ESM 按同参数比较具名子路径与组合用法。
- **V-C21-01 · O164**　**精简后的覆盖与耗时。** 按 O164 合并后对照基线的断言触发路径、覆盖率与现有窗口。任一原行为未触发，或分支命中下降，恢复该场景。当前默认与 axe JSON 均为改动前。 **复核（2026-12-10）**　原文事实已核对。审查存档里的默认与 axe 两份 JSON 都是改动前运行，O164 的用例数 24/22 与 27/26、四份文件窗口 256.398、147.085、119.037、85.548 ms 都是合并前数字。留到 O164 实现后，用 `TIGER_A11Y=1` 复跑四份 spec 的默认与 axe JSON 并重出覆盖率报告，核对被并入的 4 条原断言各至少触发一次（Previous 按钮存在、`data-marquee-pause-on-hover=false`、mouseenter 后 paused=false、focusin 后 paused=true），分支与语句命中不低于 B00 的 statements 83%、functions 84%、branches 76%、lines 85% 四项阈值；任一原行为未触发或分支命中下降，恢复该场景。
- **V-C21-02 · O166**　**Marquee 的稳定监听边界。** O166 已验证文字 DOM 变动、份数切换和卸载。实现前最低成本补测是让稳定的原生或受控 input 只改 `value` property，随后暂停，比较被观察 DOM 及克隆的 value。再在禁用 MutationObserver 的同一夹具和 SSR 水合下检查首帧、动态文本及份数。若用户输入的可见副本在当前合同中需要立即同步，仍兼容该路径。 **复核（2026-12-10）**　已验证。Chromium 双端 Marquee（repeat=2，源内放原生 input 与 span）里，只改 input 的 `value` property 不触发 MutationObserver，克隆仍是空值；随后只切换 `paused` 的一次提交才把克隆同步为输入值。禁用 MutationObserver 时首帧 2 份且有克隆，直接改源节点文本后克隆过期，下一次提交才同步，份数切到 3 后为 3 份。SSR 标记只有 1 份，水合后首帧 2 份，之后相同。现有合同里该值不是立即同步，判据「需要立即同步才兼容」不成立，O166 可以按计划让观察器只连接一次；实施时仍要保留无观察器时的提交同步。
- **V-C21-03 · O168**　**Carousel 无可推进目标时的自动播放。** `packages/core/src/utils/carousel-utils.ts:832–845` 不读取目标页，双端允许单页和有限末页调用控制器，`getNextSlideIndex` 可返回原索引。暂无浏览器资源成本对照。用相同 autoplay 间隔下的 1/16 个单页及有限尾页轮播，各取 3 个 1 秒可见窗口，比禁用 autoplay 的 rAF 次数与任务时间。若时间落在窗口波动内，保留既有节拍。若值得跳过，还需验证回到可翻页后的首个间隔、受控拒绝更新和 UI pause 控件。 **复核（2026-12-10）**　原文事实已核对。`carousel-utils.ts:832–846` 的 tick 不读目标页。现状已量：autoplaySpeed 1000 ms 时，单页与停在有限末页的轮播开启 autoplay 后每秒约 100 次 tick、主线程任务时间 20–24 ms/秒、change 事件 0 次；关闭 autoplay 后每秒 rAF 0 次、主线程任务时间不足 0.3 ms/秒；16 张循环时为 30.9–43.1 ms/秒。无目标自动播放的开销不在窗口波动内。跳过逻辑没有对应的排期任务，不构成 O168 的前置门槛；若实施，留到实现后验证回到可翻页后的首个间隔、受控拒绝更新和 UI pause 控件。
- **V-C21-04 · O167、O170**　**浏览器与恢复时机。** 目前真实过渡来自 Chromium。O167 的取消改动仍需在真实连续点击、后台→前台与本机已有其他浏览器复测。O170 在 reduce 内滚完再恢复可保留旧 scrollLeft，最低成本用同一素材核对恢复首周期无空白、在 inline-start/content 边界循环。合成 PointerEvent 只复核已送达 viewport 的事件，跨界原生捕获、原生触屏取消留给移动设备或对应 E2E。 **复核（2026-12-10）**　原文事实已核对。审查存档里的真实过渡只来自 Chromium。O170 部分已补测：Chromium、Firefox、WebKit 三引擎、双端，reduce 下容器 120/200、两份克隆 `display:none`，真实滚轮停在 0、40、80 后恢复，动画重新起动，滚动宽 600，旧 scrollLeft 保留；恢复后 1.2 秒约 2.4 个循环里空白帧 0、最大空白 0 px，回绕处跳变不超过普通单帧步长 6.4 px。结论限单块 200 px 内容、`gap=0, repeat=3`、120 px 容器。O167 的取消改动留到实现后，在真实连续点击、后台→前台和这三个引擎复测；内容比容器窄、纵向、RTL 与其他 repeat 的组合，以及跨界原生捕获和原生触屏取消，留给移动设备或对应 E2E。
- **V-C21-05 · D001**　**公开删除外部迁移。** 25 个名字的仓外具名调用未知。选定候选后，在获授权的下游按精确名称查导入并先替换。找到活跃用法需确认旧克隆布局、样式对象或类型是否已有适用替代，再决定发布版本。 **复核（2026-12-11）**　仓内事实已核对。D001 的 Carousel 与 Marquee 表共 25 个名字，都经 `packages/core/src/utils/styles/index.ts:103,111`、`packages/core/src/utils/index.ts:37` 与 `packages/core/src/index.ts:12` 发到 Core 根，24 个值在根运行时取得到，类型 CarouselVisibilityDocument 在 API 基线里。其余取决于用户授权的下游：在那里的代码按这 25 个精确名称查具名导入。在此之前这 25 名的删除清单与发布版本不定；找到活跃用法时，先确认旧克隆布局、样式对象或类型已有适用替代，再定版本。
- **V-C23-01 · D047**　D047 的两个重复筛选入口已经计数，尚需在真实示例 CSS 下比较默认谓词及受控展开接受/拒绝。若同轮匹配合并改变清空查询后的展开恢复、事件序列，或 Vue 单独切换 `autoExpandParent` 后的现有触发，按对应契约调整。和 O097 共用算法时，只测一次共同改动的收益。 **复核（2026-12-10）**　原文事实已核对。两个入口是 React `packages/react/src/components/Tree/state.ts:240–244` 的 matchedKeys 与同文件 `:246–272` 的展开 effect，Vue `packages/vue/src/components/Tree.ts:331–335` 的 computed 与同文件 `:337–356` 的 watch；React effect 依赖 autoExpandParent 与当前展开键，Vue watch 只依赖查询、树、filterFn、filterMode，单独切换 autoExpandParent 不触发。补测留到 D047 定案前：用 Tree 搜索示例的真实 CSS 与 1,000 节点，对照同轮匹配合并的试作，比清空查询后的展开恢复与事件序列，以及默认谓词和受控展开的接受、拒绝；与 O097 共用算法时只测一次。
- **V-C23-02 · O188**　O188 的 100,000 项样本隔离了键数组分配。浏览器合成滚动并关闭 RO 脱离真实帧输入，耗时不计为端到端收益。实际 CSS 下以触控板、首尾测量变更、键重排和 append 移除分别采样 60 个位置，检验稳定显式键的缓存是否能减少主线程开销且维持锚点。Core 显式键同步的单次读取数见 V-K08-01。React 首次同步取样早于自身提交，只将各滚动位置稳定后的累计数与该单次读数分别报告。 **复核（2026-12-10）**　原文事实已核对。现状基线已补：Chromium、双端成品、100,000 行、600 px、48 px、overscan 5，真实滚轮 60 格，scroll 事件到下一帧结束的间隔 p50/p95 为 React 14.8–16.5 / 16.7–18.0 ms、Vue 22.8–25.5 / 25.6–28.7 ms，帧间隔 p95 约 11 ms，超 25 ms 的帧最多 1 帧；换序、首行或末行改 96 px 后仍在同范围。留到 O188 实现后，用同组参数与实际 CSS，以触控板、首尾测量变更、键重排、append 后移除各采 60 个位置，比 p50/p95 主线程时间与超 25 ms 的帧数，并确认锚点不漂移；累计数与首次同步的单次读数分开报告。
- **V-C23-03 · O182、O185、O186**　O182 的替身证实缺断开，未量化真实浏览器中保留的字节和回收时机。O185、O186 使用真实 Chromium 的尺寸通知和最小 CSS，尚未对 WebKit、Firefox、复杂 slot 或自定义 sizeStrategy 验收。O189 的 p50/p95 是单次 Core 视图，不含完整焦点和滚动的帧成本。 **复核（2026-12-10）**　原文事实已核对。与四个任务块一致：替身记录 Vue 卸载后活跃 1、断开 0；Chromium 尺寸通知下每 10 帧建/断 30/30；首行 40→88 px 留下 48 px 偏差；O189 的耗时只计 30 次 Core 视图。留到各自实现后：O182 反复挂卸 100 次，用堆快照或内存计量看脱离文档的观察目标是否为 0、保留多少字节、何时回收；O185、O186 在 WebKit、Firefox、复杂 slot 与自定义 sizeStrategy 下复测，判据分别是每 10 帧建/断 0/0 与 48 px 偏差归零；O189 另测含焦点移动与滚动的帧成本。
- **V-C23-04 · O183、O184**　O183、O184 的异步与 fallback 探针按提交顺序触发两个 click 或滚动，结果只覆盖组件状态和回调次数。外部显式 root 的回退监听对象、horizontal/inverse RTL 和浏览器没有 IO 时的新内容异步增长需按同几何测。两端卸载泄漏的判断以实际卸载后仍发回调或回写为证，眼下仅看到未显式 reset 的闭包状态。 **复核（2026-12-10）**　已验证。双端一致：`root='container'`、默认与外部元素时 scroll 监听挂在组件自身容器，`root=null` 时挂 window（React `packages/react/src/components/InfiniteScroll.tsx:133–137`、Vue `packages/vue/src/components/InfiniteScroll.ts:149–154`），外部 root 元素上没有监听，卸载时全部移除。默认 root 是 null，回退监听挂 window 而几何量的是自身容器，所以外部元素与 null 都是挂载即回调 1 次、之后滚动不再回调。无 IO 时纵向 900→100→900 始终 1 次，复现 O184。RTL 横向三个引擎都是负值 scrollLeft 模型：正向离 inline-end 80 px 回调 1 次、101 px 0 次，反向挂载即 1 次。内容异步长高后回调数不变；请求未完成时卸载，promise 完成后回调数也不变，没有卸载后仍发的回调。
- **V-C23-05 · O190**　O190 只测了调整前的现状，合并后照 B00 同模式复跑覆盖率和耗时。若行为突变无法被保留的 fixture 抓到，继续保留对应断言或独立 case。 **复核（2026-12-10）**　原文事实已核对。O190 现在只有调整前的数字：B00 里相关四 spec 的文件窗口合计 318.565 ms。留到 O190 实现后，照 B00 同模式重出四份文件窗口与覆盖率报告，与合并前逐项对比分支命中；核对并入的 5 条原触发条件各至少触发一次，即两端 overscan 默认与 0→5 的窗口边界、滚动前后不同的总高与首项、loading 期间持续相交且确实发过一次 load。突变抓不到就保留对应断言或独立 case。阈值取 `vitest.config.ts:182–185` 的 statements 83%、functions 84%、branches 76%、lines 85%。
- **V-C23-06 · D001**　D001 的标准导出虽经发行声明和源码交叉核验，仓外命名或动态属性消费者未知。在获准的公开消费场景验证迁移与 SSR，再决定实际收窄集合。 **复核（2026-12-11）**　仓内事实已核对。Tree 与虚拟滚动的 22 个候选名字里，21 个值都在 Core 根运行时与 API 基线中，类型 TreeKeyboardContext 在基线里；保留的 getTreeVirtualAlignScrollTop 也在根上。其余取决于用户获准的公开消费场景：在那里按旧名查具名导入与动态属性读取，验证迁移表达式与 SSR。仓外的命名空间导入或动态属性读取靠静态扫描确认不了，在此之前 D001 这一组不定实际收窄的集合。
- **V-C30-01 · D060、D061**　**真机频率与终点契约**。当前触摸取消与末点差用合成事件控制时序。用安装好的 WebKit 和一台实际触摸设备复测滚动接管后的取消、触摸序号变化、滑出后返回、快速松开和列容器可滚动。分别记实际触发率及回调次数。末点变更沿 D037 的发布决策。 **复核（2026-12-11）**　仓内事实已核对。跟踪文件里没有 `touchcancel` 监听，板级非被动 `touchmove` 只看 tracker 的 engaged（`packages/core/src/utils/task-board-drag.ts:292–301`），`onTouchEnd` 保留该值（`packages/core/src/utils/task-board-utils.ts:528–532`）。页内合成触摸在 Chromium 与 WebKit 双端复现两项，各提交 1 次：取消后上一张卡仍在拖动态，下一次拖另一张卡提交的是上一张；触摸放到另一块看板的同名列时来源看板提交、目标看板 0 次。Chromium DevTools 可信触摸 16 个场景里，序号变化被浏览器拆成两次点按、0 次提交；滑出后返回 1 次、移动后立即松开 6 次、停顿后在末点松开 4 次，都按末点各提交 1 次。末点差只出现在同一任务里派发末次 move 与 end 的合成序列。落到列体的滑动由浏览器接管，只发 pointercancel、不发 touchcancel，列体滚动 103–143 px；落在卡片间 12 px 间隙的触摸会落到下一张卡并变成拖动，拖动提交过一次后列体滑动全部被 preventDefault，点一张卡后才恢复。其余取决于一台实际触摸设备，本机 WebKit 页内不能构造 Touch、本机 Firefox 未启用触摸拖动；在此之前 D060、D061 只有合成事件与模拟触摸的数据。
- **V-C30-02 · O232、O235**　**TaskBoard 虚拟窗口**。两端渲染 `visibleCards` 或展开泳道里的每张卡，board 横向溢出、列体纵向滚动，均未调用 `calculateVirtualRange` 或 overscan。用 O232/O233 的同一数据复测优化后 100/1,000/5,000 卡的挂载、滚动和跨列拖放，分别记录 DOM、p50/p95 和漏帧。若仍有稳定长任务，再看窗口策略能否同时保住可变卡高、过滤归源、泳道、键盘与滚动中的落点。 `packages/react/src/components/TaskBoard.tsx:251` · `packages/vue/src/components/TaskBoard.ts:525` · `packages/core/src/utils/task-board-utils.ts:12` **复核（2026-12-11）**　原文事实已核对。两端整体渲染 `viewColumn.visibleCards`（React `packages/react/src/components/TaskBoard.tsx:289`、Vue `packages/vue/src/components/TaskBoard.ts:575`），根横向溢出、列体纵向滚动（`packages/core/src/utils/task-board-utils.ts:12` 与同文件 `:24`），两端与 Core 的看板工具里都没有 `calculateVirtualRange` 或 overscan。O232、O233 的样本只有 100 与 1,000 张，5,000 张是新增规模。留到 O232、O233、O235 实现后，用同一份单列卡片数据在 100、1,000、5,000 张下复测挂载、滚动与跨列拖放，记录 DOM 节点数、p50/p95 与漏帧；若仍有稳定长任务，再试窗口策略，并核对可变卡高、过滤归源、泳道、键盘与滚动中的落点。
- **V-C30-03 · O234**　**指针命中合并**。共享控制器的 List 探针确认每次活跃移动命中一次，尚无保持滚动与跨容器接线的 A/B。最小补测在坐标静止但列体/外部滚动改变、遮挡/捕获、源目标同 ID、源位移先更新的场景对照一次移动的同步通知、布局和落点。若只减少重复通知且回调、顺序和拖动预览一致，再排期。样本见同输入。 **复核（2026-12-10）**　原文事实已核对。List 探针里两端 20 与 200 行、同一行附近反复移动和交替两行各 48 次移动都命中 48 次，空闲与未越阈值各 12 次都是 0 次；200 行时命中函数累计 React 6.8 / 26.1 ms、Vue 7.6 / 4.4 ms。补测留到指针命中合并被提出排期之前：在坐标静止但列体或外部滚动改变、遮挡与捕获、源目标同 ID、源先位移四类场景里，对照一次移动的通知次数、布局次数与落点；只减少重复通知且回调、顺序和拖动预览一致才排期。O234 做的是注册表派生，不含命中合并，不构成 O234 的前置门槛。
- **V-C30-04 · O236**　**两条薄挂载与列移动**。React `:557,578` 仅查根，`:408` 标题写列移动而只查 `draggable`。前两条的后续取舍要先使现有用例能触发 WIP 拒绝与 `beforeColumnMove=false`，并验证正常列拖动提交。现有 Core WIP 测试保护算法，无法代替组件 prop 传入。O236 暂只计五例。 `tests/react/TaskBoard.spec.tsx:556` · `tests/react/TaskBoard.spec.tsx:408` · `tests/core/task-board-utils.spec.ts:183` **复核（2026-12-11）**　已验证。happy-dom、双端成品里三件事都能经组件 prop 触发：带 `enforceWipLimit` 时把卡拖进已满的列，`cardMove`、`columnsChange`、`beforeCardMove` 均为 0 次、DOM 不变，不带该 prop 时同一拖放 `cardMove` 1 次；`beforeColumnMove` 返回 false（同步或异步）时钩子 1 次、`columnMove` 与 `columnsChange` 0 次、列序不变，返回 true 时各 1 次；正常列拖动 x=800 落到末尾、x=500 落在第 1、2 列之间、x=100 落回原位为空操作，连续两次拖动提交 2 次。落点由列矩形与 clientX 决定：happy-dom 的矩形全为 0、`fireEvent.drop` 不送达坐标时也提交，但只落到末尾；要断言中间位置或原位，须给列元素补 `getBoundingClientRect` 并在派发前定义 `clientX`。
- **V-C30-05 · O236、D001**　clearActiveListDrag 从 Core 根发货，仅三份 spec 调用；保留现有清理入口，缺少等价的外部取消全部会话 API。精简 TaskBoard 用例后复跑覆盖率与墙钟。 **复核（2026-12-11）**　原文事实已核对。`clearActiveListDrag` 在 Core 根（`packages/core/src/utils/list-reorder.ts:620`），遍历文档注册表逐个控制器调 `clearSession`；同文件另外三个导出按实例或按事件工作，没有第二个清空全部会话的 API，D001 已写明保留。仓内调用只有 Core list-reorder 与两端 useDrag 三份 spec，都不在 TaskBoard 用例里。留到 O236 实现后，用 `TIGER_A11Y=1` 复跑两端 TaskBoard spec，再跑 `pnpm test:coverage:report` 与 `pnpm test:special`，核对这三处调用仍在、四项覆盖率不低于 83%/84%/76%/85%，文件窗口与 B00 的 343.002 / 126.869 ms 对比。
- **V-C05-04 · D037**　分别对 Resizable 与 Splitter 的正常 up 发送不同于最后 move 的位置，记录最终宽度、受控回写、取消时是否提交。 **复核（2026-12-10）**　已验证。双端一致。Resizable 起始 200，move 后 240，在 +80 px 松开后到 280：结束时按松开坐标再算一次，多发一次 resize 与回写，再发 resize-end；Escape 与 pointercancel 都恢复 200，仍发 resize 与 resize-end。Splitter 起始 [298, 298]，move 后 [338, 258]，松开后 [378, 218]；Escape 回到起始尺寸，pointercancel 停在取消点的 [358, 238]，也发 resize-end，不回滚。受控时 Resizable 渲染宽度全程 200，回写 5 次；Splitter 窗格宽度仍跟随拖动，回写为百分比数组 5 次。结论：两端的 up 坐标都已经生效；「取消不提交」只对 Resizable 成立。
- **V-C23-07 · D037、D048**　Tree 拖放在两个可能目标之间松开，记录最后 move 的目标、up 的目标和提案。覆盖父级立即接受、延迟及拒绝，与取消分开。 **复核（2026-12-10）**　已验证。提案取最后一次 dragover 的行与位置，与 drop 事件落在哪一行无关：最后 move 在 b 的后 1/4、drop 派发到 a，提案是 c 放到 b 之后；没有任何 dragover 直接 drop，或以 dragend 取消，都不发提案，顺序不变。父级立即接受时双端在 drop 当拍呈现新顺序，更新 treeData 先于 drop；延迟接受时 React 在回写前保持旧顺序，Vue 当拍就显示新顺序；拒绝时同样只有 React 保持旧顺序。真实浏览器会在 drop 位置先派发 dragover，最后 move 与 up 不同行只在合成事件下出现，D037 里 Tree 这一项没有可观察差异；两端的呈现差异已由 D048 登记。
