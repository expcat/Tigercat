# 浮层、反馈与导航

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

让浮层订阅、焦点、滚动锁与实际面板文档一致，使菜单、标签与分页响应真实输入。

## 前置与顺序

不重写全套浮层或菜单。先校准文档、锚点与顶层 dismiss，再验证组件 iframe、嵌套、关闭恢复；受控搜索展示先决策。

## 任务表

| 编号 | 波次 | 端  | 任务 | 来源 | 可观察验收 |
| ---- | ---- | --- | ---- | ---- | ---------- |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

## 测试空档与折并

Vue Dropdown 的 End 用例（`tests/vue/Dropdown.spec.ts:515–539`，O134 复核）有计时性间歇失败。Vue 3.5.39 的 `createInvoker` 会跳过时间戳不晚于监听挂载时间的冒泡事件。若挂载后同一毫秒内派发 End，焦点可能停在 First，根监听也收不到事件。单独重跑 `pnpm exec vitest run tests/vue/Dropdown.spec.ts`，再在临时副本里等到下一毫秒才派发。应聚焦 Last，根监听应只收到一次 `defaultPrevented=true` 的 End。若仍失败，按回归排查。

保留 Drawer 在 `tests/vue/feedback-ssr.spec.ts` 与 `tests/react/feedback-first-paint.spec.tsx` 的保护。Spotlight 的 mask 必须产生第二次关闭，归测试设施篇。React Tabs 的可关闭 tab 在全量嵌入 axe 下有两个 `nested-interactive` 节点（`tests/react/Tabs.spec.tsx:871–891`）；修语义后同时验证启用、禁用、关闭按钮及键盘。Collapse 的方向键、RTL 与焦点还原、Menu 数字键 1 与字符串 "1"、禁用 More 项均应有真输入。命令式确认的同步及异步 preventDefault 两端已一致，消除 React 额外包装时保留两类。

## 跨组件核对

全屏 Loading 的 Escape 与滚动锁纳入顶层 dismiss/锁计数；ColorPicker 在 iframe 的 Escape 仍需独立复现，ContextMenu 已验证。确认容器卸载后 Promise 未结算，内层 toast 的 onClose 仍触发一次；如需更改关闭时机，先写独立验收。WorkflowTimeline 的直接按钮和 More 各有一处 Popconfirm（React :585,655、Vue :703,754）。

## 待验证

编号后列出关联任务或决策。按当前所缺的条件分类，结论以每条末尾的复核为准。

### 待用户输入 · 下游调用与迁移

- **V-C22-03 · D001**　D001 的仓外使用。公开根有现成消费者，当前仓无法证实第三方使用频度。用户逐项决定收窄范围后才做迁移与发布验证。 **复核（2026-12-10）**　仓内事实已核对。D001 列出的候选名在仓内都只出现在定义文件和测试里，源码里仍有引用的名字都是迁移表里保留的替代入口。抽 41 条迁移表达式在发货 dist 上做 316 个用例的新旧输出对照，0 处不一致。其余取决于用户逐项给出仓外使用情况并决定收窄范围，在此之前 D001 只登记，不迁移，不改发布面。 **复核（2026-12-20）**　用户已批准。D001.14（C21-F09、C22-F08）按 2026-12-11 批准的破坏性版本方案收回 45 个 Core 根公开名（25 个 Carousel/Marquee、20 个 LoadingBar/Progress/Skeleton 反馈 helper）。44 个运行时名在基点 a60f2a544 独立检出与本对话重建当前树上逐项重放旧调用与迁移表达式共 260 组最少边界输入，产物取值、诊断与对象引用 0 处不一致；CarouselVisibilityDocument 编译期双向恒等、反向对照 TS2344。5 处已批准差异（createInitialLoadingBarState 引用语义、getLoadingBarFillClasses 超集 class、resolveLoadingBarColor 外部颜色校验、getScrollTransform translate3d 形式、resolveCarouselWindowTransition 窗口过渡模型）已写入迁移说明并逐项自核。运行时核对 44 名从根与全部 23 个 JS 子路径取不到，18 个保留替代 helper 仍在根，api 基线恰删 45 名 0 新增（5610→5565），子路径与 Vue/React 包入口、props 不变。删后 release:check、api:baseline:check、publish:check --skip-build 在重建产物上通过，全量 584 文件 10713 例通过。缺少仓外消费清单，下游具名导入检索与迁移确认等待人工验收。
  **复核（2026-12-30）**　待用户输入。安装包和全量测试通过，缺少仓外具名消费清单。按 D001 相关符号检索获授权下游，并核对迁移后的调用与类型。

