# Changelog

本文档记录 Tigercat UI 组件库的所有版本变更。

## Unreleased

- **Vue List 空数据加载时延后渲染 Empty（Vue，O080）**：根因是 Vue `List` 的 `renderItems()` 空分支只判断 `paginatedData.value.length === 0`，不看 `props.loading`，空数据加载期间提前在 `inert` 内容区插入 `Empty`（React `List` 的条件已是 `paginatedData.length === 0 && !loading`）。现把条件改为 `paginatedData.value.length === 0 && !props.loading`：loading 期间不再渲染 `Empty`，保留 `aria-busy`、外层 `inert` 与 skeleton 覆盖层，内容区按常规（`<ul></ul>`）、virtual（`VirtualList` 外壳）或 grid（`<ul class="grid …">`）分支渲染；`loading` 结束且数据仍为空时显示 `emptyText`（含 locale 回退），对齐 React。Core、React、公开 props、事件、导出与生成物均未改。
  - **行为边界与 Chromium 实测（149.0.7827.55，正式 `dist` 打包，Vue 根入口与 `/List` 子路径，对独立基点 worktree `7aec3f8aa`，115 项对照断言全部通过，0 pageerror）**：空数据 `loading: true` 时基点 DOM 有 `No data` 而改后无 `Empty`，`aria-busy="true"`、inert、skeleton 均在；`loading` 改为 `false` 后 `Empty` 出现，文案与基点相同（默认 `No data`、显式 `O080-EMPTY`、中文 locale 回退 `暂无数据` 各一次），响应式 `true → false → true` 切换正常。依赖 loading 期间查询 Vue List `Empty` DOM 的测试或样式会观察到变化（loading 期间 DOM 不再有该节点）。非空数据 + loading（含自定义可点击行 `tabindex` `-1 → 0` 恢复）、非空数据不 loading、空数据不 loading、分页切到空页后的非加载态均与基点深度相等或逐字节相同；非加载与非空加载的 SSR HTML 逐字节相同。空数据 + loading 的 SSR 变化（Vue 根入口与子入口一致）：常规 `1098 → 924 B`、virtual `1098 → 1211 B`、grid（`gutter: 16`）`1098 → 967 B`、grid（`xs: 2` 无 gutter）`1098 → 955 B`、`virtual` + `grid`（grid 优先）`1098 → 967 B`、受控越界空页 `3781 → 3607 B`，inert 内分别为 `<ul></ul>`、`VirtualList` 外壳或 `<ul class="grid …">`，与 React 对应分支一致（Vue 保留既有注释锚点 `<!---->`，spinner SVG 输出差异为两端既有差异）；上述 loading 场景外层 `aria-busy`、`inert` 与 skeleton HTML 与基点逐字节相同。AX 树中基点 loading 期间的 `Empty` 本就因 `inert` 不暴露，改后 DOM 与 AX 树均无，加载结束后恢复；`TIGER_A11Y=1` Vue List 16/16 通过。hydrate 10 例 0 警告且复用原节点，卸载后容器清空；React 各场景前后深度相等。渲染耗时收益未测。
  - **测试与门禁**：`tests/vue/List.spec.ts` 新增 1 条用例（空数据 `loading` `true → false → true` 下 `Empty` 与 busy/inert/skeleton 的切换），既有用例未删改；复制到基点 worktree 运行 **1 失败 / 15 通过**（失败恰为新用例，loading 期间实际存在 `No items`），改后任务块定向 `pnpm exec vitest run tests/react/List.spec.tsx tests/vue/List.spec.ts` **32/32** 通过。全量 `pnpm test` **584 文件 10,891/10,891** 一次通过；`pnpm test:coverage` 紧接其后一次通过（580 文件 **10,850/10,850**，statements **86.16%**、functions **89.8%**、branches **78.43%**、lines **89.35%**，阈值 83/84/76/85）；`test:special`（41 例）、`test:a11y`（45 例）、`test:group:layout`（49 文件 **903/903**）、`publish:check --skip-build`、串行 `types:check` 与 `lint`（0 error、7 条既有 warning）、改动文件 Prettier、被跟踪文件 `docs:links`（0 条失败）全部通过。`api:baseline:check`、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 通过且无 diff。
  - **体积与预算**（Node v25.5.0，zlib 1.2.12，连续两次 `pnpm build` + `pnpm size:check`，两次均 **48/48** 通过且读数完全一致）：Core (full) **266,922 → 266,922 B**（+0 B，预算 275,000 B）；Vue (full) **273,005 → 273,013 B**（**+8 B**，预算 274,000 B，余 987 B）；React (full) **267,534 → 267,534 B**（+0 B，预算 268,000 B，余 466 B）；48 项中仅 Vue (full) 变化 +8 B，均在原预算内，`.size-limit.json` 未改。
  - **迁移与待验证**：无公开契约变更（无导出、props 或事件变化），不写 MIGRATION。`docs/plan/05-scroll-drag.md` 的「待验证」清单无 O080 或 C05-F04 编号条目；无必须人工验收项。

- **Vue Masonry 配置变化复用根 ResizeObserver（Vue，O079）**：根因是 `packages/vue/src/components/Masonry.ts` 的配置 watch getter 每次返回新数组（`[isResponsiveMap(props.columns), isResponsiveMap(props.gap)]`），任何 `columns` / `gap` 值变化（包括数值列数 `3→4` 等同形变化）都触发 `bindRoot()`，先断开根 `ResizeObserver` 再重建，并重读同步根 `getBoundingClientRect`（挂载读取加 `observeElementSize` 内首读共 2 次同步读取）。现保留触发条件与挂载时无条件观察根不变，watch 回调按是否有 `ResizeObserver` 分支：有 `ResizeObserver` 时不重绑根观察器（宽度变化由常驻根观察器投递，`columnCount` / `gapPx` 重算仍走既有 `[columnCount, gapPx, containerWidth]` watch）；无 `ResizeObserver` 且有根节点时只同步重读一次根宽写入 `containerWidth`（不再先断开再重绑）。挂载、卸载清理、SSR、Core、React Masonry 与公开 props / 导出均未改。
  - **行为差别与无 `ResizeObserver` 降级（Chromium 149.0.7827.55，正式 `dist` 打包，Vue 根入口与 `/Masonry` 子路径，对独立基点 worktree `fc7206ee0`）**：只改数值或响应式 `columns` / `gap` 时，基点每步为 1 创建 / 1 断开 / 2 次同步根 rect（另有 1 次原生 RO 回调内根 rect），改后为 0 创建 / 0 断开 / 0 次同步根 rect；列数变化导致根内容高度变化时，保留的常驻根观察器会原生投递 1 次 RO 内根 rect（固定根高 200 px 对照组 6 步总根 rect 全为 0）。每步最终 DOM 列数、`columnGap`、`layout` 次数与 payload 与基点一致；差别是「先切 `columns` 再改容器宽跨断点」的复合序列中，改后少发一帧基于旧列数的瞬态过期 `layout`（实测 `3→{xs:1,md:3}` 后 `1200→600` 基点 `[col=3 h=[26.67,0,0], col=1 h=[80], col=1 h=[80]]`、改后 `[col=1 h=[80], col=1 h=[80]]`，反向 `360→1200` 基点少去掉的 1 次为旧列数 `1` 的瞬态帧），去掉该旧列数首帧后剩余 `layout` 序列、最终列数与列高逐项相同。直接以响应式 map 挂载后改容器宽 `1200→600→360→1200` 整个场景与基点深度相等（列数 `3→1→1→3`，根 rect `2/1/2`、`layout` `2/2/2`）。无 `ResizeObserver` 环境下降级语义与基点完全一致：指定 6 个转换（`3→4`、`{xs:1,md:3}→{xs:2,md:4}`、`gap 16→8`、`3→{xs:1,md:3}`、`gap 16→{xs:8,md:16}`、`{xs:1,md:3}→3`）每步同步重读 1 次根宽、0 创建 0 断开，只改容器尺寸不自动更新，「先改容器宽 `1200→500` 再只改数值 `columns` `4→3`」同步重读 1 次拿到 500 px 新宽度并把 `columnGap` 从 `16px` 更新为 `8px`，上述无 RO 场景 JSON 与基点深度相等。子项增减 `1→4→1` 与基点深度相等，卸载后活跃被观察目标为 0（有 RO 时根观察器断开 1 次），Node SSR 8 份 HTML 逐字节相同，hydrate 0 警告 0 错误且与基点一致，React Masonry 各场景读数与基点全等。配置更新耗时未测。
  - **测试与门禁**：`tests/vue/Masonry.spec.ts` 新增 1 条用例（数值列 `3→4` 复用根观察器、不读根 rect、卸载断开 1 次），复制到基点 worktree 运行失败（19 条中 1 失败 / 18 通过，`MockResizeObserver.instances` 预期 2 实际 3），改后任务块定向命令 **47/47**、React Masonry **18/18** 通过。全量 `pnpm test` **584 文件 10,890/10,890** 一次通过；`pnpm test:coverage` 一次通过（statements **86.16%**、functions **89.8%**、branches **78.42%**、lines **89.35%**，阈值 83/84/76/85）；`test:special`（41 例）、`test:a11y`（45 例）、`test:group:layout`（902 例）、`publish:check --skip-build`、串行 `types:check` 与 `lint`（0 error、7 条既有 warning）、改动文件 Prettier、被跟踪文件 `docs:links`（0 条失败）全部通过。`api:baseline:check`、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 通过且无 diff。
  - **体积与预算重记**（Node v25.5.0，两次 `pnpm build` + `pnpm size:check` 读数一致）：Core (full) **266,922 → 266,922 B**（+0 B，预算 275,000 B）；Vue (full) **273,009 → 273,005 B**（-4 B，预算 274,000 B，余 995 B）；React (full) **267,534 → 267,534 B**（+0 B，预算 268,000 B，余 466 B）；React Masonry 子路径 **1,977 B** 不变；Vue Masonry 子路径 **1,999 → 2,012 B**（**+13 B**，超原预算 2,000 B 共 **12 B**）。按派工授权把 `.size-limit.json` 的 Vue Masonry 子路径预算由 **2 kB 上调到下一个整 kB（3 kB，3,000 B）**，上调后 `size:check` **48/48** 通过；除 Vue (full) -4 B 与 Vue Masonry 子路径 +13 B 外其余 46 项与基点相比均为 0 B。
  - **迁移与待验证**：无公开契约变更，不写 MIGRATION。`docs/plan/05-scroll-drag.md` 的「待验证」清单无 O079 编号条目；无必须人工验收项。

- **两端 Rate 补齐 FormItem 接线（双端，O315，破坏性变更）**：根因是两端 Rate 没有按 Slider 的模式消费 FormItem 上下文：React 在 O298 只接了 `name` / `value` / `onChange`，缺 `id`、`labelId`、`describedBy`、`required`、`disabled` 与 `onBlur`；Vue 完全没有注入 `FORM_ITEM_CONTROL_INJECTION_KEY`，具名 FormItem 内的 Rate 仍是非受控，不读字段值也不回写表单。现两端以具名（FormItem 上下文 `name` 非空）为接线条件：字段值取 `readFiniteFormNumber(...) ?? 0`（显式 `value` / `modelValue` 优先），提交回写 `formItemControl.onChange`（保留 O298 按当前接受值 `Object.is` 去重的边界），`disabled` 合并 FormItem / Form 的 `disabled` 为 `effectiveDisabled`（作用于 `aria-disabled`、`tabindex=-1`、键盘守卫、指针与悬停锁定、空星颜色），根滑块 `id`（显式 `id` 优先）、`aria-labelledby`（显式非空值优先，否则取 `labelId`；有 `labelledby` 时不再输出默认 `aria-label`）、`aria-describedby`（`mergeAriaDescribedBy` 合并显式值与 FormItem 描述/错误 id）、`aria-required`（显式值优先）与失焦 `onBlur`（先调调用方的 `onBlur`，再调上下文的 `onBlur`）。`status` 与 `shakeTrigger` 不接（Rate 没有输入框外观与抖动结构），Core、Form / FormItem 源码、`VueFormItemControlContext` / `FormItemControlContextValue` 形状、公开 props 与包入口均未改。无性能收益。
  - **破坏性变化与无 `name` 边界**：Vue 具名 FormItem 内的 Rate 由非受控改为随字段值显示并回写（初值不再是内部 `defaultValue` 或 0，字段非有限数字时归 0；交互写回表单模型并触发 change / blur 校验）。React 具名 FormItem 内的 Rate 补齐 label、描述/错误、required、FormItem/Form disabled 与失焦校验关联（值读写 O298 已有）。显式 `value` / `modelValue` 的显示优先级不变（具名内显式受控值在交互时仍会把提议值回写字段，与 Slider 一致）。按验收字面「无 `name` 的行为不变」，无 `name` 的 FormItem 内 Rate 连 O298 的 `onChange` 上下文回写也关闭（`name` 为空时 FormItem 内部 `updateValue` 本就是 no-op），也不接 label / 描述 / required / disabled / onBlur 关联，与 Slider / Input 不同。Chromium 实测无 `name` FormItem 下 Rate 与 Slider 读数对照（基点与改后的 Rate 完全一致）：无 `name` Rate 在 FormItem `disabled` 与 Form `disabled` 下均为 `aria-disabled` 缺省（读作 false）、`tabindex="0"`、键盘与点击仍改值（如 4→1），虽有 `label` 文本但滑块 `id` 缺省（`label[for]` 指向 `…-field` 不匹配）、`aria-labelledby` 缺省、输出 `aria-label="Rating"`、`aria-describedby` 缺省；同条件无 `name` Slider 则 `id` 等于 `label[for]`（`…-field`）、`aria-labelledby` 指向 `…-label`，FormItem `disabled` 与 Form `disabled` 下均为 `aria-disabled="true"`、`tabindex="-1"`。另有一处 DOM 属性微调：独立 Rate（或无 `name` FormItem 的 Rate）显式传非空 `aria-labelledby` 时不再重复输出默认 `aria-label="Rating"`，实测 AX 树名称基点与改后均为自定义名称（如 `My Stars`），无障碍名称不变。
  - **Chromium 实测（149.0.7827.55，独立基点 worktree `dd7f34c94` 与改后各自正式 dist 打包离线安装，两端根入口与 `/Rate` 子路径，基点/改后各跑一遍共 123 项对照断言全过）**：具名 FormItem（字段 `score: 3`，label `Score`，extra `Pick a rating`，`required`，blur 规则 `score >= 2` 否则报 `Score too low`）内，改后两端一致：初值显示 3 颗星且 `aria-valuenow="3"`；键盘 `ArrowRight` 与点击第 2 颗星后显示、模型与提交值依次为 4、2，提交结果 `{ valid: true, values: { score: 2 }, errors: [] }`；滑块 `id` 等于 `label[for]`（`…-field`），`aria-labelledby` 指向 label 的 id（`…-label`）；`aria-describedby` 初始含 extra id（文本 `Pick a rating`），失焦触发 blur 校验、值 1 报错后同时含错误 id 与 extra id（文本 `Score too low`、`Pick a rating`）；`aria-required="true"`；FormItem `disabled` 与 Form `disabled` 下均为 `aria-disabled="true"`、`tabindex="-1"`，键盘与指针均不改值。基点 React 初值与值回写已随字段（O298），但 `id` 缺省与 `label[for]` 不匹配、`aria-labelledby` 缺省、`aria-label="Rating"`、`aria-describedby` 缺省（报错后也不含错误/描述）、`aria-required` 缺省，FormItem/Form disabled 下 `aria-disabled` 缺省、`tabindex="0"` 且键盘与点击可绕过禁用改值，AX 树名称为 `Rating`、无 `description`。基点 Vue 完全不随字段值：初值 `aria-valuenow="0"`、0 颗星，键盘交互只改内部值而模型仍为 `{ score: 3 }`、提交仍是 `score: 3`，失焦校验计数不增加，label / required / disabled / describedby 关联全缺。改后两端 AX 树初始为 `name="Score"`、`description="Pick a rating"`、`value=3`，报错后 `description="Score too low Pick a rating"`（仅核对 Chromium AX 树与 axe，未做真实 VoiceOver / NVDA 读屏器人工实测）。
  - **回归、a11y 与 SSR / hydrate**：无 `name` FormItem（含 defaultValue、disabled）与独立 Rate 的 10 个 SSR 场景 × 两端 × 根/子入口共 **40/40 份 HTML 与基点逐字节相同**；具名 FormItem 4 个场景共 **16/16 份**变化全部在 `role="slider"` 根标签属性（新增 `id` / `aria-labelledby` / 有描述时的 `aria-describedby` / required 时的 `aria-required`，有 `labelledby` 时去掉默认 `aria-label`；Vue 另含随字段值变化的 `aria-valuenow` / `aria-valuetext` 与星形填充类），外层 form / label / extra 属性不变。hydrate **24/24** 复用原 DOM 节点且 0 console 警告/错误、0 pageerror。axe 每侧 20 次扫描（每端根/子 × 具名初始 / 具名报错 / 具名禁用 / 无 name FormItem / 独立）全部 **0 违规**（axe-core 4.12.1 的 `slider` 允许 `aria-required`，`aria-allowed-attr` 单独跑也 0 违规）。O298 受控拒绝去重（父组件始终给 0 并拒绝 0.5）R、R、L 累计 `onChange` 基点 React 与改后两端均为 `[0.5, 0.5]`（Vue 基点原为 `[0.5, 1, 0.5]`，本次同步修复），显示保持 0；`readOnly`、`disabled`、`clearable`（`allowClear`）、`allowHalf`、`count`、RTL 方向键、非受控默认值、显式 `value`/`modelValue`（含 `null`）显示优先级均与基点一致。
  - **测试、门禁与生成物**：两端 `Rate.spec` 各新增 2 条用例（未改既有断言）。改后的两份 Rate spec 复制到基点 worktree 运行结果为 **3 failed / 39 passed**（React 第 1 条值绑定因 O298 在基点已过；React 第 2 条 8 个 label / required / describedby / blur / disabled soft 断言失败；Vue 2 条全部失败），基点 tracked diff 已核对为 0；改后任务块定向命令（双端 Rate 与 Form 4 个 spec）**4 文件 177/177** 通过。全量 `pnpm test` **584 文件 10,889/10,889** 通过；`pnpm test:coverage` 紧接一次通过（580 文件 **10,848/10,848**，statements **86.16%**、functions **89.8%**、branches **78.42%**、lines **89.35%**，阈值 83/84/76/85）；`test:special`（41 例）、`test:a11y`（45 例）、`TIGER_A11Y=1` 双端 Rate（42 例）、`test:group:form`（105 文件 **2,356** 例）、`publish:check --skip-build`、串行 `types:check` 与 `lint`（0 error、7 条既有 warning 均不在改动文件）、改动文件 Prettier 全部退出 0。按授权只更新 `scripts/generate-api-docs.mjs` 的 Rate Note（补具名 FormItem 读写字段、名称来自 `label`、FormItem/Form disabled 出 Tab `tabindex=-1`，保留原有说明），经 `pnpm docs:api` 与 `pnpm mcp:build` 重跑生成物，diff 仅涉及 `references/shared/props/rate.md`、`references/examples/rate.md` 与 MCP snapshot 对应文件及 manifest；`api:baseline:check`（Core 仍为 **5,478** 个导出）、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate`（行数与体积预算）、`tests/mcp`（23 例）全部通过。被跟踪文件 `docs:links` 0 条失败（`.local/` 下存档既有失败不计）。
  - **体积与预算重记**（Node v25.5.0、zlib 1.2.12，连续两次 `pnpm build` + `pnpm size:check`，两轮读数完全一致）：Core (full) **266,922 → 266,922 B**（+0 B，预算 275,000 B）；React (full) **267,390 → 267,534 B**（**+144 B**，预算 268,000 B 不动，余 466 B）；Vue (full) **272,818 → 273,009 B**（**+191 B**，超原预算 273,000 B 共 9 B，仅余量不足）。按派工授权把 `.size-limit.json` 的 Vue (full) 预算由 **273 kB 重记为 274 kB（274,000 B）**，重记后余 991 B，`pnpm size:check` **48/48** 通过；其余 46 项（含 Rate 子路径）与基点相比均为 0 B 漂移。
  - **迁移**：依赖旧版 Vue 具名 FormItem 内 Rate 非受控内部值的用法需显式传 `modelValue` / `v-model`（或 `value`）管理，或去掉 FormItem 的 `name`；测试若断言具名内 Vue Rate 初值为 0、提交不更新或报错时无描述关联需同步改预期（详见 `docs/MIGRATION.md`）。`docs/plan/04-form-options.md` 的「待验证」清单无 O315 编号条目；本任务无必须人工验收项（真实读屏器播报如需覆盖属后续人工抽测，不影响本任务自动验收结论）。

- **TagsInput 粘贴全拒时保留被拒候选（双端，O314）**：根因是双端 `handlePaste` 给 Core `commitTagCandidates` 的 `pendingFallback` 传的是剪贴板末尾未完成文本 `pasted.pending`，而逐字路径 `handleInputChange` 传的是 `pending || candidates.at(-1)`；Core 在候选全部被拒时原样返回该回退，导致粘贴末尾无分隔符外文本时（如已有 `a` 粘贴 `a,`）输入框变成空串，与逐字输入 `a,` 保留 `a` 不一致。现两端 `handlePaste` 保持传给 Core 的 `pendingFallback` 不变，把外层最终回退改为 `result.pending || fallback`（`fallback = pasted.pending || (pasted.candidates.at(-1) ?? '')`），两条路径同构：候选全部被拒且剪贴板没有末尾未完成文本时，最后一个被拒候选回到输入框且光标在末尾。Core `commitTagCandidates`、公开 props、提示文案与事件签名均未改，无性能收益。
  - **Chromium 实测（独立基点 worktree `7e7ce1b9a` 与改后各自正式 `dist`，两端 × 根入口与 `/TagsInput` 子路径 × 受控同步接受/受控父级拒绝/非受控 × 真实剪贴板 `Meta+V` 与合成 paste）**：600 行组合观测中 432 行与基点逐字段相同，168 行差异全部仅为输入值与 `selectionStart` / `selectionEnd`（从 `''`、光标 `0` 变为最后一个被拒候选、光标 `1`），标签、提示文案、`aria-describedby`、焦点、`onChange` / `update:modelValue` 与 `add` 次数及 payload 差异数为 0，根入口与子路径结果 100% 一致。已有 `a` 粘贴 `a,`：输入 `''`/0 → `'a'`/1；已有 `['a','b']` 粘贴 `a,b,` 两候选全拒：输入 `''`/0 → `'b'`/1；粘贴 `a,b`（末尾文本 `b`）仍 `'b'`/1；粘贴 `a,tail` 仍 `'tail'`/4。三种全拒原因一致：`max` 已满提示 `Tag limit reached`、`beforeAdd` 返回 `false` 提示为空串（`beforeAdd` 返回字符串按契约是转换候选值而非拒绝文案，转换后重复被拒亦同样保留回退）、重复提示 `Already added`，事件均 0 次且与基点相同。部分成功（如 `a,b,c` 中 `a` 重复）仍保留末尾文本 `'c'`；只粘贴分隔符、纯文本无候选、逐字 `a,`、Enter 提交重复、`addOnBlur` 与基点逐字段相同。第 1/2/3 次全拒粘贴的输入值与光标均在第 1 个 rAF 帧内落定（与基点同帧）。SSR 32 份 HTML 与基点逐字节相同，hydrate 64 组 0 警告 0 错误，axe 0 违规。
  - **测试、门禁与体积**：两端 spec 各新增 1 条用例，复制到基点 worktree 运行结果为 **2 failed / 55 passed**（失败恰为两端新增用例，均 `expected '' to be 'a'`），改后任务块定向 3 文件 **57/57** 通过。全量 `pnpm test` **584 文件 10,885 例**通过；`pnpm test:coverage` 一次通过（580 文件 **10,844** 例，statements **86.16%**、functions **89.8%**、branches **78.42%**、lines **89.35%**，阈值 83/84/76/85）；`test:special`（41 例）、`test:a11y`（45 例）、`TIGER_A11Y=1` 双端 TagsInput（42 例）、`test:group:form`（105 文件 **2,356** 例）、`publish:check --skip-build`、串行 `types:check` 与 `lint`（0 error、7 条既有 warning 均不在改动文件）、改动文件 Prettier、被跟踪文件 `docs:links`（0 条失败）全部通过。`api:baseline:check`（Core 仍为 5,478 个导出）、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 通过且无生成物 diff，`.size-limit.json` 未改。Node v25.5.0（zlib 1.2.12）连续两次 `pnpm build` + `pnpm size:check` 读数一致且均 **48/48** 通过：Core (full) **266,922 → 266,922 B**（预算 275,000 B），Vue (full) **272,805 → 272,818 B**（**+13 B**，预算 273,000 B，余 182 B），React (full) **267,374 → 267,390 B**（**+16 B**，预算 268,000 B，余 610 B）。
  - **迁移**：纯缺陷修复、公开 API 与契约不变；因「粘贴全拒后输入框由清空变为保留最后一个被拒候选」是可观察行为变化，已在 `docs/MIGRATION.md` 写一条简短版本间说明（测试断言改期望为被拒候选；依赖空串继续输入的自动化脚本在下一帧全选删除触发原生 `input` 清空）。本任务无专属编号待验证项，无必须人工验收项。

- **修复 React 受控 Mentions 同步接受后光标跳到正文末尾（React，O302，破坏性变更）**：根因是 React `Mentions` 的 `commitValue` 只在非受控分支保存 `insertMention` 返回的光标（`pendingCaret`），受控分支不保存，父组件同步接受并回写新文本时浏览器把光标落到正文末尾（例如受控正文 `hello @a tail`、光标在 `@a` 后选择 Beta 后正文为 `hello @beta  tail`，光标落在 `[17,17]` 而非 Vue 的 `[12,12]`）。现 `packages/react/src/components/Mentions.tsx` 在受控分支同样记录本次插入的光标与目标文本（`{ caret, value }`），并触发一次组件本地 state 检查，使无依赖的 `useLayoutEffect` 在提交后先清空 `pendingCaret`，仅当 textarea 的 DOM 值等于该目标文本（本次提案已被同步接受并落到 DOM）时才恢复 `setSelectionRange(caret, caret)`；非受控分支、清空按钮、Vue Mentions、Core、公开 props、事件签名与导出均未改。光标位置变化无性能收益。
  - **Chromium 实测（149.0.7827.55，独立基点 worktree `5556e5aae` 与改后各自正式 `dist` 与正式 tarball 离线隔离安装，React 根入口与 `/Mentions` 子路径，另测 React 开发版 StrictMode，Vue 作对照）**：受控 `hello @a tail` 光标 8 在 `@a` 后按键盘 Enter 或指针点击选择 Beta，父级同步接受后两端文本均为 `hello @beta  tail`，React 选区由基点 `[17,17]` 变为与 Vue 相同的 `[12,12]`；焦点保持 textarea，`change("hello @beta  tail")` 在 `select({id:"beta",value:"beta",label:"Beta"})` 之前的次序、payload 与原生 `FormData`（`body=hello @beta  tail`）均与基点一致。开头、空查询、中间、长后缀、末尾、多前缀（`@` 与 `#`）、自定义前缀（`~`）与 `maxLength` 16（超长拒绝）/ 17（恰好容纳）组合除同步接受光标外其余字段与基点相同，光标与 Vue 一致。
  - **不变项与事件边界**：父级拒绝（正文保持 `hello @a tail`、选区 `[8,8]`）、延迟接受（40 ms `setTimeout` 与 `queueMicrotask` 在回写前保持旧正文与 `[8,8]`，回写后停在正文末尾 `[17,17]` 不回放旧光标）、拒绝后外部改成其他值、受控与非受控互切、非受控插入恢复光标（插入 `X` 得到 `hello @beta X tail` 且光标 `[13,13]`）、具名 FormItem 显式受控拒绝、只读/禁用、清空按钮、IME 合成守卫、真实 `mentions/04` 异步重排（活动高亮 Beta、选后正文 `hi @beta ` 与 `已选成员 ID member-2`）均与基点逐字段相同。具名 FormItem 字段绑定同步接受光标同样由 `[17,17]` 变为 `[12,12]`（FormData、事件与焦点与基点一致）。父级拒绝且完全不重渲染时连续重复同一提案，因 Mentions 受控 `requestValue` 直接按 `next !== resolvedValue` 通知而不经 `useControlledState` 值去重，基点 React、改后 React 与 Vue 的 `change` / `select` 累计次数均为 1、2、3、4（与 O301 MaskInput 不同，无事件次数变化）。SSR HTML 与基点逐字节相同，hydrate 0 警告，axe（wcag2a/wcag2aa）0 违规。真实读屏与真实中日韩输入法人工验收按用户要求跳过。
  - **测试、门禁与体积**：`tests/react/Mentions.spec.tsx` 新增 2 条用例，复制到基点 worktree 运行结果为 **1 failed / 25 passed**（失败恰为受控同步接受恢复光标主路径用例，实收 `selectionStart` 17、期望 12），改后任务块定向 3 文件 **63/63** 通过。全量 `pnpm test` **584 文件 10,883 例**通过；`pnpm test:coverage` 一次通过（statements **86.16%**、functions **89.8%**、branches **78.41%**、lines **89.34%**）；`test:special`（41 例）、`test:a11y`（45 例）、`TIGER_A11Y=1` 双端 Mentions（51 例）、`test:group:form`（105 文件 **2,354** 例）、`publish:check --skip-build`、E2E `picker-focus` 三浏览器 **54/54**、串行 `lint`（0 error、7 条既有 warning）与 `types:check`、改动文件 Prettier、被跟踪文件 `docs:links`（0 条失败）全部通过。`api:baseline:check`、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 通过且无 diff，`.size-limit.json` 未改。Node v25.5.0（zlib 1.2.12）在干净环境连续两次 `pnpm build` + `pnpm size:check` 读数完全一致且均 **48/48** 通过：Core (full) **266,922 → 266,922 B**（预算 275,000 B），Vue (full) **272,805 → 272,805 B**（预算 273,000 B，余 195 B），React (full) **267,361 → 267,374 B**（**+13 B**，预算 268,000 B，余 626 B）。
  - **迁移**：受控 React `Mentions` 同步接受提及插入后光标改为停在刚插入的提及之后（与 Vue 一致）；依赖旧行为「光标落在正文末尾」的调用方需在受控回写后自行调用 `setSelectionRange`（详见 `docs/MIGRATION.md`）。本任务无专属编号待验证项，无必须人工验收项。

- **修复 React 受控 MaskInput 同步接受后光标跳到末尾（React，O301，破坏性变更）**：根因是 React `MaskInput` 的 `applyValue` 在受控分支把 `pendingCaret` 置为 `null`，父组件同步接受并把新格式化值写回时浏览器把光标落到输入末尾（例如受控 `value="12/34"`、`mask="##/##"`，选中 `[1,3]` 粘贴 `9` 后显示 `19/34`，光标落在 `[5,5]` 而非 Vue 的 `[3,3]`）。现 React `packages/react/src/components/MaskInput.tsx` 的受控与非受控分支都记录格式化结果的光标与 `maskedValue`，受控分支同时触发一次组件本地 state 检查，使无依赖的 `useLayoutEffect` 在提交后先清空 `pendingCaret`，仅当输入框 DOM 值等于该 `maskedValue`（即本次编辑已被同步接受并落到 DOM）时才恢复 `setSelectionRange(caret, caret)`；Vue `MaskInput`、Core、公开 props、事件与导出均未改。单次编辑的 `onChange` / `onComplete` 次数与 payload、隐藏 input 与原生 `FormData` 提交值与基点一致。
  - **Chromium 实测（149.0.7827.55，独立基点 worktree `e5d69c733` 与改后各自正式 tarball 离线安装，根入口与 `/MaskInput` 子路径，Vue 作对照）**：受控 `value="12/34"` 或 `"1234"` 选中 `[1,3]` 粘贴 `9`，父级同步接受后 DOM 均为 `19/34`，React 光标由基点 `[5,5]` 变为与 Vue 相同的 `[3,3]`（合成 `ClipboardEvent`、CDP `Input.insertText`、真实系统剪贴板 `Meta+V` 三种方式一致），`onChange` 1 次、payload `('1934', { maskedValue: '19/34', completed: true })`、FormData `date=1934` 前后不变。同步接受下的选区替换、开头/中间/末尾插入、删除与退格、跨分隔符长度变化的单次编辑光标全部与 Vue 相同。
  - **不变项与受控范围内的跟随变化**：父级拒绝（保留原值与原选区 `12/34` `[1,3]`）、延迟一拍（`setTimeout` 30 ms 或微任务）接受（不恢复旧光标，光标同基点停在末尾）、拒绝后外部改成其他值或外部同值更新、受控与非受控互切、`defaultValue` 非受控恢复、具名 FormItem 字段绑定与显式受控拒绝、只读/禁用均与基点逐字段一致；SSR HTML 与基点逐字节相同，hydrate 零警告、axe 0 违规。按批准范围有三处与 Vue 一致的光标变化会连带后续输入结果：（1）连续两次编辑时第二次输入/删除/退格作用在正确光标处，DOM 文本与后续 raw/表单值随之与 Vue 一致（如 `12/34/56` 选中 `[1,4]` 连续输入 `8`、`7` 由基点 `18/47` 变为 `18/74`，均为 `[4,4]`）；（2）结果掩码串恰好等于当前显示串的同值粘贴（`12/34` 选中 `[1,2]` 粘贴 `2`）不触发 `onChange`，但光标由 `[1,2]` 移到 Vue 同款的 `[3,3]`；（3）合成 `compositionend` 走 `applyValue` 时光标取 `result.caret` 与 Vue 一致。另实测发现受控拒绝后触发本地检查 render 会把共享 `useControlledState` 的内部去重 ref 同步回外部接受值：父级拒绝且不重渲染时连续提交相同提案，改后每次都会发出 `onChange`（基点 React 只发第 1 次，改后与 Vue 一致）。真实中日韩输入法人工验收按用户要求跳过。
  - **测试、门禁与体积**：`tests/react/MaskInput.spec.tsx` 新增 2 条用例，复制到基点 worktree 运行结果为 **1 failed / 24 passed**（失败恰为受控同步接受恢复光标主路径用例，实收 `selectionStart` 5），改后任务块定向 3 文件 **74/74** 通过。全量 `pnpm test` **584 文件 10,881 例**通过；`pnpm test:coverage` 一次通过（statements **86.16%**、functions **89.8%**、branches **78.41%**、lines **89.34%**）；`test:special`（41 例）、`test:a11y`（45 例）、`TIGER_A11Y=1` MaskInput（45 例）、`test:group:form`（105 文件 **2,352** 例）、`publish:check --skip-build`、串行 `lint`（0 error、7 条既有 warning）与 `types:check`、改动文件 Prettier、被跟踪文件 `docs:links`（0 条失败）全部通过。`api:baseline:check`（Core 仍为 **5,478** 个导出）、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 通过且无 diff，`.size-limit.json` 未改。Node v25.5.0（zlib 1.2.12）在干净环境连续两次 `pnpm build` + `pnpm size:check` 读数完全一致且均 **48/48** 通过：Core (full) **266,922 → 266,922 B**（预算 275,000 B），Vue (full) **272,805 → 272,805 B**（预算 273,000 B，余 195 B），React (full) **267,326 → 267,361 B**（**+35 B**，预算 268,000 B，余 639 B），React MaskInput 子路径 **3,100 → 3,126 B**（+26 B，预算 4,000 B）。
  - **迁移**：受控 React `MaskInput` 同步接受后光标改为停在格式化结果位置（与 Vue 一致），依赖旧行为「光标总在末尾」的调用方需自行调用 `setSelectionRange`（详见 `docs/MIGRATION.md`）。本任务无专属编号待验证项（V-C07-01 的受控光标部分已复核，真实中日韩输入法人工验收仍归 D013），无必须人工验收项。

- **具名 FormItem 中的 Select 区分 null 与空串字段值（双端，O300，破坏性变更）**：根因是两端 FormItem 把字段值经 `fieldValue ?? ''` 规范化后再提供给控件，具名 FormItem 内字段为 `null` 时 Select 收到 `''`，只要选项里有 `value: ''` 就会把它当成已选项显示并标记 `aria-selected`，与直接给 Select 传 `null` 的占位符表现不一致。现两端 FormItem 额外通过包内私有通道提供原始字段值（React 新增内部 `packages/react/src/internal/form-item-raw-value.ts` context，Vue 新增模块私有 Symbol `FORM_ITEM_RAW_VALUE_INJECTION_KEY`，均不进包入口与 API 基线），共享 FormItem 提供给其他消费方的 `fieldValue ?? ''` 保持不变；两端 Select 在私有通道值非 `undefined` 时读取原始字段值，否则回退原 `formItemControl.value`（未设置字段 `undefined` 路径与基点一致），Core `coerceSelectFormValue`、`VueFormItemControlContext`、`FormItemControlContextValue` 与显式 `modelValue` / `value` 优先级均未改。
  - **Chromium 对照（149.0.7827.55，基点 worktree `9a8b14e3b` 与改后各自正式 tarball 隔离安装，根入口与 `/Select` 子路径）**：具名 FormItem 模型 `null` 且含空串选项时，由基点选中空串项改为显示占位符 `Choose a value`、无 `aria-selected` 项、清除按钮消失；模型 `''` 时仍选中空串项。两端各 36 场景（root/subpath 各 18）共 72 场景、320 个观测步中 264 步与基点逐字段一致，56 步差异全部只是 `null` 显示态及对应 `aria-selected`/清除按钮；非显示字段差异为 0（隐藏 input 与 `FormData` 仍为 `[['choice', '']]`，引擎模型与提交 `values` 保持 `null` / `''`）。数字 `0`、`'null'`、未设置 `undefined`、分组空串项、reset/clear、`defaultValue` 与显式 prop 优先级、多选、无 `name` FormItem、无 Form 的 FormItem、直接受控与独立 Select 均与基点一致；多选下 `''` 在基点和改后都经 `coerceSelectFormValue` 归为 `[]` 显示占位符。同 FormItem 下 Text Input、原生 `<input>`、RadioGroup、CheckboxGroup 的值与提交与基点逐项相同。全程 0 pageerror、0 console error/warning。
  - **SSR / hydrate 与 D016 探针**：`''` 与有值模型的 SSR HTML 与基点逐字节相同，`null` 的 SSR HTML 由「选中空串项」变为「输出占位符」，隐藏 input 不变；三组 hydrate 均复用原 DOM 且 0 警告。D016 原版出货包探针在基点 32/32 通过；改后 32 场景中仅 `react-form-model-only` 与 `vue-form-model-only` 因初始 `null` 旧断言失败，其余 30 场景与基点 JSON 零差异；初始改为 `''` 后基点与改后均 32/32 通过且 JSON 差异为 `[]`。
  - **测试、门禁与体积**：两端 `Select.spec` 各新增 2 条用例（「null vs 空串」与「未设置 undefined / 显式 prop 对照」），复制到基点 worktree 运行结果为 **2 failed / 63 passed**（恰两端「null vs 空串」各 1 条失败、实收空串文案期望占位符，未设置 undefined 对照在基点通过），改后两份全文件 **65/65**、任务块定向 6 文件 **224/224** 通过。全量 `pnpm test` **584 文件 10,879 例**通过；`pnpm test:coverage` 一次通过（**580 文件 10,838 例**，statements **86.16%**、functions **89.8%**、branches **78.41%**、lines **89.34%**，阈值 83/84/76/85）；`pnpm test:coverage:report`、`test:special`（41 例）、`test:a11y`（45 例）、`test:group:form`（105 文件 **2,350** 例）、`publish:check --skip-build`、串行 `lint`（0 error、7 条既有 warning）与 `types:check`、8 个任务文件 Prettier、`example:sources:check`、`example:compile:check`、`example:index:check`、`example:build` 与双端 Select/Form 示例 Chromium 重放全部通过，被跟踪文件 `docs:links` 0 条失败。`api:baseline:check`（Core 仍为 **5,478** 个导出，私有通道不在基线）、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 通过且无 diff，`.size-limit.json` 未改。Node v25.5.0（zlib 1.2.12）连续两次 `pnpm build` + `pnpm size:check` 读数完全一致且均 **48/48** 通过：Core (full) **266,922 → 266,922 B**（预算 275,000 B），Vue (full) **272,708 → 272,805 B**（**+97 B**，预算 273,000 B，余 195 B），React (full) **267,252 → 267,326 B**（**+74 B**，预算 268,000 B，余 674 B）；Vue Table 子路径 **33,184 → 33,253 B**（+69 B）、React Table 子路径 **31,574 → 31,621 B**（+47 B），均在原预算内。
  - **迁移**：依赖 `null` 选中 `value: ''` 选项的业务模型应显式把初始值与重置值设为 `''`；`null` 现在明确表示未选择（详见 `docs/MIGRATION.md`）。无编号待验证项，无必须人工验收项。

- **React Rate 受控值按当前接受值去重并接入具名 FormItem（React，O298，破坏性变更）**：根因是共享 hook `useControlledState` 的 setter 先把提案写入内部 `valueRef` 再按该 ref 去重，父级拒绝更新且不重渲染时，第一次未接受的提案留在 ref 里，导致后续相同的提案被吞掉、反而把等于接受值的回退提案当成变化发出。现 React `packages/react/src/components/Rate.tsx` 在 `commit` 提交边界处理：受控（显式传 `value`，或具名 `FormItem` 内未传 `value`）时按当前接受的外部值原值 `Object.is` 比较，等于接受值直接返回（不再发出等于当前值的回调），不同则直接调用组件 `onChange` 与 FormItem 字段更新回调，不再经过共享 hook 的 setter；非受控仍走 `setCurrentValue`，共享 hook、Vue Rate 与公开 props/导出均未改。
  - **验收与 Chromium 实测**（Chromium 149.0.7827.55，独立基点 worktree `df2be438a` 与改后各自正式 dist，根入口与 `/Rate` 子路径各跑一遍，两次动作间不合成渲染）：`value={0}` `allowHalf` 父级只记录回调不重渲染时，真实 ArrowRight、ArrowRight、ArrowLeft 累计事件由基点 `[0.5, 0]`（每步增量 `[0.5]`、`[]`、`[0]`）变为 `[0.5, 0.5]`（每步 `[0.5]`、`[0.5]`、`[]`），三步 `aria-valuenow` 均为 `'0'`、`aria-valuetext` 均为 `'0 stars'`。37 场景 117 步中 94 步与基点逐字段一致，23 步差异全部落在受控拒绝去重（含指针与未取整原值）与具名 FormItem 接入两类已批准变化。同步/延迟接受、拒绝后外部改 3、受控与非受控互切、清空（`allowClear` true/false）、`count`（7、10）、`readOnly`/`disabled`、`onHoverChange` 悬停预览、非受控默认值、无 `name` FormItem、RTL 接受态与三个真实 Rate 示例（`rate/01`～`03`）均与基点完全一致。
  - **其他已核对的去重与表单边界**：整星 `value={2}` 拒绝时 R、R、L、End 累计由 `[3, 1, 5]` 变为 `[3, 3, 1, 5]`（显示始终 `'2'`）；RTL（`direction: rtl`）`value={2}` 按 R、L、Up、Down 累计由 `[1.5, 2.5, 1.5]` 变为 `[1.5, 2.5, 2.5, 1.5]`；不移动鼠标连续点击第 1 星 0.25 处三次由 `[0.5]`、`[]`、`[]` 变为每次 `[0.5]`（显示始终 `'0'`）。按外部原值去重的边界：`value={4.9}`、`step=1` 父级拒绝时连续两次 End 累计由 `[5]` 变为 `[5, 5]`（因提案 5 不等于原值 4.9，显示因归一化始终为 `'5'`）。具名 FormItem（`name="score"`）内未传 `value` 的 Rate 在基点是非受控（初值 `score=0` 时 R、R、L 发 `[0.5, 1, 0.5]`、`aria-valuenow` 漂到 `0.5`，`Form onChange` 零次，外部改 `score=3` 不跟随）；改后初值 `score=0` 显示 `'0'`，父级回写原值拒绝时 R、R、L 发 Rate `onChange` `[0.5, 0.5]` 与 Form 字段 `0.5, 0.5`、`L` 零次、显示 `'0'`；切到接受后按 R 发 `0.5` 显示 `0.5`，外部改 3 零事件显示 `'3'`；显式 `value` 优先于字段值（但 Form 字段回调仍会触发）；点击与清空同时写回 Rate `onChange` 与 Form 模型。
  - **SSR / hydrate**：8 组 fixture 的 `renderToString` 与 `renderToStaticMarkup` 共 16 份 HTML 与基点逐字节相同；Chromium `hydrateRoot` 的 controlled、halfClear、uncontrolled 三组均复用原 DOM 节点、零 console error/warning 与 pageerror，水合后键盘行为与基点一致。
  - **测试、生成物与体积**：`tests/react/Rate.spec.tsx` 仅新增 2 条 `it`（未改既有断言）。复制到基点 worktree 运行结果为 **2 failed / 19 passed**（用例 1 实收 `[0.5, 0]`、用例 2 实收 `[0.5, 1, 0.5]`），改后该文件 **21/21**，连同 Vue Rate 与 `useControlledState` 定向 **3 文件 55/55** 通过。全量 `pnpm test` **584 文件 10,875 例**全过；`pnpm test:coverage` **580 文件 10,834 例**通过，statements **86.15%**、branches **78.4%**、functions **89.79%**、lines **89.34%**（阈值 83/76/84/85；`Rate.tsx` 行 98.52%、语句 96.2%、分支 90.58%、函数 100%）；`test:special`（41 例）、`test:a11y`（45 例）、`TIGER_A11Y=1` Rate（21 例）、`test:group:form`（105 文件 **2,346** 例）、`publish:check --skip-build`、串行 `lint`（0 error，7 条既有 warning）与 `types:check`、改动文件 Prettier 全部退出 0。`api:baseline:check`（Core 仍为 **5,478** 个导出，Rate props 无增删）、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 通过且无 diff；`skills/tigercat/references/` 的 Rate 与 FormItem 说明无与本次冲突的条目，无需改生成物。被跟踪文件 `docs:links` 0 条失败（`.local/` 下存档仍有既有失败）。
  - **体积**（Node v25.5.0、zlib 1.2.12，连续两次 `pnpm build` + `pnpm size:check`）：两轮均为 **48/48** 通过，预算未改（`.size-limit.json` 无改动）：Core (full) **266,922 → 266,922 B**（预算 275,000 B），Vue (full) **272,708 → 272,708 B**（基点同值，预算 273,000 B），React (full) **267,204 → 267,252 B**（**+48 B**，预算 268,000 B，余 748 B）。
  - **迁移与范围说明**：调用方的 `onChange` 需按值幂等，原先依赖「拒绝后第二次相同提案被内部 ref 抑制」或「回退到接受值时补发回调」的逻辑需调整；具名 FormItem 内想保持 Rate 非受控可去掉 FormItem 的 `name`（详见 `docs/MIGRATION.md`）。具名 FormItem 接入是用户与管理对话确认的 A 方案保留项：本任务只接了 FormItem 的 `name` / `value` / `onChange`（与 InputNumber 的取值模式一致），未接 `id`、label 关联、`disabled`、`status`、`aria-describedby`、`onBlur` 校验等其余字段，「双端 Rate 补齐 FormItem 接线」由管理对话在归档后另登记任务。父级在 Form 内拒绝 Rate 更新时，Form 引擎内部模型在交互时已先更新，父级需回写拒绝后的 `value`（使其与内部模型不等）才会触发 `replaceValues` 恢复显示，与 Form 其他受控字段一致。

  本任务无编号待验证项，无必须人工验收项（具名 FormItem 其余字段接线另由后续任务处理）。

- **Vue Countdown 同批更新去重定时器重建（Vue，O106）**：根因是 `packages/vue/src/components/Countdown.ts` 的目标 watch 与 `interval`/`format` watch 都在回调里调用先清后建的 `setupTimer()`，同批更换目标与格式（或间隔）时两条 watch 在同一 pre flush 内先后各重建一次定时器。现目标 watch 只刷新 `remaining`、`total` 与 `finished`，原 `() => [props.interval, props.format]` watch 改为 Vue 多源 watch `[() => parseCountdownTimestamp(props.value), () => props.interval, () => props.format]`，回调只调 `setupTimer()`，多源按元素比较使同一时间戳的新 `Date` 对象仍不触发重建。`onMounted` 首次建定时器、`onBeforeUnmount` 清理、`now` watch、live region 与 React `Countdown` 均未改动。
  - **独立验证计数**（Chromium 149.0.7827.55，C11 口径，`Asia/Shanghai`、`interval=1000`，正剩余下每 100 ms 同批更新 20 次，4 个采样点为初始 / 20 次更新后 / 再推进 1000 ms / 卸载后再推进 1000 ms）：Vue `joint` 的 `made/cleared` 由 **1/0、41/40、41/40、41/41** 变为 **1/0、21/20、21/20、21/21**，即 20 次同批更新少做 20 次多余清建（41 → 21 次创建、40 → 20 次清除）。Vue `target`（全程 1/0，末点 1/1）、`now` 与 `control`（1/0、1/0、1/0、1/1）以及 React 四个变体（`target`/`joint` 1/0、21/20、21/20、21/21，`now`/`control` 1/0、1/0、1/0、1/1）全部采样字段（含 `active`、`peak`、`fired`、`payloads`、`finishes`、`text`）与基点逐字节相同，峰值活跃 1、卸载后活跃 0，pageerror 0。此处只报计数收益，同批两次 `setupTimer()` 在同一 pre flush 内同步连续执行、中间无渲染或 tick，无真实页面帧耗时数据。
  - **行为等价与契约保持**：happy-dom fake timers（`vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })`）独立探针 12 个场景在默认与 `TIGER_A11Y=1` 下均通过，改后与基点的差异只出现在同批目标+格式、目标+间隔场景的 `setCalls/clearCalls/setMs`（同批由 set 2 / clear 2 降为 set 1 / clear 1），其余记录逐字段相同：同批目标+格式显示立即更新（`00:20`）、只改格式或只改间隔仍各重建 1 次、只改 `now` 不重建、同一时间戳新 `Date`（`value` 与 `now` 各一次）不重建也不重置 `remaining`、目标改为已过期时清掉定时器且 `change` 0 次、多余 `finish` 0 次、`interval` 0→正→0 与负值不建多余定时器、`value` 从 `undefined` 改为有值建 1 次、到期 `finish` 恰好一次且定时器清零（payload `remaining: 0, formatted: '00:00', finished: true`）、卸载后 `vi.getTimerCount()` 为 0、cadence 从最后一次目标更新起算（999 ms 不 tick、1000 ms tick 一次）、live region 序列 `Sale 00:00:02 → Sale 00:00:00` 与基点一致、固定 id `fixed-countdown` 在 `now` 有值与无值两种 SSR 输出均 326 B 且与基点逐字节相同、axe 0 违规。
  - **测试、体积与门禁**：`tests/vue/Countdown.spec.ts` 新增 1 条用例，在独立基点 worktree（`3bf9a82b4`）复制运行恰为 **1 failed / 23 passed**（失败信息 `expected "setInterval" to be called 2 times, but got 3 times`），改后全文件及定向 3 文件 **80/80**（`TIGER_A11Y=1` 同为 80/80）通过，`test:group:form` **2,346/2,346**、`test:group:data` **802/802** 通过。Node v25.5.0（zlib 1.2.12）下连续两次 `pnpm build` + `pnpm size:check` 均 **48/48** 通过，预算未改（`.size-limit.json` 无改动）：Core (full) **266,922 → 266,922 B**（预算 275,000 B），Vue (full) **272,711 → 272,708 B**（−3 B，预算 273,000 B），React (full) **267,204 → 267,204 B**（预算 268,000 B）。`pnpm test`（584 文件 **10,873** 例）通过；`pnpm test:coverage` 首次在上一轮全量测试刚收尾时运行，`Transfer.spec.ts:310` 的 30,000 行虚拟滚动计数用例耗时 6,292 ms 触发 5 s 默认超时（其余 10,831 例通过），无并发重跑完整 `pnpm test:coverage` **exit 0**（580 文件 **10,832** 例，statements **86.15%**、functions **89.8%**、branches **78.4%**、lines **89.34%**，阈值 83%/84%/76%/85%）；`test:special`（41 例）、`test:a11y`（45 例）、`publish:check --skip-build`、串行 `types:check` 与 `lint`（0 error、7 条既有 warning）、改动文件 Prettier、`api:baseline:check`（Core 仍为 **5,478** 个导出）、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 全部通过且生成物无 diff，被跟踪文件 `docs:links` 0 条失败。本任务无编号待验证项。无公开 API、props、事件 payload 或导出变更，无需迁移，故未改 `docs/MIGRATION.md`。本任务无必须人工验收项。

- **Calendar 按月视图一次准备事件日期索引（双端，O105）**：根因是 React `packages/react/src/components/Calendar.tsx` 与 Vue `packages/vue/src/components/Calendar.ts` 的月视图对每个日期格调用 `buildCalendarDateCellExtra`，其内部 `getCalendarEventsForDate` 每格遍历全部 `events`，逐个执行 `toCalendarDate` 规范化与 `formatDate(..., 'yyyy-MM-dd')`；42 格、168 个事件时每次渲染要读 7,056 次事件日期。现新增 Core 包内私有模块 `packages/core/src/internal/calendar-events.ts`（不进公开导出，`getCalendarEventsForDate` / `buildCalendarDateCellExtra` 公开签名与导出不变）的 `createCalendarEventLookup({ formatDate, toCalendarDate }, events)`：两端仅在月网格渲染时调用一次（React `mode === 'month'`、Vue 月网格分支），按 `toCalendarDate` + `formatDate(..., 'yyyy-MM-dd')` 把事件分桶一次（跳过 `null`、空串、`NaN` Date 与无法解析的日期，同桶保持输入顺序；无事件或空数组时不建 Map），格内查询当日并返回桶的浅拷贝或新 `[]`，`extra` 内联构造且 `iso` 复用格首已有的 `toIsoDate(date)`（与 `formatDate` 定义等价）。查找表每次渲染现建、不按数组引用 memo，跨更新始终读取当前 `events`。
  - **独立验证计数与耗时**（Chromium 149.0.7827.55，`Asia/Shanghai`、locale `en-US`、168 个事件，在 1 月 6 日与 7 日间切换受控值）：C11 原 fixture 源码计数包装口径下，React 一次交互含 2 次渲染，`toCalendarDate` **14,120 → 344** 次（每渲染 7,060 → 172），`eventIso` 每渲染 **7,056 → 0**、`getCalendarEventsForDate` **42 → 0**，`event.date` getter 每次渲染读取 **7,056 → 168**（−97.6%）；Vue 每次交互 1 次渲染，`toCalendarDate` **7,057 → 169**，`eventIso` **7,056 → 0**，`date` getter 读取 **7,056 → 168**；1 月 7 日格 `aria-label` 前后均为 `Wednesday, January 7, 2026, 2 events. Event 6, Event 96`。触发到首个 DOM 更新耗时在正式 dist（无计数注入）+ 双端 Example 各自真实构建 CSS 下测 3 轮 × 120 次（预热 24 次，页面内 `performance.now()` 到 `await nextTick()`，改前/改后顺序交叉）：React 中位数（第 1/2/3 轮）**1.30 / 1.30 / 1.30 ms → 0.20 / 0.20 / 0.20 ms**，P90 **1.50 / 1.50 / 1.40 → 0.30 / 0.30 / 0.30 ms**；Vue 中位数 **1.40 / 1.40 / 1.40 → 0.20 / 0.20 / 0.20 ms**，P90 **1.60 / 1.50 / 1.50 → 0.30 / 0.30 / 0.30 ms**。此处只报实测读数。
  - **行为等价与已知边界**：Chromium 对拍 14 个场景中 12 个非 push 场景（两端 `mixed-default` / `mixed-custom` / `dynamic` / `no-events` / `datepicker` / `axe`）与基点逐字段相同，覆盖同日顺序、重复 key、无效日期跳过、首末月补位格、圆点数量与颜色、`aria-label` 计数与标题、`extra` 字段与事件原对象引用、格间数组独立、换数组立即生效、受控值切换、年视图往返、DatePicker 内嵌与 axe（0 违规）；另在 `Asia/Shanghai`、`UTC`、`America/Los_Angeles` 三时区核对跨零点与 UTC 午夜事件归属和顺序一致，`toIsoDate` 与 `formatDate` 在 4 个时区（含 `Australia/Lord_Howe`）64,284 次比较 0 差异；固定 id 下 20 组 SSR 输出（577,599 B）与基点逐字节相同。**已知边界（约定之外的渲染期改父级数组，按接受处理）**：若 `dateCellRender` / `#dateCell` 在渲染期间直接向父级 `events` 数组 `push` 新事件且不触发父组件重渲染，基点因逐格现扫父级数组，同轮后面的 1 月 7 日格能看到刚 push 的事件（`Wednesday, January 7, 2026, 2 events. Initial1, PushedOn7`）；改后本轮各格使用渲染开始时建立的快照，1 月 7 日格当轮为 `Wednesday, January 7, 2026, 1 events. Initial1`，下一次正常重渲染后与基点一致（同为 `2 events. Initial1, PushedOn7`）。组件回调本应保持纯函数、通过受控 props / emit 更新数据。
  - **测试、体积与门禁**：两端既有 spec 各新增 2 条用例（每渲染读取次数与格间数组隔离、无效日期跳过/顺序/补位格/换数组刷新）。在独立基点 worktree（`e3bc00187`）复制改后两份 spec 运行结果为 **2 failed / 42 passed**（2 文件），失败恰为两条计数用例（React `expected 7056 to be 168`、Vue `expected 7056 to be 168`），其余 42 条通过；改后定向 3 文件 **51/51**、`TIGER_A11Y=1` 同范围 **51/51** 通过。Node v25.5.0（zlib 1.2.12）下连续两次 `pnpm build` + `pnpm size:check` 均为 **48/48** 通过且 `.size-limit.json` 未改：Core (full) **266,922 → 266,922 B**（预算 275,000 B），Vue (full) **272,535 → 272,711 B**（+176 B，预算 273,000 B，余 289 B），React (full) **267,057 → 267,204 B**（+147 B，预算 268,000 B，余 796 B）。全量 `pnpm test`（584 文件 **10,872** 例）、`test:coverage`（statements **86.15%**、functions **89.78%**、branches **78.4%**、lines **89.34%**，阈值 83%/84%/76%/85%）、`test:special`（41 例）、`test:a11y`（45 例）、`publish:check --skip-build`、串行 `lint`（0 error、7 条既有 warning）与 `types:check`、5 个改动文件 Prettier、`api:baseline:check`（Core 仍为 **5,478** 个导出）、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 全部通过且生成物无 diff，被跟踪文件 `docs:links` 0 条失败。V-C11-01 属待用户 trace 输入的独立探索项，不构成本任务前置，保持原复核记录不动。无公开 API、props、事件或导出变更，无需迁移，故未改 `docs/MIGRATION.md`。本任务无必须人工验收项。

- **TreeSelect 判空不再遍历整棵树（双端，O103）**：根因是 Vue `packages/vue/src/components/TreeSelect.ts` 的 `immediate` watch（监听 `props.treeData`）与 React `packages/react/src/components/TreeSelect/state.ts` 的 effect（依赖 `[defaultExpandAll, expandedKeys, selectedKeys, treeData]`）在判断 `defaultExpandAll` 是否满足“空树转非空”条件时，先调用 `countTreeNodes` 深度优先遍历整棵树计数，再交给 `shouldApplyTreeSelectDefaultExpandAll`（仅判断前值 `=== 0` 与后值 `> 0`）；因此非空挂载以及 React 选中值、`expandedKeys` 更新导致 effect 重跑时都会多付一次全树遍历。现只改两端 TreeSelect 内部与两份既有 spec，Core 的 `countTreeNodes` 与 `shouldApplyTreeSelectDefaultExpandAll` 签名、行为与导出不变。两端去掉 `countTreeNodes` 导入与调用，改传根数组长度 `treeData.length`（Vue `data.length`，对有效树与“节点总数 > 0”等价），局部变量 `seenTreeCount` → `seenRootLength`、`treeCountRef` → `treeRootLengthRef`（初值仍为 0）；Vue 原 watch 触发面、React effect 依赖数组与受控判断时机不变，真正全展开时的 `getTreeSelectOpenExpandedKeys`（含 `getAllKeys`）保留。**独立验证计数**（Chromium 149，Playwright headless，4,210 节点 = 10 根 + 200 组 + 4,000 叶，esbuild 打包期 AST 包装 Core 顶层 `countTreeNodes`、`shouldApplyTreeSelectDefaultExpandAll`、`getTreeSelectOpenExpandedKeys`、`getVisibleTreeItems`、`resolveTreeSelectSearch`）：非空关闭挂载 `countTreeNodes` 两端 **1 → 0**（`getVisibleTreeItems` 均 1 → 1）；开启 `defaultExpandAll` 挂载两端 **1 → 0**（可见项计算 React 2 → 2、Vue 1 → 1，`getTreeSelectOpenExpandedKeys` 均 1 → 1）；React 受控选中值更新与受控 `expandedKeys` 更新触发的 effect 重跑 `countTreeNodes` **1 → 0**（`shouldApplyTreeSelectDefaultExpandAll` 仍各执行 1 次，确认回调照常触发；`expandedKeys` 更新可见项计算 1 → 1）；Vue 的 watch 只依赖 `props.treeData`，在选中值、`expandedKeys`、占位文案与开合状态更新下基点与改后均 **0 次**计数。只去掉判空 DFS，实际全展开仍需收集全部 key，收益以省去的一轮遍历为准。**行为与 SSR 等价**：初始空树异步填充只应用一次全展开、清空再填再次全展开、初始非空直接全展开且手动折叠后换非空不重置、受控 `expandedKeys` 不被覆盖、`defaultExpandAll` false → true 不应用，以及 `ArrowDown` / `ArrowRight` / `Enter` / `Escape` 键盘序列两端 JSON 与基点逐字节相同；固定 id（`id="ts-fixed"`、Vue `idPrefix = 'fixed-'`）三种 props（空树、非空 `defaultExpandAll`、关闭）SSR `renderToString` 输出与基点逐字节相同；axe 扫描结果与基点一致（仅裸页面 `region` landmark 提示，组件无新增违规），`TIGER_A11Y=1` **45** 例通过。**测试保护**：两端既有 spec 各新增 2 条用例（1 条计数、1 条展开行为），复制到基点 worktree 运行 **2 failed / 2 passed**，失败恰为两条计数用例（基点 React 实际调用 **4** 次、Vue **1** 次，期望 0），两条行为用例在基点通过，改后全部通过。**体积与预算**：Node v25.5.0（zlib 1.2.12）下连续两次 `pnpm build` + `pnpm size:check` 读数一致且 **48/48** 通过：Core (full) **266,922 → 266,922 B**（预算 275,000 B）、Vue (full) **272,535 → 272,535 B**（预算 273,000 B，余 465 B）、React (full) **267,069 → 267,057 B**（−12 B，预算 268,000 B，余 943 B），均在预算内，`.size-limit.json` 不动。**门禁**：定向 3 文件 **61** 例、`test:group:form`（105 文件 **2,346** 例）、消费方与相关 core 6 文件 **87** 例、全量 `pnpm test`（**584** 文件 **10,868** 例）、`test:coverage`（statements **86.15%**、branches **78.4%**、functions **89.79%**、lines **89.34%**，阈值 83%/76%/84%/85%）、`test:special`（41 例）、`test:a11y`（45 例）、`publish:check --skip-build`、串行 `lint`（0 error、7 条既有 warning）与 `types:check`、改动文件 Prettier、`api:baseline:check`、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 全部通过且生成物无 diff，被跟踪文件 `docs:links` 0 条失败。无公开 API、props、事件或导出变更，行为与迁移面不变，故未改 `docs/MIGRATION.md`。任务块与派工无待验证项，无必须人工验收项。
- **Cascader 搜索索引按需构建并只随真实索引输入重建（双端，O101）**：根因是 React `packages/react/src/components/Cascader/state.ts` 的 `useMemo` 在 `searchable` 为真时挂载即执行 `flattenCascaderOptions`，且把 `searchable` 整个对象放进依赖数组，导致等值新配置对象（如 `{ limit: 50 }`）也触发全树重建；Vue 的 `flattened` computed 与 `isSearchMode` 直接读 `props.searchable`，同样被配置对象身份变化牵连。现只改两端 Cascader 内部与两份既有 spec，Core、公开 props/事件/导出均不变。**React** 改为 `searchEnabled = Boolean(searchable)`，原 `useMemo` 返回按需闭包 `getFlattened()`，内部用局部 `cached` 在首次非空查询时才执行 `flattenCascaderOptions` 并跨清空复用，依赖收成 `[changeOnSelect, options, searchEnabled, separator]`，`searchResults` 仅在搜索模式下调用 `getFlattened()`，过滤阶段仍直接读 `searchable` 的 `filter`/`limit`/`render`（因此只改 `limit` 立即生效且不重建索引）。**Vue** 新增值相等的 `searchEnabled = computed(() => Boolean(props.searchable))` 供 `isSearchMode` 与 `flattened` 读取，隔开配置对象身份；`options`（含懒加载 `loadedOptions`）、`changeOnSelect`、`separator` 依赖与深响应式跟踪不变。**独立验证计数**（Chromium 149.0.7827.55，4,200 节点 / 4,000 可搜索叶，正式 dist 根入口与 `/Cascader` 子路径打包期内存计数，只计顶层调用）：闭合挂载 React **1 → 0**、Vue **0 → 0**；打开下拉（空查询）两端 **0 → 0**；首次非空查询 React **0 → 1**（基点在挂载已建 1 次）与 Vue **1 → 1**；第二次查询、清空再输入、再次清空再输入、父级无关属性更新两端均 **0 次重建**（React 闭包缓存未因清空失效）。等值新 `{ limit: 50 }` **1 → 0**，只改 `limit` 为 3 **1 → 0**（3 条结果立即生效）；等值新 `options` 引用、改 `separator`、改 `changeOnSelect` 各重建 **1** 次；`searchable` false → true 后空查询下次输入建 **1** 次（非空查询当步建 1 次）。`loadData` 回填子节点后索引正确更新并能搜到新子节点；Vue `reactive` options 原地改标签 nextTick 后重建 1 次并更新结果；非空查询结果均与 Core oracle 一致。**挂载与首次输入时延读数**（正式 dist 无计数注入 + 双端 Example 各自真实构建 CSS，根/子路径各 3 个独立干净页面，改前/改后顺序交叉；时延口径为捕获阶段 `input` 到首个 rAF 的页面内毫秒中位数（最小–最大））：React 首次非空输入根 **9.9（9.8–9.9）→ 9.9（9.4–10.0） ms**、子路径 **9.7（9.1–9.9）→ 9.8（9.7–10.1） ms**，同步段 **1.5（1.3–1.6）→ 2.8（2.7–3.0） ms**（子路径 1.7 → 2.9 ms），把基点挂载时支付的约 1.4 ms 扁平化挪到了首次输入，首次 rAF 仍在同一帧预算内；已有索引后清空再输入根 **9.7（9.6–10.0）→ 9.9（8.9–10.0） ms**。闭合挂载从调用到 DOM 提交中位数 React 根 **6.3（5.6–6.7）→ 4.5（4.4–4.7） ms**（子路径 6.4 → 4.6 ms）。Vue 首次输入首个 rAF 根 **10.0（9.9–10.0）→ 9.1（8.8–9.8） ms**、子路径 **8.8（8.0–10.0）→ 9.8（9.4–10.0） ms**，同步段均约 0.0–0.1 ms；清空再输入、连续第 2/3 次输入两端均约 9.8–10 ms。以上按口径只报读数，不夸大收益。**一致性与 a11y**：受控 `searchValue`/`defaultSearchValue`、自定义 `filter`/`limit`/`render`、只换 `limit` 的等结构新配置立即生效、`loadData`、显式叶、`changeOnSelect`、`separator`、IME（`isComposing` 与 keyCode 229 的 Enter 不提交）、键盘与指针选择、`searchable` false/true/对象三形态、焦点、事件类型/次数/顺序/payload 均与基点一致；固定 id SSR React 36 份与 Vue 18 份逐字节相同；axe 组件违规 0；`TIGER_A11Y=1` **45** 例通过。**体积与预算**：Node v25.5.0（zlib 1.2.12）下连续两次 `pnpm build` + `pnpm size:check` 读数一致：Core (full) **266,922 → 266,922 B**（预算 275,000 B 不动），Vue (full) **272,456 → 272,535 B**（+79 B，预算 273,000 B 不动，余 465 B），React (full) **266,974 → 267,069 B**（+95 B，两次均超原 267,000 B 预算 69 B）；按授权将 `.size-limit.json` 中 `React (full)` 预算由 `"267 kB"` 向上整 kB 重记为 `"268 kB"`（预算上限 267,000 → 268,000 B，+1,000 B），原因是 React 闭包缓存与布尔开关增加少量字节且实测超出原 267 kB 预算，重记后 `pnpm size:check` **48/48** 通过。**验证与待验证项**：两份改后 spec 在基点 worktree 运行 **2 failed / 43 passed**，失败恰为两条新增计数用例（React 闭合挂载已调用 1 次；Vue 换等值配置后累计 2 次），改后定向 3 文件 **65/65**、`test:group:form`（105 文件 **2,342** 例）通过。V-C10-02 已补 O101 复核行，**D026、O098、O100、O101 四部分至此都已验证**。全量 `pnpm test`（**584** 文件 **10,864** 例）、`test:coverage`（statements **86.12%**、branches **78.38%**、functions **89.77%**、lines **89.31%**，阈值分别为 83%/76%/84%/85%，对应项均达标）、`test:special`（41 例）、`test:a11y`（45 例）、`publish:check --skip-build`、串行 `types:check` 与 `lint`（0 error、7 条既有 warning）、改动文件 Prettier、`api:baseline:check`、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 全部通过且生成物无 diff，被跟踪文件 `docs:links` 0 条失败。无公开 API、props、事件或导出变更，无需迁移，故未改 `docs/MIGRATION.md`。本任务无必须人工验收项。
- **Transfer 复用选中项分割与可移判断（双端，O100）**：根因是 React 顶层每次 render 都直接调用两次 `partitionTransferSelection` 与两次 `canMoveTransferItems`，`renderPanel` 又分别为标题已选数和隐藏项提示各分割一次；Vue 顶层已是 computed，但面板渲染同样重复分割。在 20,000 项/栏、各选末端一项的 fixture 下，9 次无关父级更新基点 React 每次 6 次分割（扫 120,000 行）+ 2 次可移检查，Vue 4 次分割（扫 80,000 行），Vue 源栏每次稳定滚动也分割 4 次。现只改两端 Transfer 内部与两份既有测试，Core、公开 props/事件/导出不变。**React** 新增 `transferKeysSignature`（`JSON.stringify(keys.map(transferKeyId))`），`sourceSelection`/`targetSelection` 与 `canMoveRight`/`canMoveLeft` 改为 `useMemo`（依赖对应选中数组引用、内容签名、过滤列表引用及 `dataSource`/`canMutate`）；新增 `sourceSelectedCount`/`targetSelectedCount`，无过滤（`filteredX === xItems`）直接取同一分割的 `visible.length`，有过滤时才独立从未过滤列表分割一次得全栏已选数；`renderPanel` 接收分割结果与计数，隐藏项直接取 `selection.hidden`。**Vue** 保留顶层 computed 不变，新增非响应式 `createPanelPartitionCache`（按选中键内容签名、`visible` 与 `all` 引用判命中），每栏一份供 `renderPanel` 取 `hidden` 与标题计数（无过滤只分割一次、有过滤再独立分割 `all` 一次），稳定滚动命中缓存 0 次分割；不用纯 computed 是为了保留外部原地改普通对象字段后 render 重算标题与隐藏提示的基点行为。**独立验证计数与 helper 耗时**（Chromium 149.0.7827.55，源码探针与正式 dist 根/子路径打包期内存计数一致，中位数）：无过滤 9 次无关父级更新 `partition` 次数（扫描行数）与耗时 React **6（120,000 行，9.5 ms）→ 0**、`canMove` **2（1.0 ms）→ 0**，Vue **4（80,000 行，7.5 ms）→ 0**；有过滤（`Row 1`/`Row 2`）9 次父更新 React **6（82,222 行，7.4 ms）→ 0**、`canMove` **2 → 0**，Vue **4（61,111 行，6.5 ms）→ 0**；30 次源栏滚动 React **0 → 0**，Vue 无过滤 **4（80,000 行，7.8 ms）→ 0**、有过滤 **4（61,111 行，7.1 ms）→ 0**。`getTransferSelectAllState` 本任务未优化，次数与基点完全相同（父更新每次 2 次，滚动 React 0 次、Vue 每次 2 次），其耗时受浏览器同窗口调度影响有波动（如 Vue 无过滤滚动中位 1.3 → 3.3 ms、无过滤父更新 1.1 → 2.6 ms），只报读数、不声明收益或退化结论。切换序列（2,000 项/栏，空查询 mount → 应用搜索 `Row 19`/`Row 39` → 稳定 tick → 清空为 `''` → 稳定 tick）`partition`/`canMove` React 由 **6/2、6/2、6/2、6/2、6/2** 变为 **2/2、4/2、0/0、2/2、0/0**，Vue 由 **6/2、6/2、4/0、6/2、4/0** 变为 **4/2、6/2、0/0、4/2、0/0**（非空过滤切换产生新 `visible` 引用而未命中缓存属预期，稳定后两端均 0）。**V-C10-02 帧耗时与一致性**（无计数注入、双端 Example 真实构建 CSS、正式 dist 根/子路径，1280×900，页面内捕获监听记 t0 并立即 `requestAnimationFrame`，干净 3 轮连续第 1/2/3 次中位数（最小–最大）ms，改前/改后顺序交叉）：脚本步进 480 px 的 `scroll` React 根 **0.1（0.0–0.3）/ 0.1（0.0–0.1）/ 0.2（0.1–0.2）** → **0.1（0.0–0.3）/ 0.1（0.0–0.2）/ 0.1（0.0–0.2）**（子路径 0.2/0.1/0.2 → 0.2/0.1/0.1 ms），Vue 根 **13.6（13.5–14.5）/ 13.5（12.8–14.5）/ 14.5（12.6–20.9）** → **3.6（2.2–5.0）/ 3.8（2.9–5.6）/ 4.7（2.3–5.8）**（子路径 **9.9（9.3–14.1）/ 12.5（9.4–18.4）/ 9.4（9.1–10.3）** → **3.7（2.2–3.8）/ 3.5（2.6–3.5）/ 4.4（2.4–5.3）**）；真实滚轮 `wheel` React 根 **0.8（0.3–20.0）/ 0.5（0.2–0.9）/ 0.6（0.6–1.3）** → **0.6（0.5–21.7）/ 0.7（0.5–0.9）/ 0.9（0.9–1.2）**（首次 max 含两端共有的滚轮默认动作帧对齐），Vue 根 **16.5（16.2–33.8）/ 18.1（17.2–20.2）/ 14.5（14.2–20.3）** → **3.6（3.3–29.1）/ 4.3（3.6–5.5）/ 3.9（3.2–6.8）**；真实父级无关属性 `data-probe-tick` 更新 React 根 **18.1（17.7–21.0）/ 18.0（17.0–18.8）/ 18.4（17.3–20.4）** → **8.2（7.6–8.8）/ 8.8（7.6–8.8）/ 7.8（7.0–9.6）**（子路径 17.6/17.1/16.1 → 8.3/7.7/8.0 ms），Vue 根 **13.4（12.6–19.8）/ 12.5（11.4–12.7）/ 13.1（12.7–14.8）** → **7.9（4.7–8.2）/ 6.9（6.6–8.1）/ 8.0（6.9–8.3）**（子路径 12.1/13.6/12.8 → 7.3/8.1/7.7 ms）。以上按已验证口径只报读数，不夸大收益。5 定点与 30 线性窗口、事件类型/次数/顺序/payload、焦点保留与大幅回落、标题全栏分母/隐藏提示与清除/全选半选/只移可见选中项、`1`/`'1'` 同 key、受控/非受控/FormItem、sm/md/lg、readOnly/disabled/status、同引用原地改选中键与 `searchValue`、跨端移动序列结果与值数组、固定 id SSR 18 组逐字节、axe（0 违规）均与基点一致。V-C10-02 已补 O100 复核行，其 O101 部分仍待 O101 实施后验证。**已知边界（用户已确认接受）**：React 受控下父组件原地修改 `dataSource[i].disabled` 且不替换 `dataSource` 数组引用、再靠无关 prop 触发重渲染时，`canMove` 的 `useMemo` 不重算，右移按钮仍显示可用（基点变为禁用）；点击**不发 `onChange`、目标值不变**（Core `moveTransferItems` 跳过禁用项），**只发一次 `selectChange`**，与同场景下 HEAD 已有的 `splitTransferData` memo 本来就不刷新分栏的行为一致；换用新 `dataSource` 数组引用后两端按钮状态与基点一致。Vue 同场景与基点完全一致。**测试、体积与门禁**：两份改后 spec 在基点 worktree 运行 **2 failed / 41 passed**，失败恰为两条计数用例（React `expected 54 to be +0`、Vue `expected 120 to be +0`），行为用例在基点通过；改后定向 3 文件 **54/54** 通过。Node v25.5.0（zlib 1.2.12）下连续两次 `pnpm build` + `pnpm size:check` 均 **48/48** 通过且 `.size-limit.json` 预算未动：Core (full) **266,922 → 266,922 B**（预算 275,000），Vue (full) **272,295 → 272,417 / 272,456 B**（预算 273,000），React (full) **266,876 → 266,971 / 266,974 B**（预算 267,000，余 29 / 26 B）。React Tree 子路径两次实测 **8,993 / 8,998 B**，均在 9,000 B 预算内（实现阶段偶发 9,005 B 属入口 import 顺序带来的 gzip 波动，Tree 本体与依赖 chunk 与基点逐字节相同，本轮未复现超预算），故预算保持 **9,000 B** 不变。`test:group:form`（105 文件 **2,338** 例）、`TIGER_A11Y=1`（**43** 例）、`pnpm test`（**584** 文件 **10,860** 例）、`test:coverage`（statements **86.12%**、functions **89.77%**、branches **78.37%**、lines **89.31%**，阈值 83/84/76/85）、`test:special`（41 例）、`test:a11y`（45 例）、`publish:check --skip-build`、串行 `types:check` 与 `lint`（0 error、7 条既有 warning）、4 个改动文件 Prettier、`api:baseline:check`、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 全部通过且生成物无 diff，被跟踪文件 `docs:links` 0 条失败。无公开 API、props、事件或导出变更，无需迁移，故未改 `docs/MIGRATION.md`。本任务无必须人工验收项。
- **TreeSelect 多选标签一次遍历树求值（双端，O099）**：根因是 Core `getTreeSelectDisplayLabel` 多值分支对选值数组逐个 key 调用 `findNode` 全树前序查找，100 个末端 key 会重扫整棵树约 100 次，且 React 父级每次 render 都会重新求值放大该开销。现仅改 Core 该函数数组分支：先把选值归成 `pending` 集合（非 nullish 用 `treeKeyId(key)`、nullish 用原值标识避免与字符串 `'null'`/`'undefined'` 混淆），做一次前序 DFS 用 `pending.delete(id)` 去重并把每个 key 的前序首个匹配写入 `found`，`pending` 清空即提前结束；最后仍按原 `value` 顺序执行 `节点?.label ?? readTreeSelectCachedLabel(cache, key) ?? String(key)`。单值分支、`findNode` 与公开签名、返回值、导出均不变；按任务块口径不给 React 加按输入缓存。**独立验证实测（基点 worktree `a7544594e` 与改后 `dist` 对照）**：Node v25.5.0 下 4,210 节点末端 100 key 中位（最小–最大）两轮基点 **5.666（5.628–5.746）/ 5.663（5.616–5.776）ms** → 改后 **0.147（0.147–0.148）/ 0.145（0.145–0.147）ms**，`key` getter 读取 **415,850 → 4,210** 次（100N → 1N）；10,020 节点末端 100 key 基点 **20.478（20.236–20.835）/ 19.817（19.423–20.440）ms** → 改后 **0.425（0.424–0.427）/ 0.424（0.418–0.428）ms**，`key` getter 读取 **996,890 → 10,020** 次（约 99.5N → 1N）；靠前两个 key 前后均 < 0.001 ms（中位 0.0002–0.0005 ms），`key` getter 读取 **7 → 4** 次。React（Chromium，`state.ts` 内存插桩，4,210 节点 × 100 key，5 轮挂载 × 9 次父级更新 = 45 样本）每次 render 仍恰好求值 **1** 次，非受控单次中位 **6.1（5.4–7.3）→ 0.4（0.3–2.0）ms**、受控 **6.8（6.4–7.6）→ 0.7（0.5–1.9）ms**。自选 2,415 组与实现方 1,616 组差分对基点输出 JSON 0 差异（覆盖顺序/重复/树内重复 key/空串与 null/undefined label/`1` 与 `'1'`/typed→raw→`String(key)` 缓存回退/nullish 值与 `'null'`/`'undefined'`/空数组/单值/空树/深层宽层混合/提前结束）；固定 id SSR 28 组（85,348 B）逐字节相同；两端交互、受控/非受控、FormItem、搜索过滤与 `loadData` 异步回填后缓存标签回填在 `TIGER_A11Y=1` 下全部通过且快照与基点一致。新增 3 条用例在基点仅遍历计数用例失败（`expected 830 to be less than or equal to 340`）、另 2 条守卫通过，改后 16/16 通过。Node v25.5.0 下连续两次 `pnpm build` + `pnpm size:check` 均 **48/48** 通过且预算不动：Core (full) **266,811 → 266,922 B**（+111 B，预算 275,000 B），其余 47 项字节数不变。签名与可观察行为均不变，无需迁移，故未改 `docs/MIGRATION.md`。定向 4 文件 **111** 例、`test:group:form` **2,334** 例、`TIGER_A11Y=1` **41** 例通过；全量 `pnpm test` **584 文件、10,856 例**通过，`test:coverage`（statements **86.11%**、functions **89.76%**、branches **78.35%**、lines **89.31%**，阈值 83/84/76/85）通过，`test:special`（41 例）、`test:a11y`（45 例）、`publish:check --skip-build`、串行 `lint`（0 error、7 条既有 warning）与 `types:check`、改动文件 Prettier、`api:baseline:check`、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 全部通过且生成物无 diff，被跟踪文件 `docs:links` 0 条失败。本任务无待验证项、无决策项，无必须人工验收项。
- **Transfer 滚动复用虚拟窗口偏移表（Core/Vue/React，O098）**：根因是双端 Transfer 每次窗口查询都调用 `getTransferVirtualWindow`，每次新建 `variableSizeStrategy` 并从索引 0 写满长度 n+1 的 `Float64Array` 前缀偏移表后才查范围，纯滚动也整栏重建偏移表。现 Core 新增**加法导出** `createTransferWindowResolver(items, size = 'md', viewport = TRANSFER_PANEL_BODY_HEIGHT, overscan = 5)`，一次构建 `variableSizeStrategy` 并返回 `(scrollTop) => strategy.getRange(scrollTop, viewport, itemCount, overscan)`；`getTransferVirtualWindow` 委托它，签名、参数默认值与每次调用重建的行为不变，API 基线 Core 导出 5,477 → 5,478。React 在 `TransferInner` 按 `filteredSource`/`filteredTarget`、`size` 与逐项 `Boolean(description)` 签名 memo resolver，内部 `TransferItemList`（非导出组件）只消费 resolver；Vue 每栏一份 `createPanelWindowCache`，响应式数组由 `computed` 追踪 `description` 与 `size`，非响应式数组在 render 比对引用、description 签名与 size，不一致才全量重建。短表（未过 `transferListNeedsWindow` 阈值）不构建。**构建计数（Chromium 149.0.7827.55，20,000 项/栏、1/3 带描述、256 px 视窗，正式 dist 打包期内存注入计数）**：只滚源栏 30 次（30 个原生 scroll 事件）策略构建 React 根/子路径 **30 → 0**、Vue 根/子路径 **60 → 0**；只滚目标栏 30 次（29 个 scroll 事件）由 React 29 / Vue 58 降为 **0**；无关父级重渲染 **0** 次，同引用原地改 description（有→无、无→有，含响应式与非响应式）、append、reorder、父级替换数组、搜索过滤/清空与 sm/md/lg 切换后每栏构建 **1** 次且随后 10 次滚动 **0** 次构建；短表 0 次构建且 DOM 与基点逐字节相同。**Node v25.5.0 整批读数（60 个位置含首尾，中位数及最小–最大）**：20,000 项基点每次重建 60 次查询 **17.54 ms（14.68–17.99）**，新 API 一次构建加 60 次查询 **0.30 ms（0.30–0.30）**，预构建后纯 60 次查询 **0.0075 ms（0.0070–0.0095）**；100,000 项基点每次重建 **93.16 ms（92.26–95.47）**，一次构建加 60 次查询 **1.51 ms（1.49–1.60）**，预构建后纯 60 次查询 **0.0085 ms（0.0084–0.0243）**；60 个位置 `VirtualRange` 四元组与 `getTransferVirtualWindow` 逐项一致。外部直接调 `getTransferVirtualWindow` 仍每次重建（60 位置改后 16.37 ms（14.71–17.83）/ 89.96 ms（89.67–91.55），属同量级波动）。**V-C10-02 帧耗时与一致性（无计数注入、双端 Example 真实构建 CSS、Chromium 149，页面内事件捕获到首个 rAF，干净 3 轮连续第 1/2/3 次）**：脚本步进 480 px 的 `scrollDt` 中位数（最小–最大）React 根基点 **0.1（0.1–0.3）/ 0.1（0.0–0.1）/ 0.1（0.1–0.1）** → 改后 **0.1（0.1–0.3）/ 0.1（0.1–0.1）/ 0.1（0.0–0.1）** ms（子路径 0.1/0.1/0.2 → 0.0/0.1/0.1 ms）；Vue 根 **12.5（11.4–13.4）/ 12.9（12.0–14.0）/ 12.9（11.6–13.4）** → **12.0（11.5–12.9）/ 12.6（11.8–13.0）/ 12.5（12.0–13.9）** ms（子路径 11.7/12.8/14.6 → 11.7/12.4/13.9 ms）；真实滚轮 `wheel` 捕获到首个 rAF 中位数（最小–最大）React 根 **0.5（0.4–22.3）/ 0.6（0.4–0.8）/ 1.0（0.7–1.0）** → **0.4（0.4–20.7）/ 0.8（0.4–0.9）/ 1.0（0.4–1.1）** ms（首次含滚轮帧对齐约 20 ms）、Vue 根 **23.5（16.4–30.6）/ 15.8（13.9–18.0）/ 14.9（13.1–18.7）** → **15.5（14.8–34.4）/ 17.9（17.1–21.6）/ 19.2（16.9–19.2）** ms，两端根/子路径基点与改后同量级，只报读数、不声明帧率或毫秒级可感知收益。5 定点（0 / 12345 / 50000 / 123456 / 499999）spacer 高度、`translateY`、行数与基点一致，勾选/移动/全选/搜索/Enter 交互 trace、事件类型/次数/顺序/payload、焦点保留与大幅滚动回落、axe 违规（0）及 32 组 SSR HTML 与基点完全一致。公开组件 props、事件与样式无变化，纯加法导出无破坏性变化，故未写 `docs/MIGRATION.md`。Node v25.5.0 下连续两次 `pnpm build` + `pnpm size:check` 均 **48/48** 通过且预算不动：Core (full) **266,802 → 266,811 B**（+9 B，预算 275,000 B），Vue (full) **272,091 → 272,295 B**（+204 B，预算 273,000 B），React (full) **266,767 → 266,876 B**（+109 B，预算 267,000 B，余 124 B）。新增 5 条用例在基点 worktree 全部失败（5 failed / 45 passed），改后三份 spec 50/50 通过；定向 4 文件 **74/74**、`TIGER_A11Y=1` **39/39**、`test:group:form` 105 文件 **2,331** 例通过。全量 `pnpm test` **584 文件、10,853 例**通过，`test:coverage`（statements **86.1%**、functions **89.75%**、branches **78.34%**、lines **89.3%**，阈值 83/84/76/85）通过，`test:special`（41 例）、`test:a11y`（45 例）、`publish:check --skip-build`、`release:check`、串行 `lint`（0 error、7 条既有 warning）与 `types:check`、改动文件 Prettier、`api:baseline:check`、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate`、Example 三项检查全部通过且生成物无额外 diff，被跟踪文件 `docs:links` 0 条失败。V-C10-02 的 O098 部分已复核（O100 部分仍待 O100 实施后复核）；无必须人工验收项。
- **Mentions 前缀数组少一次浅复制（双端，O095）**：根因是 `normalizeMentionPrefixes` 的 `filter` 已返回新数组，`extractMentionQuery` 与 `parseMentions` 又各做一次 `.slice()` 再按长度降序排序，重复浅复制新建的前缀数组。现两处直接对 `normalizeMentionPrefixes(prefix)` 返回的新数组排序，公开签名、默认参数、返回值与最长前缀优先规则不变，无新增缓存，传入数组不被排序且 `Object.freeze` 数组可正常提取与解析。**实测复制计数（monkey-patch `Array.prototype.slice` / `filter`，只报操作计数，不声明毫秒或帧率收益）**：每次 `extractMentionQuery` 与 `parseMentions` 的 `slice` 调用 **1 → 0**、`filter` **1 → 1**；前缀数 p=1 / 3 / 16 时每次 `slice` 槽数 **1 → 0 / 3 → 0 / 16 → 0**（每次少复制 p 个槽），输入数组下标读取每函数每次 p 次前后不变。**差分与 SSR 不变**：22,202 组输入（8,000 随机 + 14,202 定向，覆盖交叠前缀乱序、空前缀、空数组、字符串、冻结数组、越界与非有限光标、各分隔符与非分隔符）对 `extractMentionQuery`、`parseMentions`、`readMentionSnapshot`、`insertMention` 及插入后解析往返、`deleteMentionBeforeCaret` 与基点逐行 JSONL 逐字节 0 差异，15,980 组数组输入调用后顺序与内容不变且冻结副本结果一致；两端 Mentions 6 组 SSR 输出共 8,332 B 与基点逐字节相同。公开签名与行为契约均无变化，内部表达式调整无需迁移，故未改 `docs/MIGRATION.md`。Node v25.5.0 下连续两次 `pnpm build` + `pnpm size:check` 均 **48/48** 通过且预算不动：Core (full) **266,803 → 266,802 B**（−1 B，预算 275,000 B），其余 47 项（含 Vue (full) 272,091 B、React (full) 266,767 B）字节数不变。新增 1 条行为守卫用例在基点 worktree 也通过（12/12），确认非先失败后通过的回归复现；改后定向 3 文件 61 例、`TIGER_A11Y=1` 49 例、`test:group:form` 105 文件 2,326 例通过。全量 `pnpm test` **584 文件、10,848 例**通过，`test:coverage`（statements **86.08%**、functions **89.70%**、branches **78.31%**、lines **89.28%**，阈值 83/84/76/85）通过，`test:special`（41 例）、`test:a11y`（45 例）、`publish:check --skip-build`、串行 `types:check` 与 `lint`（0 error、7 条既有 warning）、Prettier、`api:baseline:check`、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate`、`example:sources:check`、`example:compile:check` 全部通过，被跟踪文件 `docs:links` 0 条失败。
- **Vue Select 多选折叠标签单次渲染只求解一次（Vue，O093）**：根因是 Vue `packages/vue/src/components/Select.ts` 非搜索触发器分支在同一次 render 中分别为「标签列表是否存在」、标签列表渲染、`collapsedCount > 0`、折叠项 `aria-label`、slot `items` 参数及 `??` fallback 反复调用公开的 Core `resolveSelectTags`，每次调用都会重新执行 `flattenSelectOptions` 构建 lookup 并逐个已选值做 `lookup.find` 线性查找；React 对照路径本就在每次构建 state 时只求解一次，Core `resolveSelectTags` / `collapsedTagSummary` 源码与公开签名均未改。现 Vue 在非搜索分支开头仅当 `props.multiple` 为真时求一次 `resolveSelectTags` 存入局部常量 `tagPresentation`（单选不调用，未新增 `computed`），复用其 `tags`、`collapsedCount`、`collapsedLabel`、`collapsedItems`；slot 参数 `{ items }`、`?? collapsedTagSummary(...)` fallback、标签 `key`、顺序与移除按钮 `aria-label` 均不变。**实测操作与读取计数（只报计数，不声明毫秒或帧率收益；happy-dom 与 Chromium 149 一致，一次强制更新）**：`resolveSelectTags` 调用未折叠 **3 → 1**、折叠默认 fallback **5 → 1**、普通函数 slot 返回 `null`（Vue 归一为 Comment VNode，不走 fallback，属既有行为）**5 → 1**、编译形态 slot 返回 `null`（触发 fallback）**6 → 1**、折叠 slot 返回 VNode **5 → 1**，label getter 总读取（含下拉行每次渲染固定读取的 3 次）**12 → 6、18 → 6、18 → 6、21 → 6、18 → 6**（标签解析自身 label 读取由 9 / 15 / 15 / 18 / 15 次统一降为 3 次）；单选与 searchable 打开 **0 → 0**，searchable 关闭单次渲染 **3 → 1**（label 读取 9 → 5）；200 选项 / 50 已选 / `maxTagCount=3` 一次强制更新 lookup 构建 **5 → 1**、`find` 调用 **250 → 50**、`find` 谓词迭代 **6,375 → 1,275**。SSR 14 组样本（可交互、折叠 fallback、自定义 `moreCountText`、slot 返回 VNode / 普通 slot 返回 `null` / 编译 slot 返回 `null`、单选、disabled、readOnly、空值、searchable 关闭等）与基点逐字节相同；Chromium 挂载后的标签顺序、文本、`key`、折叠项与移除按钮 `aria-label` 以及受控/非受控动态（`optionCache`、后补 options、运行中改 `maxTagCount` 与 `moreCountText`、移除标签后折叠数更新）与 creatable 场景前后逐项一致。React 与 Core 零 diff；公开 API、props、slot 契约与导出均无变化，故未写 `docs/MIGRATION.md`。Node v25.5.0 下连续两次 `pnpm build` + `pnpm size:check` 均 **48/48** 通过且预算不动：Vue (full) **272,115 → 272,091 B**（−24 B，预算 273,000 B），Vue Table 子路径 33,204 → 33,184 B，Core (full) 266,803 B 与 React (full) 266,767 B 不变。新增 Vue `Select` 用例 1 条，在基点 worktree 注入后仅该用例失败（`expected 15 to be less than or equal to 3`），其余 27 例通过，改后 28/28 通过；定向 3 文件 83 例、`test:group:form` 105 文件 2,325 例、`TIGER_A11Y=1` 35 例通过。全量 `pnpm test` **584 个文件、10,847 例**通过，`test:coverage`（statements **86.09%**、functions **89.71%**、branches **78.31%**、lines **89.28%**，阈值 83/84/76/85）通过，`test:special`（41 例）、`test:a11y`（45 例）、`publish:check --skip-build`、串行 `types:check` 与 `lint`（0 error、7 条既有 warning）、Prettier、`api:baseline:check`、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate`、`example:sources:check`、`example:compile:check` 全部通过且生成物无 diff，被跟踪文件 `docs:links` **0 条失败**。V-C08-01 的 O093 计数部分已复核（代表性业务数据与目标设备耗时仍待用户提供，不阻塞归档）；无必须人工验收项。
- **修复 Vue TagsInput 外部拖放触发标签重排并误发值更新（Vue，O092）**：根因是 Vue `TagsInput` 的 `drop` 处理直接把 `Number(event.dataTransfer.getData('text/plain'))` 传给 `moveTag`，空字符串经 `Number('')` 变成索引 `0`，且既不校验 `isInteractive` 也不校验拖动来源，外部 `<div draggable>`（`dragstart` 不 `setData`）拖到只读或禁用标签上就会按来源索引 0 重排；只读受控固定值虽不更新 DOM 也会发出 `update:modelValue(['b','c','a'])`。现 Vue 对齐 React 已有的内部拖动保护（React 源码与 Core `moveTag` 未改，公开导出与 API 基线不变）：文件内私有 `TAG_DRAG_TYPE = 'application/x-tigercat-tags-input'` 与模块级 `nextDragId`，`dragstart` 在 `isInteractive` 且有 `dataTransfer` 时写入组件 `uid` 加递增 `nextDragId` 的标记并记录 `dragState = { id, tag, index }`，`dragend` 清空；`drop` 依次校验 `isInteractive`、`dragState` 存在、`getData(TAG_DRAG_TYPE) === drag.id`，先清 `dragState` 再核对 `tags[drag.index] === drag.tag` 才 `setTags(moveTag(...))`；另有 `flush: 'post'` 的 `watch` 在不可交互或 `tags[drag.index]` 不再等于拖动标签时清空 `dragState`。**外部可观察变化（知情）**：Vue 标签 `dragstart` 不再向 `dataTransfer` 写入 `text/plain`（标签索引），改后只有自定义类型 `application/x-tigercat-tags-input`（React 基线与改后均只写该自定义类型、不写 `text/plain`）。若外部放置目标曾读取从 Vue TagsInput 拖出的 `text/plain` 索引，需改读自定义类型；该协议从未写入组件文档（`skills/tigercat/references/shared/props/tags-input.md` 仅说明「禁用或只读时不能拖拽、拖放后通过值更新事件提交新数组」），属缺陷修复而非文档化公开契约变化，故未改 `docs/MIGRATION.md`。 - **浏览器实测（独立基点 worktree `2a0db2a66` 与改后正式 dist，Chromium 149.0.7827.55 真实鼠标 `mouse.move → down → 12 步 move → up`）**：外部空数据拖到第 3 个标签上，只读非受控由基点 `b,c,a`、emit 1 次变为 `a,b,c`、emit 0 次，只读受控固定值由基点 DOM `a,b,c`、emit `['b','c','a']` 1 次变为 emit 0 次，`disabled` 非受控由基点 `b,c,a`、emit 1 次变为 `a,b,c`、emit 0 次；外部 `text/plain='0'` 真实鼠标拖到可交互第 3 个标签由基点 `b,c,a`、emit 1 次变为 `a,b,c`、emit 0 次；CDP `Input.dispatchDragEvent`（`items: []`，不开 `setInterceptDrags`）外部空拖放只读受控同样由基点 emit 1 次变为 emit 0 次（开启 `setInterceptDrags` 时 Chromium 本身不派发 `drop`）。内部有效重排（可交互拖第 1 个到第 3 个，非受控与受控接受更新）基点与改后均为 `b,c,a`、emit `['b','c','a']` 1 次，真实鼠标 document 捕获序列与精确合成序列 `dragstart → dragenter → dragover → drop → dragend` 与基点逐项一致，源节点 `dragend` 收到 1 次；同一 DataTransfer 连发两次 `drop` 由基点重排两次、累计 emit 2 次变为只重排第 1 次、累计 emit 1 次（`b,c,a`）。拖动期间受控 `modelValue` 被父组件改为 `['x','b','c']` 后落到第 2 个由基点 emit `['b','x','c']` 变为 emit 0；拖动中切 `readOnly`（受控与非受控）由基点 emit `['b','c','a']` 变为 emit 0；非受控拖动中点关闭按钮移除被拖标签再 drop 由基点 emit 2 次（`['b','c']` 再 `['c','b']`）变为只保留移除那次 emit `['b','c']` 共 1 次。React 上述全部场景基点与改后逐项零差异。Firefox 151 与 WebKit 26.5 冒烟中自定义 MIME 内部重排（真实鼠标与 `dragTo`）两端均得 `b,c,a`、emit 1 次，只读外部空拖放均被拒绝。Vue `renderToString` 7 组样本（可交互、非受控、readOnly、disabled、组合及空数组）与基点逐字节相同，`TIGER_A11Y=1` 两端 TagsInput 40 例（含 axe）通过。 - **测试与门禁**：新增 Vue `Sorting tags` 3 条用例（断言标签顺序与 emit 次数），在独立基点 worktree 注入改后 spec 实测 3 failed / 12 passed（退出码 1），改后全过；定向 3 文件 55 例、`test:group:form` 105 文件 2,324 例、SchemaForm 38 例通过。Node v25.5.0 下连续两次 `pnpm build` + `pnpm size:check` 读数一致且 48/48 通过：Vue (full) **272,001 → 272,115 B**（+114 B，预算 273,000 B 内，预算不动），Vue TagsInput 子路径 **4,398 → 4,503 B**（预算 5,000 B），Core (full) 266,803 B 与 React (full) 266,767 B 不变。全量 `pnpm test` **584 个文件、10,846 例**通过，`test:coverage`（statements **86.08%**、functions **89.7%**、branches **78.3%**、lines **89.28%**，阈值 83/84/76/85）通过，`test:special`、`test:a11y`、`publish:check --skip-build`、串行 `types:check` 与 `lint`（0 error、7 条既有 warning）、Prettier、`api:baseline:check`、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 全部通过且生成物无 diff，`docs:links --json` 被跟踪文件 **0 条失败**。V-C08-02 的 O091 与 O092 部分均已复核完成；无必须人工验收项。任务表「双端」字样以任务块「Vue 对齐 React」为准，React 已有同等保护故未改。
- **修复 TagsInput 粘贴完整标签后丢失末尾未完成文本（双端，O091）**：根因是双端 handlePaste 在调用 commitCandidates(pasted.candidates, pasted.pending) 后无条件把输入框设为 result.pending，而 Core commitTagCandidates 在任一候选添加成功时返回 pending: ''，把 resolveTagsPaste 已分离出的末尾未完成文本一并清空（逐字路径 handleInputChange 早已按 result.added.length > 0 ? pending : ... 保留尾部）。现双端 handlePaste 改为 result.added.length > 0 ? pasted.pending : result.pending || pasted.pending：只要有候选成功提交就保留 pasted.pending，与逐字路径 handleInputChange 的写法一致，Core resolveTagsPaste / commitTagCandidates 公开返回值、事件签名与导出均未改。Chromium 真实剪贴板（navigator.clipboard.writeText + Meta+V）在独立基点 worktree（5e781b5a3）与改后正式 dist 对照（两端一致）：输入 hello 选区 1–5 粘贴 A,tail，基点标签为 ["hA"]、输入 ''、光标 0，改后标签同为 ["hA"]、输入 'tail'、selectionStart === selectionEnd === 4，update:modelValue/onChange 与 add 均各 1 次，与基点次数相同；选区 1–3 粘贴 A,tail 改后输入 'taillo'、光标 6（基点 ''、光标 0）；部分成功 a,a,tail、a,b,tail、无选区末尾粘贴 llo,tail、全选 old 粘贴 A,tail、中间选区 xello（1–4）粘贴 A,tail（得 'tailo'、光标 5）、多行 A\nB\ntail 在受控与非受控下均保留 'tail'（中间选区为 'tailo'）且光标在末尾。全部拒绝（重复、max 已满、beforeAdd 返回 false，受控与非受控、真实剪贴板与合成 paste）与基点逐项一致：粘贴 a,tail 输入 'tail'（光标 4）、粘贴 a, 输入 ''（光标 0），提示文案分别为 Already added / Tag limit reached / 空串（beforeAdd 拒绝）。「全拒时被拒候选文本不回到输入框」是粘贴路径既有回退：handlePaste 一直把 pasted.pending 作为 pendingFallback 传给 Core（本次未改该传参），而逐字路径 handleInputChange 传的是 pending || candidates.at(-1)，因此基点逐字输入 a, 全拒时保留的是 'a'（光标 1），两条路径在全拒回退上的差异为基点既有行为，本任务按「保留完全拒绝时原有回退」未改动。回归（逐字输入、Enter 提交与重复拒绝、两段 Backspace 高亮/删标签、addOnBlur、无候选纯文本粘贴 'hellotail' 光标 9）与基点逐项一致，TIGER_A11Y=1 双端 TagsInput 37 条含 axe 扫描通过，正式 dist SSR 双端 12 个样本与基点逐字节相同。新增双端各 1 条断言输入值与光标（selectionStart / selectionEnd）的用例，在基点 worktree 注入后恰好 2 条失败（expected '' to be 'tail'，其余 35 条通过），改后定向 52/52、test:group:form 105 文件 2,321 例、SchemaForm 38 例通过。Node v25.5.0 下连续两次 pnpm build + pnpm size:check 读数一致：React (full) 266,762 → 266,767 B（+5 B，预算 267,000 B 内，预算不动），Vue TagsInput 子路径 4,398 / 5,000 B、React TagsInput 子路径 4,388 / 5,000 B，Core (full) 266,803 / 275,000 B；Vue (full) 基点 271,995 B → 改后两次均 272,001 B（+6 B，超原 272,000 B 预算 1 B），按授权将 .size-limit.json 的 Vue (full) 预算向上整 kB 重记为 273 kB，重记后 pnpm size:check 48/48 通过。全量 pnpm test 584 个文件、10,843 例通过，test:coverage（statements 86.07%、functions 89.7%、branches 78.3%、lines 89.27%，阈值 83/84/76/85）通过，test:special（41 例）、test:a11y（45 例）、publish:check --skip-build、串行 lint（0 error，7 条既有 warning）与 types:check、改动文件 Prettier、api:baseline:check、exports:check、docs:api:check、tokens:check、api:validate、example:sources:check、example:compile:check 全部通过且生成物无 diff，docs:links --json 被跟踪文件 0 条失败。未写 docs/MIGRATION.md（纯缺陷修复，无公开 API 或契约变更）；V-C08-02 的 O091 部分已复核，O092 的真实外部拖放核对留待 O092；无必须人工验收项。
- **修复混合分组的选项归属并消除逐项回扫（双端，O090）**：根因是 React `packages/react/src/components/Select/render-option.tsx` 与 Vue `packages/vue/src/components/Select.ts` 在 `renderRows` 中调用 `selectRowGroupLabel(fullRows, offset + localIndex)`，该公开 Core helper 从当前行向前找最近的 `kind === 'group'` 行且只看 label 字符串，既不记录组结束边界，又把同名组合并到同一个桶，导致展开行逐项向前回扫、混排普通项与 creatable 行错误继承前一 `role=group`。现两端在组件内部按筛选后来源 `filteredOptions`（与 `buildSelectListRows` 同一来源与顺序，含空组行对齐、不含末尾追加的 `creatableOption`）一次线性建立「行索引 → `{ id, label }` 分组对象引用或 undefined」映射（React 在每次面板渲染构建 `groupAt`，Vue 用随 `filteredOptions` 自动重建的 `computed`），渲染窗口、O088 独立定位行与非虚拟列表都直接查该映射并按分组对象身份分桶（无组 option 直接挂 listbox，同名组保持独立）。公开 `selectRowGroupLabel` 语义与签名未改、无新增导出，`api:baseline` 无 diff。独立基点 worktree（`68911ef15`）与候选对照（Chromium 正式 dist、无 DOM SSR 与 Proxy 计数）：`[{G1:[a,b]}, c, d]` 与 `[a, {G1:[b]}, c]` 中非组内普通项在基点被包进 G1 组内，改后 c、d 的 `parentElement` 均为 listbox 且不在任何 `role=group` 内，CDP AX 树中 c、d 为 listbox 直接子级、组名 `G1` 正确；creatable 与远端 `loading` 同时存在时 `Create "apx"` 在基点位于 G1 组内，改后直挂 listbox；两个 label 均为 `G` 的组在改后渲染为 2 个独立 `role=group`（各含 `x1`、`x2`），中间的 `solo` 直挂 listbox（基点 `solo` 被并入第一个 G 组）。空组 `{label:'E', options:[]}` 与普通项、后续组混排时索引映射与行一一对齐，空组后的普通项 `u1`/`u2` 改后直接挂 listbox（基点归入 `E`），动态搜索过滤与 `filteredOptions` 同步重建后归属正确。纯分组与纯平铺（非虚拟、虚拟含 O089 窗口对齐与组头在窗口外的 sr-only 组头）客户端 HTML 共 **24** 组逐字节相同（ID 归一化），窗口中间起始于组内的 sr-only 桶结构一致，SSR **144** 项与基点 **0 差异**；O088 离屏独立定位行在活动项位于组内时改后仍归入正确 `role=group`（sr-only 组头），活动项为混排普通项 `p1` 时改后直挂虚拟容器（基点被包进 `G0` 组）；混排 `ArrowDown`/`ArrowUp` 序列与基点逐项一致（非虚拟与虚拟均一致），父组件无关 state 更新重渲染时 option 与 group 节点 identity 全部保持（MutationObserver `removed: 0, added: 0`）。操作计数（只报告计数，不声明毫秒或帧率收益）：Core `selectRowGroupLabel` 17 次直接查询基点与改后均为 **16,813** 次数组索引读取；改后组件一次线性建表读取 **1,000** 个来源项后查表 17 次共 **17** 次读取；1,000 无组项非虚拟渲染 `selectRowGroupLabel` 回扫读取 React/Vue **500,500 → 0**（调用 1,000 → 0），10 万行窗口在末尾单次重渲染回扫读取 React **600,064 → 0**（调用 19 → 0）、Vue **599,985 → 0**（调用 6 → 0）。新增两端各 2 条断言 `role=group` 归属的用例在基点 worktree 注入后 **4 条全部失败**（其余 56 例通过），改后定向 **82/82**、`TIGER_A11Y=1` 两份 spec **60/60**、`test:group:form` 105 文件 **2,319** 例通过。Node v25.5.0 下连续两次 `pnpm size:check` **48/48** 通过且读数一致、预算不动：Vue (full) **271,891 → 271,995 B**（**+104 B**，预算 272,000 B，余 **5 B**），React (full) **266,635 → 266,762 B**（**+127 B**，预算 267,000 B，余 238 B），Core (full) **266,803 B** 不变。全量 `pnpm test` **584 个文件、10,841 例**通过，`test:coverage`（statements **86.05%**、functions **89.68%**、branches **78.29%**、lines **89.24%**，阈值 83/84/76/85）通过，`test:special`（41 例）、`test:a11y`（45 例）、`publish:check --skip-build`、`types:check` 后串行 `lint`（0 error，7 条既有 warning）、改动文件 Prettier、`api:baseline:check`、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 全部通过且生成物无 diff，`docs:links --json` 被跟踪文件 **0 条失败**（退出 1 的 9,542 条问题均在 `.local/` 下）。`docs/MIGRATION.md` 已补记混排 ARIA 结构变化；V-C08-01 仅完成 O090 操作计数复核（不声明毫秒收益），代表性业务数据与设备耗时仍待用户提供，O093 部分待实施后复核；无其他必须人工验收项。
- **修复分组虚拟 Select 活动项离开可视区域（双端、Core，O089）**：根因有三处：一是两端活动项对齐复用按固定行高 `rowIndex × itemHeight` 计算的 `getSelectActiveAlignScrollTop`，忽略组头行高与选项行高不同，分组靠后时把活动项滚出视窗；二是虚拟切片外层用 `transform: translateY(...)` 位移，CSS `position: sticky` 组头被限制在该切片高度内并随切片偏移，手动滚动后错位的 sticky 组头盖住下方选项导致点不到；三是 Core 分组虚拟行高模型 `SELECT_VIRTUAL_GROUP_HEIGHT` 的 sm / md 为 24 / 28，与组头 class `selectGroupLabelClasses`（`py-2 text-xs`）实际渲染高度 32px 不一致。现两端对齐改用 `variableSizeStrategy` 读取活动行真实 `offset` / `size`，经 `scrollTopForVirtualAlign`（`align: 'auto'`）求目标 `scrollTop`，仅对含分组的列表再做「活动项顶部不低于当前 `scrollTop` + 所属组头高度、底部不超出视窗」的最小可见修正（无组列表严格等于公式结果，不进入该分支；纯函数复刻探针分组 19,800 次调用幂等失败 0 次、连续跨组方向键无反向抖动，浏览器 rAF 逐帧采样方向反转 0 次）；虚拟切片在 SSR 与首帧仍为 `transform: translateY(...)`（保证 hydration 一致），客户端挂载后改为 `position: relative; top` 使 sticky 组头在滚动容器内正常吸顶；Core `SELECT_VIRTUAL_GROUP_HEIGHT` 的 sm / md / lg 统一为 **32**（组头 CSS 与非虚拟渲染不变，实测两端三尺寸虚拟与非虚拟组头 rect 均为 **32px**）；Vue 另在打开后 `nextTick` 及 `listHeight` / `size` 变化时对含分组列表重对齐。独立基点 worktree（`b7f84ad0d`）与候选正式 dist 在 Chromium 对照（60 组×1 项、`listHeight=256`）：React `defaultValue: 40` 打开活动项 `scrollTop` **3024 → 2696**，活动项相对 listbox 视窗纵坐标 **`[-276, -236]`（出界）→ `[216, 256]`**，独立定位活动行 `det` **1 → 0**；Vue `modelValue: 40` 点击打开未按键时改后 `scrollTop` **2696**、`rel` **`[216, 256]`**（基点打开停在 `0`），点击打开后按 ArrowDown 到 Option 41 时 `scrollTop` **3104 → 2768**、`rel` **`[-288, -248]` → `[216, 256]`**。两端 sm / md / lg 的打开定位、ArrowDown、End、ArrowUp×2、Home 各步骤活动项 rect 均完全落在视窗内且 `elementFromPoint` 命中自身、不被 sticky 组头遮挡、`aria-activedescendant` 唯一命中（End 的 `scrollTop` / `rel`：sm **3584 / [224, 256]**、md **4064 / [216, 256]**、lg **4544 / [208, 256]**；基点 End 分别为 sm 3104 `rel=[280, 312]` 出界、md 3824 `rel=[240, 280]`、lg 4544 中心被组头遮挡；Home 均回到 `scrollTop=0`）。手动滚到 `st=2532` 时，基点可见选项中心全部命中错位组头、点击 `change=[]`（选中 null），改后可见选项中心命中自身、点击正确触发 `change=[35]`（两端一致）。组头模型统一 32 后，Core `getSelectVirtualWindow` 对含分组列表的 `offsetTop` / `totalHeight` 与 `shouldVirtualizeSelectList` 总高随之更新，无组列表输出与 `getSelectActiveAlignScrollTop` 经全矩阵对照 **0 差异**（`getSelectVirtualWindow` 公开签名不变）。`shouldVirtualizeSelectList` 对 6 组×1 项、`listHeight=410`、`size=md` 由基点不虚拟（模型总高 408 ≤ 410）变为虚拟（432 > 410），sm 在 `listHeight` 336–383（48 个整数值）、md 在 408–431（24 个）区间提前进入虚拟，lg 与无组列表在 0–1000 扫描区间差异为 0。分组虚拟列表打开态的 SSR HTML 因 `totalHeight` 与部分窗口切片边界变化而不同（如 60 组 md `totalHeight` **4080 → 4320px**、sm **3360 → 3840px** 且切片末尾在 Group 6 组头后收尾）：9 组场景×两端共 18 段 SSR 中 10 段与基点逐字节相同、6 段仅 `totalHeight` 不同（如 `groupSel990` 40056 → 40064px、`mixed-open` 1668 → 1672px，归一化 `height` 后逐字节相同）、2 段为 sm 打开态 `totalHeight` 与切片末尾差异；React `hydrateRoot` 0 错误 0 警告，Vue 0 新增警告（仅基点已有的一条 Overlay teleport 提示，源于测试注入方式）。无组回归：1,000 项平铺打开、End、Home、上下键每一步 `scrollTop` 与基点完全相同（React **19784 → 39744 → 39744 → 39744 → 0 → 0**，Vue **0 → 39744 → 39744 → 39744 → 0 → 0**），无组列表打开时机与基点一致；非虚拟平铺与分组 DOM 与基点逐字节相同，虚拟列表客户端 DOM 除切片定位由 `translateY(Xpx)` 改为等数值 `top: Xpx` 外逐字节相同。Vue 重对齐实测：分组选中 40 打开 `st=2696, rel=[216,256]`，`listHeight` 缩至 120 后 `st=2832, rel=[80,120]`，改 `size=lg` 后 `st=3160, rel=[72,120]`，均完整可见且不被遮挡。O088 交接正常：25 组×20 项按 End 对齐后活动行在视窗内（`st=20544, rel=[216,256]`）且不渲染独立行（`det=0`），手动滚离（`st=2000`）后独立行重新出现（`det=1`）且 `aria-activedescendant` 唯一命中活动项。`docs/MIGRATION.md` 已补记公开 helper 输出与可观察行为变化。新增两端各 1 条断言 `scrollTop` 为 4064 的回归用例在基点 worktree 注入后均失败（实测 `expected 3824 to be 4064`），改后连同既有用例定向 3 文件 **78/78** 通过；Core 新增组头高度一致性用例通过，`tests/core/select-utils.spec.ts` diff 为 +17 −0、既有断言 **0** 条放宽，`test:group:form` 105 文件 **2,315** 例、`test:core` 239 文件 **3,702** 例通过。Node v25.5.0 下连续两次 `pnpm size:check` 读数一致：`Vue (full)` **271,676 → 271,891 B**（预算 272,000 B 不动，余 109 B）、`React (full)` **266,474 → 266,635 B**（预算 267,000 B 不动，余 365 B）、`Core (full)` **266,807 → 266,803 B**（预算 275,000 B 不动）；`Vue Table subpath` 因 `Table.mjs` 共享含 Select 的 chunk（`chunk-7LVKBNOM.mjs`）由基点 **32,872 B** 增至 **33,089 B**（**+217 B**，超原 33 kB 预算 89 B），按授权将该单项预算向上整 kB 重记为 **34 kB**，重记后 `pnpm size:check` **48/48** 通过（其余 47 项预算均未动）。全量 `pnpm test` **584 个文件、10,837 例**通过，`test:coverage`（statements **86.05%**、functions **89.68%**、branches **78.29%**、lines **89.25%**，阈值 83/84/76/85）580 文件 10,796 例通过，`test:special`（41 例）、`test:a11y`（45 例）、`publish:check --skip-build`、`lint`（0 error，7 条既有 warning）、`types:check`、`api:baseline:check`、`exports:check`、`docs:api:check`、`tokens:check`、`api:validate` 与 Prettier 全部通过且生成物无 diff，`docs:links` 被跟踪文件 0 条失败（退出 1 均来自 `.local/`）。V-C08-01 仅完成 O089 几何与交互核对（不声明毫秒或省帧收益），代表性业务数据与设备耗时仍待用户提供，O090、O093 部分待各自实施后复核；真实读屏人工播报未做。
- **虚拟 Select 离屏活动项只挂载独立定位行（双端，O088）**：根因是 `getSelectVirtualWindow` 为包含 `activeRowIndex` 扩张单个连续 `startIndex..endIndex` 区间，活动项远离视窗时窗口被从活动项一路拉满到视窗（或反向拉满），组件按整个区间渲染。现仅在两端组件虚拟渲染层改为不传 `activeRowIndex` 调用 `getSelectVirtualWindow` 取视窗区间，公开 `getSelectVirtualWindow` 行为与签名保持不变；活动行落在 `[startIndex, endIndex]` 外时，在同一 `position: relative` 总高度容器内额外挂载一个 `position: absolute; top: 0` 并以 `translateY`（逐行累加 `getSelectVirtualRowHeight` 的偏移）定位的独立块，内部复用原 `renderRows` 渲染 `[rows[activeRowIndex]]`，保留分组归属、`role`、ARIA、`id`、`data-*` 与事件；活动行在区间内时不渲染独立块（React 条件 `null`，Vue 数组按需 push，不产生多余注释节点）。独立 Chromium 基点 worktree（`752621458`）与候选正式 dist 对照（Chromium 149.0.7827.55，1,000 个平铺选项、`virtual`、`listHeight=256`、活动索引 0、`scrollTop=39000`）：两端 `role=option` 节点数由基点 **987 → 18**（17 个视窗行 + 1 个独立活动行，初始均为 12），`aria-activedescendant` 在文档中唯一命中 **1** 个节点、`data-active` 恒为 1、option `id` 无重复，列表 `scrollHeight` 均为 **40,000** 不变；独立活动行几何矩形位于列表可视矩形之外。活动行在视窗内（含分组、disabled、multiple、creatable、组头在视窗外但活动行在视窗内）与非虚拟列表（含未传 `virtual`）的 SSR（**24** 组）与客户端 `body.innerHTML`（**22** 组）与基点**逐字节相同**。上方离屏（活动行在末尾）改后 **13** 个 option；离屏独立行的 `role`、`aria-selected`、`aria-disabled`、`id`、`data-*` 与 `role=group` 的 `aria-label` 及 Chromium AX 树组归属与滚进视窗后一致，组头为 `sr-only` 且 `aria-hidden`，外部组名不变且独立行在视窗外不可见；离屏 Enter 选中与滚入视窗后的选中结果、`change` 值一致，活动行被原地改为 `disabled` 后按 Enter 两端均 **0** 次选中回调。连续方向键、End 与对齐滚动轨迹与基点一致（MutationObserver 与 rAF 采样重复 `id` 为 **0**、`role=option` 闪断为 **0**，跨视窗边界振荡 250 轮重复 `id` 为 **0**）；远端 `loading`/`aria-busy`、creatable、空列表、窗口 resize 后的 `scrollTop`/`activeIdMatches` 与 `select/04` 示例（搜索/创建/选中事件序列）均与基点一致；`listHeight` 变化（256→400→180）时两端 `scrollTop` 轨迹（React 39000→0→0、Vue 恒 39000）与活动 id 匹配数均与基点一致，仅挂载节点数按视窗行数收敛（React 18/15/10，Vue 18/21/16）；平铺可见选项在各滚动位置与基点完全一致，分组列表在 `scrollTop=12000/25000` 处可见首行相差 1 个标签（基点 `startIndex` 被活动行拉远使组头变成 sticky 头，实际组头 32px 与逻辑行高 28px 差所致，属既有组头高度模型问题 O089 范围）。逐行累加偏移与 `variableSizeStrategy.getItemOffset` 在分组不等高行抽样（15/31/55 及 7 个首尾索引）完全相等；10 万行（及 500 组 + 10 万选项共 100,500 行）活动行离屏时纯累加循环中位数约 **0.4–0.5 ms**，仅记录量级，不声明帧率或毫秒收益。新增 4 条用例断言 option 节点数、`aria-activedescendant` 与 `data-active` 唯一性：在基点 worktree 中两条「远离视窗」用例失败（987 ≠ 18）、两条「在视窗内不渲染独立行」通过（2 failed / 52 passed），改后定向 **75/75** 通过、`TIGER_A11Y=1` 两份 spec **54/54** 通过，`test:group:form` 105 文件 **2,312** 例通过。Node v25.5.0 下连续两次 `pnpm size:check` **48/48** 通过、预算不动：Vue (full) **271,591 → 271,676 B**（+85 B，预算 272,000 B），React (full) **266,375 → 266,474 B**（+99 B，预算 267,000 B），Core (full) **266,807 B** 不变。全量 `pnpm test` **584 个文件、10,834 例**通过，`test:coverage`（statements **86.03%**、functions **89.68%**、branches **78.27%**、lines **89.22%**，阈值 83/84/76/85）、`test:special`（41 例）、`test:a11y`（45 例）、`publish:check --skip-build`、`lint`（0 error，8 条既有 warning）、`types:check`、五项生成物门禁与 `api:validate`、Prettier 全部通过，`docs:links` 被跟踪文件 0 条失败（退出 1 均来自 `.local/`）。无公开 API、签名或交互语义变化，`docs/MIGRATION.md` 不更新；V-C08-01 仅完成 O088 的同数据节点数与轨迹对照，代表性业务数据/设备耗时与 O090、O093 留待后续，真实读屏人工播报未做。
- **减少 NumberKeyboard 按键路径的重复值校验（Core，O086）**：根因是 `applyNumberKeyboardKey` 先对当前值调用 `sanitizeNumberKeyboardValue`，随后 digit/decimal/id-card-x 委托公开 `applyNumberKeyboardInput`、delete 委托 `deleteNumberKeyboardValue`，二者入口又各自 sanitize 一次，对已规范化值重复校验。现拆出模块私有 `appendKey` / `dropLast` 承接已规范化字符串，公开 `applyNumberKeyboardInput` 与 `deleteNumberKeyboardValue` 仍先校验原始值再委托，`applyNumberKeyboardKey` 复用首次 sanitize 结果直接调内部函数；`changed`/`action`/`confirm`/`empty` 判定、公开导出与签名不变，两端组件源码零 diff。内存插桩实测一次 digit / decimal / id-card-x / delete 的 sanitize 调用由 **2 次降为 1 次**，confirm / empty 与未解析物理键早退保持 **1 次**；独立基点 worktree（`4c98abdf2`）差分 **245,272 组**（实现侧矩阵另为 **294,336 组**）`applyNumberKeyboardKey` 完整返回值及公开 input / delete / rejected 返回逐项 **0 差异**，字符串样本 sanitize 幂等检查 5,160 次 0 非幂等，非字符串与非法原始值（如 `applyNumberKeyboardInput('abc', '5')` → `'5'`、`applyNumberKeyboardInput(null, '5')` → `'5'`、`deleteNumberKeyboardValue(12.3, 'amount')` → `'12.'`、`applyNumberKeyboardKey(12.3, '5')` 与对象 key 路径）与基点完全一致。纯函数微基准（Apple M4、Node v25.5.0，10 万次按键，3 轮预热、9 次同进程交替采样，不代表输入延迟或帧率）独立复跑两轮中位 **54.330 / 54.814 ms → 30.406 / 30.387 ms**（约 0.24 μs/次；实现报告为 55.271 → 30.761 ms、54.895 → 30.834 ms）。两端组件 66 组交互的隐藏 input / ARIA / 禁用按键 / 事件序列与基点逐字节相同，42 场景 Vue 与 React `renderToString` 逐字节相同；定向 3 文件 87 例、`TIGER_A11Y=1` 两端 63 例与 form 分组 105 文件 2,308 例全过。Node v25.5.0 下连续两次 `pnpm size:check` **48/48** 通过、预算不动：Core (full) **266,796 → 266,807 B**（**+11 B**，预算 275,000 B），Vue (full) **271,591 B**、React (full) **266,375 B** 不变。全量 `pnpm test` **584 个文件、10,830 例**通过，`test:coverage`（statements **86.02%**、functions **89.64%**、branches **78.27%**、lines **89.21%**，阈值 83/84/76/85）、`test:special`（41 例）、`test:a11y`（45 例）、`publish:check --skip-build`、`lint`（0 error，8 条既有 warning）、`types:check`、五项生成物门禁与 `api:validate`、Prettier 全部通过，`docs:links` 被跟踪文件 0 条失败（退出 1 均来自 `.local/`）。无公开面或行为变化，`docs/MIGRATION.md` 不更新；本任务无编号待验证项、无待人工验收项。

- **修复同名 RadioGroup 跨表单互相改写选中项（Vue，O084）**：根因是组内 `Radio` 在 `handleChange` 后调用 `restoreGroupRadios` 时，按 `root.querySelectorAll('input[type="radio"][name=...]')` 查出当前 root 下所有同名原生 radio 并统一赋 `expected` 值，未区分原生表单所有者（`input.form`），导致点击或受控恢复时改写另一表单里同名组的选中状态与提交值（HTML 原生 radio 组本就以 form owner 为边界）。现仅在 `nodes.forEach` 中加一行 `if (input.form !== target.form) return` 过滤后再赋值（两边 `form` 同为 `null` 仍视为同组），恢复范围与原生分组一致；不改 Core、React 与公开面。独立 Chromium 与 happy-dom 探针（Chromium 为主，`form` 属性关联以 Chromium 为准）实测：两个 `<form>` 内同名 RadioGroup 依次选 a、b，表单 1 选 a 时 `checked` 由基点 `1010` 变为 `1000`（f1/f2 FormData 由 `a`/`a` 变为 `a`/`null`），表单 2 再选 b 后由基点 `0101`（f1/f2 均 `b`）变为 **`1001`**（f1=`a`、f2=`b`）；同一 `<form>` 内两个同名组（`1000`→`0001`）、同表单组加同名原生 radio（`100`→`001`）、均无 form owner 的两组（`1000`→`0001`）、同表单受控拒绝恢复（`100`→`001`）、FormItem 驱动受控组同表单拒绝及原生恢复均与基点逐读数一致；`form="id"` 跨表单关联（Chromium，`input.form` 正确解析为 `f1`/`f2`）由基点 `1010`→`0101` 变为 `1000`→`1001`（FormData 对应 `f1=a,f2=null` 与 `f1=a,f2=b`），纯原生 `form="id"` 对照（`10`→`11`、跨 owner 同组 `10`→`01`）前后相同；跨表单受控拒绝时 f1 拒绝改选，基点把 f2 错改为 `1010`（f1/f2 FormData `a`/`a`），改后保持 `1001`（`a`/`b`）；两个 `<Form>` 各自 `<FormItem>` 驱动同名组（同字段名或不同字段名）在基点末步 DOM `checked=1010` 与 model `['b','a']` 不一致，改后为 `0110` 且两表单 `FormData` 分别为 `b`、`a`、与 model `['b','a']` 一致；同 root 内同 owner 的 shadow root、iframe 文档内互斥读数与基点相同，iframe 内独立 root 的两个表单同名组改后同样互不干扰；React 两个表单同名 RadioGroup 在基点即独立（`1000`→`1001`，FormData `a`/`null`→`a`/`b`），改后不变且源码无 diff。新增 2 条回归用例（断言 DOM `checked` 与 `FormData`）：「不同表单同名组独立」在独立基点 worktree `c7f139056` 失败（`[false,true,false,true]` vs `[true,false,false,true]`）、「同表单同名互斥」通过，改后 `Radio.spec.ts` + `RadioGroup.spec.ts` 37/37 通过（含 `TIGER_A11Y=1`）。全量 `pnpm test` 584 个文件、10,830 例通过，`test:coverage`（statements 86.02%、functions 89.64%、branches 78.26%、lines 89.21%）、`test:special`（41 例）、`test:a11y`（45 例）、form 分组（73 文件 1,475 例）、五项生成物门禁与 `api:validate`、`publish:check --skip-build`、`lint`（0 error）、`types:check` 全部通过，`docs:links` 被跟踪文件 0 条失败。Node v25.5.0 下基点与改后构建测得 `Vue (full)` gzip 为 **271,579 → 271,591 B**（**+12 B**，预算 272,000 B 内余 409 B，预算不动），连续两次完整 `pnpm size:check` 均 48/48 通过。本任务无需要本任务关闭的编号待验证项（V-C06-03 属 Checkbox 待用户输入事项，保持现状）。

- **Vue NumberKeyboard 打开状态直接卸载释放 Escape 栈条目与 keydown 监听（Vue，O310）**：根因是 `NumberKeyboard.ts` 在 setup 中调用 `useVueEscapeKey` 时丢弃了返回的清理函数，打开状态下直接卸载组件时滚动锁与 inert 正常还原，但 Escape 栈条目和 `document` 上的非捕获 `keydown` 监听残留。改为用 `onScopeDispose(useVueEscapeKey({...}))` 接管清理函数，保持 setup 同步调用时机与参数不变（SSR 下 `useVueEscapeKey` 返回空函数），不改 Core 与公开面。真实 Chromium（CDP `DOMDebugger.getEventListeners` 计非捕获 `keydown` 监听，Core `registerEscapeDismiss` 存活条目计 Escape 栈深度，另以初始化期 `Set` 监听引用集合交叉核对）：干净页面打开前栈深度 / bubble `keydown` 监听为 0 / 0，打开中各为 1 / 1；打开态直接卸载后由基点 **1 / 1** 回到 **0 / 0**，卸载后无其他层时按 Escape 的 `defaultPrevented` 由基点 **true** 变为 **false**。打开 → 关闭 → 再打开 → 卸载每步读数正确，每次打开只登记 1 条、释放恰好 1 次（无重复释放）。Modal / Drawer 内嵌时 Escape 只先关 NumberKeyboard、再按才关外层；两层打开态一起卸载整个应用后，栈深度与监听数由基点 **1 / 1** 回到 **0 / 0**（基点残留来自未改的 NumberKeyboard，Modal/Drawer 自身正常清理）。卸载后再开 FloatButtonGroup 时 Escape 只关该组，无层时 Escape 不再被拦截。O299 回归保持：初始打开的 SSR HTML 与基点逐字节相同（初始打开 7,136 字符、初始关闭 6,771 字符），`none` / `config` / `nested` 三种宿主 `createSSRApp` hydrate 均 0 警告、挂载后切到 Teleport 目标（`body` / `config-root` / `overlay-host`）且卸载后栈深度与监听回到 0。跨文档（iframe）打开时两份文档各登记 1 条（栈深度 / bubble 监听各 1 / 1），直接卸载后两份文档均回到 **0 / 0**（基点两份各残留 **1 / 1**），主文档上外部 `keydown` 监听与其他层的 Escape 栈不受影响；滚动锁与 inert 清理读数与基点逐项一致；SSR 打开与关闭两种 `renderToString` 输出与基点逐字节相同。新增 1 条回归用例（`NumberKeyboard.spec.ts` 29 → 30 例），在独立基点 worktree 必失败（`expected 1 to be +0`，1 failed / 29 passed），改后 30/30 通过，`TIGER_A11Y=1` 下 30/30 通过。全量 `pnpm test` 584 个文件、10,828 例通过，`test:coverage`（statements 86.01%、functions 89.64%、branches 78.26%、lines 89.21%）、`test:special`（41 例）、`test:a11y`（45 例）、form 分组（1,473 例）、浮层回归（126 例）、`publish:check --skip-build`、`lint`、`types:check`、五项生成物门禁与 `api:validate` 全部通过，`docs:links` 被跟踪文件 0 条失败。Node v25.5.0 下连续两次完整 `pnpm build` 后 `size:check` 均 48/48 通过、预算未动：Vue (full) gzip 由 **271,562 B** 变为 **271,579 B**（**+17 B**，预算 272,000 B，余 421 B）。

- **主题作用域卸载后不再在 html 留下空 class/style 与过期 scope 属性（Core，O313）**：`packages/core/src/themes/manager.ts` 在模块级 `WeakMap<HTMLElement, RootScopeRegistry>` 中按根登记首个写入前的 `baseSnapshot`、存活作用域记录（`scopeId` / `theme` / `stamp` / 单调 `seq`）与 `schemeExternallyModified` 标记。`releaseRoot()` 只在 `data-tiger-theme-scope` 仍属于自己或属于仍存活的 peer 时清理根标记，目标取存活 peer 的 scope 或预置基线（不再把已释放 peer 的 scopeId 写回），外部写入的未知 scope 标记不碰。scheme 三件套（`dark` 类、内联 `colorScheme`、`data-tiger-color-scheme`）按「只还原自己仍持有的字段」守卫释放：当前三元组自洽且等于自己的戳时整组还原，不自洽时退回基点逐字段守卫，目标与当前相同不写；目标只取仍存活的最近写入者戳或预置 `baseSnapshot`，不再用已释放 peer 或旧 rootSnapshot 覆盖存活 peer 的值。归属按登记顺序判定（`latestStampedPeer`）：`releaseRoot()` 与 `apply()` 的 auto 分支都在移除/更新自己的记录之前计算 `wasLatestStamped`（自己是否最近写入者）与 `externallyModifiedBefore`（`schemeExternallyModified`），只有「最近写入者且未被外部改过」才调用 `releaseScheme`；最近写入者发现自己的戳不再等于根当前三元组时置位 `schemeExternallyModified`，后续非当前释放与切 auto 都不再覆盖外部改动，标记在下一次非 auto `apply()` 或自洽 `releaseScheme` 实际改写时清掉（覆盖 A light / B dark / C auto 持根标记下外部写 light 后先卸 B 再卸 A 的角点）。`releaseScheme()` 还原后，若快照原本没有 `class`/`style` 属性且类列表与内联 `colorScheme` 为空则 `removeAttribute('class')` / `removeAttribute('style')`；`style` 移除放在所有 `.style` 写入之后且之后不再读取 `.style`，因为 Blink 的 `StyleAttributeMutationScope` 在析构同步时会把访问过但未落盘的变化写回 `style=""`，先读后删或在删后再读都会重新留下空属性。`document-config.ts` 的 `restore()` 新增 `cleanupEmpty = true` 参数，`paintOwner()` 传 `false` 跳过空属性清理，避免 owner 链重绘多走一次 removeAttribute，最终释放走默认 `true`。不改公开导出与类型，`apply()` 非 auto 分支的写入顺序与内容不变。Chromium 正式 dist 在独立基点 worktree（`eeefc9541`）与改后对照实测：

  - **卸载还原与顺序矩阵**：Vue / React / Core handle / 裸 scope 单 owner 与并列 A/B 共 12 格卸载后 `<html>` 开标签全部为 `<html>`、`<style>` 为 0、owner 为 0（基点 0/12，残留 `class=""`、`style=""` 或 A 的 scope/theme/scheme）；跨预设裸 scope（`vibrant/dark` + `modern/light`）AB 与 BA 卸载后 `finalSame` 均为 `true`（基点 `false`）。pair AB/BA + 三作用域 6 排列的卸载顺序矩阵 **96/96** 通过（pair 24/24、三作用域 72/72，基点 0/96）；`auto` 切换矩阵 162 个 `r*` 裸 scope 组合终态 **162/162** 逐字节还原（基点 1/162），864 个共同 trace 步与独立释放排列 468 步中混合三元组均为 **0**。C 组 144 格混合三元组基点/改后均为 **0**，无外部干预的 72 格终态逐字节还原 **72/72**（基点 0/72），外部把 scope 改成未知值 `external-unknown` 的 72 格首步卸载后与基点逐字节相同 **72/72**。
  - **守卫、「最近写入者」口径与预置保留**：常规外部编辑 `external.edits` 40/40 卸载后 `schemeAttr` 与基点一致、`presetEdits` 72/72 卸载后 `class`/`style`/`data-tiger-color-scheme` 与基点一致；预置状态（含预置 `class=""`、`style=""`）9 种 × dark/auto × 4 组共 **72/72** 逐字节保留（基点 40/72）。源码 `browser-entry` 82 键探针 `same=true` 由基点 **3/76 升至 73/76**，基点为 true 的 **0 退化**，19 个外部守卫键 `extDiffs` **0**（外部 `class`、`style`、`data-external="keep"`、外部 scope id 均保留，差异仅为清掉残留的空属性与过期 scope id）。外部写 `light` 或非当前 A 旧戳同值的守卫：happy-dom 2/2 通过（基点 2/2），Chromium 四条路径（raw / doc / Vue / React）卸非当前 A 后均保留外部 `light`；部分字段外部编辑 48 格（4 路径 × A 初值 light/dark × 6 种 1–2 字段子集）释放非当前 A 后与基点逐项相同 **48/48**、外部改过字段保留 **48/48**（R1–R5 基点与改后均 5/5 通过）。`schemeExternallyModified` 角点：预置 dark 基线下 A light / B dark / C auto 依次 apply 后外部写自洽 light，依次卸 B、A、C 的每一步外部 `light` 均保留，终态 `<html data-tiger-color-scheme="light" class="" style="color-scheme: light;">` 与基点相比差异仅在清掉基点残留的 `data-tiger-theme-scope` 与 `data-tiger-theme`（原始 scope/theme 恢复口径下全部清理；若卸 C 前 owner 链最后经 `document-config` 还原，scheme 与基点同样一致地回到预置 dark）。标记被后续非 auto 写入清掉的两条序列（外部写 light 后由 B 再 apply dark，或 A 自己再 apply dark）在根回到 dark 后卸载，均与基点一致回到 A 的 dark 再回到干净基线。三作用域部分外部改动先释放最近写入者再卸其余 owner 的 36 格终态 scheme 与基点逐项相同 **36/36**、外部修改字段在每步与基点相同 **36/36**。外部把 `data-tiger-theme-scope` 改成另一存活 scope 的 id 后卸载，终态全部无 scope/theme/`<style>` 残留（12/12，基点 8/12），中间步骤存活 peer 戳回落到归属持有者语义一致，具体差异见验证报告。
  - **O012 / O014 / O015 / O312 回归**：O012 Core tailwind 子路径 gzip 实测 **13,253 B**（预算 15,000 B，未改）。O014/O015 成品页（每页 10 次冷载、20 次交替提交）冷载 style 写入两层 **3**、10 宿主 **11**（基点同），提交 style 写入 **2/2**（demo）与 **11/11**（hosts）、scope 标记 **2/2** 与 **11/11**、样式节点增/删 **0/0**，提交 `attrWrites` demo **11/11**、10 宿主 **51/51** 与基点（归档基点与本轮独立基点）完全相同，每轮 44 项非计时字段全部 `same`、0 `diff`；Vitest 写入探针 `o014-writes`（6/6）与 `o015-retention`（5/5）归一化 scopeId 后与基点 JSON 完全相等；10 层并列宿主 MutationObserver 探针每步总 `attrWrites` 43、每步 `<html>` mutation **7** 条，React 干净页 4 步与基点逐条相等。O312 跨文档 8 场景（`mountInside` / `teleportProvider` / `teleportChild` × Vue / React / Core）挂载期间读数与基点一致，卸载后 iframe `<html>` 与主文档 `<html>` `outerHTML` 与各自挂载前逐字节相同（8/8，基点在部分场景残留 `class=""` 或旧 scope）且两份文档 `<style>` 均为 0。两端 SSR `renderToString` 输出 Vue **567 B**、React **488 B** 与基点逐字节相同，无 DOM 环境 `apply`/`setColorScheme`/`dispose` 均不抛。
  - **`auto` 切换路径 mutation 差异说明（D 组）**：12 个 `doc`/`vue`/`react` × 2/3 owner × 2 组切换序列场景全部 `coherent=true`（混合三元组 0），释放后 `<html>` 与挂载前逐字节相同 12/12（真基点 0/12；r1 报告曾写基点 12/12、210 次 mutation，经核对 r1 的 `cd-base-d.json` 是在主仓改后 dist 上误跑的，其 `results` 与 `cd-after-d.json` 全等）。按独立基点 worktree dist 重测，`apply` 切换路径的 `<html>` 属性 mutation 总数为基点 **186**、改后 **210**（+24）。逐条比对差异只出现在调 `apply('auto')` 的步骤：基点 `releaseScheme` 用 `classList.toggle('dark', false)` 与 `style.colorScheme = ''` 清掉非 auto 样式后留下 `class=""` 与 `style=""`，改后按任务要求把这两个空属性 `removeAttribute` 掉（12 个场景共 12 个这样的 auto 步，每步多 2 条移除 mutation，合计 +24）；随后非 auto `apply` 写 `class`/`style` 时 MutationObserver 的 `oldValue` 由基点的 `""` 变为 `null`，mutation 条数、属性与写入值不变。非 auto `apply` 分支本身未改动，O014/O015 提交与冷载写入读数也与基点完全一致。
  - **测试、门禁与体积**：新增/调整的两份 spec 共 53 例（新增 310 行），主仓 5 份定向 spec **131/131** 通过（exit 0）；把两份 spec 放进基点 worktree 运行结果为 **5 failed / 48 passed**，失败恰为 5 个 O313 清理/顺序用例实例（`document-config` sibling dispose AB、`removes empty class and style…`、`does not restore stale peer markers…` AB 与 BA、`cleans empty class and style after scopes using auto dispose`），纯 R5 守卫、失败 1 守卫与失败 2 守卫在基点全部通过。全量 `pnpm test` **584 个文件、10,827 例全部通过**（exit 0），`test:coverage` 覆盖率 statements **86.01%**、functions **89.64%**、branches **78.26%**、lines **89.21%**（阈值 83/84/76/85），`test:special`（41 例）、`test:a11y`（45 例）、`publish:check --skip-build`、`lint`（0 error，8 个既有 warning）、`types:check`（与 lint 串行）、prettier、五项生成物门禁与 `api:validate` 全部 exit 0，`docs:links` 被跟踪文件 0 条失败。Node v25.5.0（`PATH=/opt/homebrew/bin:$PATH`）下连续两次 `pnpm size:check` 均 **48/48** 通过且预算未动：Core (full) 265,704 → **266,796 B**（+1,092 B，预算 275,000 B，余量 8,204 B），Vue (full) **271,562 B** 与 React (full) **266,375 B** 不变。

  本任务无编号待验证项，无必须人工验收项。

- **修复 React 命令式确认在同步接受 OK 后同 tick 卸载内层宿主时被误拒（React，O308，破坏性变更）**：公开行为变更，进破坏性版本（用户 2026-12-22 选定方向 A，见 `docs/plan/14-waves.md`「开工前要先定方向」的「点 OK 后同 tick 卸载的确认结果」）。命令式 `confirmModal` 及 `info`/`success`/`warning`/`error` 变体在点击 OK 后 `onOk` 被同步接受（未 `preventDefault`、未返回 `false`、未返回 Promise/thenable），随后在同一同步 tick 内（`onOk` 返回之后、点击收尾阶段）卸载内层 `ConfigProvider` 且最近的外层 `ConfigProvider` 根仍连接在文档中时，React 由以 `Error: cancel` 拒绝 1 次改为以 `onOk` 返回值 `resolve` 一次并出队，与 Vue 一致。源码只改 `packages/react/src/components/FeedbackHost.tsx`：模块私有 `WeakMap<ImperativeModalRecord, AcceptedOkState>` 在 `ImperativeModal` 的 `onOk` 包装里先排 `queueMicrotask` 置 `microtaskStarted = true` 再调用 `modal.onOk`，仅在未 `defaultPrevented`、返回值非 `false` 且非 thenable 时记录「已接受」；`FeedbackHost` 的 layout cleanup 对「已接受、首个微任务未跑、未结算」的记录标 `hostDestroyAfterOk` 并经 `data-tiger-config-root` 记录最近祖先 Provider 根 `outerRoot`，在既有销毁微任务确认未重新 setup（`!deactivateRef.current`，保留 O306 Strict Mode 重放与 `depth` 变化语义）后，对 `hostDestroyAfterOk` 且 `outerRoot?.isConnected` 的记录先 `settleConfirmModalOk(modal, modal.okResult)` 再 `scope.modals.remove(modal.id)`（直接结算并移出记录，不经过 Modal `onClose` 回调，外部可观察结果与 Vue 的 `onClose` resolve 一致），随后照旧执行 `destroyAllConfirmModals(scope)` 清剩余未结算确认与 O307 的 `messages.clear()`/`notifications.clear()`；重新 setup（Strict Mode 重放、depth 变化）时在微任务里撤回 `hostDestroyAfterOk` 标记。不改 Core、不改 `Modal.tsx`、不改 `useConfirmAction`、不改声明式 Modal 与公开导出/类型。`ConfigProvider` 组件 Note 事实源（`scripts/generate-api-docs.mjs` 的 `COMPONENT_USAGE_NOTES.ConfigProvider`）已同步写明该契约（同步接受才按返回值 resolve；`preventDefault`、返回 `false`、Promise 未完成与显式 `destroyAllModals()` 仍拒绝），props/examples 参考文档与 MCP 快照经 `pnpm docs:api`、`pnpm mcp:build` 重跑更新，`manifest.json` 仅这两个文件哈希变化。Chromium 149.0.7827.55 正式 dist 在独立基点 worktree（`ed053ef74`）与改后及 Vue 对照（每格独立页面运行）：

  - **36 格矩阵（6 种 `onOk` 返回 × 6 种卸载时机，production 与 development 双模式全跑）**：`onOk` 返回取同步值、稍后 resolve 的 Promise、稍后 reject 的 Promise、`preventDefault`、返回 `false`、立即 resolve 的 Promise；卸载时机取 `onOk` 内改状态（`in-onOk-setState`）、点击后 `flushSync` 卸内层（`after-click-flush`）、点击后普通赋值卸内层（`after-click-plain`）、点击后 `flushSync(root.unmount)`（`after-click-root-flush`）、点击后直接根 `unmount()`（`after-click-root-direct`）、25 ms 后定时器卸内层（`later-unmount-timer`）。prod 与 dev 读数一致、断言失败均为 0、无 `pageerror`：① 基点 React 与改后 React **仅「同步值 × 点击后 `flushSync` 卸内层」一格不同**——基点以 `Error: cancel` 拒绝 1 次（`scope.modals.remove` 0 次、非空队列 `clear` 1 次，记录经 `destroyAllConfirmModals` 清掉），改后在第 1 个微任务观测点（`m1`）即 `resolve` `'sync-val'` 1 次、`remove` 1 次、非空队列 `clear` 0 次（随后对已空队列幂等 `clear` 1 次），与 Vue 完全相同；② 改后 React 与 Vue **36/36 格全同**；③ 36 格每格结算次数恒为 1，触发迟到 resolve/reject 后仍为 1，最终内层确认队列长度均为 0、DOM 对话框节点均为 0。各时机分布：「`onOk` 内改状态」6 种返回在三方全部 `Error: cancel` 拒绝 1 次；「点击后 `flushSync` 卸内层」只有同步值改后为 resolve（与 Vue 同），其余 5 种（含立即 resolve 的 Promise）三方均 `Error: cancel` 拒绝 1 次；「点击后普通赋值卸内层」和「25 ms 后定时器卸内层」在同步值与立即 resolve Promise 下三方均 resolve 1 次、其余 4 种 reject（基点本就一致）；「`flushSync(root.unmount)`」和「根 `unmount()`」6 种返回在三方均 `Error: cancel` 拒绝 1 次（栈清空、活动 scope 为 `null`）。五种方法在目标格的变体对照中，基点 React 五种均拒绝 `Error: cancel` 1 次，改后 React 与 Vue 五种均分别 resolve 各自 `onOk` 返回值 1 次。
  - **目标格只结算一次与结算顺序**：Core `record.resolve`/`reject` 自带 `settled` 守卫，且销毁微任务先 `settleConfirmModalOk` 再 `scope.modals.remove`、随后的 `destroyAllConfirmModals` 只能看到剩余未移除记录。目标格结算为 `'once-val'` 后再调外层 `destroyAllModals()`（`settleOnceThenOuterDestroy`），改后 React 与 Vue 均保持 `resolve` `'once-val'`、`count: 1`、外层确认队列 0、DOM 0（基点该格先被拒为 `Error: cancel`）。
  - **已知限制（第 3 点角点实测）**：三层 Provider 中在内层点 OK（同步返回 `'two-val'`）后，**在同一个 `flushSync` 里同时卸载内层与其直接外层（中间层）Provider、只保留最外层**（`unmountTwoLevelsSameFlush`）时，改后 React 与基点 React 均 `reject Error: cancel` 1 次（内层的最近祖先 Provider 根随两层一起脱离文档，`outerRoot.isConnected` 为 `false`），`activeDepth` 回到 1、栈 `[1]`、剩余 config-root 1 个、对话框 0；Vue 在同一同步 tick 把两层都置为卸载时其渲染 flush 排在确认续体微任务之后，实测 `resolve` `'two-val'` 1 次。两端差异只出现在「同一个同步调用里同时卸载两层及以上嵌套 Provider」这一写法，判为已知限制并写入 `docs/MIGRATION.md`。其他相关写法两端一致：普通赋值一次把两层都置为卸载（`plainUnmountTwoLevels`）三方均 `resolve` 1 次；两个并列（非 DOM 父子）Provider 卸其一（`siblingProvidersUnmountOne`）三方均 `Error: cancel` 拒绝 1 次、留下的 Provider 保持活动（`activeDepth: 1`、栈 `[1]`、DOM 0）；只卸内层（目标格）改后与 Vue 一致 resolve。
  - **点 OK 后同 tick 隐藏读数（第 7 点，与 O306/O307 衔接）**：点 OK（同步返回 `'hide-val'`）后同一同步 tick 隐藏，改后 React `<Activity mode="hidden">`、Suspense 挂起隐藏与 Vue `v-if` 移除对照均为 `resolve` `'hide-val'` 1 次（基点 React 的 Activity 与 Suspense 均为 `Error: cancel` 1 次）；结算后内层确认队列长度为 0、作用域栈只剩外层（`stack: [1]`、活动 `depth: 1`）。隐藏持续 50 ms 时 Activity 下 `[data-tiger-modal-root]` 节点已为 0，Suspense 隐藏保持期间隐藏子树 DOM 仍在文档内（`total: 1`、宽 0，但队列已为 0）；**重新显示后**（等待 400 ms 覆盖过渡）Activity、Suspense 与 Vue `v-if` 三者的对话框节点 `[data-tiger-modal-root]` 均为 **0**、结算次数仍保持 **1**、队列长度 0、栈恢复 `[1, 2]`（活动 `depth` 2）。未点 OK 仅 pending 时隐藏（`hideAfterOk:*:false`）三方仍均 `Error: cancel` 1 次，与基点一致。与相邻条目无矛盾：**O306** 条目写的「隐藏后同一同步 tick 内调用 `confirmModal`」是「**先隐藏宿主、再新调用确认**」的另一先后顺序，本次实测该顺序在改后与基点完全一致——`<Activity>` 隐藏后同 tick 同步调用时 `getActiveFeedbackScope()` 仍读到刚隐藏的内层（`activeAfterHideSync: 2`），该新确认在第 1 个微任务（`m1`）即 `reject Error: cancel` 1 次（`count: 1`、`stackLen: 1`）并保持 1 次，O306 该句继续成立；O308 改变的是「**先点 OK 被同步接受、再同 tick 隐藏/卸载宿主**」下已存在确认的结果。**O307** 管的是未关闭 Message/notification toast 的 `onClose` 与清队列，O308 只改命令式确认 Promise 的结算分支，toast 清理在销毁微任务里照旧执行。
  - **O176 回归**：异步（延迟 Promise）`onOk` 进行中卸载内层，卸载前保持 pending（`count: 0`），卸载后三方均 `Error: cancel` 拒绝 1 次，迟到 resolve 后仍为 1 次；只卸内层时内层确认 `Error: cancel` 1 次、外层确认保持 pending（`count: 0`）、两个独立挂载根的作用域栈由 `[1,1]` 变 `[1]`、DOM 对话框 2→1，外层随后点 OK 以 `resolve` `'outer-val'` 结算 1 次（三方与基点一致；DOM 嵌套父子内层卸载由 C22 `providerLifecycle` 覆盖，读数 `inner: "Error: cancel"`、`outer: "pending"`）；Cancel、遮罩、Escape 三种关闭在三方均 `Error: cancel` 拒绝 1 次。
  - **O306 回归**：子组件 `useLayoutEffect` 首挂读到活动 `depth: 2`、栈 `[2,1]`，与基点相同且无警告；`FeedbackDepthContext` 值变化（1→7，内层 Provider depth 2→8）不销毁未决确认，确认保持 pending、栈由 `[2]` 更新为 `[8]`、对话框保持 1，点 OK 后 `resolve` 1 次，与基点一致；Strict Mode 重放/重渲染不取消未决确认（pending、栈 `[1]`），随后真卸载内层根仍以 `Error: cancel` 拒绝 1 次，与基点一致。标记撤回专项（`mark-clear-results.json`）：确认 A 点 OK 后同一 `flushSync` 内改 depth 触发 cleanup 与重 setup，A 正常 `resolve` `'A-ok'` 1 次；随后再开未决确认 B 并真卸载内层，A 仍为 `count: 1`（不二次结算）、B 为 `reject Error: cancel` 1 次、栈回 `[1]`、队列 0、DOM 0，与基点逐字段相同。
  - **显式 `destroyAllModals()` 与 D041 / `useConfirmAction`**：点 OK 后同 tick 立即调用 `destroyAllModals()`、异步 `onOk` 进行中调用 `destroyAllModals()`，基点/改后/Vue 三方均 `Error: cancel` 拒绝 1 次、迟到结果不二次结算、DOM 0。`git diff --stat` 确认组件源码只有 `FeedbackHost.tsx` 一个文件改动（其余为 Note 生成器、测试与生成物），`Modal.tsx`、`useConfirmAction` 与 Core 未改：声明式 Modal 同 tick 点 OK 后卸载的四个场景（`sync-ok-unmount`、`sync-ok-prevent-unmount`、`async-ok-prevent-unmount`、`async-ok-unmount`）三方均 `onCloseCount: 0`、`domModals: 0`、`events: ["onOk"]`，与基点一致；`tests/react/Modal.spec.tsx` 在内的四份 Modal/ConfigProvider spec 共 176 例全过。
  - **`unhandledrejection`（不挂 `.catch`）**：目标格未处理拒绝计数 `uhCount` 由基点 1 次降为改后 0 次（与 Vue 的 0 一致）；pending Promise 后卸载内层、点 OK 后同 tick 调 `destroyAllModals()` 两条 cancel 路径在三方均保持 `uhCount: 1`（reason `Error: cancel`）。
  - **SSR**：Node 无 DOM 环境下 `confirmModal` 仍同步返回以 `Error: host` 拒绝的 Promise（与基点一致），`renderToString` 输出（2,205 B）与基点逐字节相同。
  - **测试与门禁**：新增 2 条用例复制到基点 worktree 运行时 **2 failed | 39 passed（共 41 例）**，两条失败原因均为期望 `resolved` 实收 `rejected Error: cancel`（其余 39 条既有用例照常通过），改后 `tests/react/ConfigProvider.spec.tsx` 单独连续跑 3 次每次 **41/41** 通过（exit 0，无间歇失败）。改后四份 spec（React/Vue 的 `Modal.spec` 与 `ConfigProvider.spec`）**176/176** 通过，feedback 组 `pnpm test:group:feedback` 61 个文件 **833** 例全过，MCP 定向 `vitest run tests/mcp` **23** 例全过。全量 `pnpm test` **584 个文件、10,812 例全部通过**（exit 0），`pnpm test:coverage` 四项覆盖率为 statements **86.01%**、branches **78.22%**、functions **89.63%**、lines **89.21%**（阈值 83/76/84/85），`test:special` **41** 例、`test:a11y` **45** 例、`publish:check --skip-build`、`lint`（0 error，8 条既有 warning 均在未改动文件）、`types:check`（与 lint 串行）、prettier 全部通过。重跑 `pnpm docs:api` 与 `pnpm mcp:build` 后产物无额外 diff，`docs:api:check`、`api:baseline:check`、`exports:check`、`tokens:check`、`api:validate` 五项生成物与一致性门禁全部通过，被跟踪文件 `docs:links` 0 失败。
  - **体积与时序**：Node v25.5.0（`PATH=/opt/homebrew/bin`）下连续两次 `pnpm size:check` **48/48** 通过且预算未调：React (full) 266,092 → **266,375 B**（+283 B，预算 267,000 B，余量 625 B），Core (full) 265,704 B 与 Vue (full) 271,562 B 不变。页面内 `performance.now()` 计时（MutationObserver 记对话框出现、Promise `.then` 记结算，3 个独立页面 × 每页 3 次共 9 个样本/场景，固定退避在计时区间外）：普通点 OK 点击→结算基点 0.1–0.8 ms、改后 0.1–0.5 ms；目标格点击→结算基点 0.6–1.2 ms、改后 0.3–1.6 ms（亚毫秒微任务调度抖动），对话框出现耗时两组分布重叠（约 0.7–2.9 ms），未见相对基点的时序退化。
  - **C22 对照**：`behavior` 场景副本（`scratch/O308/c22-review/` 的独立核对副本）在基点与改后正式 dist 上各跑一遍均 exit 0，输出各 11 行 jsonl、stderr 均 0 B，`diff -u` **完全一致（全部字段 0 变化）**：`providerLifecycle` 保持 `duringChildHook: [2]`、`afterRemoval` 为 `depth: 1, modals: 0, inner: "Error: cancel", outer: "pending", lateToastCloses: 1`。

  本任务无编号待验证项，无必须人工验收项。

- **宿主卸载时立即结算未关闭的 toast 并清队列（双端，O307，破坏性变更）**：公开行为变更，进破坏性版本（用户 2026-12-22 选定方向 A，见 14 篇「开工前要先定方向」的「宿主卸载后的 toast」）。两端 `FeedbackHost` 卸载时复用 Core `createToastQueue` 已有的 `clear()`（先取消全部定时器并清空内部 `items`，再对每个剩余条目调用一次 `invokeClose`），对 `scope.messages` 与 `scope.notifications` 各执行一次；Vue 在 `onBeforeUnmount` 里停三个队列订阅、`destroyAllConfirmModals(scope)` 与 `deactivate?.()` 之后同步调用，React 在 layout cleanup 的微任务销毁点、`deactivate()` 与 `destroyAllConfirmModals(scope)` 之后且确认未重新 setup（`!deactivateRef.current`）时调用。不改 Core、不改公开 API，仅两端 `FeedbackHost` 各增两行调用；`ConfigProvider`、`Message`、`NotificationContainer` 组件 Note 与 `command-apis.md` 已写明卸载契约（含 `duration: 0`、暂停计时中的条目与已手动关闭不重复），props/examples 参考文档与 MCP 快照经 `pnpm docs:api`、`pnpm mcp:build` 重跑。Chromium 149.0.7827.55 正式 dist 在独立基点 worktree（`bdf0fbd87`）与改后运行同一探针对照：330 ms toast 打开约 21–23 ms 后卸载，基点 Vue 于 22.6 ms 卸载、onClose 在打开后 332.9 ms（卸载后约 310.3 ms）才触发 1 次，基点 React 于 21.6 ms 卸载、onClose 在 333.1 ms（卸载后约 311.5 ms）触发 1 次，两者到约 423 ms 仍为 1 次；改后 Vue 在 `onBeforeUnmount` 同步阶段即触发 1 次（卸载点 22.7 ms，事件记录于打开后 22.9 ms），React 在卸载同步阶段为 0、卸载后第一个微任务触发 1 次（卸载点 21.3 ms，距卸载 +0.2 ms，事件于 21.5 ms），两端之后微任务与约 423–425 ms 复查 `onClose` 均保持 1 次、DOM toast 节点为 0；development 模式读数一致（Vue 同步、React 卸载后第一个微任务）。「恰好 0 或 1 次」矩阵（Message 与 notification 同时覆盖）：已手动关闭的条目卸载前已结算 1 次、卸载时不重复（恒为 1）；基点中 `duration: 0`（Core `arm` 对 `duration <= 0` 不挂定时器）与悬停暂停中的条目卸载后始终不触发（430 ms 复查为 0），改后卸载各立即触发 1 次；其余未关闭条目由基点的原定时到期触发改为卸载即触发（Vue 同步、React 首个微任务），卸载后约 300 ms 复查均保持 1 次、无 `pageerror`。`onClose` 抛错被 Core `invokeClose` 捕获隔离：不中断卸载，同批其余 toast 仍各结算 1 次、DOM 为 0；production 0 条警告，development 经 Core `devWarn` 打出 `[Tigercat] onClose threw after the toast was removed: m-boom`（`devWarn` 按 key `toast.onClose` 去重，同一页面加载内后续抛错不重复打 warn，但 `onClose` 仍各结算 1 次，属既有 Core 行为）。`clear()` 排在 `deactivate` 之后是**有意设计**，决定 `onClose` 内重入命令式调用（`Message.open()` / `Message.info` / `notification` 同口径）的落点：嵌套卸载内层时 `onClose` 重入打开的 toast 落进仍挂载的外层 scope（回调里读到 `activeDepth: 1`、内层 `innerQueueLen` 已为 0），正常显示并自然到期（实测 220 ms 后子 toast `child` 与 `nChild` 各触发 1 次、`toasts` 归 0）；单层卸载（无外层 scope）时 `getActiveFeedbackScope()` 为 `null`，重入走 Core `missingHost` 路径（development 打 `feedback.message.host` 等提示，`onClose` 不执行），不进入已卸载的队列（实测 `soloQueueLen` 保持 0）。又因 `clear()` 先把内部 `items` 置空并遍历取出的旧数组 `closing`，重入新加入的 toast 不在本次遍历列表内，不会被同一次 `clear()` 二次结算，不会递归结算。隐藏与 `v-if` 按真卸载同口径结算：React `<Activity mode="hidden">` 与 Suspense 隐藏走同一 layout cleanup 微任务，隐藏前未关闭的 toast 及隐藏后同一同步 tick 内入队的 toast 均在第 1 个微任务后各结算 1 次（`sameTickClosed:1`、`afterHideNewClosed:1`、`queueLen:0`、`activeDepth:1`），重新显示后 `toasts:0`、`texts:[]`（基点隐藏后同一 tick 入队保留在隐藏队列，重显后为 `toasts:2`、`texts:["pre-hide","same-tick-after-hide"]`）；Vue `v-if` 置 false 在 `onBeforeUnmount` 同步结算隐藏前与同一 tick 入队的 toast（flush 后 `preClosed:1`、`sameTickClosed:1`、`notifSameTickClosed:1`、内层队列长度 `0` 与 `0`，基点同读数分别为 `0`、`0`、`0` 与队列残留 `2`、`1`），重新显示新挂载的 scope 时 `toasts:0`（与基点一致）。**更正 O306 措辞**：CHANGELOG 中 O306 条目所写的「而同一 tick 入队的 Message / notification 保留在隐藏作用域队列中，重新显示后仍会出现」**自 O307 起不再成立**——Activity/Suspense 隐藏与 Vue `v-if` 移除后，隐藏作用域的未关闭 toast（含隐藏后同一 tick 入队的条目）都会随作用域清理各结算一次 `onClose` 并移除，重新显示不再出现。嵌套 Provider 与生命周期：只卸载内层时内层 toast 各结算 1 次，外层 `outerMsg`/`outerNotif` 保持 0、`outerQ` 保持 1、`activeDepth` 由 2 恢复为 1 且外层 toast 仍可见并自然到期（`outerAfter` 0→1）；卸载外层（两层全卸）时两层剩余 toast 各结算 1 次、`activeDepth` 为 `null`、DOM `toasts` 为 0；卸载后再挂新 Provider 发 toast 两轮均正常显示并自然到期。React Strict Mode 重放与 `depth` 变化不清队列（首挂同一 tick 入队的 toast 在重放与 `FeedbackDepthContext` 改 depth 后仍存在、`onClose` 为 0，真卸载时才各结算 1 次），Vue `depth` 层级变化同样不清未关闭队列。O176 与 O306 回归通过：确认框卸载仍以 `Error: cancel` 只拒绝 1 次（含延迟返回的 `onOk` 在卸载后 resolve，两端 `confirmSettles`/`settles` 均为 1），React `useInsertionEffect` 首挂激活（子组件 layout 里活动 `depth` 为 2、作用域栈含该层）、作用域栈记账（首挂、Strict Mode 重放、重渲染与卸载后栈长度与基点一致）与 Strict Mode 重放不取消未决确认（重放后 `innerSettles:0`）的读数与基点相同。`settleMessage` 迟到完成与页面节点：卸载后页面里 toast 节点均为 0。`settleMessage(scope, key, phases, task)` 的 loading 条目（无用户 `onClose`、`duration:0`）与带用户 `onClose` 的 `duration:0` 条目 `loading-oc` 同在队列时，基点卸载后 `queueLen:2` 且 `loadingOc` 保持 0，任务在卸载后才 resolve 时 `rightAfterTask` 队列项为 `["success-text","loading-oc"]`、3.2 s 后 `queueLen` 仍残留 1（`loading-oc`），全程 DOM `toasts:0`；改后卸载即把两条各结算 1 次并清空（`queueLen:0`、`loadingOc:1`），任务卸载后才完成时，迟到的 success 经 `settleMessage` 闭包捕获的旧 `scope` 进入无宿主的内存队列（`rightAfterTask.queueLen:1`、`queueItems:["success-text"]`、`activeDepth:null`），不渲染（DOM `toasts:0`）、不触发用户 `onClose`（`loadingOc` 保持 1，success 条目本身无用户 `onClose`），3.2 s 后随自身默认 3000 ms 到期移出（`queueLenAfter3_2s:0`）。用户可见净效果与基点一致（0 个 DOM toast、无额外用户 `onClose`），且不再残留永不消失的 `duration:0` loading 内存项。C22 探针副本对照（`scratch/O307/c22-review`）：`behavior` 的 11 行 jsonl 仅 React 第 5 行与 Vue 第 10 行 `afterRemoval.lateToastCloses` 由 `0` 变为 `1`，其余字段与行全部不变（`afterDestroy.lateToastCloses` 保持 1、`duringChildHook` 保持 `[2]` 等）；`hydrate` jsonl 与基点逐字节相同、stderr 为空（0 警告 0 错误，`sameHosts:true`、`reusedProgress:true`）；SSR HTML（`server.json` 2,363 B）与基点逐字节相同。Node 无 DOM 环境下两端 `Message`/`notification` 命令式调用等待 120 ms 后 `onClose` 计数均为 0，SSR HTML（Vue 269 B、React 236 B）两端与基点一致，无渲染副作用。测试含实现新增 4 条（两端各 2 条），复制到基点 worktree 运行时**恰好这 4 条失败、67 条既有过**，改后两端 ConfigProvider spec 71/71 全过；改后两份 spec 单独连续跑 3 次均为 71/71 通过（无 fake timers 泄漏或间歇失败），feedback 组 61 个文件 833 例全过。Node v25.5.0 下连续两次 `pnpm size:check` 48 项全部通过、预算未调：Core (full) **265,704 B**（不变，预算 275,000 B），Vue (full) 271,553 → **271,562 B**（+9 B，预算 272,000 B），React (full) 266,084 → **266,092 B**（+8 B，预算 267,000 B）。全量 `pnpm test` 10,810 例、覆盖率四项（statements 86%、branches 78.22%、functions 89.63%、lines 89.2%，阈值 83/76/84/85）、`test:special` 41 例、`test:a11y` 45 例、五项生成物门禁（`docs:api:check`、`api:baseline:check`、`exports:check`、`tokens:check`、`api:validate`）、`docs:api`/`mcp:build` 重跑无 diff、`publish:check --skip-build`、`lint`（0 error，8 条既有 warning 在未改动文件）、`types:check`、prettier 与被跟踪文件 `docs:links`（0 失败）全部通过。本任务无编号待验证项，无必须人工验收项。

- **ConfigProvider 的 document owner 登记到宿主所在文档（双端，O312）**：公开行为变更，进破坏性版本（用户 2026-12-22 批准，方向见 14 篇「ConfigProvider 的文档归属」）。owner 判定规则不变（`document !== false` 且父级不是 owner），只改登记位置。React 在创建 handle 的 `useLayoutEffect([isDocumentOwner])` 里以 `hostRef.current?.ownerDocument.documentElement` 调用 `createDocumentConfigHandle`（子 fiber 的 ref 先于父 layout effect 挂上，SSR/无宿主时为 `undefined` 走原默认）。Vue 在 setup 阶段的主 watcher 照旧先创建 handle 并记录 `documentHandleRoot` 与主文档 `<html>` 初始是否有 `class`/`style` 属性，新增 `onMounted` 仅在宿主 `ownerDocument.documentElement` 与当前 root 不同且仍为 owner 时 dispose 旧 handle、删掉主文档临时留下的空 `class=""`/`style=""`（仅这两者在初始不存在且现值为空串时删除），再在宿主文档 `<html>` 重建 handle 并立即 `apply`/`setLocale`；同文档路径 root 相同直接返回，不进入清理分支（`Element.prototype.removeAttribute` spy 实测同文档挂载、主题更新与卸载 `class`/`style` 删除次数均为 0，跨文档迁移各 1 次）。不改 Core、不新增公开导出，`document={false}` 与嵌套 Provider 不写 `<html>` 的语义不变；`public-components.mjs` 的 `theme`/`document` 描述、theme.md、i18n.md 已改为「写到宿主所在文档的 html」，props 参考文档与 MCP 快照经 `pnpm docs:api`、`pnpm mcp:build` 重跑。Chromium 149 正式 dist 在独立基点 worktree（`8a4392585`）与改后同探针对照：主文档无 Provider、根 Provider（zhCN + vibrant + dark）经 Vue `app.mount` 挂到 iframe 内元素或 `<Teleport :to>` 到 iframe 内元素时，`app.mount()` 同步返回 iframe `<html>` 已带 `lang="zh-CN"`、`dir="ltr"`、`data-tiger-dir="ltr"`、`data-tiger-theme="vibrant"`、`data-tiger-theme-scope`、`data-tiger-color-scheme="dark"`、`dark` 类、owner 数 1，iframe `<head>` 有 1 个 `data-tiger-theme-style`，主文档 `<html>` 开标签保持 `<html lang="en">` 逐字节不变（基点此时主文档 `<html>` 被写入 zh-CN/vibrant/dark、iframe 保持 `<html lang="en">`，已复现）；卸载后 iframe `<html>` 的 `lang`、`dir`、主题、dark 类与 owner 全部还原、`<head>` 主题样式为 0，主文档 `<html>` 开标签不变。`run-iframe.mjs` 场景 a–f 前后读数与实现报告一致：`document={false}` 不写任何文档 `<html>`（对应 LoadingBar 文案为回退的 `Loading...`），有 owner 的挂载与 Teleport 场景 iframe 内 LoadingBar 显示 `加载中...` 且主文档 owner 数为 0，嵌套 Provider 不写 iframe `<html>`、只在自身宿主 div 写 scope（owner 数 1），React 跨文档换 Portal 容器随重挂迁移并还原旧文档，Vue 挂载后改 Teleport 目标不迁移（已知限制）。时序实测（新路径，仅跨文档可见）：Vue 迁移发生在子组件 `onMounted` 之后、父 ConfigProvider 自身 `onMounted` 内、`app.mount()` 返回之前（post-flush 队列按 id 排序，ref 设置 `id=-1` 先执行，子组件 uid 小于父 Provider）。在子组件 `onMounted` 里，主文档 `<html>` 暂被 setup handle 写入 `lang="zh-CN"` 等属性（owners=1），无参 `readDocumentOwnerLocale()` 读到 `'zh-CN'`，`readDocumentOwnerLocale(iframeHtml)` 读到 `undefined`；此时调用 `Message.info('hello-from-hook')` 的 toast 落在 iframe（iframe toast 数 1、主文档 0），文案来自 Provider 的 zhCN locale、关闭按钮 `aria-label="关闭消息"`（FeedbackHost 作用域栈与消息容器 locale 本就按全局 `document` 与注入配置解析，与基点一致）。`app.mount()` 同步返回时（含 `nextTick` 后）：无参 `readDocumentOwnerLocale()` 在主文档原本无 owner 时为 `undefined`、主文档原有 enUS owner 时为 `'en-US'`（主文档 owners 恢复原值 0 或 1），`readDocumentOwnerLocale(iframeHtml)` 为 `'zh-CN'`（iframe owners=1，主文档 `<html>` 开标签恢复 `<html lang="en">`）。React 直接挂进 iframe 或 Portal 进 iframe 时，创建 handle 的 layout effect 里 `hostRef.current` 已挂在 iframe 文档（`ownerDocument` 为 iframe document，`isConnected=true`）；子组件 `useLayoutEffect` 里无参和传 iframe `<html>` 的 `readDocumentOwnerLocale` 均为 `undefined`（此时两份 `<html>` 的 lang 均仍为 `en`），子组件 `useEffect` 与 `flushSync` 返回时 iframe 为 `'zh-CN'`、无参为 `undefined`。React Strict Mode 重放 owner 数保持 `1→1→0`；iframe 内兄弟 owner A（zhCN/vibrant）+ B（jaJP/modern，包在 `<Activity>` + `Suspense`）经历初始/Activity 隐藏/恢复/Suspense pending/恢复/卸载时 owner 数为 `2→1→2→1→2→0`、iframe `lang` 为 `ja-JP→zh-CN→ja-JP→zh-CN→ja-JP→en`（与基点主文档同场景口径一致），单根 Suspense 隐藏恢复为 `1→0→1→0`，无残留；Portal 容器在主文档与 iframe、iframe1 与 iframe2 间切换均随重挂迁移并还原旧文档。Message 与 notification：容器无 Provider 时仍读全局 document 的 owner（主文档 owner 为 zhCN 时显示 `MainGlobal CloseMsg`/`MainGlobal CloseNotif` 对应文案），有 Provider 时仍用 Provider 的 locale（`ProvMsg`/`ProvNotif`），与基点一致；只有跨文档 iframe Provider（主文档无 owner）时，主文档无参 `readDocumentOwnerLocale()` 由基点的 `'zh-CN'` 变为 `undefined`（本任务的预期变化），iframe 内命令式 Message/notification 仍在 iframe 内显示 `关闭消息`/`关闭通知`。O014/O015 探针 spec 11 例在基点与改后全过且 `cases` JSON 与 `writes-baseline.json`/`retention-baseline.json` 一致；C22 探针 `behavior`/`hydrate` 两端 jsonl 与 `scratch/O312/c22-*-baseline.jsonl` 逐字节相同（`duringChildHook` 两端 `[2]`、`childLayoutOrMounted` 两端 `[2]`、`errors:[]`）。根加嵌套 Provider 样本 SSR HTML（Vue 2,072 B、React 1,986 B）与基点逐字节相同；Chromium hydrate `sameDom: true`、0 警告 0 错误。实现新增 4 条用例（两端各 2 条）复制到真实基点 worktree 运行时 **4 条全部失败、63 条既有过**，改后两端 ConfigProvider spec 67/67 全过。Node v25.5.0 下连续两次 `pnpm size:check` 48 项全部通过、预算未调：Core (full) 265,704 B（不变，预算 275,000 B），Vue (full) 271,388 → **271,553 B**（+165 B，预算 272,000 B，余 447 B），React (full) 266,072 → **266,084 B**（+12 B，预算 267,000 B，余 916 B）。全量 10,806 例、覆盖率四项（statements 85.96%、branches 78.2%、functions 89.57%、lines 89.16%，阈值 83/76/84/85）、special 41 例、a11y 45 例、五项生成物门禁（`docs:api:check`、`api:baseline:check`、`exports:check`、`tokens:check`、`api:validate`）、`docs:api`/`mcp:build` 重跑无 diff、`publish:check --skip-build`、`lint`（0 error，8 条既有 warning 在未改动文件）、`types:check`、prettier 与被跟踪文件 docs:links（0 失败）全部通过。**已知限制**：① Vue 挂载后改 `Teleport` 的 `to` 跨文档不会迁移 owner（Vue Teleport 换容器不重新触发 Provider 的 `onMounted`）；② 外部命令式把宿主 DOM 节点搬到另一份文档也不会迁移 owner；这两种情况需改用新 `key` 重挂或直接在目标文档内挂载/切换 Portal（React Portal 换容器会重挂从而迁移）。③ 直接把主文档里的 `<iframe>` 元素本身传给 `app.mount(iframeEl)` 时，Vue 把根 `<div class="tiger-config-root">` 插进 `<iframe>` 的子节点位置（fallback 内容，浏览器不渲染，实测 `el.parentNode === iframeEl`、`el.ownerDocument` 为主文档），owner 在主文档 `<html>` 上（无参 `readDocumentOwnerLocale()` 返回 `'zh-CN'`、iframe `<html>` 保持 `<html lang="en">`），与基点相同；应传 `iframe.contentDocument` 内的元素（如 `iframe.contentDocument.body` 或其中的子 div）或在 iframe 自身文档内挂载。④ 卸载后非 auto `colorScheme` 会在目标 `<html>` 留下空 `class=""`/`style=""`，多 owner 卸载后 `<html>` 可能残留过期的 `data-tiger-theme-scope` 属性（此时 owner 数与 `<style>` 均为 0），两者都是 Core `themeScope`/`document-config` 既有还原行为，基点同文档路径同样出现。本任务无编号待验证项，无必须人工验收项。

- **跨文档 LoadingBar 的状态文本与 aria-label 跟随宿主所在文档的 locale（双端，O309）**：`container` 位于同源 iframe 等其他文档（宿主 `ownerDocument` 不是全局 `document`）时，LoadingBar 的状态文本与容器 `aria-label` 先读该文档的 ConfigProvider owner locale，没有则回退主文档 locale；主文档宿主仍取主文档 locale，两端均不按 iframe 的 `lang` 猜语言。私有 LoadingBarHost 接收挂载节点 `hostElement` 读取 owner locale：Vue 用 `shallowRef` 在控制器订阅回调中刷新并经 `provide(TigerConfigKey, computed(...))` 传给容器（保证命令触发时容器 `useResolvedTigerLocale` 同步拿到新读数，同时避免 Vue 端 `computed` 无响应式依赖导致的缓存），notice 共用同一读数；React 以 `TigerConfigContext.Provider value={{ locale }}` 包住 `LoadingBarContainer`（`value` 非 `FALLBACK_CONFIG`，`locale` 为 `undefined` 时 `getLoadingLabel` 落回 `Loading...`，容器每次命令仍渲染 1 次）。不改 Core、不新增公开导出、不改 LoadingBarContainer 与 `useResolvedTigerLocale`；LoadingBar Note 已同步改写，props/examples 参考文档与 MCP 快照已重跑生成器更新。Chromium 149.0.7827.55 对 Vue/React × 根入口/子路径 4 组合同一探针在基点 `a1fab4509` worktree 与改后正式 dist 对照（iframe 内 ConfigProvider 由注入 iframe 自身 realm 的独立 bundle 挂载）：iframe 有 `zhCN` owner 时 iframe 状态文本与 `aria-label` 由 `Loading...` 变为 `加载中...`（owner 为 `jaJP` 时文案为 `読み込み中...`，手动把 iframe `<html lang>` 改为 `en` 而 owner 为 `zhCN` 时仍为 `加载中...`，不按 `lang` 猜语言），`finish` 状态文本由 `Loading finished` 变为 `加载完成`、`error` 由 `Loading failed` 变为 `加载失败`（完成态 `aria-label` 沿用既有 `common.loadingText` 逻辑为 `加载中...`）；主文档 enUS 宿主仍为 `Loading...`；iframe 无 owner（`lang="zh-CN"`）时回退主文档 `en-US`（`Loading...`）并随主文档 owner 改为 `zhCN` 后的命令变为 `加载中...`；打开期间切到无 owner 的第二份 iframe、再切到有 `jaJP` owner 的第二份 iframe、卸载其 owner、切回第一份 iframe、再切回主文档宿主时文案与宿主数量全部跟随且无跨文档残留；`finish` 稳定后与 `clear` 后两份文档宿主、进度条与状态节点全部清零。O177 回归保持：宿主 `ownerDocument` 为 iframe、原型为 iframe `HTMLDivElement.prototype`、非主文档 `HTMLElement` 实例、`position: fixed`、`top: 0px`、尺寸 800×2、iframe 内不自动注入 `data-tiger-theme-style`（样式表不跨文档带入）与基点一致。Message 与 notification 关闭按钮 `aria-label` 在 enUS 下为 `Close message` / `Close notification`、zhCN 下为 `关闭消息` / `关闭通知`，与基点一致；SSR 无 DOM 下根/子路径命令均不抛错，`LoadingBarContainer` SSR HTML 与基点逐字节一致；O305 Chromium 根/子路径交叉矩阵 36/36 通过。已知限制（与主文档宿主既有行为一致）：owner 在 LoadingBar 打开期间切换语言且此后没有任何 LoadingBar 命令时，宿主不会自动重绘（实测 owner 由 zhCN 切到 jaJP 且无命令时保持 `加载中...`，随后一次 `inc` 即变为 `読み込み中...`）。测试含实现新增 4 条（两端各 2 条，覆盖跨文档 owner 不按 lang 猜语言、打开中切目标、`finish` 文案、无 owner 回退并跟随主文档 owner 变化），在基点 4 条中失败 3 条（两端跨文档 owner 用例与 Vue 无 owner 回退后跟随主文档 owner 变化用例；React 无 owner 回退后随主文档变化在基点已通过），改后两端 LoadingBar spec 19 例全过。体积在 Node v25.5.0（zlib 1.2.12）下连续 2 次完整 `pnpm build` 后 `pnpm size:check` 读数一致（改动前基点实测 Vue LoadingBar 子路径 2,000 B、React LoadingBar 子路径 1,968 B、React (full) 266,000 B），本改动因跨文档 locale 读取（`readHostLocale`、`readDocumentOwnerLocale` 接线）与 locale Provider 包装（Vue `TigerConfigKey` provide/computed、React `TigerConfigContext.Provider`）使 Vue LoadingBar 子路径由 2,000 B 增至 **2,101 B**（+101 B，超原预算 101 B）、React LoadingBar 子路径由 1,968 B 增至 **2,040 B**（+72 B，超原预算 40 B）、React (full) 由 266,000 B 增至 **266,072 B**（+72 B，超原预算 72 B）；按用户授权仅将这 3 项预算分别由 2 kB / 2 kB / 266 kB 重记为 **3 kB / 3 kB / 267 kB**，其余预算不动（Vue (full) 271,388 / 272,000 B、Core (full) 265,704 / 275,000 B 未超），重记后 `pnpm size:check` 48 项全部通过（退出 0）。全量 10,802 例、feedback 组 833 例、覆盖率四项（statements 85.96%、functions 89.57%、branches 78.19%、lines 89.16%）、special 41 例、a11y 45 例、MCP 21 例、五项生成物门禁（`docs:api:check`、`api:baseline:check`、`exports:check`、`tokens:check`、`api:validate`）、`publish:check --skip-build`、`types:check`、`lint`（0 error）与 prettier 全部通过。本任务无编号待验证项，无必须人工验收项。

- **修复 React 首次挂载布局 effect 中的命令式反馈调用（React，O306）**：React `FeedbackHost` 新增 `useInsertionEffect`（带 `isBrowser()` 守卫）在 mutation 阶段先于子组件 `useLayoutEffect` 调用既有 `activateFeedbackScope(document, scope)` 入栈，并在其清理函数中同步出栈；`useLayoutEffect` 继续设置 `scope.depth` 并补激活，把 cleanup 中的出栈与 O176 的 `destroyAllConfirmModals(scope)` 延后到微任务且仅在未重新 setup 时执行（重放与 depth 变化时 `deactivateRef` 已被重新写入）。不改 Core、不新增公开导出、JSX 输出不变。Chromium 149（React 19.2.7）正式 dist 实测：子组件首次 `useLayoutEffect` 调用 `confirmModal` 由基点同步拒绝 `Error: host`（队列 0、0 对话框）变为落入当前内层 Provider（单层 `depthInHook` 为 1、嵌套为 2，过微任务保持 pending、显示对话框，卸载以 `Error: cancel` 拒绝 1 次），与 Vue `onMounted` 一致；外层先挂载后内层挂载时内层子布局 effect 首次调用由落到外层（1）改为落到内层（2）（Vue 兄弟 `onMounted` 同为 2）；首次 `Message` / `notification` 由不显示变为显示，development 下 `tigercatWarnings` 为 `[]`；无 Provider 时 `missingHost` 警告（development 3 条、production 0 条）与 `confirmModal` 拒绝 `Error: host` 不变；SSR `renderToString` HTML 与基点逐字节相等（React 1,076 B、Vue 1,144 B 的 C22 样本亦逐字节相等），hydrate 0 警告 0 错误，声明式 `Modal` 行为不变。C22 探针 `behavior` 的 `duringChildHook` React 由 `[1]` 变为 `[2]`（Vue 保持 `[2]`），`hydrate` 的 `childLayoutOrMounted` React 由 `[null]` 变为 `[2]`（`errors:[]`、`sameHosts:true`、`reusedProgress:true`），其余字段前后完全一致。栈记账按 scope 引用去重，首挂、depth 变化、Strict Mode 重放、只卸载内层 Provider、从隐藏态真卸载与真卸载各路径的 `documentElement` 作用域栈长度与活动深度均无多占、少占或残留；Strict Mode 重放（子 layout setup 先于父）与 `depth` 变化不取消未决确认，只卸载内层 Provider 时内层确认以 `Error: cancel` 结算 1 次、外层确认保持 pending。已知与基线的差异：`<Activity mode="hidden">` / Suspense 隐藏不触发 insertion cleanup，基线在 layout cleanup 同步出栈，改后延到微任务出栈——隐藏后同一同步 tick 内调用 `confirmModal` / `Message` / `notification` 会落到刚隐藏的内层作用域（基线落到外层作用域或无作用域以 `Error: host` 拒绝、toast 不显示），该 `confirmModal` 在第 1 个微任务后出栈、第 2 个微任务后以 `Error: cancel` 拒绝 1 次，而同一 tick 入队的 Message / notification 保留在隐藏作用域队列中，重新显示后仍会出现；隐藏持续过微任务后、同 tick 内 hide→show 与从隐藏态卸载的读数均与基点一致。测试含实现新增 2 条与验证补 1 条栈记账与只卸载内层回归用例（共 3 条新用例，主路径 2 条在基点 worktree 失败、改后通过，无 Provider 保护用例在基点与改后均通过）。体积在 Node v25.5.0（zlib 1.2.12）下连续两次完整构建后 `pnpm size:check` 48 项全部通过且预算未调：React (full) 由基点 265,988 B 增至 266,000 B（+12 B，恰等于 266,000 B 预算，余量 0 B），Core (full) 265,704 B、Vue (full) 271,302 B、Vue / React LoadingBar 子路径 2,000 / 1,968 B 均不变。全量 10,798 例、ConfigProvider 两端 63 例、feedback 组 829 例、覆盖率四项（statements 85.96%、functions 89.57%、branches 78.19%、lines 89.16%）、special 41 例、a11y 45 例、MCP 23 例、生成物检查、`api:validate`、`publish:check --skip-build`、`types:check`、lint（0 error）与 prettier 全部通过。本任务无编号待验证项，无必须人工验收项。

- **修复命令式反馈跨入口冷启动顺序与代理加载失败恢复（双端，O305）**：生成根入口的 `Message` / `notification` / `LoadingBar` 与 `*Root` 代理改为共用包内命令桥（独立内部模块 `dist/internal/imperative-bridge.mjs`，不进 `package.json` `exports`，公开导出与类型不变），根入口命令经桥转发、代理登记后同步直达，代理登记前按 FIFO 回放，删掉根入口自己的重复 Promise 队列；代理模块加载失败时桥的 `.catch` 在 `loading === attempt` 判断下清空过期队列并复位 `loading`、重抛原错误，下一次根入口调用会重新加载执行。Chromium 149 与 Node（Happy DOM）正式 dist 实测：冷启动根 open → 子路径 clear → 子路径 open 在 preload 严格零 await 同步块下由基点两端各 0/3 通过变为全部只剩第二条、第一条 `onClose=1`（句柄仍为 `function`，LoadingBar 一次 `finish` 即 `success`、计数为 1）；preload 8 序列 × 2 端 × 3 API 共 48 格由基点 24/48 变为 48/48（同源 `r-s-r`、`s-r-s`、`r-r-s` 三种交错一并修好），dynamic 由 42/48 变为 48/48，Chromium preload/dynamic 各 48 格均由基点 24/48、33/48 变为 48/48。Node `registerHooks` 首次拒绝 `*Root.mjs` 的 `load` 后第 2 次根入口调用恢复显示（`hookHits=2`、含 `second-after-fail`），第 3–5 次正常执行，失败前的命令丢弃、子路径 import 后无回放、`unhandledRejection` 恰 1 次且原因为模拟错误；连续失败两次时第 3 次恢复、`unhandled` 为 2；失败后先 import 子路径则命令直接同步直达代理。O173 的 24 格首次 clear 新增文件数逐格不变（SSR 根/子路径与 DOM 子路径均 0 个，DOM 根均 2 个，为 `*Root.mjs` 与代理共享 chunk，不含实现 chunk），12 格 SSR `open` 与 4 组 SSR 纯 clear 和基点逐字段一致，12 条源码文本断言未删未改。验证新增 3 条 dist 子进程用例（保留原 14 例，special 由 38 例增至 41 例）。48 项体积预算在 Node v25.5.0 下全部通过、预算未调整：Core / Vue / React (full) gzip 为 265,704 / 271,302 / 265,988 B（Core 不变，Vue 较基点 +55 B、余 698 B，React 较基点 +23 B、余 12 B），Vue / React LoadingBar 子路径为 2,000 / 1,968 B（较基点 1,901 / 1,868 B 分别 +99 / +100 B；Vue 该项连续两次构建均为 2,000 / 2,000 B、余 0 B，未超预算故不调）。全量 10,795 例、覆盖率（statements 85.95%、functions 89.57%、branches 78.19%、lines 89.15%）、feedback 组 829 例、special 41 例、a11y 45 例、MCP 23 例、生成物与 API 基线检查、`api:validate`、`publish:check --skip-build`、`types:check` 与 lint（0 error）通过。本任务无编号待验证项，无必须人工验收项。

- **修复初始打开的 NumberKeyboard 在 Vue SSR hydrate 时不匹配（Vue，O299）**：`NumberKeyboard` 新增 `mounted` ref 与 `onMounted` 标记，浮层渲染的 target 在 `isHydrationMount() && !mounted.value` 时取 `null` 原地渲染以复用服务端 HTML，挂载后改走既有 `resolveAnchoredOverlayTarget` 经 Teleport 移入既定宿主；CSR 首帧 `isHydrationMount()` 为假而短路不读 `mounted`，保持直接 Teleport。Chromium 149 正式 dist 实测：根入口与 `/NumberKeyboard` 子路径 × 无 provider / `ConfigProvider` / 嵌套 `Modal`（`open` 与 `defaultOpen` 共 8 个初始打开样本）hydrate 警告由基点 **2 条降为 0**（挂 `warnHandler` 时 `warnHandler` 1 条 + `console.error` 1 条，不挂时 `console.warn` 1 条 + `console.error` 1 条，改后 `warnHandler` / `console.warn` / `console.error` 全 0，production 模式也由 1 条 `console.error` 降为 0）；16 个初始打开、内联与初始关闭样本 SSR HTML 逐字节不变。改后 `app.mount()` 同步返回时浮层原地保留且服务端 dialog 元素 `===` 原节点、所有挂载批次只存在 1 份 dialog，随后首个 post-flush 微任务（早于调用方随后排入的 `queueMicrotask` / `nextTick` 回调与 rAF）移入 `body` / `ConfigProvider` 根 / 嵌套宿主（移入时由原地副本卸载并在宿主新建，稳定后只有新副本）；三种宿主的焦点（`key:1`）、隐藏字段 `pin`（`['9']`）、FormData、按键（`5`、方向键、Escape、取消键）、滚动锁（1 或嵌套 2）与 inert 与基点一致，CSR 首帧仍直接 Teleport 且 vnode 更新序列与基点相同。跨文档（iframe 锚点到顶层宿主、iframe `ConfigProvider`）、内联、初始关闭、三种卸载次序与 O275 的 Modal/Drawer/Tour 等 13 样本 SSR/hydrate/CSR（去除时间戳）均与基点一致。既有行为未改：打开状态直接卸载子组件或整个 app 仍残留 1 个 Escape 原生 keydown 监听（`useVueEscapeKey` 清理函数未接，O034 范围外事实，与基点一致）。公开 props、类型、导出与 `.size-limit.json` 未改，公开文档无需改动；验证补 1 条回归用例（含实现新增共 2 条），在基点 worktree 均失败。独立验证实测：四份定向 spec 40 例、Modal/Drawer/Tour 137 例、`TIGER_A11Y=1` NumberKeyboard 29 例、form 组 Vue 1472 例、全量 10,792 例、special 38 例、a11y 45 例、MCP 23 例、示例站 01/02/03（0 错误）与 O033 探针通过，全量覆盖率 statements / functions / branches / lines 为 85.98% / 89.59% / 78.2% / 89.18%，生成物五项检查、`api:validate`、prettier、lint（0 error）与 `types:check` 通过。48 项体积预算全部通过（Node v25.5.0），Core / Vue / React (full) gzip 为 265,704 / 271,247 / 265,965 B（Vue 较基点增加 28 B，余量 753 B，预算未调）。本任务无编号待验证项，无必须人工验收项。

- **精简 React 命令式 Modal 确认事件（React，O178）**：`ImperativeModal` 的 `onOk` 不再构造带独立闭包标记的包装事件，直接把 Modal 内部经 `useConfirmAction` 创建并已用于 `settleDismissAction` 的 Core `DismissActionEvent` 传给 `modal.onOk` 并存回 `okResult`（内部以 `as DismissActionEvent` 处理 React 公开 `ModalProps.onOk` 只声明 `preventDefault` 的类型边界）；Vue `FeedbackHost` 仅把 `event as never` 改为 `event as DismissActionEvent`，运行时不变。Chromium 149 正式 dist 实测：命令回调收到的事件与 Modal 创建的 Core 事件严格同一（`===`）由基点的 `false`（React）变为 `true`，与 Vue 一致，每次命令确认构造的事件对象由 2 个降为 1 个、布尔取消状态由 2 份降为 1 份；事件可枚举键 `defaultPrevented,preventDefault`、属性描述符、同步与 Promise 内（含 `await` 后）异步 `preventDefault` 后 `defaultPrevented` 为 `false → true` 且对话框保持打开、调用 Promise pending，第三次不阻止关闭并 resolve `'accepted'` 的行为与 C22 `confirmBehavior` 存档及基点完全一致。五种命令式 Modal 的同步/异步 `preventDefault`、返回 `false`、Promise 拒绝、关闭并 resolve 返回值、Cancel/Escape 与 `destroyAllModals` 的 `Error: cancel`、宿主卸载未决确认恰好拒绝一次且忽略迟到 resolve、声明式 `Modal` 的 `onOk`、SSR HTML（逐字节相同）与 hydrate（0 警告/错误）在基点与改后对照一致。公开 `ModalProps.onOk` 类型与导出未变，无需修改 reference 文档；未新增测试用例，现有新增用例在基点 worktree 失败、改后通过。本地三份 spec 117 例、ConfigProvider 60 例、全量 10,790 例、special 38 例、a11y 45 例、MCP 23 例通过，覆盖率 statements / functions / branches / lines 为 85.98% / 89.59% / 78.2% / 89.18%，生成物、API 基线、exports、tokens、api:validate、lint（0 error）与 types:check 通过。48 项体积预算全部通过，Core / Vue / React (full) gzip 为 265,704 / 271,219 / 265,965 B（React 较基点 265,989 B 减少 24 B，余量 35 B，预算未调）。本任务无编号待验证项，无必须人工验收项。

- **同源 iframe 中的 LoadingBar 在目标文档创建宿主（双端，O177）**：`createImperativeHost` 的 `ensure` 创建宿主节点由全局 `document.createElement` 改为已决议目标容器的 `target.ownerDocument.createElement`。基点 `572b26e88` 的 `resolveImperativeMountTarget` 已含 O281 的 `isHTMLElement` 跨 realm 识别，`appendChild` 的 adopt 也已使宿主落在 iframe 文档（C22 存档的「主文档 1、目标 0」在基点复跑已为「主文档 0、目标 1」），但宿主由主文档创建再 adopt 时 JS 原型仍属主文档 realm。改后宿主从创建起就属于目标文档 realm：Chromium 149 正式 dist 对两端 × 根入口/子路径 × reduce/no-preference 共 8 组实测，宿主 `instanceof mainWindow.HTMLElement` 由 `true` 变为 `false`、`instanceof iframeWindow.HTMLElement` 由 `false` 变为 `true`、`Object.getPrototypeOf(el) === iframeWindow.HTMLDivElement.prototype` 由 `false` 变为 `true`；iframe `section` 作 `container` 时主文档宿主 0、iframe 内目标 section 下宿主 1，宿主与进度条 `ownerDocument` 均为 iframe 文档，样式表带入 iframe 后进度条可见（800×2），`finish` 与 `clear` 后两份文档均清零。同页切换目标旧容器无残留，同文档元素与 CSS 选择器容器、选择器匹配不到（不重挂 body）与非法选择器（回退 overlay 链）行为、容器打开期间脱离文档再挂回的行为均与基点一致；Message / notification 走 ConfigProvider 队列不受该 helper 影响，`createImperativeHost` 默认 overlay 链宿主输出与两端 SSR HTML 与基点逐字节一致。状态文案与 `aria-label` 的 locale 读取维持现状（无参 `readDocumentOwnerLocale()` 读主文档 owner locale，不按 iframe `lang` 推断），已在 LoadingBar Note 写明，并说明样式表不自动跨文档带入，同步 props/examples 参考文档与 MCP 快照。补测 2 条（加上实现原有 1 条，`imperative-host.dom.spec.ts` 共 3 条跨文档回归用例），3 条在基点均失败。本地四份 spec 28 例、Message/Notification 四份 spec 31 例、全量 10,789 例、覆盖率（statements 85.97%、functions 89.58%、branches 78.19%、lines 89.18%）、special 38 例、a11y 45 例、MCP 23 例、生成物、API 基线、exports、tokens、api:validate、lint 与 types:check 全部通过。48 项体积预算全部通过，Core / Vue / React (full) gzip 为 265,704 / 271,219 / 265,989 B（React 余量 11 B，预算未调）。本任务无编号待验证项，无必须人工验收项。

- **修复 ConfigProvider 卸载后命令式确认 Promise 悬挂（双端，O176）**：两端 `FeedbackHost` 在真正卸载时按自身 `scope` 调用 `destroyAllConfirmModals(scope)`。Vue 在 `onBeforeUnmount` 先停三个订阅、再销毁该 scope 的未决确认、最后 `deactivate`；React 在 layout cleanup 同步 `deactivate`，并在微任务中确认未重新 setup（`activeSetupRef` 为空）后才销毁，沿用 Core `settled` 守卫。React Strict Mode 模拟清理与 `depth` 依赖变化不取消确认，外层 `ConfigProvider` 的确认不受影响。Chromium 149 实测 `confirmModal` 与 info/success/warning/error 四种变体在卸载内层 Provider 后各以 `Error: cancel` 拒绝 1 次（基点永久 pending），外层确认点 OK 仍 resolve 返回值，活动深度从 2 恢复为 1，全部卸载后活动 scope 清空；延迟返回的 `onOk` 未完成时卸载同样拒绝 1 次且迟到的 resolve 不二次结算，已进入关闭过渡的点 OK 保持 resolve，普通 OK、Cancel 与显式 `destroyAllModals()` 行为不变。toast 的 `onClose` 仍由原 330 ms 定时器触发 1 次（距打开约 330–338.7 ms，与基点一致）。已知两端差别（O176 时记录，**已由 O308 修复**）：触发方式是点击 OK 后同一同步 tick 内（在 `onOk` 同步返回之后、点击收尾阶段）立即卸载内层 `ConfigProvider`（如 `click()` 后 `flushSync` 卸载内层），而不是在 `onOk` 回调内部改状态卸载——后者在 `onOk` 执行期间就排入了 Vue 的渲染 flush，早于确认续体微任务，因此 `onOk` 内卸载在 O176 时两端本就一致地以 `Error: cancel` 拒绝 1 次。在前一种触发方式且 `onOk` 同步返回时，Vue 先经 `onClose` 以返回值 resolve（与基点相同），React 基点永久 pending、O176 后以 `Error: cancel` 拒绝 1 次；自 **O308** 起 React 在该场景同样以 `onOk` 返回值 resolve 一次并出队（Vue 经 `onClose` 出队），两端外部可观察结果一致。另记录：调用方未挂 `.catch` 时卸载会产生一次 `unhandledrejection`（reason 为 `Error: cancel`），与显式 `destroyAllModals()` 一致。ConfigProvider 新增组件 Note 说明该卸载契约并同步 props/examples 参考文档与 MCP 快照；新增 5 条回归用例（实现 3 条、验证补延迟 `onOk` 2 条），在基点 `6f9fae53f` 全部失败。SSR HTML 与基点逐字节一致，hydration 0 警告。feedback 组 822 例、ConfigProvider 60 例、全量 10,786 例、special 38 例、a11y 45 例、MCP 23 例通过，覆盖率 statements / functions / branches / lines 为 85.97% / 89.58% / 78.19% / 89.18%，生成物、API 基线、exports、tokens、api:validate、lint 与 types:check 通过。48 项体积预算全部通过，Core / Vue / React (full) gzip 为 265,701 / 271,219 / 265,986 B（React 余量 14 B，预算未调）。本任务无编号待验证项，无必须人工验收项。

- **LoadingBar 减少动态效果下的失败状态（双端，O175）**：没有未结束的 `start` 时，`error` 会短暂挂入 locale 对应的 `role="status"`，不渲染进度条并按既有 0 ms 清理节拍卸载；已挂载的显式容器保持同一宿主。Chromium 149 对根/子路径、en-US/zh-CN、三轮同页交互、宿主脱离文档与同步重启/清理做了基点对照；定向 32 例、覆盖率、special 38 例、a11y 45 例、MCP 23 例、SSR 及生成物检查通过。全量共 10,781 例，仅已知 Dropdown 用例首轮间歇失败，单文件 46 例重跑通过。48 项体积预算全部通过，Core / Vue / React (full) gzip 为 265,701 / 271,209 / 265,924 B。真实读屏器的准确播报与是否重复仍待 V-C22-01 人工验收。

- **优化命令式反馈首次清理的按需加载（双端，O173）**：首次单独 `clear` 不再载入 Message、notification 与 LoadingBar 实现，SSR 根入口直接返回；已有加载 Promise 时的清理顺序、position/onClose 与 LoadingBar start 计数保持。公开 Core `clearNotifications(scope, position?)` 新增可选第二参数，省略时仍清空全部位置，传入时只清指定位置。以基点 `1a47c41f4` 和当前产物各跑 24 个独立探针，改后 SSR 根/子路径及 DOM 子路径均为 0 个新增框架文件，DOM 根仅载入 Root 代理与共享 chunk；四组打包 ESM 回归、冷启动 open/clear/open、12 个 SSR 首次 open 与 4 组 SSR clear 对照通过。全量 10,779 例、四项覆盖率、special 38 例、a11y 45 例、发布与生成物检查通过，48 项体积预算全部通过，Core / Vue / React (full) gzip 为 265,701 / 271,198 / 265,907 B。

- **修复 Vue 通知容器 outlet 生命周期（Vue，O172）**：每个声明式 NotificationContainer 在 setup 使用稳定的实例 outlet id，不再按位置共用登记；同位置多组通知均保留，换位和卸载不残留旧层，命令式 `portal:false` 路径不变。同位置双容器的 SSR 从只输出后一组改为输出两组，Chromium 149 水合无警告，两容器关闭与 action、`portal:false` 和 Provider 卸载均通过；不互斥组合的 SSR HTML 与基点逐字节一致。全量 10,779 例、四项覆盖率、special、a11y、feedback 820 例、生成物、MCP 和静态检查通过，48 项体积预算全部通过，Core / Vue / React (full) gzip 为 265,674 / 271,166 / 265,854 B，Vue 较基点增加 60 B。

- **修复 React Pagination 省略号跳页聚焦（React，O155）**：省略号按钮经点击或 Enter 聚焦同一容器的跳页输入，提交前不翻页，输入 30 并提交后仅发一次 `change(30, 10)`；双侧省略号与禁用路径均有回归用例。Chromium 149 验证根入口、子路径、Vue 对照及 List/Table 内置分页，SSR HTML 与基点逐字节一致，水合无警告且点击可聚焦。全量 10,777 例、四项覆盖率阈值、special、a11y、生成物和静态检查通过，48 项体积预算全部通过，Core / Vue / React (full) gzip 为 265,674 / 271,106 / 265,854 B，React 较基点增加 6 B。

- **Breadcrumb 折叠菜单保留名称与当前页语义（双端，O154）**：折叠项沿用原始 children/slot 和图标，显式 current 恢复 `aria-current="page"`。修复纯注释 VNode 与空 Fragment 被误判为内容的问题，两者与无内容项均保留 href 名称回退。组件 Note、props/examples 参考文档和 MCP 快照已同步。Chromium 149 验证名称、键盘、关闭回焦和显式 current 的原生链接行为，SSR 7,343 B 与基点逐字节一致，水合无警告。全量 10,775 例、四项覆盖率、special、a11y、生成物与静态检查通过，48 项体积预算全部通过，Core / Vue / React (full) gzip 为 265,674 / 271,106 / 265,848 B。真实读屏对折叠项名称与 `aria-current` 的播报等待人工验收。

- **Pagination 常规模式实时页码状态（Vue，O153）**：常规 `nav` 首位新增与 React 同口径的 `sr-only`、`aria-live="polite"` 状态，按 locale 的 `pageIndicatorText` 随当前页和总页数更新；simple 与 `hideOnSinglePage` 不新增节点，List/Table 每个分页实例各一条。组件 Note 已补充该行为，并由生成器同步 props/examples 参考文档和 MCP 快照。Chromium 149 验证默认、zh-CN、ar-SA、labels 覆盖和受控 `current`/`pageSize`，双端逐阶段文本相同；9 种 SSR/水合场景通过，根入口与子路径 SSR 一致。全量 10,770 例、覆盖率、special、a11y、MCP、生成物和静态检查通过，48 项体积全部在预算内，Core / Vue / React (full) gzip 为 265,674 / 271,050 / 265,795 B。真实读屏、真实输入法和音频按要求跳过，真实读屏播报次数与时序仍需人工验收。

- **Pagination 默认省略不再枚举隐藏页（双端，O152）**：仅在开启 `ellipsisJump` 时计算并拼接 sr-only 隐藏页，React 复用同一次 tokens，Core 以相邻比较替代全数组去重，公开数组值、顺序和独立引用不变。Node v25.5.0 arm64 同口径实测，10,000 页双边省略中位数从 9.583783 ms 降至 0.072717 ms，单边从 22.587250 ms 降至 0.068238 ms。默认关闭时两端隐藏页枚举均为 0 次，React 双省略 tokens 计算从 3 次降为 1 次。32 组 SSR HTML 与双端 Chromium 149 输出、跳页及钳制结果和基点逐字节一致。全量 10,768 例、覆盖率、special、a11y、静态、生成物与 48 项体积检查通过，Core / Vue / React (full) gzip 为 265,674 / 271,028 / 265,795 B。真实读屏、真实输入法和音频按要求跳过，仍需人工验收。
- **Tabs 忽略带 Ctrl、Alt、Meta 的导航键（双端，O151）**：带修饰键的方向键、Home、End 交给浏览器，不切换标签、移动焦点或取消默认事件；裸方向键、Home/End、环绕、manual、纵向、RTL、Delete/Backspace 和 Enter/Space 保持。组件 Note 保留完整行为说明，`activation` 紧凑行恢复原文。Chromium 149 两端三个组合 6/6 从误切拦截变为不切换不拦截，716 项 JSONL 断言及 16 项连续交互通过。全量 10,767 例、覆盖率、special、a11y、静态和生成物检查通过。Core / Vue / React (full) gzip 为 265,670 / 271,025 / 265,794 B；Vue 基点为 270,998 B，因导航键修饰键早退增加 27 B，超过原上限 25 B，仅将 Vue (full) 预算从 271 kB 上调至 272 kB，48 项通过。真实读屏、真实输入法和音频按要求跳过，仍需人工验收。
- **修复 More 选中标签后的焦点（双端，O150）**：从 More 选择有效溢出项后，标签落为当前且已显示时把焦点交给该标签，Chromium 149 页面内顺序为菜单项 → More 回焦 → 新当前 tab，选中后可直接按方向键继续操作。Escape 仍回 More，受控父层拒绝换键或目标已移除时焦点留在 More。受控异步接受时只有焦点仍在 More、body 或导航内才聚焦新标签，用户已移到导航外则丢弃请求且后续溢出变化不再抢回。React 自动激活方向键与双端关闭标签的焦点事件顺序保持基点，42 阶段双端基点对照三轮均 0 差异；More 保留时 Tab 顺序仍为标签 → More → 面板。全量 10,764 例、覆盖率、special、a11y、静态和生成物检查通过，navigation 分组首轮 O134 已知 Dropdown End 用例间歇失败，单独重跑通过。Core / Vue / React (full) gzip 为 265,670 / 270,998 / 265,774 B，48 项体积预算通过。真实读屏、真实输入法和音频按要求跳过，仍需人工验收。
- **修复 Tabs 扩宽后 More 挤占测量口导致的溢出残留（双端，O149）**：More 显示时先按扣除永久控件与间距的导航候选容量判断能否全部放下，仍溢出再按实际 scrollport 分配，并按标记定位非紧邻 More。Chromium 405 → 270 → 330 → 405 → 330 px 路径双端均为 4 → 2 → 2 → 4 → 2 项，零尺寸中间兄弟与 20 px 永久控件路径通过；Vue More 开闭态 DOM 仅新增标记，双端 SSR HTML 与基点逐字节相同。全量 10,758 例、覆盖率、special、a11y、静态和生成物检查通过，Core / Vue / React (full) gzip 为 265,670 / 270,953 / 265,694 B，48 项体积预算通过。真实读屏、真实输入法和音频按要求跳过，仍需人工验收。
- **修复 Tabs 同文本数字与字符串键的溢出身份（双端，O148）**：Core 与双端测量缓存、溢出比较及 Vue vnode 键统一保留键类型，More 与 `onChange` 还原数字或字符串原键。Chromium 150 px 容器中只显示对应活动项，另一项与带冒号、空格的第三项可从 More 访问。600 px 重排保留双端活动面板 DOM、输入值和焦点。Vue 仅在原节点仍属活动面板且焦点降为 body 时恢复，移到其他 tab、页面外按钮或主动 blur 后不抢回。相同类型重复键、纯数字与纯字符串集合、禁用项默认选择、关闭目标和 AppShell 回归通过。全量 10,754 例中 O134 已知 Dropdown End 用例首轮间歇失败，该文件 46 例单独重跑通过，其余 10,753 例通过。覆盖率、special、a11y、静态和生成物检查通过，Core / Vue / React (full) gzip 为 265,670 / 270,571 / 265,402 B，48 项体积预算通过。真实读屏、真实输入法和音频按要求跳过，仍需人工验收。
- **避免 Vue Tabs 稳定更新重复测量（Vue，O147）**：尺寸稳定的 20/100 项根 class 更新中，10 次标签 rect 读取分别由 200/1,000 降为 0；真实 resize、节点增删重排、文案与字体、活动键、轴向、指示条和无 ResizeObserver 回退保持正确，首次挂载及 SSR hydration 的溢出状态正确。连续增删重排后的观察集合与当前标签节点一致，卸载无残留。Chromium 六条动态路径各 3 次前后对照未确认稳定帧耗时收益。全量 10,751 例、覆盖率、special、a11y、静态和生成物检查通过，Core / Vue / React (full) gzip 为 265,693 / 270,435 / 265,384 B，48 项体积预算通过。真实读屏、真实输入法和音频按要求跳过，仍需人工验收。
- **修复 React 可关闭标签的嵌套交互控件（React，O145）**：标签内保留 `aria-hidden` 视觉关闭图标，独立命名关闭按钮移到 tablist 外且 `tabIndex=-1`，仅为可关闭且未禁用的标签渲染。Delete/Backspace、非活动项关闭不激活及活动项关闭后的焦点交接保持正确；指定 axe fixture 的 `nested-interactive` 违规节点从 2 个降为 0 个，Chromium 验证了自然 Tab 顺序、SSR、可编辑 Demo、纵向和溢出布局。全量 10,749 例、覆盖率、special、a11y、静态和生成物检查通过，Core / Vue / React (full) gzip 为 265,693 / 270,341 / 265,384 B，48 项体积预算通过。真实读屏、真实输入法和音频按要求跳过，仍需人工验收。

- **Breadcrumb 关闭菜单时避免重复折叠计算（双端，O144）**：第二次折叠分组推迟到菜单展开，Core 全量索引只在直接返回分支构造。100 项、`maxItems=4` 且菜单关闭时，分组调用从 2 次降为 1 次；省略 `maxItems` 时少一次 100 个索引填充。Chromium 149 对双端根入口与组件子路径各连续验证 3 轮键盘打开，96 个折叠项顺序和 Escape 回焦保持正确。全量 10,749 例、覆盖率、special、a11y、静态和生成物检查通过，Core / Vue / React (full) gzip 为 265,693 / 270,341 / 265,347 B，48 项体积预算通过。真实读屏、真实输入法和音频按要求跳过，仍需人工验收。

- **大菜单搜索复用用户展开键集合（双端，O143）**：新增搜索祖先键改为复用一次构建的用户键 ID 集合，保持混合数字/字符串键、打开顺序、重复新增项和清空搜索契约。独立 1,005 组输入输出一致，64 个不命中键的线性扫描/元素比较由 64/4,096 降为 0/0。Chromium 149 双端 500/2,000 祖先正式构建各 3 轮，DOM 与打开键事件无差异；2,000 祖先连续非空查询的 CPU 与完整帧窗口中位数降低约 36–42 ms，500 祖先与清空搜索仍由渲染主导。全量 10,747 例、覆盖率、special、a11y、静态和生成物检查通过，Core / Vue / React (full) gzip 为 265,692 / 270,325 / 265,315 B，48 项体积预算通过。真实读屏、真实输入法和音频按要求跳过，仍需人工验收。

- **修复含引号键的菜单焦点与指示条（双端，O142）**：React MenuItem 和 SubMenu 的方向键可聚焦含引号键，双端 NavigationMenu 指示条恢复定位且没有选择器异常。Chromium 149 对拍复现基线 React 两条焦点失败及双端指示条失败，修复后 10 个场景通过，LTR/RTL 几何误差小于 0.01 px，普通键对照不变。全量 10,747 例、覆盖率、special、a11y、静态和生成物检查通过。Core / Vue / React (full) gzip 为 265,677 / 270,325 / 265,315 B，48 项体积预算通过。真实读屏、真实输入法和音频按要求跳过，仍需人工验收。

- **修复 NavigationMenu 模式切换焦点（React，O140）**：同一次键盘打开切换 `mega` 时按已提交模式聚焦第一项。共享 viewport 重复切换后，即使面板 ref 为空，Escape 仍关闭面板并归还 Trigger。Chromium 四组 portal/viewport 与切换方向组合各测 3 轮，重复切换后的 Escape 3/3 归还，ref 回退与 40 ms 晚挂载各 4/4 通过。全量 10,747 例、覆盖率、special、a11y、静态和生成物检查通过。React (full) gzip 为 265,275 / 266,000 B，48 项体积预算通过。真实读屏、真实输入法和音频按要求跳过，仍需人工验收。

- **修复 Menu 与 NavigationMenu 修饰键字母导航（双端，O139）**：Ctrl、Alt、Meta 加字符不再进入 typeahead、移动焦点或取消事件，普通字符与 Shift 仍做不区分大小写的前缀匹配。Chromium 149 同一 30 样本对照中，18/18 条组合键路径由聚焦 Beta 且 `defaultPrevented=true` 恢复为保持 Alpha 且 `defaultPrevented=false`，12/12 条普通字符与 Shift 对照保持；Tree、分层 Dropdown 与模拟 AltGraph 回归通过。真实 AltGraph 键盘布局和真实输入法／dead key 按要求跳过，仍需人工验收。

- **修复 Vue Menu 受控选中更新后的重复 Tab 停靠点（Vue，O138）**：方向键、Home/End 与字母导航后保留活动项为唯一根层停靠点，受控选中键变化不再增加第二个停靠点。Chromium 149 同夹具实测，选中键改为 Gamma 后 tabindex 由 `[-1,0,0]` 恢复为 `[-1,0,-1]`，根层停靠点从 2 个降为 1 个；复入后一次 Tab 即到后置按钮，与 React 对照一致。配置式与组合 children、数字和字符串键、禁用、删除、重排、inline、popup、RTL、Escape 及 SSR 回归通过。真实读屏、真实输入法与音频按要求跳过，仍需人工验收。

- **修复同源 iframe 内 ContextMenu 跨文档定位（React、Vue，O137）**：菜单按触发节点所属文档换算到外层文档。Chromium 原探针中，两端外层 CSS 坐标均从 (400,12) 修正为 (400,36)，正式产物的 26 个无碰撞样本误差均为 0；同文档、近端 host、嵌套 iframe、滚动、缩放、碰撞避让和连续右击保持正确。真实读屏、真实输入法与音频按派工跳过，仍需人工验收。

- **菜单方向键导航跳过标签预读（双端，O135）**：Dropdown 和 ContextMenu 仅在按下可用于查找的字符键时读取菜单项文本。Chromium 实测，50 项和 500 项配置式菜单每次按下 ArrowDown 的标签读取次数分别从 50 和 500 降至 0。按层查找、未命中冒泡和选择事件顺序均保持不变。

- **配置式菜单按焦点所在层查找（双端，O134）**：用 `items` 配置的 Dropdown 和 ContextMenu 只在当前层的可用项中匹配字母，各层独立记录输入前缀。未命中的按键仍会冒泡到应用。Chromium 实测跨层跳焦从 8/8 降至 0/8，16 组父子同首字母和多层连续输入检查全部通过。

- **修复 iframe 内右键菜单关闭后的焦点归还（双端，O133）**：在同源 iframe 内右击按钮，若 ContextMenu 显示在父文档中，按 Escape 关闭后焦点会回到原按钮。Chromium 下，Vue 和 React 的根入口与组件子路径各测 3 次，成功归还焦点的次数从 0/12 增至 12/12。两级菜单首次按 Escape 返回父项，再按一次返回按钮。程序打开菜单前若焦点在父文档的输入框，关闭后仍回到该输入框。

- **ContextMenu 悬停展开后用方向键进入子菜单（Vue，O132）**：用 `items` 配置的子菜单悬停展开后，聚焦父项，按右方向键（RTL 下按左方向键）即可进入首个可用项。Chromium 双向实测从 0/6 次进入增至 6/6 次。仅在配置式子菜单展开时允许面板溢出，避免聚焦子项引起横向滚动。指针停在父项上时，反向键和 Escape 共 12 次均只关闭子层并将焦点还给父项，未再次展开。修复焦点和滚动后，Vue 全量包 gzip 从 269,972 B 增至 270,017 B（+45 B），超出原上限 17 B，仅将该项预算从 270 kB 调至 271 kB。

- **初始打开的 Dropdown 按 Escape 归还焦点（双端，O130）**：如果没有记录打开菜单的元素，在菜单内按 Escape 会将焦点还给当前可聚焦的触发器，并保持滚动位置。Chromium 实测，React 和 Vue 的 SplitButton 在根入口与组件子路径各测 3 次，真实菜单按钮获焦从 0/12 次增至 12/12 次。新增焦点归还逻辑及连接、可见性和可聚焦性检查后，React 全量包 gzip 从 264,965 B 增至 265,123 B（+158 B），超出原上限 123 B，仅将该项预算从 265 kB 调至 266 kB。

- **Drawer 随其他实例开关更新遮罩和位移（双端，O129）**：同一侧的上层抽屉打开时，下层自动向内移动，关闭时复位。Chromium 实测，React 和 Vue 各连续开关右侧抽屉 3 次，无需更新下层属性，每次都只有顶层显示遮罩，下层水平位移均为 0 → −180 → 0 px。

- **Popover 仅在打开且启用滚动关闭时监听滚动（Vue，O127）**：关闭面板或禁用 `closeOnScroll` 时移除捕获监听，重新打开并启用后仍可滚动关闭。Chromium 实测，32 个实例中仅 1 个打开且启用时，首次滚动的捕获回调从 32 次降至 1 次，关闭后再滚动 120 次的回调总数从 3,840 次降至 0 次。

- **Drawer 取消缩放和卸载后的回归测试（双端，O126）**：补充 React 和 Vue 用例，覆盖 D037 已修复的指针监听残留问题。Chromium 实测，根入口和组件子路径的抽屉从 320 px 拖到 340 px 后取消，继续移动指针时宽度保持 340 px，分隔条的 `aria-valuenow` 保持 340。再次拖动时卸载抽屉，窗口上没有残留的缩放监听器。

- **Tour 的步骤与加载错误层跟随所在文档（React，O125）**：修复同源 iframe 中的 Tour 在应用文档渲染的问题。Chromium 实测，使用和不使用 ConfigProvider 时，步骤与加载错误层共 4 种组合均在目标 iframe 内显示。通过根入口和组件子路径验证，按 Escape 的 8 次操作都只关闭一次，并将焦点还给 iframe 中的触发按钮。

- **Drawer 面板复用推开坐标（React，O124）**：同一次渲染中，横向和纵向位移共用一次层栈查询。在四层抽屉中更新底层面板时，位移计算读取栈条目的次数从 8 次减至 4 次，遮罩仍单独查询一次。

- **修复 PrintLayout 在同源 iframe 中提前打印的问题（双端，O077）**：打印副本会等启用的外链样式表加载成功或失败，跳过禁用表。Chromium 中，React 和 Vue 直接挂载、React Portal 和 Vue Teleport 四个入口的提前打印从 36/36 次降至 0/36 次。含禁用表的 36 次调用均打印一次，清理后没有残留的打印框。

- **二维码编码复用数据放置结果（双端，O075）**：React 和 Vue 生成二维码时，八种掩码共用同一份已放置的数据，每次编码的数据放置从 8 次减至 1 次。对照 525 组有效输入，4,200 个候选矩阵及其评分、最终矩阵和选中掩码均与改动前一致。

- **二维码状态切换复用 SVG 路径（双端，O074）**：React 和 Vue 在二维码内容及纠错等级不变时复用已生成的路径。Chromium 中用 80 和 500 字节的 H 级样本各切换 58 次状态，两端额外生成路径的次数均从 58 次降至 0 次。更换内容或纠错等级仍会重新绘制。

- **扩展图标按需打包（双端，O073）**：从 `@expcat/tigercat-core/icons/registry` 单独导入具名扩展图标时，打包器可移除未使用的内置注册表。用 esbuild 复打包实际发布构建，单取 `rocketIcon` 从 12,503 B 降至 527 B，gzip 从 4,458 B 降至 315 B。同时导入注册表时仍保留内置图标、别名与自定义注册行为。

- **AvatarGroup 将一层 memo 包装的 Avatar 计入 max（React，O071）**：两个 `memo(Avatar)` 在 `max={1}` 下原本会全部显示。服务端渲染和 Chromium 水合后均实测只显示一人和 `+1`。连续三次打开名单都只列出被折叠者的姓名，按 Escape 后焦点回到按钮。

- **修复 Divider 空 Fragment 的分隔线语义（React，O070）**：空 Fragment、布尔值及仅含空白的组合现在与无标签分隔线一样，作为装饰线从无障碍树中隐藏。数字 0、有效文本和元素仍可作为标签。水平和竖直共 28 组样本中，服务端渲染和 Chromium 水合后的误判均从 10 组降至 0 组。

- **修复 Alert 首绘后打开时缺失的状态区域（双端，O069）**：首屏关闭的 info、success 和 warning Alert 在首次绘制后打开时，只要有内容就会提供 `role="status"` 和 `aria-live="polite"`。在 Chromium 中，React 和 Vue 各连续打开 3 次 info Alert，DOM 和无障碍树符合预期的次数从 0/6 提升到 6/6。首屏持续可见的静态内容和空容器保持原有行为。

- **修复同源 iframe 目标的全屏切换（双端，O066）**：`FullscreenButton` 和 `useFullscreen` 按本次操作的目标所属文档判断全屏状态、监听变化并退出。Chromium 实测，目标延迟就绪且与原状态相反时，8 条路径从连续点击 3 次无效恢复为首击生效。切回默认目标后，4 条路径均能在原生退出后再次进入和退出全屏。

- **CopyButton 遵守调用方取消点击（Vue，O065）**：点击处理器同步调用 `preventDefault()` 或使用 `@click.prevent` 时，Vue 会跳过复制。Chromium 实测每次取消点击的剪贴板写入和成功事件均从 1 次降至 0 次，调用方仍只执行 1 次，与 React 一致。需要继续复制的调用方请移除取消操作。

- **FullscreenButton 遵守调用方 disabled（双端，O064）**：修复两端 FullscreenButton 用能力状态覆盖外部 disabled 的问题，支持全屏时保留调用方禁用（Vue 裸属性由运行时归一化），不支持全屏时仍强制禁用。真实 Chromium 149 中，两端外部 disabled 按钮经真实鼠标点击不派发 click、不调用 onClick、不触发 requestFullscreen，未禁用对照按钮各触发一次请求。两端新增 2 个回归用例，10,720 项单测、四项覆盖率 85.78 / 77.98 / 89.41 / 88.99、special、a11y 与生成物漂移闸通过。React (full) 两次构建实测 264,215 / 264,220 B，Vue (full) 269,215 B，Core (full) 265,601 B，48 项体积均在预算内。以前依赖禁用按钮仍响应点击的代码会观察到行为改变。真实读屏禁用态播报按用户要求跳过，等待人工验收。

- **Tree 筛选和自动展开共用匹配结果（双端，D047，破坏性变更）**：同一轮搜索的渲染匹配与展开回写复用同一次筛选。树数据、非空查询、谓词和 filterMode 不变时，仅改变展开键不再重新筛选。1,000 节点、100 px 视窗、40 px 行高样本实测，单次查询 filterFn 调用从 2,000 次降到 1,000 次，React 仅换展开键从 1,000 次降到 0 次，Vue 保持 0 次。清空查询仍恢复搜索前的展开键，受控时由父级决定是否回写，事件序列与焦点不变。filterFn 只应判断节点是否匹配，查询上报请按[迁移说明](docs/MIGRATION.md#d047-tree-筛选和自动展开共用匹配结果)移至 React onSearch、Vue update:searchValue 或程序赋值处。真实读屏、真实输入法与音频按用户要求跳过，等待人工验收。

- **TreeSelect 打开时复用同一次查询的匹配结果（双端，D026，破坏性变更）**：列表和活动项初始化共用匹配结果与自动展开路径。`filterFn` 只应判断节点是否匹配，查询副作用请按[迁移说明](docs/MIGRATION.md#d026-treeselect-打开和展开时复用查询结果)移至查询事件或外部写入处。实测 4,210 个节点时，关闭状态按 R 的过滤和自动展开各从 3 次降至 1 次，预填同一查询后点击打开无需再次过滤。展开通知、焦点和虚拟窗口保持一致。

- **TreeSelect 和 Tree 搜索时复用祖先路径（双端，O097）**：单次查询按首次深度优先匹配记录父链，保留数字与字符串键的区别、展开顺序和筛选回调。Chromium 中连续键入 R、O、W 搜索 4,210 个节点，第三次按键触发的逐键祖先查找从 4,210 次降至 0 次。TreeSelect 可见项解析耗时在 React 从 113.3 ms 降至 1.2 ms，在 Vue 从 111.3 ms 降至 1.4 ms。仅末叶命中的查询也未变慢。

- **收窄 Cascader、TreeSelect 与 Transfer 辅助导出（Core，D001.08，破坏性变更）**：Core 根入口移除 13 个辅助导出，旧具名导入将失败。请按 [C10-F08 迁移说明](docs/MIGRATION.md#d001-c10-f08-13-个-core-根导出缺少可达的仓内生产消费者) 改用 Select、Tree、Button 共享工具和应用内表达式。实测 13 项迁移保留返回值、原选项引用和滚动事件行为，Vue 与 React 的 6 项示例操作通过。仓外消费与兼容期仍需人工验收。

- **移除 Cascader 面板内不可达的搜索框（React，O102）**：搜索框仍位于触发器。根入口和 `/Cascader` 子路径的搜索、键盘选择与焦点回归均通过。正式构建后仅打包 Cascader 时，两个入口的 gzip 体积分别减少 84 B 和 92 B。

- **收窄图表、甘特图、组织图与编辑器导出（Core、Vue，D001.17，破坏性变更）**：Core 根入口移除 19 个值，Vue 根入口和 WaterfallChart 子路径移除 `VueWaterfallChartProps`。旧具名导入将失败，请按[迁移说明](docs/MIGRATION.md#d001-c26-f11-core-两个图表-helper-与-vue-waterfall-类型别名可回收)改用布局结果、`moveGanttTaskByPx`、实例 `$props` 和本地化工具栏。独立路径和日期计算需自行保留，工具栏工厂按语言生成新数组。实测 Vue 和 React 默认编辑器与甘特图拖动回写保持一致，Core 全量 gzip 从 265,779 B 降至 265,521 B。仓外消费及迁移窗口等待人工验收。

- **收窄 VirtualTable 与数据导出工具（Core，D001.16，破坏性变更）**：Core 根入口移除 22 个 VirtualTable 值及 `printExchangeTokens`、`createExportStream`，`@expcat/tigercat-core/utils/data-export` 移除 `exportData`、`DATA_EXPORT_FORMATS`。旧具名导入将失败，请按 [C25-F11 迁移说明](docs/MIGRATION.md#d001-c25-f11-core-再导出-26-个无仓内生产路径消费的回收候选) 替换。Vue 和 React 组件用法不变。开发和生产环境各 332 组迁移调用与 3.0.3 和改动前结果一致。Core 全量 gzip 从 266,597 B 降至 265,779 B。仓外消费排查与迁移等待人工验收。
- **收回 Tree、虚拟滚动与 Table 的 33 个公开导出（Core，D001.15，破坏性变更）**：Core 根移除 31 个值和 `TreeKeyboardContext` 类型，`@expcat/tigercat-core/utils/table-export` 移除 `tableExportButtonClasses`。旧具名导入将失败，请按 [Tree 与虚拟滚动](docs/MIGRATION.md#d001-c23-f16-tree-与虚拟滚动的-22-个-core-根导出)和 [Table](docs/MIGRATION.md#d001-c24-f12-十一个无仓内生产消费者的公开表格名称) 迁移。`getTreeVirtualAlignScrollTop`、`TableRowKeyCache` 与其余公开名保留。开发与生产模式各重放 716 组迁移调用，结果与 3.0.3 和改动前一致，替代类型双向等价。Core 全量 gzip 从 267,171 B 降至 266,597 B。仓外消费排查与迁移等待人工验收。
- **收回 Carousel、Marquee 与 LoadingBar、Progress、Skeleton 的 45 个 Core 根导出（Core，D001.14，破坏性变更）**：Core 根移除 45 个具名导出（C21-F09 的 Carousel 与 Marquee 24 个值加 CarouselVisibilityDocument 类型、C22-F08 的 LoadingBar、Progress 与 Skeleton 20 个值），保留名、其余子路径和 Vue、React 组件 API 不变。原有导入将失败，请按迁移说明逐项替换（[Carousel 与 Marquee](docs/MIGRATION.md#d001-c21-f09-carousel-与-marquee-的-25-个-core-根导出)、[LoadingBar、Progress 与 Skeleton](docs/MIGRATION.md#d001-c22-f08-loadingbarprogress-与-skeleton-的-20-个-core-根导出)）。44 个运行时名在基点 a60f2a544 独立检出与本对话重建的当前树上重放 260 组边界输入，取值、诊断与对象引用一致，CarouselVisibilityDocument 经双向赋值与条件类型核验同一。createInitialLoadingBarState 的返回引用语义、getLoadingBarFillClasses 的超集 class、resolveLoadingBarColor 的颜色表校验、getScrollTransform 的 translate3d 形式与负 display LTR 旧怪癖、resolveCarouselWindowTransition 的窗口过渡模型共 5 处已批准差异，迁移说明逐项注明并给出逐字还原写法。resolveCarouselTabKeyboardNavigation、getCarouselDotsOrientation、getCarouselCloneAttributes 三个零引用实现删除，10 个测试文件改为源文件直读，未新增公开兼容子路径。全量 10,713 例通过，四项覆盖率 85.66 / 77.87 / 89.26 / 88.89。Core full gzip 从 267,485 B 降至 267,171 B，Vue 和 React 体积不变（269,057 / 264,110 B），48 项预算均通过。仓外下游清单尚缺，等待人工验收。
- **收回 Collapse、Tabs、Pagination 与滚动、锚点的 13 个 Core 根导出（Core，D001.13，破坏性变更）**：Core 根移除 13 个具名值导出，保留名、其余子路径和 Vue、React 组件 API 不变。原有导入将失败，请按迁移说明逐项替换（[Collapse、Tabs 与 Pagination](docs/MIGRATION.md#d001-c19-f16-collapsetabs-与-pagination-的七个-core-根辅助函数)、[滚动与锚点](docs/MIGRATION.md#d001-c20-f09-滚动与锚点的六个-core-根辅助函数)）。13 名在基点 4eb26d29b 独立检出与本对话重建的当前树上重放 75 组边界输入，70 组取值、诊断与对象引用一致。togglePanelKey 的 accordion 多键关闭活动项分支与 formatPaginationLiveText 的 {page} 别名、重复占位、locale 分组存在差异，迁移说明给出还原旧值的应用层 workaround 与调用端逐字副本，createCollapseTransitionController 提供 3.0.3 迁入副本。formatPaginationLiveText、scrollAreaHasFocusable、resolveScrollSpySectionModel 三个零使用实现删除，10 个测试在用名改为源文件直读，未新增公开兼容子路径。全量 10,713 例通过，四项覆盖率 85.64 / 77.85 / 89.25 / 88.87。Core full gzip 从 268,236 B 降至 267,485 B，Vue 和 React 体积不变，48 项预算均通过。仓外下游清单尚缺，等待人工验收。
- **收回文件管理、上传、弹层、ContextMenu、Menu、NavigationMenu 与 typeahead 的 20 个 Core 根导出（Core，D001.12，破坏性变更）**：Core 根移除 20 个具名值导出，保留名、其余子路径和 Vue、React 组件 API 不变。原有导入将失败，请按迁移说明逐项替换（[FileManager 与 Upload](docs/MIGRATION.md#d001-c15-f07-filemanager-与-upload-的两个-core-根导出)、[弹层辅助](docs/MIGRATION.md#d001-c16-f08-五个弹层辅助-core-根导出)、[ContextMenu 定位锚点](docs/MIGRATION.md#d001-c17-f04-旧-contextmenu-定位锚点的四个-core-根导出)、[Menu 样式片段](docs/MIGRATION.md#d001-c18-f08-menu-的四个样式片段常量)、[NavigationMenu 工具](docs/MIGRATION.md#d001-c18-f09-navigationmenu-的三个-core-根工具)、[typeahead](docs/MIGRATION.md#d001-c18-f10-typeahead-的两个-core-根导出)）。18 个名字对 3.0.3 发布包与基点源码重放 74 组边界输入，取值、诊断与对象引用一致。getPopconfirmCancelButtonClasses 与 getPopconfirmOkButtonClasses 的旧字符串与 resolveButtonClasses 不同，迁移说明给出 3.0.3 的精确旧字符串。ContextMenu 两个坐标读取改为私有，NavigationMenu 两个零调用函数删除实现，仍被测试使用的名字改为源文件直读，未新增公开兼容子路径。全量 10,713 例通过，四项覆盖率 85.63 / 77.84 / 89.22 / 88.86。Core full gzip 从 268,589 B 降至 268,236 B，Vue 和 React 体积不变，48 项预算均通过。仓外下游清单尚缺，等待人工验收。
- **收回 SchemaForm 子路径与颜色、签名、图片辅助导出（Core，D001.11，破坏性变更）**：schema-form 子路径移除 3 个具名导出，Core 根移除 27 个（24 个值、3 个类型），保留名、其余子路径和 Vue、React 组件 API 不变。原有导入将失败，请按迁移说明逐项替换（[SchemaForm 子路径](docs/MIGRATION.md#d001-c12-f03-三个-schemaform-子路径导出在仓内没有调用)、[颜色、签名与图片标注工具](docs/MIGRATION.md#d001-c13-f07-四组工具有-11-个-core-根导出没有仓内生产引用)、[图片工具与类型](docs/MIGRATION.md#d001-c14-f09-图片工具与类型有-16-个-core-根导出退役候选)）。27 个值名对 3.0.3 发布包与独立重建基点各重放 94 组，另按迁移说明独立对照 45 组，取值、诊断与对象引用一致。ImageGroupProps 与 CropUploadProps 的类型定义保留在源文件，组件 props 类型改从框架子路径导入。React ImageGroup 比 Core 类型多接受回调，Vue CropUpload 用事件而不是回调字段，两处框架差异见迁移说明。Core full gzip 从 269,335 B 降至 268,589 B，Vue 和 React 体积不变，48 项预算均通过。仓外下游清单尚缺，等待人工验收。
- **收回 33 个日历、倒计时、Cron 和日期时间选择器辅助导出（Core，D001.10，破坏性变更）**：原有的 Core 根具名导入将失败，请按[迁移说明](docs/MIGRATION.md#d001-c11-f11-33-个-core-根导出的唯一直接外部消费来自测试)逐项替换。五个时区共 31,832 组对照中，30 项迁移结果一致。另 3 项有差异，Cron 默认预设值由共享数组改为每次读取生成新数组，月历缓存的清空和计数只能操作应用自己的 Map。其余根导出、子路径和 Vue、React 组件 API 不变。Core full gzip 从 270,548 B 降至 269,335 B，Vue 和 React 体积不变，48 项预算均通过。仓外下游清单尚缺，等待人工验收。
- **收回 14 个日历、日期和时间辅助导出（Core，D001.09，破坏性变更）**：旧的 Core 根具名导入将失败，请按[迁移说明](docs/MIGRATION.md#d001-c11-f09-14-个-core-根导出在仓内没有引用)改用保留的函数或应用内表达式。读取当前时间只做步长对齐，提交时会拒绝越界或禁用的时间。其余根导出、子路径和 Vue、React 组件 API 保持不变。五个时区共 4,880 组迁移对照通过。Core full gzip 从 270,936 B 降至 270,548 B，48 项体积预算均通过。仓外下游清单尚缺，等待人工验收。
- **收窄 Select、TagsInput、AutoComplete 和 Mentions 的 Core 根导出（Core，D001.07，破坏性变更）**：移除仓内无生产调用的 10 个具名导出。原有导入会失败，请按 [Select 与 TagsInput 迁移说明](docs/MIGRATION.md#d001-c08-f10-六个-core-公开-helper-在仓内无生产调用)和 [AutoComplete 与 Mentions 迁移说明](docs/MIGRATION.md#d001-c09-f11-四个-c09-core-根导出没有仓内生产调用)改用保留的根导出或应用内表达式。其余导出和全部子路径不变。对照 3.0.3、改前包和迁移写法，55 组原始输入与 24 组补充边界输入的结果全部一致。Core full gzip 从 271,015 B 降至 270,936 B，Vue 和 React full 分别保持 269,057 B 和 264,110 B，48 项预算均通过。仓外下游尚无清单，等待人工验收。
- **收窄 Core 根的容器、响应式网格、布局与数字输入辅助导出（Core，D001.06，破坏性变更）**：根入口移除 C04-F04 的容器 CSS 生成器 1 名、C04-F05 的响应式网格宽度 4 名、C05-F06 的布局辅助 3 名与 C07-F05 的 Core helper 4 名共 12 个具名导出，保留名与原出口不变，`ContainerBreakpointName`、`NumberKeyboardAction` 类型保留。`containerBreakpointCss`、`resolveActiveGridBreakpoint`、`readThemeBreakpointMap` 三名定义保留在源文件、只收回公开导出，仓内测试改源文件直读；其余 9 名无仓内生产调用的定义删除。应用可按迁移说明改用本地表达式或仍从根导出的等价入口（[容器 CSS](docs/MIGRATION.md#d001-c04-f04-容器-css-生成器)、[响应式网格宽度](docs/MIGRATION.md#d001-c04-f05-响应式网格宽度)、[布局辅助](docs/MIGRATION.md#d001-c05-f06-三个仓内无调用的布局辅助函数)、[Core helper](docs/MIGRATION.md#d001-c07-f05-四个仓内无生产调用的-core-helper)）。独立重建基点与改后根入口束逐名重放，576 组纯名比较与 8 组 readThemeBreakpointMap DOM 检查全部一致；唯一行为差异是 readThemeBreakpointMap 自定义根（含 null）需应用内读取器，因 readThemeBreakpointMinWidths 不接受根参数，已注明迁移说明。containerBreakpointCss 的迁移字面量经 prettier 重排，与旧输出仅空白格式不同、六条规则逐条相同。根出口 4173→4161，移除集合恰为获批 12 名、0 新增，真实 dist 根与 5 个代码子路径核对 12 名取不到、保留名都在。Core full gzip 从 271,411 B 降至 271,015 B，Vue、React full 体积不变（269,057 / 264,110 B），48 项体积预算均通过。仓外消费等待人工验收。
- **收窄 Core 根的表格、基础展示与水印辅助导出（Core，D001.05，破坏性变更）**：根入口移除 K10-F07 的 7 个表格与虚拟表辅助、C02-F07 的 9 个基础展示辅助与 C03-F05 的水印覆盖判定共 17 个具名导出，保留名与原出口不变，`TableVirtualStrategy`、`TableGroupBlock` 类型保留。应用可按迁移说明改用本地表达式或仍从根导出的等价入口（[表格与虚拟表](docs/MIGRATION.md#d001-k10-f07-表格与虚拟表辅助函数)、[基础展示](docs/MIGRATION.md#d001-c02-f07-基础展示辅助函数)、[水印覆盖判定](docs/MIGRATION.md#d001-c03-f05-水印覆盖判定)）。独立重建基点与改后根入口束逐名重放，118 组纯函数比较与 15 组水印用例全部一致，唯一差异是 `getVirtualTableFixedInfo` 迁到 `getFixedColumnOffsets` 后返回对象键序不同，已给保序重建表达式，重建后含键序与旧一致。Core full gzip 从 271,953 B 降至 271,411 B，Vue、React full 体积不变（269,057 / 264,110 B），48 项体积预算均通过。仓外消费等待人工验收。
- **收窄 Core 根的图表、视口与工作流导出（Core，D001.04，破坏性变更）**：根入口移除 K07-F07 的 14 个图表辅助符号、K08-F06 的 4 个视口判定值、K09-F03 的 2 个工作流值数组与 1 个步骤转调，保留名与原出口不变，`ViewportQueryOptions` 类型保留。应用可按迁移说明改用本地表达式（[图表](docs/MIGRATION.md#d001-k07-f07-图表辅助符号)、[视口](docs/MIGRATION.md#d001-k08-f06-视口判定)、[工作流](docs/MIGRATION.md#d001-k09-f03-工作流值数组与步骤转调)）。逐名重放 3.0.3、基点与改后包并经 Chromium 核对，迁移行为与旧行为一致，唯一差异是注入窗口宽度 `-Infinity` 时旧 `isMobile` 为 true、批准的有限宽度判定为 false。两个本地工作流数组与旧版值相同、对象身份不同。Core full gzip 从 272,817 B 降至 271,953 B，48 项体积预算均通过。仓外消费等待人工验收。
- **收窄 W9 表单函数导出（Core，D001.03，破坏性变更）**：根入口移除 K06-F05 的 22 个函数，保留 `formErrorSummary`、`collapsedTagSummary`、五个关联类型及全部子路径。应用可按[迁移说明](docs/MIGRATION.md#d001-k06-f05-w9-表单函数)改用本地函数，复用 `moveTransferItems` 和 `parseMentions`。逐名对照 3.0.3 和改前包，92 组输入结果一致。Core full gzip 从 273,753 B 降至 272,817 B，48 项体积预算均通过。仓外消费等待人工验收。
- **收窄 Core 根入口的焦点与浮层函数（Core，D001.02，破坏性变更）**：移除 K05-F09 的 7 个函数，保留关联类型及全部子路径。应用可改用 `focusMenuItem`、`createAriaIdScope` 和本地处理器。沿用 3.0.3 关闭顺序和指针监听范围时，请按[迁移说明](docs/MIGRATION.md#d001-k05-f09-core-根入口的七个焦点和浮层函数)保留本地 Escape 栈并只监听宿主文档。逐项对照发货包和改前包通过。Core full gzip 从 274,583 B 降至 273,753 B，48 项体积预算均通过。仓外依赖等待人工验收。
- **收窄 Core 根导出（Core，D001.01，破坏性变更）**：移除逻辑边、渲染值判定、图片地址映射、行内主题读写和按组件名选择过渡的 8 个导出。应用可改用本地表达式、CSS 变量和过渡预设。修改过渡表的调用方需共享同一份本地映射，见 [D001 迁移说明](docs/MIGRATION.md#d001-未编号的公开名)。实测 Core full gzip 从 274,988 B 降至 274,583 B，Vue、React 的 full 体积及 Core 子路径导出不变。仓外依赖等待人工验收。
- **MCP 随包快照和 Pages 镜像统一摘要清单（CLI、MCP，D064，破坏性变更）**：`version.json` 移除 `files`，读取 SHA-256 摘要请改用同目录的 `manifest.json` 中的 `files`。`version`、`commit`、`algorithm` 和原有地址不变。新版 CLI 和 MCP doctor 会校验清单，并继续比对旧版的重复摘要。随包 `version.json` 从 51,234 B 降至 66 B，404 个摘要不变，MCP 压缩包实测减少 18,498 B。见 [D064 迁移说明](docs/MIGRATION.md#d064-mcp-随包快照和-pages-镜像统一从-manifestjson-读取摘要)。
- **必填评论在收集意见后提交（Core、Vue、React，D063，破坏性变更）**：此前直接点击 Comment 会立即发出无意见的事件，「更多」也只做通用确认。现在必填时两处都先收集意见，空白会报错并保留意见框，确认后只发出一次事件，`payload.comment` 保留原文。两端 Chromium 各入口连续三次验证通过，非必填评论仍立即提交。继续使用自有表单的宿主可将该项设为 `commentRequired: false`，并按当前节点政策提交意见，见 [D063 迁移说明](docs/MIGRATION.md#d063-必填评论在提交意见后才发出动作事件)。
- **ActivityFeed 日期组首屏日界稳定（Vue/React，D062，破坏性变更）**：缺省或无效 timeZone 的首屏日期组从宿主本地日界改为稳定 UTC 分桶，挂载后缺省才改用浏览器时区，无效显式时区恒用 UTC 日期桶，带偏移 ISO、epoch 或 Date 的首屏标题不再依赖宿主。行时钟留空规则、无日期项、已有标题与组内顺序不变，Core 公开 groupActivityByDate 默认语义不变（三宿主探针输出与基点记录逐字节一致）。独立重放发货 dist，上海/UTC/纽约三宿主缺省与无效首屏标题恒为 2024-05-02（旧行为上海宿主为 2024-05-03），显式 Asia/Shanghai 恒为 2024-05-03，跨日 hydration 零不匹配，挂载后缺省切到浏览器时区；DST 春进秋退 36 组根导出与子路径三宿主一致。10,718 项单测、四项覆盖率（85.31 / 77.39 / 88.81 / 88.55）、special、a11y、生成物漂移闸与 48 项体积检查通过，Core / Vue / React (full) 独立实测 274,977 / 269,025 / 264,110 B，预算未动。需要跨服务端与浏览器稳定日期的调用方两端显式传入同一有效 IANA 时区，时间值用带偏移 ISO 或 epoch，见 [D062 迁移说明](docs/MIGRATION.md#d062-activityfeed-日期组首屏日界不再随宿主时区漂移)。
- **TaskBoard 触摸放到另一块看板时来源看板不再收卡（Vue/React/Core，D061，破坏性变更）**：触摸放下现在只在本板自己的列提交，放到另一块看板的同 id 列、嵌套看板的列或空白处不再发出移动提案并清空落点指示，板内有效移动仍提交一次。独立红检基点 d0df1de6d 上 6 项新用例失败，Chromium hasTouch 合成触摸基线/修复对照：跨板同 id 列来源板提案 1→0（基点复现 A 收 [a1,a,b,0] 一次、B 0 次），嵌套板、先经本板再空白松手、反向跨板、数字 id 跨板各 1→0，板内有效移动、滑出返回、板内数字 id 仍各 1 次且 to=2 保持数字类型，双端真实受控 TaskBoard 双板验收手势 0/1/0、受控回写正确，放下后列体滚动拦截 0/10、拖动中 10/10，D060 取消收尾无回退，公开 findColumnFromPoint、每板列 id 绑定与 HTML5 boardId/DataTransfer 校验不变。10,712 项单测、四项覆盖率（85.31 / 77.39 / 88.8 / 88.55）、special、a11y、生成物漂移闸与 48 项体积检查通过，Core / Vue / React (full) 独立实测 274,977 / 268,947 / 264,014 B（Core 基点自测 274,942 B，+35 B，余量 23 B），预算未动。真机触摸验收等待人工完成。消费方直接按事件写入，为旧行为加的松手坐标核对或跨板去重可移除，见 [D061 迁移说明](docs/MIGRATION.md#d061-触摸放到另一块看板时来源看板不再收卡)。
- **TaskBoard 触摸取消后下一次拖动不再移动上一次的卡（Core/Vue/React，D060，破坏性变更）**：被 touchcancel 取消的触摸手势此前保持拖动态，下一次成功拖动会提交上一次的卡，普通放下或取消后的列体滚动也被旧会话拦截。现在活跃手势的 touchcancel 进入既有取消收尾并撤销待执行的触摸 RAF，取消本身没有移动提案，下一次拖动由自己的源卡决定 cardId，板级滚动拦截同时要求 tracker 的 active 与 engaged，监听随 dispose 解绑，tracker 公开的结束快照与 SSR 挂载前不触 DOM 不变。独立红检基点 c019f649f 上 10 项新用例失败，双端 Chromium 合成触摸前后对照：取消后残留拖动态 1→0，第二次手势由误提交 c1 todo→todo 0 改为提交自己的 c4 doing→todo 0，列拖动与跨类型同样提交自己的源，取消后与普通放下后的列体滚动拦截各 10/10→0/10，task-board-01 示例组件双端独立挂载重放第二次拖动提交自己的卡 3，普通放下、Esc、键盘、卸载、受控与非受控、异步移动校验均通过。10,706 项单测、四项覆盖率（85.31 / 77.38 / 88.81 / 88.55）、special、a11y、生成物漂移闸与 48 项体积检查通过，Core / Vue / React (full) 独立实测 274,942 / 268,978 / 264,020 B（Core 基点自测 274,895 B，+47 B），预算未动。真机触摸验收等待人工完成。消费方按最终事件的卡 ID 与列写入，按取消结束该手势，旧的 cardId 过滤或去重补丁可移除，见 [D060 迁移说明](docs/MIGRATION.md#d060-触摸取消后下一次看板拖动不再移动上一次的卡)。
- **Area 堆叠按 String(x) 归并横坐标（Core/Vue/React，D059，破坏性变更）**：系列 lookup 改用与并集相同的 `String(x)` 键并返回真实 datum，数字 `1` 与字符串 `'1'` 同键时第二系列不再补零（独立实测 y0=2、y1=2 改为 y0=2、y1=5），保留原始 x、对象引用与系列内序号，系列内同 key 取首项、缺位补零、正负分开累加与函数签名不变。esbuild 源码探针与发货 dist 重放基点 4d493dbf4 红检，双端 Chromium 149 前后对照：第二系列 role=button 点 0→1（aria-label `Point 1: (1, 3)`），ArrowRight 从停在第一系列改为移到第二系列，onPointClick 与 tooltipFormatter 命中真实 datum（x:'1'、y:3），零带变真实带（dLength 17→19），React 与 Vue 逐字段一致，页面错误 0；同类型分类/数值、补零与正负场景前后逐值一致，Example area-chart/02 双端真实渲染 hover 命中真实值。迁移新写法 `n:1` / `s:1` 实测分成两列。10,679 项单测、四项覆盖率（85.24 / 77.35 / 88.7 / 88.47）、special、a11y、生成物漂移闸、48 项体积、847 个 Example 编译与离线发布检查通过，Core / Vue / React (full) 独立实测 274,895 / 268,978 / 264,014 B，预算未动。依赖旧零填充的调用方先清理重复键或固定旧版本，确需两列时传互异字符串，见 [D059 迁移说明](docs/MIGRATION.md#d059-area-堆叠会丢弃同值不同类型的横坐标数据)。
- **Vue DataExport 在触发时捕获导出输入（Vue，D058，破坏性变更）**：Vue 原本在首帧让步之后（内置路径在模块加载之后）读取列、数据、文件名与策略，等待期间替换的 props 会渗进进行中的导出。现在接受请求时捕获 `columns`、`dataSource`、`fileName`、`sheetName`、`cellFormatter`、`hiddenColumnKeys` 与 `customExport` 引用，与 React 的触发时闭包一致。独立重放基点 7a81b4d24 与候选的 Chromium 149 探针，等待期间替换数据与文件名，Vue 导出从替换批次（`next`、`before:next`）改为触发时批次（`report/2026`、`before:raw`），与 React 逐字段一致，markdown duringUpdate 从 `second.md` 的 `[Later](/later)` 改为 `first.md` 的 `[Docs](https://example.com/guide)`。busy 仍先显示，失败经 `@error` 报告且重试读取最新 props，并发双调用仍只处理第一笔（completion=1、anchors=1、customCalls=2）。迁移新写法先完成更新并 `await nextTick()` 再触发，导出的刷新批次与基点旧写法结果一致，React 前后不变。exportTiming 每端 3 次独立运行耗时同区间（Vue 20.3 / 19.8 / 20.7 ms，基点 22.1 / 20.7 / 22.3 ms，React 21.6 / 21.6 / 20.5 ms，基点 21.2 / 18.6 / 21.9 ms），页面错误 0，2 条新用例在基点组件上失败。10,677 项单测、四项覆盖率（85.24 / 77.35 / 88.69 / 88.47）、special、a11y、MCP、生成物与 48 项体积检查通过，Core / Vue / React (full) 为 274,888 / 268,978 / 264,020 B，Vue 较基点 −24 B，预算未动。依赖「先触发、后异步替换数据」的调用方请先完成更新并等待 nextTick() 再触发 `export(format)`，见 [D058 迁移说明](docs/MIGRATION.md#d058-导出等待首帧时-vue-会使用后来替换的导出数据)。
- **DataExport 自定义导出拒绝重复字段键（Core、Vue、React，D057，破坏性变更）**：两列共用同一 `dataKey || key` 时，`customExport` 载荷此前静默用末列格式化值覆盖先前列，导出事件照常发出且无错误提示。现在准备载荷前抛出 `Duplicate export field "v" (columns "before" and "after")" 并经现有 `onError`/`@error` 报告，`customExport`调用 0 次，status 播报 Export failed，busy 照常解锁。隐藏列与纯渲染列先剔除，仅实际导出列参与校验，单列多格式与`cellFormatter` 契约不变，内置 xlsx / CSV / Markdown 与 Table 自带 CSV 仍各自写出两列。三轮双端 Chromium 探针（每轮每端 10 场景，页面错误 0）、10,675 项单测、四项覆盖率、special、a11y、生成物与 48 项体积检查通过，Core / Vue / React (full) 为 274,888 / 269,002 / 264,020 B，与基点一致，预算未动。确实要把同一来源值导出成两列的调用方请给两列各用独立字段并从原行复制原值，见 [D057 迁移说明](docs/MIGRATION.md#d057-自定义导出在两列共用-datakey-时覆盖格式化值)。
- **DataTableWithToolbar 移除 query 控件后已提交条件停止过滤（React、Vue，D056，破坏性变更）**：本地视图此前合并全部已提交标量，移除字段或整个 `query` 后条件仍继续过滤，控件与摘要均已消失且用户无处重置。现在只按 `query.fields` 仍存在的键应用已提交标量，Chromium 实测提交 name=Ann 后移除整个 query，两端从 1 行恢复为 4 行。只移除 name 字段时 city=Bern 条件保留，同键工具栏过滤 name=Bob 恢复生效，结果从 1 行 Ann 改为 1 行 Bob。折叠保留条件与摘要，字段加回复活已提交值，remote、事件顺序、`getQueryValues` 与 draft/submit/reset 生命周期不变。三轮双端探针、10,669 项单测、四项覆盖率、special、a11y、生成物与 48 项体积检查通过，Core / Vue / React (full) 为 274,888 / 269,002 / 264,020 B，Vue 与 React 超旧限额 2 / 20 B，预算按已授权范围由 269 / 264 调至 270 / 265 kB，Core 不变。依赖旧「移除控件保留筛选」模式的调用方请把有效条件交给工具栏 `filters` 或父级数据查询，见 [D056 迁移说明](docs/MIGRATION.md#d056-datatablewithtoolbar-移除-query-控件后已提交条件停止过滤)。
- **DataTableWithToolbar 缺省分页与显式空配置一致（React、Vue，D055，破坏性变更）**：省略 `pagination` 时，以前第 2 页本地搜索后停在原页且不发回写，首次改每页条数误发翻页事件。现在与传 `{}` 一致，30 行数据第 2 页搜索后回第一页并回写一次 `{current:1,pageSize:10}`，首次 10→20 只发 size 事件，`false` 仍关闭分页，受控 `current` 与 remote 边界保持，等值新对象刷新不再触发行重排。三轮 Chromium 探针、10,665 项单测、四项覆盖率、special、a11y、生成物与 48 项体积检查通过，Core / Vue / React (full) 为 274,888 / 268,947 / 263,956 B，均在限额内。监听首个 pageSize 变化请改接 size 事件，见 [D055 迁移说明](docs/MIGRATION.md#d055-datatablewithtoolbar-省略分页配置与传空对象一致)。
- **VirtualTable 默认 overscan 从 5 改为 2（Vue，D054，破坏性变更）**：Vue 省略 `overscan` 时，视口上下各预渲染 2 行，启用列虚拟化时左右各预渲染 2 列，与 React 一致。实测 200 px 视口、40 px 行高且无分页时，首屏挂载的数据行从 10 行减至 7 行，滚到 400 px 后从 15 行减至 9 行。两端 `Table` 的默认值仍为 5。要保留原范围，请按 [D054 迁移说明](docs/MIGRATION.md#d054-vue-virtualtable-的-overscan-默认值从-5-改为-2) 显式传入 `:overscan="5"`。
- **Table 导出 CSV 时跳过无格式化器的预读（React、Vue，D053，破坏性变更）**：显示列均未设置 `cellFormatter` 时，Table 以前会先逐格读取并丢弃格式化结果，现在直接序列化导出范围内的原始记录。两端实测导出全部 1,000 行 × 40 列时，字段读取各从 80,000 次降至 40,000 次，稳定数据的 1,001 行 CSV 逐字节一致。依赖读取次数的 getter 可能改变导出值，见 [D053 迁移说明](docs/MIGRATION.md#d053-table-导出-csv-时跳过无格式化器的预读)。
- **Table 固定布局优先使用受控列宽（React、Vue、Core，D052，破坏性变更）**：开启列锁定且两列各声明 80 px 时，原先只有表头样式跟随 `columnWidths`，实际列宽一直是 80 px。现在 `<col>`、表头、表体和列窗口使用同一宽度，锁列按实际边界吸附。两端在 Chromium、Firefox 和 WebKit 中实测，首列行内宽从 200 改到 60 px，撤销后恢复 80 px，表头和表体始终对齐。保留旧宽度的两种写法见 [D052 迁移说明](docs/MIGRATION.md#d052-table-固定布局优先使用受控列宽)。
- **Table 的 CSV 格式化器只影响所在列（React、Vue，D051，破坏性变更）**：以前给一列设置 `cellFormatter` 会清空其他列的日期和对象，还会导出没有数据字段的操作列。现在按本次导出的原始记录选列，共用 `dataKey` 的列也能各自格式化。两端实测只格式化姓名时，CSV 从四列变为三列，日期和对象分别保留为 ISO 和 JSON 文本。按 [D051 迁移说明](docs/MIGRATION.md#d051-table-的-csv-格式化器只影响所在列) 显式指定旧格式后，下载文件与原四列样本逐字节一致。
- **Table 切换到卡片后按可见记录操作（React，D050，破坏性变更）**：虚拟表格滚动后切到卡片，以前会从当前页首行开始取键和源下标。现在选择和展开使用可见记录的键，点击和渲染回调使用对应的源下标，选框按页内数据行编号。调用方请移除偏移补偿。在 Chromium、Firefox 和 WebKit 中用 30 行数据滚动 400 px 后切换，首卡均为 `row-8`，选择键从 `0` 改为 `8`，选框名称从 `Select row 1` 改为 `Select row 9`，与 Vue 和表格模式一致。
- **Tree 受控拖放等父级回写后再重排（Vue，D048，破坏性变更）**：传入 `treeData` 时，Vue 以前会立即显示拖放后的顺序，即使父级拒绝移动。现在与 React 一致，先发出 `update:treeData` 和 `drop` 各一次，按父级回写的数据渲染。Chromium 实测，延迟接受、拒绝、无监听及外部覆盖时，Vue 在 24 次拖放中提前换序的次数从 24 降至 0。立即接受仍在下一帧显示新顺序，可用 `v-model:tree-data`，见 [D048 迁移说明](docs/MIGRATION.md#d048-vue-tree-受控拖放等父级回写后再重排)。
- **Tree 懒加载成功后报告完整的已加载键（Vue，D046，破坏性变更）**：`update:loadedKeys` 以前只把本次完成的键追加到父级值。现在先保留父级传入的键，再按完成顺序合并当前树已加载的键并去重，与 React 一致。Chromium 实测，`a`、`b` 分批或同批完成，父级延后只采纳第二次通知时，收到的数组从 `['b']` 变为 `['a', 'b']`。记录本次节点请用 `load(node, children)`，见 [D046 迁移说明](docs/MIGRATION.md#d046-vue-tree-每次懒加载成功都报告完整的已加载键)。
- **Pagination 改变每页条数时不再重复通知翻页（React、Vue，D045，破坏性变更）**：受控 `current` 搭配内部 `pageSize` 时，尺寸事件已报告的页码修正不再触发 `change`。Chromium 实测共 100 条、第 10 页从每页 10 条改为 20 条时，同时监听两种事件的加载函数原先收到两次 `(5, 20)`，现在只收到一次。Vue 仍发出一次 `update:current(5)`。依赖翻页事件加载新尺寸数据的调用方请参阅 [D045 迁移说明](docs/MIGRATION.md#d045-pagination-改变每页条数时不再重复通知翻页)。
- **Pagination 快速跳转默认保留输入至提交（Vue，D044，破坏性变更）**：此前 Vue 会在输入停顿后自动修正页码。现在与 React 一样，默认只在按 Enter 或失焦时限制页码并提交。在 Chromium 中用 10 页数据测试两端，输入 `99`，等待 450 ms 后仍为 `99`，给 `quickJumperValidation` 传入空对象则显示 `10`。两种情况下焦点都留在输入框，页码保持为 1，提交后才跳到第 10 页。保留旧行为的写法见 [D044 迁移说明](docs/MIGRATION.md#d044-pagination-快速跳转默认只在提交时校验)。
- **Tabs 在 More 菜单中保留标签的禁用状态（React、Vue，D043，破坏性变更）**：此前，禁用标签进入 More 后仍可被选中，并导致标签栏失去键盘入口。现在菜单仍显示该项，方向键会跳过它，点击也不会触发标签点击或切换事件。Chromium 双端各执行三次鼠标点击和三次仅有禁用项时的 Enter 操作，每端误激活和入口丢失均从 6 次降至 0 次。可用项的事件顺序和次数保持不变。需要保留选择或独立操作的调用方请参阅 [D043 迁移说明](docs/MIGRATION.md#d043-tabs-的禁用标签在-more-菜单中仍禁用)。
- **Menu 搜索立即展开命中路径（Vue，D042，破坏性变更）**：此前，父级延迟或拒绝回写 `openKeys` 时，搜索结果会藏在收起的子菜单里。现在搜索会临时展开命中路径，清空查询后按实际展开键显示。Chromium 将回写延后 160 ms，三次输入 Roles 均在回写前可见，方向键可直接进入该项。需要父级确认后才展示结果的调用方请参阅 [D042 迁移说明](docs/MIGRATION.md#d042-vue-menu-搜索时立即展开命中路径)。
- **Modal 和 Popconfirm 只允许本次打开的确认请求关闭面板（React、Vue，D041，破坏性变更）**：关闭或卸载后，旧请求结算不再触发关闭、移走焦点或解除新请求的忙碌状态。受控面板在父级实际关闭前仍接受当前确认结果。Chromium 双端四处各重开三次，误关从 12 次降为 0 次。需要记录每次请求结果的调用方请参阅 [D041 迁移说明](docs/MIGRATION.md#d041-modal-和-popconfirm-的确认只对本次打开有效)。
- **移动面板按最新跟手距离判断关闭（React，D040，破坏性变更）**：Modal 的 `mobileSheet` 模式和 Drawer 在最后一次 `touchmove` 与 `touchend` 同批时，改用本次手势最新的有效位移。Chromium 合成触摸实测，400 px 面板从 50 px 拉到 180 px 后立即松手，两个组件都从漏关变为各请求关闭一次。从 180 px 回撤到 50 px 后松手，两个组件都保持打开。35% 门槛和零位移时的松手后备规则不变。依赖关闭回调保存或跳转的调用方请参阅 [D040 迁移说明](docs/MIGRATION.md#d040-react-modal-和-drawer-按最后一次跟手距离判断是否关闭)。真机事件频率等待人工验收。
- **Upload 断点按条目、File 和分片计划隔离（Core、Vue、React，D039，破坏性变更）**：开启 `resumable` 后，重选、换成同元数据的另一个 File 或改变实际片长都会从首片开始。`resumeKey` 仍为 `name:size:lastModified`。要接续上传，请保留失败条目和原始 File 并调用 `retry`。双端实测中，8 B 文件从 2 B 改为 4 B 后完整发送两片，原计划重试只发剩余三片，成功回调、FormItem 和原生表单均保留先前的有效 URL。三种浏览器的并发上传、在途配置切换与父级拒绝回归通过。
- **ImageCropper 按显示尺寸约束受控裁剪框（Vue、React，D038，破坏性变更）**：Vue 的选区、手势起点、导出和 CropUpload 确认统一使用与 React 相同的有效框。两端加载图片或读取外部受控属性时不再回写居中框。父级拒绝更新后，宿主尺寸变化仍从当前显示框换算。在 240×180 的显示区域、最小框 65×40 下，`[170, -10, 50, 60]` 和同位置零宽框均得到 `[170, 0, 65, 60]`，800×600 原图导出 217×200 PNG。持久化坐标和图外补白的处理见 [D038 迁移说明](docs/MIGRATION.md#d038-imagecropper-按显示尺寸约束受控裁剪框)。
- **拖动结束时采用松开坐标（Core、Vue、React，D037，破坏性变更）**：Signature 追加不同的松开点，ImageCompare、ImageCropper、Modal 标题、Drawer 缩放及 ScrollArea 滑块按松开位置结算。Drag、List 和 FileManager 按松开时命中的行重排一次，松在无效目标时取消。依赖笔迹点数、更新次数或悬停行的调用方请参阅 [D037 迁移说明](docs/MIGRATION.md#d037-正常结束拖动时使用松开坐标)。Chromium 双端对照中，签名从两点变为三点，受控比较器回拉依次提议 60、50，拖过 B 在 C 松开时顺序从 BAC 变为 BCA。10,631 条单测、四项覆盖率阈值、a11y、12 条 E2E 和 48 项体积检查通过。按要求跳过真实笔，原生末点频率等待人工验收。
- **ImageAnnotation 正常松开时保留自由笔画的最后一个待处理拐点（Vue、React，D036，破坏性变更）**：松开前仍有移动点等待绘制时，先按最小点距采入同帧最后一次移动，再追加松开点。此前丢失的转角会进入变更事件、保存数据和 `minSize` 长度计算。依赖点数或路径几何的调用方请按 [D036 迁移说明](docs/MIGRATION.md#d036-imageannotation-正常结束自由笔画时保留待处理拐点) 处理完整点集。Chromium 对照中，3.0.3 与基点保存两点，候选保存三点，SVG 从一段直线变为两段，取消和失效均零新增。两端真实示例、受控回显、撤销与重做、旧记录读取、SSR、10,624 条单测、四项覆盖率阈值、special、a11y、生成物、48 项体积及离线打包检查通过。触控使用 Chromium CDP 模拟，按要求跳过真实读屏、音频、物理输入法和触屏硬件。
- **ColorPicker 取消拖动恢复已提交的颜色（Vue、React，D035，破坏性变更）**：Escape 或 `pointercancel` 现在清除颜色平面、色相和透明度色条的预览，恢复最近提交的颜色，不触发 React `onChange`、Vue `update:modelValue`、FormItem 写值或 change 校验。正常松开仍提交一次，受控接受或拒绝、非受控、空值、拖动中禁用或只读及后续键盘编辑均保持对应契约。独立重放已发布 3.0.3 的 18 个、基点的 158 个和候选的 184 个 Chromium 场景，确认旧取消会提交 `#cc2929`，候选取消保留 `#ff0000`。6 个可信取消样本由 CDP 合成触控产生，DOM 派发取消明确为 `isTrusted=false`。迁移文档的旧调用与显式确认新调用各 4 个浏览器场景、真实 Example、10,622 项单测、10,586 项覆盖率测试及四项阈值、special、a11y、MCP、生成物、示例和离线发布检查通过。Core / Vue / React (full) 为 274,711 / 268,072 / 263,073 B，仅实际超限的 Vue / React 限额按授权上调至 269 / 264 kB，调整后 48 项体积检查通过。真实读屏、音频、物理输入法和触屏硬件按要求跳过。
- **SchemaForm 只读字段跟随显示条件并跳过校验（Vue、React，D034，破坏性变更）**：此前只读文本无视 `showWhen` / `hiddenWhen`，条件必填还可能让空只读值阻止提交。现在只读字段按有效条件显示并跳过字段校验，普通可编辑字段仍按原规则校验；只读值继续驱动其他字段条件，并进入提交的 `values` 和经 `valuePath` / `mapOut` 处理的 `mapped`。需要始终显示或由宿主拒绝空值的调用方按迁移说明调整。独立重放已发布 3.0.3 与基点各 12 个 Chromium 场景确认旧行为，候选在 Chromium、Firefox、WebKit 各 12 个场景通过，覆盖嵌套路径、受控与非受控模型、外接 controller、动态只读、旧错误及异步校验失效、SSR、键盘、ARIA 和输出映射。10,620 项单测、10,584 项覆盖率测试及四项阈值、special、a11y、MCP、真实 Example、E2E、生成物、48 项体积及离线发布检查通过。Core / Vue / React (full) 为 274,711 / 267,851 / 262,997 B，无需调整预算。真实读屏、音频、物理输入法与触屏硬件按要求跳过。
- **SchemaForm 同名条件按整条替换（Vue、React，D033，破坏性变更）**：`conditions[field.name]` 现在整条替换同名 `field.condition`，FormItem 的显示、禁用、条件必填与引擎校验使用同一条有效条件。需要保留旧效果的调用方可删除冲突覆盖或将其设为原字段条件，只覆盖单个属性时先展开原条件。独立重放已发布 3.0.3 的 12 个 Chromium 场景与候选在 Chromium、Firefox、WebKit 各 12 个场景，确认 show/disable/required、空条件、动态替换与移除、改名、外接 controller、受控与非受控、异步校验失效、SSR/hydrate、标签、焦点、ARIA、事件及提交的 valid/errors/values/mapped。普通 Form 在 Form 与 FormItem 提供不同条件对象时仍走原合并路径。10,616 项单测、四项覆盖率、special、a11y、真实 Example、E2E、生成物、48 项体积及离线发布检查通过，无需调整预算。真实读屏、音频、物理输入法与触屏硬件按要求跳过。
- **CronEditor 下次运行改在挂载后计算（React、Vue，D032，破坏性变更）**：SSR 和首次 hydration 仅显示确定性的规则摘要，挂载后再按客户端本地时间追加下次运行提示，不新增 props 或 ticking。独立重放 npm 3.0.3 与基点各 84 条 Chromium 样本，各有 30 条出现 hydration 诊断，React 各有 15 次节点替换和焦点丢失；候选源码与构建产物各 84 条均为零诊断、零节点替换、零焦点丢失，Firefox 与 WebKit 的候选包各 28 条也通过。同区、双向跨时区、DST、2104 年闰日、空值和非法表达式、既有草稿、焦点与选区、隐藏表单值、本地化标签及播报区数量保持；需要 SSR 时间的调用方按迁移说明显式传入调度端时钟与时区生成的文本。三引擎真实 Example 6 条通过，`size:check` 48/48 项通过，无需调整预算。
- **TimePicker 定位后聚焦可见小时控件（Vue·React，D031，破坏性变更）**：双端打开和范围切换改为在面板可见且完成定位后，按当前布局聚焦 `Hour` 原生选择框或选中、首个可用的小时选项，不再于隐藏且未定位时尝试聚焦。缺少 `matchMedia` 时两端一致；同源 iframe 中必要时先激活目标窗口，Firefox 窄屏与桌面均可获焦，Escape 仍关闭并还焦输入框。依赖旧焦点停留位置的测试应按迁移说明改断实际小时控件。独立重放 npm 3.0.3、基点、候选包及真实 Example / Drawer，Chromium、Firefox、WebKit 包矩阵和 Firefox 500 / 1280 px、跨文档重开均通过；Firefox / WebKit 8 条与 Chromium 18 条 E2E 通过。10,612 条单测、10,576 条覆盖率测试、四项覆盖率阈值、special、a11y、MCP、生成物、Example 及离线发布检查通过。Vue / React TimePicker 净 gzip 为 7,388 / 8,343 B，仅这两项子路径预算按授权由 7 / 8 调至 8 / 9 kB，48 项体积检查通过。真实读屏、音频、物理输入法与触屏硬件按要求跳过。
- **Calendar 统一初始面板与今日标记（Vue·React，D030，破坏性变更）**：React 空面板收到有效选中日期时立即显示该月 42 格；Vue 撤下受控 `now` 或收到无效日期后重新读取客户端时钟，与 React 一致。两端只在挂载和实际时钟输入过渡读取客户端 wall clock，同一时钟快照下推进墙钟不额外读取；用户已翻走的视图保持，选中日期的年月日变化继续跟随，视图外无今日标记。固定回放须传稳定有效的 `now`，需要隐藏标记时传可见 42 格之外的有效日期。独立重放已发布包、基点、候选源码和实包的 320 个三引擎场景及 12 条 Example / Drawer 浏览器回归通过；10,612 条单测、10,576 条覆盖率测试、四项覆盖率、special、a11y、MCP、生成物、48 项体积及离线发布检查通过。
- **Calendar 跨月键盘聚焦只尝试一次（React，D029，破坏性变更）**：Calendar 和 DatePicker 内嵌的 Calendar 在目标日期禁用或缺失时结束该次聚焦，后续翻页遵循浏览器的按钮焦点行为，不再由旧请求抢回重新启用的补位日。可用目标仍正常获焦；需要后续主动聚焦的应用按迁移说明在导航及解禁状态提交后显式调用 `focus()`。独立重放正式包、基点、候选源码与构建的 516 个 Chromium、Firefox、WebKit 样本，正常方向键、Alt+PageDown、RTL、受控缺失目标、月边缘补位格和 DatePicker 均通过，面板事件、roving 停靠点和 ARIA 树保持一致。10,610 条单测、10,574 条覆盖率测试、四项覆盖率阈值、special、a11y、MCP、4 条 Example 浏览器回归、生成物、48 项体积及离线发布检查通过。
- **Calendar 日视图限制禁用日期探测范围（Vue·React，D028，破坏性变更）**：日视图渲染只为日网格中的日期检查 `disabledDate`，进入年视图时再检查各月是否有可用日期，DatePicker 的内嵌 Calendar 同步采用这一范围。仅开放 2026 年 1 月的受控 1 月 6 / 7 日切换样本中，每次更新的谓词调用由 Vue 419 → 84、React 非 StrictMode 838 → 168、React 开发版 StrictMode 1,676 → 336。显示日与月份可用性、全禁用 roving 兜底、日/年键盘切换、受控 `mode`、DatePicker 禁用包装、焦点和 ARIA 均通过双端对照，基点与候选 SSR HTML 逐端逐模式相同。10,609 条单测、四项覆盖率、special、a11y、MCP、4 条 Chromium 示例与焦点回归、生成物、48 项体积及离线发布检查通过。本轮只报告调用次数，未据此推断时延收益。
- **TreeSelect 初始打开初始化已选路径、活动项与焦点（Vue·React，D027，破坏性变更）**：Vue `defaultOpen` 和初始 `open=true` 现在补齐非受控的已选祖先、激活可见已选叶，并在可搜索时尝试聚焦输入框。受控 `expandedKeys` 保持调用方值，挂载期公开 update/model/open/expand 事件均为 0。React 第一次打开按当轮实际展开结果激活已选叶。独立重放 npm 3.0.3、基点和候选的双端各 40 个 Chromium 场景，Vue 深层 Chosen 从不可见变为可见，aria ID 与焦点生效，8 个 SSR 样本的 hydration 告警从基点全部有告警变为候选 0。受控空/完整展开、预填查询、非搜索、禁用只读、外部重开、实际 Drawer、RTL 和原生键盘通过，5 节点首次键入的过滤次数保持双端各 15。10,609 条单测、四项覆盖率、special、a11y、MCP、6 条三引擎 E2E、生成物、847 个 Example 模块、48 项体积及离线发布检查通过。Core / Vue / React (full) 为 274,628 / 267,153 / 262,313 B，均低于现有预算。真实读屏、音频、物理 IME 与触屏硬件按派工跳过。
- **Spotlight 最近命令只为归一化空查询排序（Vue·React，D025，破坏性变更）**：非空查询不再用 `recentIds` 打破同分，结果先按相关度、再按 `items` 原顺序排名，`limit` 仍在排序后执行。归一化后的空串、纯空白和组合标记查询继续按最近命令排序，受控 `query` 与 `defaultQuery` 清空后恢复该顺序。独立重放 npm 3.0.3、干净基点、正式候选和离线安装包的双端根及 `/Spotlight`，交换 `recentIds` 后非空 `limit=2` 均为 `exact, a1`，手动活动项的 aria ID 与 Enter 完整 payload 保持，`filterItem` 调用次序、快捷键优先级、D017 分组显示导航及 D018 空查询活动项更新通过。Core `orderSpotlightWithRecent` 的输入输出与基点逐值相同，迁移预排恢复旧顺序 `exact, a2, b1`。10,607 项单测、四项覆盖率、special、a11y、MCP、双端真实 Example、2 条 Spotlight E2E、生成物、48 项体积及离线发布检查通过。Core / Vue / React (full) 独立实测为 274,628 / 267,012 / 262,310 B，Vue 超旧预算 12 B，预算按授权由 267 调至 268 kB。真实读屏、音频、物理 IME 与触屏硬件按要求跳过，不改变 D017 的人工验收状态。
- **AutoComplete 与 Mentions 复用查询候选（Vue·React，D024，破坏性变更）**：列表和首个活动项使用同一次过滤结果，受控候选、高亮与弹层开闭跟随父级实际接受的查询。独立重放基点、npm 3.0.3 与候选各 180 个 Chromium 生产场景，双端根及子路径的 1,000 项非空查询谓词均由 2,000 次降为 1,000 次，Vue Mentions 仅切换 `loading` 的每个方向均由 1,000 次降为 0 次；延迟接受或拒绝在父级接受前为 0 次，接受后为 1,000 次。依赖谓词副作用的集成应改用 AutoComplete 的 React `onSearchChange` / Vue `update:searchValue` 或 Mentions 的 React `onSearch` / Vue `search`，程序传入值的测量留在设置路径。Core 两套过滤 API、旧兼容参数及 open/search 通知契约保留，Escape 后重开、组合输入、远端替换和键盘提交通过。10,605 项单测、四项覆盖率、special、a11y、MCP、48 条三浏览器 E2E、生成物、示例和离线发布检查通过。Core / Vue / React (full) 为 274,628 / 266,986 / 262,298 B，48 项体积均在预算内。本轮只证实调用次数，未采集可复现的端到端耗时、分配或帧率轨迹。
- **滚动虚拟列表时只读取窗口内的候选身份（React，D023，破坏性变更）**：AutoComplete 将候选身份遍历与窗口滚动隔离，父级渲染、候选或查询变化仍同步身份。1,000 项 Chromium 样本中，根与 `/AutoComplete` 子路径滚动到 39,000 px 的 `id` 读取均从 1,017 次、1 次全表 `map/join` 降为 17 次、0 次，可信滚轮从 3,052 降为 52；第 4 帧后再等 10 帧无追加扫描。依赖滚动发现原位 `id` 修改的集成需按迁移说明通过父级状态发布新数组和变更对象；迁移重放后活动项和 Enter 选择结果与基点一致。双端 30 组同引用变更、24 组边界及 8 组 SSR/hydrate 对照一致，7 条 E2E、10,603 项单测、四项覆盖率、special、a11y、MCP、生成物、示例和离线发布检查通过。本轮只报告操作计数，未采集可重复的端到端耗时、分配或帧率。
- **受控重开恢复虚拟列表位置（React，D022，破坏性变更）**：AutoComplete 和 Mentions 在受控关闭后重开同一搜索会话时，由 `scrollTop=0`、旧切片仍在挂载但视窗内 0 个可见候选，改为恢复保存的位置并按浏览器实际夹取结果渲染。1,000 项 md 40 px、256 px 视窗在 39,000 px 重开后恢复 Option 975–981 共 7 个可见候选，与 Vue 对照一致；关闭期间缩至 30 项时恢复为 944 px 并显示末项。保持挂载的同一列表跨虚拟化阈值、隐藏后显示及 StrictMode 重绑不写回过期位置。需要从首项开始的集成应按迁移说明重置搜索会话或用 React key 重挂载并检查焦点。独立安装包通过 144 个三引擎情形、36 个 StrictMode 情形、226 项 D021 回归和 48 条三浏览器 E2E；10,601 项单测、四项覆盖率、special、a11y、MCP、生成物、48 项体积及离线发布检查通过。React (full) 为 262,180 / 263,000 B。真实读屏播报等待人工验收，物理 IME 与触屏硬件本轮未测，D022 暂不归档。
- **AutoComplete 与 Mentions 按实际可见高度对齐（Vue·React，D021，破坏性变更）**：锚定选项列表由固定使用配置高度改为将 `listHeight` 作为上限，挂载后按真实 `clientHeight` 计算虚拟窗口及 Home、End、方向键滚动，小屏全屏使用实际可用空间。1,000 项 md 40 px、`listHeight=256` 的独立安装包实测中，桌面、`1024×225`、`390×768` 的 `clientHeight` 分别为 256、207、713/766 px，End 后活动 ID 有效且末行完整可见。已打开 resize、面板翻转、样式覆盖、默认及运行中尺寸、禁用项、小量结果、loading/empty、SSR/hydrate、根及子路径均通过。React 同任务三次 ArrowDown 的回归已修复，根及子路径均到 Option 3 并在下一次 Enter 选择 `item-3`。12 项 480 px 样本仍为非虚拟路径，不用作末项完整可见的验证。候选 226 个三引擎情形、42 条 E2E、10,601 项单测、四项覆盖率、special、a11y、MCP、生成物、48 项体积和离线发布检查通过。Core / Vue / React (full) 为 274,628 / 266,666 / 262,143 B，React 预算按已授权范围由 262 调至 263 kB。真实读屏播报等待人工验收，物理 IME 与触屏硬件本轮未测，D021 暂不归档。
- **Mentions 同次搜索异步重排保留高亮候选（Vue·React，D020，破坏性变更）**：前缀、触发位置和查询不变时，活动候选由保留数值索引改为按稳定 `id` 找回，缺省 `id` 时回退到 `value`，原项删除或禁用后取当前结果的首个可用项。重排后 Enter 从误选同位置的 Alpha 改为插入原高亮的 Beta，`select` 携带新列表候选，正文、替换范围、表单和焦点保持正确；静止指针保留高亮，实际再次移动或点击仍按指针位置选择。新查询、第二触发位置、其它前缀、关闭重开、缩扩列表、loading/empty 恢复、受控接受与拒绝、外部正文和候选同拍、异步乱序、IME、重复或空 ID、缺省 ID、虚拟列表及 AutoComplete 既有行为均通过回归。干净基点、正式候选和隔离安装包的双端根及 `/Mentions` 各通过 396 条三浏览器矩阵和 120 条独立探针，正式双端示例的 picker E2E 30/30 通过。10,601 项单测、四项覆盖率、special、a11y、MCP、生成物、48 项体积及离线 tarball / 示例 / SSR 发布检查通过。Core / Vue / React (full) 从基点的 274,628 / 265,397 / 260,674 B 变为 274,628 / 266,179 / 261,450 B，Vue 和 React 因本次身份恢复与指针处理分别增加 782 / 776 B，预算由 266 / 261 调至 267 / 262 kB。Core 未新增公开名，原 `getMentionOptionKey` 与其它公开 helper 契约不变。
- **AutoComplete 同查询异步重排保留悬停候选（Vue·React，D019，破坏性变更）**：键盘激活 Alpha 后悬停 Beta，同一查询异步交换顺序时，活动项由回落 Alpha 改为继续 Beta，Enter 从提交 `a` 改为 `b`，即使指针静止且浏览器只产生可信 enter、零 move。外部受控查询变化或回切不复用旧 hover，实际再次移动、键盘、禁用与删除回退、自由输入、受控接受与拒绝、清空、IME 模拟、关闭重开和虚拟窗口维持原策略。迁移说明已要求异步候选使用稳定唯一 id 并按 select payload 校验。干净基点、正式候选和隔离安装的双端根及 `/AutoComplete` 均通过 Chromium 重放，候选与隔离安装的三浏览器矩阵各 276/276、Chromium 补充边界各 52/52，真实 Demo 24/24。10,599 项单测、四项覆盖率、special、a11y、MCP、生成物、48 项体积及本地 tarball / 示例 / SSR 发布检查通过。Core / Vue / React (full) 独立实测为 274,628 / 265,397 / 260,674 B，只有 Vue 因本次悬停身份与查询边界处理超旧预算 397 B，预算由 265 调至 266 kB。
- **InputNumber 从有效编辑草稿步进（Vue·React，D013，破坏性变更）**：未提交 42 后按上箭头或短按加号，由按旧值提交 6 或 1 改为从 42 步进并提交 43，下箭头、减号、PageUp 和 PageDown 使用同一草稿规则。长按首步读取草稿，之后从上一轮结果继续，松开后原生 click 不重复提交。空串、单负号或解析无效的草稿沿用已提交基值，精确字符串、precision、min/max 夹取、snapToStep、未变化过滤及 Home/End 保持既有规则。自定义 `parser` 只在步进、Enter 和真正失焦时调用，聚焦、只输入、逐字输入、父级同值重渲染及派生按钮边界均不调用。自定义草稿在实际步进时检查方向边界，已提交值贴边但草稿可步进时能够提交，草稿贴边时只解析而不发变更。正式候选与离线安装包的双端根及 `/InputNumber` 四组入口各通过 146 个 Chromium 场景，覆盖受控接纳与拒绝、FormItem、回调顺序、原生表单值和 SSR。基线与候选各完成三轮真实鼠标测试，短按分别从 1 改为 43，四步长按分别从 1、2、3、4 改为 43、44、45、46。10,595 项单测、四项覆盖率、special、a11y、MCP、56 项 E2E、生成物、双端实际示例、48 项体积及本地 tarball / 示例 / SSR 发布检查通过。Core / Vue / React (full) 独立实测为 274,628 / 264,988 / 260,089 B，只有 React 超旧预算 89 B，预算由 260 调至 261 kB。MaskInput 的真实中日韩输入法选区与光标，以及 InputNumber 的真实中日韩 IME 事件轨迹等待人工验收，D013 暂不归档。
- **Spotlight 在最近命令重排后重算活动项（Vue，D018，破坏性变更）**：`recentIds` 改变实际显示顺序时，活动项由保留数值索引改为回到首个可用命令，`defaultActiveFirstItem=false` 时清除活动项；等值新数组、未知 ID、不改变视觉顺序的排名及无关更新保留原活动项和滚动。Alpha、Beta、禁用 Charlie 样本从活动 `option-1` 的 Charlie、Enter 零次改为活动 `option-0` 的 Beta、Enter 一次选择 `b`。干净基点、正式候选和隔离安装包的双端根及 `/Spotlight` 均在 Chromium 通过，覆盖受控查询、trim/filter/limit、分组、原地与同步批次、SSR、关闭重开及同索引换命令滚动。10,589 项单测、四项覆盖率、special、a11y、MCP、真实 Demo、48 项体积及本地 tarball / 示例 / SSR 发布检查通过。Core / Vue / React (full) 独立实测为 274,628 / 264,799 / 259,919 B，预算不变。
- **Spotlight 按分组显示顺序导航（Vue·React，D017，破坏性变更）**：初始活动项、方向键、Home、End、Enter、悬停和活动项滚动统一使用分组后的显示顺序，Core 的 `flatResults`、`flatIndex`、limit 截断与重复 shortcut 的排名优先级保持。同分 A/B/A 样本的 Home、两次 ArrowDown 由 A、B、A 改为 A、A、B，Enter 由选择 `a2` 改为 `b1`；迁移示例的一次 ArrowDown 由 `b1` 改为 `a2`。干净基点、正式候选与隔离安装包在双端根和 `/Spotlight` 四入口均通过 Chromium 重放，覆盖 DOM 视觉顺序、AX 树、CDP activedescendant、禁用跳过、环回、受控查询、无组、单组、指针和焦点归还。稳定活动项在等内容数组、新对象或标题刷新后保持滚动位置，真实命令替换与重新打开仍滚入视口。10,587 项单测、四项覆盖率、special、a11y、MCP、SSR、生成物、双端实际示例、48 项体积及本地 tarball / 示例 / SSR 发布检查通过。Core / Vue / React (full) 独立实测为 274,628 / 264,621 / 259,919 B，预算不变。VoiceOver 或 NVDA 的实际播报顺序、组名及组名重复次数等待人工验收，D017 暂不归档。
- **Select Core 工具将单选 null 视为空选择（Core，D016，破坏性变更）**：从 Core 根入口调用 `getSelectSelectedValues(null, false)` 和 `serializeSelectFormValues(null, false)`，旧结果 `[null]` 和 `['null']` 现均改为 `[]`。`normalizeSelectValue(null, false)` 仍返回 `null`，空串、0、字面量 `'null'`、单选数组首项和多选原引用保持；仍需旧序列化的调用方按迁移说明在应用边界显式返回 `['null']`。Vue 和 React 的具名隐藏字段实测仍把单选 `null` 与选中空串提交为 `''`，0 和字面量 `'null'` 分别提交为 `'0'` 和 `'null'`。npm 3.0.3、干净基点、正式候选及隔离安装各通过 32 个 Chromium 场景，其中 10 个为 SSR/hydrate，覆盖选中、缓存、FormItem、键盘与表单提交。10,583 项单测、四项覆盖率、special、a11y、MCP、生成物、48 项体积及本地 tarball / 示例 / SSR 发布检查通过。Core / Vue / React (full) 独立实测为 274,628 / 264,529 / 259,899 B，预算不变。仓外直接导入比例仍未知。
- **Select 字段映射保留选项 id（Core、React、Vue，D015，破坏性变更）**：`normalizeSelectOptions` 使用 `optionFields` 时由丢弃原始 id 改为保留有效叶选项的字符串 id，包括空串，自定义 `filterOption` 也会收到该字段。依赖精确对象比较、缓存键或序列化的调用方需按迁移说明剔除 id。React 和 Vue 通过非空 id 在本地筛选及远端替换后复用存续选项的 DOM 与有状态 `renderOption` / `option` slot 实例，空或缺失 id、重复 id、组容器移位及现有 key 回退不变。npm 3.0.3、干净基点、正式候选及隔离安装候选各通过 16 个 Chromium 场景，覆盖根与子路径、同值分组、FormItem、键盘、ARIA、提交及 SSR/hydration。10,582 项单测、四项覆盖率、special、a11y、MCP、生成物、48 项体积及本地 tarball / 示例 / SSR 发布检查通过。Core / Vue / React (full) 独立实测为 274,627 / 264,529 / 259,899 B，预算不变。仓外直接导入比例仍未知，不据此推断实际下游数量。
- **Vue NumberKeyboard 可从外部取消物理按键（Vue，D014，破坏性变更）**：内联和底栏的原生 `@keydown` 由组件处理后改为处理前执行，每次调用一次；`@keydown.prevent` 或 `event.preventDefault()` 现在会取消数字输入、删除、确认和方向键移焦。继续输入时移除 `.prevent`，在处理器中读取新值改用 `@update:modelValue` 的值参数。npm 3.0.3、干净基线、正式候选及隔离安装候选在 Chromium 分别通过 25 / 31 / 31 / 31 个场景，覆盖三次可信按键、数组监听器、捕获取消、冒泡、FormItem、只读禁用、两组迁移调用与 SSR；React 对照、双端 Escape、滚动锁和 O033 / O034 嵌套及跨文档回归保持。10,577 项单测、四项覆盖率、special、a11y、MCP、生成物、48 项体积及本地 tarball / 示例 / SSR 发布检查通过。Core / Vue / React (full) 为 274,610 / 264,529 / 259,899 B，预算不变。
- **Slider 接纳数字字符串初值（Vue，D012，破坏性变更）**：单值 `defaultValue` 由运行时显示为下界改为复用受控值的现有解析规则，`default-value="50"` 的初始显示与具名隐藏字段由 0 改为 50，有限小数、科学记法和进制字符串同样生效。空、纯空白、非法及非有限字符串按省略初值处理，其同值 Home 由一次更新改为零事件；`min=90`、`max=10` 时非受控空串由 10 改为 90，与省略初值和受控空值的显示一致，隐藏字段仍按绑定语义分别为 `90` 和空串。需要旧下界的调用方可显式传数值，例如 `:default-value="0"`。数值和数组行为、FormItem 优先级及重置、Core / React 公开参数和 Vue 数值更新事件保持；生成 props 文档区分 Vue 与 Core / React 类型。npm 3.0.3、独立基线、候选及真实安装包在 Chromium、Firefox、WebKit 各通过 74 个普通挂载与 74 个 SSR/hydration 样本、26 项交互，真实 Vue 生产示例的 5 组场景与 10 个滑块在三引擎通过。10,575 项单测、四项覆盖率、special、a11y、MCP、生成物检查、48 项体积及本地 tarball / 示例 / SSR 发布检查通过。Core / Vue / React (full) 独立实测为 274,610 / 264,517 / 259,899 B，预算不变。
- **解除受控绑定后沿用最后接纳的值（Vue，D011，破坏性变更）**　RadioGroup 从 `b → c → undefined` 由回到旧初值 `b` 改为保留 `c`，CheckboxGroup 从 `['b'] → ['c'] → undefined` 改为保留独立快照 `['c']`，Slider 从 `30 → 70 → undefined` 改为保留 70，范围同样保留经既有 FormItem 路径接纳并归一的最后显示值。CheckboxGroup 只在实际受控转非受控时同步 options 和插槽产生的原生 Checkbox，使 checked、ARIA、可见勾选与 FormData 一致。持续受控的同值数组重发、始终非受控、原生 reset 和事件序列保持基线，解绑不丢焦点也不新增事件。需要恢复旧种子的调用方应先显式设置旧值并等待 `nextTick()` 再解绑，或更换 `key` 重挂载。npm 3.0.3、基线、候选及真实安装包在 Chromium、Firefox、WebKit 的主矩阵、根入口与 PascalCase 子路径混用、SSR 水合、迁移和双端生产示例通过，D007–D010 回归通过，公开导出与上下文字段不变。10,573 项单测、四项覆盖率、special、a11y、MCP、本地 tarball 及四个示例 / SSR 发布检查通过。Core / Vue / React (full) 独立实测为 274,610 / 264,475 / 259,899 B，48 项均在预算内，预算不变。V-C12-03 的整表 `null` 目标语义与 V-C15-01 的 Upload 消费通知约定仍待外部确认，两项独立探索不阻塞本决策归档。
- **Slider 统一视觉位置、指针和键盘方向（Vue·React，D010，破坏性变更）**：仅由祖先 CSS 继承 RTL 时，值 30 的 thumb 中心由轨道左起 30% 改为 70%，填充由左起 0% 宽 30% 改为左起 70% 宽 30%，值 15、80 的刻度中心改到 85%、20%；对准 thumb 原位点击由请求 70 改为保留 30 且不发出值更新，ArrowRight 由 Vue 31、React 29 统一为 29，ArrowLeft 统一为 31。应用应直接绑定业务值，移除旧的 `100 - value` 传参和事件回调反转。双端单值/范围、显式 `dir`、Provider 优先级与动态切换、Portal/Teleport 实际挂载点、本地 CSS、SSR 首帧与节点复用、端点、长刻度、垂直书写、迁移示例及 D007–D009 行为在 Chromium、Firefox、WebKit 独立探针通过；旧 Core 公开类和物理偏移 helper 的值及消费几何不变。10,573 项单测、四项覆盖率、special、a11y、真实安装包浏览器探针与实际 Tailwind 构建、本地 tarball 安装及四个示例 / SSR 发布检查通过。Core / Vue / React (full) 独立实测为 274,610 / 264,361 / 259,899 B，48 项均在预算内，预算不变。V-C06-02 的代表性业务设备 trace 仍待外部输入，不阻塞本决策归档。
- **Slider 和 Rate 仅在值变化时发出变更事件（Vue，D009，破坏性变更）**：Vue Slider 在当前 30 的位置按下抬起由一次 `update:modelValue(30)` 改为零次，范围按两个端点的数值去重并在返回前清除预览；Vue Rate 在 0 按 Home 由依次一次 `update:modelValue(0)`、`change(0)` 改为两项均零次。真正变化仍各通知一次，Rate 从非零清零仍依次通知两项，原值 4.9 显示 5 时按 End 仍回写 5。依赖同值更新执行副作用的调用方应迁到 Slider `@pointerdown`、Rate `@keydown.home` 或显式保存操作。独立对照 npm 3.0.3、任务基点和候选，单值/范围、父级接受或拒绝、FormItem 通知与实际校验、键盘边界、半星、allowClear、迁移旧/新入口及双端 Slider 01/02、Rate 01/03 生产示例通过，D007 取消与 D008 按下契约保持。10,573 项单测、四项覆盖率、special、a11y、本地安装包及四个示例 / SSR 发布检查通过。Core / Vue / React (full) 独立实测为 274,610 / 264,337 / 259,886 B，48 项均在预算内，预算不变。
- **Slider 每次按下只通知一次指针回调（Vue·React，D008，破坏性变更）**：轨道及填充区域的一次 `pointerdown` 由 React `onPointerDown` / Vue `onPointerdown` 收到 `defaultPrevented` 为 `false → true` 的两次通知改为 `false` 的一次；外围空白和 thumb 始终一次，首次通知仍先于拖动预览、`user-select` 锁和指针捕获，外部 `preventDefault()`、祖先冒泡、捕获及双指行为保留。依赖旧重复调用的应用应去掉计数补偿或 `defaultPrevented` 过滤，需要两步业务处理时在同一个回调里显式依次执行。独立对照 npm 3.0.3、任务基点和候选，每份构建均通过两端真实鼠标与合成事件共 80 组矩阵，另通过事件重派、双指、禁用、readOnly、FormItem、正常拖动一次提交及迁移调用；D007 取消仍恢复原值且零提交，D009 起点旧行为仍为 Vue 同值提交一次、React 零次。10,572 项单测、四项覆盖率、special、a11y、本地安装包及四个示例 / SSR 发布检查通过。Core / Vue / React (full) 独立实测为 274,610 / 264,332 / 259,886 B，48 项均在预算内，预算不变。
- **Slider 取消拖动恢复已提交值（Vue·React，D007，破坏性变更）**：拖动中按 Escape 或收到 `pointercancel` 由提交预览改为丢弃预览、恢复当前已提交值并结束拖动，跳过 Vue `update:modelValue`、React `onChange` 和 FormItem 值更新；同一指针正常抬起与键盘提交保持原行为。依赖取消保存的应用应在正常抬起后消费原有值更新事件，或先维护选定值再经显式保存按钮提交。独立复跑 npm 3.0.3、任务基点与候选，每份构建的 36 组双端场景各执行 3 次，共 108 次结束操作及 4 个附加场景；单值 30→70 取消后两端均恢复 30 且值更新为 0 次，范围、`pushApart`、FormItem 事件顺序、受控接受或拒绝、父级拖动中写值、键盘、pointer capture 和轨道提交后取消均通过。迁移旧 / 新调用与两端 `slider-01` / `slider-02` 生产示例通过。10,570 项单测、四项覆盖率、special、a11y、本地安装包及四个示例 / SSR 发布检查通过。Core / Vue / React (full) 独立实测为 274,610 / 264,324 / 259,883 B，48 项均在预算内，预算不变。
- **Masonry 按原生条目尺寸通知合批（Vue·React，D006，破坏性变更）**：React `onLayout` 与 Vue `layout` 由每个条目各自订阅并重复全量测量，改为一个条目 ResizeObserver 的每次原生投递最多通知一次，回调收到该批最终 `MasonryLayoutDetail`，`relayout()` 仍同步测量并通知。依赖逐条次数的调用方应改读最终列高，或在应用侧观察条目并遍历 `entries`。100 / 200 项挂载在两端均由 101 / 201 个观察器（含根）、102 / 202 次事件、10,200 / 40,400 次条目 rect 降为 2 个观察器（含根）、3 次事件、300 / 600 次。200 项同批 resize 均由 200 次事件、40,000 次条目 rect 降为 1 次、200 次，React 同 key children 数组重渲染不再重建条目订阅。Vue 同 key 媒体换 DOM 时基线未跟随，新媒体 `load` / `error` 为 0 / 0、已移除媒体仍为 1，现与 React 一样为新媒体 1 / 1、旧媒体 0，有无 ResizeObserver 均成立。三轮各 120 帧的生产 Chromium 对照中，连续 50 帧同批 resize 的 p50 主线程忙时 React 17.700 → 3.498 ms、Vue 22.991 → 4.082 ms，全窗口 p50 则 React 1.159 → 1.669 ms、Vue 1.403 → 1.815 ms，逐张异步图片未测得时间收益，收益不泛化到这些窗口。最终 detail、DOM 几何和消费方摘要一致。独立复测 Core / Vue / React (full) 为 274,610 / 264,315 / 259,864 B，Masonry 子路径 Vue 1,999 / 2,000 B、React 1,977 / 2,000 B，48 项均在预算内，预算不变。
- **List 虚拟窗口限制行渲染回调（Vue·React，D005，破坏性变更）**：虚拟模式下，React 的 `renderItem` / `item` / `meta` / `actions` 回调、Vue 的同名插槽与渲染用函数式 `rowKey` 由先构造当前页全部行改为只处理虚拟窗口及 overscan 请求的行。状态写入、全量统计和预处理移到数据更新处，按实际展示统计移到行组件挂载逻辑；`grid` 与 `virtual` 同设仍由网格优先并全量渲染。生产 Chromium 对 10,000 行、80 px 视窗、20 px 行高、0 overscan 各采样 9 次，两端首次提交中每种回调均由 10,004 次降为 4 次，React 含后续渲染累计由 20,012 次降为 12 次，DOM 保持 4 行。窗口 DOM、key、sourceIndex、aria、分页、滚动、键盘、拖放和 SSR 对照通过，拖放事件里的按 key 全量查询保留。迁移旧 / 新样例、10,568 条单测、四项覆盖率、special、a11y、真实安装包与四个示例 / SSR 发布检查通过。Core (full) 274,610 B 不变，Vue (full) 264,269 → 264,267 B，React (full) 259,796 → 259,795 B，全量 Size Limit 48 项通过。发布 smoke 的 Vue Button 子路径 raw bundle 在当前与独立 `bb913fd11` 基线均为 9,382 B，原有 9,000 B 限额在 D005 前已超限；按授权仅将该限额上调至 10,000 B，其他预算与隔离断言不变。
- **Vue SSR 省略无声明的内联样式属性（Vue，O297）**：Icon、Table 及同类 Vue 渲染位置在样式为 `undefined`、空对象、空数组、全 `undefined` 声明或合法空 CSS 字符串时不再传 `style` 键，Select 与 CopyButton 显式空串各少一处空属性。93 个组件 × 3 种输入的空属性合计由 15 降为 0，补充站点由 57 降为 0；非空 CSS 的字节与声明顺序、整段空白文本及剥离空属性后的其余 HTML 均保持不变。Chromium 动态样式、属性与事件对照通过，24 个 Badge 场景 × 2 端的 AX 树和 HTML 不变。Vue (full) 264,124 → 264,269 B（+145 B，余 731 B），Core / React (full) 274,610 / 259,787 B 不变，48 项均在预算内，预算不变。
- **Badge standalone dot 的回退名称两端一致（Vue，O296）**：未命名的 standalone dot 显式传 `aria-hidden={false}` 时，Vue 徽标元素输出 locale 的 `status.badgeLabel`（默认 `notification`）作为 `aria-label`，与 React 相同；带 `aria-labelledby` 时不输出回退，带调用方 `aria-label` 时照旧。SSR 的 X4 场景两端均输出 `aria-label="notification"`。Chromium AX 树的 X4 与字符串 `false` 边界两端均为 generic「notification」，56 条记录里仅 Vue 的这两个场景相对改前变化，官方 24 场景 × 2 端与 O294 验证基线逐节点相同。Badge 的 Note 补上这条回退。Vue (full) 264,113 → 264,124 B，Vue Menu 子路径 10,514 → 10,525 B；Core / React (full) 本次独立复测为 274,610 / 259,787 B，48 项均在预算内，预算不变。
- **Vue 组件无样式时不再输出空 style 属性（Vue，O295）**：把 O294 在 Badge 里的局部判断提成包内共享的 `styleProp`，经 `mergeStyleValues` 合并样式的 95 个组件、130 处传参（含 `computed` 与局部变量的间接写法）在合并结果没有可序列化声明时不再传 `style` 键。SSR 探针覆盖 93 个组件 × 3 种输入，无样式时 `style=""` 由 107 个降为 5 个，三种输入合计由 173 个降为 15 个，剩余均来自 Icon 与 Table 内部不经 `mergeStyleValues` 的范围外写法。三种输入的非空 style 属性逐项不变，剥离空属性后 HTML 逐字节相同，总字节由 296,747 降为 295,325。Chromium AX 树 24 场景 × 2 端与基线逐节点相同。Vue (full) gzip 263,849 → 264,113 B，预算按既定口径由 264 kB 重记为 265 kB。Vue MaskInput 子路径 2,944 → 3,011 B，预算由 3 kB 重记为 4 kB。Core (full) 274,610 B 与 React (full) 259,796 B 不变，重记后 48 项均在预算内。
- **Vue Tour 不再为同次渲染出现的目标报误报警告（Vue，O293）**：开发模式下，目标由打开 Tour 的同一次更新插入，或挂载即打开且目标位于 Tour 之后时，pre 刷新解析与 ResizeObserver 首跑先按 `resolveTourTarget` 的同一口径查询选择器，命中后才调用原解析函数，误报「Tour target not found」由 1 条降为 0 条。目标确实不存在时仍由提交后的延后重试报 1 条，非法选择器的既有警告不变，字符串、`{ value }` 选择器与元素目标均通过探针。Chromium 的开发轨迹保持原滚动、取锁与关闭读数，生产三模式以及 O283 打开边界、O286 换步记录归一化后与基线完全一致。Vue (full) gzip 263,757 → 263,849 B（余 151 B），Core / React (full) 274,610 / 259,796 B 不变，48 项均在预算内，预算不变。
- **对齐 Badge 两端 SSR HTML（Vue·React，O294）**：standalone dot 只带 `aria-labelledby` 时 React 不再输出回退 `aria-label="notification"`，显式 `aria-label` 与未命名 dot 的回退保持不变。Vue Badge 的 wrapper 与徽标元素在没有可序列化样式声明时不再输出空 `style=""`，覆盖未传 `style`、`{}`、`[]`、`[{}]` 和值全为 `undefined` 的对象，非空样式照常保留。24 个官方场景两端 SSR 23 个逐项一致，余下 O16 仅差 Vue 的 `<!---->` 占位。Chromium AX 树 24 场景 × 2 端与基线逐节点相同，类名顺序和 `sr-only` 计数不变。Vue (full) 263,682 → 263,728 B（余 272 B），Core / React (full) 本次独立复测为 274,610 / 259,787 B，48 项均在预算内，预算不变。
- **省略 collapsed 的 Vue Sidebar 点击后自行折叠（Vue·React，D004，破坏性变更）**：Vue 独立 Sidebar 省略 `collapsed` 且带 `collapsible` 时，点击触发器由只发 `update:collapsed`、界面不变改为自行切换折叠并发事件，宽度、`aria-expanded`、触发器名称、`collapsedWidth="0px"` 时的 `inert` / `aria-hidden` / `tabindex`、SidebarContext 与内层 Menu 跟随状态，与 React 一致。显式传布尔值仍只发事件，受控后去掉 `collapsed` 保留最后一次受控值，`:collapsed="undefined"` 按省略处理。想保留旧事件驱动行为可显式传 `:collapsed="false"`，或由父级使用 `v-model:collapsed`。happy-dom 与三轮 Chromium 实测省略点击 240px → 64px → 240px，受控切换、0px 焦点隔离、内层 Menu、SSR 初值与 Vue hydration 通过，React 基线不变。10,539 条单测、coverage 四项阈值、special、a11y、示例与发布 smoke 通过。Core (full) 274,610 B、React (full) 259,795 B 不变，Vue (full) 263,665 → 263,710 B（+45 B，余 290 B），48 项均在预算内，预算不变。
- **命名覆盖徽标在两端统一默认对辅助技术隐藏（Vue·React，D003，破坏性变更）**：Vue 带 `aria-label` / `aria-labelledby` 的覆盖徽标（`standalone={false}`）由默认暴露改为默认 `aria-hidden="true"`，与 React 一致，名称不落到隐藏的徽标上，计数与 dot 的名称由跟在宿主之后的 sr-only 文本提供。React 的默认行为不变。要暴露徽标并使用调用方名称时显式传 `aria-hidden={false}`，显式 true / false 的既有能力保留。Chromium AX 树实测改后两端 16 个覆盖场景的名称、焦点与徽标属性一致，宿主 button 名称保持 Inbox。文档的「计数写进宿主名字」更正为计数由 sr-only 文本单独提供，宿主名称要带计数时在宿主元素上自己写 `aria-label`。Core / Vue / React (full) gzip 均为 274,610 / 263,665 / 259,795 B，48 项均在预算内，预算不变。VoiceOver / NVDA / JAWS 的实际播报、显式暴露时是否重复播报，以及仓外 Vue 命名覆盖徽标调用的迁移核对等待人工验收。
- **修复禁用树节点类名重复（Core，O277）**：`getTreeNodeClasses` 不再对禁用节点输出两次 `treeNodeDisabledClasses`，两端 Tree 每个禁用行的 class 少 30 个字符（296 → 266，双端 SSR 实测），非禁用行的类名与顺序逐项不变。Core (full) 274,637 → 274,610 B（−27 B，余 390 B），Vue (full) 263,665 B、React (full) 259,795 B 不变，48 项均在预算内，预算不变。
- **依赖字段被取代时仍通知发起字段的校验结果（Core，O276）**：`validateFieldNow` 在依赖字段因规则重新登记而被取代时只跳过该依赖，发起字段继续校验其余依赖并发出通知，公开签名与导出不变。`validateField('a')` 返回 `'A'` 不变，订阅通知由 0 次变为 1 次，通知时 `errors` 含 a 的 `'A'`，防抖 `change` 路径相同。a 有 b、d 两个依赖且 b 被取代时，d 从不校验变为校验 1 次，通知为 d 与 a 两帧各 1 次，与无取代路径中这两帧的通知一致。发起字段自己被取代、值变化使全部校验失效的行为不变。复数 `validateFields` 共享该路径，样本返回值 `false` 不变，通知由 0 次变为 1 次。Core (full) 274,623 → 274,637 B（+14 B，余 363 B），Vue (full) 263,665 B、React (full) 259,795 B 不变，48 项均在预算内，预算不变。
- **点外关闭同时监听页面里的同源 iframe（双端，O292）**：Core `createDismissLayer` 与两端浮层的点外关闭，在模块 `document`、层所在文档与各自顶层文档之外，再监听顶层文档内各同源 iframe 的文档，嵌套递归。跨源 iframe 自然跳过，层自己嵌的 iframe 不计入。公开的 `collectOverlayListenerDocuments` 新增默认关闭的可选 `options.includeFrames`，只有点外关闭调用方传入，Escape 的登记文档与层栈不变。Chromium 149 实测层在 B、指针在兄弟文档 C 按下时 `onDismiss` 0 → 1 次，两端 Dropdown 均关闭并各发一次关闭事件。A、B 上的读数、层内、`outsidePointer: false` 与全部 Escape 读数不变，O034 的 112 条跨文档 Escape 记录归一化后逐行相同。同文档的层在 B、C 上按下由 0 变 1，层内嵌同源 iframe 上的按下前后都是 0，页面错误与警告为 0。100 个额外同源 iframe 时 helper 每次约 0.07 ms。Core (full) 274,550 → 274,623 B（余 377 B），Vue (full) 263,657 → 263,665 B（余 335 B），React (full) 259,789 → 259,795 B（余 205 B），React Tree 子路径 8,959 B（余 41 B），48 项均在预算内，预算不变。
- **emits 校验器跨 realm 判断事件（Vue，O291）**：Checkbox、Radio 的 `change` 与 Link、Breadcrumb、PageHeader 的 `click` / `back` 改用跨 realm 事件判断。`Event` 在本 realm 快路径失败后按原生品牌标签识别，`MouseEvent` 沿事件自身原型链查找 `MouseEvent` 构造器，因而覆盖真实点击的 `PointerEvent`。层挂在同源 iframe 文档 B 时，Chromium 149 的开发模式「Invalid event arguments」警告由 5 条降为 0，真实鼠标与人工事件下五个事件均各触发 1 次、载荷不变，Firefox 151 与 WebKit 26.5 的 Playwright 构建也为 0。生产行为不变，SSR 4,548 B 逐字节相同。Vue (full) 263,512 → 263,657 B（+145 B，余 343 B），Core 274,550 B、React 259,789 B 不变，48 项均在预算内，预算不变。
- **FloatButtonGroup 的面板随组件所在文档挂载（双端，O290）**：两端挂载后从组件根的 `ownerDocument` 解析该文档的 ConfigProvider 根或 body；组件位于同源 iframe 文档 B 时组与面板落在 B，fixed 位置按 B 的视口计算，在 B 内按 Escape 也能关闭。Chromium 149 中跨文档组根从 A 的 body 移到 B 的 ConfigProvider 根，rect 由 A 视口的 top 780 / left 1217.08 改为 B 视口的 top 472 / left 729.08，两端读数相同，同文档位置与 `portal: false` 不变，8 个 SSR 变体逐字节相同。React 客户端 mount 时首帧沿用 SSR 内联结构，layout effect 后换成 portal，组子树在绘制前重建一次；Vue 客户端跨文档 mount 时首帧先挂模块文档，`onMounted` 后在同一任务移入组件文档，节点不重建。Vue 既有的 hydration mismatch 警告由 2 条降为 0。同文档首次打开的层父节点由 body 提前为 ConfigProvider 根，旧实现在后续同文档状态更新后也移到该处，位置不变。公开签名与导出不变。Core (full) 274,550 B 不变，Vue (full) 263,420 → 263,512 B（余 488 B），React (full) 259,739 → 259,789 B（余 211 B），React Tree 子路径 8,959 B（余 41 B），48 项均在预算内，预算不变。
- **跨 realm 判断认出被采纳进本文档的节点（双端，O289）**：Core 的 `isHTMLElement` 与 Core、Vue、React 私有的 `node-realm.ts` 在本 realm 的 `instanceof` 不成立时改按节点自身的 `nodeType`、`ownerDocument`、`namespaceURI` 识别，不再回退到 `ownerDocument.defaultView` 上的构造器；公开签名与导出不变。两端 FloatButtonGroup 的 `handleActionClick` 改用该判断，点在另一份文档创建、被采纳进面板的按钮时面板按 `closeOnAction` 关闭。Chromium 40 个跨文档样本里与同文档一致的从 39 个到 40 个，只有 Vue FloatButton 的 `panelOpenAfterAction` 从 true 变为 false，其余 39 个读数不变；React 与 Vue 的补充采纳节点探针均通过，页面错误与警告为 0。两处类型约定之外的输入识别随之放宽：普通对象 `{ nodeType: 1, ownerDocument: document }` 现在被私有的 `isNodeOfAnyRealm` / `isElementOfAnyRealm` 认成节点 / 元素，但因没有 `namespaceURI`，`isHTMLElement` 仍为 false；同 realm 里被手动改过原型链的 SVG 命名空间元素，`isSVGElementOfAnyRealm` 现在返回 true。真实 DOM 输入到不了这两处。Core (full) 274,510 → 274,550 B（余 450 B），Vue (full) 263,378 → 263,420 B（余 580 B），React (full) 259,707 → 259,739 B（余 261 B），React Tree 子路径 8,929 → 8,959 B（余 41 B），48 项均在预算内，预算不变。
- **Vue Tour 的目标与 Tour 同次渲染出现时也滚入视区（Vue，O288）**：目标由打开 Tour 的同一次状态变化产生时，pre 刷新解析不到字符串目标会在本次渲染提交后再解析一次，依次滚入目标、取得滚动锁并激活焦点范围；pre 阶段已经解析到目标的路径不变。Chromium 中统一目标高度后，同次渲染路径由不滚入、锁在 y=240、目标顶距 1181 变为滚入、锁在 y=639、目标顶距 782，关闭依次 `scrollTo(0,639)`、`scrollTo(0,240)`，与 React 相同；嵌套、换步和其余打开路径读数不变。挂载即 `open: true` 且目标位于 Tour 之后的路径也改为挂载后滚入并在 y=620 取锁，与 React 一致；目标始终不存在时仍不滚入，取锁从 pre 刷新延后到提交后约 4–5 ms，状态与关闭读数不变。SSR 字节不变，hydrate 无不匹配警告。Core (full) 274,510 B 与 React (full) 259,707 B 不变，Vue (full) gzip 263,358 → 263,378 B（余 622 B），48 项均在预算内。
- **Tour 嵌套在已锁定层下打开时不再把页面回到顶部（双端，O287）**：Tour 打开时调用 Core 既有的 `getBodyScrollLockCount()`，若文档已由别的层持有滚动锁，就不记打开前位置，关闭时也不还原，由最外层的锁归还位置。Chromium 中外层 Modal 先开、内层 Tour 后开，外层先关、内层后关，内层关闭由依次 `scrollTo(0,240)`、`scrollTo(0,0)` 且终态 y=0 改为只有锁的 `scrollTo(0,240)`，终态 y=240，两端相同。只关内层仍不还原。Modal、Drawer、ColorPicker 的锁与还原读数不变。本项不涵盖 Tour 在外层或 Tour 套 Tour 的顺序。Core (full) 274,510 B 不变，Vue (full) gzip 263,335 → 263,358 B（余 642 B），React (full) 259,692 → 259,707 B（余 293 B），48 项均在预算内。
- **Tour 换步时把视区外的目标滚入视区（双端，O286）**：Core 新增 `isTourTargetInViewport`，两端 Tour 在换步目标位于视区外时同步释放滚动锁、滚入目标后重取，重取不改 Tour 记下的打开前位置；目标已在视区内或只被完全位于视区内的嵌套裁剪容器遮住时不动锁。释放锁会多一次空操作的 `scrollTo(0, <取锁时的位置>)`，Chromium 三轮页内计时与 rAF 采样均未出现解锁中间帧，React StrictMode 读数相同。`steps-after-scroll` 中第二步目标距视口顶由 1620 变为 782 px，关闭时依次 `scrollTo [0,859]`、`[0,240]`，终态回到打开前的 y=240，两端相同；嵌套容器、连续开关、报错层、Modal、Drawer、ColorPicker 与跨文档读数不变，页面错误与警告为 0。Core (full) 274,349 → 274,510 B（余 490 B），Vue (full) 263,244 → 263,335 B（余 665 B），React (full) 259,590 → 259,692 B（余 308 B），48 项均在预算内，预算不变。
- **dismiss layer 的点外关闭同时监听应用文档与顶层文档（Core，O285）**：`createDismissLayer` 在默认 `outsidePointer` 下，把 `pointerdown` 监听文档从层所在文档改为 `collectOverlayListenerDocuments([element])` 的结果，即模块 `document`、层所在文档与它们各自的顶层文档，与两端浮层的点外关闭同口径。`keydown` 与层栈仍只在层所在文档。Chromium 149 实测层挂在同源 iframe 文档 B、指针在应用文档 A 按下时 `onDismiss` 0 → 1 次，B 层内 0、B 层外 1，同文档对照、`outsidePointer: false` 与 Escape 读数不变，O034 的 112 条跨文档 Escape 记录前后逐字相同。兄弟 iframe 文档 C 的纳入见 O292。页面错误与警告为 0。Core (full) 274,321 → 274,349 B（余 651 B），Vue (full) 263,244 B、React (full) 259,590 B 不变，48 项均在预算内，预算不变。
- **组件按节点所在文档识别跨文档节点（双端，O284）**：React 23 个文件与 Vue 14 个文件中能收到另一份文档节点的 `instanceof Element/Node/HTMLElement/SVGElement` 改用 Core 已公开的 `isHTMLElement` 或包内私有的 `node-realm.ts`，后者与 Core 私有模块一样回退到节点所在窗口的构造器，不经 barrel 导出，公开签名、导出、props、事件与默认值不变。层挂在同源 iframe 文档时，图表与 Gantt 的键盘聚焦和指针拖动、焦点进出、列表与表头点击、typeahead、滚动到标记及图表导出等行为与同文档一致。Chromium 40 个跨文档样本中改后 39 个与同文档一致、33 个改前改后不同，唯一不一致的是未改的 Vue FloatButton 采纳节点场景；同文档前后读数不变，页面错误与警告为 0，Firefox 151 与 WebKit 26.5 的汇总结论相同。Vue 3.5.39 用模块所在 realm 的 `document` 创建节点，因此模板监听的 `event.currentTarget`、ref 回调与按库自有属性查询得到的节点保留原判断，共 50 行；React FloatButton 的 1 行也因面板文档与采纳节点边界保留。Core (full) 274,321 B 不变，Vue (full) 263,146 → 263,244 B（余 756 B），React (full) 259,522 → 259,590 B（余 410 B），React Tree 子路径 8,929 B（余 71 B），48 项均在预算内，预算不变。
- **Vue Tour 打开时滚入目标并在关闭后还原窗口位置（Vue，O283）**：打开时先在滚动锁生效前把视区外目标滚入视区并记下打开前的位置，关闭时在锁释放后回到该位置，与 React 对齐。Chromium 中页面从 y=240 打开，四个 Tour 场景的目标距视口顶均由 1199 变为 782 px，关闭后均回到 240，与 React 逐项相同；换步、报错层、连续开关及其他滚动锁调用方保持既有行为。Vue (full) gzip 262,994 → 263,146 B（+152 B），增量来自打开前滚入与关闭还原接线，预算按口径由 263 kB 重记为 264 kB。
- **跨文档层里的节点判断按节点所在的文档识别（Core，O282）**：`isNode`、`isNodeOfAnyRealm` 与 `isElementOfAnyRealm` 以原名挪到私有模块 `node-realm.ts`，新增私有 `isSVGElementOfAnyRealm`，均不经 barrel 导出，公开签名、导出与 API 基线不变。层挂在同源 iframe 文档时，Tabs 的滑动守卫、Modal 的拖动与滑动关闭把手、toast 面事件、dismiss layer 的指针在外判断，以及 Carousel、Chart、ImageCompare、ImageAnnotation、ImagePreview、Marquee、TaskBoard、Table、Upload、Tour 与浮层定位里的同类判断，对另一份文档创建的节点与同文档读数一致。Chromium 取证：React Tabs 经 Portal 挂在 iframe 文档、标签页内的嵌套滚动容器上横向滑动时守卫 false → true，激活标签从切换变为保持且 `onChange` 不发；React 可拖动 Modal 在该文档里拖标题的 transform 从空变为 `translate(60px, 30px)`；26 项 Core 函数读数改前 24 项 A≠B、改后全部 A=B，同文档对照与 Vue Teleport 对照不变，页面错误与警告为 0。`isSwipeBlockedByNestedScroll` 仍用本 realm 的全局 `getComputedStyle`，Chromium 对另一份文档的容器读到 `overflowX: auto`，与 `ownerDocument.defaultView` 的读数一致。Core (full) 274,338 → 274,321 B，Vue (full) 262,994 B、React (full) 259,522 B 不变，48 项均在预算内，预算不变。
- **层关闭后恢复打开前的滚动位置（双端，O280）**：React 带滚动锁的 Modal、Drawer、Tour、ImagePreview、NumberKeyboard 关闭时先在文档仍锁着时回焦，再释放滚动锁并还原位置，避免视区外触发元素在回焦时把文档滚走。React Tour 打开时仍把视区外目标滚入视区，正常关闭后回到打开前的位置；两端 ColorPicker 经 Escape 或外点关闭时的延时回焦改用 `preventScroll`，不再把文档滚到触发器。Chromium 中页面从 y=240 打开再关闭，四个 Tour 场景在两端均回到 240，React 打开后目标距视口顶 782 px；Modal、Drawer、条件卸载的 Modal 同样回到 240，跨文档 ColorPicker 的应用文档 / iframe 分别回到 240 / 100，嵌套只关内层时锁 2→1、无滚动还原且焦点不离开外层。React 锁的卸载释放移到 passive 清理，DefaultLane 下本次比下一帧回调晚约 0.5 ms，此时层已卸载、文档仍短暂锁定。已知限制是条件渲染卸载的 React Tour 仍停在目标滚入后的位置，与改动前相同；Core 的延时补焦仍在锁释放后，若其他代码在此期间抢走焦点仍可能滚动。更正 O033 对旧读数 1965 的归因：它是 Tour 打开时自行滚到页尾目标的位置，并非延时回焦。Tour 文档同步更正双端打开与换步时的滚动行为。Core (full) 274,338 B，React (full) 259,410 → 259,522 B，Vue (full) 本次实测 262,967 B，48 项均在预算内，预算不变。
- **跨文档层按元素所属文档识别禁用 fieldset 与焦点目标（Core，O281）**：层挂在同源 iframe 文档时，该文档创建的 `fieldset disabled` 包着的控件不再进入焦点循环。Chromium 中 `getFocusableElements` 对 iframe 文档创建的 input 与 disabled fieldset 内 input 的读数由 2 修正为 1，React Modal 的层内可聚焦项由 3 修正为 2 并在 input 与 button 间回绕，Vue Modal 的 Shift+Tab 不再逃出层，两端同文档对照读数不变。其余五处跨文档行为变化为：（1）`resolveImperativeMountTarget` 按传入的另一份文档的 `container` 元素挂载，不再落回应用文档的 body，影响命令式 API 与 LoadingBar。（2）公开导出 `setBackgroundInert` 能识别另一份文档创建的元素并标记 inert 兄弟，库内仍无调用方。（3）`commitFocusedFormControl` 会在另一份文档的 Form 提交前让已聚焦控件失焦。（4）`captureRegionFocus` 与 `restoreRegionFocus` 让区域 Loading 记住并还原另一份文档里的焦点。（5）`focusAfterElement` 让 Alert 关闭后的焦点移到层内下一个可聚焦项。同文档的 disabled fieldset、inert 与 aria-hidden 排除及上述行为的同文档读数不变。Core (full) gzip 274,346 → 274,338 B，Vue (full) 262,986 B 与 React (full) 259,410 B 不变，48 项预算均通过。
- **修复打开状态的层在 hydrate 时的不匹配（Vue，O275）**：Modal、Drawer、Tour 的层登记改到挂载后，Tour 气泡挂载前沿用服务端的 1024×768 占位，Core 新增导出 `TOUR_SSR_VIEWPORT`；无 ConfigProvider 与嵌套的层在 hydrate 首帧按服务端结构原地渲染，挂载后移入目标。Chromium 的 13 个 SSR 样本中 hydrate 警告 6 → 0、页面错误 5 → 0，服务端 HTML 与三个层标记不变。叠放 z-index 与 Drawer 遮罩在 hydrate 首帧采用服务端回退值；客户端直接挂载且初始 `open: true` 的层同样首帧为 1100、无遮罩，挂载后在同一个任务更新。已知限制是 hydrate 判别依赖 Vue 当前的挂载顺序，未来该顺序改变时可能退化为此前的 hydrate 不匹配。Core (full) 274,346 B，Vue (full) 262,872 → 262,986 B（余 14 B），React (full) 259,410 B，48 项均在预算内，预算不变。
- **Vue 的层跟随消费方所在的文档（Vue，O274）**：Modal、Drawer、Tour 的消费方经 Teleport 或原生搬移在应用文档与同源 iframe 之间移动时，打开或关闭状态的层都会重新解析目标并跟随锚点文档，任何时刻只有一份。关闭时搬移会重建 Modal、Drawer 的隐藏副本，Tour 关闭时没有层因此不重建。跨文档交接沿用 O035，节点身份变化，交接有 0 到 1 帧没有层。Chromium 149 的 48 个样本中，搬回应用文档的 9 个样本均进入 outlet，63 次来回搬移各创建一个新节点且两份文档并存帧为 0。13 个同文档 SSR 与 hydrate 样本前后相同，ChartTooltip 三次悬停的坐标与清理结果和基线一致。已知限制是锚点先脱离文档、后续任务才插入另一份文档时，要等旧文档下一次 childList 变更才重新解析；没有 defaultView 的文档不建立观察器。Vue (full) 262,663 → 262,872 B（+209 B，余 128 B），Core 与 React 不变，48 项均在预算内。
- **焦点作用域跟随层所在的文档（双端，O273）**：层进入同源 iframe 文档后，按该文档自己的 realm 标记背景 `inert`、把焦点拉回层内，并能解析 Tour 在该文档里的 `HTMLElement` 目标；同一层节点换文档时，`createFocusScope().activate()` 迁移作用域栈、`inert`、Escape 订阅和滚动锁，带 `sharedScrollLock` 的层在新文档加锁，回到应用文档时不重复加锁。公开行为变化限于跨文档或特定层叠布局：已激活作用域的 `activate()` 在文档变化时迁移；`syncModalInert()` 无参时同步所有作用域所在文档；`deactivate()` 的延时回焦在任一文档仍有作用域时让位；立即回焦在另一个仍开启的作用域持有焦点、且焦点不在正在关闭的层里时让位。同文档嵌套关闭内层仍立即回焦，非模态外部调用方的同文档并列层不再被拉回已关闭下层的触发器。Chromium 取证中，Vue Modal 在 iframe 文档里打开时该文档的 `inert` 元素 2 → 3、React 0 → 4；低层调用方把目标从 A 换到 B、C、A 时旧文档的 `inert`、Escape 订阅和滚动锁均释放，焦点留在层内；关闭 A 的旧作用域不再抢走 B 层焦点；同文档 Modal、Drawer、Tour 逐步读数不变。Core (full) 274,040 → 274,328 B，Vue (full) 262,601 → 262,663 B，React (full) 259,338 → 259,410 B，48 项均在预算内。
- **删除双端无调用的背景 inert 适配 hook（双端，O037）**：移除 React `useBackgroundInert` 与 Vue `useVueBackgroundInert` 及各自闲置的 `setBackgroundInert` import，共 31 行；Core 公开的 `setBackgroundInert` 与它的两条用例保留，焦点隔离与还原不变。Size Limit 48 项全在预算内，复测 Vue (full) 262,638 → 262,601 B，React (full) 259,337 → 259,338 B。
- **同文档浮层只持有一份滚动锁（双端适配层，O033）**：React 与 Vue 的焦点 trap 新增内部选项 `sharedScrollLock`，ColorPicker、Drawer、ImagePreview、Modal、NumberKeyboard、Tour 已用显式锁时，焦点 scope 不再在同一文档取第二个 token；React 显式锁提前到 layout 阶段，在 trap 移焦点前记录滚动位置。真实 Chromium 里两端嵌套 Modal 的锁计数由 0 → 2 → 4 → 2 → 0 变为 0 → 1 → 2 → 1 → 0，六对组件单开单关均为 1 / 0，跨文档层两份文档仍各持 1 份锁并各自还原，NumberKeyboard 关闭后滚动位置恢复到 240。Core (full) 274,040 B 不变，Vue (full) +86 B 到 262,638 B，React (full) +111 B 到 259,337 B，48 项均在预算内。
- **替换锚点后定位订阅跟随新节点（React，O032）**：`useFloating` 每次提交后比对订阅绑定的节点与设置，打开状态下把锚点换成另一个滚动容器里的节点时释放旧订阅并绑定新节点。真实 Popover 里替换后滚动旧容器由 2 次定位计算降到 0 次，滚动新容器由 0 次升到 2 次且面板跟随，关闭与卸载后无残留订阅。React (full) gzip 259,080 → 259,226 B（+146 B，余 774 B），7 个相关子路径增加 116–141 B，Core、Vue 与其余子路径不变，48 项均在预算内。
- **浮层定位订阅去掉重复的首次计算（双端，O031）**：React 与 Vue 浮层适配层建立定位订阅时不再显式调用一次 `update()`，首次定位由 Floating UI `autoUpdate` 绑定监听后的同步调用完成。Chromium 149 实测每次建立订阅的同步定位计算 2 → 1，12 轮重开一致，`resize` 与内外层滚动触发的定位次数、面板坐标及 transform-origin 不变。双端各 12 次打开与 120 次打开后更新的耗时分布处于采样波动内，收益按调用数计。Vue (full) gzip 262,554 → 262,552 B（−2 B），React (full) 259,084 → 259,080 B（−4 B），Core 不变，48 项均在预算内。
- **锚定浮层重渲染不再重绑外部点击监听（React，O030）**：`useClickOutside` 在每次打开期间按实际 Document 集合差量同步监听，处理函数读取最近一次提交的 refs 与回调，保留打开时的一次延迟。打开后 10 次提交的 Document `click` 监听添加 / 移除与 `setTimeout` 次数由 10 / 10 / 10 降到 0 / 0 / 0，两个 Document 时由 20 / 20 / 10 降到 0 / 0 / 0。直接调用探针的 20 次提交后同任务点击由全部漏接变为全部接住，并读取对应提交的新状态，消除了重绑造成的监听空窗。同提交禁用并把面板从 B 换到 C 时，layout 阶段仍会给 C 短暂添加 1 个监听，passive cleanup 随即移除，A、B、C 最终都无残留。Chromium 149 的 120 行双层滚动列表中，120 次打开后更新的同步提交中位数为 0.60 → 0.30 ms，含两个动画帧的 settle 中位数为 13.6 → 13.2 ms。React (full) 259,037 → 259,084 B（+47 B，余 916 B），7 个相关子路径增加 48–79 B，Core、Vue 与其余子路径不变，48 项均在预算内。
- **移除正式词典的源码聚合文件（Core，O029）**：删除没有导入方、也不在 exports 里的 `locales/index.ts`（24 行、13 个再导出）。13 个 `locales/<id>` 子路径在 exports、API 基线、源码与安装包上的导入都不变，size-limit 48 项与三个整包的 gzip 前后相同（Core 274,040 B、Vue 262,554 B、React 259,037 B），发布物体积收益为 0 B。
- **语言类型声明不再解析 Floating UI（Core，O027）**：`FloatingPlacement` 移到无导入的纯类型叶，DatePicker 与 TimePicker 类型直接取叶子，`utils/floating.ts` 继续显式重导出同名类型。13 个 `locales/*.d.ts` 各少 27 B，合计 2,457 → 2,106 B；共享语言声明 71,885 → 64,926 B，30 个非 `internal/` Core 声明合计 354,963 → 347,473 B。只取 ar-SA 类型时，tsc 的 Core 声明闭包 72,082 → 65,096 B，Floating UI 由 4 文件 34,514 B 降为 0，隐藏该依赖后仍编译通过；Core 根的 `FloatingPlacement`、`FloatingResult` 与定位 API 类型保持不变。48 项 size-limit 读数不变，Core、Vue、React (full) 分别保持 274,040、262,554、259,037 B。
- **Core dist 以 UTF-8 发货语言词典（Core，O026）**：Core tsup 设置 `charset: 'utf8'`，13 个语言子路径与 Core 根的 JS 直接保存原始非 ASCII 文本，导出、声明、词典值与 default 别名不变。13 个语言入口合计 raw 525,180 → 415,072 B，逐文件 gzip 125,392 → 121,747 B。Core 完整包 packed 1,108,778 → 1,106,667 B（−2,111，0.19%），unpacked 4,744,862 → 4,634,675 B（−110,187，2.32%）。下游重打为 ASCII 时拿不到 dist 的 raw 差值，zh-CN 具名消费为 33,900 B / 10,104 → 10,103 B，重打为 UTF-8 时为 24,940 B / 9,656 B。Size Limit 的 preset 重打为 ASCII，48 项读数不变，Core、Vue、React (full) 分别保持 274,040、262,554、259,037 B，zh-CN 子路径仍为 10,087 B。现有同形编码未证明存在 8,000 B 内的兼容方案，本次未将 8,000 B 作为独立要求，预算按实测向上整 kB 由 8 kB 重记为 11 kB。发布 smoke 统一使用原始文本标记并在匹配前解码 `\xNN` 与 `\uNNNN`，ASCII 与 UTF-8 输出都能命中，`Aujourd'hui` 与 `الشهر السابق` 两条原文禁止标记在 ASCII 产物中也开始生效，混入其他语言与旧注册表的反例仍被阻断。
- **空白自定义文案不再吞掉 Layout 跳转链接与 Sidebar 默认名称（Core，O025）**：`getSidebarAriaLabel` 与 `getSkipToContentLabel` 分别把 `Sidebar`、`Skip to main content` 作为 `resolveLocaleText` 的 fallback，只把 `common` 中的自定义文案作为候选。自定义值为空串或纯空白时，两端顶层跳转链接与 Sidebar 恢复英文默认可访问名称，非空白自定义值与语言包文案仍原样返回。发货入口探针 20 项通过，Core (full) 274,048 → 274,040 B，Vue 与 React (full) 不变。
- **locale scope 在 reset 之后销毁旧 handle 不再移除新 handle（Core，O024）**：`createTigerLocaleScope` 的 handle 改为按条目对象本身查找，去掉 reset 后会复用的内部 id。发货入口上 reset、新建 handle、销毁旧 handle 之后，`getLocale()` 由 `undefined` 变为新 handle 的语言。Core (full) 274,050 → 274,048 B。
- **分页与徽标只为模板中的占位符构造 Intl 格式器（Core，O022）**：`formatPaginationTotal` 与 `formatBadgeCountLabel` 改用按需执行的替换函数，13 个正式语言的分页总数模板每次调用由 3 个 NumberFormat 加 1 个 PluralRules 降为 1 加 0，12 个语言的徽标模板由 1 加 1 降为 1 加 0。四占位符模板仍为 3 加 1，108 个输入含零值、负数、非法 locale 与边界页码，输出前后逐字相同。Chromium 149 双端各 3 轮对照中，React 换页与切语言的 Scripting 中位数为 1.416 → 1.328、2.399 → 2.235 ms，Vue 的 TaskDuration 为 6.001 → 5.784、6.989 → 6.740 ms，差值均小于采样标准差，不据此申报确定提速。调用方绕过类型检查传 `range=undefined` 且模板不含 `{start}`、`{end}` 时不再抛 `TypeError`，仓内调用方均传合法范围。Core (full) 274,052 → 274,050 B。
- **`basicLabel` 按分组只解析一个语言段（Core，O021）**：`basicLabel` 每次调用只读取所属分组的语言段，`gallery.count` 与 `imageCropper` 的 `square`、`fourThree`、`sixteenNine` 不再读语言对象；两端 Gallery 每次渲染只取一次计数模板，缩略图的无 alt 回退名称复用它。N=100 张无 alt 图片时，Gallery 自身选择下一张的语言对象读取由 721 次降到 2 次，官方语言、自定义 locale 与缺省回退下两端 Gallery 和 ImageCropper 的可访问名称逐项不变。Chromium 149 对照中 React N=100 的 Scripting 中位数 7.146 → 6.373 ms，Vue 页面内同步中位数 2.50 → 1.30 ms，焦点与计数不变。Core (full) 274,010 → 274,052 B，Vue (full) 262,559 → 262,554 B，React (full) 259,044 → 259,037 B，均在预算内。
- **token 生成器移除已退出的 component registry 路径（Core，O018）**：删除恒为空的 `CONSUMED_COMPONENT_TOKENS`、过滤函数 `filterUnreadComponentTokens`、`rawTokens.component` 分支、透传的 `normalizeReference`，以及 `component.` 引用识别和 `--tiger-component-*` 命名分支，token 入口注释的第三层改为 Runtime。重跑 `pnpm tokens:build` 后五个生成物逐字节不变，93 条定向用例通过，四项覆盖率阈值达标；Core、Vue、React (full) gzip 分别保持 274,010 / 262,559 / 259,044 B。
- **补齐独立 `tokens.css` 的减少动效复位（Core，O017）**：生成器统一维护通用 `prefers-reduced-motion: reduce` 的两组声明，同时渲染进 `tokens.css` 并生成插件内部模块。Chromium 实测只加载 `tokens.css` 时，reduce 下 `.tiger-motion-aware`、其伪元素与 `[data-tiger-motion]` 的动画延迟、过渡延迟和滚动行为由 2s / 3s / smooth 复位为 0s / 0s / auto；正常偏好与后置同权重作者样式不变，七个预设经 Tailwind 编译的插件 CSS 逐字节相同。`tokens.css` 原始 / gzip 为 18,893 / 2,887 → 18,973 / 2,912 B，Core tailwind 子路径 13,166 → 13,202 B，Core (full) 274,010 B 不变，均在预算内。
- **合并全量与嵌套主题变量的五段遍历（Core，O016）**：`themeConfigToCssVars` 与 `themeConfigOwnCssVars` 共用 typography、radius、shadows、spacing、motion 的遍历和 motion shorthand 装配，各自保留颜色初始映射与默认或继承 easing。5,441 个样本上两个函数的键、值与顺序均与改动前一致，七个预设经真实 Tailwind 编译的 CSS 逐字节相同。Core (full) 274,005 → 274,010 B，Core tailwind 子路径 13,143 → 13,166 B，均在预算内。
- **嵌套 ConfigProvider 减少重写并保留合法更新的 scope（双端，O015）**：Vue 将嵌套侦听改为四个按值比较的来源，外层只改主题、locale 或 direction 时，内层显式主题的样式写入由每步 1 次降为 0，locale context 照常更新。React 将嵌套 scope 的释放移到卸载时，同一宿主上的合法主题或色系更新保留 scope 实例、id 与样式节点；Chromium 10 宿主页每次切换的属性写入由 81 降为 51、scope 标记由 21 降为 11、样式节点增删由 10/10 降为 0/0，同步提交中位数为 1.60 → 1.30 / 1.35 ms，但最小—最大区间仍有重叠，不单独据此申报确定提速。显式色系回到继承、内层继承主题、`auto`、`document=false`、StrictMode 首挂、SSR 与卸载恢复均通过回归。未注册主题名的双端渲染差异保持现状；React 从未注册名恢复为已注册名时复用过渡 scope，因此自增 `data-tiger-theme-scope` 序号可能与此前不同。Core (full) 274,005 → 274,005 B，Vue (full) 262,563 → 262,559 B，React (full) 259,030 → 259,044 B，均在预算内。
- **ConfigProvider 主题与色系合并为一次写入（双端，O014）**：`TigerThemeScope` 新增可选的 `setThemeAndColorScheme`，文档 owner 与嵌套 provider 在一次 `apply()` 中生成并写入主题变量，嵌套首挂使用构造选项加一次 `apply()`。每个 scope 每次有效提交的样式写入由 2 次降为 1 次，双层首挂由 4 次降为 2 次，React StrictMode 首挂由 8 次降为 4 次、提交由 4 次降为 2 次。合法与未注册主题、owner 争用与回退、`auto`、SSR 和卸载恢复行为保持不变。Chromium 149 headless 的三轮对照中，10 宿主页的同步提交中位数 Vue 为 2.5–2.6 → 1.65–2.0 ms，React 为 2.05–2.1 → 1.55–1.7 ms，44 项非计时字段与切换后最终状态一致。Core (full) 273,957 → 274,005 B，Vue (full) 262,557 → 262,563 B，React (full) 259,028 → 259,030 B，均在预算内。
- **主题预设评审色阶改为按需派生（Core，O013）**：七个内置预设不再于模块求值时构造只供评审的 accent scale；`reviewPreset(preset)` 命中内置名时每次派生一次且不缓存，七个预设的评审结果均为 `[]`，`reviewNamedPreset(preset, scale)` 与普通未注册名的警告结果不变。只加载默认预设、加载七个预设、Tailwind 插件入口与 Core 根的派生次数分别由 1、7、2、7 降为 0。Core (full) 274,101 → 273,957 B，Core tailwind 子路径 14,347 → 13,143 B，Vue 与 React (full) 不变；浏览器首帧、scope 和弹层宿主的 44 项对照一致，耗时处于采样波动内。`name` 为 `constructor`、`toString`、`hasOwnProperty`、`valueOf`、`__proto__` 的 ThemePreset 形状对象，由旧查表路径抛出 `TypeError` 改为返回与未注册名相同的 4 条警告。
- **Tailwind 插件直接加载纯主题转换（Core，O012）**：纯转换函数移到 `themes/theme-config.ts`，`@expcat/tigercat-core/tailwind` 不再经过主题注册器，五个额外预设与 `manager.ts` 从静态闭包消失，七种预设仍可同步注册，公开导出与类型不变。闭包原始字节 / 逐文件 gzip 相加由 573,761 / 135,416 B 降到 549,700 / 130,866 B，locale 归因保持 53,103 B；B00 同口径消费方正包由 56,591 / 14,412 B 降到 55,889 / 14,200 B（原始 / gzip）。`pnpm size` 的 Core tailwind 为 14,546 → 14,347 B，Core (full) 为 273,248 → 274,101 B，仍在 275 kB 内；Core tailwind 预算按实测由 8 kB 重记为 15 kB。`pnpm pack` 的 packed / unpacked 为 1,117,738 / 4,746,724 → 1,117,814 / 4,747,078 B，dist JS 减少 47 B。
- **删除无人导入的内部聚合文件（双端，O009）**：移除 `packages/react/src/hooks/index.ts` 与 `packages/vue/src/utils/index.ts` 两个没有导入方的 re-export 文件，共 7 行。2,781 个跟踪代码文件的静态与动态导入探针均为 0 条目标入边；React 根入口 202 个导出与 6 个 hooks 子路径（含 `./useControlledState`）保持同一身份，Vue 根入口 206 个导出及双端类型入口均可导入。全量 10,477 条测试通过，Core、Vue、React (full) gzip 分别保持 273,248 / 262,557 / 259,028 B。
- **事件监听器的 Promise 收尾合为一次（Vue，O008）**：`emitWithReturn` 的同步错误分支和普通分支共用一个 `allSettled` 收尾，先抛异步拒绝，再抛同步错误，最后返回 fulfilled 值，+3 / −10 行。结算行为不变：无 thenable 时仍返回 `undefined` 或以同步错误拒绝，同步错误仍经 `handleError` 上报，其余监听器照常调用。新增 2 条用例在改动前后都通过，全量 10477 条通过，四项覆盖率阈值达标，Vue (full) 262570 → 262557 B。
- **样式合并复用数组归一化（Core，O007）**：`mergeStyleValues` 改为调用 `coerceStyleValue` 并只解包单元素数组，去掉一份重复的同序遍历；新增 Core 用例守住嵌套 cssText 与对象顺序、对象引用、单值解包和空结果。20 个差分样本的 98 次断言与 HEAD 一致，Vue Button、Modal 和 React Popconfirm 的根样式探针通过；九个 Vue 分组 7,090 条、默认全量 10,475 条与 coverage 10,439 条通过，coverage 的 statements / branches / functions / lines 为 84.65% / 76.74% / 88.15% / 87.95%。Core (full) gzip 273,249 → 273,248 B，Vue (full) 262,570 B 与 React (full) 259,028 B 不变。
- **独立 axe spec 不再开启同进程内嵌扫描（测试，O251）**：Vitest 参数匹配只负责收集三份专用 spec，门控 helper 继续按当前文件路径或调用方显式传入的 `TIGER_A11Y=1` 扫描，并移除无调用的 `a11y-utils` 路径别名。React Tabs 与独立 AA spec 混跑由 1 通过 1 失败变为 2 例通过，Tabs 用例耗时 96.8 → 23.7 ms，独立 Drawer 仍执行扫描。三份专用 spec 45 例、Core 分组 3,672 例、默认全量 10,474 例与 coverage 10,438 例均通过；coverage 的 statements / branches / functions / lines 为 84.63% / 76.72% / 88.15% / 87.93%。
- **提交可写名单不再派生表单结构（Core，O057）**：`listWorkflowEditableFieldNames` 直接在原 schema 上按既有权限判定取可写路径，渲染端仍由 `applyWorkflowFieldPermissions` 派生 schema。20 组 × 10 字段的一次名单派生由新建 221 个结构对象、21 个派生数组和 221 次展开读取降为 0、0、0，200 次映射读取不变；135 行固定样本及 80,000 组随机差分的名单、路径顺序、重复路径与合并结果均和 HEAD 相同。新增持久用例守住 `name`／`readOnly` 非枚举与原型属性的展开语义，三个等价性变异均被击中。声明类型之外的 `null`／`undefined` 字段项现按不可见项跳过，`fields` 为 `Set` 时照常遍历，不再于提交时抛 `TypeError`。Core (full) 273,219 → 273,249 B（+30 B，预算 275 kB），Vue (full) 262,570 B 与 React (full) 259,028 B 不变；只结算访问次数和结构对象，不认定页面提速。
- **工作流退回复用一次步骤树展平（Core，O056）**：`applyReturn` 用同一份展平结果定位当前节点与目标、核对目标次序和资格，并重置 direct 与 resequence 的退回范围，公开候选列表仍由 `getWorkflowReturnCandidates` 提供。1,000 步顺序流程的一次合法退回由展平 2 次、访问 2,000 个节点降为展平 1 次、访问 1,000 个节点，`request_changes` 由 3 次降为 2 次。40 个固定场景与 3,202 棵随机树上的 64,816 次动作，退回后的 cursor、节点与任务状态、历史、原对象判定及候选列表均与 HEAD 相同；无资格目标仍返回原对象。重复 key 的非法实例现在统一按首个匹配节点判定资格，首项不合格时返回原对象，不再按后续重复项准入却重置首项；key 唯一的实例行为不变。Core (full) 273,180 → 273,219 B（+39 B，预算 275 kB），Vue (full) 262,570 B 与 React (full) 259,028 B 不变。独立页面的既有样本中试作与基线耗时分布重叠，本次只结算访问次数与少一个长度 N 的临时数组，不认定页面提速。
- **删除 W9 图表绑定的两个无调用方内部转发（Core，O047）**：移除 React `w9-chart-bind` 对 `downloadChartSvg` 的再导出与 Vue 的 `heatLabel` 同义转发，公开 API 和包 exports 不变。Chromium 两端 Line 导出仍为 `chart.svg`，React 7,536 B、Vue 7,557 B，均与基线逐字节相同，Heatmap、Gantt 与 OrgChart 共 106 项绑定读数无差异。Core、Vue、React (full) 分别保持 273,180 / 262,570 / 259,028 B。
- **Line 与 Area 不再向坐标 hook 传入未读取的 pointClickable（双端，O046）**：删除两端 `useCartesianSeriesPoints` 的内部选项和 Line、Area 的四个实参。24 个 happy-dom 探针用例覆盖 hoverable、selectable、点击回调与 tooltip 路径，点的 `tabindex`、聚焦、单击、Enter、Space 激活读数及 SSR 输出均与基线相同，2,280 个叶子中非预期差异为 0。Core (full) 273,180 B 不变，Vue (full) 262,579 → 262,570 B，React (full) 259,037 → 259,028 B，均在预算内。
- **ChartCanvas 复用 Core 的 SVG 角色与空绘图区判定（双端，O045）**：两端 `ChartCanvas` 的 SVG `role` 与 `plotReady` 改为读取 `CHART_SVG_ROLE` 与 `!isChartPlotEmpty(rect)`，显式 `role`、SVG 输出、可访问名称与空区回调时机不变。happy-dom 2,183 项、Chromium 1,540 项及示例站 324 项前后对照均无差异，双端 SVG 在 ID 折叠后逐字节相同；空区 Sankey 仍为 React 布局 1 次、Vue 0 次，恢复后均绘出 2 个节点。Core (full) 273,180 B 不变，Vue (full) 262,568 → 262,579 B，React (full) 259,031 → 259,037 B，均在预算内。
- **ChartTooltip 省略 id 时生成稳定 ID（Vue，O044）**：Vue `ChartTooltip` 不传 `id` 时用 `useId()` 生成回退 ID，重渲染与关闭后重开不变，SSR 与 hydrate 一致，`document.getElementById` 可解析到提示节点；显式 `id` 仍优先。同一页面多个独立 Vue app 的 ID 唯一性沿用各自的 `app.config.idPrefix`。Chromium 双端 `use-chart-interaction/01`、`/02` Demo 通过，Vue (full) 262,565 → 262,568 B，预算 263,000 B。
- **带填充曲线复用同一顶边（Core，O043）**：Line 有填充与 Area 非堆叠布局每次的 `createLinePath` 调用由 2 次降为 1 次，Area 堆叠由 3 次降为 2 次，Line 无填充仍为 1 次；填充闭合复用已生成顶边，堆叠仍连接反向底边。6 种曲线 × 5 种点数 × 4 种布局的 120 组结果及 420 个 SVG `d` 与 HEAD 逐字节相同，30 组公开路径函数调用返回值不变。`createAreaPath([])` 现在会先调用一次 `createLinePath([])` 再返回空串，这是唯一调用行为差异，公开签名与返回值不变。1,000 点、2 系列、monotone 的布局中位数为 Line 有填充 1.155500 → 0.584542 ms、Area 非堆叠 1.111104 → 0.568146 ms、Area 堆叠 2.949249 → 2.283042 ms；18 行双端页面夹具的 270 个阶段路径、交互点与渐变摘要相同，页面帧采样不折算为提速。
- **固定列重排与横向窗口共用三分区（Core，O062）**：`splitPinnedColumns` 与 `PinnedColumnSlice` 移到 `table-utils`，`orderTableFixedColumns` 复用同一套按 `start`、其他、`end` 稳定分桶的实现；无固定列时仍返回原数组，两个名字及类型继续从 Core 根发布。真实 tarball 的 8 组列、16 组列窗口、锁列覆盖、隐藏、拖动与固定偏移结果均与 HEAD 相同，双端 Table 的 Chromium LTR、RTL 页面和 8 份 SSR 标记前后一致。Core (full) 基线为 273,194 B，两次改动后构建均为 273,176 B；具名 `orderTableFixedColumns` 按 O003 口径复打包增加 80 B 原始字节、27 B gzip，代价来自共享分区调用及解构结果新增的一层函数边界。
- **CSV 子路径脱离表格工具块（Core，O060）**：`getTableColumnDataKey` 移到只带类型导入的内部叶，CSV 与 DataExport 共用字段规则，Core 根沿原桶再导出同名。正式 dist 与 `pnpm pack` 解包产物的 `./utils/table-export` 原生 ESM 静态闭包均由 7 文件、100,921 / 26,127 B 降到 3 文件、8,922 / 3,380 B，不再触达表格、虚拟列表、响应式和树工具；具名 `exportTableToCsv` 按 O003 口径复打包由 4,098 / 1,746 B 降到 1,910 / 1,054 B，公开导出和类型不变。`./utils/data-export` 原生闭包增加 91 / 2 B，sourcemap 核对只新增该内部叶；Core tailwind 子路径的 size-limit gzip 14,515 → 14,546 B（+31 B），复打包原始字节不变，68 个可达源码模块不变且不含内部叶。
- **同步 `.size-limit.json` 预算**：`Core (full)` 230→275 kB（O059 归档时实测 274,153 B）。230 kB 是按旧口径定的上限，O003 统一 external 与 gzip 口径后这一项一直超限。本次只改预算，产物没有变化。`Core tailwind` 与 `Core locale (zh-CN)` 两项的既有超限不调整。
- **分组视图每行只读一次分组值（Core，O059）**：`resolveTableView` 每次分组只解析一次目标列，展平时保留逐行组键并直接交给 `buildTableGroupBlocks`，不再为页块重读分组值。100 行计数 getter 在 `dataKey`、列 key 回退和分页输入中均由 200 次降为 100 次；22 组固定输入与 600 组种子随机输入的完整视图和 HEAD 相同，组顺序、组内记录、整组 count 与跨页 continued 均保持一致。变化型 getter 或结果会变的 `toString` 改用单次取值语义，6 行样本均从读取或调用 12 次降为 6 次，块键来自唯一一次读取。10,000 行 × 40 列、末列分 10 组、第 2 页每页 50 行的 5 轮交错基准中，单次调用中位数的逐轮中位由 2.8432 → 0.5054 ms（按列 key），经 `dataKey` 为 2.9443 → 0.5013 ms，不排序不过滤的对照为 0.1623 → 0.1643 ms。Chromium 149 两次独立会话各测 7 轮，双端挂载与选择未稳定超过两侧 p50–p95 差值，未观察到可判定的页面收益；V-K10-01 是否据此调整波次仍需用户决定。Core (full) gzip 274,059 → 274,153 B，增加 94 B；Vue (full) 262,565 B 与 React (full) 259,031 B 不变。Core (full) 原本已超过 230,000 B 预算，本次不调整预算。
- **本地表格无过滤或排序时复用原行索引（Core，O058）**：`resolveTableView` 在过滤和排序结果仍为 `dataSource` 本身时直接按位置记录源下标，过滤或排序产生新数组时仍按源位置重建。28 组完整视图与 HEAD 深比较相同，React / Vue 真实 Table 在无过滤无排序、过滤、排序三种情况下的选择、编辑和导出均仍定位源行。10,000 行 × 40 列、第 2 页每页 50 行的 5 轮交错基准中，单次调用中位数 0.7496 → 0.1596 ms，mean 0.8299 → 0.1638 ms，p75 0.7860 → 0.1617 ms。无过滤和排序的分组路径也受益，分组用例 mean 的 5 轮中位为 3.6314 → 2.7713 ms，O059 的对照需在本改动上重取。同一输入的生产包在 Chromium 149 的两次会话各测 7 轮，Vue 翻页 p50 分别为 9.1 → 8.2、8.6 → 7.6 ms，0.9 / 1.0 ms 差额均超过同页两侧的 p50–p95 差值，React 的挂载与翻页、Vue 挂载未稳定超过该判据。Core (full) gzip 274,051 → 274,059 B，Vue (full) 262,565 B 与 React (full) 259,031 B 不变。Core (full) 原本已超过 230,000 B 预算，本次不调整预算。
- **大表基准按真实管线校验输入（测试，O061）**：固定列值由 `left`、`right` 改为 `start`、`end`，固定列偏移、sticky 样式、行窗口和缺 `id` 行键回退都在计时前校验。完整准备 case 改走 `getTableVirtualWindow`，名称标明可见行 100..112（13 行）、渲染行 95..117（23 行）与显式 overscan 5。`table-large-data.bench.ts` 删除 1000 / 5000 行两个重复类名 case，保留每次处理 200 行 × 40 列的单个用例；新增 10,000 行 × 40 列、第 2 页每页 50 行的不排序不过滤与末列分 10 组两个 `resolveTableView` 用例，本次 unit 运行中位数为 0.824980 / 4.891875 ms，p99 为 3.283625 / 16.326250 ms，采样 528 / 83 次，分组用例的 mean / p75 为 6.087654 / 6.903375 ms。缺键回退中位数由同次旧快照的 0.006541 变为 0.021750 ms。生产代码没有改动，节省 0 ms，数字变化只描述工作量修正与同机波动。
- **树基准恢复真实搜索与类名工作量（测试，O179）**：三个搜索 case 改为对完整命中集合调用 `getAutoExpandKeys`，case 名直接显示命中数与祖先数（157 / 32、50 / 1、100 / 1），准备阶段任一计数为 0 即让基准失败，避免再次静默计时空祖先查找。类名采样改用 `getTreeNodeClasses` 的 `options` 参数。同一运行与旧快照对照，三个搜索样本的中位数由 0.139500、0.023208、0.110083 ms 变为 2.991625、0.112500、2.619166 ms，采样由 3,105、17,521、4,083 次变为 156、3,948、175 次。差额来自补测原先跳过的祖先查找，运行时没有节省。
- **拖动默认配置收敛为单一来源（Core，O053）**：`getDefaultDragConfig()` 改为返回 `resolveDragConfig()`，默认七字段只在解析器里维护，两个入口的返回值逐项相同且每次调用仍返回新对象，自定义 `axis` 与显式 `lockAxis` 行为不变。现有默认值用例改为对七字段整体精确断言，逐项变异七个默认值均会击中该断言。Core (full) gzip 274,080 → 274,051 B，Vue (full) 262,565 B 与 React (full) 259,031 B 不变。Core (full) 原本已超过 230,000 B 预算，本次不调整预算。
- **已卸载的 React hook 与已停止的 Vue scope 不再启动拖动（双端，O051）**：React `useDrag` 的 cleanup 改为清空控制器引用，由实际重跑的 effect 或下一次 render 重建。卸载后调用保存的 `startDrag` 不再创建会话，重新调用 `getDragItemProps` 不再返回 `onPointerDown`。Vue `useDrag` 给独立活动 scope 注册与组件卸载相同的 dispose，scope 停止后旧 `startDrag` 和停止前取得的指针绑定都不再启动拖动。Node 源码与成品探针确认，旧 `startDrag` 的 `onDragStart` 和注册表记录均从 1 降为 0，React 每次真实卸载构造的控制器从 1 降为 0，Vue 停止后的订阅从 1 降为 0。StrictMode 回放、SSR 首次返回、稳定绑定及 Vue 组件卸载时机保持不变，Chromium 双端 Demo 通过。Vue (full) gzip 262,545 → 262,565 B，React (full) 259,032 → 259,031 B，均在预算内。
- **拖动结束回调抛错时释放文档监听和选区锁（Core，O050）**：`createDocumentDragSession` 在共享结束路径的 `finally` 中释放会话，`onEnd` 仍先于释放执行，同一个错误对象照旧透出。Node 源码、Core 构建产物与 Chromium 探针确认，`pointerup`、`pointercancel`、Escape 抛错后文档监听从 4 个降为 0，选区锁引用从 1 降为 0，`user-select` 恢复原值，程序调用 `releasePointerCapture` 从 0 次变为 1 次，随后 `pointermove` 不再触发 `onMove`；重叠会话中另一会话的监听与锁保持到自身正常结束。重排控制器的 `onDrop` 抛错后同样释放文档会话，第二次 `pointerup` 不再重复调用 `onDrop`，后续 `pointermove` 不再驱动重排；既有的拖动态保留行为不变，可在条目上按 Escape 取消或再次 `pointerdown` 开始新拖动。Core (full) gzip 274,078 → 274,080 B，Vue (full) 262,545 B 与 React (full) 259,032 B 不变。Core (full) 原本已超过 230,000 B 预算，本次不调整预算。
- **VirtualList 可变行高在条目数变化时重算偏移（Core，O049）**：`variableSizeStrategy.syncHeights` 只复用高度未变的前缀，从首个变化的索引补写余下偏移。两行 `[20, 40]` 同步为 `[80, 40, 30]` 时，偏移由 `[0, 20, 60, 90]` 修正为 `[0, 80, 120, 150]`，总高由 90 px 修正为 150 px。源码与 Core 构建产物的 20 个场景、48 步探针结果一致，37 个正常步骤都与逐项计算相同，11 个非法高度步骤都与朴素实现抛出相同的 `RangeError`。纯追加仍只写新尾部，前缀校验使 `[20, 40]` 追加为 `[20, 40, 30]` 的 getter 调用由 1 次增至 3 次；数量变化且保留行高度非法时，抛出与数量不变路径相同的 `RangeError`。Core (full) gzip 274,080 → 274,078 B，Vue (full) 262,545 B 与 React (full) 259,032 B 不变。Core (full) 原本已超过 230,000 B 预算，本次不调整预算。
- **数字范围规则复用有限数字解析（Core，O041）**：带 `type: 'number'` 的 min/max 规则改为调用 `readFiniteFormNumber`，删除 Core 里第二份相同的私有解析。35 个输入在类型规则和范围规则下的判定与消息逐项不变，两个分支各自的解析次数保持原行为。Core (full) gzip 274,055 → 274,080 B，压缩前减少 178 B；Vue (full) 262,545 B 与 React (full) 259,032 B 不变。Core (full) 原本已超过 230,000 B 预算，本次不调整预算。
- **数组行增删后按触发器校验读取当前行的结果（Core，O040）**：`insertFieldArrayItem` 和 `removeFieldArrayItem` 让规则结果随可见错误做同一个索引变换，避免合法的新行继承旧行的 `Required`，也避免保留行的必填错误被下一次 change 提前清除。Core (full) gzip 274,056 → 274,055 B，Vue (full) 262,545 B，React (full) 259,032 B。既有的 FormItem 注册限制仍会在部分保留行换路径时清掉随行迁移的 blur 结果，使第一次 change 只运行 change 规则。既有的撤销限制仍是 `undo()` 与 `redo()` 只恢复值，不重排可见错误或规则结果。
- **Vue 表单控制器的校验状态随校验更新（Vue，O039）**：`useFormController` 的 `hasErrors` 与 `errorsByField` 改从响应式 `errors` 派生，computed 和模板在首次及后续校验后显示最新状态，`errorsByField` 仍每次读取返回新对象。两个属性现在和 `errors` 一样表示引擎最近一次通知时的状态，引擎内部错误变化但未通知时，直接读取不再返回比 `errors` 更新的内部值。Chromium 下三次校验及清除均与 `errors.length` 同轮写入 DOM，页面错误与警告为 0。Vue (full) gzip 262,541 → 262,545 B。
- **禁用键盘关闭的层消费 Escape（Core，O036）**：Modal、Drawer、Tour 在 `keyboard={false}` 时仍登记 Escape 所有权并消费按键，按键不再越过内层关掉外层。实测两端嵌套 Modal、嵌套 Drawer、Modal 之上的 Tour 里，内层禁用后按 Escape 内外层关闭回调都是 0 次，外层保持打开，焦点留在内层；`keyboard` 为默认值时仍先关里层再关外层，Select 等更深的菜单仍先关。单独打开这类层，或在 `keyboard={false}` 的 Modal 里关闭 Select 后再按 Escape，事件现在为 `defaultPrevented=true`（此前为 `false`），但仍继续冒泡。
- **Vue 跨文档 viewport 层挂到目标文档（Vue，O035）**：有 ConfigProvider 时，Modal、Drawer、Tour 经 Teleport 进入同源 iframe 后，层改挂显式目标所在文档并注销 outlet 登记；13 个同文档样本的 SSR 与 hydrate 结果逐项相同，69 条 Chromium 样本卸载后无层或登记残留，Vue (full) gzip 增加 284 B 至 262,553 B，Vue Table 子路径增加 332 B 至 31,745 B。跨文档后应用文档背景与 iframe 原生背景按钮均不加 inert，与 React 现状一致；同文档与跨文档切换会卸载并重建层，节点身份变化，带焦点陷阱的层焦点进入新副本，不带陷阱的落到 body。
- **同源 iframe 浮层响应 Escape（双端，O034）**：两端锚定浮层在面板进入同源 iframe 后登记面板所在 Document，覆盖首次挂载和打开期间换文档；换文档只解绑旧目标并登记新目标，Escape 关闭正确顶层、恢复焦点，卸载后释放应用与面板文档的监听。React 的处理器变化不再触发重登记。实施后的 112 条 Chromium 样本无页面错误，并完成同量基线对照。Vue (full) gzip 增加 64 B 至 262,269 B；React (full) 增加 103 B 至 259,026 B，React NavigationMenu 子路径增加 89 B 至 7,051 B。文档差量同步与提交后同步使后两项分别超旧预算 26 B、51 B，预算按实测向上重记为 260 kB 与 8 kB。
- **移除旧 DatePicker 语言注册表（Core，O020）**：删除没有生产调用方的 `datepicker-locales` barrel 与 registry（72 行），测试改读正式单语言包。13 个语言包各 18 个日期文案不变，size-limit 48 项与三个根入口的 gzip 变化为 0 B。
- **migrate 保留需手工迁移的旧日期导入（文档·生成器，O257）**：裸 `datepicker-locales`、`datepicker-locales/registry` 与未发布语言导入原样保留并逐条报告；已发布语言的副作用导入改写为 `locales/<id>`，其余绑定形式提示读取 `locale.datePicker` 或使用 `getDatePickerLabels(locale)`。成品 CLI 对 15 个样例的 `--write` 改写文件由 12 降为 5，新写入的真实包不可解析路径由 4 降为 0，改写导致的 Node 加载失败由 6 降为 0；连续两次写入结果一致，手工项仍逐条列出。
- **单独消费 Vue ContextMenu 与 Dropdown 的子件时不再打入整组组件（Vue，O136）**：给两个文件的 8 处组件构造添加可保留到 ESM 的纯标记。真实安装包按 O003 口径复打包，子路径具名 ContextMenu 的 gzip 从 6,233 降到 5,243 B，ContextMenuItem 从 6,235 降到 1,092 B，DropdownItem 从 5,705 降到 1,440 B，DropdownMenu 从 5,706 降到 798 B。ContextMenu 与三个子件、Dropdown 根与条目一起使用的产物逐字节不变，SSR 与 Chromium 组合行为也和基线一致。
- **Upload 的内置图片预览改为按需加载（双端，O122）**：Upload 子路径首次预览前不再静态带入 ImagePreview，关闭后焦点回到预览按钮，ImagePreview 的渲染错误仍冒到应用最近的错误边界。加载失败后可重试，但真实浏览器对请求失败的模块地址在同一文档内不再发请求，再点预览会再上报一次错误且对话框不出现，Chromium 刷新后恢复，WebKit 需在同一浏览器上下文新开页面恢复。单元测试里的重试成功是因为替身的下一次读取成功。按 O003 口径复打包，只导入 Upload 的首屏 gzip Vue 9,267 → 6,030 B、React 9,023 → 6,134 B，打开过预览后的合计 Vue 9,991 B、React 9,982 B；同时静态导入 Upload 与 ImagePreview 的首屏反而增加 604 B 与 849 B。根入口整包的 size-limit 代价为 Vue (full) +253 B、React (full) +459 B，分别为 262,205 / 263,000 B 与 258,923 / 259,000 B，Vue 预算因本次异步接线超旧预算 205 B 而重记到 263 kB。
- **单独消费 Radio 或 Checkbox 时不再打入相应 Group（双端，O083）**：给 RadioGroup 与 CheckboxGroup 的组构造加可保留到 ESM 的纯标记。真实 tarball 按 O003 口径复打包，Vue Radio gzip 2,529 → 1,739 B、Checkbox 2,220 → 1,713 B，React Radio 2,252 → 1,534 B、Checkbox 2,086 → 1,664 B；显式 Group 的 FormItem 静态标记、组件名、displayName、SSR 与组合行为保持不变，只导入 Group 时 Vue 体积不变，React 增加 9 到 10 B。
- **拆出 Vue Avatar 的组注入键（Vue，O068）**：`AVATAR_GROUP_INJECTION_KEY` 与 `AvatarGroupContext` 移到独立模块，Avatar 与 AvatarGroup 共用同一个键，`./AvatarGroup` 子路径继续导出两者。真实 tarball 按 O003 口径复打包，只导入 Avatar 从 17,663 / 6,585 B 降到 2,737 / 1,159 B（raw / gzip），不再带入 Popover；只导入 AvatarGroup 时 gzip 增加 5 B，同时消费两者时增加 14 B。子路径、根入口混用和 splitting 后的注入键同一，组内继承、溢出 Popover 与 SSR 回归通过。
- **Core 根入口只取主题或 tokens 时不再带入聚合代码（Core，O002）**：defaultTheme 与 designTokens 改从各自的构建入口再导出。真实安装包按 O003 口径从根按名导入 defaultTheme 的 gzip 由 27,171 B 降到 2,486 B，designTokens 由 28,144 B 降到 1,431 B，分别与叶入口相差 2 B。4,246 个根导出、类型内容与主题和 tokens 对象恒等保持不变，全量根消费由 309,612 B 变为 309,610 B。
- **根入口按名导入不再带入反馈容器（Vue 与 React，O001）**：Message 与 notification 命令模块去掉容器的值再导出，LoadingBar 懒加载块使用私有容器副本。根导入 Button 的静态闭包由 6 个文件降到 2 个，gzip 由 Vue 6,230 B、React 5,321 B 降到 1,872 B、1,459 B；三个命令式 API 仍在首次调用时加载。两端各 166 个入口的导出集合不变，真实安装包的 14 个场景与 112 条运行时检查通过；Vue (full) 为 261,956 / 262,000 B，React (full) 为 258,448 / 259,000 B。
- **合并发布 smoke 的 esbuild 执行流程（文档·生成器，O006）**：`scripts/publish-check.mjs` 删除 `bundleInstalledImport`，Button 的 4 个场景改为提供入口源码，与 5 个语言场景共用 `bundleInstalledSource`，文件少 18 行。9 个场景的产物字节与 SHA-256、external 列表、gzip 统计和 10 种串包注入的报错信息都与改动前相同，真实发布 smoke 及 Button、语言样本的故障注入验证通过。
- **删除 API 生成模块的无调用导出（文档·生成器，O005）**：`scripts/lib/public-components.mjs` 去掉 `kebabToPascal`、`propsToPublicComponents`、`REQUIRED_CORE_PACKAGE_EXPORTS`、`getDocTarget`、`CLI_ADD_RESOLUTIONS`，`scripts/lib/docs-api.mjs` 去掉 `isCommandApiComponent`，并删除一段与声明分离的注释。重跑 `docs:api`、`api:baseline`、`exports:sync`、`mcp:build` 后 822 个生成文件逐字节不变，CLI `add` 对已有名、别名和未知名的 18 个场景及 `doctor` 的 5 个场景与基线一致。
- **发布 smoke 验证 hook 与命令式 API 子路径（测试，O004）**：`publish:check` 在真实安装包上检查两端 `/useFullscreen`、`/notification`、`/Message`、`/LoadingBar` 的导出名与可调用成员。8 个发货子路径逐一移除时均以退出码 1 点名缺失路径，正常检查通过；API 快照新增 Vue 6 条、React 7 条 runtime 子路径。删除只验证源码别名的 spec，组件层源码行为测试保留。
- **Size Limit 统一 external（文档·生成器，O003）**：48 项诊断按入口所在包统一外置依赖，与发布 Button smoke 一致，并按同口径重记 45 项预算。复算后超限由 9 项降为 3 项；Core (full) 273,955 / 230,000 B、Core tailwind 14,519 / 8,000 B、zh-CN 10,087 / 8,000 B 保留旧预算，因此 `pnpm size` 与 `pnpm size:check` 仍退出 1。

## v3.0.3（2026-12-06）

- **工作流后加签与前加签取消（Core，T27）**：后加签把被前加签暂停的 `blocked` 任务计入未完成，原节点保持进行中，等暂停的任务解除并走完才开启后加签。或签通过时沿 `origin.fromNodeKey` 递归取消全部派生前加签，未完成的待办与人员状态同步为 `canceled`。
- **工作流退回点作废（Core，T27）**：`direct` 退回点被或签通过的连带取消作废时，`resumeToNodeKey` 清空，不再重新进入已取消的节点。退回目标还在进行中时，游标停在目标或它上面加签节点的等待位置，本次通过的节点之后的节点保持原状；退回目标已走完、已取消或没有等待位置时，按普通同意推进。
- **浮层 `initialFocus` 首次聚焦（React，T28）**：Drawer 与 Modal 经 outlet 首次打开及再次打开都会聚焦指定元素，Tour 共用挂载后的选择器解析。选择器未命中时仍聚焦对话框，关闭后焦点回到触发器。
- **Drawer 与 Modal `tabIndex` 类型（React，T35）**：props 类型移除无效的 `tabIndex`，对话框继续固定使用 `tabIndex={-1}`。
- **Tailwind dark 变体（Core / CLI / Example，T29）**：两个插件入口默认把 `dark:` 工具类编译为 `.dark` 及其后代的选择器，与 `.dark` token 块同步，不再落进系统媒体查询。Example 和 CLI 模板删除重复的 `@custom-variant dark`，调用方自己声明的同名变体仍然优先。
- **Tag 关闭事件名（Vue，T37）**：关闭时发出的 `open-change` 与 `emits` 声明、文档统一为 kebab-case，`pnpm api:validate` 恢复通过。模板里的 `@open-change` 与 `@openChange` 都编译成 `onOpenChange`，监听方不受影响。
- **CronEditor 数值草稿校验（Core / React / Vue，T30）**：值、范围起止和步长的草稿现在参与校验，非整数或空草稿立即显示该字段的本地化错误。失焦后 React `onChange` 与 Vue `update:modelValue` 给出 `null`，`onValidate` 与 `validate` 事件发出带字段的无效结果，隐藏表单值清空，改正后恢复有效。数值输入失焦时总会发一次校验事件。
- **Cron 不可能的日期（Core，T30）**：`0 0 31 2 *` 这类日期组合判为无效并给出本地化文案，`cronFormValue`、`describeCronExpression`、`nextCronRun` 对它返回 `null`。带显式星期分支的 OR 语义不变。新增导出 `validateCronDraft`。
- **CronEditor 外部值同步（Core，T30）**：`seedCronFieldDraft` 与 `seedCronFieldDrafts` 的数值 sticky 模式只在与该字段 token 形状一致时保留，`custom` 照旧。父级重置受控值后，编辑器按外部表达式显示并校验。
- **通知卡片点击（Core / React / Vue，T31）**：新增 `onCardClick`，以 `{ id, close }` 处理卡片非交互区域的点击，可与主按钮 `onClick`、`actions`、`actionNode` 同时使用。按钮和链接的点击不触发它，卡片不成为焦点目标，也不自动关闭。命令式 `notification.*` 同样支持。
- **NotificationBell 组合操作（Core / React / Vue，T32）**：支持单项点击、批量已读、查看全部、受控与非受控打开、加载与空态，以及 trigger / footer 扩展点，保留 `onItemReadChange`。单项点击与查看全部先关闭面板再回调，查看全部入口只在提供回调时出现，文案缺省取 locale 的 `notificationCenter.viewAllText`。Vue 补齐 `update:open`、`open-change`、`item-click`、`mark-all-read` 与 `view-all` 事件，取代 3.0 的 C177-F04，根节点仍然没有 `open` 属性。
- **NotificationBell 焦点规则（React / Vue，T32）**：面板关闭后，焦点没有落点时才回到触发器，回调里移走的焦点和用户点到的外部元素上的焦点保留。`defaultOpen` 挂载时不移动焦点，双端一致。自定义触发器支持键盘打开，Esc 关闭后焦点回到触发器。
- **显式空加签位置（Core / React / Vue，T33）**：`addsignPositions={[]}` 现在表示不允许加签，动作栏与「更多」菜单里的加签项都不渲染，直接传 `items` 与由 `buttonPolicy` 推导两种来源都生效。省略时仍回落到策略或默认的前后两项，`buttonPolicy.addsign.positions` 为空数组的含义不变。
- **待办准入判定（Core，T33）**：导出 `isWorkflowTaskActionable(node, task, allTasks)`，与运行时内部使用的是同一个判定。
- **DataExport 多格式点击事件（Vue，T34）**：多格式触发器把真实的点击事件交给调用方 `onClick`，与 React 一致。此前是在下拉打开时用一个合成的 `MouseEvent` 调用，事件没有 `target`，用方向键打开下拉也会触发。
- **Upload 实例类型（Vue，T36）**：`@expcat/tigercat-vue` 导出 `UploadRef`（`focus`、`submit`、`abort`、`retry`），与 React 同名同字段。
- **e2e 对齐沙箱隔离（Example / 测试，T38）**：`pnpm e2e` 与 `pnpm e2e:full` 恢复零失败。demo 沙箱在 3.0.1 去掉 `allow-same-origin` 后浮层留在预览 iframe，ContextMenu 子菜单、Gallery 预览、Workflow 的 More 确认层、SplitButton 菜单四个场景改为在 iframe 内查找，断言不变。Playwright 的 WebKit 沿用 macOS Safari 的默认行为，普通 Tab 跳过按钮、点击不聚焦按钮，相关用例改用 Alt+Tab 的等效按键或键盘打开。

## v3.0.2（2026-11-18）

- **Mentions 受控输入（Vue）**：父组件拒绝更新时，输入框恢复显示 `modelValue`，后续编辑仍发出 `update:modelValue`。
- **Select Tab 焦点（Vue）**：按 Tab 关闭选项列表后，焦点留在下一个控件。
- **TagsInput 拖放（React）**：忽略从组件外拖入的内容，仍可拖动已有标签排序。
- **Dropdown 与 ContextMenu 子菜单键盘（React / Vue）**：每层声明式子菜单只处理本层的方向键，按反向键关闭当前层并将焦点交还触发项。
- **导航与图表原生监听（React / Vue）**：React ContextMenuSub、双端 NavigationMenu viewport 内容、ChartLegend 和 GaugeChart 先执行内部处理，再调用用户传入的同名原生监听。
- **Drawer、Popconfirm 与 Alert 空内容和尺寸（React / Vue）**：React Drawer、Popconfirm 和 Alert 把自定义内容里的 `false` 当作空内容。双端 Drawer 分隔条的 `aria-valuemax` 表示容器上限，方向键调整尺寸时停在该上限。
- **Popover 数字标题（React）**：标题为 `0` 时显示 `0`，不再发出缺少标题的警告。
- **WorkflowDetailShell 根名称（Vue）**：保留调用方传入的原生 `aria-label`。
- **NotificationCenter 分组已读（React / Vue）**：分组时，「全部已读」按钮只在当前组有未读条目时可用，点击后只标记该组的未读条目。
- **NotificationBell 已读事件（Vue）**：每次条目已读状态变化只触发一次 `item-read-change`。
- **ScrollArea 滑块尺寸（Vue）**：轨道配置变化后立即重算滑块的尺寸和位置。
- **Resizable 尺寸上限（React / Vue）**：未设置上限时用容器的可用尺寸作为最大值，方向键或指针调整到该尺寸即停止。
- **Splitter 折叠尺寸（React / Vue）**：非受控面板折叠后保持折叠状态并记住折叠前的尺寸，展开时恢复该尺寸。
- **Descriptions、List 与 Countdown 空内容（React / Vue）**：双端 Descriptions 与 List、React Countdown 收到 `false` 时略过对应的空容器，传入数值 `0` 时仍显示 `0`。
- **Carousel 轮播项索引（Vue）**：非受控 Carousel 的轮播项减少后再增加时，保留调整后的索引，不跳回旧索引。
- **Table 网格焦点（React / Vue）**：虚拟表格的 grid 方向键能跨过当前渲染窗口，非虚拟表格按 ArrowRight 时焦点随活动单元格同步移动。
- **Timeline 等待文案与播报（React / Vue）**：React `pendingContent={false}` 显示默认等待文案。双端在仍等待时切换到自定义节点，不播报完成。
- **OrgChart 方向键（React / Vue）**：方向键导航跳过禁用节点。
- **图表键盘、名称与属性（React / Vue / 文档）**：隐藏的图表项退出 roving tabindex，ScatterChart 隐藏点在入场动画期间仍不可见。AreaChart、BarChart 和 SankeyChart 无标题时使用本地化名称。React SankeyChart 和 WaterfallChart 转发根属性，双端都接受组件级 `locale` 和 `labels`。文档将 SankeyChart 的 `padding` 默认值写为 `16`，WaterfallChart 的 `width`、`padding`、`responsive` 分别写为 `480`、`24`、`true`。
- **PrintLayout 页高与页眉页脚（React / Vue）**：页面高度支持按 `mm`、`cm`、`in`、`px`、`pt`、`pc` 换算。React `headerRender={false}` 和 `footerRender={false}` 显示各自的后备文本。
- **ImageAnnotation 方向键监听（React / Vue）**：方向键完成内部移动后继续传给调用方监听，Enter 和 Delete 仍停止传播。
- **Dropdown 声明式菜单 Tab 关闭（React / Vue）**：按 Tab 时，即使内部焦点层已将事件标为 `defaultPrevented`，菜单仍会关闭。

## v3.0.1（2026-11-17）

- **读屏证据缺口（审查文档，E06）**：2026-11-17 用户接受缺口，E06 关闭。最佳可得证据是 hover 96 格 248 图，以及 17 个 P1 的 AX / 键盘证据。真实 VoiceOver / NVDA 输出仍缺，缺口与证据链接保留登记。证据任务剩 0 条。

- **data、charts、advanced、composite 与 X05 证据（审查文档，W10-G7）**：IAB unavailable 后使用 Playwright 1.61.1 内置 headless Chromium 149，补采 50 个组件矩阵、988 行。主矩阵按 owner 最后一行重计，原先 blocked 的 948 格改为 pass 916、partial 32、finding 0。视觉 blocked 0，键盘 blocked 0。X05 notification 01–04 的 32 格 partial 是 srcdoc 无法解析命令式模块。没有新缺陷。E01 与 E09 闭环。证据任务剩 E06，缺真实 VoiceOver / NVDA 输出。

- **form、navigation 与 feedback 证据（审查文档，W10-G6）**：IAB unavailable 后使用 Playwright 1.61.1 内置 headless Chromium 149，补采 77 个组件、1936 个原先 blocked 格。组件矩阵 W10-G6 标记为 pass 1730、partial 206、finding 0。主矩阵按 owner 最后一行重计，剩余 blocked 为视觉 / 键盘各 948，位于 data、charts、advanced、composite 与专题 X05。没有新缺陷。Affix 与 Anchor 不重采。读屏仍归 E06。证据任务剩 E01、E06、E09。

- **basic 与 layout 证据（审查文档，W10-G5）**：IAB unavailable 后使用 Playwright 1.61.1 内置 headless Chromium 149，补采 22 个组件、430 个原先 blocked 格。组件矩阵改为视觉 364 pass，键盘 416 pass、12 partial。主矩阵按 owner 最后一行重计，规范计数少掉视觉 252、键盘 300，剩余 blocked 为视觉 / 键盘各 2292。没有新缺陷。Text 04 的 title 气泡和剪贴板仍归 E06；Space 的 split 没有示例入口，E09 保留。证据任务剩 E01、E06、E09。

- **表单项空子节点（React，T10）**：未知 schema type 返回 null 时，FormItem 不再把它算成多个控件。不出现 FormItem supports a single field control，也不渲染控件。
- **任务板抓列播报（Core / React / Vue，T11）**：键盘抓取列时使用 columnGrabAnnouncementText。en-US 说出列名和 Position，不再套用卡片的 From / to 句子。
- **任务板根名称（React / Vue，T12）**：调用方传入的 role 和非空 aria-label 留在根上。空 aria-label 仍回退看板 locale。
- **流程详情数字标题（React，T13）**：title 为 0 时标题显示 0，不回退 labels.title。空标题仍用默认标题。
- **图片预览卸载（Vue，T16）**：打开预览后卸载组件会解除 Escape 处理。再按 Escape，不再关闭这次已卸载的预览。
- **拖拽示例标签（Demo，T18）**：use-drag/01 两端的 Tag 不再传 color。Tag 只使用现有 props。
- **富文本插入文案（Core / React / Vue，T24）**：bind 打开时，插入表格和图片的按钮使用 locale。zh-CN 显示「表格」「图片」，不再显示 table 和 image。

- **右键子菜单焦点（Vue，T03）**：ArrowRight、Enter 和 Space 等浮层定位完成后再把焦点送进第一个子项。从已获焦的「分享到」按 ArrowRight，子菜单可见，焦点进入「邮件」。
- **下拉 schema 子菜单（Vue，T04）**：递归子菜单触发器是 menuitem。ArrowRight 展开子菜单；外层 portal 为 false 时，子菜单留在菜单内。
- **无限滚动禁用重试（React / Vue，T09）**：错误态的 Retry 在 disabled 时不再请求。disabled 为 true 时点击不调用 onLoadMore，改回 false 后再点才请求一次。
- **页头空返回名（Core，T17）**：labels.backAriaLabel 为空串时不再盖住 locale。zh-CN 下返回按钮的名称仍是「返回」。
- **代码编辑器类型（Vue，T20）**：VueCodeEditorProps 的 theme 包含 auto，并包含 bind。
- **富文本编辑器类型（Vue，T23）**：VueRichTextEditorProps 包含 bind。
- **取色器命令式 ref（React，T26）**：ref 类型改为 ColorPickerRef。可以调用 focus、open 和 close。

- **折叠根样式（Vue，T05）**：不传 style prop、只在根上传入 style 时，根节点保留这份样式。attrs.style 不再被默认 undefined 的 props.style 盖掉。
- **组织图方向键（React / Vue，T06）**：可交互节点改为 roving tabindex。聚焦 Ada 后按 ArrowDown，焦点到 Lin，其余节点 tabindex 为 -1。
- **组织图横向方向（React / Vue，T07）**：横向布局把 ConfigProvider 的书写方向传给 computeOrgChartLayout。rtl 时节点从右向左，根节点 x 大于子节点。
- **瀑布图默认名称（React / Vue，T08）**：不传 title 时使用 waterfallChartAriaLabel。zh-CN 下 svg 的 aria-label 是「瀑布图」。
- **仪表空标签（React / Vue，T14）**：meter 名称跳过空字符串。label 为空且 title 为「压力」时，名称是「压力」。
- **图表提示 id（Vue，T15）**：VueChartTooltipProps 包含 id。把 id 传给 ChartTooltip 时类型检查通过。
- **滚动条双轴滑块（Core / React / Vue，T19）**：双轴 lg 下 thumb 的长度和偏移按缩短 14px 后的轨道计算。视口 200px 时轨道 186、thumb 93、偏移 46.5。拖动仍用真实 client 尺寸换算滚动位置。
- **组织图 bind（Vue，T21）**：VueOrgChartProps 包含 bind。
- **仪表 bind（Vue，T22）**：VueGaugeChartProps 包含 bind。
- **桑基图默认尺寸（Core / 文档 / MCP，T25）**：SankeyChart 的 width、height 注释和生成笔记改为 480 和 280。共享 BaseChartProps 仍是 320 和 200。

- **未立项观察复核（审查文档，E11）**：78 条观察里，a 2 行已覆盖不立案（C141 随 C141-F04，C181 重复键横幅随 X02-F004），b 57 行不立项，c 19 行登记为 T03–T26 共 24 条，只登记不修。P2 为 T03–T09、T11–T14、T16、T25、T26；P3 为 T10、T15、T17–T24。证据任务剩 E01、E06、E09。

- **Anchor 视觉与键盘证据（审查文档，E02、C083）**：IAB unavailable 后使用 Playwright 1.61.1 内置 headless Chromium 149，加载当前生产构建。24 格均有原始视口截图和原生 Shift+Tab、Tab、Enter、End、Home 记录；活动链接与滚动同步，焦点可离开。真实 RTL、读屏、hydration 与 E2E 仍未测。
- **离线示例图片（Example，E04、T02）**：Card 03/04、AspectRatio 01/03、ImageCompare 01–05 改用共享的仓库内 SVG。阻断外部 HTTP(S) 时，Card 16 格、AspectRatio 16 格和 ImageCompare 40 格的图片均为 complete，原始尺寸 800×500，渲染宽高大于 0。Card 与 AspectRatio 的对应视觉格改为 pass；ImageCompare 的历史 finding 保留。

- **SplitButton 首次键盘进入（React，C029-F02）**：Dropdown 保留 ArrowDown / ArrowUp 的首项 / 末项请求，等浮层定位完成并提交到 outlet 后再送焦点；跳过禁用项。双端普通页与同源 iframe portal 的首次进入、2 秒稳定焦点通过无头 Chromium 复验。
- **SplitButton Tab 后继（React，C029-F03）**：共享锚定浮层适配层在定位完成后绑定 Tab 监听，覆盖 ConfigProvider outlet 延迟挂载；菜单 Tab 关闭后到 trigger 后的 After，继续 Tab / Shift+Tab 顺序正确，双端及同源 iframe portal 复验通过。
- **TimePicker 桌面键盘选择（Vue，X01-F015）**：为桌面选项补齐 Enter / Space 绑定，沿用现有草稿选择与禁用检查。双端已聚焦 10 时选项可写入草稿，确定后提交 10:00；禁用项不选中。定向组件测试与无头 Chromium 复验通过。

- **Affix 与 RTL 证据（审查文档，E03、E05）**：IAB unavailable 后，按授权使用 Playwright 1.61.1 内置 headless Chromium 149。Affix 16 格 / 64 张 Demo 图和 8 组 / 24 张回归图通过，覆盖尺寸同步与重绑通知；Card 8 格、Carousel 16 格 RTL 共 64 图通过，Carousel 的 rAF 位移为正 X。仅 Affix 主矩阵重计，全局视觉 / 键盘 blocked 为 2756 / 2816；证据任务剩 6 条。
- **hover 与读屏缺口（审查文档，E06）**：12 组入口的双端、桌面 / 窄屏、亮 / 暗共 96 格补齐 248 图；17 个唯一 P1 ID 的 34 条双端 AX / 键盘场景及 4 次复核保留 91 图。无可调用的 VoiceOver / NVDA，AX 与 live DOM 不作为实际朗读；Text04 原生 title 气泡像素和系统剪贴板 payload、Card 外网图源 E04 仍缺证。临时壳的背景、错误浮层与滚动未稳定等无效尝试均保留披露。
- **键盘复验重开（审查文档，C029-F02、C029-F03、X01-F015）**：React SplitButton 首次 ArrowDown 后焦点留在 trigger，进入菜单后 Tab 返回前锚点；Vue TimePicker 已聚焦选项的 Enter / Space 不写入草稿。沿用原编号登记 3 条 P1，未改组件、Demo 或测试；Vue SplitButton 稳定后的首次进入与 Tab 后继通过。

- **证据链接整理（审查文档，E07）**：Upload / ConfigProvider 报告的 29 / 38 条证据链接逐条通过。Upload 未落盘的 verification.json 与收尾 429、ConfigProvider 找不到原件的旧 Vue 桌面截图均如实披露；旧截图缺失环节无法确认，保留历史统计与现存文字记录。
- **发现索引补齐（审查文档，E08）**：FINDINGS 主表覆盖全部 564 个唯一编号，564 个主报告锚点逐条通过；C093 DropdownItem 主责数按 INVENTORY 与 FILE-COVERAGE 改为 0，保留原表误记 2 的说明。
- **组级关联回填（审查文档，E10）**：九组 README 按已完成共性根因与原跨组件清单回填 93 条关联，873 条目录相对链接通过。组级验收由 pending 改为 needs-evidence，真实浏览器与读屏缺口保留；证据任务从 11 条减至 8 条。

- **流程设计数字 0（React / Vue，C181-F03）**：部门领导 level 和上级链 upTo 从 2 改成 0 后发出 0。空输入仍回落 1。
- **流程设计审批人 0（Core，C181-F04）**：审批人只有 `{ id: 0 }` 时不再报 empty_approvers。id 为 `"0"` 和带名字的 0 仍通过。
- **操作条权限（Core，C184-F02）**：permission 数组里的码必须全部等于当前 viewerRole 才可见。`['approver', 'finance']` 对 approver 不可见，单独 `approver` 仍可见。
- **CLI dry-run（CLI，X03-F01）**：没有可移植示例时 `add --dry-run` 打印 Skipped。Button 仍预告 Would create。
- **MCP 示例描述（MCP，X03-F02）**：`tigercat_example` 改为返回文档小节，不再称与 `tigercat add` 使用同一文本。
- **环境检查入口（工具链，X06-F04）**：CLI 与 MCP 没有 exports 时检查 main 和 bin。`dist/index.js` 缺失时 `pnpm dev:check` 报缺产物，产物在时仍通过。
- **发布检查临时目录（工具链，X06-F05）**：`publish:check --published` 返回后删除外层 `tigercat-publish-check-` 目录。

- **通知铃开关（Vue，C177-F04）**：去掉半成品的 update:open，不补受控 open。点开后父级收不到 update:open，根节点上也没有 open。
- **通知中心全部已读（React / Vue，C178-F03）**：分组时回调首参是当前分组键，条目只含该组未读。平铺列表仍传 undefined。
- **Schema 表单重置（React / Vue，C179-F03）**：Reset 不再多发一次模型更新。默认 Ada 改成 Grace 后再重置，update:modelValue 与 onChange 各只收到一次 Ada。
- **Schema 表单名称（React，C179-F04）**：根上先保留调用方 aria-label，ariaLabel 仍优先。WorkflowDesigner 与 WorkflowDetailShell 同样先留调用方名称。
- **任务板泳道（Core / React / Vue，C180-F02）**：折叠状态和列表 key 改用 treeKeyId。泳道 id 为 1 与字符串 1 时，收起 Num 只藏 Alpha，Beta 还在，React 不再报重复 key。
- **任务板键盘抓列（React / Vue，C180-F03）**：列头 Enter 后列带 opacity-50。列和卡片 id 同为 same 时，卡片不出现 ring-2。
- **流程设计摘要（React / Vue，C181-F01）**：摘要按钮点击不再冒泡到卡片。点 Submit 的开始节点，select 只收到一次 start。
- **流程设计运算符（React / Vue，C181-F02）**：分支运算符 aria-label 使用 labels.branchOperatorLabel，缺省仍是 Operator。传入「比较符」时 select 名称含「比较符」。

- **动态流生成说明（文档 / MCP，C170-F05）**：说明不再提 #dot、renderDot，Uses 含 VirtualList 与 Button。ActivityFeed 示例不再附数据表 Custom Filters。
- **应用壳粘性页头（文档 / Demo，C171-F03）**：说明写明 headerSticky 只有 fullHeight=false 才让 Header 带上 sticky。两端 Demo 01 传 fullHeight=false，并保留 headerSticky。
- **受理人选项类型（Core / React / Vue，C172-F07）**：删除 AssigneeOption。文档、Demo、组件和 filterAssignees 只用 AssigneePickerOption，id、name、department 只定义一次。
- **聊天窗虚拟行高说明（Demo，C173-F04）**：两端 chat-window/02 不再写「固定行高」，改为按估计高度开窗、行高动态量。
- **评论管理按钮文案（Core / React / Vue，C174-F06）**：editable 的编辑和删除按钮走 locale。zh-CN 为「编辑」「删除」，不再是 edit、delete。Vue 导出类型含 editable 与 rich。
- **空查询对象（React，C175-F04）**：query 为 {} 时不画查询区，也没有 Reset，与 Vue 一致。
- **向导尺寸说明（文档 / MCP，C176-F02）**：FormWizard 的 size 写成 sm|md|lg，默认 md，不再写 small|default。
- **向导根名称与角色（React / Vue，C176-F06）**：非空 aria-label 用作根名称，undefined 或空串仍是 Form wizard。调用方 role 不覆盖，根保持 group。

- **代码编辑器描述（Vue，C159-F02）**：不包 FormItem 时保留调用方 aria-describedby。传 hint 时 textarea 仍是 hint；与 FormItem extra 并存时同时包含 hint 和 extra 的 id。
- **拖拽列表子节点（React / Vue，C160-F05）**：实时区域和拖拽预览移出 ul。渲染和拖拽过程中，ul 的直接子节点只有 li，悬停仍播报 from item 1 to item 2。
- **文件管理器空文案（React / Vue，C161-F03）**：不再把英文 Empty folder、No data 当成未设置。zh-CN 下把 fileManager.emptyText 设成 Empty folder 时，空列表显示 Empty folder。
- **Markdown 粘贴标记（Core，C164-F04）**：htmlToMarkdown 把 b、i 映射成粗体和斜体。粘贴 `<b>bold</b><i>item</i><strong>s</strong>` 后保留 `**bold**` 和 `*item*`，不再只剩文字。
- **虚拟表格行键说明（Core / 文档 / MCP，C169-F05）**：注释写明没有 id 的行仍参与选择，选择 key 是 `tiger-row:<index>` fallback。点击无 id 行仍发出 tiger-row:0。

- **散点图默认名称（React / Vue，C155-F01）**：不传 title 时使用 scatterChartAriaLabel。zh-CN 下 svg 的 aria-label 是「散点图」；title 为「季度」时名称是「季度」。
- **散点图图例标签（React，C155-F04）**：showLegend 且只传 onPointClick 时图例项是 DIV，与 Vue 一致。点击第一点 onPointClick 只调用一次。
- **旭日图默认名称（React / Vue，C156-F01）**：不传 title 时使用 sunburstChartAriaLabel。zh-CN 下 svg 的 aria-label 是「旭日图」；title 为「区域」时名称是「区域」。
- **矩形树图默认名称（React / Vue，C157-F01）**：不传 title 时使用 treemapChartAriaLabel。zh-CN 下 svg 的 aria-label 是「矩形树图」；title 为「份额」时名称是「份额」。
- **矩形树图方向键（React / Vue，C157-F02）**：方向键改走几何邻居。两片叶子并排且只传 onNodeClick 时，聚焦第一块按 ArrowDown 焦点留在第一块，按 ArrowRight 才到第二块。
- **组织图节点文字（Core / React / Vue，C151-F02）**：文字基线按 72px 设计高度缩放到 nodeHeight。nodeHeight 为 48 且节点有 label、title、subtitle 时，画出的每行 y 都小于 48，放不下的行不画。
- **雷达图默认名称（React / Vue，C153-F01）**：不传 title 时使用 radarChartAriaLabel。zh-CN 下 svg 的 aria-label 是「雷达图」；title 为「能力」时名称是「能力」。
- **雷达图系列类名（React / Vue，C153-F03）**：系列 className 写到该系列的 g 上。className 为 series-extra 时两端 class 都含 series-extra。
- **雷达图负值提示（Core / React / Vue，C153-F04）**：负值保留原 datum，不再合成 0，半径仍为 0。默认提示在点缺失且值为负时返回空，不再显示「速度: 0」。自定义 tooltipFormatter 仍收到原 datum。
- **桑基图 responsive 默认（Core / React / Vue / 文档 / MCP，C154-F03）**：SankeyChartProps 单独声明 responsive，默认 true。省略该 prop 时外壳带跟随容器宽度的 class。共享 BaseChartProps 仍是 false。
- **桑基图 Vue 类名（Vue，C154-F04）**：根节点先展开 attrs，再合并 attrs.class 与 className。className 为 prop-class、class 为 attr-class 时根 class 同时含两者。

- **仪表非法区间（Core / React / Vue，C148-F03）**：min 不小于 max 时只画一个刻度。min 100、max 0、tickCount 4 时刻度标签只有 100，aria-valuemin 不大于 aria-valuemax。
- **仪表装饰节点（Vue，C148-F04）**：轨道、弧、刻度、针、圆心和文字都带 aria-hidden="true"，DOM 与 SSR 字符串一致。
- **仪表分段渐变（React / Vue，C148-F05）**：segments 存在时 value 弧使用纯色，不再引用 url(# 渐变。注释里的 Ignored when segments is set 保持不变。
- **热力图行标签方向（React / Vue，C149-F04）**：ConfigProvider dir 为 rtl 时，行标签在绘图区右侧且 text-anchor 为 start，列仍从左到右。
- **热力图默认名称（React / Vue，C149-F05）**：不传 title 时使用 heatmapChartAriaLabel。zh-CN 下 SVG 的可访问名称是「热力图」。
- **热力图空格颜色（Core，C149-F06）**：缺数据格子的 fill 改为 var(--tiger-surface-muted)，暗色跟随该 token。canvas 只在变量没有计算出颜色时回落到 #f3f4f6。
- **折线图默认名称（React / Vue，C150-F02）**：不传 title 时使用 lineChartAriaLabel。zh-CN 下 svg 的 aria-label 是「折线图」，SSR 字符串里也有。

- **图表 responsive 默认说明（Core / 文档 / MCP，C138-F02）**：Area、Bar、Funnel、Gauge、Heatmap、Line、Pie、Radar、Scatter、Sunburst、TreeMap 的 responsive 注释与生成表改为默认 true，与两端省略该 prop 时的行为一致。共享 BaseChartProps 仍是 false。
- **坐标轴 aria-hidden（React，C140-F01）**：ChartAxis 根节点保留调用方传入的 aria-hidden；未传时根上没有该属性。
- **画布初始尺寸（Vue，C141-F04）**：ChartCanvas 在 width 与 height 都为 0 时，挂载后发出一次 resolved-size-change，尺寸为 320×200。
- **图表提示空换行（React / Vue，C145-F03）**：content 只有换行时不再挂载 role=tooltip，与空字符串一致；一行仍是文本，a 换行 b 仍渲染列表。
- **漏斗渐变说明（Core / 文档 / MCP，C146-F03）**：gradient 注释和生成表改为沿漏斗方向渐变，不再写垂直。
- **图表内边距说明（Core / 文档 / MCP，C146-F04）**：Funnel、Gantt、Gauge、Org、Pie 的 padding 注释与生成表改为默认 24，Radar 为 36。
- **甘特任务名裁切（Vue，C147-F04）**：任务名超出标签栏时用 clip-path 裁切，矩形按 labelX、labelWidth 和布局高度建立。

- **Tour 方向（React / Vue，C130-F03）**：气泡按合并 locale 的方向定位。ConfigProvider 为 rtl 时，显式 direction ltr 的 popover left 为 400px；locale id ar-SA 推断为 rtl，left 为 440px。
- **Calendar 周次角色（React / Vue，C131-F02）**：月网格的周次单元格改为 rowheader，每行仍是 8 个表头或单元格。
- **Collapse 内容壳（Core / React / Vue，C133-F02）**：内容壳去掉未使用的 max-height、opacity 过渡，只保留 overflow-hidden。
- **Countdown 挂载播报（Vue，C134-F02）**：剩余时间在挂载时立即播报一次。已结束且 interval 为 0 时，礼貌区是 Countdown 00:00:00。
- **DataExport 单格式名称（React / Vue，C135-F04）**：只有一种格式时保留调用方 aria-label；多种格式仍使用 triggerAriaLabel。
- **Table 卡片虚拟说明（Core，C136-F03）**：类型注释写明卡片树忽略 virtual，只有 cardItemHeight 为正数才开窗。运行逻辑不变。
- **Timeline 时间属性（React / Vue，C137-F02）**：datetime 只写 YYYY-MM-DD、HH:mm 或 ISO 日期时间。文案「第一步」不再写入 datetime。

- **Alert 取消关闭（React / Vue，C117-F04）**：close 事件的 preventDefault 阻止关闭、可见性回调与焦点移动，保留原有未取消路径。
- **Drawer 首帧遮罩（React，C118-F03）**：层登记移到 layout effect，首次绘制即带遮罩；服务端仍不登记层。
- **Drawer 描述引用（Vue，C118-F05）**：优先保留调用方 aria-describedby，未传时仍回退默认槽内容 id。
- **Drawer 键盘调整（React / Vue，C118-F06）**：resizable 分隔条进入 Tab 顺序，方向键复用 10px 步进与 80px 下限，补齐 separator 值属性。
- **Loading 类名落点（React / Vue，C119-F02）**：有子节点时自定义 class 统一只作用于区域根，全屏时不再重复落到浮层。
- **Loading 首帧遮罩（React，C119-F03）**：门闩订阅与同步在 layout effect 完成，delay=0 时首次绘制即遮罩并 inert 内容。
- **Progress 成功状态说明（Core / 文档 / MCP，C128-F02）**：status 注释及生成笔记写明 success 把显示值收到 100 并关闭 indeterminate，运行逻辑不变。
- **Tour 关闭名称说明（文档 / MCP，C130-F02）**：生成笔记写明关闭钮可访问名会回退到 locale.common.closeText，回退顺序不变。

- **滚动章节示例回调（Demo，C110-F03）**：React scroll-spy/02 的说明改为实际公开回调 onActiveKeyChange。
- **命令面板最近项说明（Core / 文档，C111-F05）**：recentIds 仅在空查询时排前；非空查询继续按相关度排序，未命中项不回插。
- **命令面板服务端选中（React，C111-F06）**：渲染期选中首个启用结果，SSR 首帧即输出 aria-selected 与输入框 aria-activedescendant；effect 只做选中项滚动定位。
- **纵向页签嵌套滚动（Core / React / Vue，C114-F03）**：按滑动轴检查 overflow 与滚动尺寸，纵向面板内的滚动容器阻止标签切换。
- **页签本地化方向（React，C114-F05）**：tablist 写入合并 locale 的方向，仅传组件 rtl locale 也与 Vue 一致。
- **页签关闭与尺寸示例（Demo，C114-F06）**：两端 Demo 02 移除关闭时的 activeKey 改写，保留组件选出的后一项；Demo 04 文案改为 size=sm。
- **树节点 key 说明（Core / 文档 / MCP，C116-F04）**：类型注释及生成文档明确数字 1 与字符串「1」标识不同节点。
- **树搜索框名称（React / Vue，C116-F06）**：内置搜索 input 增加本地化 aria-label，zh-CN 下为「搜索」。

- **返回顶部帧取消（Core，C085-F01）**：立即 update 前取消待执行帧，schedule → update → cancel 后不再残留回调。
- **上下文菜单项身份属性（React，C089-F02）**：在 Item 边界消费 itemKey，SSR 与原生元素不再输出未知属性或触发 React 告警。
- **下拉菜单项身份属性（React，C093-F01）**：DropdownItem 显式消费 itemKey，避免向原生 button / a 透传 itemkey。
- **菜单 key 契约说明（Core / 测试，C098-F04）**：注释和测试名明确数字 1 与字符串「1」不同，运行逻辑与断言不变。
- **无标题页头命名（React / Vue，C108-F01）**：没有 title 时保留调用方传入的 aria-labelledby，有标题时继续关联内部标题。
- **分页当前页事件（React，C109-F05）**：非受控分页点击当前显示页不再触发 onChange，与 Vue 一致。
- **分页尺寸说明（Core / Demo，C109-F07）**：size 默认值注释改为 md，两端 Demo 03 说明统一为 sm / md / lg，并更新生成文档。
- **嵌套章节属性（React / Vue，C110-F02）**：React 用既有递归查找取当前项 href，Vue 使用相同共享 section 模型输出 active 与 behavior 属性。

- **预览打开索引（React，C014-S01）**：ImagePreview 渲染直接采用受控 currentIndex，Gallery 选择第二张后 Enter 打开的首次提交就是第二张与 2 / 3。
- **窄屏预览工具栏（Core，C014-V01）**：按内容宽度分配工具栏空间，计数不换行、按钮不压缩；Gallery、Image、ImageGroup、ImagePreview 共用修复。
- **比较器无变化事件（Vue，C017-F02）**：发事件前比较归一化位置，0 再按 Home、100 再按 End 不再发 update:position / change。
- **比较器拖动测试（测试，C017-F03）**：取消与 preventDefault 用例从手柄起拖并断言 dragging=true；临时去掉取消回写或阻止守卫时，旧用例通过、修正后失败。
- **纵向比较器端点焦点（Demo，C017-V01）**：双端 Demo 02 增加上下留白，Home / End 时手柄与 4px 焦点环均留在预览内。
- **比较器叠图标题（Core / React / Vue，C017-V02）**：前后标题统一使用半透明深色衬底与白字，保留标题与滑块 value text。

- **ConfigProvider RTL 属性说明（文档 / MCP，C001-F004）**：i18n 方向解析说明改为 explicit dir prop，与公开属性一致。
- **Badge 默认零值与位置说明（Demo / 文档 / MCP，C007-F04）**：两端 Demo 和生成笔记写明 standalone 默认显示 0，位置只用 top-start、top-end、bottom-start、bottom-end。
- **Demo 外壳焦点留白（Demo，C013-V01）**：两端「编辑源码」按钮加入 16px 上下滚动边距，为自然 Tab 聚焦及 4px 焦点环留出空间；happy-dom 与几何核对通过，IAB 受子代理限制，窄屏真实复验待补。
- **Rate 示例行名称（Demo，C026-V01）**：两端 Demo02/03 的 slider 名称带上 sm、md、lg、count、自定义、只读、禁用描述。
- **Rate 只读导航按键（React / Vue，C026-V04）**：只读 Home、End 与方向键取消默认滚动，值仍为 4.5，焦点保持；双端回归先红后绿。

- **Figma 行高变量（Core，X02-F005）**：生成器将四个行高变量名映射为 `--tiger-primitive-font-lh-*`，167 个 Figma 变量均对应 tokens.css 的声明。
- **Card 键盘点击事件（React / Vue，C034-F07）**：根节点 Enter / Space 激活走原生 click，onClick 收到符合点击契约的事件，不再收到 keydown。
- **AutoComplete 空值注释（Core，C052-F04）**：AutoCompleteOption.value 注释与 Props 统一，空串表示未提交。
- **ColorSwatch 初选说明（Demo，C057-F07）**：两端 01 示例说明改为初选警告色，与 `#f59e0b` 初值一致。

- **组件文档索引（文档·生成器，X04-F01）**：生成索引和 Vue/React 框架索引改为打开 `shared/props/{kebab}.md` 与 `examples/{kebab}.md`。Form、Layout 仍指向内嵌标题的分类页。command-apis 改为指向 message、loading-bar、notification-container 三份拆页。
- **预发布 latest 修复（工具链，X06-F01）**：publish-on-tag 不再写死 `STABLE=2.9.4`，改用五个包 version 里最后一个不含预发布号的版本。当前是 3.0.0。
- **发布前核对标签（工具链，X06-F02）**：changeset publish 之前读取五个包的 version，与标签去掉 `v` 之后不一致就失败退出。
- **Vitest 子路径别名（测试，X06-F03）**：补上 React `useFullscreen` 和两端 `notification`（NotificationRoot）别名，具体别名排在根包别名之前。
- **README 版本（文档，X07-F01）**：根 README 与 Vue、React 包 README 改为当前版本 3.0.0，安装、CLI、MCP 命令去掉 `@next`。
- **Carousel 迁移说明（文档，X07-F02）**：3.0 迁移指南改为水平轨道位移随 `dir` 改符号，RTL 为正，与 `getScrollTransform` 一致。
- **3.0 preview.1–6 标题（文档，X07-F03）**：CHANGELOG 补上 3.0.0-preview.1 到 preview.6 的独立标题。preview.3–6 取已发布 changeset；preview.1 与 preview.2 没有对应 changeset，不新编组件变更。

- **通知铃未读播报（React / Vue，C177-F01）**：未读数从 1 改成 3 后 live 文案是 3 unread，全部已读后是 0 unread，zh-CN 是「1 条未读」。
- **通知铃打开焦点（React / Vue，C177-F02）**：全部已读时点开铃铛，焦点落在本实例面板内可聚焦的控件，而不是禁用的 Mark all as read。
- **通知铃条目类型（Core / 文档 / MCP，C177-F03）**：NotificationBellItem 删除。items 改为 NotificationItem[]，并增加 onItemReadChange；Vue 事件名仍是 item-read-change。生成 Props 写出该事件。
- **通知中心空分组（React / Vue，C178-F01）**：传入 groups=[] 时角标、全部已读和列表只看分组内条目；此时计数为 0、全部已读禁用。loading 走居中 Loading，没有遮罩和 inert。
- **通知中心单条已读播报（React / Vue，C178-F02）**：不传 manageReadState 时，点 Mark as read 两端都播报已读；再标回未读后礼貌区是 Marked 1 as unread，不再停在 Marked 1 as read。
- **时间线停放后加签（Core / React / Vue，C183-F01）**：pendingAfterAddsign 写出加签人和意见，例如专家、稍后补签；空对象不显示。真实临时加签节点仍显示位置词 After。
- **加签多人提交（React / Vue，C184-F01）**：加签保持 multiple，先点 Lin 再点 Expert 后确认，assignees 含两人。转交仍是单选。

- **表单向导步变化（文档 / Demo，C176-F01）**：生成说明改为 Vue 听 step-change、React 听 onStepChange；vue 02 用 step-change 清掉「流程已完成」。
- **表单向导禁用步（Core / React / Vue，C176-F03）**：disabled 只禁止进入，描述仍是 Later；Next 只跨过 skipCondition。
- **表单向导外部切步（React / Vue，C176-F04）**：父级把 current 从 0 改成 1 时重拍快照，model 已从 a 改成 b 也不弹离开框。
- **表单向导完成校验（React / Vue，C176-F05）**：确认步没有字段时，Finish 整表校验失败会把 Email is required 写进 role=alert。
- **任务板泳道折叠（React / Vue，C180-F01）**：有 onSwimlaneCollapse 时事件照发，本地折叠仍写入，aria-expanded 变 false，泳道卡片离开 DOM。
- **流程详情空槽（React / Vue，C182-F01）**：注释、空白和空串不算内容，不渲染 form/tabs/action，header 回退 Approval；数字 0 仍显示。

- **查询条与 SchemaForm 接线（Core / React / Vue / Demo / 文档 / MCP，C175-F01、C175-F02、C175-F03、C175-F05、C175-F06、C179-F01、C179-F02）**：查询区重置按钮走 table locale，zh-CN 为「重置」。React 受控 name 重置后输入框、onReset 和行集仍是 Ann。Vue 后传入或替换的 query.api.getQueryValues 仍是 function。两端 data-table-with-toolbar/02 关闭不筛表的搜索框。生成的 Custom Filters 示例让 Input onChange 直接收值。input 的 maxLength 与 prefix 传到控件；DatePicker 没有的 picker、showTime 移出允许列表，未知参数按键各自警告。生成示例和优先列表改用 Vue modelValue、React value。

- **聊天窗与评论串（Core / React / Vue / Demo / 文档 / MCP，C173-F01、C173-F02、C173-F03、C174-F01、C174-F02、C174-F03、C174-F04、C174-F05）**：不传 virtual 时满 40 条自动开窗，传 false 仍是普通 log；类型注释和生成 Props 默认写 auto (>=40)。Vue 关掉自动滚动后，挂载一帧 scrollTop 为 0。React 虚拟模式下同一条正文从 hello 改成 hello world，礼貌区跟着更新。replyPlaceholder 为「写下回复」时，两端行内回复框 aria-label 也是「写下回复」。Vue 的 onReply 同步抛错后根草稿仍是 top。两端 02 从根输入框发送 top 后列表出现 top。只传 onMore 就显示 More actions。nodes 里两个 id 为 a 时 alert 为 Duplicate comment id a，且只有一篇 article。

- **受理人选择器键盘、过滤与文档回写（Core / React / Vue / 文档 / MCP，C172-F01、C172-F02、C172-F03、C172-F04、C172-F05、C172-F06）**：搜索框方向键把活动项从 Ada 移到 Bea，名称不再与列表相同。点击 Cy 后 Enter 作用在 Cy，不会把 Bea 加进已选。三人名单搜索 zzz 显示 No results found，zh-CN 为「暂无结果」；options 为空仍是 The directory is empty /「目录为空」。选中 Cy 和 Bea 后搜索 Design 仍显示 2 selected。30 人按 End 时列表含 overflow-auto 和最大高度，最后一人滚进容器。生成 Props 与示例写明 Vue v-model:selected-ids 和 React onChange。

- **动态流开窗与应用壳页签（Core / React / Vue / 文档 / MCP，C170-F02、C170-F03、C170-F04、C171-F01、C171-F02）**：开窗后自定义分组头仍显示 CUSTOM-HEADER。groupByDate 按调用方时区归组，UTC 下 2024-05-02T20:00:00.000Z 归到 2024-05-02，section 含 Evening。loadError 显示本地化说明和重试，zh-CN 为「无法加载更多动态。」和「重试」，点一次再请求 1 次。AppShell 正文只在选中的 tabpanel 内。breadcrumbExtra 与 tabsExtra 和数组一起渲染，空数组只留自定义节点。

- **富文本链接、纯文本与图片（Core / React / Vue，C167-F02、C167-F03、C167-F04、C167-F05、C167-F06、C167-F07）**：zh-CN 链接表单占位为「输入链接地址」，打开后聚焦输入框。plain 模式受控回写 Hello world 后编辑区不再残留 strong。只有图片时 isContentEmpty 为 false 且不显示占位，空段落仍算空。粘贴被拒图片的 live 公告走 locale，zh-CN 为「图片未粘贴。」。Vue 先调用调用方的 keydown 与 blur，再跑内部热键，paste 与 click 仍到达。HTML 转 markdown 时，alt 写在 src 前或后都留在方括号里。

- **打印纸面墨色与虚拟表窗口（Core / React / Vue / 文档 / MCP，C165-F01、C165-F02、C169-F02、C169-F03、C169-F04）**：页眉、页脚和分页符标签改用纸面墨色 #111827，暗色主题不再把它们改成次级浅色。横向纸张的 bind 预览按纸高和 20mm 边距计页，landscape 且 contentHeightMm 为 250 时至少两页，预览节点带 print:hidden。VirtualTable 的 overscan 传入纵向窗口。virtualItemHeight 的运行时、类型注释和生成 Props 默认对齐为 40。React 与 Vue 一样，未传 pagination 时关闭，传入 pageSize 5 时两端都渲染 5 行并显示分页导航。

- **无限滚动文案与 Markdown 窗格（Core / React / Vue / Demo，C163-F01、C163-F02、C163-F03、C164-F01、C164-F02、C164-F03）**：错误和重试走 infiniteScroll locale，传入文案优先。container 滚动根可被 Tab 聚焦并带焦点样式，默认视口根不加 tabindex。两端 Demo 01 写明第一页 12 条、容器根、内容不满时不自动连拉。Vue 窄屏 split 可在编辑和预览之间切换，目录按钮聚焦编辑器自身，组合输入期间不执行格式热键。

- **文件列表高度与标注键盘（React / Vue，C161-F01、C161-F02、C162-F01、C162-F02）**：FileManager 回退高度改为 min-height，空根不再写内联 height: 20rem，Vue 的高度类可以换掉这层下限；bind 打开按名称交回 FileItem。ImageAnnotation 从 listbox 按方向键先聚焦当前项或第一项，形状上的方向键不再冒泡。bind 移出公开 props，私有推动按钮删除。

- **编辑器缓存与列表拖拽（Core / React / Vue，C159-F01、C160-F01、C160-F02、C160-F03）**：高亮缓存区分同名高亮器的函数引用；Drag 默认项支持聚焦与键盘拿起、移动、放下，同列表和跨列表悬停播报保留正确项号；React 根保留原生属性、样式和点击。

- **图表标签、画布参数与头像示例（React / Vue / Demo，C151-F01、C154-F01、C154-F02、C158-F01、C158-F02）**：桑基节点和瀑布柱使用布局 label 作为可访问名称；两图透传 padding/desc，保留默认 16/24；OrgChart 02 示例改用 HTTPS 头像。

- **图表数值与播报（Core / React / Vue，C146-F02、C149-F02、C149-F03、C150-F01、C153-F02）**：漏斗比例跳过非正值阶段；热力图 SVG 与 canvas 均保留完整数值表；折线系列面积与透明度覆盖图表默认并同步零基线；雷达图一次激活只触发一次系列回调。

- **Gantt 日期范围与 Gauge 数值（Core / React / Vue / Demo / 文档 / MCP，C147-F02、C147-F03、C147-F05、C148-F01、C148-F02）**：Gantt 的日期式 maxDate 包含当天，外壳与画布共用 responsive（默认 false），双端 02 示例支持拖拽回写。Gauge 文字与 ARIA 使用夹取值；反向弧与分段修正方向，整圈拆段并拒绝超 360°。

- **图表键盘焦点（React / Vue，C147-F01、C149-F01、C150-F03、C152-F01、C155-F02、C155-F03、C156-F02）**：方向键同步任务、格子、点与弧的 roving tabindex；关闭提示或已有选中时仍可导航，热力图 canvas 名称跟随当前格；饼图与非圆形散点从整张 SVG 查询焦点目标。

- **图表图例隐藏与动画（Core / React / Vue，C138-F01、C139-F01、C139-F02、C146-F01）**：隐藏图形不再响应指针或进入点焦点与最近邻扫描，层级图同时屏蔽隐藏根的后代；BarChart 按每根柱显示和切换图例；共享图表动画规则接入 Tailwind 插件，并修正无效 easing 引用。

- **图表基础层（React / Vue / 文档 / MCP，C141-F01、C141-F02、C141-F03、C144-F01、C145-F01、C145-F02）**：Vue ChartCanvas 接受字符串 style，两端保留调用方 ARIA 引用，显式 aria-label 优先于 title；生成说明对齐固定 role=group。ChartSeries 不再用空 paint 清掉调用方 fill/stroke。Vue ChartTooltip 仅在有 dismiss 监听时拦截 Escape，两端 SSR 首次坐标均保留 x/y，挂载后再定位。

- **Timeline pending 播报（React / Vue，C137-F01）**：元素 pendingContent 不再被 String() 成 [object Object]。Vue 使用 pending 槽时，live region 不再播报被槽替换的 Loading...。

- **Table 排序面板与 grid 焦点（React / Vue，C136-F01、C136-F02）**：传入 sorts（含空数组）不再把 W9 面板挂进文档，多列排序改由表头完成。开启 grid 后 ArrowRight 把焦点移到下一格；到边界时不拦截按键。

- **DataExport 默认三项与 customExport 载荷（Core / React / Vue / Demo / 文档 / MCP，C135-F01、C135-F02）**：笔记与两端 Demo 写默认 xlsx、csv、markdown，多格式菜单含 Export CSV，触发器名走 triggerAriaLabel。隐藏 secret 时 customExport 收不到 secret 和 render-only 列，name 为 X:Ada。

- **Countdown timer 可访问名（React / Vue，C134-F01）**：无 title、interval 为 0、ariaLabel 为「付款倒计时」时，timer 可访问名是 00:00:05，根节点仍用 ariaLabel。React 未传 ariaLabel 时保留调用方的 aria-label。

- **CollapsePanel 收起态 aria-controls（Vue，C133-F01）**：默认收起的标题按钮不再写 aria-controls；展开后等于 region 的 id。关闭仍即卸载。

- **Calendar 生成示例（文档 / MCP，C131-F01）**：Vue 示例改为 `<Calendar v-model="date" />`。组件只声明 modelValue，照示例挂载可以选中日期。

- **Splitter 比例延续与折叠恢复（Core / React / Vue，C051-F01、C051-F02）**：容器 804、gutter 4、sizes=[200,600] 经 ArrowRight 后移除 sizes 仍为 210/590。sizes=['30%','70%'] 不回写时，ArrowRight 后容器增至 1604 约为 500/1100。sizes=['30%'] 且 collapsible 时，第二 pane 折叠再展开恢复为 560px。

- **Space 分隔符与 verticalSize 说明（Core / React / Vue / 文档 / MCP，C050-F01、C050-F03）**：split 先展开 Fragment 并去掉注释。Vue v-for 三项出 2 个分隔符，v-if=false 只剩 B 时无前导分隔符；React 三项 Fragment、Fragment(A,B)+C 同样各出 2 个分隔符，空 Fragment 后的 B 没有前导分隔符，数字 0 仍保留。verticalSize 注释改为数值 size 输出 gap:40px 简写，该属性只覆盖行间距。

- **Skeleton 预设、行数与加载后宿主（Core / React / Vue / 文档 / MCP，C049-F01、C049-F02、C049-F03）**：只传 preset=avatar 时两端输出 rounded-full w-10 h-10，显式 variant 优先，preset 不再进入 DOM。rows 使用 resolveSkeletonRows，rows=8 渲染 6 条，rows=2.5 且 paragraph 渲染 2 条且末行 60%，Infinity 回退为 1 条。loading 从 true 改为 false 后根保留 id、class、padding、aria-describedby、data 与点击，并撤下骨架的 aria-hidden 与 status。

- **Sidebar 零宽隔离与展开 tabindex（React / Vue，C048-F01、C048-F03）**：React 零宽折叠时最后写入 inert、aria-hidden=true、tabindex=-1，调用方冲突值不能覆盖；展开态继续透传。Vue 只在 fullyHidden 时强制 tabindex=-1，展开且传入 0 时 SSR 保留 tabindex=0。

- **ScrollArea 焦点、ARIA、RTL 与原生条（Core / React / Vue / Demo，C047-F01–F06）**：溢出且 scrollbar 为 hidden 或 nativeBars 时，两端 viewport 保留 tabindex、region 与名称，gutter 只在自定义条出现时留白。aria-describedby 与 aria-busy 转到 viewport，显式名称仍可覆盖。Vue 静态字符串 tabindex=-1 在溢出时保持 -1。RTL 负值模型在 scrollLeft 从 -1 到 0 时进度停在起点，正反换算使用同一模型。默认 auto 且已测量并溢出时隐藏原生条，nativeBars 不隐藏。两端 Demo02 改为 axis 为 both。

- **Resizable 手柄焦点、上限与名称（Core / React / Vue / 文档 / MCP，C045-F01、C045-F02、C045-F03、C045-F04）**：生成笔记与 MCP 写明未禁用的边手柄和角手柄都进入 Tab。未传最大值时 `aria-valuemax` 取当前值，不再落到隐式 100。仅 style 为 320×180 时，right 为 320、bottom 为 180。根节点 `aria-labelledby` 不再清空手柄的 locale 名称。

- **Masonry 间距分配与示例（Core / Demo，C044-F01、C044-F02、C044-F03）**：最短列按含列内间距的占用高度选列。heights=[100,1,1,1]、columns=2、gap=100 时第 4 项进入第 1 列，列高为 [201,102]。两端 masonry/01、03 显式传入 shortest。masonry/02 去掉 672px 上限，改用预览里可达的 md：宽屏 4 列、24px，sm 为 16px，窄屏仍是 1 列、8px。

- **List 悬停与页大小（Demo，C043-F04、C043-F05）**：两端 list/01 显式传入 hoverable，行带悬停底色。两端 list/03 保存并回传 pageSize，选择新页大小后列表条数与选择器保持该值。

- **Layout 横排属性（文档 / MCP，C042-F01）**：生成笔记与优先字段改为公开的 `mode`。Layout 文档与 MCP 写 `mode=horizontal`，不再出现 `direction=horizontal`。

- **Header 示例说明（Demo，C041-F01）**：两端 layout/01 改为写 blur 半透明顶栏，不再写未启用的 sticky 盖住滚动内容。

- **Descriptions 属性、标题与组合语义（React / Vue，C039-F01、C039-F02、C039-F04、C039-F05）**：children/default slot 保留根属性与样式；Vue title slot 关联 table/dl 名称；空数据仍显示标题，有数据时保留 caption；DescriptionsItem 使用 dl 容纳 dt/dd。

- **Content 跳转目标 id（React / Vue，C038-F01）**：双端 Content 与 Layout 共用 Core id 解析，首尾空格会修剪，纯空格回退为 tiger-main；跳转链接 href 与实际 main.id 保持一致。

- **Col flex 隐藏语义（Core / React / Vue，C036-F01）**：flex 只跳过 span 宽度，保留 span=0 及响应式断点的隐藏变量；flex 样式读取同一 display 变量，非零断点恢复显示。

- **Carousel 圆点说明与 Vue 状态同步（Demo / 测试 / Vue，C035-F01、C035-F02、C035-F03）**：两端 Demo01 和 React 测试标题改述导航按钮与 aria-current。Vue 释放初始受控索引后保留当前页，每次 render 读取新 slot 内容，页数改变时同步窗口顺序与位移。

- **Card 标题、内部控件与条件内容（React / Vue / 文档 / MCP，C034-F01、C034-F02、C034-F03、C034-F05、C034-F06）**：文档区分 title 可见标题与 htmlTitle 原生提示；独立链接保留标题级别，Vue header 链接有名称。库内 Input 独立交互，卡片键盘激活限根节点；空 actions / cover 不留壳，数字 0 保留；Vue 横向封面链接保留内容列和 padding。

- **AspectRatio 示例说明与选中态（Demo，C033-F01、C033-F02）**：两端 Demo01 写明显式 fit=cover 才铺满并裁切媒体；Vue Demo03 的蓝色选中类与灰色未选中类互斥，亮暗主题均保留可辨的选中态。

- **Watermark 回退、内容更新与异步状态（Core / React / Vue / 文档 / MCP，C032-F01、C032-F02、C032-F03、C032-F04、C032-F05）**：图片失败时绘制已提供的文字；React 区分字符串与数组内容，Vue 跟踪响应式数组原地修改。图块和错误状态只由当前请求提交。文档撤下覆盖层自动重挂承诺。

- **Tag 关闭回调与名称边界（Core / React / Vue / 文档 / MCP，C031-F01、C031-F02）**：两端关闭时通知一次 `onOpenChange(false)`（Vue 为 `open-change`），保留 close，由父级回写 open 或卸载。Core 注释与生成笔记明确子组件内部文字不进入默认关闭名，此时须显式传 `closeAriaLabel`。

- **Statistic SSR、精度与零节点（Core / React / Vue，C030-F01、C030-F02、C030-F03）**：两端动画初值使用目标值，SSR 与首次客户端渲染一致，挂载后启动动画。Core 按科学计数法的尾数与指数推断小数位。React 保留 title / prefix / suffix 的数字 0，空值与 false 仍省略。

- **SplitButton Fragment 与首次键盘焦点（Core / React / Vue，C029-F01、C029-F04）**：React 递归分类 Fragment 中的菜单，保留独立 trigger，主按钮内不再嵌入菜单项。双端 Dropdown 的键盘落项使用共享焦点标识补齐首帧焦点环，指针交互或失焦后清除，指针打开不添加标识。

- **Segmented 方向、暗色底板与窄屏标签（Core / React / Vue，C028-F01、C028-V01、C028-V02）**：两端键盘优先使用 Provider 显式方向，否则读取最近 DOM `dir`。暗色选中底板混入前景色以区分轨道；lg 在窄屏缩小水平内边距，图标后的「日」字完整显示，桌面内边距保留。

- **Result 条件空标题（Vue，C027-F02）**：按本次 title slot 的实际内容决定标题，空 slot 回退到 title prop；没有标题时不生成空 heading，HTTP 数字保留可访问文本，条件切换时同步更新。

- **Rate 只读说明、原生事件、悬停预览与空星对比（Core / React / Vue / Demo / 文档，C026-F01、C026-F02、C026-F03、C026-V02、C026-V03）**：生成笔记与 MCP 只承诺 `readOnly`。两端根节点先调用调用方的按键和 mouseleave，已取消的 ArrowRight 不改分。悬停后切到 readOnly 或 disabled 时结束预览，离开和解锁后只显示真实分。启用空星改用 `--tiger-text-secondary`，禁用仍用 `--tiger-text-disabled`。Demo03 心形改为随颜色变化的文本 ♥。

- **QRCode 图像名称、对比与页尾章节（Core / React / Vue，C025-F01、C025-F02、C025-F04、C025-F05）**：expired 且有刷新时，图像角色只包住二维码，刷新按钮与之并列，两端 a11y 不再报 nested-interactive。显式 aria-label 保留，expired 仍在名称后带状态；locale 与 aria-labelledby 仍可用。--tiger-text 与 --tiger-surface 同为白色时对比诊断为 1:1 并预警。滚动容器到底时，章节导航高亮最后一节。

- **Marquee 复制段与焦点暂停（Core / React / Vue / Demo，C024-F01、C024-F02、C024-F03）**：两端 Demo02 改为 direction 用 end，并写明受控时由外部 Pause/Play 控制、焦点不触发暂停。子层只更新自己的 state 或 ref 时，原内容与复制段都变成新文本。未受控实例在关闭 pauseOnFocus 期间焦点离开后，再打开仍继续滚动。

- **Link 禁用示例说明（Demo，C023-F01）**：两端 link/01 改为写明 disabled 时移除 href 并不可聚焦，不再写禁用仍保留 href。

- **Kbd 组合名称与空末键（React / Vue / 文档，C022-F01、C022-F02）**：两端组合键留在原生 kbd 的可见文本里，不再设置根 aria-label，内层键名也不再 aria-hidden。keys 为 Ctrl 与 K 时，启用 aria-prohibited-attr 后无违规；Ctrl 后再接末键 S 时露出的文本含 S。空数组、空 Fragment 和只含注释的 slot 不再留下尾随分隔符。

- **Inplace 根属性、编辑热键与焦点（React / Vue / Demo，C021-F01、C021-F02、C021-F03、C021-K01）**：React 把 id、className、style、title、data-* 和 aria-* 留在外层 span。两端忽略输入法组合中，以及子节点已经取消的 Enter 和 Escape。进入编辑后聚焦编辑区内第一个可聚焦元素，没有则聚焦编辑容器；提交或 Escape 后焦点回到展示按钮。两端示例说明改为 Escape 退出编辑并保留当前输入。

- **ImagePreview 循环说明、手势与缩放范围（文档 / Vue / React，C020-F01、C020-F02、C020-F03）**：生成笔记改为多图首尾循环，Props、Examples 与 MCP 不再写到头禁用。Vue 打开期间按图片数量、缩放范围和滑动开关重建手势会话，1 张变 2 张后可以滑动换图，关掉 touchSwipeable 后不再滑动换图。两端打开、切图和 Reset 把比例夹进 minScale 与 maxScale，范围不含 1 时不再发出 scale 1。

- **ImageGroup 受控索引（React / Vue，C019-F01）**：传入 currentIndex 时，切图只发出下一张索引请求，灯箱停在父层那一张。ImageGroup 固定 currentIndex=0 时画面仍是第 1 张。未传 currentIndex 的预览仍自行切图，并在首尾循环。

- **ImageCropper 比例、放大与导出（Core / React / Vue / Demo，C018-F01、C018-F02、C018-F03、C018-F04、C018-K01、C018-V01）**：React 在 `aspectPreset` 变化时同步选中按钮和几何比例。容器放大时先记下新的显示尺寸，再约束选区。锁定比例后，图片仍能放下的最小边会被重新满足；角手柄只收到水平键时按宽度等比缩放。旋转或翻转导出按图片自然尺寸画进预览框，内容对齐变换后的显示选区。两端 04 改为按显示选区裁剪，不再写旋转交换宽高。

- **ImageCompare 拖动中禁用（React / Vue，C017-F01）**：手柄拖动中切到 `disabled` 时结束当前会话。之后的 pointermove 不改变位置，也不发出 change 或 update:position。

- **Image 失败预览与示例（React / Vue / Demo，C016-F001、C016-F002、C016-F003）**：独立图片最终失败且没有可用回退时，激活宿主不发出预览已打开，后续 src 更新也不会自行打开。image/03 的 alt 改为「示例图片」。image/06 主图改为本地失效地址，失败后使用回退图。

- **Highlight 保树示例与关键词说明（Demo / 文档 / MCP，C015-F01、C015-F02）**：两端 03 改用原生链接，第三段保留链接并把匹配文字包在 mark 里。生成笔记写明 Vue 不展开组件 VNode。页面介绍改为字符串关键词匹配。

- **Empty showImage 说明（Core / 文档 / MCP，C013-F01）**：类型注释与生成笔记写明 `showImage=false` 时自定义 image 节点/插槽也不渲染，Props、Examples 与 MCP 同步，行为不变。

- **Divider 空白标签与示例预览焦点（Vue / Demo，C012-F001、C012-V01）**：Vue 在交给共享分类前展开 Fragment 并去掉注释与空白文本，条件隐藏或空白 slot 输出整条装饰线且 `aria-hidden="true"`。两端示例预览 iframe 在键盘聚焦时显示内缩轮廓。

- **CropUpload 名称与 id（React / Vue，C011-F001、C011-F002、C011-F003）**：两端文件输入引用触发按钮的名称，保留调用方显式 `aria-label`；Vue 优先使用显式 `id`，文件输入沿用 `-input` 后缀。

- **CopyButton 按钮属性与异步焦点（React / Vue，C010-F001、C010-F002）**：Vue 的原生按钮属性传给真实 button，class/style 继续用于外层布局；两端复制完成后保留用户已移走的焦点。

- **Badge 无障碍与 locale（React / Vue，C007-F01、C007-F02、C007-F03）**：两端保留字符串 `aria-hidden="false"`，overlay 计数按组件合并后的 locale 格式化；React 的 dot 在 locale 名称为空时仍按共享内容决议渲染并保留显式名称。

- **AvatarGroup 折叠与组名（React / Vue，C006-F001、C006-F003）**：React 计数前展开 Fragment，max=1 时保留 A 并折叠 B 为 +1；两端原生 aria-label 为 undefined 时保留 locale 默认组名，显式名称仍可覆盖。

- **Avatar 名称、示例配色与组叠放（Core / React / Vue / Demo，C005-F001、C005-F002、C005-F003）**：外部标签接到实际图片，图片与回退保持显式名称优先；TC 示例使用主题前景色适配明暗主题；溢出按钮重叠缩至 4px，避免遮住「陈晨」字形。

- **Button 默认加载描边（Core / Vue，C004-F002）**：共享 SVG descriptor 在 Vue 渲染前转换现有描边属性，默认 loading 圆环输出 stroke-width="4"，与 React 一致。

- **Text 复制回调类型与标签示例（React / Demo，C003-F001、C003-F002）**：React 顶层 onCopy 排除原生剪贴板事件类型，回调接收复制文本；Vue 标签改用 for，两端示例补上对应输入目标。

- **Icon 字符串样式与注册说明（Vue / Core / Demo / MCP，C002-F001、C002-F003）**：Vue 保留字符串 style 的颜色与宽高，显式 color 只覆盖颜色；类型注释、生成文档与两端示例改用 createIconRegistry 的 register / registerMany，并通过 ConfigProvider.iconRegistry 接线。

- **ConfigProvider 生命周期、主题撤销与加载状态（Core / React / Demo，C001-F001、C001-F002、C001-F003、C001-F005）**：React StrictMode 重放后保留同一自建图标表，卸载时清空；撤销根 theme 后恢复文档基线主题或 default；嵌套 `localeLoading` 纳入父层状态。两端 Demo 明确控件只作用于示例子树，iframe 的 html 由沙箱外层管理。

- **Tour 目标点击推进（React / 文档生成器，C130-F01）**：`advanceOnTarget` 目标保持在 inert 之外，点击后进入下一步，与 Vue 一致；生成笔记同步说明它与 `interact` 都豁免。

- **Tooltip 焦点说明（文档 / MCP，C129-F02）**：生成笔记与迁移文档写明，`trigger="hover"` 的焦点进入立即打开，默认 100ms 的显示延迟只作用于指针。

- **Progress 百分比语言（React，C128-F01）**：默认百分比文字遵循 ConfigProvider 的 locale；fr-FR 的 50% 显示为 `50\u00A0%`，与 Vue 一致。

- **Popconfirm 键盘确认（React / Vue，C126-F01）**：打开并完成定位后聚焦确定按钮，Enter 确认；Shift+Tab 与 Tab 可在取消、确定之间移动，不再因焦点留在触发器而提前关闭。

- **NotificationContainer 操作节点（Vue，C125-F01）**：主按钮或 `actions` 与 `actionNode` 同时存在时，自定义节点渲染在同一操作区的按钮之后，与 React 一致。

- **Modal 确认等待与层级（React / Vue，C124-F01、C124-F02）**：React 命令式确认等待 `onOk` 的 Promise，兑现后才关闭；返回 false 或拒绝时保持打开。Vue 自定义 `zIndex` 在打开期间更新，并在离场过渡中保留。

- **MessageContainer outlet 实例（Vue，C122-F01）**：容器使用稳定的实例 id，切换 position 时更新原条目；同位实例卸载一个时保留另一个。

- **LoadingBar 粘色说明（Demo / MCP，C121-F01）**：两端示例 03 与 command-apis 写明，省略选项的 `start()` 沿用上次 color，直到 hide 或 clear。

- **Loading dots 与 bars 动画（Core，C119-F01）**：主题插件纳入 `loadingAnimationBaseStyles`。`variant` 为 dots 或 bars 时，产物 CSS 含 `tiger-bounce-dot` 与 `tiger-scale-bar` 的 keyframes，对应节点按这两个类名播放。

- **Drawer 全屏关闭轴与 Vue after-enter（Core / Vue / React，C118-F01、C118-F02）**：窄于 md 的全屏抽屉，跟手距离、位移和松手阈值改走 `getDrawerSwipeCloseDirection`。LTR 向右、RTL 向左，left / top / bottom 沿这个方向拖过阈值会关闭。Vue 在 `destroyOnClose` 下首次打开和销毁后重开时，等面板进入文档且这一层过渡结束后才发出 `after-enter`。

- **Alert 实时区域、倒计时暂停与 action 顺序（Core / Vue / React，C117-F01、C117-F02、C117-F03）**：非 error 的实时区域改看当前 document 是否已经首次绘制，不再用模块级微任务，进程内也不再常驻。首屏和每次服务端请求里的静态 info / success / warning 不带 `role="status"` 与 `aria-live`；绘制之后新插入的才带。`duration` 期间指针或焦点进入 Alert 会暂停，离开后按剩余时间继续，到点仍关闭，`closable` 仍独立。两端顺序统一为 title、description、action、默认内容，action 容器使用同一套 description class。

- **Tree 键盘、名称与选择（Core / Vue / React，C116-F01、C116-F02、C116-F03）**：React 一次字母只推进一次 typeahead，先停在首个匹配项，连续前缀再命中对应节点。未传 `ariaLabel` 时，`role=tree` 使用原生 `aria-label`。未写 `selectionMode` 时，`selectable={false}` 不可选，`multiple` 为多选；显式 `selectionMode` 仍优先。

- **TabPane label slot（Vue，C115-F01）**：标签实例带上子节点的 label slot。`label=概览` 且 `#label` 为「自定义」时，可见标题和读屏名称都是「自定义」。

- **Tabs 懒渲染默认值与类型化 key（Vue / React，C114-F01、C114-F02）**：React 省略 `lazy` 时与 Core、Vue 一样挂载未访问面板，只有显式 `lazy` 才推迟挂载。数字 `1` 与字符串 `"1"` 的 DOM id、React 列表 key 和溢出文案不再相撞，关闭当前项后焦点落到对应的下一项。

- **Spotlight 热键、搜索框关闭与图标（Core / Vue / React / Demo，C111-F01、C111-F02、C111-F03、C111-F04）**：Vue 在 `hotkey` 变化时认领或释放全局热键，挂载后再打开可以响应 Meta/Ctrl+K，关掉后不再响应。已打开面板的搜索框上，带命令修饰键的切换热键可以关闭面板；其他可编辑目标和裸字母仍留给输入。示例 01 传入 `hotkey`，02 用 `defaultOpen` 演示 ⌘ ,。已注册图标名渲染为 svg，未注册字符串仍显示为文本。

- **ScrollSpy 受控禁用键（React，C110-F01）**：传入 `activeKey` 时显示该键，禁用或不存在也不再静默改成第一项，且不触发 `onActiveKeyChange`。未传 `activeKey` 时仍按 `defaultActiveKey` 或第一项可用项初始化。

- **Pagination 受控夹取、快速跳页、禁用与方向（Vue / React，C109-F01、C109-F02、C109-F03、C109-F04）**：Vue 在受控 current 为有限数字且与夹取值不同时发出一次 `update:current` 与 `change`，父级接受夹取值后不再重发。React 传入 `quickJumperValidation` 时复用空闲校验调度，不传时仍在提交时才夹取。双端 `disabled` 同时禁用省略号跳页按钮和输入。React 按合并后的 locale 在 `nav` 上写 `dir`。

- **NavigationMenuTrigger 顶栏 typeahead（React，C107-F01）**：Trigger 聚焦后键入字母前缀时，复用已有 menubar typeahead，焦点跳到匹配顶栏项并写上 tab stop，与 Vue 一致。

- **NavigationMenuList current 指示器（Vue / React，C106-F01、C106-F02）**：React current 指示器补上与 Vue 相同的绝对定位、h-0.5 高度和主色。双端在视口或列表几何变化后重测 current 项，指示器起点和宽度继续对齐。

- **NavigationMenuLink 根禁用（Vue / React，C105-F01）**：面板已经打开后再把根设为 `disabled` 时，双端面板内 Link 去掉 href、带 `aria-disabled`，点击不再执行调用方回调。

- **NavigationMenuItem 根禁用与生成示例（Vue / React / 文档生成器，C104-F01、C104-F02）**：双端根 `disabled` 且 `defaultValue` 或受控 `value` 命中某 Item 时，Content 保持关闭。Item 生成示例补上 Content 与 Link，重跑 `pnpm docs:api` 后 Examples 与 MCP 片段构成有效组合。

- **NavigationMenu menubar 子角色（React，C102-F03）**：启用 portal 时，关闭的面板继续挂载在 portal 中，不再把 mega 面板的原生链接带回 menubar；现有打开面板的 axe 用例通过。

- **SubMenu 标题命名与 RTL 弹层（Vue，C101-F01、C101-F02）**：按钮与子列表共用调用方或生成的标题 id，保持 `aria-labelledby` 引用有效。嵌套弹层向现有定位 helper 传入实际方向，RTL 请求 `left-start`，与 React 一致。

- **MenuItemGroup 嵌套缩进（Vue，C100-F01）**：inline 模式下向嵌套分组继续传播当前层级与折叠状态，Inner 标题和 Leaf 保留 24px 缩进，与 React 一致。

- **MenuItem 事件、缩进与字符定位（Vue / React，C099-F01、C099-F02、C099-F03、C099-F04）**：双端原生 click / keydown 与内部选择、导航组合，保留调用方 `preventDefault()` 取消约定；Vue SubMenu 同步修复事件覆盖。React 自定义 style 保留 inline 层级缩进，冲突时内部起始 padding 优先。双端 typeahead 复用当前层可用项枚举，跳过隐藏子菜单，并同步唯一 tab stop。

- **Menu 内容优先级（Vue / Core / MCP，C098-F03）**：双端统一为 `items` 非 `null` / `undefined` 时优先（包括空数组），不渲染默认 slot / children。Vue 对齐既有 React 行为，Props 与 MCP 同步写明混用规则。

- **FullscreenButton 目标同步与说明（Vue / React / MCP，C097-F01、C097-F02、C097-F03）**：双端全屏期间切换 target 后重新同步 pressed 状态与标签，下一次点击进入新目标。Demo 说明 SSR 首屏不禁用、挂载后检查浏览器支持；生成 Props 与 MCP 按 Core `FullscreenProps` 解析并公开 `onChange` / `onError`。

- **FloatButtonGroup 关闭焦点与鼠标事件（Vue / React，C096-F02、C096-F03）**：双端从面板内按 Escape 或默认动作关闭后回焦触发器，`closeOnAction=false` 保留动作焦点。Vue 根节点在 click / hover 模式下保留调用方 mouseenter / mouseleave，并继续执行内部 hover 开合。

- **FloatButton 链接与默认偏移（React / Core / MCP，C095-F01、C095-F03、C095-F04）**：React 链接接入公开 `onClick`，click 事件与 ref 类型覆盖 button / anchor，禁用时仍退化为 disabled button。FloatButton 与 Group 的生成 Props 和 MCP 默认 offset 校正为 `{ x: 24, y: 76 }`，说明避让 BackTop，运行值不变。

- **DropdownItem radio 点击（Vue，C093-F02）**：点击与 Space 使用相同的类型分支；已选 radio 继续发出 `check(true)` 并保持 `aria-checked=true`，checkbox 仍取反。

- **Dropdown schema 与 focus 打开（Vue / React，C092-F01、C092-F02、C092-F03、C092-F04）**：Vue schema 叶项遵守父级 `closeOnClick`，子菜单继承禁用与关闭策略，向根菜单转发选择 / 勾选通知；普通项默认整体关闭，checkbox / radio 保持打开。双端 hover 触发器获焦即打开，关闭后回焦不会重新打开。

- **ContextMenu 打开焦点与 schema 菜单（Core / Vue / React，C088-F02、C088-F03、C088-F04、C088-F06）**：双端外部受控 `open` 打开后聚焦首个可用菜单项。React ContextMenu / Dropdown 的 `items` 遵守 `closeOnClick=false`，菜单 id 与触发器 `aria-controls` 对应；共享方向键导航按 DOM 顺序包含 checkbox / radio，保留层级、隐藏和禁用筛选。

- **Breadcrumb 折叠菜单键盘（Vue / React，C086-F02）**：打开后聚焦首项，复用既有菜单方向键导航；Escape 关闭并回焦省略号，Tab 离开时关闭菜单。Enter / Space 激活原项并关闭菜单，触发器支持上下键打开首项或末项。

- **AnchorLink 原生 rel 与规范化 href（Vue / React，C084-F01、C084-F02）**：双端保留调用方 rel，`_blank` 继续由现有 helper 补齐 `noopener noreferrer`；Breadcrumb 可见项与折叠项同步修复同一遗漏。Vue 注册、动态更新和注销统一使用规范化 href，首尾带空白的锚点也能被父级观察。

- **Anchor 水平墨水方向与重新显示（Vue / React，C083-F01、C083-F02）**：双端向现有定位 helper 传入 nav 的实际文本方向，RTL 链接贴右缘时墨水起点为 0px。React 切换 `showInkInFixed` 重新显示墨水后恢复活动链接的位置与宽度。

- **Affix 实时布局与重绑通知（Core，C082-F01、C082-F02）**：共享控制器从内容的当前流布局重测宽高，观察时跳过 `display: contents` 外壳。双端固定后父宽 200→400、内容高 40→80 时，固定宽度和占位同步更新；偏移量重绑导致解除固定时补发一次 `change(false)`，后续观察不重复通知。Anchor、AnchorLink 同验通过。

- **Upload 筛选、结果与生命周期（Core / React，C081-F01、C081-F02、C081-F03、C081-F04、C081-F06）**：单选后只在已接受集合内应用 limit，接受与拒绝互斥。分片与整文件共用成功结算，保留分片响应中的可用 URL 和响应；原生表单只提交成功文件的合法 URL，空结果仍提交空隐藏域。React 本地图片首次加入即显示缩略图与预览按钮；卸载后待决 `beforeUpload` 不再写回列表或触发 change。

- **TreeSelect 懒加载去重（Core / Vue / React，C080-F02）**：共享节点 gate 拒绝加载中的节点，Vue 同步维护在途状态并在请求结束或失效时清理。双端挂起 Promise 下连续点击同一行只调用一次 `loadData`，完成后仍显示子节点；Tree 复用同一规则，Cascader 回归通过。

- **Transfer 标题、ARIA 文案与选中计数（Vue / React，C079-F01、C079-F02、C079-F03）**：双端保留 `labels` 中的标题，仅由有值的专用 prop 覆盖，并继续按实例 locale、ConfigProvider 和英语逐字段回退。F02 采用方向 A，保留公开模板，将 `selectAllAriaLabel` 接到全选 checkbox、`itemsAriaLabel` 接到列表 group，均以当前标题替换 `{title}`；标题计数复用 Core 字符串键分区去重，`[1, '1']` 只计一项。

- **Textarea 数值初值、稳定节点与示例名称（Vue / React / Demo，C077-F01、C077-F02、C077-F03、C077-F04）**：Vue 初始化与后续更新复用同一 FormItem 文本解析，数值初值 123 在 SSR 首屏显示为 123。双端始终保留稳定 host，错误文案与计数出现或消失时保留 textarea 节点、值与焦点，错误描述继续合并；双端 Demo 03 初值改为 14/12，六个 Demo 均补上持久可访问名称。

- **TagsInput 实例 ID、活动项关联与排序（Vue / React / Demo，C076-F01、C076-F02、C076-F04、C076-F05）**：React 无显式 id 时使用稳定实例前缀，标签、活跃项和拒绝提示不再跨实例重号；双端输入通过 `aria-owns` 拥有标签列表，Backspace 高亮保持有效关联。React 复用 Core `moveTag` 提交拖拽后的新数组，与 Vue 对齐，并同步排序文档；双端 Demo 02 与 03 前两个输入补上持久可访问名称。

- **Switch 取消点击后恢复切换（Vue，C075-F01）**：每次点击按当前事件重置取消标记，首次 `onClick` 取消后，第二次正常点击会发出 `true` 并同步原生 checked 与 `aria-checked`；连续取消仍保持原值，不再吞掉后续正常切换。

- **Slider 提示格式、范围标签与 mark 提交（Vue / React，C074-F01、C074-F02、C074-F03）**：React 可见气泡与 `aria-valuetext` 共用 `formatTooltip` 结果；Vue 无显式 id 的 Slider 为每个实例生成稳定 ID，范围 thumb 与后缀标签引用保持唯一且有效。双端自定义 mark 在提交前复用现有步进与边界归一化，`min=0 max=100 step=10 marks={105:'outside'}` 点击后只提交 100。

- **Signature 独立非法值提示（Vue，C073-F01）**：无 FormItem 且 `modelValue="not-a-signature"` 时输出 `role="status"`、`aria-live="polite"` 的非法值提示，复用现有文案并在外部值恢复合法后移除；FormItem 内继续统一承载错误，不重复显示提示。

- **Select 空值类型与只读语义（Core / Vue / React，C072-F01、C072-F03）**：React 单选的 `value`、`defaultValue` 与 `onChange` 接受运行时已有的 `null` 空值，保留 `undefined` 的非受控语义。双端普通与可搜索 combobox 在只读时输出 `aria-readonly=true`，仍可聚焦、打开与搜索，选择值保持不变。

- **RadioGroup 必填语义（Vue / React，C071-F01）**：双端从 FormItem 继承 required，在 `role="radiogroup"` 容器输出 `aria-required=true`；调用方显式传入的 `aria-required`（含 false）仍优先。

- **NumberKeyboard 长度、值状态与必填语义（Core / Vue / React，C069-F01、C069-F02、C069-F03、C069-F04、C069-F05）**：金额补零小数点先检查完整候选值长度，`maxLength=1` 时不生成 `0.`。双端由当前原始值派生合法提交值与错误，Vue 切换模式后重新校验，纠正非法默认值再清空时不再恢复历史错误。React 原生 `onKeyDown` 与内部处理组合，保留 `preventDefault()` 取消约定。NumberKeyboard、Transfer、Upload 移除容器或触发按钮上不支持的 `aria-required`，必填校验、值、标签与错误关联继续由 FormItem 承担。

- **Mentions 长度上限、初次高度与编辑语义（Vue / React，C068-F02、C068-F03、C068-F04）**：双端选择候选时检查插入后的完整值，超出 `maxLength` 则拒绝整条提及，保留原文且不发选择回调；Vue `autoResize` 首次挂载后即复用共享 helper 计算高度。textarea 保留原生 textbox 语义，以 `aria-controls`、`aria-activedescendant` 关联建议列表，移除不合法的 combobox 角色、`aria-expanded` 与 axe 规则豁免。

- **MaskInput 原生表单值规范化（Vue / React，C067-F01）**：双端 hidden 复用现有格式化结果中的 canonical raw；`mask="##"`、`name="canonical"`、外部 raw 为 `a12x3` 且未编辑时，可见输入、hidden 与 FormData 均为 `12`。受控值、默认值与 FormItem 路径一致，不改写外部值，受控拒收仍恢复已接受的显示值。

- **InputNumber 必填状态、SSR 与回调文档（Vue / React / 文档生成器，C065-F01、C065-F02、C065-F03）**：双端从 FormItem 继承 `aria-required`，显式 ARIA 仍优先。React 显示缓冲直接从已解析的初始值生成，SSR 的 `value=0` 可见输入与 ARIA、hidden 一致，保留聚焦与失焦缓冲规则。生成文档与 MCP 修正 React `onChange` 为 `number | string | null`。

- **InputGroup 按钮尺寸与组成文档（Vue / React / 文档生成器，C063-F01、C063-F02）**：Button 省略 `size` 时继承 InputGroup 的 sm/lg，显式 `size` 与 ButtonGroup 尺寸仍优先。生成说明允许直子为 chrome 根或包含 chrome 的稳定 host，带计数的 Input 不再被错误排除；同验 MaskInput、Mentions、Textarea 文档。

- **Input 只读示例（Vue，C062-F01）**：input/05 改用已声明的 `readOnly` prop 对应的 `read-only` 模板写法。只读框现在原生 `readOnly=true`，可聚焦且输入后保持「只读」，与 Demo 说明一致。

- **FormItem 注册与帮助文本（Vue / React，C061-F01、C061-F02、C061-F03、C061-F04）**：切换 Form controller 时，字段规则、条件与 disabled 注册从旧引擎完整迁移到新引擎，Vue 动态改名同步清理旧字段 disabled。无字段绑定的原生 checkbox/radio 保留显式 checked；extra 通过稳定 id 关联控件，并与错误及消费者的 `aria-describedby` 合并。

- **Form 外部 controller 生命周期（Core / Vue / React，C060-F01、C060-F02、C060-F03）**：共享引擎仅在 debounce 延时变化时重建校验调度，React 重渲染不再取消待执行校验。Vue 挂载时同步 Form 选项，切换 controller 时取消旧订阅、同步快照并订阅新引擎，后续值与错误更新跟随当前 controller。

- **InputGroup 尺寸与面板失焦（Vue / React，C059-F01、C059-F02）**：DatePicker、Mentions、TimePicker、TreeSelect 省略 `size` 时先继承 InputGroup 的 sm/lg，再回退 md；显式 `size` 仍优先。React DatePicker 与 TimePicker 由根节点处理面板离开事件，从 Today / Now 按钮移到外部控件时只通知一次 blur。

- **CronEditor 数字起点步长与只读选择器（Core / Vue / React，C058-F01、C058-F02）**：数字起点的步长（如 `5/2 * * * *`）从起点到字段上限展开，使校验、摘要和下次运行一致；Vue 只读预设与字段模式选择后还原当前显示，表达式与隐藏表单值不变且不触发更新或校验回调。

- **ColorSwatch 选项与列数归一（Core / Vue / React，C057-F04、C057-F05、C057-F06）**：不可解析的颜色选项统一禁用，点击不再触发回调或改写隐藏表单值；保留无 `#` 十六进制的颜色等价语义，并补上有效 CSS 前缀；`columns` 小数截整、低于 1 用 1、非有限值回退 6，双端布局与垂直导航使用相同列数。

- **ColorSwatch 键盘与单选语义（Core / Vue / React，C057-F01、C057-F02、C057-F03）**：双端在选中项禁用或焦点项被移除后，仍为可用色块保留唯一 Tab 入口；垂直导航遇到本组同列禁用项且无后续候选时，继续跨组寻找可用项；多个等价颜色只由首个匹配项输出选中状态。

- **颜色解析与只读无障碍（Core / Vue / React，C056-F02、C056-F03、C056-F05）**：CSS 无单位 alpha 按 0–1 钳制，`rgba(255, 0, 0, 2)` 与 `rgb(255 0 0 / 2)` 解析为不透明红，百分数仍按百分比处理。共享解析拒绝畸形小数与非有限数值，ColorPicker 保留错误草稿且隐藏域为空，ColorSwatch 复用同一解析。双端 ColorPicker 按钮及 CronEditor、NumberKeyboard 的 group/dialog 移除不支持的 `aria-readonly`，只读时仍可打开、聚焦且不改值。

- **组错误承载项更新（Vue / React，C055-F01）**：CheckboxGroup 与归并的 RadioGroup 按实际渲染的可用子项维护错误 owner，卸载、换值或禁用时释放候选，children / slot 不再受被忽略的 options 干扰。移除 a 后 b 接续 `aria-invalid` 与错误描述，首项禁用时首次错误聚焦落到 b；RadioGroup 只在选中项仍可用时优先使用它。

- **Checkbox 缺值与组级错误（Vue / React，C054-F04、C054-F05）**：Vue Checkbox 未传 `value` 时保留缺值状态，`CheckboxGroup defaultValue=[false]` 不再误选中缺值项，显式 `value=false` 仍选中。双端 Checkbox 与 Radio 消费组级错误状态，`CheckboxGroup` / `RadioGroup status="error"` 无需 FormItem 即可呈现子项错误样式，并由既有 owner 输出 `aria-invalid`；子项显式 status 仍优先。

- **Checkbox 无障碍属性与组内关联（Vue / React，C054-F01、C054-F02、C054-F03）**：React 保留调用方 `aria-required="false"` 的 DOM 与 SSR 语义，必填 FormItem 仍覆盖为 true。双端组内 Checkbox 各自保留 `aria-describedby` 帮助引用，共享错误描述仍只交给 owner；具名 FormItem 下的组内 input 使用稳定的独立默认 id，不再重复继承字段 id。

- **Cascader 空态、原生属性与输入法键盘（Vue / React，C053-F04、C053-F05、C053-F06）**：Cascader 与 TreeSelect 空列表或搜索无结果时不再输出悬空的 `aria-controls`，组合输入期间的 Enter 不提交选项也不关闭面板。React Cascader 的 `title`、`data-*` 等原生属性透传到根节点，`aria-details` 与 `tabIndex` 保留在实际 combobox 上，打开搜索后仍然生效。

- **Cascader 叶子提交与键盘活动项（Vue / React，C053-F01、C053-F02、C053-F03）**：双端 `isLeaf: true` 即使保留 children，点击或 Enter 也会提交该项并关闭面板。Vue 在初始打开时定位已有路径，展开新列后可直接 Enter 提交首项。Cascader 收窄搜索、Mentions 缩减候选和 TreeSelect 过滤节点后，活动项同步到有效结果，ARIA 不再引用已移除项，Enter 提交当前可见项。

- **AutoComplete 只读提交与受控空值（Vue / React，C052-F01、C052-F02、C052-F03）**：双端失焦与关层的提交入口遵守只读状态，`readOnly` 配 `defaultSearchValue='draft'` 聚焦再失焦后，hidden 保持空且不发值变更。Vue 的受控 `modelValue=''` 不再回退到 `defaultValue` 显示标签，可见 input 与 hidden 均为空；两端 01–03 Demo 说明选择、Enter 或失焦/关层会按规则提交或还原。

- **DatePicker 文案兜底（Core，X02-F006）**：`getDatePickerLabels()` 无参时返回完整英语文案，部分 locale 的缺项也回退英语。合并 locale 与 overrides 时跳过 `undefined`，`getDatePickerLabels(zhCN, { today: undefined })` 仍返回「今天」。

- **FeedbackHost 提交生命周期（React，X01-F022）**：活动作用域只在 layout effect 中登记，并在清理时移除。Suspense 中 host 已执行但随后因挂起未提交再卸载时，不再残留活动 scope，通知不会进入无渲染者的队列；正常挂载后子节点 effect 发出的通知仍能显示。

- **Tree 已加载键累计（React，X01-F018）**：加载完成时从已完成的本地缓存合并受控 `loadedKeys`，不再只保留本次节点。先后完成 A、B 后，第二次 `onLoadedKeysChange` 包含 `a` 与 `b`；两个加载在同一批完成时，受控回写同样保留两个键。

- **菜单 items 字符定位（React，X01-F017）**：Dropdown 与 ContextMenu 的 typeahead 从已渲染菜单项读取匹配文本和禁用状态，与焦点目标共用 DOM 索引。items 为 Alpha、separator、Zulu 时，聚焦 Alpha 输入 z 后焦点移到 Zulu，不再停在 Alpha。

- **TreeSelect 禁用节点键盘（React，X01-F014）**：最终提交时检查节点的 disabled 状态。defaultOpen 且首节点禁用时，聚焦后按 Enter 不触发 onChange，显示值保持不变；方向键处理不变。

- **Select Tab 关闭焦点（React，X01-F013）**：Tab 先完成原生焦点移动再关闭面板，关闭流程不再异步回焦 combobox。普通与 searchable Select 按 Tab 后，下拉关闭且等帧后焦点仍在后续 After 控件；Escape 关闭和选择后回焦保留。

- **工作流实例快照（Core / Vue / React，X01-F012）**：成功 action 返回实例时深拷贝 `formValues`，复用表单值快照的克隆工具。成功 comment 后把新实例 `details.amount` 改为 999，旧实例仍保留 100；WorkflowDetailShell 与 WorkflowTimeline 宿主不再共享这部分嵌套数据。

- **Table 排序分页事件（Vue，X01-F011）**：非受控分页从第 2 页排序复位到第 1 页时，按复位前的页码判断并发出一次 `page-change`，事件携带复位后的页码和每页条数，与 React 一致。

- **Table 重复引用行（Core / Vue / React，X01-F010）**：共享索引解析为每次出现的记录保留各自源位置，分组继续携带该索引。同一无 id 对象出现在 `dataSource` 两处且启用本地处理时，源索引为 `[0,1]`，双端回退行 key 和行点击回调不再共用第 0 行。

- **Upload 同步请求错误（Core / Vue / React，X01-F009）**：`customRequest` 同步抛错时复用请求错误结算，文件进入 `error` 并触发一次 `onError`。失败后点击重试可再次发起请求并成功，不再停在 `uploading`。

- **Upload 异步移除（Core / Vue / React，X01-F008）**：异步 `onRemove` 确认通过后，基于当前列表移除目标文件。移除 A 等待确认期间加入 B，确认后保留 `[b.txt]`，不再用等待前的快照清空列表。

- **Table 空值高级筛选（Core / Vue / React，X01-F007）**：布尔组合前跳过空值规则及缺少边界的 `between`，已有 `name = Alice` 再添加空值 OR 条件仍只保留 Alice；`isEmpty` 与既有 AND/OR 优先级保持不变。

- **Toast 自动编号（Core / Vue / React，X01-F006）**：共享队列自动分配 ID 时跳过已占用值，先添加 `key: 1` 再添加无 key 的消息或通知会保留两条；显式相同 key 继续更新原条目。

- **图表系列 key（Core / Vue / React，X01-F005）**：共享去重工具同时保留最终分配的 key，生成后缀遇到已占用值时继续递增；系列名 `['x', 'x', 'x-2']` 得到三个不同 key，双端 LineChart、AreaChart、RadarChart 的渐变、节点和点查询身份不再冲突。

- **Calendar 年视图键盘（Core / Vue / React，X01-F004）**：上下键按三列月网格移动一行，January 按 ArrowDown 到 April，April 按 ArrowUp 回到 January；禁用月不再压缩月份步长。

- **Example 沙箱隔离（Vue / React，X05-F01）**：DemoBlock 不再授予 `allow-same-origin`；运行时模块及依赖和样式由父页取回后内联到 iframe，保留脚本、表单和既有权限。双端初始预览、编辑运行与重置正常，示例访问 `parent.document` 被浏览器拒绝。

- **ActivityFeed 自动开窗键盘入口（Vue / React，C170-F01）**：满 40 行后的虚拟窗口恢复 `list` 语义并使用本地化名称进入 Tab 顺序，连续 ArrowDown 可滚到第 45 条，再用 Tab 聚焦其动作。共用开窗机制的 CommentThread 同步保留 `feed` 语义，NotificationCenter 同步补齐窗口名称与键盘入口；生成说明写明开窗阈值和方向键路径。

- **VirtualTable 方向键越窗（Vue / React，C169-F01）**：方向键走到已渲染窗口末行时不再卡住——滚动容器对齐目标行、窗口重渲染后聚焦该行，连续 ArrowDown 可越过窗口末行继续往下走，ArrowUp 同理往回走。

- **VirtualList 方向键锚点（Core / Vue / React，C168-F01）**：带可访问名称的列表在用户滚动后按方向键，不再用滚动不更新的隐藏索引跳回列表前部；基准索引在活动项离开视口时从当前滚动位置重算，活动项仍在视口内时保持连续递进。

- **RichTextEditor 字符串 style（Vue，C167-F01）**：根容器改用共享的 style 合并工具，模板或渲染函数传入字符串 style（如 `margin-top: 13px`）不再抛错并正常落到根节点；对象 style 的合并结果不变。

- **NavigationMenu viewport 面板与数值键（Core / Vue / React，C102-F01、C102-F02）**：共享 viewport 下的普通面板现在带上 `aria-controls` 指向的 id、`role=menu`、ref 与键盘 / 焦点 / 悬停处理，Enter / ArrowDown 打开后焦点进入首项，面板内方向键、Escape 和焦点离开与普通面板一致。item value 写入 DOM 时改用带类型前缀的 id（数值为 `n:1`、字符串为 `s:1`）并在读取时解码，纯数值 value 的菜单仍有唯一 `tabindex=0` 入口，`current` 在 `1` 与 `"1"` 并存时只选中类型匹配的项。

- **Menu 键盘入口与树语义（Core / Vue / React，C098-F01、C098-F02）**：items 根的 roving Tab 入口穿透顶层分组并跳过禁用项，组内只剩分组或首项禁用时双端仍恰有一个 enabled 项 `tabindex=0`。子菜单标题在菜单上下文中统一输出 `menuitem`，内容层输出 `role=group`，双端 filled-tree axe 用例（TIGER_A11Y=1）不再有可聚焦元素缺少可见焦点等违规。

- **FloatButtonGroup 自定义触发器（Vue / React，C096-F01）**：非交互自定义触发器现在渲染为可聚焦的 `button type="button"`。React 的 `triggerNode` 为 span，以及 Vue 的 trigger 插槽为文本或数值 `0` 时，Enter / Space 展开动作组。原生 button、链接和组件触发器仍合并到原元素。

- **BreadcrumbItem 动作项（Vue，C087-F01）**：从组件 vnode 读取 click 监听器，无 href、非 current、带 `@click` 的子项现在输出 `button type="button"`，点击回调一次。

- **Breadcrumb 折叠点击（Vue / React，C086-F01）**：折叠菜单保留原 BreadcrumbItem 的点击处理器与 target，并复用链接地址门禁补齐安全 rel。Demo03 点击「一级目录」与可见「首页」一样，在事件到达 body 前取消原生导航。

- **Upload 预览来源（Core，C081-F05）**：白名单改为完整 origin 严格匹配。允许 `https://cdn.example` 的图片，同时拒绝 `https://cdn.example.evil.test/a.png`，不再把 URL 字符串前缀当成允许的来源。

- **TreeSelect 搜索键盘（Core / Vue / React，C080-F01）**：展开后的搜索框保留普通输入、Backspace、Delete 和 Ctrl+A 的原生行为。输入 `Beta` 会更新查询并触发搜索，共享按键意图只把已有树导航键交给树处理。

- **TagsInput 清空按钮（Vue / React，C076-F03）**：有标签且 `clearable=true` 时，清空按钮进入自然 Tab 顺序，Enter / Space 各触发一次清空并把焦点送回输入框。

- **Mentions 键盘（Vue / React，C068-F01）**：提及位置、前缀与查询内容未变化时，keyup 保留当前候选和面板状态。输入 `@` 后完整按松 ArrowDown 停在 Bob、End 停在 Charlie，Escape 后面板保持关闭；继续输入新查询仍能打开候选。

- **List 键盘与加载态（Vue / React，C043-F01、C043-F02、C043-F03）**：虚拟容器保留命名列表语义与 Tab / 方向键入口，每行仅输出一个列表项。`renderItem` 配行点击时可聚焦并用 Enter / Space 激活，内部按钮独立响应。加载内容区设为 inert、内置按钮禁用，保留 aria-busy，加载结束后恢复交互。

- **SplitButton 键盘焦点（Core / Vue，C029-F02、C029-F03）**：Vue Dropdown 等浮层完成定位后再把 ArrowDown / ArrowUp 的焦点送到首项 / 末项。共享锚定浮层在没有 layer 祖先时按 trigger 所在 document 解析 Tab 后继；双端菜单关闭后前进到后继控件，Shift+Tab 返回前一控件，跨 iframe portal 也不再丢到 BODY。

- **链接地址门禁（Core，C023-F02）**：反斜杠按斜杠归一化后再检查地址；`/\outside.example/path`、`\/outside.example/path` 和 `\\outside.example/path` 与 `//` 形式一样被拒绝，不再输出链接地址，也不再被菜单 schema 视为站内路径。

- **图片预览焦点（Core，C014-K01）**：焦点作用域按容器包含关系判断焦点是否在内部，移除跨 document 时错误的 `instanceof Node` 判断。React Gallery 选第二图后按 Enter 打开预览，第一次 Tab 从「关闭预览」前进到「上一张图片」，与 Vue 一致；同一预览修复同时作用于 Image、ImageGroup 与 ImagePreview。

- **颜色方案初始化脚本（Core，X01-F021）**：`colorSchemeInitScript` 先把脚本正文里的 `<` 编成 `\u003c`，再包进 `<script>`。`storageKey` 含 `</script><p id=x01-breakout>` 时，按 HTML 插入后仍只有一个 script，不会多出一个 p。脚本执行时读到的 storageKey 和 attribute 仍是原来的字符串。

- **ContextMenu 子菜单键盘（Vue / React，C088-F01、C088-F07）**：已处理的方向键停在当前子菜单，不再被根菜单再次导航。Demo02 聚焦「分享到」按 ArrowRight，再在「邮件」上按 ArrowDown，焦点到「链接」。Vue items 配 More→Nested 时，聚焦 More 后点击或按 ArrowRight 展开并出现 Nested；RTL 下展开键是 ArrowLeft。悬停展开和禁用项不展开保持原样。

- **菜单 items 子菜单（React，X01-F016）**：Dropdown 与 ContextMenu 的 items 子菜单可用 ArrowRight 或点击展开。聚焦 More 后按 ArrowRight 或点击，expanded 为 true，子菜单出现，并把焦点送进第一项。RTL 下展开键是 ArrowLeft。悬停展开不变，禁用项不会展开。

- **TimePicker（React，X01-F015）**：桌面列的焦点选项可用 Enter 或 Space 写入草稿。初始 10:00，聚焦 10 Hour 按下键到 11 Hour 再 Enter、确定，提交 11:00 并触发 onChange。方向键仍只移动焦点，禁用选项不会被选中。

- **工作流字段权限（Core，X01-F003）**：initiate 下 schema `disabled: true` 的字段保持禁用，不进入可写名单，提交保留 original。源 schema `readOnly: true` 同样不接受客户端覆盖，仍按文本渲染。节点权限把字段标成只读或隐藏的行为不变。

- **浮层触发器（Vue，X01-F002）**：Tooltip、Popover、Popconfirm、Dropdown 与 ContextMenu 合并子按钮时保留 disabled。浮层未禁用时，子按钮的 `disabled: true` 和静态 `disabled` 仍保持禁用；浮层自身禁用时触发器继续禁用。

- **表单 Date 字段（Core，X01-F001）**：表单值相等比较按时间区分 Date。字段已是 1 月 1 日时，`setFieldValue` 写入 2 月 1 日会更新模型，并各触发一次 `onValuesChange` 与订阅。相同时间点的 Date 仍视为未变化，不进入撤销历史。

- **Vue Props 类型（Vue / Core，S13）**：Breadcrumb、Card、ContextMenu、DataExport、Drawer、FloatButton、Form、FormItem、Kbd、Modal、Pagination、Popover、Select、Sidebar、Slider、Space、Splitter、Steps、StepsItem、Tabs、Tooltip、Tree 与 TreeSelect 导出的 `Vue*Props` 与运行时 props 键一致。`VueTreeSelectProps` / `TreeSelectProps` 不再声明 `height`，列表高度用 `listHeight`。Kbd 的 `keys` 接受只读数组。Core `PopoverProps` 增加可选 `closeOnScroll`。这 23 个接口少一个字段或多一个字段时，`pnpm types:check` 失败。

- **动态 class（Vue，S12 / C089-F01）**：ContextMenuItem、ContextMenuMenu、ContextMenuSub、Dropdown、DropdownItem 与 DropdownMenu 每次渲染读取当前 `class` 再合并。同一实例从 attr-before 改为 attr-after 后，DOM 类名为 attr-after。

- **原型键回退（Core / Vue / React，S11）**：Button、Text、Icon、Result、Container、Card、AspectRatio、Avatar 与 AvatarGroup 的运行时映射只认自身的键。`toString`、`constructor`、`__proto__` 走既有未知值回退，不再输出函数文本或抛错；与这些名字相同的图标可以注册为自定义图标。

- **受控显示（Vue / React，S10 / C056-F01）**：ColorPicker 与 CronEditor、Input、InputNumber、InputOTP、MaskInput、Mentions、Radio、RadioGroup、Signature、Switch、Textarea、Transfer、Upload 在受控时，已提交的显示跟随外部值。父级不回写时，色块、输入、hidden 和 checked 回到原值；拖动中的颜色预览、聚焦时未提交的数字文本、未完成的 Cron 字段和 Mentions 查询仍保留草稿。未传 value / modelValue 的非受控用法仍在输入后立即更新。

- **原生事件监听（Vue / React，S09 / C067-F02）**：MaskInput 与 17 个并入组件在内部处理器之后调用调用方的同名原生监听，每个事件回调一次；掩码、IME、菜单、上传和键盘滚动等内部行为及顺序不变。

- **零值内容与尺寸（Core / Vue / React，S08 / C039-F03）**：Descriptions 与 27 个并入组件用存在性判断保留内容槽中的数值 `0`，包括标题、附加内容、前后缀、图标和自定义渲染；React Descriptions 的 `children=0` 优先于 items。FormItem 的标签宽度与 Progress 的轨道高度保留显式 `0`；FileManager 的零列数统一限制为 1，面包屑保留数值 key `0`。

- **原生属性与根样式（Vue / React，S07 / C056-F04）**：ColorPicker 与 37 个并入组件按既定根节点或触发器保留调用方的 style 和原生属性；修复图表、选择器、菜单子组件及链接等分支的透传缺口。ColorPicker 双端 SSR 保留 margin 与 data 属性，React Switch 的 style 作用于外层 label。

- **辅助文案与 Cron（Core / Vue / React，S06 / T01 / X02-F004）**：W9 辅助文案并入标准 TigerLocale，消费者读取 Provider 与组件覆盖后的标签；补齐 13 个语言包的按钮、辅助名称、输入错误及 WorkflowDesigner 重复 key 校验。Cron 摘要按原表达式保留范围、步长和日期 / 星期的 OR 语义，摘要与下次执行时间随语言变化，两端在 320px 下换行显示。

- **主题过渡与辅助媒体（Core / 生成器）**：每个过渡属性分别获得配置的时长与缓动；仅覆盖 easing 时保留预设时长，collapse helper 补齐 max-height 过渡。减少动效、增强对比度与强制色彩的媒体变量覆盖运行时及嵌套主题 scope，应用、切换和释放主题后继续生效。

- **API 文档与 MCP（生成器）**：保留精简 Props 表并在同页补齐其余公开字段，继承展开遵守 Pick / Omit；示例路径读取 Demo 注册与真实组件消费关系；补齐框架回调、Vue emits 与非 Props 父接口事件，修正 API 基线中的泛型继承文本。

## v3.0.0（2026-11-02）

- **3.0 正式版**：五个 `@expcat/tigercat-{core,vue,react,cli,mcp}` 包统一为 `3.0.0`，包含 3.0 预览与候选阶段的组件、主题、表单、浮层、图表和示例改进。从 2.x 升级按 [3.0 迁移指南](docs/MIGRATION-3.0.md) 调整；从 rc.3 升级不变更组件 API。
- **Switch（Core / Vue / React）**：关闭态轨道增加边框并使用更明确的辅色背景，开启态保留主色与透明边框；三种尺寸、禁用和键盘焦点行为不变，React 与 Vue 继续共用 Core 样式。

- **文档与 Skill**：安装说明区分稳定版和预览版，同步 3.0 迁移入口、公开工具名称与 CLI 行为；修复 Skill 入口的 YAML 格式并补齐参考链接，更新 MCP 随包快照。精简 rc.3 验收档案中的过时执行指令，移除失效 benchmark workflow 引用和已发布版本的“未发布”说明。

## v3.0.0-rc.3（2026-10-24）

- **Upload（Core / React）**：React 上传控制器随 layout effect 创建并清理，StrictMode 生命周期重放后使用新的有效控制器，父组件挂载阶段的 ref 提交也正常执行，无需关闭应用的 StrictMode。Core 统一结算自定义请求的取消：条目进入可重试的错误状态，忽略完成后的进度，不再登记同步完成请求的失效 abort 句柄；卸载清理不回写条目。
- **Admin 消费复验（Core / Vue / React）**：FunnelChart 图内只显示首阶段转化率，默认提示与无障碍描述明确标注首阶段、上一阶段比例，使用同一取整口径；删除错误的阶段总和分母，保留自定义 formatter。FileManager 在加载完成、结果数量和语言变化时更新状态播报，修复列表已加载而读屏仍提示“加载中 0 项”的残留。WorkflowActionBar 的操作及“更多”确认气泡首选起端对齐，避免左侧操作把气泡伸进侧栏，继续由共享浮层处理视口碰撞。
- **Tour（Core / Vue / React）**：跟随实际挂载到 ConfigProvider 浮层出口的气泡测量尺寸、绑定观察器并设置焦点，修复首次无目标步骤按零尺寸定位，导致手机上的下一步和关闭按钮移到屏幕外。气泡沿边移入视口，首选与相反方向均放不下时尝试垂直方向，避免覆盖目标；箭头跟随实际方向与偏移，继续指向目标。
- **Example 视觉与交互修复（Vue / React）**：完成外壳、基础、表单、浮层、数据、图表和复杂交互三阶段模型视觉验收；证据由初始矩阵与定向修复复验组成。移动菜单接入已有焦点作用域，修复层级遮挡、窄屏设置、长标题和章节导航；面包屑首页跳转保留部署 base。Playground 只订阅有效主题变化，避免滚动锁重建 iframe；两端主题、语言与明暗继续同步。
- **媒体与布局（Core / Vue / React）**：AspectRatio 兑现已有 `fit`，显式 contain / cover / fill 让内容层与媒体填满比例盒并裁切，默认 / none 保留自然尺寸与可见溢出；同步生成文档和示例。Masonry source 模式补齐纵向间距，packed 模式不重复加距；横向 Card 封面限制窄屏占比，Code 工具栏进入正常文档流，Sidebar 的折叠按钮与侧栏共用纵向容器，恢复 AppShell 主区宽度。
- **浮层、焦点与手势（Core / Vue / React）**：共享移动浮层几何修复 fullscreen / bottom sheet 偏移与宽度，Calendar / DatePicker 在 320px 下收紧边距。跨 document 的元素和焦点判断使用实际 ownerDocument，React 显式跨 document portal target 正确绕过本地 outlet；普通 Modal / Drawer 和 Tour 使用本 document 视口，保留 sandbox 隔离；popup 等焦点落定后判断离开，嵌套浮层保留原触发器。Modal / Drawer 按带方向的位移判断松手，反向上滑不再误关闭。
- **导航与表单**：Menu 横向模式布局作用到内部列表，徽标在展开 / 折叠状态均可见；弹出子菜单只对鼠标指针响应 hover，触控首击正常展开。React Anchor 在事件 / observer 入口去重并回调，消除状态 updater 内触发消费者更新的告警。Vue FloatButton 带徽标时保留链接，Breadcrumb 正确读取折叠项的 Text VNode；Cron 字段数错误只报告 expression issue。双端 OTP、Slider 和菜单示例修复窄屏布局及文案。
- **图表（Core / Vue / React）**：轴标题避让刻度，Heatmap 按标签宽度降低刻度密度，Radar 层级标签放入半径内，横向图例给绘图区保留可收缩空间。BarChart 顶部数值标签使用自动域留白，Funnel 标签采用主题文本与描边；Pie 在未指定外半径时按真实扇区和外标签边界拟合半径与圆心，避免窄屏裁切，两端绑定保持一致。
- **拖放与编辑（Core / Vue / React）**：共享文档拖拽会话跟随 pointer target 的 ownerDocument，列表命中与焦点兼容 iframe，启用拖拽的列表项 / TaskBoard 卡片预先声明 touch-action。TaskBoard touch tracker 仅跟踪位移，取消默认行为留给已有非 passive 监听，消除移动排序的 passive 错误。ImageAnnotation 在可绘制状态提前声明触控行为，Vue MarkdownEditor 切回编辑时恢复当前正文。
- **数据与示例**：FileManager 长文件名约束在网格项内，DataTableWithToolbar 窄屏工具栏换行；Table 示例按完整状态精确筛选，Chat 示例采用真实固定行高，VirtualList 动态行高与 Resizable 刻度接线正确，WorkflowViewer 的内部横滚经真实触摸复验。Avatar 正常 / 恢复图源改为自包含资源；打印、导出和 AppShell 的示例权限通过既有 sandbox 机制显式声明。
- **Admin 升级与发布**：真实应用完成本地包迁移、用法更新及全功能验收，闭合 17 项缺陷，其中 7 项上游问题以原组件根因修复并多轮重新打包消费复验。正式注册表 rc.3 升级后，158 项静态 E2E、本地 22 个关键场景通过；已提交、推送并由既有 Action 发布 [Admin Pages](https://expcat.github.io/Tigercat_Admin/)，实际部署 SHA、线上资源及 20 个选定交互 / 视觉条件已核验。
- **发布与验收**：`v3.0.0-rc.3` 已由既有 tag Actions 发布五包及 Example Pages，五包 `next=3.0.0-rc.3`、`latest=2.9.4`，正式注册表消费 smoke 通过。最终候选通过 9321 项单测、独立 45 项 a11y、50 项 Chromium / mobile E2E，以及五包与四种消费示例 / SSR 门禁；线上关键流程按组合证据接受。两个私有 SPA Example 保持 `1.5.0`；本版不删除或重命名组件 API。验收记录与历史证据限制见 [rc.3 验收档案](docs/RC3-VISUAL-VALIDATION.md)。

## v3.0.0-rc.2（2026-10-22）

- **全仓根因审查**：完成 20 个责任域、175 项采纳修复，保留现有视觉风格并同步双端 API、消费者与迁移说明；该轮 9,363 个单测、50 个 Chromium / mobile E2E、五包 tarball 和四种消费示例 / SSR 验证通过。
- **发布门禁精简**：`quality:release` 改跑完整行为单测与独立 a11y，移除重复导出检查、测试脚本字符串断言和测试源码扫描。Coverage 与全量 size-limit 保留原配置、阈值和诊断入口，改为按需执行；真实 tarball 消费、Button 子路径预算、tree-shaking、静态/API/漂移与示例检查继续阻塞发布。RC 与 Stable 统一先同步版本，提交后在同一 HEAD 重新构建包与 Example 并完成浏览器验证，再从已进入 main 的提交打标签。
- **冗余验证清理**：移除已完成的 R13–R20 迁移规则、与生成器重复的文档 / context7 检查，以及重复的包元数据、导出和模板断言；生成文档漂移统一由 `docs:api:check` 纳入静态入口。发布元数据检查删除 workflow / 文档词句锁定和重复版本展示断言，Example 来源检查删除由类型或编译工具负责的实现形式断言。
- **E2E**：改用每次重新构建的 Vue / React production preview，统一构建基础路径与专用严格端口；删除用例内递归恢复和动态导入重试，保留首个失败。
- **测试与 benchmark**：feedback 分组补登记焦点重绑与 SSR 回归；根入口命令式测试明确等待动态导入，ActivityFeed 改验实际加载回调。删除失效组件模板并改引现有用例，清理不存在 memo 的重复 benchmark，修正 band scale 参数与 Sunburst 叶子数标题。
- **FormWizard（React）**：兑现普通 `children` 的公开契约，支持元素和 `0`，仅在 `null` / `undefined` 时回退到步骤内容，保留函数 `children` 与 `renderStep` 的优先级。
- **示例与编译（Vue / React）**：FunnelChart 纵向示例文案统一使用 `orientation`；Vue WorkflowDetailShell 示例将 SchemaForm 变更回写当前值，提交保留隐藏金额和只读原因；移除 React SankeyChart、WaterfallChart 与图表绑定文件未使用的默认 React 导入，恢复完整 Example 编译。
- **示例与 Playground（Vue / React）**：两端 runtime bridge 显式转发 Modal 子路径的六个命令，修复命令式 Modal 示例加载失败；React Dropdown 共用菜单项示例改用现有 `items` 模型，展示快捷键、勾选和危险项，两端删除未演示的子菜单说明；Space 方向示例文案统一使用 `orientation`。移除 React NotificationBell 与 Table 面板未使用的默认 React 导入。
- **Button / Form 示例（Vue）**：四处重置或提交按钮改用现行 `type` 属性，恢复原生表单重置、提交与校验。
- **ImageCropper 示例（Vue / React）**：JPEG 导出预览随结果替换和示例卸载回收 blob URL，卸载后完成的导出不再创建预览 URL。
- **Modal / FormWizard（Core / Vue / React）**：取消或销毁命令式 Modal 时正常拒绝调用方 Promise，删除重复写入完成状态的私有路径；FormWizard 离开确认使用当前合并语言，动态切换 provider 或组件 locale 后仍正确显示，选择留在当前步骤会返回 `false`。
- **Example**：Vue DemoBlock 在模块内共享现有编译器 client，避免页面切换后遗留实例 Worker，保留并发编译、定期轮换和 OOM 恢复；双端 ConfigProvider 说明与主题文档统一为内层 theme 作用于子树、`document=false` 仅提供 context。Vue 受控状态示例片段与实际 Counter 保持一致，不再用 `??` 吞掉合法空值。
- **共享工具（Core / Vue / React）**：`getUploadLabels` 恢复 en-US 缺键回退；Upload 的排队、重试与单文件提示统一走 locale / labels，补齐 13 个语言包，已显示提示随语言切换更新，三个英文常量删除并提供迁移说明。Markdown 预览支持单列表格及其对齐标记，仍将无管道符的 `---` 识别为横线；Space 删除重复列间距赋值，输出保持不变。
- **文档类型来源与配置清理**：仅由真实公开组件继承触发框架 runtime props 替换，Select 文档恢复 Core `SelectProps` 来源及 `value` 紧凑行，完整解析仍合并框架自有字段；删除已下线组件的 props 优先级、无入口的 TableToolbar 说明与片段，以及未使用的 mixin 收集器。
- **发布检查与 API 基线**：临时 Vue/React Vite 配置移除仓库组件 facts 的导入与顶层求值，四种 tarball 消费示例可独立构建；API 基线只递归星号再导出，具名再导出只记录外部名，清除误收录的内部符号，产品 API 不变。
- **CLI 公开组件清单**：`exports:sync` 从公开组件事实生成随包记录，`exports:check` 检查完整内容；补齐 AppShell、AssigneePicker、NotificationBell、CopyButton、Gallery、Inplace、SankeyChart 与 WaterfallChart，供 `add`、`generate` 与交互列表使用。
- **MCP 技能源与协议**：统一默认随包快照的入口说明；显式远程镜像在解析或缓存前校验实际正文 SHA-256，Pages 与随包清单只包含 `context7.json` 和 `skills/**`。索引初始化失败后可在同一会话重试，tool 返回结构化错误，resource 读取失败走协议错误；route 嵌套与顶层 source 的 `inlined` 标记按响应中的实际正文保持一致，每份正文仍只输出一次。
- **CLI 模板与文档**：生成的 `src/style.css` 通过 `@source` 注册已安装的 `@expcat/tigercat-{vue,react}` 与 `@expcat/tigercat-core` dist，修复 Tailwind v4 不自动扫描 `node_modules` 导致组件 utility 样式缺失的问题；Vue/React 模板共用同一份 CSS 构建函数。根 README 手动安装片段补齐同一 `@source` 契约，并说明相对路径以 `src/style.css` 为准。`playground` 不重写已存在目录的 `src/style.css`，旧 playground 按根 README 在保留自定义 CSS 的情况下补注册即可。
- **CLI 根因修复**：`playground` 的 Vite 启动失败现在以非零码退出，不再静默成功；`doctor` 解析 pnpm 默认与命名 catalog，monorepo skill 快照回退限制在 CLI 所属工作区内，安装态快照经 Node 解析定位（覆盖提升的 node_modules）；`add` 复制随包发布的 portable 示例，无独立示例的组件说明跳过并只打印导入行；`migrate` 改为 token 级声明解析，只改写真实 import/export 声明的说明符与具名绑定（保留别名、type-only 与行内注释），字符串、注释与模板字面量内容不再误伤；删除从未真正生成文档的 `generate docs`；模板 tsconfig 移除多余 `baseUrl`，React 模板补 `src/env.d.ts`，示例 Alert 改用 `type` prop；`generate test` 生成可运行的公共子路径导入骨架，不再断言空 props 渲染。
- **组合组件（Core / Vue / React）**：Vue ActivityFeed / NotificationCenter 第一次新增正常播报且不回放挂载前条目；CommentThread、TaskBoard 与 DataTableWithToolbar 按 Vue 真实 emit 语义识别函数、数组和 Once 监听器，More 不再因自定义 actions 渲染空按钮。双端 AssigneePicker 使用实例级选项 id，并在过滤后保持活动项、ARIA 引用和 Enter / Space 选择一致；TaskBoard 在异步批准期间数据失效或卸载时取消旧移动，保留合法原地更新；DataTableWithToolbar 查询动作复用现有 tableLabels。
- **工作流（Core / Vue / React）**：统一校验任务归属、可操作状态与活动节点，修复长抄送 / 自动通过链被截断的问题。修正退回和前加签的暂停、恢复及签署模式处理，保留已完成任务，避免提前推进或重复恢复；详情提交按当前表单值计算条件分支。动作栏确认层跟随当前动作与候选项，失效时关闭，转交 / 加签未选人时显示本地化提示。设计器新增分支在全树分配唯一 key。
- **FileManager、拖拽与标注（Core / Vue / React）**：FileManager 跟随实际挂载的视口，虚拟网格按行测量并分离滚动区、完整内容与窗口偏移，动态行高、列数和模式变化后的尾部滚动及 Home / End 焦点保持正确。拖拽落下按当前稳定 id 重解位置并保留数字 key 类型，失效会话不再错移替换项。ImageAnnotation 在权限、工具、图片或组件生命周期失效时统一取消草稿、帧和文档会话，正常受控值更新不打断合法笔画。
- **富文本 / 打印 / 拖拽会话（Core / Vue / React）**：默认富文本引擎的图片粘贴在销毁、转为只读 / 禁用或 setValue 真正替换正文后不再迟到写入（恢复可编辑不复活旧粘贴，同值受控回声不取消）。PrintLayout.print() 的打印 iframe 复制消费样式表、constructed stylesheets、文档根匹配状态与根节点继承的 CSS 自定义变量，克隆图片改为 eager 加载并在资源就绪后才打印。Vue RichTextEditor 跟随 FormItem 表单值的后续变化；React RichTextEditor 替换等价引擎时保留当前非受控正文。Vue useDrag 的 containerId 实时跟随响应式 props，挂载后改 id 的跨容器落下正常提交；Core 文档拖拽会话的 user-select 锁按 document 引用计数，重叠会话只在最后一场结束后恢复第一场加锁前的值。
- **数据选择与编辑（Vue / React）**：Table / VirtualTable 的行点击、键盘与工具栏选择统一遵守禁用行设置，保留未加载的已选键。文本与数字编辑支持 Enter 提交、Escape 取消；数字输入在提交事件内使用本次值，Select 选值只提交一次并保留数字类型，打开态 Escape 只关闭下拉框，关闭态 Escape 取消编辑。Vue VirtualTable 从 Table 的事件事实源完整转发事件。
- **虚拟列表与表格（Core / Vue / React）**：列虚拟化保留跳过列的实际宽度，表头、表体、汇总与 colgroup 使用同一窗口，横向滚动可到达末列；VirtualTable 按既有契约在固定列或非数字宽度时回退。Tree 行高或视口变化后重新对齐活动行，保留树内焦点且不抢走外部或主动移除的焦点。删除 VirtualList 从未兑现的 `columns` / `orientation` / `stickyIndexes` 配置及旧分支，迁移见 [MIGRATION.md](docs/MIGRATION.md)。
- **异步事件与数据展示（Vue / React）**：Vue InfiniteScroll、ActivityFeed、CommentThread 与 ChatWindow 统一读取当前监听器返回的 Promise，等待全部监听器完成后再释放请求或清空草稿，失败保留草稿；数组、单次与动态监听器沿用同一适配，双端 ActivityFeed 手动加载也等待 Promise。Collapse 动态切为手风琴时统一裁剪受控和非受控面板，Vue 公开 `headingLevel` 类型；Vue Timeline 可见待办文案与 live 播报共用本地化解析。
- **Feedback 浮层与 SSR（Core / Vue / React）**：React 共享 focus trap 在容器节点被 portal 目标替换后重新绑定当前节点，DatePicker / TimePicker / ColorPicker 初始默认打开不再遗留 inert 与失效的焦点圈，普通重渲染不抢焦点。Vue Modal / Drawer / Tour 的 immediate watch 先判断浏览器全局再读取，关闭态 SSR 不再抛错；Vue Modal / Drawer 打开态 SSR 不再向进程级单例登记层叠计数与 Drawer 层（浏览器行为与样式兜底不变）。删除 LoadingBar 从未生效的公开 `renderBar` 字段（迁移见 [MIGRATION.md](docs/MIGRATION.md)）。
- **表单校验（Core / Vue / React）**：共享引擎在值、结构或清理状态变化后拒绝旧异步结果写回，保留独立字段并发与 trigger 合并；整表校验跳过已登记禁用字段，Vue 的 loading 也复用同一禁用登记。双端 SchemaForm 只读点路径按嵌套值显示且公开规则收集排除只读 overlay，FormWizard 删除最后一步的重复 partial 校验；React Form 在 StrictMode 重放清理后保留 owned engine 与已输入值。
- **懒加载（Core / Vue / React）**：Cascader、TreeSelect 与 Tree 在替换数据源或卸载后使旧请求失效；Cascader / TreeSelect 进入只读或禁用状态时同步失效。Tree 换源清除旧子节点缓存，受控父组件原样回写加载结果时保留缓存（包括 Vue 响应式数组）；React Tree 使用当前回调与状态，多个节点同批完成时保留全部已加载子节点。
- **Select（Vue / React）**：所有用户改值入口统一遵守只读与禁用状态，关闭态 Backspace / Delete 不再修改只读值，禁用标签按钮不可删除；移动端 Done 复用统一关闭逻辑并清除搜索。同步修正选择器空值、Vue Transfer 回调和 `readOnly` 拼写的过期说明。
- **表单基础输入（Core / Vue / React）**：InputNumber 字符串模型与数字路径兑现同一契约——超大整数字符串提交按有限边界夹紧、按 `precision` 定点格式化并对齐 `snapToStep` 网格，`1e-7` 等科学记数法步长真实生效；两端单击、长按与方向键 / PageUp / PageDown / Home / End 全程走同一模型，不再先丢精度转 Number。Slider 兑现 `showRange` / `pushApart` 契约（`showRange=false` 不渲染选区填充；`pushApart=true` 时指针、键盘与刻度提议一致复用 `sliderPushApartRange`），删除从未实现的 `vertical` / `showInput` props 与对应 data 属性（迁移见 [MIGRATION.md](docs/MIGRATION.md)）。React Slider 方向键回调补上 `readOnly` 依赖；两端拖动中变 `readOnly` / `disabled` 时立即释放拖拽会话并清除预览，不再迟到提交；React InputNumber 长按在不可交互后立即停止重复，聚焦不再用旧值覆盖步进显示。React Signature 每笔提交只触发表单 onChange 一次。Vue Upload 成功删除只调用一次 `onRemove` 守卫，移除已无调用方的 `remove` emit 声明（`onRemove` 仍是删除前守卫，返回 `false` 可取消）。
- **导航 a11y 根因修复（Core / Vue / React）**：NavigationMenu mega 面板两端统一为真实 disclosure——Trigger 的 `aria-haspopup` 与实际模式一致，mega 内容不再挂 `role="menu"`，面板链接保留原生 anchor/button 语义与 Tab 顺序，Enter / ArrowDown 初始聚焦落在面板内第一个真实可聚焦节点，Escape 关闭并回 Trigger；Vue 悬停会话在焦点留在面板（含 portal 文档）时不再被指针离开关闭。Vue Menu `multiple` 更名 `openMultiple`；Vue Menu / Dropdown / ContextMenu typeahead 在同一批真实节点上同步 disabled 标志。Vue ContextMenu schema 子菜单改为每层独立展开状态（保留祖先、关闭兄弟；React 原本就按层展开）；两端共享子菜单表面样式常量，disabled 分支悬停不展开、已展开后变 disabled 也不再保持子层可激活。BreadcrumbItem `separator` 覆盖父级分隔符真正生效；React ScrollSpy 容器 key 计算 SSR 安全。
- **Tabs 与示例别名（Core / Vue / React）**：删除 Core `TabsProps` 与 Vue Tabs 从未实现的 `reorderable`；React Tabs 公开 `activation`（默认 `automatic`），Vue 补齐类型导出；Vue 关闭当前页签时按 React 契约先发 `update:activeKey` / `change` 再发 `edit`，焦点落到下一页签，方向键 / Home / End 只遍历可见页签，sr-only 关闭钮不再占据 Tab 停点；React 关闭当前页签回调不再闭包旧 `onChange`，Menu 键盘回调补齐 `itemKey` / `setLayerStop` 依赖。两端示例 Vite 别名改用公开组件事实源生成，Context / Navigation 示例子路径导入不再失败。
- **主题运行时（Core）**：主题变量改为只写作用域样式表，删除并行的 inline 写入路径和与公开契约相悖的 `prefers-color-scheme` 死规则。dark/light 切回 `auto` 与 `dispose` 时按快照只释放本 scope 写入的 class、`data-tiger-color-scheme` 与 `color-scheme`，保留调用前和外部后续的修改。`auto` 下显式 `data-tiger-color-scheme="light"` 优先于 `<html>` 上的 `dark` class，样式表选择器与 `getResolvedColorScheme()` 保持一致。
- **嵌套主题（Core）**：嵌套 scope 的 motion duration 现在派生出 transition shorthand，easing 未设置时继承父级的 `--tiger-motion-ease-standard`。
- **ConfigProvider（Vue / React）**：document ownership 改为响应式，ownership 变化时交接 document handle 与嵌套 scope。接通已公开的 `iconRegistry` 配置（Core 类型与 React Props 此前已存在），Vue ConfigProvider 补齐同名 runtime prop，两端 Icon 实际消费：应用传入的注册表优先于父级，provider 只 dispose 自己创建的注册表。移除无生产读者的 locale scope 接线。
- **forced-colors（Core）**：forced-colors 规则收成单一事实源，tailwind 插件、`tokens.css` 与公开 `forcedColorsCss` 同源生成；插件的完整规则不变，`forcedColorsCss` 与 `tokens.css` 补齐了此前缺失的对比度变量与焦点轮廓。
- **包内容**：`@expcat/tigercat-core` 删除 `tokens.dtcg.json` / `tokens.emitted.css` / `figma.tokens.json` 三个未列入 `exports` 的附带文件，迁移说明见 [MIGRATION.md](docs/MIGRATION.md)。
- **拖拽会话（Core / React）**：跨容器拖拽在切换目标、结束、取消和源容器销毁时同步更新相关列表的状态。React `useDrag` 在 StrictMode 重放 effect 后保持完整的跨容器交互，SSR 与首帧绑定保持不变。
- **useControlledState（React）**：`postState` 每次返回新引用的受控用法不再触发无限重渲染；释放控制时保留最后实际显示的值，包括规范化规则动态变化的场景。
- **i18n（Core）**：懒加载直接返回完整语言包对象时，不再把 datePicker 分区误当整个包而丢掉 common 等其余分区。
- **高亮与 typeahead（Core）**：大小写折叠改变 UTF-16 长度（如 İ 折叠为 i 加组合符）时，Highlight 命中区间正确映射回原文偏移；typeahead 重复字母循环按每个字符的完整折叠串比较。
- **Vue**：`useFullscreen` 在组件卸载时解除 document 全屏事件监听；删除未使用的内部 `coerce-class-value` 文件与 `createFilledIcon` 工具。
- **ImageCropper（Core / Vue / React）**：锁定比例拖动手柄到图片边缘时，选区按锚定点可用空间计算保持比例的最终尺寸，空间不足时可保持原位，不再溢出边界或破坏比例。导出与预览一致：旋转 / 翻转后的导出内容就是选框内看到的画面，90° 旋转不再交换宽高，circular 裁剪按选区内切圆生效；圆形选框描边与遮罩挖孔同步改为内切圆。
- **CropUpload（Vue / React）**：裁剪导出等待期间取消、换图或卸载后，迟到结果不再覆盖新会话状态、误发事件或关闭新裁剪会话。
- **Image（Vue / React）**：React 缓存检查不再把已完成的 fallback 地址写回主图 src；显示备用图时不再绑定主图的 `srcSet` / `sizes` 候选。
- **Segmented（Vue / React）**：选项文字超长时在选项内截断为省略号，图标不再被压缩，相邻选项不再互相重叠。
- **Highlight（Vue）**：默认 slot 的 VNode 子树改为原位克隆并插入高亮，保留嵌套元素与链接结构（与 React 行为一致），不再先拍平成纯文本重建；子组件内容保持不透明、不参与高亮，其前后的原生文本仍正常命中。
- **Image 文档**：`preview` 默认值更正为 `true` 并改写交互描述，`lazy` 说明更正为原生 `loading="lazy"`；Skill references 与 MCP 快照同步。
- **Layout 跳转链接（Vue / React）**：最外层 Layout 的跳转链接只在存在真实 `main` 目标时输出，href 指向实际渲染成 `main` 的那个 Content 的 id（自定义 `id`、Fragment 或静态原生 wrapper 子树、嵌套 Layout 里显式 `as="main"` 的 Content 都算）；React Layout 现在能识别 Fragment 中的 Sidebar 并正确横排。
- **拖拽隔离（Core / Vue / React）**：List 的拖拽容器 id 改为按实例生成，同页多个 List 的同 id 项不再互相串扰；跨容器拖拽时目标列表的同 id 项不再继承 `data-dragging` 标记与位移预览，Drag 自定义渲染拿到的 `isDragging` 与共享绑定一致；指针拖拽的命中测试跳过拖动源自身。
- **Resizable / Splitter（Core / Vue / React）**：边把手命中区恢复真实尺寸（原 `inset-inline-0` / `inset-block-0` 在 Tailwind v4 不存在导致把手 0 尺寸）；预设宽高比按预设自身钳制而不是起点比例（方形起点设 16/9 后拖宽得到 16/9 结果）；RTL 下 origin 偏移不再二次翻转拖动对边。
- **Space / ScrollArea / Masonry / Sidebar / Descriptions（Vue / React）**：Space 命名 `size` 搭配 `verticalSize` 时列间距不再被压成 0；ScrollArea `scrollToMarker` 在有相对定位祖先时定位正确；Vue Masonry 子项动态增删后重新测量分布；React Sidebar 受控 `collapsed` 时 trigger 只发 `onCollapsedChange` 请求、不自行改宽；Vue Descriptions 标题 id 改用 SSR 安全的 `useId`。
- **Row（Vue / React）**：响应式 `gutter` / `align` / `justify` 从一次性读取 `window.innerWidth` 改为静态 CSS 变量级联——输入变量按现有断点 token 经 `@media` 提升，窗口缩放实时生效，SSR 输出不再依赖视口；嵌套 Row 拥有自身默认与断点值，不再继承父 Row 的响应式地图；Vue 的 `align` / `justify` prop 类型修正为接受响应式地图，消除运行时告警。Core `getRowGutterStyleVars` / `getRowAlignJustifyVars` 的返回键改为输入变量名，迁移说明见 [MIGRATION.md](docs/MIGRATION.md)。
- **Carousel（Core / Vue / React）**：滚动窗口改为同一批真实 slide 的循环重排，删除首尾 clone 轨道——跨页保留组件实例（内部状态不丢），DOM/Tab 顺序与可见顺序一致，循环换页沿主轴滑动不倒带，finite 尾部夹紧不留空。`axis="vertical"` 补默认高 16rem（内联样式/工具类可覆盖）与上下方向键、主轴触摸滑动；显式根 `dir` 优先于 ConfigProvider 的 `dir`，RTL 位移方向修正（见 [MIGRATION.md](docs/MIGRATION.md)）。`speed<=0` 或 reduced-motion 时换页立即落地（含动画中途切换），连续导航从渲染位置续跑不跳变。
- **DatePicker / TimePicker（Vue / React）**：只读或禁用时拦截面板与草稿的改值入口，仍可用 Escape 关闭。TimePicker 打开时从当前键入值初始化面板，非法文本则从已提交值初始化；Space / Enter 有草稿时只提交，ArrowDown 提交并打开，确认后不再回退旧值。React 同拍重复提交同一时间范围时只发出一次更新。
- **Countdown（Vue / React）**：按时间戳识别目标与 `now` 的变化，相同时间的 Date 对象替换不再重置计时；更新已过期目标保持归零，更新 `now` 快照不重启计时器。
- **日期解析 / Cron（Core / Vue / React）**：显式 `format` 的日期解析拒绝夹杂非数字的分段，删除失败后回退原生宽松解析的路径。Cron 空白输入返回 `null`，编辑器不再抛异常；React CronEditor 保留其他字段未完成的局部编辑。`nextCronRun` 跳过不匹配的日期和小时，覆盖世纪闰日间隔，返回时间严格晚于起点，并保留夏令时缺时与回拨后的调度语义。
- **图表 Core 根因修复（Core）**：线性刻度按有限安全索引生成，跳过浮点重复值并避开 `toFixed` 精度越界；步长退化或索引无法安全枚举时使用域端点，`[0, 100]` 等普通域与缓存不变。`monotone` / `natural` 曲线在相邻数值 x 差为零或非有限时整条回退直线路径，不再输出 NaN / Infinity，严格变化 x 的样条不变。`layoutSankey` 列分配改为每节点至多处理一次的有限拓扑放松，正常 DAG 最长路径列不变，仍等待循环入边的节点共用无环最深列之后的一个余项列，布局必定终止。Sunburst / TreeMap 先用 `createChartTreeVisit` 一次解析有效子树再做深度、汇总与布局，回边与重复对象保留首次出现，自环与双节点环不再栈溢出或嵌套到几何耗尽。
- **图表组件绘制与命中（Core / Vue / React）**：图例隐藏只影响绘制，对应系列的点、路径与数值标签透明为 0，DOM、键盘导航、域与总量保持不变；Sunburst / TreeMap 图例根项改用 preorder 节点索引映射 active / selected / hidden（修复第二根起选中态错位），祖先隐藏沿树传给后代；React 七处图例 memo 补齐真实依赖，焦点停留图例直接 Space 立即更新。排序 / 过滤 / ordinal 去重后的最近点命中按 `pointIndex` 映射回原始 datum，tooltip 与 point-hover 不再错指；堆叠 Area 的补零只服务几何，交互点 / 键盘 / tooltip 只含原始数据对象。Line / Area 的 `data-plot-hit` 改为无监听的背景层，hover 职责收拢到真实 plot 边界，恢复点与系列的真实 click 及冒泡，空白与填充上的最近点 hover 保留。
- **图表交互与生命周期（Core / Vue / React）**：`observeElementSize` 改为按 border-box 观察（`observeSize` 保持 content-box 语义），双端 ChartTooltip 在内容自增宽或 padding 变化后重新定位，位置数值不变时不写状态，React 移除对每次新建 body 节点的 effect 依赖，关闭或卸载清理观察。Vue Cartesian 与双端 Radar 的帧扫描在卸载时取消。Gantt 拖拽会话在 draggable 关闭、任务禁用 / 移除 / 同 id 替换或日期重写时立即取消并清预览 / 监听 / 指针捕获，不再以旧快照覆盖新数据（Vue 会话改用 shallowRef 保持源任务身份可比），无通知的原地 Date 变异最迟在下一次 pointermove / finish 校验取消；正常拖拽与无关重渲染照常提交。React Gantt 键盘 roving 只遍历可用任务并在落点失效时恢复合法 Tab 入口；React OrgChart 对齐 Vue，每个可交互节点 `tabindex=0`。

## v3.0.0-rc.1（2026-10-05）

- **结构分隔线（Vue / React）**：Layout 头部与侧栏、Menu、PageHeader 和 DataTableWithToolbar 的结构边线改用 30% 的 `--tiger-border`，default / success / warning Tag 描边同样处理；输入框边框保持完整对比度。
- **Menu（Vue / React）**：去掉冗余外框；未选中或禁用项显式使用透明背景，选中项与选中父项的背景不再和默认透明背景竞争。
- **ActivityFeed（Vue / React）**：标题在窄容器内可换行保持可读，移动端时间戳换到标题下方。
- **WorkflowDesigner（Vue / React）**：摘要标题与审批徽章在窄分支卡片内换行；分支改为等高拉伸，分叉 / 汇合间距修正，分支连线在不同高度卡片之间保持连续。
- **WorkflowViewer（Vue / React）**：分叉 / 汇合连接线同样修正；较短的卡片用延伸线接到出口连线；窄屏下溢出的列从滚动区起点即可到达。
- **仓库**：删除已完成的 3.0 波次计划文档（`docs/plan/`），ROADMAP 只登记尚未完成的任务。

## v3.0.0-preview.9（2026-10-04）

- **DatePicker / TimePicker / TreeSelect（Vue / React）**：Escape 关闭最上层选择面板并恢复原触发输入框；TreeSelect 不再把 Escape 当作节点折叠，搜索触发器替换后再恢复焦点。
- **Input（Vue / React）**：错误信息与字数提示出现或消失时保留原生输入框、值与焦点，输入框组继续使用原有布局。
- **ContextMenu（Vue / React）**：浮层保留菜单上下文，选择菜单项先关闭菜单再执行回调，修复打开 Modal 后菜单仍然停留的问题；子菜单同步处理。
- **Anchor（Vue / React）**：尊重调用方 `preventDefault()`，取消组件滚动与 hash 更新；外部页签变化后同步 `getCurrentAnchor` 与 `aria-current`，无需重建链接。
- **图表**：Vue AreaChart / LineChart 的整幅绘图区统一处理点命中。分类轴按 `xTicks` / `ticks` 均匀抽样，多个刻度保留首尾；显式 `xTickValues` / `tickValues` 优先。非整数数量安全取整。
- **窄容器布局（Vue / React）**：折叠 Menu 不溢出带边框侧栏；Pagination 的统计与控件合理换行；NotificationCenter 的标题与时间可换行；CronEditor 按容器宽度重排，长分钟列表说明可换行；WorkflowDesigner 操作表保留可读列宽并在内部横向滚动。
- **发布类型检查**：React 浮层包装通过 props 传入必需的 children，修复构建类型错误。
- **公开类型与维护**：补齐 AppShell、AssigneePicker、NotificationBell、SankeyChart 和 WaterfallChart 缺失的框架 Props 出口。Vue Inplace 发出的事件统一为 `editing-change`，现有 `onEditingChange` 监听不变。清理未使用代码，Vue Carousel 卸载时取消动态减少动画监听，异步分支加载清理不再从 finally 返回。
- **测试与构建脚本**：发布门禁先执行静态与漂移检查，再构建一次包；复用 tarball 的四个示例构建与 SSR 产物检查，消除工作区重复构建和 hydration 重跑。文档/API 基线检查改为只读比较，文档生成只写变更文件。删除测试名和 a11y helper 字符串检查、冗余门禁别名与入口处理死代码；测试扫描覆盖 MCP，并按需加载 axe。Vue/React 的 build/watch 共用入口处理，MCP 构建同步技能快照。API 双端检查复用公开组件事实源，移除空校验；修正 LoadingBar 的体积检查路径。修复浮层测试的零尺寸布局夹具，统一现有格式并让 token emitter 复用仓库格式配置。

## v3.0.0-preview.8（2026-10-03）

3.0 preview 阶段的调整见下列条目；从 2.x 迁移见 [MIGRATION-3.0.md](docs/MIGRATION-3.0.md)。

- **React 浮层生命周期**：OverlayPortal 在提交阶段注册、更新，并在卸载时移除，StrictMode 重放后仍保留打开的层；SSR 与 hydration 继续共用 outlet 内容。共享定位与焦点适配器等待节点实际挂载，关闭、卸载时取消等待，覆盖 Modal、Drawer、菜单与选择器等调用方。
- **WorkflowActionBar（Vue / React）**：更多菜单与确认层使用真实“更多”按钮作为触发器，删除空 span 锚点。取消、Escape 或确认成功后焦点返回按钮。
- **Spotlight（Vue / React）**：聚焦、焦点返回和滚动锁统一交给共享 focus scope；输入节点挂载后自动聚焦，修复 Vue outlet 延迟挂载时漏聚焦。
- **Tabs 文案（Vue / React）**：溢出菜单读取 `locale.tabs.moreTabs`，补齐 13 个内置语言包并支持组件 `labels.moreTabs` 覆盖。删除 `navLabels.moreTabs`，迁移见 [MIGRATION-3.0.md](docs/MIGRATION-3.0.md)。

## v3.0.0-preview.7（2026-10-01）

3.0 preview 阶段的调整见下列条目；从 2.x 迁移见 [MIGRATION-3.0.md](docs/MIGRATION-3.0.md)。

- **基础组件复审（对比 2.9.4）**：恢复 Divider 水平、竖向渐变与 CSS 自定义颜色；Button 支持子组件提供文字，缺少可访问名称时提示而不隐藏按钮；Text 可复制标题保留标签，删除 `resolveCopyableTextTag`。React Tag 关闭钮恢复 Tab 操作。Vue Image 复用原生懒加载，删除重复 observer；Gallery 缩略图保留按钮语义与焦点提示，Vue 根合并 class。CopyButton 复用已有 locale 文案，React 补齐 `label`，Vue 结果 id 按实例生成；补齐 CopyButton 与 Inplace 的框架 Props 导出。Vue ConfigProvider 作废旧语言加载结果。章节滚动保留 hash router 路由，修复 Example 章节导航跳转 404。Skill 与双框架 Example 同步。
- **默认样式（Vue / React）**：补齐 Tag、Collapse、Modal、Drawer 的默认尺寸与遮罩变量，为表格、编辑器、树、工作流和图表的可选主题变量提供语义回退；减轻装饰边线与进度轨道，改善暗色禁用文字和图表块内标签。步骤、分页、胶囊标签与其他实底状态使用配对前景色。按钮组和输入框组的连接选择器改为可被 Tailwind 完整扫描的类名。浮层触发器的重置样式降低优先级，保留内部按钮的颜色与间距。
- **组合组件**：CopyButton、Inplace、AssigneePicker、NotificationBell 与两种图表复用既有按钮、输入框和选项样式；通知铃铛显示图标与未读徽标。SankeyChart 按流量宽度描绘连线，WaterfallChart 的负值使用错误色。React NavigationMenu 在浮层出口保留面板上下文，恢复纵向菜单项与选择后关闭。
- **Example**：Vue / React 补齐八个已有组件的页面入口及 LoadingBar 受控容器示例；修复 ConfigProvider 预览所需导出、Tabs 初始键值和暗色示例背景。窄屏的面包屑与章节导航分行排列，避免重叠。索引生成器复用仓库 Prettier 配置。
- **WorkflowDesigner / WorkflowViewer**：分岔横线按列间距对齐到子节点中轴（列缝不再被百分比吃掉）。设计器横线端点落在子卡顶中心，汇合线与 `+` 同轴。查看器分叉条贴住子卡下落线，汇合条接到各分支竖线并落在下一张卡的顶中心；退回括号的横臂在端点卡片垂直中心，并从卡片右缘伸出。Vue/React 对称。无新 prop。
- **SchemaForm**：分组标题改为整行标题，嵌套内容的左边线画在标题下面。不再用 `legend`：legend 会缩成字段标签的宽度，嵌套组就把「组标题 / 子组标题 / 字段标签」叠进同一列，和输入框并排。每个组一个标题，每个字段一个 label。Vue/React 对称。无新 prop。
- **Button / Icon**：纯图标按钮按 size 收成正方形并清掉文字内边距，图标在按钮里居中。Icon 的尺寸类画在 SVG 上，写在组件上的宽高只约束外层；外层现在把字形居中，并且允许比默认字形更小的盒子把宽和高一起缩进去，不再只挤扁宽度、让多出来的高度从底部溢出。列设置齿轮和同样把 Icon 放进按钮的列表控件走这一套。Vue/React 对称。无新 prop。
- **ImageAnnotation**：选择工具点在标注上会保持选中，删除按钮随之可用；只有点在空白画布上才取消选中。自由绘制按未闭合圆头描边渲染，不再把开路径填充成自交色块。标注层贴在图片框上，并用 `preserveAspectRatio="none"` 把指针换算回 viewBox，舞台滚动时笔迹不再被拉歪。Vue 写出真实的 `stroke-width` / `fill-opacity`。Vue/React 对称。无新 prop。
- **Splitter**：拖动 gutter 回写 `update:sizes` / `onSizesChange` 时保持各 pane 的单位。百分比仍是内容区（容器减去 gutter）的百分比，所以 `v-model:sizes` 之后比例继续跟容器走；像素仍是像素。`resize` 事件里的 sizes 仍是像素。示例水平分割把面板文案绑到这份受控值。Vue/React 对称。无新 prop。
- **Spotlight**：快捷键徽标只出现在对应命令行的行尾。去掉面板底部重复列出同一快捷键的 footer，以及只为它存在的 `spotlightFooterShortcuts` 和 `navLabels.spotlightFooter`。
- **OrgChart**：节点左侧色条改为与卡片圆角同心的内缩条，边框画在色条之上。各节点色条长度和与左边框的间距一致。Vue/React 对称。无新 prop。

## v3.0.0-preview.6（2026-09-27）

- Hotfix for the preview.5 declaration build: narrow polygon and freehand before path data so React dts accepts ImageAnnotation geometry. 来源：[preview-3-0-0-preview-6.md](.changeset/published/preview-3-0-0-preview-6.md)。

## v3.0.0-preview.5（2026-09-27）

- Example visual-QA wave2 N1–N24 (batches A–Q): TreeSelect/overlay, ColorPicker, DatePicker, Tabs, Steps, Spotlight, Tooltip, charts focus, OrgChart, Splitter, ImageAnnotation, icon-only Button, SchemaForm nested groups, approval connectors, timeline axis, CropUpload, Example shell accordion and locale/theme. 来源：[preview-3-0-0-preview-5.md](.changeset/published/preview-3-0-0-preview-5.md)。

## v3.0.0-preview.4（2026-09-26）

- Example visual-QA wave N01–N35 (batches A–J): locale defaults, focus/popup chrome, feedback tokens, overlay dismiss, form controls, timeline axis, steps/tabs/nav, data layout, demo chrome, workflow/inspector design. 来源：[preview-3-0-0-preview-4.md](.changeset/published/preview-3-0-0-preview-4.md)。

## v3.0.0-preview.3（2026-09-26）

- 3.0.0-preview.3: visual QA fix wave — tear down portaled overlays on route change, show the date-range month, place image-preview chrome, paint avatar/badge fills, clip rate half-stars, round the input focus ring, shrink short demo frames, load rocketIcon in the sandbox, put the code language label in a header, paint the dark theme surface, draw watermark tiles at 15% ink, show skeleton bars, give linear progress a track height, scroll ScrollSpy sections inside srcdoc, keep message controls clear of toasts, position React dropdown menus, and keep FloatButton groups in their own viewport. 来源：[preview-3-0-0.md](.changeset/published/preview-3-0-0.md)（文件名不带 preview.3，正文写的是这一版）。

## v3.0.0-preview.2（2026-09-25）

`.changeset/published/` 没有这一版的 changeset，这里不补写组件变更。

## v3.0.0-preview.1（2026-09-24）

`.changeset/published/` 没有这一版的 changeset，这里不补写组件变更。

## v2.9.4

v2.9.4：2.9.3 的包元数据已写出，但 npm tarball 返回 404。本版只把同一产品内容重新发成可安装的包，没有新的 API。

## v2.9.2

v2.9.2：修复发布构建类型错误（React ChatWindow `Input` onChange、InfiniteScroll `orientation` 观察者选项、Popover `aria-label`、SchemaForm 与 HTMLAttributes 交叉）。产品内容与 2.9.0/2.9.1 深检收口一致。

## v2.9.1

v2.9.1：修复 `list-reorder` 使用已更名的 `DragConfig.direction`（应为 `axis`），解除 core `tsc`/发布构建失败。产品内容与 2.9.0 深检收口一致。无新必填 prop。

## v2.9.0

v2.9.0：深检完美重审 breaking（含此前 additive 补齐）。不是 BPMN / Flowable / Camunda。Vue/React 对称。迁移见 [docs/MIGRATION.md](docs/MIGRATION.md#v290)。

- **Form / SchemaForm**：Vue 值对象改为 `modelValue`（`v-model`），删除 `model` / `update:model`。React 改为 `value` + `onChange`，删除 `model`。SchemaForm 非受控种子改为 `defaultValue`（原 `defaultModel`）。
- **Input / Textarea（React）**：`onChange` 改为值（string/number），不再发 DOM 事件。原生事件走 `onInput`。
- **Tabs（React）**：`onChange(activeKey)` 替代 `onActiveKeyChange`。
- **FormWizard**：步变化改为 `onStepChange` / Vue `step-change`，删除 Wizard `onChange`。`finish()` 仅在最后一步生效。
- **Size**：Pagination / Tabs / Steps / FormWizard 统一为 `sm|md|lg`（默认 `md`）。删除 `small|medium|large` 与 Steps `default`。Table 内置分页跟随 Table `size`。
- **公开别名**：删除 `Kanban` / `DonutChart` / `ImageViewer` / `Fullscreen`（`as`）。请用 `TaskBoard`、`PieChart` + `innerRadiusRatio`、`ImagePreview`、`FullscreenButton`。
- **TreeSelect**：`clearable` 默认 true（与 Select/Cascader 相同）；`checkStrictly` 默认 false（与 Tree 级联相同）。
- **List**：`rowKey` 默认 `'id'`（与 Table 相同）。
- **ActionBar**：`items={[]}` 表示没有按钮，不再回落到 `buttonPolicy`。
- **PieChart（Vue）**：有 `slice-click` 监听时与 React 一样可交互。
- **Card**：`title` 是可视标题；原生 tooltip 用 `htmlTitle`。
- **Tree**：删除 `filterValue`；查询只走 `searchValue`。
- **Radio**：`status` 有错误描边与 shake，与 Checkbox/Slider 一致。
- **VirtualTable**：缺少 `id` 时回落到 dataSource 下标，选择仍可用。
- **DataExport**：默认 formats 含 csv；下拉触发器绑定 `triggerAriaLabel`；`customExport` 可替换内置序列化。
- **Popover（React）**：节点内容走 `content`，删除 `contentContent`。
- **SchemaForm**：Vue 根就是 Form（`data-tiger-schema-form` 打在 form 上）；`source` 跑 `mapIn`。Widget 并集含 date/time/cascader/tree-select/slider/upload/color/rate/tags。
- **空值**：DatePicker 空范围是 `null`；Cascader 受控空是 `[]`；ColorPicker / CronEditor 清空是 `null`。
- **direction**：布局/步进/图用 `orientation`，Layout 用 `mode`，ScrollArea/Drag 用 `axis`，ConfigProvider 用 `dir`。Table 排序仍是 `direction: asc|desc`。
- **Locale**：Marquee 读 `ariaLabel`；Designer 删除未绑定的 `emptyText`；Signature 增加 `clearText`。
- **框架映射**：TaskBoard `renderCard` 上下文对象；Vue CollapsePanel `extra` 与 List `header`/`footer` 是 prop（slot 优先）；ConfigProvider 不再把 attrs 沉到 `div.contents`。
- **图表**：全部公开图接受 `locale` / `labels`。
- **ref**：Image / CodeEditor / CropUpload / Tour / Affix / Anchor 的 React ref 与 Vue expose 同一 handle。
- **Masonry**：首屏宽度两侧都是 0，直到 ResizeObserver。
- **Table CSV**：与 DataExport 相同的 skip 规则（render-only、hiddenColumnKeys）。

深检 additive 补齐（同轮）：无新必填 prop。公开别名在 breaking 删除前列仍可 import。

- **文档**：compact Default 列补上运行时默认（Select `multiple` false、List 分页关、Table 分页开、ImagePreview `open` 关等）；PrintPageBreak Vue 不再写成纯透传。`COMPONENT_USAGE_NOTES` 收进审计 traps（FormItem 写而不读、Table/List 分页、Tree vs TreeSelect `checkStrictly`、DatePicker/TimePicker 空范围、size 三套字符串等）。`patterns/common.md` 增加框架差异表。
- **示例**：WorkflowTimeline / Viewer / DetailShell playground 从 `timeline/04`–`06` 迁到 `workflow-timeline` / `workflow-viewer` / `workflow-detail-shell`。Timeline 01–03 仍是骨架时间线。Vue/React 对称。
- **FormItem**：Checkbox / CheckboxGroup / Switch / RadioGroup / Slider / Upload / Transfer 在省略公开 value 时读取 context（boolean/list/tuple 不会把 `''` 当成字符串）。Vue/React 对称。
- **SchemaForm**：Vue action Submit 的 `errors` 与引擎一致（不再硬编码 `[]`）。转发 Form 的 `controller` / `undoable` / `maxHistorySize` / `fieldDependencies` / `onValidate`。
- **RichTextEditor**：React 省略 `value` 时从 FormItem 播种引擎；容器 `style` 与 `height` 合并。
- **Slider**：`status` 接到视觉 / `aria-invalid` / shake。
- **Input / Textarea**：Vue 增加非受控 `defaultValue`（有 `modelValue` 或 FormItem 值时忽略）。
- **Rate / Signature / Mentions**：同时接受 `readonly` 与 `readOnly`；冲突时用 `readonly`。
- **CronEditorSize / RateSize**：类型别名为 `ComponentSize`（导出名保留）。
- **TreeSelect**：`listHeight` 是 overlay `height` 的别名（两者都传时 `listHeight` 胜出）。
- **Mentions**：补齐 Textarea 字段 props（`autoResize` / `maxLength` / `showCount` / `readonly` / `clearable`）。
- **RadioGroup / CheckboxGroup**：可传 `options[]`；有 children / 默认插槽时忽略 options。SchemaForm radio 走同一路径。
- **SplitButton**：React `type` / `htmlType` 打在主按钮上，不再落到 group `div`（`htmlType` 胜出）。
- **Breadcrumb**：overflow 省略号 `aria-expanded` 跟随本地 expand 状态。

## v2.8.5

v2.8.5：Steps / WorkflowDesigner 竖向连接线彻底修复。无新必填 prop。公开别名仍可 import。不是 BPMN / Flowable / Camunda。Vue/React 对称。

- **Steps**：竖/横连接线几何改由 Tailwind plugin 注入（`.tiger-step-tail*` / `.tiger-step-icon-col*`），不再依赖 `inset-inline-start-*` 等易被 JIT 漏扫的 utility。竖线穿过图标列中轴。消费者须加载 `@plugin "@expcat/tigercat-core/tailwind"` 或 `/tailwind/modern`。
- **WorkflowDesigner**：画布脊线改为穿过节点卡片水平中心；节点间 `+` 落在同一中轴。嵌套子树共用中心轨，去掉左侧 `border-s-2` 孤儿轨。几何走 plugin CSS。仍是 simple JSON 树。

## v2.8.4

v2.8.4：与 2.8.2/2.8.3 同内容。2.8.3 在 npm 上 `latest` 已指向该版本，但 core/vue/react tarball 持续 404，故再发一版把 latest 落到可安装包。

## v2.8.3

v2.8.3：与 2.8.2 同内容。2.8.2 在 npm 上 `@expcat/tigercat-{core,vue,react}` tarball 404（changeset 报成功），故再发一版把 latest 落到可安装包。

## v2.8.2

v2.8.2：Line/Area 图 `data-plot-hit` 在 `hoverable` 时触发 `onPointHover` / `point-hover`（tooltip 行为不变）。Vue cartesian 点焦点/键盘去掉 `SVGGraphicsElement` 双断言。无新必填 prop。公开别名仍可 import。不是 BPMN / Flowable / Camunda。不砍工作流 2.5/2.6 能力。Vue/React 对称。

- **Charts**：`useCartesianSeriesPoints` 的 plot-hit 移动在 `hoverable` 时调用 `onPointHover`（Vue 发 `point-hover`）。默认仅 tooltip 的路径不变。
- **Vue**：cartesian 点 `focus`/`keydown` 使用 `SVGElement`（`instanceof`），与 React `KeyboardEvent<SVGElement>` 对齐。
- **测试**：PieChart 补 `innerRadiusRatio` + 中心文案；TaskBoard 补泳道 DOM（Kanban spec 保留）。
- **发布**：已发布 changeset 迁到 `.changeset/published/`，避免误跑 `changeset version` 把 2.7+2.8 叠成 2.9。版本仍用 `scripts/sync-version.mjs`。

## v2.8.1

v2.8.1：React Line/Area 共用 cartesian 点键盘事件类型修正。GitHub Pages 示例 `tsc` 可通过。无运行时行为变化。无新必填 prop。公开别名仍可 import。不是 BPMN / Flowable / Camunda。不砍工作流 2.5/2.6 能力。Vue/React 对称。

- **React**：`useCartesianSeriesPoints` 的 `handlePointKeydown` 使用 `React.KeyboardEvent<SVGElement>`，`ownerSVGElement` 类型正确。Vue 侧本已 `as SVGElement`。

## v2.8.0

v2.8.0：内部内聚。生成文档降格三别名；下载 Blob 单源；看图/看板类型与 utils 折进保留件；Line/Area 笛卡尔尺度与点交互共用。公开别名仍可 import。无新必填 prop。不是 BPMN / Flowable / Camunda。不砍工作流 2.5/2.6 能力。Vue/React 对称。

- **文档**：`docs:api` 不再把 ImageViewer / Kanban / DonutChart 写成一等用法片段。关键词「环形图」「看板」指向 PieChart / TaskBoard。component-index 仍列出公开名。保留件 compact props 补上 `minScale`、`swimlanes`、`innerRadiusRatio`。
- **core**：`downloadBrowserFile` 单源（Table CSV / DataExport / chart export）。`imageViewer*` 手势与类名并入 `image-utils`；`image-viewer-utils.ts` / `types/image-viewer.ts` / `types/kanban.ts` 改为 re-export。`DonutChartProps` / `KanbanProps` 去掉与父接口重复的字段声明。
- **Charts**：LineChart / AreaChart 共用 `resolveCartesianSeriesScales` 与 `useCartesianSeriesPoints`。公开图种 API 不变。Vue AreaChart 的 `onPointClick` 现在会调用（与 Line / React Area 对齐）。
- **别名**：`ImageViewer` / `Kanban` / `DonutChart` 公开名与子路径 **未删**。examples 仍走 `/image-preview` `/task-board` `/pie-chart`（2.7.2 硬切）。
- 行为变化（非 breaking、无新必填 prop）见 [docs/MIGRATION-2.8.md](docs/MIGRATION-2.8.md)。

## v2.7.2

v2.7.2：与 2.7.0/2.7.1 同内容。2.7.1 在 npm 上 core/vue tarball 持续 404，故再发一版把 latest 落到可安装包。

## v2.7.1

v2.7.1：与 2.7.0 同内容。2.7.0 在 npm 上版本被 staged 后 tarball 404（重发遇 E409），故再发一版。

## v2.7.0

v2.7.0：组件瘦身。三组薄别名收进保留件（ImageViewer→ImagePreview、Kanban→TaskBoard、DonutChart→PieChart）；CSV escape 与看板 swimlane helpers 单源。公开别名仍可 import。无新必填 prop。不是 BPMN / Flowable / Camunda。不砍工作流 2.5/2.6 能力。examples 现已不再演示别名路由（见上方未发布条目）。

- **ImageViewer**：实现迁入 `ImagePreview`；`./ImageViewer` 子路径指向 Preview dist。`minZoom`/`maxZoom` 映射不变。新代码与示例用 ImagePreview。Vue/React 对称。
- **Kanban**：实现迁入 `TaskBoard`；`./Kanban` 子路径指向 TaskBoard dist。默认 `showCardCount`/`allowAddCard` 仍为 true。新代码与示例用 TaskBoard。Vue/React 对称。
- **DonutChart**：实现迁入 `PieChart`；`./DonutChart` 子路径指向 PieChart dist。默认 `innerRadiusRatio` 仍 0.6。新代码与示例用 PieChart。Vue/React 对称。
- **core**：Table CSV 与 DataExport CSV 共用 `escapeCsvValue`；`kanban-*` 类名/泳道 helpers 实现并入 `task-board-view`（公开名不变）。
- **WorkflowDetailShell**：header / action 槽改为 `div[data-slot]`（壳已是 `role="region"`，不再嵌套 banner/contentinfo landmark）。粘底布局 class 不变。Vue/React 对称。
- 行为变化（非 breaking、无新必填 prop）见 [docs/MIGRATION-2.7.md](docs/MIGRATION-2.7.md)。

## v2.6.1

v2.6.1：与 2.6.0 同内容。2.6.0 在 npm 上 `@expcat/tigercat-core` 只写出元数据、tarball 404，故再发一版。

## v2.6.0

v2.6.0：审批详情一流粘底 + Designer 纵向流程画布观感。无新必填 prop。不是 BPMN / Flowable / Camunda。

- **WorkflowDetailShell**：根布局 `h-full flex-col`；body `flex-1 min-h-0 overflow-auto`；action `shrink-0 sticky bottom`。宿主给有界高度（`flex-1 min-h-0` / 父级 `h-[32rem]`）即可，**勿再手算 magic rem**。示例 `timeline/06`。单测覆盖「固定壳高内 action 在 body 外」。Vue/React 对称。
- **WorkflowDesigner**：纵向摘要卡流程画布（轨道 + 节点间圆形 `+` 插入点）+ 右侧 Inspector 同屏；未选中时 Inspector 显示 `inspectorEmpty`。减弱 Card `shadow` 列表感。仍是 simple JSON 树，四 Tab / validate API 不变。示例 `workflow-designer/01`。Vue/React 对称。
- **WorkflowActionBar**：主条 `flex-nowrap overflow-x-auto`，窄屏不再折行把次按钮挤出首屏。Vue/React 对称。
- 行为变化（非 breaking、无新必填 prop）见 [docs/MIGRATION-2.6.md](docs/MIGRATION-2.6.md)。
- **size-limit**：本版实测 `Core (full)` 229.9 / `Vue (full)` 433.92 / `React (full)` 476.51 kB gzip，仍低于 v2.5.0 上限（230 / 434 / 477），未调预算。

## v2.5.4

v2.5.4：与 2.5.3 同内容。2.5.3 在 npm 上 `@expcat/tigercat-react` 只写出元数据、tarball 404，故再发一版。

## v2.5.3

v2.5.3：WorkflowActionBar 溢出确认层不再渲染隐藏/不可见 trigger（0×0 disabled 无名按钮）。无新必填 prop。不是 BPMN。

- **WorkflowActionBar**：`placement: more` 的 Popconfirm 仅在确认打开时渲染，关闭时不留下 disabled 幽灵按钮。Vue/React 对称。

## v2.5.2

v2.5.2：与 2.5.1 同内容。2.5.1 在 npm 上只写出元数据、tarball 404（staged 409），故再发一版。

## v2.5.1

v2.5.1：审批/工单扫读小修。Descriptions 标签不拆字；SchemaForm extra 进控件列；Designer 操作按钮 nowrap；Badge primary 实底对比度。无新必填 prop。不是 BPMN。

- **Descriptions**：水平/垂直标签 `whitespace-nowrap`，窄列不再逐字折行。
- **SchemaForm / FormItem**：`extra` 画在控件列（输入框下方），不再与下一字段 label 抢位。FormItem 新增可选 `extra`。
- **WorkflowDesigner**：Inspector 操作按钮 `whitespace-nowrap`，避免「移除」竖排。
- **Badge**：`primary` 使用实底 `--tiger-primary`，独立数字对比度可读。
- **WorkflowActionBar**：同意确认为 `info` 图标 + `top-end`，不再用警告三角。拒绝仍为 error/danger。

## v2.5.0

v2.5.0：工作流一流完整版。Designer Inspector 四 Tab；ActionBar 完整动作（加签 / 退回 / 退回修改）；按人 `tasks`；字段权限 × SchemaForm；可选 `WorkflowDetailShell`。不是 2.4.2 的补丁包。不是 BPMN / Flowable / Camunda。组织 / 字典不进主包。有计划的行为变化见 [docs/MIGRATION-2.5.md](docs/MIGRATION-2.5.md)。无新必填 prop。

- **Core 模型 / `reduceWorkflowAction`**：节点可配 `approverPolicy`（`ApproverSource` 契约，宿主 `resolveApprovers`）、`buttonPolicy`、`fieldPermissions`、`advanced` 策略枚举。运行态可选 `tasks[]`（per-actor：assignee / status / actedAt / comment）；`workflowActorProgress` 以 tasks 为准，缺省回落 `actors` + 节点 status（兼容 2.4.2）。纯函数 `reduceWorkflowAction` 覆盖 approve / reject / transfer / addsign（前/后） / return（选节点） / cancel / comment / request_changes。locale 全量键一次写完。不是 BPM 引擎，不跑组织解析。
- **WorkflowActionBar**：默认视觉序同意→拒绝→转交→退回→加签→撤回→评论；`request_changes` 可选。`placement: more` 进溢出菜单（Esc / 方向键 / 焦点返回）。`commentRequired` **空意见拦住 `onAction`**（相对 2.4.2「只换文案」有意升级）。`return` 需 `returnTargets` 或 `renderReturnPicker` / `#returnPicker`；`addsign` / `transfer` 需 `renderAssigneePicker` / `#assigneePicker`。加签确认层可选 before / after。缺 `buttonPolicy` 仍用 2.4.2 默认集（不含加签/退回）。示例 `timeline/04` `05`。Vue/React 对称。公开 API 增补，无新必填 prop。
- **WorkflowViewer / WorkflowTimeline**：会签每人一行（`tasks` 优先，否则 `actors`）；加签临时节点标记、退回目标高亮、条件未走支弱化。仍同一套 `WorkflowTimelineStep`，不另起 Timeline。示例 `timeline/04` `05`。公开 API 增补，无新必填 prop。
- **WorkflowDesigner**：画布摘要卡 + 右侧 Inspector 四 Tab（审批人 / 操作按钮 / 表单权限 / 高级）；调色板 + 节点间 `+` + 复制/删除；`buttonPolicy` / `fieldPermissions` / `approverPolicy` 可编辑；缺发起/缺结束/空审批人/无分支阻塞提示。仍是 simple JSON 树，不是 BPMN / Flowable / Camunda。示例 `workflow-designer/01` `02`。公开 API 增补，无新必填 prop。
- **字段权限 × SchemaForm / WorkflowDetailShell**：`applyWorkflowFieldPermissions(schema, permissions, mode)`（`initiate` / `approve` / `readonly`）派生 SchemaForm；可选 `WorkflowDetailShell` 布局配方（header / form / tabs / sticky action）。不是表单设计器，不是第二套 Timeline。示例 `schema-form` 与 timeline 联合。公开 API 增补，无新必填 prop。
- **本版明确不做**：嵌入 Flowable / Camunda / Activiti；BPMN 2.0 画布；第二套 Timeline / Menu；租户 / 部门 / 岗位 / 字典作为 Tigercat 组件；把 SchemaForm 做成飞书式表单设计器。加签 / 退回自本版起为正式目标。
- **同步 `.size-limit.json` 预算（v2.5.0 实测）**：`Core (full)` 220→230 kB（实测 229.64）、`Vue (full)` 420→434 kB（实测 433.6）、`React (full)` 462→477 kB（实测 476.18）；locale / ActionBar / Designer / DetailShell 增补带动若干子路径略超，一并按实测上调。

## v2.4.2

v2.4.2：审批详情扫读。Viewer 状态色点/进行中 + 路径图例；会签人用 `actors` 列在卡内；ActionBar 主次序 + 确认 description / 意见框；Designer 摘要卡 + 选中编辑 + 兄弟插入。无新必填 prop。不是 BPMN，不是加签引擎。

- **WorkflowViewer / WorkflowTimeline**：当前节点可扫读（状态色点 +「进行中」，不只 ring）；`highlightPath` 时图例含当前路径 / 未走分支 / 驳回回退点。会签/或签/依次在卡内列 `actors`（countersign 显示 N/M），不要把人做成 `children` 并行卡。`kind=cc` 状态「已抄送」、视觉弱化。同一套 `WorkflowTimelineStep`，不另起 Timeline。示例 `timeline/04` `05`。公开 API 增补（可选 `actors`），无新必填 prop。
- **WorkflowActionBar**：默认视觉序同意→拒绝→转交→撤回→评论；`confirm` 为 title + description（拒绝/撤回 danger）；拒绝可意见框，空意见仍提交；`commentRequired` 只换文案/aria。`onAction(item, payload?)` 第二参可选。示例 `timeline/04` `05`。默认集合不加签/退回选节点。公开 API 增补，无新必填 prop。
- **WorkflowDesigner**：未选中摘要卡（kind 色点、标题、审批人名、signMode Tag）；选中后右侧/下方编辑 title / kind / signMode / actors。兄弟 `+` 调用 `insertWorkflowStepAfterPath`。仍是 simple JSON 树，不是 BPMN / Flowable / Camunda。示例 `workflow-designer/01` `02`。公开 API 增补，无新必填 prop。
- **同步 `.size-limit.json` 预算（v2.4.2 实测）**：`Core (full)` 216→220 kB（实测 219.2）、`Vue (full)` 413→420 kB（实测 418.95）、`React (full)` 455→462 kB（实测 461.26）；locale / Viewer / Designer 增补带动若干子路径略超，一并按实测上调。

## v2.4.0

v2.4.0：WorkflowDesigner 简单 JSON 树流程编辑器；SchemaForm schema 驱动表单。无新必填 prop。Captcha 未做。

- **WorkflowDesigner**：简单 JSON 树流程编辑器，复用 `WorkflowTimelineStep`（不是 BPMN / Flowable / Camunda）。可选 `path` 只编辑该节点的 children 并回写整树。Core helpers 可从 `@expcat/tigercat-core/workflow-designer` tree-shake。Vue `v-model` / React `value`+`onChange`。示例 `workflow-designer/01` `02`。公开 API 增补，无新必填 prop。
- **SchemaForm**：schema 驱动表单，复用 Form / FormItem 校验与条件 DSL。字段定义、布局 groups（可嵌套）、点路径嵌套值、`valuePath` / `mapIn` / `mapOut` 值映射。Core helpers 可从 `@expcat/tigercat-core/schema-form` tree-shake。Vue `model` / `update:model`，React `model` + `onChange`。示例 `schema-form/01` `02`。公开 API 增补；Captcha 未做。无新必填 prop（对已有 Form API）。

## v2.3.2

v2.3.2：中台展示加深。WorkflowViewer 只读审批树 + ActionBar 确认配方；MenuSchema 元数据与 `schemaToRouteRecords`。无新必填 prop。

- **WorkflowViewer**：只读钉钉风审批树，复用 `WorkflowTimelineStep`（含 children 并行/抄送/条件分支 stub），不另起一套时间线。会签/或签/依次为展示字段；当前路径高亮与驳回回退点只读。`WorkflowActionBar` 可选 `confirm` 确认框配方，文案走 `locale.workflowTimeline`。Vue/React 对称。示例 `timeline/05`。公开 API 增补，无新必填 prop。
- **MenuSchema 元数据**：`hideInBreadcrumb` / `flatMenu` / `badge` / `iframeSrc` 留在 schema，不写进 `MenuItem`。纯函数 `schemaToRouteRecords` 产出框架无关路由记录（`name` / `path` / `meta`），不做 `addRoute`。`flatMenu` 在菜单里把子节点提到当前层（父级仍作叶子），路由树则把子记录与父级并列；`hideInMenu` 页面仍会进路由记录。Vue/React 示例 `menu/05`。公开 API 增补，无新必填 prop。
- **同步 `.size-limit.json` 预算（v2.3.2 实测）**：`Core (full)` 214→216 kB（实测 215.31）、`Vue (full)` 411→413 kB（实测 412.4）、`React (full)` 453→455 kB（实测 454.36）；WorkflowViewer / locale / MenuSchema 增补带动若干子路径略超，一并按实测上调。

## v2.3.1

v2.3.1：Admin 审查回流的展示修复。无新必填 prop。

- **WorkflowTimeline 状态 Tag 跟 locale**：`locale.workflowTimeline`（zh-CN「已通过 / 进行中 / 待处理 / 已驳回 / 已撤销」）+ `labels` 覆盖；`workflowStepStatusLabel(status, labels)` 可读 overlay。Vue/React 读 ConfigProvider。公开 API 增补，无新必填 prop。
- **Message 默认 `top` 居中**：容器用 inline `left:50%; transform:translateX(-50%)`，不再依赖宿主是否扫到 `inset-inline-0`。Guest / Shell 不再钉在视口左上。Vue/React。公开行为修复。
- **计数折线全 0 时 Y 轴不再到 -1**：`getNumberExtent` 对非负序列不把域扩到负数；全 0 为 `[0, pad]`。Vue/React 笛卡尔图共用。公开行为修复。
- **Standalone Badge `content={0}` 显示 0**：计数徽章默认 `showZero`；overlay（`standalone={false}`）仍隐藏 0。显式 `showZero` 优先。Vue/React。公开默认值放宽。
- **同步 `.size-limit.json` 预算（v2.3.1 实测）**：`Core (full)` 213→214 kB（实测 213.76）、`Vue (full)` 409→411 kB（实测 410.05）、`React (full)` 451→453 kB（实测 452.15）；locale 增补带动若干子路径略超，一并按实测上调。

## v2.3.0

v2.3.0：中台动态菜单 schema 与审批时间线。MenuSchema 过滤后映射到现有 Menu；WorkflowTimeline / WorkflowActionBar 是展示层，不接 BPM 引擎。Vue/React 对称。

- **MenuSchema helpers**：`MenuSchemaNode` + `filterMenuByPermission` / `menuSchemaToMenuItems`。按权限码过滤、`hideInMenu` 提升子节点、空组修剪；`path` / `permission` 留在 schema，不写进 `MenuItem`。Vue/React 示例 `menu/04` 用 mock 后端 JSON 喂 sidebar Menu。公开 API 增补，无新必填 prop。
- **WorkflowTimeline / WorkflowActionBar**：core 审批步模型（normalize/sort、status、`workflowStepsToTimelineItems`），映射到现有 Timeline，不 fork `TimelineItem`。Vue/React 组件画步骤时间线 + approve/reject/transfer/cancel/comment 动作条。示例 `timeline/04`。公开 API 增补，无新必填 prop。本版不做 Flowable/Camunda 引擎或流程设计器。

## v2.2.0

v2.2.0：收下 Tigercat_Admin 上游开放项。P1 全部落地；列出的 P2 按建议 API 一次做完，去掉双轨 workaround。Schema 表单、人机验证码、图表基元精细联动本版不做，理由见下。

- **同步 `.size-limit.json` 预算（v2.2.0 实测）**：`Core (full)` 211→213 kB（实测 212.37）、`Vue (full)` 405→409 kB（实测 408）、`React (full)` 447→451 kB（实测 450.1）；若干含子路径因官方 icon 名集与 locale 增补略超，一并按实测上调。

- **Calendar `events` / `dateCellRender` / `#dateCell`**：月视图格子可画事件。`events` 按本地 `yyyy-MM-dd` 匹配；不传自定义渲染时画色点。React `dateCellRender(date, extra)` 与 Vue `#dateCell="{ date, events, extra }"` 对称。格子 `aria-label` 含 `{n} events` / `{n} 个日程`。Vue/React。公开 API 增补，无新必填 prop。
- **Text `copyable`**：`true` 或 `{ text?, tooltip?, onCopy? }`。复制钮可键盘操作，成功走内部 tooltip + `aria-live`（复用 `locale.code` 文案）。Vue/React。公开 API 增补，无新必填 prop。
- **滚动祖先自动探测**：Affix / Anchor / BackTop / ScrollSpy 未传 `target` / `getContainer` 时沿 DOM 找最近 overflow 祖先，找不到再回落 `window`。显式选择器 / Element / `null`（window）仍覆盖。core `findNearestOverflowAncestor`。若必须钉 `window`，传 `target={window}` 或 `getContainer={() => window}`。Vue/React。公开行为变化，无新必填 prop。
- **Icon 覆盖面 + 注册表**：官方 `name` 增加 `fullscreen` / `fullscreen-exit` / `ticket` / `bolt` / `zap` / `chart-bar` / `chart` / `database`。`registerIcon` / `registerIcons` 挂应用级名称（内置名不覆盖），子路径 `@expcat/tigercat-core/icons/registry` tree-shake。Vue/React。公开 API 增补。
- **Code 可插拔高亮**：可选 `language` + `highlighter`。默认仍纯文本，不高亮引擎进主包。输出按 TRUSTED HTML 注入。Vue/React。公开 API 增补，无新必填 prop。
- **FullscreenButton / `useFullscreen`**：浏览器全屏，处理 `fullscreenchange`、无权限失败、SSR 空操作；内置 expand/collapse 图标。Vue/React。新组件 + hook。
- **Menu 折叠态搜索**：`collapsed` 时隐藏搜索框且不按残留 query 过滤。`searchable="auto"` 表示仅展开时搜索。Admin 不必再写 `searchable={!collapsed}`。Vue/React。公开 API 放宽 + 行为修复。
- **独立 Drag 组件**：与 `useDrag` 同一套 item props/attrs，落下回写 `items`。不是第二套拖拽系统。Vue/React。新组件。
- **Footer `size="compact"`**：缩小垂直 padding。Layout 示例补「Content 内滚动 + Footer 随内容」和「固定页脚」。
- **AutoComplete 受控示例**：打字只改 `searchValue`，提交才改 `value`。无第二套 `onInput`。
- **编辑器 highlighter 示例**：CodeEditor 传入 `builtinCodeHighlighter` 演示最小适配；自定义引擎仍走现有 `highlighter` / `engine` 插口。
- **本版明确不做**：动态 schema 表单（Admin 不做表单设计器）、人机验证码（Admin 无明示需求）、Chart 基元 axis↔tooltip 共享 scale（高层图已够用）。出现真实下游需求再登记。

## v2.1.4

v2.1.4：ImageCropper 裁剪画布不再被 ResizeObserver 越缩越小；Example 视觉审查修复与本地测试套件收口一并进本版。

- **ImageCropper ResizeObserver 自反馈循环**：根因是观察节点与拟合画布是同一层——加载后把 `displayWidth/Height` 写回被观察根（外加 `border-box` 边框），每次 `clientWidth` 比写回值小 2px，选区跟着 `remapCropRect` 缩小；缩到 0 时 `getCropperDisplaySize` 把空尺寸回退成原图像素，画面弹回再缩。Vue 选区一路缩没；React `minWidth/minHeight` 把选区钉在 20px，原图仍循环。修复：测量宿主只吃父级宽度（`w-full`），拟合尺寸写在内层 stage；高度只在调用方显式约束时参与拟合；坍缩宿主不再回退到 intrinsic size。Vue/React。公开行为修复。无新必填 prop。
- **测试套件收口（仅本地）**：默认 `pnpm test` 跳过逐组件 jest-axe（约占全量测试时间 20%）以及 `a11y-aa-regression` / `a11y-interactive-regression` / `composite-a11y-roles`（只走 `pnpm test:a11y`）；去掉 Tailwind class 字符串、无效 Theme 断言和与 `imperative-api` 重复的 instance-counter；Table/现代主题 spec 不再动态 import 根 barrel；`pnpm e2e` 默认 Chromium 且去掉与单测重复的 TagsInput/OTP/Mask/NavigationMenu 冒烟，`pnpm e2e:full` 才跑全引擎。不把测试接入 GitHub Actions。
- **Example 视觉审查根因修复（TC-M-001–010）**：SplitButton 主按钮与 chevron 同高；ImageCompare 焦点环画在旋钮上；ImageCropper SE 拖到边界不再平移整框、去掉位移 transition；Rate `character` 半星宿主带宽高；Slider tooltip 预留下方空间；Select/Cascader 忽略 Chrome ResizeObserver loop 误报；AutoComplete 打开点击不再立刻关掉列表（overlay 未定位时不命中、outside 延迟绑定）；Cascader 面板按内容撑开；TimePicker 选中项聚焦保持白字主色底；Vue/React Example 默认 iframe 不再加载 `@tailwindcss/browser` Wasm，编译 Worker 在 OOM 后终止并重试。Vue/React。公开视觉/行为修复。无新必填 prop。

## v2.1.3

v2.1.3：把未发布栏的组件根因修复收成正式版，含 NavigationMenu 键盘、ScrollArea playground 溢出、Watermark 防篡改循环和发版门禁。

- **Watermark**：防篡改只看直子 overlay 是否还在覆盖宿主；自身绘制和 remount 不再当成篡改，避免 MutationObserver 循环撑崩 playground。
- **锚点浮层**：Modal/Drawer 根是 `pointer-events-none`，overlay-host 是 `contents`。portaled 层补 `pointer-events-auto`，否则 Select 等点击会穿透到 dialog 内容。
- **ScrollArea**：`className` / attrs.class 打在根上（viewport 用 `viewportClassName`）。根是 column flex + `overflow-hidden`；`height` / `maxHeight` 写在真正 overflow 的 viewport 上，所以只传 `maxHeight` 就会溢出。轨道 / 滑块 / 阴影的几何用 inline 逻辑属性，不依赖 playground 是否生成 `inset-inline-*`。01 示例与文档一样只传 `maxHeight`。e2e 用 `scrollIntoViewIfNeeded` 滚 Layout Content（不是 `window`），后面的 playground 模块才会进 IntersectionObserver。
- **Vue 示例 playground**：CodeEditor 走 `modelValue` / `update:modelValue`，编辑才会标 dirty。
- **NavigationMenu**：Vue 面板只走 vnode `onKeydown`（与 React 对称）。vnode + `addEventListener` 会把一次 ArrowDown 走两步，两项面板从「指南」绕回自身。打开后面板在真正可见后再 `focusFirstMenuItem`（Firefox 在 `visibility:hidden` 上 focus 无效）。`getMenuItems` 把非 `false` 的 `aria-disabled` 都当禁用。
- **SSR 示例（Next 16 / Nuxt 4）**：两站接 Tailwind plugin + `@source` dist。ConfigProvider 在应用根，`<html lang>` 与 `zhCN` 对齐。DatePicker 用 date-only 值；门禁锁产物 HTML、主题 CSS 与 hydrate。不要从 Next Server Component 直接 import 组件。
- **TaskBoard / Kanban**：过滤和 `hiddenColumns` 只改显示；WIP / 计数 / 拖拽下标用源数组。列拖按 `column.id` 映回源。键盘可放进空列；`beforeCardMove` 的 Promise 会等完再清指示器。无回调加卡/加列插入 locale 标题。Vue `onCardAdd` 会真调用。泳道是列内分组，未分组走 locale，收起的卡不进 DOM。Kanban 只改默认值并透传，不再第二份列状态。
- **Feed 组合（ChatWindow / CommentThread / ActivityFeed / NotificationCenter）**：时间格式一份 `formatCompositeTime`（`0` 合法，ISO 才 parse，Invalid Date 空串，接 locale）。`groups` / `nodes` 一旦传入（含 `[]`）不再回落 `items`。Chat 贴底才跟最新，IME Enter 不发，`onSend` 不 push。评论 overlay 在 `nodes` 换引用后丢弃，Load more 按 `maxReplies` 揭剩余。Activity Vue 点走 `#dot`。NC 光 `items` 走 List，已读钮常显，全部已读管所有组。这不是命令式 `notification` toast。
- **DataTableWithToolbar**：搜索/筛选/隐列/页尺寸下沉 core。默认 `searchMode: 'local'` 写进当前表；批量订内层勾选。`onPageChange` 与 Table 同签名；省略 pagination 默认开。`id`/`style` 在外壳。Vue 补 `tableClassName`，props 复用 Table。
- **FormWizard**：导航下沉 core。`isLast` 看未跳过步。`fields` 交给祖先 Form。`beforeNext` 字符串可见。Finish 会提交 Form。Vue 动作图标走 `#icon`。
- **FileManager**：`currentPath` / `searchText` 与 `selectedKeys` 同一套受控探测，不绑回调时双击文件夹会进入。路径是文件夹 key。搜索 `''` 是真清空，只匹配当前层名称。`draggable` 重排当前层源数组并回写整棵 `files` 树。面包屑是 button，listbox 有 locale 名，越界 roving 会夹紧。根节点 `h-full`，高度/style 进 DOM。
- **ImageAnnotation**：绘制走 pointer 会话（含触控和 `pointercancel`）。id 不与已有 `value` 撞。读图有 generation / onerror，失败不再无限转圈。`disabled` 时形状不能选。形状名和画布名走 locale。点空白清选中。
- **编辑器族（CodeEditor / RichTextEditor / MarkdownEditor）**：`sanitizeHtml` 改白名单解析，粘贴写入 DOM 前消毒。CodeEditor 只留一个 scroller，行号与代码对齐；Tab 缩进、`readOnly` 不改值。Vue 三个编辑器都走 `v-model` / `modelValue`。RTE 工具条 `mousedown` 保住选区，engine 的 `mode` / `toolbar` 挂载后仍生效。Markdown 预览放行相对 URL，preview 下隐藏格式工具条。自定义 `highlighter` / `engine` / `renderer` / `icon` 是 TRUSTED。删除 `markdownModeLabels`。
- **径向图（Pie / Donut / Radar / Funnel / Gauge）**：几何下沉 `layoutPieSlices` / `layoutRadar` / `layoutFunnel` / `layoutGauge`。Donut 把决议后的半径交给 Pie（`outside` 标签时 inner 相对缩小后的 outer）。缺 label 走 locale（`sliceName` / `stageName` / `seriesName`），不要 `Stage N` / `Slice N` 写死在 core。扇区/点/段默认 `aria-hidden`，不要每片 `role=img`。`responsive` 接 Canvas 尺寸宿主。Funnel `direction="horizontal"` 真水平。Gauge 角度 0 = 12 点钟顺时针，默认 `-135…135` 底开口；`animated` 可关，reduced-motion 不插值。入场动画走 plugin class。01 只传 `data` / `value`。
- **笛卡尔图（Bar / Line / Area / Scatter）**：几何下沉 `layoutBarRects` / `layoutLineSeries` / `layoutAreaSeries` / `layoutScatterPoints`。四图同一份 `DEFAULT_CHART_PADDING`。`barRadius` 传入即盖过 token；负柱标签在柱底外侧。`showArea` 基线是 `yScale.map(0)`。堆叠面积复用上一层顶边，缺 x 补 0，正负分堆。Scatter 默认不再用 24 裁轴标；`sizeScale` 把 `size` 映成半径；gradient 不丢 `item.color`。点默认 `aria-hidden`，不要每点 `role=img`。画线/入场动画走 plugin class，禁止运行时插 `<style>`。01 只传 `data` 即可看。
- **Chart 原语 / useChartInteraction**：`responsive` 观察画布自己的宿主，不再吃 legend 高度。默认 padding 盖住轴标签（`DEFAULT_CHART_PADDING`）。轴/网格几何下沉 core；Series 按 `type` 设 fill/stroke。`useChartInteraction` 的 click 不再暗绑 `selectable`；取消选中时 click 仍发原始 index、select 发 `null`。图例 `items` 才是组件 API（mixin 改名 `ChartLegendToggleProps`），`aria-pressed` 只表示选中，默认名走 locale。Tooltip 关着不挂节点，走 overlay-host，z 用 overlay 层。导出 `useResponsiveChartSize`。
- **Tour**：导航状态机下沉 core。`loadSteps` 后当帧出 dialog 并挂陷阱；pending / 全 skip / 越界不锁滚动、不吞 Escape。非受控 `current` 关闭后再开回到 0（受控由父级归零，下标是原始 steps 下标）。`closable={false}` 只藏 X；补 `maskClosable` / `keyboard`。量 target 跟当前 step，非法选择器 `devWarn` 后居中；popover 用真实盒 + flip，一律 `position:fixed`。文案只读 `locale.tour`。有/无 title 都有 dialog 名。Vue 导出 `TourProps`，React `forwardRef` 到 dialog。删除 `getTourSpotlightStyle`。
- **Modal / Drawer**：从关上打开当帧出 dialog，陷阱跟挂上的节点，卸载也还焦。默认关场真播过渡（`prefers-reduced-motion` 立刻结束），`after-close` 跟运动 token 走。`mask={false}` 点得透；`keyboard={false}` 才忽略 Esc。sheet/drawer swipe 只在标题栏或滚到头时关。Modal `draggable` 走 pointer 并钳在视口。关闭名走官方 locale（en-US `Close` / `OK` / `Cancel`）。无标题仍有 dialog 名。删 `deferDestroyOnClose`（`destroyOnClose` 自己等关场）。`placement` 含 `start`/`end`。Vue 导出 `ModalProps` / `DrawerProps`。React `forwardRef` 到 dialog。假 `--tiger-modal-mask` / `--tiger-drawer-mask` 改读 component overlay token。
- **Message / notification / LoadingBar**：命令式队列、duration 句柄和 host 生命周期下沉 core。同一同步块连发不再丢；非 browser 不 push。关闭名走 `common.closeMessageAriaLabel` / `closeNotificationAriaLabel`，渲染时读 locale。容器不再套 live，条目 error=`alert` 其余 `status`。LoadingBar 进度条 role 在根上、不 trickle 报 live；`set` / `inc` 补上；`hideNow` 复位选项；trickle 尊重 reduced-motion。Vue 导出 `MessageProps` / `NotificationProps` / `LoadingBarProps`。子路径 `/Message` `/LoadingBar` 走懒加载 Root。
- **Affix / BackTop / Anchor**：滚动根收成一份 `resolveScrollRoot`（选择器 / Element / Window / getter）。非法选择器 `devWarn` 后回退 window，不再抛出 effect。Affix 钉住后跟占位量宽高，父级变宽仍铺满；无 IO 走 scroll/resize。Anchor 默认用 Affix 占位而不是裸 `fixed`，点链接发 `onChange` 并 `replaceState` hash，根是 `nav` + `aria-current`。BackTop 隐身退出 Tab，默认名走 locale，`auto` 吃 `placement`/`offset`。`duration` 不是毫秒（0 = instant，正数 = 浏览器 smooth）。Vue 导出 `AffixProps` / `BackTopProps` / `AnchorProps`。
- **NavigationMenu**：开合 / hover 定时器 / menubar 与面板键盘下沉 core。`1` 与 `'1'` 是同一项。默认点击或 Enter / Space / ArrowDown 才开层面板，焦点不再开层；`openOnHover` 才悬停打开。再点同一 Trigger 会关上。Roving tabindex 跟 `tabStopValue` 走，打开面板不会把停点打回第一项。Tab 出面板落到 nav 后面的控件。Mega 也是 `role="menu"`。`aria-controls` 关上仍在。根 `disabled` 管顶层 Link。不再默认 `aria-label="Main"`。`NavigationMenuList` 进根入口。Vue 导出 `NavigationMenuProps` / `useNavigationMenuContext`。
- **Menu**：选中 / 展开 / 搜索下沉 core。`1` 与 `'1'` 是同一 key。点选永远单选（再点已选项变成 `[]`），`multiple` 只管 submenu。搜索会展开祖先，父标题匹配仍是 SubMenu。搜索框在 `role="menu"` / 列表外面，文案走 `common.searchPlaceholder` / `common.emptyText`。垂直导航是 `<nav>` + 列表（有 `href` 才是链接，`aria-current="page"` 只打在链接上）；horizontal 是 `menubar`。popup 与 inline 共用 `openKeys`，`popupPortal` 默认 `true`。icon 只收节点或已登记 icon 名。Vue 导出 `MenuProps` / `useMenuContext`。
- **Overlay 触发器**：`aria-haspopup` / `aria-expanded` / `aria-controls` 打在焦点节点上（`asChild` 或自渲 `<button type="button">`），不再写在包装 div。Dropdown 默认 `trigger="click"`；hover 合取 click/focus。Tooltip `aria-describedby` 只在打开时写在焦点节点。Popconfirm 打开进焦 Cancel，文案走 locale，OK/Cancel 用 Button。SplitButton 不再套 ButtonGroup，chevron 名走 locale。ContextMenu 触发面进 Tab，点 Sub 能开。Vue 导出对应 `*Props`。
- **Tree**：展开 / 选中 / 勾选 / 过滤 / 懒加载 / 拖拽下沉 core。`1` 与 `'1'` 是同一节点。flatten 一行渲染，虚拟和非虚拟缩进、连线同一套。`filterValue` / `searchValue` 是同一条查询（摘节点，匹配子串走 `<mark>`）；`searchable` 只决定是否画输入框。`loadData` 不得改传入对象，失败清转圈。`checkStrategy` 会走过半选祖先；级联跳过 disabled。`onDrop` 带 `before` / `after` / `inside` 和下一棵不可变树。默认名走 `locale.tree`。搜索框在 `role="tree"` 外面。Vue 主入口导出 `TreeProps`。
- **DataExport**：真 xlsx / CSV / Markdown 一条栈。CSV 带 BOM、CRLF、公式前缀；Date 写 ISO，对象写 JSON；只有 `render` 的操作列默认跳过，隐藏列传 `hiddenColumnKeys`。`fileName` 已有后缀不再拼接。闸、序列化、下载下沉 `runDataExport`；连点只跑一次；失败有 `aria-live`。多格式触发器 `asChild` 把 ARIA 打在同一颗 button 上。空 `formats` 不再卸组件。Vue 导出 `DataExportProps`。
- **VirtualTable**：行窗口与 VirtualList/Table 同一份 `calculateVirtualRange`。可见行钉死 `virtualItemHeight`；spacer 是带 `td` 的垫片。原生 `<table>` 语义，roving tabindex。选择是点行、默认 `rowKey="id"`，没有 checkbox 列。列虚拟化要数字 `width` 且无固定列。React `forwardRef` / Vue `expose({ scrollToIndex })`。删除 React 独有 `renderCell`。
- **Table 状态 / 工具**：排序、筛选、分页、选中、展开、隐列、列锁、编辑、行列拖拽下沉 `resolveTableView`。行键走 `rowKey` / `rowSelection.getRowKey`，缺 id 用 dataSource 下标而不是页内下标；`onCellChange` / `onRowClick` / `render` 同一份。`undefined` 非受控、数组（含 `[]`）受控。筛完会连 `onPageChange` 一起回到第 1 页。remote 默认不本地筛排分组，`total: 0` 是真 0。先分组再分页。单元格一律 `dataKey || key`。内置导出只留 CSV（BOM / CRLF / 公式前缀）；假 `.xls` 删掉，xlsx 走 DataExport。`autoVirtual` 默认关。`editableCells` 改为 `{ [columnKey]: number[] }`。Vue 导出 `TableProps`。
- **VirtualList / InfiniteScroll / 窗口算术**：行窗口只留 `calculateVirtualRange`（exclusive end、两侧对称 overscan、NaN 闸）。Table `getTableVirtualWindow` 与 VirtualList `getFixedVirtualRange` 都转这份。variable/dynamic 的 `endIndex` 是最后一条与视口相交的项；dynamic 在 `itemCount` 增长时保留已测高度。VirtualList 暴露 `scrollToIndex` / `scrollToOffset` / `getScrollElement`，固定项 `overflow: hidden`，滚动根可聚焦并默认 `role="list"`（嵌在 Tree/List 里传 `role="none"`）。InfiniteScroll 的 `loading` 会重建观察者、sentinel 至少 1×1、`end` 跟 sentinel 同一侧；`onLoadMore` 必须同步把 `loading` 置 true。容器必须定高（`height` 或 class）。Vue 导出 `VirtualListProps` / `InfiniteScrollProps`。删除未使用的 `VirtualListItemSize`。
- **Upload**：选文件 / 校验 / 请求 / 中止下沉 core。不传 `action` 且不传 `customRequest` 时列表停在 `ready`，不再假成功。`autoUpload={false}` 必须 `submit()`。进行中 Remove 不会把项写回。FormItem 写入 `UploadFile[]`。`picture` 是带缩略图的文本行。Vue 导出 `UploadProps`，React `UploadRef` 含 `submit` / `abort`。
- **Transfer**：勾选 / 全选 / 移动下沉 core。补非受控 `defaultValue`；右侧按 `targetKeys` 顺序。面板是 checkbox 组（带头上全选），不再是 listbox 套 checkbox。默认渲染并过滤 `description`。读 FormItem。假 `--tiger-transfer-*` 删掉。Vue 导出 `TransferProps`。
- **CropUpload**：object URL + generation，确认钮等 cropper `onReady`。`CropResult.file` 带原名。触发器是 `<label>`；有可见 children 时不再盖英文 `aria-label`。footer 只留 Modal 一层 chrome。
- **Mentions**：省略 `value` 能打字（`undefined` 非受控，`''` 是空正文）。过滤/插入/开合下沉 core；插入用 textarea 当前值。读 FormItem；textarea 是 combobox；弹层 overlay-host + `fullscreen-sm`。默认过滤匹配 label 和 value。删除假 `--tiger-mentions-*`。
- **MaskInput**：chrome 与 Input 同层（clear 在内、error 在下，可同时有）。`/g` token 不跳字。`disabled` 时 hidden 不提交。读 FormItem；React `forwardRef`。Clear 走 `locale.input`。
- **InputOTP**：一个 Tab 停；方向键读 `dir`。多字只在第一格/autofill 时整段覆盖。读 FormItem；id/aria 在当前格。`pattern` 改 `inputMode`。
- **TagsInput**：一个 Tab 停（关闭钮 `tabIndex=-1`）。重复/满员留下 pending。粘贴先带上正在打的字。读 FormItem；id 在 textbox。`name` 每个 tag 一个 hidden。
- **Signature**：笔迹会话下沉 core（pointerId、一次 finish）。受控值是 SVG data URL 或 `''`，能回灌；光栅从离屏逻辑尺寸导出，不再吃显示 canvas 的 DPR。空签不发空白图。读 FormItem；画板是可聚焦 widget；Undo + locale；假 `--tiger-signature-*` 删掉。React `forwardRef` / Vue `expose({ focus, clear, undo, toDataURL, toSVG, isEmpty })`。
- **NumberKeyboard**：`applyNumberKeyboardKey` 一份。Confirm 的颜色单独解析，不再和普通键对打。假 `--tiger-number-keyboard-*` 删掉。组是一个 Tab 停，方向键和物理数字走同一份 apply。`open` 经 overlay-host 挂底栏。empty 是 spacer。读 FormItem。`phone`/`id-card` 写进 JSDoc。Confirm 走 `common.okText`。
- **ColorPicker / ColorSwatch**：HSV 在拖动期间当事实源，面板有 SV 平面和光谱色相轨；所有操作按 `format` emit（hex+alpha 用 8 位）。未选是 `undefined`，Clear 是 `''`。补 `defaultValue` / `open` / `placement`。预设复用 ColorSwatch。读 FormItem；trigger 是 native button；弹层 dialog + trap + `fullscreen-sm` + Done。假 `--tiger-colorpicker-*` / `--tiger-colorswatch-*` 删掉。方向键读 `dir` 并环绕。勾按亮度选 on-color。
- **CronEditor**：方言是 5 段数字 unix（0/7 周日，不认名字和 Quartz）。空值是 `''` 不是每分钟。段数不对时不把原文改写成 `* * * * *`。Custom 模式是状态。数字不每键 clamp。读 FormItem；出错写 `aria-invalid`。假 `--tiger-croneditor-*` / `--tiger-danger` 删掉。
- **TimePicker**：open / 草稿 / range 两步 / Now 下沉 core。列点不立刻 `onChange`，OK 才提交；空值是 `null`。`minTime="09:30"` 能选 09 再选 30。12 小时制小时列含 12；`parseTime` 认 `02:30 PM` / locale dayPeriod。locale 只收官方对象，13 套包带 `timePicker.period`。读 FormItem；打开不当 blur。弹层 dialog + trap + DatePicker 同一套 sheet 遮罩。按断点只挂桌面 listbox 或小屏原生 select。chrome 复用 Input。React `forwardRef` / Vue `expose({ focus, open, close })`。
- **Cascader**：open / 选中 path / 搜索 / 列焦点下沉 core。非受控 `defaultValue`，未选是 `undefined`。读 FormItem；combobox 在焦点节点上。列导航读 `dir`。`listHeight` 管每一列。小屏全屏有 Done。空态走 `empty.noResults`。React `forwardRef` / Vue `expose({ focus, open, close })`。
- **TreeSelect**：open / 选中 / 搜索 / expandedKeys 下沉 core，flatten 复用 `tree-utils`。下拉是 tree。键盘走 `getTreeKeyboardAction`（含 `dir`）。读 FormItem。多选 checkbox + `checkStrictly` / `checkStrategy`。空态走 `empty.noResults`。React `forwardRef` / Vue `expose({ focus, open, close })`。
- **AutoComplete**：`value` 只表示已提交值，输入框走 `searchValue`；打字不再每键 `onChange`。未选是 `undefined`，`''` 是合法值。补 `defaultValue` / `open` / `defaultOpen` / `onOpenChange`（Vue `v-model:open`）。失焦离开 input+listbox 关层。`allowFreeInput={false}` 只在点选、Enter 高亮或 blur 匹配成功时提交。读 FormItem；id/aria/`name` 在 combobox input。弹层复用 Select overlay（`fullscreen-sm`、host 链、`listHeight`）。空态走 `empty.noResults`。React `forwardRef` 到 input；Vue `expose({ focus, open, close, input })`。
- **Select**：open / 选中 / 搜索 / activeIndex 下沉 core。非受控 `defaultValue`，`open` 真受控。`''` 是合法值，未选是 `undefined` / `[]`。读 FormItem；combobox 语义在焦点节点上，选项走 `aria-activedescendant`。搜索即时、`onSearchChange` 才 debounce。虚拟列表把组头和选项放进同一窗口。`listHeight` 管面板。文案走 `locale.select`。React `forwardRef` / Vue `expose({ focus, open, close })`。
- **Input 族（Input / InputGroup / Textarea / InputNumber）**：React 把 ref 转到原生控件，Vue expose `focus`/`input`。`readOnly` 与 `readonly` 同一属性。clear 与密码钮并排，文案走 `locale.input`，点完还焦。error/count 不再把组接缝打到 `w-full` 空壳；组内 `flex-1 min-w-0`。InputGroup compact 复用 chrome 选择器（`data-tiger-chrome`），单直子保留四角；无名不加 `role="group"`；删除未实现的 `type`/`addonType`。Textarea 有 `status`/`errorMessage`、读 FormItem，autoResize 按 border-box 算高。InputNumber 步进用十进制整数加减；聚焦时保持裸数字；读 FormItem；步进钮 locale + Home/End；逻辑 padding。
- **Splitter**：`sizes` 按值受控（同一组百分数/像素的新数组不会把拖拽弹回）；未传或拿掉 `sizes` 停在最后比例。百分比和均分跟容器走（ResizeObserver）。水平指针和方向键读 `dir`，gutter 跟着指针。键盘也发 `resize-end`。gutter 是带 `aria-valuenow` 和 locale 名的 window splitter；命中区 24px。pane 数以摊平后的子节点为准。删除未实现的 `SplitterPaneConfig`。
- **Resizable**：从被抓的边改尺寸并平移原点（左/上不再往反方向长）。`lockAspectRatio` 按手柄选主轴，clamp 保比例。`axis` 不渲空操作手柄。角手柄不进 Tab。`width`/`height` 传入即受控；未传 default 时从 bounding box 起拖。手柄名走 `locale.resizable`。水平定位用逻辑 inset。
- **Carousel**：`infinite` 的 scroll 轨道用首尾 clone + 关 transition 瞬移，末张再 next 不再整段倒带。水平几何走逻辑方向（transform 符号、箭头 `start`/`end`、swipe 读 `dir`）。圆点是真 tab（`role="tab"` + `aria-selected` + 方向键，只有当前项进 Tab）。非当前页和 clone 同时 `inert` + `aria-hidden`。无名不是 landmark。开 autoplay 时有可聚焦暂停；hover/focus 暂停拆开；`autoplaySpeed<=0` 和 `prefers-reduced-motion` 都不自动播。手势只走 pointer（capture / cancel）。控件色走 surface/text token；`overflow-hidden` 只在视口。Vue 导出 `CarouselProps` / `CarouselMethods`。文案走 locale（含 `roleDescription` / 暂停），不再启发式「图片轮播」。
- **布局原语 B（Descriptions / List / ScrollArea / Masonry / PrintLayout）**：Descriptions 竖向也按 `column`/`span` 排格，冒号走 locale，标题绑表，列数跟容器。List 外框/分割线拆开，分页受控，拖拽用数据源下标和手柄，loading 不卸项，空态不是 live region。ScrollArea 滚轮落到视口、键盘滚动、逻辑横轴、双轴让角、不溢出不进 Tab。Masonry 跟容器宽、换列不卸子树、全 0 高度保持 round-robin。PrintLayout 写入 `@page`、屏幕看得见页眉页脚、断页节点打印仍在。
- **布局原语 A（Space / Divider / AspectRatio / Skeleton / Card）**：AspectRatio 根默认裁切媒体，不必调用方再写 `overflow-hidden`。Skeleton `wave` 真扫光并进 reduced-motion；默认尺寸走 class，用户 `style.height` / `h-*` 生效；`custom` 无默认几何。Card `hoverable` 不再假装按钮，`onClick`/`href` 才进 Tab；封面自己裁圆角，根不 `overflow-hidden`。竖 Divider 在默认 Space 里 `self-stretch`；gradient 吃 `color`/`thickness`。Vue Space/Divider 声明 `className`。
- **Layout 壳 + Grid**：有 Sidebar 直子（或 `hasSider` / `direction="horizontal"`）时根横排，嵌套内层不再贴一份 `min-h-screen`。`fullHeight` 才是视口壳，Content 吃剩余高度并自己滚。Header / Footer 未传 `height` 不写 inline；玻璃变体替换不透明底并 sticky。Sidebar 逻辑边框、`collapsedWidth="0px"` 时 inert 离 Tab，未传名走 locale，内层 Menu 跟随折叠。Content / Footer 有 `as`。Row 缝改为 CSS gap，数字 gutter 只开横缝；Col 传入 `flex` 即走 flex 项，`span={0}` 隐藏，offset 逻辑边。删除 `getGutterStyles` 与负 margin 链。Container `full` 与 `false` 分道，宽度读 `--tiger-breakpoint-*`。React 壳与栅格转发 ref。
- **Avatar / AvatarGroup**：`src` 变化清 error，不必换 `key`。图片名落在 `img alt`（`text` / `aria-label` 也算）。`onLoad` / `srcSet` 绑 img；React 转发根 span ref。未传 `bgColor` 且有 `text` 时 `generateAvatarColor` 同名同色（canonical token）。`#`/`rgb()`/`var()` 走 style。CJK 才双字，`José` 是 `J`。组叠缝逻辑 margin；`shape` 进 context；overflow `role="img"`；`max` 只计 Avatar；`max={0}` 无负边距。Vue 只摊 Fragment、丢掉 Comment。
- **Badge**：按 `type` 决议内容（text 不被 `max` 封顶；非法数字隐藏）。默认不是 live region。叠放 class/ref 在包装上，隐藏计数包装仍在。`right`/`left` 跟阅读方向。实心字混向 `--tiger-text` 过 AA。
- **Tag**：去掉 `role="status"`。关闭只通知父级，不内部隐藏；`visible={false}` 才不渲染。关闭名走 locale。React 转发 ref；关闭钮 `focus-visible`。`pill` 全圆角。尺寸读 `--tiger-component-tag-*`。浅底状态字混向 `--tiger-text` 过 AA。删除 `formatBadgeContent` / `shouldHideBadge`（改 `resolveBadgeContent`）。
- **ImagePreview / ImageViewer 一套全屏看图**：同一棵 overlay dialog（portal host 链、滚锁、焦点陷阱、Escape 栈、`OVERLAY_Z_INDEX.modal`）。ImageViewer 是配置别名（`minZoom`/`maxZoom` → `minScale`/`maxScale`，`onClose` 仍在关时触发）。指针手势一份（capture + document pointermove）；滚轮 `applyWheelZoom` 且 `{ passive: false }`。`currentIndex` 夹紧；空 `images` emit 关闭；切图/重开清变换；到头 disable 不循环。`images` 支持 `{ src, alt? }`；chrome 走 `locale.imageViewer`；导航/关闭用逻辑 inset。删除第二套 DOM、`ImagePreviewToolbarAction`、`clampZoom`、假 `--tiger-image-mask` token。
- **Image / ImageGroup**：默认 preview 是可聚焦 `<button>`，读屏名走 `locale.image`（不再写死 Preview image）。preview 开启时内层 img `alt=""`。`onLoad` / `srcSet` / `sizes` 落在 `<img>`，React `forwardRef` 指向 img。fallback 二次失败走 error 槽；加载中用 spinner 叠在 img 上，不再画损坏图标。`previewTrigger="hover"` 仍可用 focus 和 click。ImageGroup 按实例 id 登记（重复 src 合法），登记表走 state；`getImageGroupClasses` 合并而非替换；组 `preview={false}` 时子图不是按钮。
- **Marquee**：clone 同时 `inert` + `aria-hidden`，Tab 只落在第一份。无名默认不是 landmark（删硬编码 `Scrolling content` / `DEFAULT_MARQUEE_ARIA_LABEL`，短语在 `locale.marquee.ariaLabel`）。横向 `left`/`right` 走逻辑方向；纵向视口吃第一份，repeat 不再撑高。`repeat < 2`（含 0）静态一份；短内容不自动铺满。`pauseOnHover` 只管指针，焦点暂停是 `pauseOnFocus`（默认开）；受控 `paused`。style inject 以 DOM 节点为准，React `useLayoutEffect` / Vue `onMounted`。
- **排版 + Icon**：Icon fill 不再描边；SVG 构造与 1.5 线宽在 core。Link `_blank` 合并安全 rel、disabled 保留 href、静止态下划线。Text `align` 用 start/end，非法 tag 回退 `p`。Code 复制状态、live region、逻辑 end。Kbd 组合键可读名；Highlight 保树，`global={false}` 是每个 keyword 一次。
- **Button / ButtonGroup**：变体 class 只在 core `resolveButtonClasses` 决议，非法 variant 回退 primary；实心字走 on-color，键盘环只留 `focus-visible`。`htmlType` 与原生 `type` 同一属性（冲突时 htmlType 胜出）；React 转发 button ref。loading 不再设原生 `disabled`（可聚焦、`aria-busy`、吞掉 click）。图标按 `iconPosition` 改 DOM 顺序。组圆角 `first-child:not(:last-child)` + 逻辑属性，InputGroup compact 共用 `getJoinedGroupItemClasses`；直子必须是 Button。
- **Form 一份引擎 + FormItem 接管显示**：校验、依赖重验、debounce、history 收成 `createFormEngine`；Vue/React `<Form>` 与 `useFormController` 共用。`<Form controller={ctrl}>` 真的绑同一份值。`setValueByPath` 与 get 成对；`fieldDependencies` 收 `Map | Record`。`undoable` 每次提交自动 snapshot，history 深拷贝。隐藏/禁用字段清 error 仍拓扑重验；环 visited 切断。`type: 'number'` 拒绝 boolean/array；`Invalid Date` 失败；`/g` 不再吃 lastIndex。debounce `cancel()` 改为 reject。FormItem 注入 `value`/`modelValue` + change，不绑 Input 时 `resetFields` 仍清空。错误只从 FormItem 出；`inlineMessage={false}` 关行内红字。`<form noValidate>`、`aria-busy`、`fieldset disabled`、提交失败 focus 第一项 invalid。`labelPosition` 默认 `'left'`（label 在控件前）；`'right'` 把 label 放到控件后。删死 `dynamicFields`。根入口导出 `useFormItemControlContext` / `FORM_ITEM_CONTROL_INJECTION_KEY`。
- **指针会话 + 列表拖拽原语**：`createDocumentDragSession` 改为 pointer（含 cancel / Escape / 阈值 / 锁轴 / capture）。Splitter、Resizable、ScrollArea、Modal 共用这一份，不再手写 `mousemove`。List / Tree / FileManager / `useDrag` 共用 `createListReorderController`（`setData`、项上 drop、跨容器共享会话）。删除未实现的 `ghostClass` / `scrollSpeed` / `scrollMargin` 和 `applyFileDragReorder`；越界 `moveItemBetweenContainers` 返回 `null`。子路径 `./useDrag`。
- **`useControlledState`**：options 对象（`value` / `defaultValue` / `onChange` / `postState`）。同拍 updater 累加；同值不发 `onChange`；受控切省略保留最后展示值。`undefined` 非受控，`null` 合法空。Vue `modelValue` 默认改为 `undefined`。根入口导出 `SetControlledState` / `UseControlledStateOptions`，子路径 `./useControlledState`。
- **Overlay 基础设施**：Vue `placement` / `offset` 打开后仍跟 props。Portal 目标链为最近 overlay-host → ConfigProvider 根 → `document.body`；body portal 也包 layer+host。一份 focus trap（空列表仍拦 Tab）+ 全屏 `inert`。ID 可重置或走 `useId`。scroll lock 按 Document 并补偿滚动条。`OVERLAY_Z_INDEX` 一层尺度（viewport < overlay < modal < message < loading-bar）。删除未使用的 `applyFloatingStyles`；Vue `useFloatingPopup` 与 React 对齐为 `usePopup`。
- **ConfigProvider 文档所有权**：`TigerConfig` 与方向决议下沉 core（显式 `direction` → 本层 locale.direction → 按本层 locale id 推断 → 父级）。只有最外层仍挂着的 ConfigProvider 写 `html` 的 `dir` / `lang` / 主题；内层只改 context；卸载 restore 含停掉 `colorScheme="auto"` 的 media 监听。React 在 render / `useLayoutEffect` 对齐 Vue immediate。失败暴露 `localeLoadError`。`theme="modern"` 与 F-001 开关等价。
- **Locale / i18n 一条事实源**：内置 13 套语言包都是与 en-US 同叶子的完整对象，不再经 `defineLocale` 用英文填洞。`get*Labels` 只读 `overrides ?? locale.section ?? en-US`，禁止 `startsWith('zh')` / 中文句子启发式；zh-TW 缺键不再灌简体。`mergeTigerLocale` 与 `TIGER_LOCALE_KEYS` 从 `TigerLocale` 对齐（含 `dataExport`），`undefined` 不擦基值。`createTigerLocaleScope` 下沉 core，Node 默认不装进程全局栈。删除成对 `DEFAULT_*` / `ZH_CN_*` 文案常量；Rate `{plural}` 走 `Intl.PluralRules`。`common` 增补 `closeMessageAriaLabel` / `closeNotificationAriaLabel`。
- **Theme / tokens 一条事实源**：`tokens.json` 生成 default 预设与组件正在读的 `--tiger-*` 别名（primary 统一为 `#2563eb`）。`ThemeManager` 按类型注释 merge default 段，切 dark 不再丢掉 radius/motion。Tailwind plugin 写入完整预设（含非颜色）。`setTheme('modern')` 与 `@plugin ".../tailwind/modern"` 是同一开关。运动只留 `--tiger-transition-*` / `--tiger-motion-duration-*`。新增 on-color 与 error hover token；删从未写入的 `--tiger-tag-*` / `--tiger-alert-*` 假名。内置主题改为 `registerBuiltInThemes()` / ThemeManager 惰性注册。生成物不再包含 `tailwind-tokens.js`。

## v2.1.2

v2.1.2 patch：下游 Tigercat_Admin 上游建议 4–6 的 locale/labels 补齐（ColorPicker、Select、富文本/Markdown 工具条）。本版本无 breaking change。建议 1–3（Notification `actions`、BackTop `position`、FloatButton `floating`）已在 v2.1.0 / v2.1.1 落地。

- **同步 `.size-limit.json` 预算（v2.1.2 实测）**：`Core (full)` 140→142 kB（实测 141.01）、`Vue (full)` 315→316 kB（实测 315.55）、`React (full)` 351→352 kB（实测 351.52）、`Core locale (zh-CN)` 4→5 kB（实测 4.03）；若干含子路径因 locale-utils 增补略超，一并按实测上调。
- **ColorPicker `labels` / locale（触发器 / 面板标题 / 清空）**：Vue / React 经 `getColorPickerLabels` + ConfigProvider locale 解析触发器 `aria-label`/`title`、面板标题、清空钮以及 Hue / Alpha / 色值 / 预览 / 预设 chrome。无 locale 回落英文 `Pick color` / `Color` / `Clear`；`locale=zh-CN` 为「选择颜色 / 颜色 / 清空」。可选 `labels` 覆盖。清空发出空字符串。13 套内置 locale 增补 `colorPicker` 分区。公开 API 增补，无新必填 prop。
- **Select locale `placeholder` / `emptyText`**：`TigerLocaleSelect` 增补占位与空选项文案键。未传 `placeholder` / `emptyText` 时走 ConfigProvider locale；无 locale 仍为 `Select an option` / `No options found`；`locale=zh-CN` 为「请选择 / 暂无选项」。显式 prop 与 `labels` 仍优先。13 套内置 locale 同步。公开 API 增补，无新必填 prop。
- **RichTextEditor / MarkdownEditor 工具条 labels**：内置工具条 Bold / Italic / 标题 / 列表等走 `getRichTextEditorLabels` / `getMarkdownEditorLabels`。无 locale 仍为英文；`locale=zh-CN` 为「加粗 / 斜体」等。自定义 `toolbar` 仍用调用方文案；可选 `labels` 覆盖。公开 API 增补，无新必填 prop。

## v2.1.1

v2.1.1 patch：v2.1.0 之后的 Pages + source 审查修复（暗色 chrome、受控绑定、overlay 视口、无障碍/行为修复）。本版本无 breaking change。

- **同步 `.size-limit.json` 预算（v2.1.1 实测）**：`Core (full)` 136→140 kB（实测 139.79）、`Vue (full)` 308→315 kB（实测 314.74）、`React (full)` 344→351 kB（实测 350.67）、`React Menu` 33→34 kB（实测 33.14）。
- **Tooltip / Popover hover 关层加 delay，指针可移入浮层**：默认 hover 的 Tooltip 与 `trigger="hover"` 的 Popover（Vue/React）离开 trigger 后延迟 100ms 再关，并把 trigger + Teleport/portal 浮层当作同一 hover 组；指针穿过默认 8px 间隙进入浮层会取消关闭。Click / Esc / focus / manual 仍立即开关。公开行为修复。无新必填 prop。
- **CommentThread 内部 liked/likes overlay**：裸 CommentThread（Pages `/comment-thread` 01，无 `@like` / `onLike`）点「点赞 3」变为「已赞 4」/ Like 3 → Liked 4，仍发出 `like` / `onLike`，不改 `nodes`。绑定示例 02 的父级回写仍可用且不重复计数。Vue/React。公开行为修复。无新必填 prop。
- **RadarChart splitArea 不再用 `var(--tiger-bg,#fff)` 挖洞**：内外环改成 evenodd 透明环路径（`createPolygonRingPath` / `createCircleRingPath`），暗色页不再露出白/薄荷盘。默认 `RADAR_SPLIT_AREA_COLORS` 不再用 `rgba(0,0,0,0.02/0.05)`，改走 `color-mix` + `--tiger-text`（可选 `--tiger-chart-split-*` 覆写），暗色跟主题。Vue/React。公开视觉修复。无新必填 prop。自定义 `splitAreaColors` 未改。
- **Splitter gutter chrome 走 token，`gutterSize` 接到视觉宽度**：gutter 不再硬编码 `bg-gray-200`，把手不再硬编码 `bg-gray-400`，改走已注册 `--tiger-border` / `--tiger-text-muted`。公开 `gutterSize`（默认仍 4）写入 `--tiger-splitter-gutter`，水平 gutter 宽 / 垂直 gutter 高跟随该值，不再锁死未赋值的 `4px` fallback。Vue/React。公开视觉 + 行为修复。无新必填 prop。受控 `sizes` 覆盖拖拽未改。
- **Upload drag 模式尊重默认插槽 / children**：`drag` 为 true 且提供默认插槽 / children 时，拖拽区内只渲染该内容（Pages `/upload` 02「点击或拖拽文档到此处」可见），不再叠 locale「Click to upload / or drag and drop」；无插槽时仍回落 SVG + locale 提示 + accept/maxSize。拖拽区 / 上传按钮 chrome 不再硬编码 `bg-white` / `border-gray-300`，改走已注册 `--tiger-surface` / `--tiger-border`。Vue/React。公开行为 + 视觉修复。无新必填 prop。未绘制 `file.progress` 进度条。
- **Code copy / copied / failed 走 `getCodeLabels`，剪贴板失败可见**：无 locale 回落英文 Copy / Copied / Copy failed；zh-CN / ConfigProvider zhCN 仍为「复制 / 已复制 / 复制失败」。剪贴板失败显示 failed 态（error token + Copy failed），不再停在 idle 也不看起来像成功；成功仍只在写入成功时发 `copy` / `onCopy`。显式 `copyLabel` / `copiedLabel` / `copyFailedLabel` 仍优先。Vue/React。公开行为修复。无新必填 prop。
- **Pagination `showTotal` 默认文案走 `getPaginationLabels` / `formatPaginationTotal`**：未传自定义 `totalText` 时始终格式化 `labels.totalText`，不再在无 `locale.pagination.totalText` 块时回落硬编码中文 `defaultTotalText`。无 locale 回落英文 `Total N items`；zh-CN / ConfigProvider zhCN 仍为「共 N 条」；自定义 `totalText` 函数仍优先。`defaultTotalText` 改为英文 DEFAULT 模板。Vue/React。公开行为修复。无新必填 prop。
- **FormWizard clickable clicks resolve via findNextUnskippedStep so skipCondition/disabled cannot be landed on**：`handleStepChange` 与 Next/Prev 一样走 `findNextUnskippedStep`（从被点索引沿方向走），不再只拦 `disabled` 后直接落地。Vue/React。公开行为修复。无新 prop。
- **ChatWindow / CommentThread / ActivityFeed / NotificationCenter 默认文案走 ConfigProvider locale**：与 FormWizard / TaskBoard 相同，经 `mergeTigerLocale` + `getXxxLabels` + `resolveLocaleText` 解析；可选 `locale` / `labels` 覆盖。无 locale 时回落英文（Send / Like / No activity / Mark all as read）。zh-CN 仍为原来的中文（发送 / 点赞 / 暂无动态 / 全部标记已读）。Pages Lang=English 时 Chat 发送钮不再停在中文。既有 string props 仍优先。Vue/React。公开 API 增补 + 行为修复。无新必填 prop。
- **Chart `responsive` 观察父级后重算 plot scale / innerRect**：Bar / Line / Area / Scatter 用 ChartCanvas 解析后的宽高（ResizeObserver + rAF）重建 band/point/linear scale 与网格/轴，而不只是拉大 SVG `width`/`height`/`viewBox`。Pages `/bar-chart` 01 不再把 420×240 的柱子留在约 926×688 SVG 的左上角。自定义 `xScale`/`yScale` 仍按传入 range 使用。ChartCanvas 通过 React `onResolvedSizeChange` / Vue `resolved-size-change` 报告解析尺寸。`responsive` 默认仍为 false；观察前仍用 `width`/`height` fallback。Vue/React。公开行为修复。无新必填 prop。
- **Chart `showTooltip` 默认悬停出框，不再要求 `hoverable`**：`showTooltip`（默认 true）悬停数据点即打开 ChartTooltip；`hoverable`（默认仍 false）只控制高亮 / 透明度 / 公开 hover 事件。`showTooltip={false}` 仍不出现浮层。Pages `/bar-chart` 02、`/heatmap-chart` 02 悬停可见 `A: 10` / 格值框。Vue/React。公开行为修复。无新公开 prop。`responsive` / tooltip chrome 未改。
- **Gantt 拖条改 `start`/`end`（保时长、本地日吸附、夹到 min/max）**：非 disabled 条 pointer 拖动；松手按像素换算日期（`ganttPxToMs` / `shiftGanttTaskDates` / `moveGanttTaskByPx`）。Vue `update:data` + `task-change`；React `onDataChange` + `onTaskChange`。未回写的 `data`（Pages `/gantt` 01/02 静态数组）用内部 overlay 保住新日期，条 `x` 会动。零位移仍走原 click/select。无新 `draggable` prop。行斑马/轴文案未改（A0 已把 `--tiger-fill` / `--tiger-text-muted` 别名到 surface-muted / text-secondary）。Vue/React。公开 API 增补 + 行为修复。
- **Table 排序键盘可达，`sortData` / `filterTableData` 读 `dataKey`**：可排序表头改为真实 `<button type="button">`（`data-tiger-table-sort`，Tab/Enter/Space），`aria-sort` 仍在 `<th>`；`sortData`（可选第 5 参 `columns`）与 `filterTableData` 按 `dataKey` 否则 `key` 取值，对齐单元格/导出。Vue/React。公开行为修复。无新公开 Table prop。
- **Tour 有 target 时点遮罩可关，Vue 最后一步也发 `close`**：dimmed mask 改为全屏可点节点（`data-tiger-tour-mask`）并用 clip-path 挖洞露出 target，不再靠 `pointer-events:none` 的 box-shadow spotlight；无 target 的 fallback 与 `step.mask === false` 不变。Vue 最后一步 Finish 在 `finish` 之外兼发 `close`（对齐 React `onClose`）。Vue/React。公开行为修复。无新公开 prop。
- **Cascader / TreeSelect 非虚拟列表键盘选值，清空钮为 trigger 兄弟**：打开后面板 Arrow/Enter（及 Space）可移动并提交当前项；清空控件改为 combobox trigger 的兄弟 `<button>`（`data-tiger-cascader-clear` / `data-tiger-treeselect-clear`，对齐 Select）。Vue/React。公开无障碍/行为修复。无新公开 prop。
- **`parseDate` 将 `YYYY-MM-DD` 按本地日历日解析**：date-only ISO（可带首尾空白）用本地 `Date(year, monthIndex, day)` 午夜，不再走 `new Date(string)` 的 UTC 午夜；西时区下 DatePicker min/max/value 字符串与 Calendar/DatePicker 键盘 `data-date` 不再少一天。非法日历日（`2024-02-30`、非闰年 `02-29`）返回 null。Vue/React 消费共享 helper。公开行为修复。无新公开 prop。
- **Collapse 折叠面板 `inert` + `aria-hidden`，extra 点击不再切换**：折叠态内容包装层（`data-tiger-collapse-content`）带 HTML `inert` 与 `aria-hidden="true"`，关闭面板正文离开 a11y / 焦点树；展开时两者都不写。header 内 extra（Pages `/collapse` 03「已更新」）点击 `stopPropagation`，不再切换面板。Vue/React。公开无障碍/行为修复。无新公开 prop。
- **Menu 默认 `theme="light"` 跟随 `html.dark`**：不再把 `--tiger-surface`（及 `--tiger-text` / `--tiger-text-muted` / `--tiger-border` / `--tiger-surface-muted`）锁成浅色 hex；默认继承页面 token。Pages `/menu` 01/03 暗色跟 surface。显式 `theme="dark"` 仍强制深色 chrome。Vue/React 消费 core helpers。公开视觉/主题 chrome 修复。无新公开 prop。
- **Message / Alert 暗色 chrome 跟 surface + status**：info/success/warning/error 的 bg fallback 改为已注册 `--tiger-surface`，字/图标走已注册 `--tiger-info` / `--tiger-success` / `--tiger-warning` / `--tiger-error`（或 `--tiger-text`），边框走 `--tiger-border`；Alert description 走 `--tiger-text-secondary`，关闭钮 hover 走 `--tiger-surface-muted`。暗色 Pages `/message` / `/alert` 不再锁浅粉彩卡片。可选 `--tiger-message-*` / `--tiger-alert-*` 仍只作一层覆写，不注册进 `THEME_CSS_VARS`。Vue/React 消费 core maps。公开视觉/主题 chrome 修复。无新公开 prop。
- **Pages overlay 示例 iframe 加高**：DatePicker / TimePicker / Cascader、Tour、Loading 区域+全屏、Spotlight / Dropdown、CropUpload 的 Vue / React `demo.json` 把 `viewport.minHeight` 提到 560；Modal / Drawer 提到 720（仍 `mode: auto`，不设冻结 `height`），弹出日历 / 级联列 / 对话框 / 抽屉 / 引导 / Spotlight / 裁剪 Modal 不再困在 120–180px iframe 里。loading/01 内联、loading-bar / message / notification、DemoBlock chrome、sandbox `allow-same-origin`、srcdoc `dark:` 未改。仅示例 / Pages 视觉修复。无公开组件 API 变化，无主题变量变化。
- **ImagePreview 预览图 90vh/90vw 约束，Pages 预览 iframe 加高**：Vue / React 预览 `<img>` 由 `max-w-none` 改为 `max-h-[90vh] max-w-[90vw]`，组图/独立预览不再被裁成无限宽横条。Pages `/image` ImageGroup / ImagePreview 与 `/image-viewer` 示例把 `viewport.minHeight` 提到 560（仍 `mode: auto`，不设冻结 `height`），iframe 底足以放下该 90vh 盒。ImageViewer img 类本就有该约束；工具条未改。公开视觉修复。无主题变量变化，无新公开 prop。
- **SunburstChart `showLabels` 在弧中点绘制标签**：Vue / React 默认 `showLabels`（true）在每段弧的 `midAngle` 与环中径处绘制 SVG `<text>`，Pages `/sunburst-chart` 外环可见中国/日本/印度等子层名称，不再只有 path。React 不再把 prop 绑成 `_showLabels`。`showLabels={false}` 仍无文字。公开行为修复（死 API 现已生效）。无主题变量变化，无新公开 prop。
- **React Table `virtual` / `autoVirtual` 滚动盒对齐 Vue**：`height` + `overflow:auto` 只包表体（colgroup/header/body/summary），导出钮与 Pagination 留在外层 wrapper、不进滚动盒。公开行为修复。无主题变量变化，无新公开 prop。
- **FloatButton 默认 plus 图标与 Group placement/offset/portal**：无 children / 默认插槽时渲染 plus SVG。FloatButton.Group 接受 `placement` / `offset`（与独立 FloatButton / BackTop 同一套 viewport helpers，默认 `bottom-right` / 24）以及 `portal`（默认 true；`false` 时就地 `absolute` 定位，相对祖先可装下）。Pages `/float-button`「悬浮按钮组」留在 `h-56` 盒内，空圆/空方不再无图标。公开 API 增补 + 行为修复。无主题变量变化。
- **Anchor / ScrollSpy 当前项按 offset 线取最后一项**：Vue / React 的 active href 是文档序中最后一个 section top 位于 offset 线（`rootTop + offsetTop/targetOffset + bounds`，默认 5）之上或正好压线的项，不再取顶部 40% 带里第一个相交项。点击后锁住当前项直到程序化滚动结束（`scrollend`，否则 scroll idle + 安全超时）。公开 `bounds` 接到 IntersectionObserver 路径。Pages `/anchor`「容器滚动」点「发布」与 `/scroll-spy` 末项保持高亮。公开行为修复。无主题变量变化，无新公开 prop。
- **DropdownItem `closeOnClick`**：Vue / React 的 DropdownItem 现接受可选 `closeOnClick`（Vue `:close-on-click`）。设置后覆盖父级 Dropdown `closeOnClick`；省略则继承父级（默认 true）。Vue 示例 02「保持展开」现在保持展开；React 示例 02 对齐为同一 item 级 API。公开 API 增补。无主题变量变化。
- **Affix `offsetBottom` 相对 target 容器底钉住**：Vue / React 经 core `calculateAffixState` 把已固定的 `bottom` 写成 `innerHeight - containerRect.bottom + offset`，钉在 `target` 容器底边上方 `offset` px，不再钉视口/iframe 底。Window target 时 `containerRect.bottom === innerHeight`，`bottom` 仍是 `${offset}px`。`offsetBottom` 的 sentinel 放在内容底（affixed 时在 placeholder 后）。公开行为修复。无主题变量变化，无新 prop。
- **Vue Radio group `disabled` 继承**：Vue Radio 将 `disabled` 视为 true 或继承 RadioGroup `disabled`（OR，对齐 Checkbox）。Boolean 省略是 `false`，旧的 `!== undefined` 永不继承 group，radio 仍可聚焦而 group onChange 会 bail。React 本就正确继承，未改。公开行为/无障碍修复。无主题变量变化，无新 prop。
- **InputNumber leftover attrs 落到 spinbutton**：Vue / React 把未声明的 HTML attrs（`aria-label`、`data-*` 等）转发到 `role="spinbutton"` 的 input 上。Vue `inheritAttrs:false` 原先只把 `class` 合到 wrapper；React 丢掉未声明 attrs。`class` / `className` 仍作用在 wrapper。公开无障碍/属性转发修复。React props 类型放宽为可接受原生 input 属性（`size`/`value`/`onChange`/`min`/`max`/`step` 等已 Omit）。无主题变量变化，无新具名 prop。
- **MaskInput `name` 提交 raw**：Vue / React 在设置 `name` 时渲染隐藏 input 提交 raw 值，可见框只展示掩码且不带 `name`，原生 form 提交 `12345678` 而不是 `12/34/5678`。公开行为修复，对齐既有 `name` JSDoc；无主题变量变化，无新公开 prop。
- **Signature 拖出垫面结束笔画**：Vue / React 在 pointerdown 时对 canvas 调用 `setPointerCapture`，并在 `lostpointercapture` 与 document `pointerup`/`pointercancel` 上走同一条 `finishStroke`，拖出垫面不再把 `activeStroke` 卡住。公开行为修复，无主题变量变化，无新公开 prop。
- **Input `errorMessage` 移到字段下方**：Vue / React 不再用 `absolute inset-y-0 right-0` 把错误文案叠在值区里；错误节点作为 chrome 边框盒的兄弟（`w-full` 外壳内，顺序为 error 再 count）渲染在字段下方，并带 `aria-live="polite"`，输入框仍用 `aria-describedby` 指向该节点。Clear / 密码显隐 / suffix 在有错误时仍可用。MaskInput 共用 `getInputErrorClasses`，错误节点同样改为块级并加 `aria-live`。公开视觉/无障碍修复，无主题变量变化，无新公开 prop。
- **InputGroup compact 拼合 Input/Textarea**：Vue / React 经 core 类串把 compact 从 `[&>*:focus]` 改为 `[&>*:focus-within]`，并用 `!rounded-*` 压过 token 半径。Input 把边框/圆角/表面/状态边框/`focus-within` 焦点环提到现有 wrapper（原生 input 为无边框字段）；Textarea 在无 `showCount` 时以 textarea 自身为根（字数仍在边框盒外）。Pages `/input-group` 01 的 Input+Button 不再各自胶囊。InputNumber 根本就是边框盒，未改。公开视觉/行为修复，无主题变量变化，无新公开 prop。
- **Vue Input `clearable` + `showPassword` 双钮错开**：Vue 两钮同时可见时清除钮左移一档图标槽（`right-8`/`right-10`/`right-12`），密码显隐仍在 `right-0`，字段改用双槽 `pr-16`/`pr-20`/`pr-24`，不再叠在同一像素。仅单钮时仍 `right-0` + 一档 `pr-*`。React 本就只渲染一个（clear 优先），未改。公开视觉/行为修复，无主题变量变化，无新公开 prop。
- **TaskBoard 过滤下落点映射回源列**：Vue / React 在 `moveCard` 前把 `filterText` 可见卡的 drop index 映射回未过滤列（core `mapVisibleCardIndexToSource`）；Pages `/task-board` 02「列拖拽与自定义卡片」过滤「发布」后再拖到可见末位，不再插进隐藏卡槽。`getDropIndex` 仍读可见卡 rect（指示条位置不变）。公开行为修复，无主题变量变化，无新公开 TaskBoard prop；core 增补该 helper。
- **Vue ChatWindow 去掉 onUpdated 滚底**：auto-scroll 只跟 `messages.length`（加首次 `onMounted`），用户离开底部后跳过；受控 `v-model` 逐字输入不再把 Pages `/chat-window` 02 历史拽回最新气泡。React 本就只跟 `messages.length`。公开行为修复，无主题变量变化，无新公开 prop。
- **ScatterChart `animated` 非 circle 入场保留 translate(cx,cy)**：Vue / React 把 square / triangle / diamond 的 `translate(cx,cy)` 放在包裹 `<g>` 上，入场 CSS `transform:scale()` 只作用在内部 `<path>`（路径以 (0,0) 为中心），不再覆盖 SVG 位移。Pages `/scatter-chart` 01 菱形停在数据映射位置，不再堆在绘图区左上；circle 仍用 `cx`/`cy` 入场。公开视觉/行为修复，无主题变量变化，无新公开 prop。
- **OrgChart `direction=horizontal` 保持 nodeWidth × nodeHeight**：Vue / React 经 core `flipLayoutNode` 横向布局只交换 x/y，节点盒保持 `nodeWidth` × `nodeHeight`（默认 160×72），不再把卡片拧成 72×160 竖条。Pages `/org-chart`「组合展示」横卡可完整显示姓名与职称。公开视觉/行为修复，无主题变量变化，无新公开 prop。
- **Calendar 年视图月份芯片 emit 该月 1 日并按 disabledDate 禁月**：Vue / React `mode="year"` 点击（及 Enter/Space）月份芯片会通过 `update:modelValue` / `change` / `onChange` 写出该月 1 日（本地 Date），并仍发出 `panel-change` / `onPanelChange`。`disabledDate` 在该月每一天都被禁时禁用该芯片（周末-only 不会禁任何月）。示例 02 改为全屏月视图以展示周末禁日。Pages `/calendar` 禁用日期块可见周六/周日不可选。公开行为修复，无主题变量变化，无新公开 prop。
- **Splitter `sizes` 解析与初始化 min**：Vue / React 的 `sizes` 现接受像素数字与 `'30%'` / `'200px'` 字符串（经 core `parsePaneSize` / `calculateInitialSizes`）；挂载时对每格 `clampPaneSize(min, max)`，`[30,70]` + `min={100}` 不再是 30px 细条，首次拖拽也不会塌成 `[0,100]`。示例 01–03 改为百分比字符串。Pages `/splitter` 水平/垂直/嵌套展示比例。公开 API 放宽 + 行为修复，无主题变量变化。
- **ColorPicker rgba/hsla 解析与 showAlpha emit**：`parseColorInput` 现接受 `rgba`/`hsla`（及 `hsl`）；Vue / React 用解析后的 RGB+alpha 画触发色块，不再把 rgba 交给 `hexToRgb`。`showAlpha` 滑条会发出带 alpha 的字符串（`update:modelValue` / `onChange`）。Pages `/color-picker`「代表配置」不再是黑块。公开行为修复，无主题变量变化。
- **ImagePreview maskClosable 暗区关闭**：Vue / React 把关闭绑到独立 mask 子节点（`imagePreviewMaskClasses` / `aria-hidden`），点击暗区发出 `update:open` false / `onOpenChange(false)`；独立 mask 不再吞掉点击。`maskClosable={false}` 仍不关。Pages `/image` ImageGroup / ImagePreview 暗区可关闭。公开行为修复，无主题变量变化，无新公开 prop。
- **QRCode 移除未使用的 level**：Vue / React / core 去掉未使用的 `level` prop 与 `QRCodeLevel` 类型；剩余 QRCode 是装饰性哈希矩阵（不可扫描）；Pages `/qrcode` 不再宣传 L/M/Q/H 纠错级别。移除从未生效的死 API，调用方若传 `level` 会被忽略，无主题变量变化。
- **Avatar getInitials 短 token 原样显示**：Vue / React 经 core `getInitials` 对无空格且长度 ≤2 的 `text` 原样（再 `toUpperCase`）显示，`text="TC"` 不再只剩 **T**。Pages `/avatar`「代表外观」方块 logo 与示例一致。公开视觉/行为修复，无主题变量变化。
- **Rate 半星左半裁剪**：Vue / React 半星层保持 `overflow-hidden` 宽 50%，内部 glyph 使用 `w-[200%] h-full`（core `rateHalfStarInnerClasses`），裁出满宽星的左半而不是把 SVG 压进半宽盒。Pages `/rate` 只读 4.5 第 5 颗星不再变瘦。公开视觉/行为修复，无主题变量变化。
- **ButtonGroup 子按钮组选择器**：Vue / React 经 core `buttonGroupItemClasses` / `buttonGroupItemVerticalClasses` 把组根上的 `[&:first-child]` 自选择器改为 `[&>*:first-child]` / last / middle（对齐 InputGroup compact），并用 `!` 覆盖 Button 的 `rounded-[var(--tiger-radius-md)]`，相邻按钮共享直边与 `-ml-px` / `-mt-px` 叠缝，不再各自胶囊。公开视觉/行为修复，无主题变量变化。
- **TaskBoard / Kanban 无 handler 时插入默认卡片**：Vue / React 在 `allowAddCard` 开启且调用方未传 `onCardAdd` / `@card-add` 时插入默认卡并回写 columns（内部态 + `update:columns` / `onColumnsChange`），Pages `/kanban` 01 由 3 张变为 4 张；已提供 handler 时仍由调用方插入（task-board/01 不变）。公开行为修复，无主题变量变化。
- **FileManager 非受控 selectedKeys 内部态**：Vue / React 通过 `defaultSelectedKeys` 保留非受控选择，裸 FileManager（Pages 01）点击会更新 `aria-selected`；只有显式传入 `selectedKeys` 才受控。公开 API 增补，无主题变量变化。
- **Table 默认分页非受控**：Vue / React 默认 pagination 改用 `defaultCurrent` / `defaultPageSize`，裸表（不传 pagination）点 Next 会换行；只有调用方显式传 `current`（及 `pageSize`）才受控。公开行为修复，无主题变量变化。
- **React Upload 受控 fileList 进度回写**：受控时 `customRequest` 的 progress/success/error 经 `notify` 以新数组调用 `onChange(file, nextList)`，Pages `/upload` 自定义上传能绘成功态。Vue 已 `emit('update:file-list')`。公开行为修复，无主题变量变化。
- **React FormItem change 校验先 updateValue**：change 触发 `validateField` 前先把子控件新值写入 `formValuesRef`，同拍读到新值，必填错误不再在第一字后残留。Vue 不变。公开行为修复，无主题变量变化。
- **AutoComplete 受控回写显示 option.label**：Vue / React 在 `searchValue` 未受控时，用 core `resolveAutoCompleteDisplayValue` 把匹配选项的 `label` 同步进输入框，不再把 raw `value` 盖上去；`label !== value`（如 `北京 Beijing` / `beijing`）选中后仍显示 label。`modelValue` / `value` / `onChange` 仍使用 `option.value`。公开行为修复，无主题变量变化。
- **Vue Transfer 兼发 `update:targetKeys`**：`moveRight` / `moveLeft` 同时发出 `update:modelValue` 与 `update:targetKeys`，Pages/示例里的 `v-model:target-keys` 不再停在初始目标项；默认 `v-model` / `update:modelValue` 保持不变。公开 API 增补，无主题变量变化。
- **Switch / Stepper / ColorSwatch 非受控内部态**：两端 Switch、Stepper 与 Vue ColorSwatch 通过 `defaultValue` / `defaultChecked` 保留非受控内部状态，点击后即使父级不回写也会更新 UI；受控 `v-model` / `checked` / `value` 仍可用。公开 API 增补，无主题变量变化。
- **Vue Slider 支持默认 v-model**：同时接受 `modelValue` 并兼发 `update:modelValue`，Pages/示例里的 `<Slider v-model>` 不再停在 min；原有 `v-model:value` / `update:value` 保持不变。公开 API 增补，无主题变量变化。
- **ImageViewer 亮色工具条/导航白底白字**：工具条、左右导航与计数去掉已注册 `--tiger-surface`，改走未注册 `--tiger-image-toolbar-bg` 并以 `rgba(0,0,0,0.6)` 为 last-resort，与 ImagePreview 深色半透明 chrome 对齐。不注册进 `THEME_CSS_VARS`。
- **VirtualList 示例暗色斑马**：virtual-list/01 偶数行去掉锁死的 `bg-gray-50`，改走已注册 `--tiger-surface-muted`，避免暗色页白条浅字。可选 `--tiger-virtuallist-stripe` 为一层覆写，不注册进 `THEME_CSS_VARS`。
- **FileManager / Markdown / RTE / Print / ImageAnnotation 暗色 chrome**：FileManager 容器/加载/搜索、Markdown 容器/正文、RTE 容器 fallback 改为已注册 `--tiger-surface`，工具条走 `--tiger-surface-muted`；Print 纸面保持 `bg-white` 并强制深色墨；ImageAnnotation 未选工具钮 bg/text 成对走 `--tiger-surface` / `--tiger-text`，hover 走 `--tiger-surface-muted`。可选 `--tiger-file-manager-*` / `--tiger-md-*` / `--tiger-rte-*` / `--tiger-print-ink` / `--tiger-annotation-tool-*` 为一层覆写，不注册进 `THEME_CSS_VARS`。
- **OrgChart 暗色节点填色 / 职称**：节点 fill fallback 改为已注册 `--tiger-surface`，职称与副标题走 `--tiger-text-secondary`，姓名保持 `--tiger-text`，避免暗色页白卡浅字。可选 `--tiger-org-node-bg` / `--tiger-org-label` / `--tiger-org-title` / `--tiger-org-subtitle` 为一层覆写，不注册进 `THEME_CSS_VARS`。
- **Tree 暗色白底 chrome**：根背景 fallback 改为已注册 `--tiger-surface` 并继承 `--tiger-text`，节点 hover 走 `--tiger-surface-muted`，空态/连线走 `--tiger-text-secondary` / `--tiger-border`，避免暗色页白卡白字。可选 `--tiger-tree-bg` / `--tiger-tree-node-hover` 为一层覆写，不注册进 `THEME_CSS_VARS`。
- **Layout Content / Container 示例暗色白底**：Content 默认背景 fallback 改为已注册 `--tiger-surface-muted`，layout/01 Container 与 layout/02 Content 去掉锁死的 `bg-white` / `!bg-white`，避免暗色页白底白字。可选 `--tiger-layout-content-bg` 为一层覆写，不注册进 `THEME_CSS_VARS`。
- **Skeleton 暗色占位条**：条背景 fallback 改为已注册 `--tiger-surface-muted`，wave from/to 同一链，via 走 `--tiger-border`，避免暗色页上浅灰白杠。可选 `--tiger-skeleton-bg` / `--tiger-skeleton-bg-alt` 为一层覆写，不注册进 `THEME_CSS_VARS`。
- **Loading 全屏遮罩暗色**：fullscreen 默认背景从硬编码 `rgba(255, 255, 255, 0.9)` 改为跟随 `--tiger-surface` 的 90% `color-mix`，暗色页不再盖白布。可选 `--tiger-loading-mask` 为一层覆写，不注册进 `THEME_CSS_VARS`。
- **Kbd / Tag default 暗色 chrome**：default 背景 fallback 改为已注册 `--tiger-surface-muted`，文字保持 `--tiger-text`，避免暗色页上浅底浅字。不新增 `--tiger-tag-*` theme 变量。
- **Segmented 暗色轨道/指示器**：轨道 fallback 改为已注册 `--tiger-surface-muted`，指示器改为 `--tiger-surface-raised`，避免暗色页上浅轨+深滑块。不新增 `--tiger-segmented-*` theme 变量。
- **主题 CSS 变量别名**：公开 `THEME_CSS_VARS` 增补 `--tiger-text-muted` / `--tiger-fill` / `--tiger-bg`，分别以 `var()` alias 到已有 `--tiger-text-secondary` / `--tiger-surface-muted` / `--tiger-surface`。ThemeManager 与 Tailwind `:root` / `.dark` 共用同一转换 helper，暗色 `--tiger-bg` 跟随 `--tiger-surface`，不新增第三套颜色字段。

## v2.1.0

v2.1.0 minor：完成 Roadmap 批次 1–5。本版本无 breaking change，组件用户无需迁移。公开组件入口现为 172（相对 v2.0.19 基线 149，含批次 1–4 新增入口与子组件）。

- **TreeSelect 虚拟化**：新增可选非破坏 props `virtual`（默认 `false`）、`height`（默认 `400`）与 `itemHeight`（默认 `32`），与 Tree 对齐而非 Select `listHeight`。`virtual` 为 true 时，下拉树的可见扁平行经 Tree 的 `VirtualList` 固定行高路径只渲染可视窗口；展开/折叠、搜索过滤、单选/多选与键盘把焦点行滚进窗口均可用。Vue/React API 对称，默认非虚拟渲染不变。
- **Cascader 虚拟化**：新增可选非破坏 props `virtual`（默认 `false`）与 `listHeight`（默认 `256`，与 Select 一致）。`virtual` 为 true 时，每一列选项面板与可搜索扁平路径列表按 Select 的 fixed-size 策略（`fixedSizeStrategy` / `getRange` + overscan）只渲染可视行；键盘导航时把 active/selected 行滚进窗口。Vue/React API 对称，默认非虚拟渲染不变。
- 新增 **LoadingBar** 反馈组件（批次 4）：顶部加载条（Naive/nprogress 类），命令式离散 API `start()` / `finish()` / `error()` / `clear()`；懒加载 Root facade 与 `ensureContainer` 宿主挂载与 Message/Notification 一致，SSR 安全（无顶层 `window`，`isBrowser` 守卫）；`start` 显示并 trickle 递增，`finish` 拉满后隐藏，`error` 进入错误色后隐藏；`LoadingBarContainer` 为 `progressbar`（polite、`aria-busy`，不抢焦点）；支持 `color`/`height`/`className`/`style` 与可选挂载容器；Vue/React API 对称，不改动现有 Loading/Progress。
- **同步 `.size-limit.json` 预算**：`Core (full)` 131→135 kB、`Vue (full)` 293→305 kB、`React (full)` 328→340 kB，并新增 LoadingBar 子路径预算。
- **同步 `.size-limit.json` 全量包预算（v2.1.0 实测）**：`Core (full)` 135→136 kB、`Vue (full)` 305→308 kB、`React (full)` 340→344 kB，`Vue Highlight` 19→20 kB、`Vue ImageCompare` 26→27 kB。
- **发布检查**：`publish:check` 对 Nuxt 示例的 npm install 使用 `--legacy-peer-deps`，规避 npm 10 arborist 在 Nuxt 4 peer 树上的 `edgesOut` 崩溃。
- 新增 **ImageCompare** 基础组件（批次 4）：before/after 图片对比滑块，支持指针拖动与键盘调整手柄位置；`orientation` 横向或纵向，`position`/`defaultPosition` 受控与非受控，`beforeSrc`/`afterSrc` 或 Vue `before`/`after` 插槽 / React `before`/`after` 节点；复用 Image 家族 `ImageFit` 与 `toCSSSize`；手柄为可聚焦 `slider`（`aria-valuenow` 0–100），图片带 alt；Vue/React API 对称、SSR 安全。
- 新增 **Marquee** 基础组件（批次 4）：循环滚动子内容，默认水平向左，无缝复制轨道；`pauseOnHover` 默认在悬停与 focus-within 时暂停；`prefers-reduced-motion` 下停用动画并隐藏复制段，改为静态可滚动内容；支持 `direction`/`duration`/`gap`/`repeat`，Vue/React API 对称、SSR 安全。
- 新增 **SplitButton** 基础组件（批次 4）：主操作按钮 + 相邻 chevron 触发下拉扩展；复用 Button 与 Dropdown，不另起菜单栈；共用 `variant`/`size`/`disabled`/`loading`/`danger`，菜单项走现有 `DropdownMenu`/`DropdownItem` API，主按钮 click 与菜单开关分离；chevron 触发器带可覆盖的 `triggerAriaLabel`（默认 More options）与 `aria-expanded`；Vue/React API 对称、SSR 安全。
- 新增 **Highlight** 基础组件（批次 4）：关键词/正则文本高亮，将匹配片段包在语义化 `mark` 中并保留非匹配文本；支持 `keywords` 字符串、字符串数组与 `RegExp`，可选 `caseSensitive`/`global`，字符串关键词自动转义；匹配范围由 core helper 计算（无 DOM 依赖），Vue/React API 对称、SSR 安全，无交互角色。
- 新增 **Kbd** 基础组件（批次 4）：语义化 `kbd` 按键标识（不是按钮），支持默认插槽/`children` 与 `keys` 单键或组合键，可选 `separator`、`size`（sm/md/lg）与 `variant`（default/subtle）；样式复用 Tag 尺寸与 default 色板，Vue/React API 对称、SSR 安全，无交互角色。
- 新增 **PageHeader** 导航组件（批次 3）：页面级页头（`header` landmark，不是 Layout 顶栏），可选 `showBack`/`onBack`/`@back` 返回控件与 `backHref`；默认返回复用 Button，带链接时复用 Link，也可用 back 插槽覆盖；提供 breadcrumb/title/subTitle/actions 插槽与右侧操作区弹性布局；Vue/React API 对称、SSR 安全，无 menubar 角色。
- 新增 **NavigationMenu** 导航组件（批次 3）：水平 `menubar` 站点导航，悬停/聚焦展开下拉或 MegaMenu 面板；复用 Dropdown 菜单样式与 anchored-overlay / floating-ui 碰撞定位，默认 portal 到 `document.body`；顶栏左右方向键、Enter/Space/ArrowDown 打开、Escape 关闭并还原焦点；支持受控 `value`/`open` 与非受控 `defaultValue`/`defaultOpen`；提供 Vue/React 双端实现、示例、单测与键盘 E2E。
- 新增 **ContextMenu** 导航组件（批次 3）：右键（`contextmenu`）触发并阻止浏览器默认菜单，用 1px 虚拟参考点把菜单定位在 `clientX/clientY`；复用 Dropdown 菜单样式与 anchored-overlay / floating-ui 碰撞定位，默认 portal 到 `document.body`；支持嵌套 `ContextMenuSub`（悬停与 ArrowRight/Enter 展开、ArrowLeft/Escape 逐层关闭）、方向键/Home/End 导航、Esc 与外部点击关闭、关闭后焦点还原；受控 `open` 与非受控 `defaultOpen` 与 Dropdown 对齐；提供 Vue/React 双端实现、示例、单测与键盘 E2E。
- 新增 **InputOTP** 表单组件（批次 1）：分格输入一次性验证码/PIN，支持粘贴分发、自动聚焦推进、掩码模式（`masked`/`maskChar`）、分组显示（`groups`/`separator`）、`numeric`/`alphanumeric` 字符集与自定义 `pattern`；填满触发 `complete`；提供 Vue/React 双端实现、示例、单测与 E2E，新增 `inputOtp` locale 分区（13 套语言）。
- 新增 **TagsInput** 表单组件（批次 1）：输入创建标签，支持回车/分隔符提交、粘贴多值批量拆分、去重、最大数量、两段式退格删除、`beforeAdd` 校验/转换钩子与 `clearable` 清空，受控与非受控；chip 复用 Tag 组件；提供双端实现、示例、单测与 E2E，新增 `tagsInput` locale 分区（13 套语言）。
- 新增 **MaskInput** 表单组件（批次 1）：模板掩码输入（`#` 数字、`a` 字母、`*` 字母数字、`!` 转义），支持自定义 `tokens` 与 `transform`、固定字符 eager 插入、IME 组合输入与 `clearable`；同时输出原始值（`v-model`/`onChange` 第一参）与格式化值（`change` payload 的 `maskedValue`）；提供双端实现、示例、单测与 E2E。
- 新增 **ScrollArea** 布局组件（批次 2）：样式化滚动条容器，隐藏原生滚动条并渲染自绘轨道与滑块，支持 `direction`（`vertical`/`horizontal`/`both`）、`scrollbar` 显示策略（`auto`/`hover`/`always`/`hidden`）、`scrollbarSize` 粗细、`shadow` 滚动阴影、`minThumbSize` 与 `height`/`maxHeight`/`width`/`maxWidth` 尺寸；滑块支持拖拽、轨道支持点击跳转；`scroll` 事件回传滚动偏移与推导状态，ref 暴露 `scrollTo`/`scrollToTop`/`scrollToBottom`/`getViewport`/`getState`；提供双端实现、示例、单测与 E2E。
- 新增 **Masonry** 布局组件（批次 2）：瀑布流布局，`columns`/`gap` 支持按响应式断点配置（`xs`–`xxxl`），条目按实测高度贪心装入最短列，动态插入/移除自动重排，测量完成前回退轮询分布保证 SSR/首帧不丢条目；`layout` 事件回传列数与各列高度，ref 暴露 `relayout`/`getColumnCount`；提供 Vue/React 双端实现、示例与单测。
- 新增 **AspectRatio** 布局组件（批次 2）：宽高比容器，`ratio` 支持数字与 `'16/9'`、`'16 / 9'`、`'1.5/2'` 等分数字符串，非法值回退默认 `16/9`；基于 CSS `aspect-ratio` 与绝对定位内容包装层实现子内容铺满，纯 CSS 计算、SSR 天然安全；提供 Vue/React 双端实现、示例与单测。
- **同步 `.size-limit.json` 全量包预算**：`Core (full)` 125→131 kB、`Vue (full)` 284→293 kB、`React (full)` 320→328 kB。批次 1 的三个表单组件已让三个全量包超出旧预算（`pnpm size` 在本次改动前即为红），本次连同 ScrollArea 的增量一并按实测重设，并同步 `scripts/check-release-readiness.mjs` 的期望值。
- **格式化漂移收敛并纳入门禁**：`pnpm format` 收敛全仓库 108 个漂移文件，`pnpm format:check` 加入 `quality:static`（此前不在任何门禁里，是漂移积累的根因）。同时修掉两处生成器与 prettier 打架的根因：`packages/core/scripts/generate-tokens.mjs` 原先手写 prettier 配置子集、漏掉 `printWidth: 100`，产物停在默认 80 列；`context7.json` 原先由 `JSON.stringify(…, null, 2)` 直接写出，从不过 prettier。两者改为经 `resolveConfig` 复用 `.prettierrc.json`，`pnpm tokens:build` 与 `pnpm docs:api` 的产物现已与 `format:check` 一致且可重复生成。Next.js 自己重写的 `examples/nextjs/next-env.d.ts` 加入 `.prettierignore`。纯格式化改动，无公开 API 变化。

## v2.0.19

补记版本：v2.0.19 于 2026-07-17 打 tag 并发布，但当时未切分发布文档，条目一直留在「未发布」节。本节内容按 tag 区间（`v2.0.4..v2.0.19`）的实际提交归属整理，MCP 五条为当时原文。该版本虽为 patch 号，但 `@expcat/tigercat-mcp` 存在语义与响应契约变化，详见 [docs/MIGRATION.md](docs/MIGRATION.md#v2019)。

- **`@expcat/tigercat-mcp` 默认远程读取 skills**：裸 `npx tigercat-mcp` 不再要求本地仓库 checkout，默认从 GitHub Pages `https://expcat.github.io/Tigercat/mcp/` 拉取 `context7.json` 与 skill references；`--root` 保留本地模式（仓库开发/离线），新增 `--base-url` 与环境变量 `TIGERCAT_MCP_BASE_URL` 用于镜像站。无参调用语义变化：不再从当前目录向上查找仓库根（内部 `findTigercatRoot` 移除），库调用 `loadSkillIndex()` / `diagnoseTigercatMcp()` 无参时同样默认远程。
- **MCP 路由与引用响应瘦身**：`readReferenceSource` 支持按 markdown 小节抽取，`routeTigercatTask` 内联 sources 并去重，新增 `createReferencePointer` 以会话级背景文档形式返回指针而非全文；`createComponentRoute` 支持小节级引用。响应体积显著下降，但 MCP 工具返回结构随之变化（契约变化）。同时归一化保留 CJK 字符，组件路由扩充中文别名，中文查询匹配率提升。
- **GitHub Pages 新增 `/mcp/` 路由**：随 `vue/`、`react/` 一起发布 skills 静态文件（`context7.json`、`skills/tigercat/**.md`）、部署版本 `version.json` 与说明页；示例首页新增 MCP 入口卡片。
- **`context7.json` 新增 `skill_files` 清单**：`pnpm docs:api` 生成全部 skill markdown 的仓库相对路径，作为远程模式 allow-list 契约；`pnpm api:validate` 与磁盘双向校验。
- **修复 MCP server 版本硬编码**：`createTigercatMcpServer` 上报的 server version 由写死的 `2.0.0-rc.1` 改为运行时读取包版本；`--doctor` 输出增加 `mode: local|remote`，远程模式报告 base URL 与部署版本。
- **修复 CodeEditor 光标不可见与行高错位**：textarea 用 `text-transparent` 露出下层高亮，导致 `caret-current` 的光标同样透明、完全看不见；新增 `getCodeEditorCaretClasses(theme)` 按主题显式给出 `caret-gray-900` / `caret-gray-100`。同时把容器、textarea 与高亮层的 `leading-relaxed` 统一为固定 `leading-[1.625rem]`，消除两层文本行高不一致造成的错位。
- **文档维护入口收敛**：Roadmap 只保留当前任务与登记规则；删除已实施的 Playground 编译器提案；测试说明合并到 `tests/README.md`，移除重复且已过时的测试质量清单，并同步修正版本、SSR 与验证文档中的旧引用。
- **示例与 playground（仅仓库内，不影响发布包）**：playground 编译器由 esbuild-wasm 换为 sucrase，Vue SFC 编译拆到 `vue-sfc.ts`，新增 `scripts/validate-example-compile.mjs` 编译校验；补充 R31–R35 示例覆盖（ConfigProvider、Menu、Message/Notification 容器、Tour、Transfer、chart 交互与多种图表类型）以及 Pagination `simple`/`disabled`、InputGroup 尺寸与 compact 示例。

## v2.0.0

v2.0.0 正式版。本版本相对 v1.5.0 完成破坏性升级：ESM-only 发布面、显式 component exports、React / Vue tree-shaking 副作用收敛、compat API 删除、legacy token / icon path 兼容层清理、按需加载文档迁移、size / publish artifact gate 收口、Basic / Layout 轻量组件 API 清理、Feedback / overlay open、portal、focus 与 close lifecycle 收敛，Form primitives 和 composite selectors 的受控模型、搜索、空态和尺寸类型收敛，Navigation 组件受控回调与子组件 subpath 产物收敛，Data/table stack 数据、选择与虚拟滚动入口统一，Charts/visualization 类型拆分与 tooltip 命名收敛，以及 Advanced/media viewer 与 editor runtime guard 收敛。完整迁移路径见 [docs/MIGRATION.md](docs/MIGRATION.md)。

### 相对 rc.2 的变更

- **统一锚点浮层架构**：Dropdown、Menu/SubMenu、Tooltip、Popover、Popconfirm、Image hover preview、Select、DatePicker、TimePicker、TreeSelect、Cascader、AutoComplete、ColorPicker、Mentions 与 FormItem popup error 统一经 core anchored-overlay contract 和 React/Vue 对称适配层挂载、碰撞定位与关闭；Modal/Drawer 提供最近 layer host 与完整焦点边界，浮层不再被 dialog overflow 裁剪，也不会改变 dialog 布局。表单组件没有新增 workaround prop；Dropdown `portal` 与 Menu `popupPortal` 继续兼容。
- 公开 API 与 rc.2 完全一致，无新增功能与破坏性变更。preview.1 → rc.2 期间的增量（`@expcat/tigercat-mcp` MCP 包、DataExport 组件、Table / List 远程与简洁分页、Icon `icon` 属性与扩展图标集、Pagination 页容量事件语义、DatePicker locale 回退修复等）见下方对应预发布条目。
- **`@expcat/tigercat-mcp` bin 修复**：通过 npm `.bin` 软链（`npx tigercat-mcp`）或其他符号链接路径调用时，直接运行判定因未 realpath `argv[1]` 而失败，进程静默退出、stdio 服务器不启动；现对 `argv[1]` realpath 后再比较（rc.2 及更早预发布版本受此影响）。
- 测试确定性收口：Drawer / Form / Popover 测试的硬等待改为 fake timers / `waitFor`；移除已被 `tests/TEST_QUALITY_GUIDELINES.md` 取代的旧测试清单文档。
- 清理 `.changeset/` 中 16 个内容已随既有版本发布面消化的暂存 changeset 文件。
- root 与 `@expcat/tigercat-core`、`@expcat/tigercat-react`、`@expcat/tigercat-vue`、`@expcat/tigercat-cli`、`@expcat/tigercat-mcp` 统一为 `2.0.0`，同步运行时 `version` 导出、CLI `CLI_VERSION`、CLI 模板依赖范围与示例首页版本。

### Breaking Changes

- **core anchored overlay utilities**：删除只服务旧组件私有定位路径的 `positionMentionsDropdown`、`PositionMentionsDropdownOptions` 与 `getSubmenuPopupZIndex`；Mentions 与 Menu/SubMenu 已统一使用框架 anchored-overlay adapter，业务代码不应直接编排组件浮层定位。
- **core**：移除已废弃的 `getResultHttpLabel(status)`。请改用 `isHttpResultStatus(status) ? status : undefined`。
- **React ImageGroup**：移除旧回调 `onPreviewVisibleChange`，统一为 `onPreviewOpenChange(open)`。
- **Vue ImageGroup**：移除旧事件 `preview-visible-change`，统一为 `preview-open-change`。
- **design tokens**：`@expcat/tigercat-core/tokens.css` 不再生成旧 `--tiger-color-*`、`--tiger-space-*`、`--tiger-button-*` 和 pre-0.5.0 `--tiger-primary` 等兼容变量；请改用 `--tiger-primitive-*`、`--tiger-semantic-*` 或 `--tiger-component-*` 三层 token。
- **core token exports**：移除 `globalColors` / `globalSpace` / `globalRadius` / `globalShadow` / `globalFont` / `globalDuration` / `globalEasing`、`aliasTokens` 及对应 `Global*` 类型别名；请改用 `primitive*` 和 `semanticTokens`。
- **core icon path aliases**：移除 DatePicker / TimePicker 旧 icon path 别名 `CalendarIconPath`、`CloseIconPath`、`ChevronLeftIconPath`、`ChevronRightIconPath`、`ClockIconPath`、`TimePickerCloseIconPath`，并删除 `common-icons` 兼容 barrel；请改用 `calendarSolidIcon20PathD`、`closeSolidIcon20PathD`、`chevron*SolidIcon20PathD`、`clockSolidIcon20PathD` 或分组 icon 子路径。
- **core DatePicker i18n helper**：`getDatePickerLabels(string)` 不再默认查找 13 个内置 DatePicker locale，以避免默认 bundle 拉入全量语言表；按运行时字符串解析内置 DatePicker 文案请改用 `@expcat/tigercat-core/datepicker-locales/registry` 的 `getDatePickerLabelsFromLocale(locale)`。
- **core `defineText`**：`defineText(...)` 不再作为 `defineLocale(...)` 的别名补齐 en-US 基线，而是返回纯自定义文本 overlay；需要完整 en-US 基线时请改用 `defineLocale(...)`，需要 DatePicker 翻译时请显式传入对应 DatePicker preset。
- **core Basic / Layout type aliases**：移除等同 shared contracts 的 `SpaceDirection`、`SpaceAlign`、`CardDirection`、`StatisticSize`、`DescriptionsSize`、`ListSize`；请分别改用 `BaseLayoutProps['direction']`、`BaseLayoutProps['align']` 或 `ComponentSize`。
- **Carousel**：移除仅初始化语义的 `initialSlide`，统一为受控索引模型；React 使用 `currentIndex` / `defaultCurrentIndex` / `onCurrentIndexChange`，Vue 使用 `currentIndex` / `defaultCurrentIndex` / `update:currentIndex`。
- **React hooks**：移除旧 source hook `usePopup` 及其 hooks barrel re-export；它只暴露 `visible` / `defaultVisible` / `onVisibleChange` 合约。Tooltip、Popover、Popconfirm 等 overlay 请直接使用组件级 `open` / `defaultOpen` / `onOpenChange`。
- **Drawer close lifecycle**：`destroyOnCloseAfterLeave` 重命名为 `deferDestroyOnClose`；React `onAfterLeave` 重命名为 `onAfterClose`；Vue `after-leave` 重命名为 `after-close`。
- **Modal close lifecycle**：React Modal 新增 `onAfterClose`，Vue Modal 新增 `after-close`；外部 `open=false` 不再触发 close intent（React `onClose` / Vue `close`），用户取消、确认、遮罩、关闭按钮和 Escape 仍触发对应 intent。
- **Vue Modal / Drawer teleport**：移除测试逃生口 `disableTeleport`，Modal 和 Drawer 始终 teleport 到 `document.body`；测试或样式选择器应查询 body 中的 overlay DOM。
- **core Form primitive size aliases**：移除等同 shared contract 的 `InputSize`、`TextareaSize`、`CheckboxSize`、`RadioSize`、`SwitchSize`、`SliderSize`、`SegmentedSize`、`StepperSize`、`ColorSwatchSize`；请统一改用 `ComponentSize`。
- **Vue Form primitives controlled model**：Checkbox、Radio、Switch 单体受控状态统一为默认 `v-model`（`modelValue` / `update:modelValue`）与 `default-value`；RadioGroup 也从 `v-model:value` 切换为默认 `v-model`。React Checkbox、Radio、Switch 继续使用 `checked` / `defaultChecked` / `onChange`。
- **core Form composite size aliases**：移除等同 shared contract 的 `SelectSize`、`TreeSelectSize`、`CascaderSize`、`AutoCompleteSize`、`DatePickerSize`、`TimePickerSize`、`TransferSize`、`ColorPickerSize`、`InputGroupSize`、`FormSize`；请统一改用 `ComponentSize`。
- **DatePicker / TimePicker model aliases**：移除重复的 `DatePickerSingleModelValue`、`DatePickerRangeModelValue`、`DatePickerSingleValue`、`DatePickerRangeValue`、`TimePickerSingleValue`、`TimePickerRangeValue`；请分别使用 `DatePickerModelValue` 与 `TimePickerModelValue`。
- **Form composite search API**：Select、TreeSelect、Cascader、AutoComplete、Transfer 的搜索受控量统一为 `searchValue` / `defaultSearchValue`；React 回调统一为 `onSearchChange`，Vue 统一为 `update:searchValue` / `search-change`。TreeSelect、Cascader、Transfer 的旧 `showSearch` 改为 `searchable`。
- **Form composite empty text API**：Select、TreeSelect、Cascader、AutoComplete、Transfer 的组件级空态文案统一为 `emptyText`；旧 `notFoundText`、`noOptionsText`、`noDataText` 不再保留，未显式传入时继续从 locale / custom text 解析默认空态。
- **Upload queue helper split**：上传队列、分片与断点续传 helper 拆入 `upload-queue-utils`，普通选择、拖拽与样式 helper 继续保留在 `upload-utils`；根入口仍导出对应工具，但直接导入时应选择更小的 helper 模块。
- **React Navigation controlled callbacks**：Tabs / ScrollSpy 的受控 active key 回调从 `onChange` 改为 `onActiveKeyChange`；Menu 搜索回调从 `onSearch` 改为 `onSearchChange`；Menu / Tree 的受控 key 变化分别使用 `onSelectedKeysChange`、`onOpenKeysChange`、`onExpandedKeysChange`、`onCheckedKeysChange`。`onSelect` / `onOpenChange` / `onExpand` / `onCheck` 仍作为携带交互上下文的事件回调。
- **Navigation 子组件 subpath 产物收敛**：`AnchorLink`、`BreadcrumbItem`、`DropdownItem`、`DropdownMenu`、`MenuItem`、`MenuItemGroup`、`StepsItem`、`SubMenu`、`TabPane` 的 PascalCase package subpath 保持可用，但发布 exports 现在指向父组件产物（如 `./MenuItem` → `Menu`），源码层不再保留独立子组件 shim 文件。
- **VirtualTable 数据与选择 API**：VirtualTable 删除 `data`、`rowHeight`、`height`、`selectable`、`selectedKeys`、`onSelect` 公共入口；请改用 `dataSource`、`virtualItemHeight`、`virtualHeight`、`rowSelection`，React 使用 `onSelectionChange`，Vue 使用 `selection-change` / `update:rowSelection`。
- **Table 虚拟化阈值 API**：Table / DataTableWithToolbar 删除 `autoVirtualThreshold`；自动虚拟化启用和推荐态统一由 `virtualThreshold` 控制，`virtual=true` 仍强制启用。
- **core table 泛型类型**：移除重复的 `GenericTableColumn`、`GenericRowSelection`、`GenericExpandable`、`GenericTableProps`；请改用 `TableColumn<T>`、`RowSelectionConfig<T>`、`ExpandableConfig<T>`、`TableProps<T>`。
- **Kanban 数据模型类型别名**：移除 `KanbanCard`、`KanbanColumn`、`KanbanCardMoveEvent`、`KanbanColumnMoveEvent` 公共别名；Kanban 复用 TaskBoard 数据模型，请直接使用 `TaskBoardCard`、`TaskBoardColumn`、`TaskBoardCardMoveEvent`、`TaskBoardColumnMoveEvent`。`KanbanProps` 与 `KanbanSwimlane` 保留。
- **DataTableWithToolbar 业务回调收敛**：移除组件顶层 `onSearchChange`、`onSearch`、`onFiltersChange`、`onBulkAction`，业务回调统一从 `toolbar` 配置发出——React 使用 `toolbar.onSearchChange` / `toolbar.onSearch` / `toolbar.onFiltersChange` / `toolbar.onBulkAction`，Vue 继续使用 `@search-change` / `@search` / `@filters-change` / `@bulk-action` 事件。`onPageChange` / `onPageSizeChange` / `onSelectionChange` 等分页与表格回调仍为组件顶层 API。
- **Charts 类型拆分与重复别名删除**：`chart.ts` 拆分为 `chart-core`、`chart-cartesian`、`chart-radial`、`chart-visualization` 分组类型，根入口仍继续导出所有 chart 类型；删除重复的 `AreaChartDatum` 与 `DonutChartDatum`，请分别改用 `LineChartDatum` 与 `PieChartDatum`。
- **ChartTooltip 可见性命名**：独立 `ChartTooltip` 的可见性 prop 从 `visible` 改为 `open`；高阶图表组件继续使用 `showTooltip` 控制内置 tooltip。
- **core NumberKeyboard 受控值命名**：`NumberKeyboardProps` 删除 Vue 专属的 `modelValue` core prop，跨框架 shared contract 统一为 `value` / `defaultValue`。React 继续使用 `value` / `defaultValue` / `onChange`；Vue 组件仍保留本地 `modelValue` / `update:modelValue` 作为默认 `v-model` 入口。
- **ImagePreview / ImageViewer viewer 合约收敛**：core 新增 `ImageViewerBaseProps` 作为 `locale`、`images`、`open`、`currentIndex`、`maskClosable` 的共享 viewer contract；`ImagePreviewProps` 与 `ImageViewerProps` 继续作为两个 public surface 保留，不重新引入 `visible`、`defaultIndex` 或 `onIndexChange`。

### Added

- **Viewport positioning contracts**：BackTop 新增 `position` / `placement` / `offset`，FloatButton 新增 `floating` / `placement` / `offset`，并公开 `BackTopPosition`、`ViewportPlacement`、`ViewportOffset`、`getViewportOffsetStyle` 与相关 viewport/floating class helpers，用于统一 fixed/sticky 视口定位。
- **Notification actions**：通知命令式 API 支持内联 actions；core 新增 `NotificationAction` / `NotificationActionContext` 与 action button class helpers，action 点击可通过 `closeOnClick` 或 callback context 的 `close()` 关闭对应 toast。
- **Select labels and locale helpers**：Select 新增 `labels` / `locale` 支持，core 新增 `TigerLocaleSelect`、`DEFAULT_SELECT_LABELS`、`ZH_CN_SELECT_LABELS` 与 `getSelectLabels`，空态和选择完成按钮文案可继续从组件 locale / ConfigProvider locale 回退。
- **Picker and selector helper contracts**：core 新增 `DATEPICKER_LOCALES`、`getDatePickerLocalePreset`、`getDatePickerLabelsFromLocale` 与 `CascaderSearchConfig`，运行时字符串查找 DatePicker locale 需显式走 registry，Cascader 搜索配置使用具名 public contract。
- **ImagePreview touch gestures**：ImagePreview 新增 `touchSwipeable` 与 `touchSwipeThreshold`，用于移动端滑动切换预览图片。

### Infrastructure

- `publish:check` 纳入 `@expcat/tigercat-mcp`：与其余四包一同参与 pack、tarball 无 CJS 产物校验与 clean install，并新增导出、bin `--help` 与版本一致性 smoke；MCP 服务器包不参与组件库专属的 tree-shaking / 体积断言。
- `scripts/sync-version.mjs` 不再写入旧版 Roadmap 发布表格字段，避免当前 Rxx 路线图结构下的版本同步脚本在最后一步失败。
- core / React / Vue 构建统一为 ESM-only，不再生成 CJS 产物；core package exports 移除 `require` 条件和 `.cjs` 目标。
- 发布体积随之约减半（相比 v1.5.0，gzip 压缩包与解包体积、文件数均下降约 50%）：

  | 包                       | v1.5.0（gzip / 解包 / 文件） | v2.0.0（gzip / 解包 / 文件） |
  | ------------------------ | ---------------------------- | ---------------------------- |
  | `@expcat/tigercat-core`  | 766 kB / 3.61 MB / 155       | 380 kB / 1.84 MB / 83        |
  | `@expcat/tigercat-react` | 503 kB / 2.44 MB / 869       | 259 kB / 1.22 MB / 440       |
  | `@expcat/tigercat-vue`   | 622 kB / 3.76 MB / 863       | 316 kB / 1.89 MB / 436       |
  | `@expcat/tigercat-cli`   | 16 kB / 60 kB / 5            | 15 kB / 60 kB / 5            |

- React / Vue package exports 移除 `./*` 通配入口，改为由 `scripts/lib/public-components.mjs` 事实源生成的 148 个 PascalCase 显式组件子路径；`exports:check` 与 `release:check` 会阻止清单漂移。
- React / Vue package `sideEffects` 收敛为 `false`，不再用 `dist/chunk-*` 或 `dist/components/*` 全量副作用兜底；`MessageContainer` 与 `NotificationContainer` 拆为独立纯容器入口，命令式 `Message` / `notification` 单例挂载逻辑保留在对应 imperative 入口中。
- `api:validate` 会直接阻止 core / React / Vue 公开源码重新引入 `@deprecated`，v2 不再新增过渡废弃层。
- `api:validate` 会阻止 Feedback 示例与 React hook source 重新引入 overlay `visible` / `defaultVisible` / `onVisibleChange` 用法，Feedback 当前示例统一使用 `open` 命名。
- `api:validate` 会阻止 Vue Checkbox / Radio / Switch 及对应 Vue examples 回退到旧 `checked` / `defaultChecked` / `update:checked` / `v-model:checked` 受控模型。
- `api:validate` 会阻止 Form composite selectors 回退到已删除的尺寸别名、DatePicker / TimePicker 旧模型别名、旧搜索 props/events 或重复空态命名。
- `api:validate` 会阻止 Navigation 子组件 subpath 重新指向独立 shim、React Tabs / ScrollSpy 回退到 `onChange`，或 React Menu 回退到旧 `onSearch`。
- `api:validate` 会阻止 Data/Table stack 回退到 VirtualTable 旧数据/选择 props、Table `autoVirtualThreshold` 或重复 `GenericTable*` public interfaces。
- `api:validate` 会阻止 Kanban 重新导出 `KanbanCard` / `KanbanColumn` / `KanbanCardMoveEvent` / `KanbanColumnMoveEvent` 别名，以及 DataTableWithToolbar 重新引入顶层 `onSearchChange` / `onSearch` / `onFiltersChange` / `onBulkAction` 业务回调。
- core composite 巨型类型文件 `composite.ts` 按组件拆分为 `chat.ts`、`activity-feed.ts`、`comment-thread.ts`、`notification-center.ts`、`table-toolbar.ts`、`form-wizard.ts`、`task-board.ts`，`composite.ts` 改为薄 barrel；公共类型导出经 `@expcat/tigercat-core` 根入口保持不变。
- `api:validate` 会阻止 Charts 回退到重复 datum aliases 或独立 `ChartTooltip visible` prop；generated chart references 由拆分后的类型文件重新生成。
- `api:validate` 会阻止 Advanced/media 回退到 core `NumberKeyboardProps.modelValue`、viewer `visible` / `defaultIndex` / `onIndexChange` / `update:index` 旧命名；`browser-only-guards` 覆盖 RichTextEditor 内置 engine 在 Node/SSR 下对 `document.execCommand` / `window.prompt` 的 no-op 行为。
- `tokens:build` / `tokens:check` 的生成面收敛为 canonical token 输出，移除 legacy CSS 变量和 token alias API 生成。
- `release:check` 和 `publish:check` 增加 ESM-only 断言，发布 smoke 使用临时安装目录中的 bare ESM import 验证包入口，并阻止 `.cjs` 文件混入 tarball 或安装产物。
- `release:check` 会阻止 React / Vue 恢复宽泛 sideEffects 声明；`publish:check` 会对安装后的 React / Vue root Button named import 和 Button 子路径 import 做 bundler smoke，确保普通 Button bundle 不拉入 Message / notification 命令式挂载代码。
- `publish:check` 的 Button 子路径 smoke 增加 charts、editors 和全量 locale barrel 隔离断言，并将 React / Vue Button 子路径 bundle 上限固定为 6 kB / 8 kB；`quality:release` 现在包含 `publish:check`，发布 workflow 在现有触发面内改为执行完整 release gate。
- i18n 默认路径更利于裁剪：`defineText` 不再导入内置 locale，DatePicker 默认 helper 不再导入全量 DatePicker locale；新增 `@expcat/tigercat-core/datepicker-locales/registry` 作为显式 opt-in 的运行时字符串查表入口，`publish:check` 会防止默认 DatePicker 子路径和 `defineText` bundle 回退到全量 locale。

## v2.0.0-rc.2

v2.0.0 rc.2 验证 rc.1 之后的 MCP package 与 LLM reference routing 更新，并同步当前依赖目录。

### Features

- **Tigercat MCP package**：新增 `@expcat/tigercat-mcp` 本地 MCP 服务，用于将 LLM 查询路由到 Tigercat skill references，并提供组件元数据、组件分类、参考文档路径和诊断信息。
- **组件元数据与诊断增强**：扩展 public component facts / Context7 生成内容，MCP 查询可返回更完整的组件匹配、建议 reference 和缺失配置诊断。

### Fixed

- **响应式图表与 VirtualTable**：React/Vue Bar、Line、Area、Scatter 的响应式外层不再保留固有宽度；VirtualTable 兑现既有 `TableColumn.render` / `renderHeader` 契约，并保持 React `renderCell` 优先级。
- **React Table 测量稳定性**：普通表格不再安装无用的 ResizeObserver；只在固定列、可锁列或虚拟表真正需要几何数据时观察，减少多 Table 页面冷启动时的并发状态更新。
- **Upload 与裁剪资源生命周期**：本地文件预览 URL 在替换、移除和卸载时正确撤销；CropUpload/ImageCropper 只在图像与容器尺寸为正且有限时计算裁剪几何。
- **复合组件视觉一致性**：ActivityFeed、NotificationCenter 与 CommentThread 的共享视觉 recipe 收敛为包内实现，React/Vue 使用相同 token 与 reduced-motion 规则，不增加 public API。
- **Example 体验收口**：React/Vue 示例补齐关键操作状态、移动端说明和窄屏布局，避免演示操作无可见反馈。

### Quality and release preparation

- 本地测试入口去重并清理重复断言；当前 canonical suite 为 383 files / 6,840 tests，public API baseline、generated Skill references 与 package exports 保持零漂移。
- 删除跨系统不稳定的 Playwright 图片对比 spec 和全部 PNG 基线；保留 Chromium、Firefox、WebKit 与移动 Chromium 的功能 E2E。
- 删除 CI、E2E、benchmark 与 security audit 的 Actions workflow；发布前验证统一在本地完成，Actions 只保留 tag、npm publish 与 Pages 部署流程。
- `docs/` 收敛为当前 `ROADMAP.md` 与用户需要的 `MIGRATION.md`；完成日志、临时 Example backlog 与重复 API 审计文档不再长期维护。

### Infrastructure

- root 与 `@expcat/tigercat-core`、`@expcat/tigercat-react`、`@expcat/tigercat-vue`、`@expcat/tigercat-cli`、`@expcat/tigercat-mcp` 统一为 `2.0.0-rc.2`。
- 同步 core / React / Vue 运行时 `version` 导出、CLI `CLI_VERSION`、CLI 模板中的 Tigercat 依赖范围，以及示例首页展示版本。
- 更新 workspace catalog / lockfile 中的依赖版本，并将 MCP 包纳入 release readiness 的 fixed-version 检查。
- `React Table subpath` size 预算 40 kB → 41 kB，以覆盖 rc.1 后依赖 / 构建面更新后的稳定 gzip 体积（实测 40.52 kB）。
- `publish:check` 的 clean npm install 不再使用 `--prefer-offline`，避免本机旧 npm metadata 将当前 registry 已存在的 catalog 版本误判为 ETARGET。
- 本次 rc 无新增破坏性变更；迁移路径沿用当前 v2.0.0 条目。

## v2.0.0-rc.1

v2.0.0 rc.1 冻结当前 v2.0.0 发布面，收敛 Pagination 样式与页容量变更事件语义，并记录候选版本相对 preview.6 的 core helper 清理。

### Breaking Changes

- **移除 simple pagination 样式 helpers**：core 根入口不再导出 `getSimplePaginationContainerClasses`、`getSimplePaginationTotalClasses`、`getSimplePaginationControlsClasses`、`getSimplePaginationSelectClasses`、`getSimplePaginationButtonClasses`、`getSimplePaginationPageIndicatorClasses` 与 `getSimplePaginationButtonsWrapperClasses`。Table/List 内置分页已统一复用 Pagination；自定义分页应直接使用 React/Vue `Pagination`，或改用仍公开的通用 pagination 样式 helpers。

### Fixed

- **Pagination 激活态样式**：页码按钮激活态统一由 core 样式 helper 生成，React / Vue 不再各自拼接重复状态类。
- **Pagination 页容量事件**：变更 `pageSize` 时只触发 React `onPageSizeChange` / Vue `page-size-change`，并携带调整后的页码；即使当前页因总页数减少而被收敛，也不再额外触发页面导航 `onChange` / `change`。

### Infrastructure

- root 与 `@expcat/tigercat-core`、`@expcat/tigercat-react`、`@expcat/tigercat-vue`、`@expcat/tigercat-cli` 统一为 `2.0.0-rc.1`，并同步运行时版本、CLI 与示例首页元数据。
- 迁移和破坏性变更已同步到 `docs/MIGRATION.md`；RC 阶段不再引入未明确记录的 breaking public API。

## v2.0.0-preview.6

v2.0.0 preview 6 延续 v2.0.0 预览发布面，新增 DataExport 数据导出组件，并增强 Table / List 分页交互。

### Features

- **DataExport 数据导出组件**：Vue / React 新增 `DataExport` 组件（Data 分类，子路径 `@expcat/tigercat-react/DataExport` / `@expcat/tigercat-vue/DataExport`），支持将表格数据导出为 XLSX 或 Markdown。`columns` 复用 `TableColumn`，Table / DataTableWithToolbar 的列配置可直接透传；`formats` 单一格式渲染普通按钮、多格式渲染下拉菜单（默认 `['xlsx', 'markdown']`），另支持 `fileName`、`sheetName`、`cellFormatter`、`disabled`。序列化实现位于 core 新增子路径 `@expcat/tigercat-core/utils/data-export`，组件按需 lazy import，不使用导出功能时不进入 bundle。导出按钮文案随 locale（zh-CN / en-US）同步新增。
- **Table / List 分页增强**：`PaginationConfig` 与 `ListPaginationConfig` 新增 `simple?: boolean`（强制简洁模式：上一页/下一页 + 页码指示，默认 ≤3 页自动简洁、>3 页显示页码按钮）与 `showQuickJumper?: boolean`（快速跳页输入框，默认 >3 页自动出现）；`pageIndicatorText?: (current, totalPages) => string` 可自定义简洁模式页码指示文案（缺省 `{current} / {totalPages}`）。同时改进分页可访问性。

### Infrastructure

- root 与 `@expcat/tigercat-core`、`@expcat/tigercat-react`、`@expcat/tigercat-vue`、`@expcat/tigercat-cli` 统一为 `2.0.0-preview.6`。
- 同步 core / React / Vue 运行时 `version` 导出、CLI `CLI_VERSION`、CLI 模板中的 Tigercat 依赖范围，以及示例首页展示版本。
- 公开组件数 148 → 149（新增 DataExport），README 与示例首页统计同步更新。
- 迁移和破坏性变更内容沿用当前 v2.0.0 预览阶段条目；正式 v2.0.0 发布前继续在 `docs/MIGRATION.md` 与本文件集中更新。

## v2.0.0-preview.5

v2.0.0 preview 5 延续 v2.0.0 预览发布面，新增 Table / List 远程（服务端）分页模式。

### Features

- **Table / List 远程分页 `pagination.remote`**：`PaginationConfig` 与 `ListPaginationConfig` 新增 `remote?: boolean`（默认 `false`，完全向后兼容）。`remote: true` 语义：`dataSource` 即当前页数据，组件跳过内部切片原样渲染，总页数与 `showTotal` 范围文案全部由 `pagination.total` 计算；`current` / `pageSize` 仍为受控属性，`page-change` / `page-size-change` 事件行为不变，业务侧收到事件后按新页码重新请求。Vue / React 两端 Table 与 List 同步支持；`DataTableWithToolbar` 原样透传 `pagination`，无需额外配置。注意：remote 模式下组件内置排序/筛选仅作用于当前页数据，排序/筛选应由服务端完成。

### Infrastructure

- root 与 `@expcat/tigercat-core`、`@expcat/tigercat-react`、`@expcat/tigercat-vue`、`@expcat/tigercat-cli` 统一为 `2.0.0-preview.5`。
- 同步 core / React / Vue 运行时 `version` 导出、CLI `CLI_VERSION`、CLI 模板中的 Tigercat 依赖范围，以及示例首页展示版本。
- 迁移和破坏性变更内容沿用当前 v2.0.0 预览阶段条目；正式 v2.0.0 发布前继续在 `docs/MIGRATION.md` 与本文件集中更新。

## v2.0.0-preview.4

v2.0.0 preview 4 延续 v2.0.0 预览发布面，合入 Icon 组件 `icon` 属性与可 tree-shake 的扩展图标集。

### Features

- **Icon `icon` 属性**：Vue / React `Icon` 组件新增 `icon` 属性，接受 `IconDefinition`（viewBox + path 数据 + stroke/fill 模式），可将自定义图标（如品牌 logo）定义为常量复用，无需全局注册。优先级：自定义 SVG children > `icon` > `name`。
- **core 扩展图标集**：新增约 60 个 Heroicons outline 风格扩展图标（排序、视图、操作、通信媒体、状态反馈、商务、数据技术、场景等），以独立 `IconDefinition` 常量从 `@expcat/tigercat-core` 导出（如 `rocketIcon`、`sortAscendingIcon`），配合 `icon` 属性使用。常量带 `/*#__PURE__*/` 标注且包声明 `sideEffects: false`，未使用的图标可被 bundler tree-shake，不进入组件包体积；`iconRegistry` / `IconName` 保持原集合不变。`extendedIcons`（`Record<ExtendedIconName, IconDefinition>`）提供全量集合用于图标画廊等场景。

### Infrastructure

- root 与 `@expcat/tigercat-core`、`@expcat/tigercat-react`、`@expcat/tigercat-vue`、`@expcat/tigercat-cli` 统一为 `2.0.0-preview.4`。
- 同步 core / React / Vue 运行时 `version` 导出、CLI `CLI_VERSION`、CLI 模板中的 Tigercat 依赖范围，以及示例首页展示版本。
- `Core (full)` size 预算 118 kB → 125 kB（core 全量入口包含全部扩展图标定义；组件子路径与按需引入体积不受影响，仍由原有预算约束）。
- 迁移和破坏性变更内容沿用当前 v2.0.0 预览阶段条目；正式 v2.0.0 发布前继续在 `docs/MIGRATION.md` 与本文件集中更新。

## v2.0.0-preview.3

v2.0.0 preview 3 延续 v2.0.0 预览发布面，在 preview.2 之后合入 DatePicker locale 文案回退修复，以及 release 门禁维护更新。

### Bug Fixes

- **core DatePicker i18n**：`getDatePickerLabelsFromLocale(locale, overrides)` 现以 en-US 文案为基线合并，locale preset 缺失的键回退到 en-US，而非产生 `undefined`。

### Infrastructure

- root 与 `@expcat/tigercat-core`、`@expcat/tigercat-react`、`@expcat/tigercat-vue`、`@expcat/tigercat-cli` 统一为 `2.0.0-preview.3`。
- 同步 core / React / Vue 运行时 `version` 导出、CLI `CLI_VERSION`、CLI 模板中的 Tigercat 依赖范围，以及示例首页展示版本。
- 移除 `FormItemContext` 未使用的 React 默认导入以通过 lint 门禁；将 `Core locale (zh-CN)` size 预算从 3 kB 提升至 4 kB 以容纳持续扩充的 i18n 文案。
- 迁移和破坏性变更内容沿用当前 v2.0.0 预览阶段条目；正式 v2.0.0 发布前继续在 `docs/MIGRATION.md` 与本文件集中更新。

## v2.0.0-preview.2

v2.0.0 preview 2 延续 v2.0.0 预览发布面，用于验证 preview.1 之后已合入的示例、测试和文档收口提交。

### Infrastructure

- root 与 `@expcat/tigercat-core`、`@expcat/tigercat-react`、`@expcat/tigercat-vue`、`@expcat/tigercat-cli` 统一为 `2.0.0-preview.2`。
- 同步 core / React / Vue 运行时 `version` 导出、CLI `CLI_VERSION`、CLI 模板中的 Tigercat 依赖范围，以及示例首页展示版本。
- 迁移和破坏性变更内容沿用当前 v2.0.0 预览阶段条目；正式 v2.0.0 发布前继续在 `docs/MIGRATION.md` 与本文件集中更新。

## v2.0.0-preview.1

v2.0.0 preview 1 对齐 v2.0.0 破坏性升级当前发布面，用于预览验证已完成的版本号、运行时 version 导出、ESM-only package surface、显式 component exports、tree-shaking 护栏、API 删除与文档 / 示例迁移收口。

### Infrastructure

- root 与 `@expcat/tigercat-core`、`@expcat/tigercat-react`、`@expcat/tigercat-vue`、`@expcat/tigercat-cli` 统一为 `2.0.0-preview.1`。
- 同步 core / React / Vue 运行时 `version` 导出、CLI `CLI_VERSION`、CLI 模板中的 Tigercat 依赖范围，以及示例首页展示版本。
- 迁移和破坏性变更内容沿用当前 v2.0.0 预览阶段条目；正式 v2.0.0 发布前继续在 `docs/MIGRATION.md` 与本文件集中更新。

## v1.5.0

本版本汇总 v1.4.0 记录之后截至 2026-06-28 的主分支变更，重点标出升级后使用者需要留意的属性、行为与迁移点。

### Upgrade Notes

- **开发/发布环境要求提高**：根工程 `packageManager` 更新为 `pnpm@11.9.0`，`engines` 更新为 Node `>=22.13.0`、pnpm `>=11.9.0`。本地开发、示例构建和发布检查请先升级工具链。
- **Result 工具函数迁移建议**：`getResultHttpLabel(status)` 标记为弃用；新代码请改用 `isHttpResultStatus(status)` 判断 HTTP 状态，再按需直接使用原始 `status`。旧函数仍保留，现有导入不会立即失效。
- **Message 类型导出修正**：React `MessageProps` / Vue `VueMessageProps` 现在表示命令式 Message API 接受的 `MessageOptions`；容器组件 props 保持为单独的 `MessageContainerProps` / `VueMessageContainerProps`。如果业务侧曾把容器 props 当作全局 `message.*()` 配置类型使用，请改用新的容器 props 名称。

### Added

- **Locale 命名空间继续扩展**：`TigerLocale` 新增 `empty`、`tour`、`calendar`、`fileManager`、`imageViewer`、`imageEditor`、`status`、`qrcode`、`timeline` 等文案段，并补齐 en-US / zh-CN 及 13 个 locale preset 中的相关默认文案。新增 core helpers / 常量包括 `getTourLabels`、`getCalendarLabels`、`getFileManagerLabels`、`getImageViewerLabels`、`getImageEditorLabels`、`getStatusLabels`、`DEFAULT_*_LABELS` 与 `ZH_CN_*_LABELS`。
- **更多组件支持 `locale` 覆盖**：`AutoComplete`、`Badge`、`Calendar`、`CropUpload` / `ImageCropper`、`Empty`、`FileManager`、`ImageAnnotation`、`ImagePreview`、`ImageViewer`、`Loading`、`Tag` 等双端组件新增可选 `locale` prop，解析顺序为显式 prop / 组件 locale / ConfigProvider locale / 英文 fallback。
- **Calendar 受控能力补齐**：React `Calendar` 新增 `value`、`onChange`、`onPanelChange` 与 `locale`；Vue 侧对应行为通过既有 emits / `v-model` 对齐。
- **DataTableWithToolbar 工具栏能力补齐**：新增/公开 `onSearchChange`、`onSearch`、`onFiltersChange`、`onBulkAction`、`selectedKeys`、`tableClassName` 等属性，并把 toolbar 回调、搜索、筛选、批量操作和表格 class 传递纳入公开契约。
- **FileManager 受控与拖拽回调补齐**：新增 `onCurrentPathChange`、`onNavigate`、`onOpen`、`onSelect`、`onSelectedKeysChange`、`onSearchTextChange`、`onReorder` 等回调，支持选择、路径、搜索与重排状态外置。
- **VirtualTable 横向虚拟化与行定制**：新增 `width`、`virtualizeColumns`、`rowClassName`，core 新增 `calculateVirtualColumnRange` / `TableVirtualWindow` 等工具，用于大列数表格的横向窗口化渲染。
- **图表与编辑器能力补齐**：`GaugeChart` 新增 `tooltipFormatter`；`RichTextEditor` 的 `mode` 现在传入底层 engine；`CodeEditor` 新增 active-line 相关 core class/helper；图表 tooltip、downsample、Donut 入场动画等 core helper 纳入公开导出。
- **主题与 token 检查能力**：core 新增 `defaultThemeLightColors` / `defaultThemeDarkColors`、`THEME_CONFIG_CSS_VARS`、`themeConfigToCssVars`，Tailwind 默认主题变量改由默认主题色派生；新增 `pnpm tokens:check` 检查生成产物是否过期。

### Changed

- **DatePicker 文案来源收敛**：DatePicker labels 统一以 `datepicker-locales/*` preset 作为来源，`getDatePickerLabels(string)` 支持内置 13 个 locale id，未知 locale 自动回退 `en-US`。
- **公开但此前未完整生效的 props 落地**：Select、Table、VirtualTable、VirtualList、Kanban、RichTextEditor、图表、FileManager、Transfer、AutoComplete、Slider、Splitter、CodeEditor、ChatWindow、CropUpload、Cascader、FloatButton、Steps、Tabs、Calendar、InputNumber、CommentThread、DataTableWithToolbar 等组件完成“已声明/已透传但运行时未完全承接”的属性实现与双端对齐。
- **可访问性与键盘交互收敛**：Table / VirtualTable 行选择、展开行、筛选/导出控件、Tabs 关闭按钮、Rate、Segmented、Resizable、ImageAnnotation、Calendar、ChartLegend 等补齐 ARIA、键盘激活或可访问名称；折叠/交互场景更接近真实控件语义。
- **InputGroup 尺寸继承补齐**：React / Vue `InputNumber` 现在会继承 `InputGroup` size；Vue `InputNumber` 同时补齐 `defaultValue` 与 `className`。
- **质量脚本收敛**：`quality:ssr` 改走 `scripts/check-ssr-examples.mjs`，新增 `e2e` / `e2e:smoke` 脚本；CLI / 发布 / 校验脚本复用 `scripts/utils/files.mjs`、`scripts/utils/strings.mjs` 与 CLI `utils/exec.ts`。

### Fixed

- 修复 **MarkdownEditor** 空预览态把 `placeholder` 直接写入 `innerHTML` 的 XSS 风险：空态占位文案现在作为文本节点渲染，非空预览仍经 `sanitizeHtml`。
- 修复 **Message** 多位置渲染与类型契约：全局消息按 `top` / `top-left` / `top-right` / `bottom` / `bottom-left` / `bottom-right` 分组渲染，导出的 API options 类型不再与容器 props 混淆。
- 修复 **BackTop** 默认 `target` 在 SSR / 非浏览器环境直接访问 `window` 的问题。
- 修复 **Modal** 关闭回调顺序，避免受控关闭、确认、取消路径中 `onClose` / `onOpenChange` 语义混乱或重复触发。
- 修复 **TimePicker** 在存在秒值与 `minTime` / `maxTime` 时的禁用判断，秒列现在参与范围校验。
- 修复 **Form** 动态字段、reset、undo/redo 等路径中的内部值同步问题，减少受控 model 与内部 ref 脱节。
- 修复 **Vue** Anchor / AvatarGroup / Breadcrumb / Dropdown / DatePicker 等组件在响应式上下文、快捷日期和事件透传上的边缘问题。

### Infrastructure

- 依赖与工具链更新：Playwright、ESLint、Vitest、happy-dom、jiti、Prettier 等开发依赖升级；workspace 从 pnpm 10 迁移到 pnpm 11。
- API 基线生成与 release readiness 校验继续收敛，`api-reports/public-api-baseline.json` 纳入新增 locale/helper/props 契约，`skills/tigercat/references` 同步刷新到新的组件属性说明。
- Roadmap 文档从扫描日志整理为执行队列，历史 `docs/ROADMAP_CHECK.md` 内容已合并进 `docs/ROADMAP.md` 后删除。

## v1.4.0

本版本包含新增组件、表格列显隐、i18n 扩展、跨端逻辑收敛、发布门禁强化，以及需要迁移的 Breaking changes。迁移路径集中于 [迁移指南](docs/MIGRATION.md)。

### Added

- 新增 **MarkdownEditor** 高级组件：支持 Markdown 编辑、编辑/分屏/预览模式、内置工具栏、快捷键、预览渲染与自定义 renderer 扩展点，提供 Vue/React 双端实现、示例与测试。
- **Table 列显隐控制**：新增 `hiddenColumnKeys`（受控）/ `defaultHiddenColumnKeys`（非受控），React 提供 `onHiddenColumnKeysChange`，Vue 支持 `v-model:hidden-column-keys` 与 `hidden-column-keys-change` 事件；`TableColumn` 新增 `hideable`（默认 `true`，`false` 时列设置面板中不可隐藏）。固定列偏移、卡片字段、导出与列拖拽只作用于可见列，隐藏列上已生效的筛选仍继续过滤数据。**DataTableWithToolbar** 工具栏新增列设置入口：`toolbar.showColumnSettings` 开启内置 Popover + Checkbox 面板，`toolbar.columnSettings.lockedColumnKeys` 可锁定不可隐藏列，标题支持 `toolbar.columnSettings.title` 与 locale（`table.columnSettingsText` / `columnSettingsAriaLabel`，13 语言预设已补齐）。core 新增 `filterHiddenColumns` 工具与 `FLOATING_OVERLAY_Z_INDEX`（1000）常量。
- **i18n 本地化扩展**：未配置 ConfigProvider 时英文渲染一律不变，无需逐实例传文案。
  - **Form** 内置校验消息本地化——新增 core `TigerLocaleFormValidation`、`getFormValidationLabels` 与 `DEFAULT_FORM_VALIDATION_LABELS` / `ZH_CN_FORM_VALIDATION_LABELS`，`TigerLocale` 新增 `formValidation` 段；双端 `Form` 新增可选 `locale` prop 并接入 ConfigProvider locale，`<ConfigProvider :locale="zhCN">` 下必填/类型/范围等内置报错自动中文，单条规则 `message` 仍为最高优先级；`validateRule` / `validateField` / `validateForm` / `validateFormFields` 新增可选 `messages` 末参（向后兼容）。
  - **内置文案接入 ConfigProvider locale**——`TigerLocaleCommon` 新增 `searchPlaceholder` / `clearText` / `noMoreText`（en-US / zh-CN 及多语言预设已补齐）。双端 `Select` / `Tree` / `TreeSelect` / `Transfer` / `Cascader` / `FileManager`（及 Vue `VirtualTable` / `QRCode` / `Timeline` / `Loading` / `ImageViewer` / `AutoComplete`）不再硬编码 `'Search...'` / `'Loading...'` / `'Close'` / `'Clear'`，改读 `mergeTigerLocale(ConfigProvider locale, props.locale)` 并新增可选 `locale` prop 作最高优先级覆盖。
  - **空态 / 加载 / 清除 / 终态默认文案回退 locale**——双端 `List` / `Tree` / `TreeSelect` / `Transfer` / `VirtualTable`（`emptyText` / `notFoundText`）、`InfiniteScroll`（`loadingText` / `endText` → `common.noMoreText`）、`Signature`（`clearText`）、`Spotlight`（`placeholder` / `emptyText`）、`Cascader`（`notFoundText`）、`Tour`（`nextText` / `prevText` / `finishText` → `formWizard`）、`NumberKeyboard`（`confirmText` → `common.okText`）、`Select`（`noOptionsText` / `noDataText` → `common.emptyText`）、`FileManager`（`emptyText` → `common.emptyText`）与 React `Loading`（aria 回退 → `common.loadingText`）的英文默认值改为「未传时回退 `mergeTigerLocale(...)` 的 `common.*` / `formWizard.*`」，显式 prop 仍为最高优先级；`List` / `InfiniteScroll` / `Signature` / `Spotlight` / `Tour` / `NumberKeyboard`（含 React `VirtualTable`）新增可选 `locale` prop。同时修复 Vue `Cascader` 空态此前直接渲染 `notFoundText`、未接 locale 的漏改（React 端早已正确）。
- **core 工具新增**：`date-utils` 新增不可变日期算术 `addDays` / `addMonths` / `addYears`（`addMonths` / `addYears` 按目标月长度裁剪日期，如 1 月 31 日 +1 月 → 2 月 28/29 日）；新增命令式实例 id 计数器工厂 `createInstanceCounter`（`imperative-api`，每实例从 1 起单调自增、互相隔离）与 InputNumber 显示/解析工具 `formatInputNumberDisplay` / `parseInputNumberValue`（`input-number-utils`，`formatter` / `precision` / `parser` 以参数注入），供双端复用。
- React **Signature** 新增 `onClear` 回调：清除（工具栏按钮或 ref `clear()`）时触发，与 Vue 端 `clear` 事件对齐。

### Changed

- **跨端纯逻辑下沉 core（行为不变）**：公共组件 API、props 与 a11y 键盘行为均不变。
  - **DatePicker** 移除各自实现的 `addDays`、手写月/年步进 wraparound，改用 `date-utils` 的 `addDays` / `addMonths`。
  - **键盘导航**——core 新增 `getTreeKeyboardAction` / `getFirstVisibleChildKey`（`tree-utils`）、`getCyclicIndex`（`picker-utils`）、`focusTimePickerOption` / `TimePickerFocusUnit` / `TimePickerFocusAction`（`timepicker-utils`）、`getMenuNavigationKeys`（`menu-utils`）；双端 **Tree**（方向键/Home/End 走查与展开收起/聚焦父子/选择/勾选）、**Mentions**（环绕列表导航）、**TimePicker**（列内 roving 焦点）、**Menu**（方向键映射）改调同一份 core 实现，消除两端内联重复。
  - **命令式 API 与 InputNumber**——**Message** / **Notification** 的实例自增 id 计数器（原各自内联，双端共 4 份）改用 `createInstanceCounter()`；**InputNumber** 的显示格式化与字符串解析改调 `formatInputNumberDisplay` / `parseInputNumberValue`。core 保留 `createInstanceIdGenerator` / `parseInputNumberInput` 兼容别名。
- **SSR 守卫统一（行为不变）**：浏览器端渲染不变，统一改用 core `isBrowser()`。
  - core 端——`a11y-utils`（`createFocusTrap` / `announceToScreenReader` / live-region）/ `anchor-utils` / `chart-export-utils` / `table-export-utils` / `focus-utils` / `image-utils` 中的浏览器端命令式助手统一加 `isBrowser()` 非浏览器早退、稳定 fallback 或明确 browser-only 错误，新增 `tests/core/browser-only-guards.spec.ts` 在 Node 环境回归；`rich-text-editor-utils` 为纯函数、无运行时 DOM 副作用，保持原样。
  - Vue 端——`ConfigProvider` / `Signature` / `ImageAnnotation` 的内联 `typeof window/document === 'undefined'` 改用 core `isBrowser()`（`ImageAnnotation` 保留 `window.Image` 特性检测）。
  - React 端——**ImagePreview** 门户挂载改用 `utils/overlay` 的 `renderBodyPortal`（内含 `isBrowser()` 守卫）替代直接 `createPortal(…, document.body)`，与 Tour / FloatButton / ChartTooltip 一致；测试基建 `tests/setup.ts` 的 `matchMedia` mock 加 `typeof window` 守卫，使 SSR spec 可共用同一 setup。
- **React 受控/非受控样板收敛**：升级版 `useControlledState`（合并 `onChange`、稳定 setter、支持 updater 形式）接入 `Checkbox` / `Input` / `InputNumber` / `Radio` / `RadioGroup` / `CheckboxGroup` / `Textarea` / `MarkdownEditor` / `RichTextEditor` / `Upload` / `Spotlight`，移除各组件手写受控样板；新增 hook 单测覆盖受控 / 非受控 / updater / extra-args / 稳定 setter identity。`ScrollSpy` 与 `NumberKeyboard` 不属纯样板，暂不迁移。组件公共 API 与行为不变。
- **React 单文件巨石按 `Table/` 子模块范式拆分（行为不变）**：**Select** / **DatePicker** / **TimePicker** / **Menu** / **Tree** 各保留瘦 wrapper（公共导出与 props 类型不变），状态、渲染、图标、类型和上下文逻辑拆入子模块。框架无关纯逻辑继续调 core，无新增抽取；**DatePicker** / **TimePicker** 的内部受控值接入 `useControlledState`。公共 API、props、渲染 / a11y 行为及 `api-reports` 基线快照不变。
- **TimePicker / Upload 文案收敛与深度 i18n**：默认文案表收敛到 `locale-utils` 单一来源（新增 `DEFAULT_TIME_PICKER_LABELS` / `ZH_CN_TIME_PICKER_LABELS` / `DEFAULT_UPLOAD_LABELS` / `ZH_CN_UPLOAD_LABELS`），消除标签分散；TimePicker 标签并入 `TigerLocale`（新增 `timePicker` 区块），双端 TimePicker 接入 ConfigProvider locale 且保留字符串 locale 兼容；en-US / zh-CN locale pack 补 `upload` + `timePicker` 区块。公共 `getTimePickerLabels` / `getUploadLabels` 签名不变。
- **杂项收敛（行为不变）**：
  - `shouldLoadMore` 撤销 `@deprecated`——它是 InfiniteScroll 在 IntersectionObserver 不可用时的有意滚动回退路径，并非待移除 API。
  - core 内部 `src/theme/` 重命名为 `src/theme-runtime/`，与命名预设主题目录 `src/themes/`（预设 + `ThemeManager` + modern token）区分；`THEME_CSS_VARS` / `setThemeColors` / `getThemeColor` 及各 `*Classes` 仍经主入口 `@expcat/tigercat-core` 导出，公共 API 不变。
  - 收窄双端组件中冗余 / 脆弱的非空断言（`!`）：`Image` / `QRCode` / `Mentions` / `Alert` 去除带默认值 prop 的断言，`Tree` / `CommentThread` / `Menu` 守卫分支内改用局部 const 收窄 `node.children`。
  - **CLI** 参数校验更严格、反馈更可预测：`tigercat create` 对非法 npm 包名（含大写 / 空格 / 非法字符）直接报错退出并给出建议名；`create` / `playground` 对非法 `--template` 立即失败并列出可选值；`add` 对显式非法 `--framework` 立即失败；非空目录确认文案改为「Overwrite conflicting template files? (other files are kept)」；新增内部工具 `cli/src/utils/validate.ts`。
  - **CLI** `tigercat doctor` 诊断更深：`Version compatibility matrix` 升级为对已检测 framework 的 peer 主版本实际校验（Vue `^3`、React 与 react-dom `^19`，过旧即失败）；新增 `Core exports` 检查，当 `@expcat/tigercat-core` 已安装且可解析时校验其 `exports` 暴露 `.` / `./tailwind` / `./tailwind/modern` / `./tokens.css` / `./figma-variables.json`（未安装 / 不可解析则跳过）。

### Breaking Changes

- **React hook**：公共 hook `useControlledState` 升级为回调透传版——返回值由 `[value, setValue, isControlled]` 收敛为 `[value, setValue]`，新增可选第三参 `onChange`；`setValue(next, ...args)` 在非受控时写内部 state 并在两种模式下始终调用 `onChange?.(next, ...args)`，受控模式不再写内部 state，且支持 updater 形式与稳定 identity。仅消费 `value` 与 setter 者无需改动；此前读取第三个返回值 `isControlled` 或手写受控样板者请见 [迁移指南](docs/MIGRATION.md)。
- **core**：移除废弃别名 `kanbanAddCardClasses`。自 v0.9.0 起它仅作为 `taskBoardAddCardClasses` 的向后兼容别名，现已删除；请改用 `taskBoardAddCardClasses`（详见 [迁移指南](docs/MIGRATION.md)）。
- **Dropdown**：菜单默认渲染到 `document.body`（React portal / Vue Teleport，zIndex 1000），解决表格固定列（sticky）遮挡与 overflow 容器裁剪；新增 `portal` prop（默认 `true`），`portal: false` 可恢复原位渲染的旧 DOM 结构。包装层新增 `data-tiger-dropdown-menu` 属性便于查询，依赖原 DOM 层级的样式选择器或测试需相应调整。
- **跨端 API 对称**：统一受控量 / 事件回调的双端命名（详见 [迁移指南](docs/MIGRATION.md)）。
  - **ImageViewer (React)**：`onIndexChange` 重命名为 `onCurrentIndexChange`，与受控 prop `currentIndex` 及 Vue `update:currentIndex` 对齐。
  - **CommentThread (Vue)**：展开事件由 `expand-change` 改为 `update:expandedKeys`（支持 `v-model:expanded-keys`），与受控 prop `expandedKeys` 及 React `onExpandedChange` 对齐。
  - **Spotlight (Vue)**：移除冗余的 `close` 事件，统一改用 `open-change`（`open-change(false)` 即关闭），与 React `onOpenChange` 对齐。

### Fixed

- 修复 React **Alert** 自动关闭时强制伪造 `MouseEvent` 的不安全类型转换：`onClose` 事件参数改为可选，自动关闭时不再传入伪造事件对象。
- 修复 React **Notification** 入场动画 `setTimeout` 缺少清理函数的问题，组件在动画前卸载不再触发对已卸载组件的状态更新。
- 修复 React **Splitter** 拖拽时分隔条高亮失效的问题：拖拽状态改用 state 追踪（与 Vue 端及 React Resizable 保持一致），按下分隔条即可正确显示拖拽高亮。
- 修复 **VirtualList** 固定高度列表在 `itemHeight` 为 0（或非正值）时可见范围计算产生 `Infinity` / `NaN` 的问题：`getFixedVirtualRange` 现对非正项高与空数据返回安全的空范围。
- 修复 **CLI** `tigercat generate test` / `generate doc-template` 在目标文件已存在时因 `logWarn` 未导入而抛 `ReferenceError` 崩溃的问题：现正确告警并跳过；同时将 CLI 源级 `tsc --noEmit` 类型检查纳入验证，避免仅靠 tsup 转译漏掉此类未定义引用。
- 修复 React 示例 `UseControlledStateDemo.tsx` 仍按旧 3-tuple 解构 `useControlledState` 导致 `pnpm example:build` 类型报错的问题：demo 与展示 snippet 改用新签名 `useControlledState(value, defaultValue, onChange)`，恢复 example 构建绿。

### Infrastructure

- **质量门禁体系**：新增分层门禁 `pnpm quality:quick` / `quality:size` / `quality:examples` / `quality:release`；新增 `pnpm release:check`（校验包版本、运行时 `version` 导出、公开 package exports、Changesets fixed group 与发布文档入口）；新增 SSR 门禁 `pnpm quality:ssr`（覆盖 Nuxt 与 Next.js 示例构建）并纳入 `quality:release`。接入测试覆盖率门禁——`vitest.config.ts` 新增 `coverage.thresholds`（lines 85 / statements 83 / functions 84 / branches 76，取实测基线略低值留漂移余量），`test:coverage` 改为 `vitest run --coverage`。覆盖率阈值（`test:coverage`）、公共 API 基线漂移（`api:baseline:check`）、references 漂移（`docs:api:check`）三道闸此前仅接 `ci.yml`，现一并纳入 `quality:release` 使本地发布链可达（与 CI 改回手动 `workflow_dispatch` 解耦），`release:check` 的必含步骤校验同步登记此三项固化为发布前红门禁。`ci.yml` 维持手动 `workflow_dispatch`（控 GitHub Actions 成本），`publish.yml` / `publish-on-tag.yml` 在发布前插入 `pnpm release:check`。
- **Tailwind v4 基线与体积预算**：新增 Tailwind v4-only 基线检查，覆盖 workspace catalog、CLI 模板版本、core peer dependency 与示例项目依赖入口。重设 size-limit 基线并扩展覆盖——随 MarkdownEditor、Table 列显隐与多组件 i18n 等新功能，full bundle 体积自然增长（已核对增量来自新功能源码而非依赖膨胀，运行时仅依赖 `@floating-ui/dom`），按实测上调三个主入口与 Button 子路径预算（Core 118 kB、Vue 284 kB、React 320 kB、Vue Button 22 kB、React Button 20 kB），并新增重组件子路径（Menu/DatePicker/Table/Tree/TimePicker 双端）与 core 子路径（`tailwind/modern`、`locales/zh-CN`、`icons/common`）的体积回归护栏。
- **API / references 漂移护栏**：新增公共 API 基线快照 `scripts/generate-api-baseline.mjs`（`pnpm api:baseline`）产出确定性的 `api-reports/public-api-baseline.json`（156 个 `*Props` 接口的 props / extends、core 导出名、双端公开组件与命名导出），CI 经「生成 + `git diff --exit-code api-reports`」捕捉删导出 / 删 prop / 改名 / 改 extends 等版本间回归——与 `validate-api.mjs`（当下双端一致性）层次互补。`validate-api.mjs` 新增「受控量双端对称（controlled-parity）」护栏：把 overlay 的 `open → update:open / onOpenChange` 规则推广为显式 parity 表（`currentIndex` / `expandedKeys` / `query` / `hiddenColumnKeys` …），校验 Vue `update:<prop>` 与 React `on<Prop>Change` 成对一致（可按条目以白名单登记有意非对称），读取主文件 + `<Comp>/` 子目录以兼容拆分组件。修复 skill references 漂移：`generate-api-docs.mjs` 的 `formatMarkdown` 改经 `prettier.resolveConfig` 加载仓库配置（`printWidth` 100），生成物即 prettier-clean 且幂等；漂移闸由仅校验 `shared/api-summary.md` 扩展为校验整个 `skills/tigercat/references` 目录；`references/cli.md` 命令表转义未转义的 `|`、`references/performance.md` 补运行时基准段。
- **依赖 / CVE 扫描**：`.github/workflows/security.yml`（周度 + 手动触发，`pnpm audit --audit-level=high`）。发布包运行时仅依赖 `@floating-ui/dom`，现存 high 级告警均来自 example/dev 工具链（Nuxt / Vite / Playwright 等，不随产物分发），故 audit 取报告式（`continue-on-error` + step summary），暴露告警集供人工分诊。`.github/dependabot.yml` 自动升级当前已停用（保留为 `.github/dependabot.yml.disabled`，控 Actions / PR 成本），故现阶段无自动补救机制，依赖升级走人工。
- **运行时基准工作流** `.github/workflows/bench.yml`（周度 + 手动触发，`pnpm bench --run --outputJson` 并上传结果 JSON 产物供人工对比）：刻意非 PR 门禁、无硬回归阈值（micro-bench 在共享 runner 抖动大，硬阈值易误红）。
- **包导出与产物清理**：收敛 `@expcat/tigercat-core` 导出——移除失效冗余的 `./types` / `./theme` 子路径导出（目标文件从未由 tsup 产出、内容已由主入口导出且无消费者），`module` 字段由不存在的 `./dist/index.mjs` 修正为实际 ESM 产物 `./dist/index.js`，`release:check` 必需导出清单同步更新。修正 `@expcat/tigercat-cli` 发布 `files`——移除不存在的 `templates` 目录（实际模板内联进 `dist/index.js`），发布包稳定提供 bin/root 入口。清理 Vue 包内 7 个未使用的内部 composable（`usePopup` / `useDateNavigation` / `useDateSelection` / `useTimeSelection` / `useTimePanelKeyboard` / `useSelectOptions` / `useSelectKeyboard`，约 1,529 LOC）及其 barrel——属死代码移除，公共 composable `useChartInteraction` / `useFormController` / `useDrag` 不受影响。
- **CLI 模板单一来源与文档职责边界**：workspace catalog 补 `@vitejs/plugin-react` / `@vue/tsconfig` / `vue-tsc`，example 项目对应依赖改用 `catalog:`，使 catalog 成为全部模板 toolchain 依赖的单一来源；`tests/core/cli.spec.ts` 扩展为「全部 13 个可 catalog 化的 `TEMPLATE_VERSIONS` ↔ catalog 对齐表」并新增 example `catalog:` 断言，把模板版本漂移变为红色测试（`tigercat` 版本仍由 `release:check` 守护）。新增 [迁移指南](docs/MIGRATION.md) 作为 Breaking change 与迁移路径集中入口；明确 Roadmap、CHANGELOG、脚本文档与 API 文档的职责边界，避免完成历史长期堆回 Roadmap。

## v1.2.0 — Breaking Changes

### Removed

- **ImagePreview**: 移除已废弃的 `visible` prop，请使用 `open`。
- **Image (Vue)**: 移除已废弃的 `preview-visible-change` 事件，请使用 `preview-open-change`。
- **Image (React)**: 移除已废弃的 `onPreviewVisibleChange` prop，请使用 `onPreviewOpenChange`。

## v1.0.0 — 正式发布 🎉

Tigercat 首个正式版本，标志着从实验阶段进入稳定阶段。从 v1.0.0 起遵循 SemVer 语义化版本：
patch — Bug 修复；minor — 新特性/新组件；major — 破坏性变更。

### 亮点

- **133+ 组件** — Vue 3 + React 双端完整实现
- **4619+ 测试** — 237 test files，覆盖单元/集成/a11y
- **WCAG 2.1 AA** — 全组件无障碍达标
- **8 语言国际化** — zh-CN/en-US/zh-TW/ja/ko/th/vi/id
- **5 套预设主题** — Default/Vibrant/Professional/Minimal/Natural + 暗色模式
- **纯 SVG 图表** — 12 种图表类型，零第三方依赖
- **CLI 脚手架** — `@expcat/tigercat-cli` 项目初始化/组件生成
- **E2E 浏览器测试** — Playwright 覆盖 Chrome/Firefox/Safari
- **Bundle Size 监控** — size-limit CI 集成，核心 < 100KB gzip
- **CI/CD 完善** — lint/build/test/size-limit/e2e 全自动化

### 自 v0.8.0 以来的变更

#### 视觉样式升级

- **圆角体系升级** — 控件级 `rounded-md→rounded-lg` (4px→8px)，容器级 `rounded-lg→rounded-xl` (8px→12px)，Modal `rounded-2xl`
- **交互动效优化** — 过渡时长 150ms→200ms，新增 `ease-out` 缓动，slide 动画距离缩短 (translate-y-4→2)
- **Focus Ring 柔化** — 聚焦环从硬色改为 `/40` 半透明，视觉更柔和
- **叠加层模糊** — Modal/Drawer 遮罩新增 `backdrop-blur-[2px]` 毛玻璃效果
- **Card 悬浮** — hover 效果从 `scale-[1.02]` 改为 `-translate-y-1 + shadow-lg`，更自然
- **Token 同步** — tokens.ts / tokens.css / 5 套主题预设圆角值全部对齐
- **新增缓动常量** — `EASING_SPRING` (弹性) / `EASING_SMOOTH` (平滑) + 对应 CSS 变量
- 涉及 40+ 组件工具文件，所有 4619 测试通过

#### 新增组件

- **InputGroup** — 输入框组合容器，支持前后缀、嵌套 Input/Select/Button
- **PrintLayout** — 打印布局组件，支持纸张尺寸、页眉/页脚、分页控制
- **ImageViewer** — 全功能图片查看器，支持缩放/旋转/翻页/键盘导航

#### 组件增强

- **Alert** — 新增 `banner` 模式、`action` 插槽/prop
- **Steps** — 新增 `labelPlacement`、`progressDot` 属性
- **Breadcrumb** — 新增 `maxItems` 折叠显示、自定义分隔符

#### API 一致性改进

- **ImagePreview**: `visible` → `open`（向后兼容，`visible` 标记为 `@deprecated`）
- **Image**: `preview-visible-change` → `preview-open-change`（Vue，向后兼容）
- **Image**: `onPreviewVisibleChange` → `onPreviewOpenChange`（React，向后兼容）
- **Calendar**: `panelChange` → `panel-change`（Vue，**不向后兼容**）
- **Rate**: `hoverChange` → `hover-change`（Vue，**不向后兼容**）

#### a11y 改进

- 新增 `createFocusTrap()` — 焦点陷阱工具，支持 Tab/Shift+Tab 循环、Escape 回调
- 新增 `announceToScreenReader()` — 屏幕阅读器公告工具（aria-live region）
- 新增 `manageLiveRegion()` — 可管理的 live region 实例
- 所有新组件通过 axe-core a11y 自动化测试

#### 测试

- 测试总量: 4619 tests / 237 test files
- 新增 ButtonGroup Vue/React 测试（23 tests）
- 增强 Dropdown Vue/React 测试（+8 tests）
- 增强 Tag Vue/React 测试（+8 tests）
- 新增 a11y-utils 测试（11 new tests）

#### 基础设施

- **E2E 测试** — Playwright 跨浏览器测试（Chromium/Firefox/WebKit）
- **Bundle Size 监控** — size-limit 集成，CI 自动检查
- **性能基准** — Vitest bench 模式，关键组件渲染性能基线
- **CI/CD** — 新增 ci.yml（PR 自动检查）、e2e.yml（浏览器测试）
- **API 一致性扫描器** `scripts/validate-api.mjs` — 全量组件 API 命名检查
- **CLI 脚手架** `@expcat/tigercat-cli` v1.0.0 — 项目初始化、组件生成

#### 文档

- 迁移说明合并到 Changelog，减少根目录历史文档数量
- 文档站升级：客户端搜索、主题切换预览
- 更新 Skills 文档（shared/props、vue/react 代码示例）

### 迁移摘要

从 v0.8.0 升级到 v1.0.0 时，Vue 侧需要注意两个事件名变更：

```diff
- <Calendar @panelChange="handler" />
+ <Calendar @panel-change="handler" />

- <Rate @hoverChange="handler" />
+ <Rate @hover-change="handler" />
```

以下 API 仍可用但已标记为弃用，建议改用 `open` 命名：

```diff
- <ImagePreview :visible="show" />
+ <ImagePreview :open="show" />

- <Image @preview-visible-change="handler" />
+ <Image @preview-open-change="handler" />
```

v0.5.0 的早期破坏性变更仍需留意：弹出层组件统一使用 `open` / `update:open`，Button 原生按钮类型使用 `htmlType` 而不是 `type`。

---

## v0.8.0 — 高级交互与业务组件

新增统一拖拽系统、Splitter、Resizable、CodeEditor、RichTextEditor、Kanban、VirtualTable、InfiniteScroll、FileManager，以及 CLI 脚手架能力；该版本主要为增量功能，无破坏性变更。

## v0.5.0 — 架构筑基

统一弹出层可见性 API（`visible` → `open`），Button 原生类型 API（`type` → `htmlType`），并引入泛型类型、类型安全事件/插槽、设计 Token 与菜单键盘导航等基础能力。
