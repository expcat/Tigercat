# 发布入口与体积

[路线图](../ROADMAP.md) · [范围与证据](00-scope.md) · [契约决策](12-decisions.md) · [波次](14-waves.md)

## 目标与边界

固定 external、压缩方式和消费者后，隔离框架反馈、Core 聚合与具体组件初始化带入的静态依赖。

## 前置与顺序

保持根、子路径和类型条件可用。先复核同口径预算与安装包，再改边；命令式首次使用、SSR、具名导入分别取样。

## 任务表

| 编号 | 波次 | 端  | 任务 | 来源 | 可观察验收 |
| ---- | ---- | --- | ---- | ---- | ---------- |

## 实施与验证

以下命令留给实施时在本地执行。体积、耗时与覆盖率分别用同一输入和配置复测。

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

编号后列出关联任务或决策。按当前所缺的条件分类，结论以每条末尾的复核为准。

### 方案启动时再验

- **V-T02-03 · 暂无排期任务**　Vue 发布声明比 React 多 674,092 B unpacked（851,679 对 177,587。`BASELINE.md:2320–2324`）。需先逐文件归因到根声明或共有类型折叠，确认能在保持 Props 与 slots 类型的情况下减量。最低成本是重用 B00 tarball 清单，对齐 `index.d.mts` 和两端同名组件声明的大小、导出与重复类型。当前不申报发布或 TypeScript 编译收益。 **复核（2026-12-10）**　归因已完成。851,679 与 177,587 B 与当前 dist 的 173 和 174 份声明一致。差额 674,092 B 中 668,245 B 落在两端同名的 165 份组件声明：Vue 有 161 份把运行时 props 选项整体展开在 `vue.DefineComponent<vue.ExtractPropTypes<{…}>>` 里，从 `ExtractPropTypes` 到文件末尾合计 722,562 B；React 同名声明有 162 份引用 Core 或共享声明块的类型，例如 Table 为 18,632 对 1,342 B、VirtualTable 为 18,901 对 411 B、Pagination 为 11,051 对 1,048 B。根 `index.d.mts` 为 16,540 对 14,757 B，composables 与 hooks 为 5,000 对 6,205 B。减量试作留到为声明折叠登记任务之前，届时在隔离构建里保持 Props 与 slots 类型，比较类型检查结果和声明字节数。本项原先标的约束对象是 O004，O004 只处理运行时子路径清单，已改标；当前没有排期任务承接，不申报发布或 TypeScript 编译收益。
  **复核（2026-12-30）**　留待实施前。O004 只校对运行时子路径，声明精简没有排期。启动声明优化时再比较同一消费项目的类型检查和压缩前后字节。