### 待用户输入 · 产品行为与契约

- **V-C17-02 · O132**　**配置项与声明式菜单混用、选择事件契约。** React 同时渲染非空 `items` 和声明式菜单，Vue 显式菜单节点覆盖由 `items` 生成的菜单。Vue Dropdown 的勾选项点击按 `select` 再 `check` 发出，Space 只发 `check`。React 共享 renderer 对勾选只发 `onCheck`，普通项才发 `onItemSelect`。Vue 嵌套的勾选 `select` 已有定向用例保护。是否统一需先确认产品契约、实际公开调用和迁移方式。最低成本是查认可的文档与调用并在四个组件各重放普通项、Space 和指针选择。见 `packages/react/src/components/Dropdown.tsx:422–447`、`packages/react/src/components/ContextMenu.tsx:554–590`、`packages/react/src/components/popup-menu-items.tsx:65–76,206–218`、`packages/vue/src/components/Dropdown.ts:174–197,312–326,619–647`、`packages/vue/src/components/ContextMenu.ts:925–940`、`tests/vue/Dropdown.spec.ts:709–744`。 **复核（2026-12-10）**　仓内事实已核对。Vue Dropdown 的勾选项点击先发 `click`，父组件转成 `select`，再发 `check`；Space 只发 `check`，见 `packages/vue/src/components/Dropdown.ts:174–197,312–326`。React 的勾选项在点击与 Space、Enter 下都只调 `onCheck`，普通项才调 `onSelect`，见 `packages/react/src/components/popup-menu-items.tsx:60–78,204–218` 与 `packages/react/src/components/Dropdown.tsx:422–447`。生成的 Props 文档只列回调名，不写顺序。仓内用到勾选项的只有两端 dropdown 03 示例，都没绑回调。其余取决于用户定产品契约，在此之前 O132 保留两端现有的事件顺序。 **复核（2026-12-21）**　已验证。Chromium 对比 O132 修改前后的 Vue、React 两端 Dropdown 和 ContextMenu，混用时的渲染结果、普通项点击、勾选项点击与 Space 的回调顺序均未变化。是否统一仍待用户决定。 **复核（2026-12-21）**　已验证。O134 前后用 Chromium 重放四个入口，混用时 Vue 只显示显式菜单，React 显示两组。勾选项和单选项的 Space、Enter、点击，以及普通项的点击，回调顺序和关闭行为均与基线一致。 **复核（2026-12-21）**　已验证。用 Chromium 对照 O135 前后四个入口的正式构建。混用时 Vue 只显示显式菜单，React 显示两组。复选项和单选项的 Space、Enter、点击以及普通项的点击均保持原有回调顺序与关闭行为。 **复核（2026-12-21）**　已验证 O137。Chromium 对照双端 ContextMenu 正式构建，混用时 Vue 只显示显式菜单，React 保留两组。复选项和单选项的 Space、Enter、点击以及普通项点击均保持原有回调顺序、键盘冒泡和关闭行为。是否统一仍待用户决定。
  **复核（2026-12-30）**　待用户输入。已重放两端混用、点击及键盘顺序。Vue 显式菜单覆盖配置，React 两组共存。决定是否统一混用优先级、选择事件顺序和关闭规则。
- **V-C19-03 · D044、D045**　**Pagination 焦点策略和播报。** 在 Chromium 让 `defaultCurrent=9` 的下一页按钮按 Enter 到末页，因当前焦点按钮被原生禁用，两端焦点变为 `BODY`。普通快速跳转提交后 React 到活动页按钮，Vue 留在输入框。待确定实际推荐的键盘停靠点、浏览器和读屏器组合，再决定是否调整末页与跳转焦点。O153 的 live region 基线只观察 DOM，缺真实读屏器的播报时序。 **复核（2026-12-10）**　仓内事实已核对。`pagination-focus` 记录里从第 9 页到末页时两端 `active` 都是 BODY，Vue 常规翻页全程 `live` 为空。其余取决于用户定键盘停靠点、要支持的浏览器和读屏器组合，并提供一次真实读屏器验收，在此之前 D044、D045 保留现有的焦点与播报行为。 **复核（2026-12-19）**　用户已批准 D044 采用显式启用的校验方式。在 Chromium 中对照基点与新包，自动修正输入时焦点仍在跳页框，按 Enter 提交后 Vue 留在输入框，React 移到当前页按钮。在第 9 页聚焦下一页按钮并按 Enter 到达末页时，两端焦点均回到 `BODY`。这些行为与基点一致。键盘停靠点的选择与真实读屏播报仍待单独人工验收。 **复核（2026-12-19）**　用户已批准 D045。在 Chromium 中，第 10 页改为每页 20 条后，基点与新包均显示第 5 页。React 的 `aria-live` 文本仍为 `Page 5 of 5`，Vue 仍无该区域。快速跳转与末页的焦点落点均与 D044 复核一致。键盘停靠点和真实读屏播报仍待人工验收。 **复核（2026-12-22）**　O153 归档后 Vue 常规分页已有 `sr-only`、`aria-live="polite"` 的页码状态，翻页随同更新（DOM 验证，两端文本相同）；真实读屏的播报次数与时序仍待人工验收，本条状态不变。 **复核（2026-12-27）**　O351 验证补充省略号跳页输入框（`ellipsisJump: true`）焦点落点实测：在 Chromium 149.0.7827.55 正式 dist 下，`current=5`（`defaultCurrent=5`）在省略号输入框按 Enter 提交异页页码（如 `'12'` 跳第 12 页）时，React 焦点移到活动页按钮（如 `BUTTON[Page 12]`）、Vue 留在原省略号输入框（`INPUT[Go to page]`），与基点一致（O351 仅清空输入值、未改 `focusIntent` 与焦点迁移策略）；若提交后原省略号输入框因省略号 token 消失而卸载（如跳到第 3 页），两端焦点均落 `BODY`；若提交同页页码（如第 5 页输 `'5'`，页码未变但输入框被清空），输入框仍挂载，两端焦点均留在 `INPUT[Go to page]` 未发生意外抢焦。省略号跳页输入框隐式角色已由 Vue `spinbutton` 改为 `textbox`，真实读屏对该角色的播报及键盘停靠点选择仍随本条一并人工验收，状态保持「待用户输入」。
  **复核（2026-12-30）**　待用户输入。已观察翻页后焦点及跳页输入角色，键盘停靠方案和实际播报尚未确认。确定末页与跳页输入卸载的焦点目标，实测读屏角色与提示。
- **V-C19-04 · O154**　**Breadcrumb 的折叠当前页是否应有 href。** O154 证实 `current=true` 时折叠菜单仍保留原生跳转而可见项是 span，方案先恢复语义。若要改变既有菜单路径，先检查真实中间 current 的消费方式，再决定是否为该组合保留可导航行为。 **复核（2026-12-10）**　仓内事实已核对。`breadcrumb-menu` 的 current 用例里地址是 `http://c19.test/base#current`、`events` 为空、焦点回到触发器；两端折叠项都渲染 `<a>`，见 `packages/react/src/components/Breadcrumb.tsx:324–333`、`packages/vue/src/components/Breadcrumb.ts:385–397`。仓内消费方都只在末项写 `current`。其余取决于用户定折叠项的 `current` 是否保留原生跳转，在此之前 O154 只恢复名称和 `aria-current`，折叠项仍渲染 `<a>`。 **复核（2026-12-22）**　双端 Chromium 实测中，显式 current 的折叠项仍为 `<a>`，激活后均跳转 `#current`、关闭菜单并回焦省略号触发器，业务回调均为 0 次。
  **复核（2026-12-30）**　待用户输入。O154 已恢复名称和当前页语义。折叠项仍原生跳转且不发业务回调。核对中间项被标为 current 的实际用法，再决定折叠项是否保留 href。

### 待用户输入 · 设备与读屏

- **V-C16-01 · D040**　**触摸松开点与真机频率**　D040 保留现有“非零跟手优先”策略。Chromium 记录中，400 px 面板最后一次移动为 50 px、松开改为 180 px，两端 Modal 与底部 Drawer 都保持打开。跟手为 0 时均走手势距离后备并关闭。需要决定同类触摸动作以最终触点还是已显示跟手位置结算，再验收零值、反向回撤和可滚正文。复跑两份 sheet 探针并记录移动端真实 `touchmove`/`touchend` 到达顺序，是区分 D040 陈旧值和端点策略的最低成本补测。 **复核（2026-12-10）**　仓内事实已核对。重跑两份 sheet 探针共 24 行，与存档逐行相同：400 px 面板最后一次移动 50 px、松开改为 180 px 时，两端 Modal 与底部 Drawer 的 `events` 都为空；跟手为 0 时都走手势距离后备并关闭。35% 阈值与结算函数在 `packages/core/src/utils/gesture-utils.ts:219,231–240`。其余取决于用户定结算策略，并提供移动端真机上 `touchmove` 与 `touchend` 的到达顺序，在此之前 D040 保持现有策略和迁移要点不变。 **复核（2026-12-18）**　用户已批准 D040，保留非零跟手优先。Chromium 合成触摸重放两份探针共 24 行，仅 React Modal 和底部 Drawer 同批越线与回撤的 4 行回调改变。400 px 面板以 140 px 为界，跟手停在 50 px、松在 180 px 时仍保持打开，跟手归零后才按松手手势判断。反向回撤、正文滚动、触摸来源、速度和取消均通过。D040 已归档，移动端真机事件顺序及同批发生频率按要求跳过，等待人工验收。
  **复核（2026-12-30）**　待用户输入。D040 的合成手势确认非零跟手优先，同批移动和松开的真机频率未知。在代表性触屏设备记录移动、回撤和松开的原生顺序及频率。
- **V-C22-01 · O175**　O175 的实际辅助技术朗读。已验证 status DOM 是否加入。实现后用真实屏读器在 reduce 模式下各执行一次首次 error 和一次已 start 的 finish，确认准确播报且无重复。 **复核（2026-12-10）**　仓内事实已核对。两端的 `error()` 在 `packages/vue/src/components/LoadingBar.ts:102`、`packages/react/src/components/LoadingBar.tsx:115`。其余取决于用户用真实读屏器验收：在 reduce 模式下各执行一次首次 `error` 和一次已 `start` 后的 `finish`，确认播报准确且无重复。验收前 O175 只申报 status DOM 的变化。 **复核（2026-12-22）**　已验证 status DOM。Chromium 149 中双端根入口与子路径在 reduce 下冷 `error` 均加入 1 个 locale 对应的 `role="status"`、0 个 progressbar，随后宿主清零；en-US 文本为 `Loading failed`，zh-CN 为 `加载失败`，已 `start` 的 `finish`/`error` 与三轮同页计时通过。真实读屏器在 reduce 下的准确播报与是否重复仍待人工验收，本条正文与状态不变。
  **复核（2026-12-30）**　待用户输入。status 节点及本地化文本已验证，尚无实际读屏输出。在减少动效模式下分别触发首次 error、启动后的 finish，记录漏报和重复。

### 方案启动时再验

- **V-C16-03 · 暂无排期任务**　**Vue 声明的可兼容变更**　全包发布声明的归因方法见 V-T02-03。现有样本补齐 6 对的 AST 字节。需先用隔离的声明构建检查 root、子路径和 Volar 的 props/emits、默认值、slots 与组件 exposes。在类型夹具上若任一原有表达式的推断丢失，就不能用较短的签名作为替代。 **复核（2026-12-10）**　原文事实已核对。本项讲的是全包发布声明的归因，与 O004 处理的运行时子路径无关，约束对象已改标为暂无排期任务。归因同 V-T02-03。补测留到为声明折叠登记任务之前，届时用隔离的声明构建检查根入口、子路径和 Volar 的 props/emits、默认值、slots 与组件 exposes；任一原有表达式的推断丢失，就不采用较短的签名。
  **复核（2026-12-30）**　留待实施前。声明体积已定位，尚无缩短签名的排期。与 V-T02-03 一起验证入口、Volar 的属性、事件、插槽与实例类型。
