# Tigercat Scripts

此目录维护跨平台 Node 脚本，日常使用优先走根目录 `package.json` scripts。

下一跳：测试约定与「按改动范围验证」见 [tests/README.md](../tests/README.md#按改动范围验证)；代理约束见 [AGENTS.md](../AGENTS.md)。

## 常用入口

| 命令                                        | 脚本                                        | 说明                                                                                                          |
| ------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `pnpm lint`                                 | 根 package scripts                          | ESLint 检查 `packages examples tests scripts e2e benchmarks`（`.ts,.tsx,.mjs,.js`），基线 0 error / 6 warning |
| `pnpm setup`                                | `scripts/setup.mjs`                         | 安装依赖、构建包并运行环境检查                                                                                |
| `pnpm dev:check`                            | `scripts/check-env.mjs`                     | 检查 Node、pnpm、依赖安装和构建产物                                                                           |
| `pnpm example:all`                          | `scripts/run-examples.mjs`                  | 同时运行 Vue3 与 React 示例                                                                                   |
| `pnpm quality:static`                       | 根 package scripts                          | 静态门禁：格式、lint、公开类型/API、生成文档漂移、文档链接与示例索引                                          |
| `pnpm quality:quick`                        | 根 package scripts                          | 静态门禁与 core 单测                                                                                          |
| `pnpm size`                                 | size-limit                                  | 按需包体积诊断，外置入口所在包的依赖后测 gzip，口径见 [tests/README.md](../tests/README.md)                   |
| `pnpm quality:examples`                     | 根 package scripts                          | 校验示例来源与全部模块编译，再构建 React 与 Vue3 example                                                      |
| `pnpm quality:release`                      | 根 package scripts                          | 发布元数据与静态/漂移检查 → 示例来源/全部编译 → 一次包构建 → 完整单测与 a11y → tarball 示例/SSR               |
| `pnpm release:check`                        | `scripts/check-release-readiness.mjs`       | 检查版本、ESM、sideEffects、仓库元数据、Changesets fixed group 与版本变更记录                                 |
| `pnpm publish:check`                        | `scripts/publish-check.mjs`                 | 构建并打包本地 tarball，验证包 smoke、四个示例和 SSR 产物；门禁用 `--skip-build` 复用构建                     |
| `pnpm smoke:published`                      | `scripts/publish-check.mjs --published`     | 使用同一发布检查脚本校验 npm 上已发布版本                                                                     |
| `pnpm test:core`                            | 根 package scripts                          | 运行 core 测试集合                                                                                            |
| `pnpm test:special`                         | 根 package scripts                          | coverage 后定向补跑排除的 4 个命令式 API spec，要求包 dist 已构建（详见下文）                                 |
| `pnpm test:a11y`                            | 根 package scripts                          | 本地 axe / ARIA 回归（不进默认 `pnpm test`，不进 CI）                                                         |
| `pnpm test:coverage`                        | 根 package scripts                          | 按需 coverage 诊断，保留原配置与阈值                                                                          |
| `pnpm test:coverage:report`                 | 根 package scripts                          | 按需生成 text、JSON 与 HTML coverage 报告                                                                     |
| `pnpm test:group`                           | `scripts/run-component-group-tests.mjs`     | 按组件组运行 Vitest；支持 `--group`、`--framework`、`--filter` 和 `--list`                                    |
| `pnpm e2e`                                  | Playwright                                  | 本地 E2E：Chromium + mobile-chromium（不进 CI）                                                               |
| `pnpm e2e:full`                             | Playwright                                  | 本地 E2E：全部浏览器引擎，发版前抽查                                                                          |
| `pnpm e2e:smoke`                            | Playwright                                  | 仅 Chromium 跑 example shell 烟雾                                                                             |
| `pnpm example:ssr:check`                    | `scripts/check-ssr-examples.mjs`            | 构建 Nuxt/Next.js SSR 示例，校验产物 HTML、主题 CSS、`next-env.d.ts` 未改写，并跑 hydrate 测                  |
| `pnpm example:sources:check`                | `scripts/validate-example-sources.mjs`      | 校验 React/Vue 模块元数据、导入白名单、页面覆盖与双端一致性；编译和类型交给对应工具                           |
| `node ./scripts/generate-example-index.mjs` | `scripts/generate-example-index.mjs`        | 从 `DEMO_NAV_GROUPS` 生成 `examples/index.html`；`--check` 校验未漂移                                         |
| `pnpm docs:api`                             | `scripts/generate-api-docs.mjs`             | 生成 skills API 摘要                                                                                          |
| `pnpm docs:links`                           | `scripts/check-doc-links.mjs`               | 校验全部 Markdown 的相对链接目标与 `#anchor` 片段（外部 http 链接不发请求）                                   |
| `pnpm api:baseline:check`                   | `scripts/generate-api-baseline.mjs --check` | 只读比较当前源码与保存的公共 API 基线                                                                         |
| `pnpm exports:sync`                         | `scripts/sync-package-exports.mjs`          | 从公开事实同步包 exports 与 CLI 随包清单                                                                      |
| `pnpm exports:check`                        | `scripts/sync-package-exports.mjs --check`  | 只读检查包 exports 与 CLI 随包清单的完整内容漂移                                                              |
| `pnpm docs:api:check`                       | `scripts/generate-api-docs.mjs --check`     | 只读比较生成文档、清单与页面标记，检查缺失、多余或过期产物                                                    |
| `pnpm mcp:build`                            | `packages/mcp`                              | 构建 `@expcat/tigercat-mcp` 本地 stdio MCP 服务                                                               |
| `pnpm mcp:serve`                            | `packages/mcp/dist/index.js`                | 从当前仓库根目录启动 MCP 服务，供 LLM 客户端路由 skill references                                             |

`pnpm test:special` 在 coverage 后定向补跑 coverage 模式排除的 4 个命令式 API spec（默认 `pnpm test` 经 fork-only project 执行它们），要求包 dist 已构建（`test:special` 开启检查，缺失时报错退出），`quality:release` 在 `pnpm build` 后执行它。

## 示例应用

`quality:release` 的四个示例只在 tarball 上构建一次，SSR 产物使用与
`example:ssr:check` 相同的检查；hydration 由默认单测中的 `ssr-frameworks.spec.ts`
验证。`quality:examples` 与 `example:ssr:check` 仍可用于定向验证工作区示例。

文档与基线的 `--check` 不写文件，也不依赖 Git 工作区是否有未提交改动。
`docs:api` 只写内容发生变化的文件并删除过期生成页。Vue/React 入口处理与 MCP
技能快照同步通过 tsup 的 `onSuccess` 执行，build 与 watch 共用同一流程。

`exports:sync` 生成包 `exports`，以及 CLI 随包的 `required-core-exports.json`、
`removed-names.json` 和 `public-component-records.json`；这些清单不得手改。
组件记录由 `loadComponentRecords()` 投影为 `component`、`testGroup`、`packageSubpath`，
保留事实源的确定性顺序与仓库 Prettier 格式。`exports:check` 比较完整内容。

```bash
pnpm example:all
pnpm example:all -- --smoke
pnpm example:all -- --smoke --smoke-ms=2000
```

`run-examples.mjs` 会在需要时安装工作区依赖、检查包构建是否过期，并启动：

- Vue3: http://localhost:5173
- React: http://localhost:5174

## 组件分组测试

组件改动优先运行对应分组测试，再按变更范围补充 API、docs、examples 或发布门禁。分组来自 `scripts/lib/public-components.mjs` 的组件 Category，runner 会同时收集 React/Vue 组件 spec、同组 core utils spec 和必要 cross-cutting spec。`--framework react|vue` 只缩窄 React/Vue 组件 spec，仍会保留同组 shared core spec。

```bash
pnpm test:group -- --group form --list
pnpm test:group:basic
pnpm test:group:feedback -- --framework react
pnpm test:group:form -- --filter primitives
```

可用分组：`basic`、`form`、`feedback`、`layout`、`navigation`、`data`、`charts`、`advanced`、`composite`、`core`。`pnpm test:group` 支持 `--group` / `TEST_GROUP`、`--framework` / `TEST_FRAMEWORK`、`--filter` / `TEST_FILTER` 和 `--list`。当前 `form` 支持 `primitives` 与 `composite` filter alias。

改动范围 → 验证命令的映射见 [tests/README.md](../tests/README.md#按改动范围验证)，本文不重复维护。

## MCP 服务

`@expcat/tigercat-mcp` 是只读的 stdio MCP 服务，默认读取随包技能快照。
服务只做组件/任务到最小 skill references 的路由，不运行 `docs:api` 也不修改生成文档。

来源优先级与客户端 JSON / `claude mcp add` 片段见 [README.md](../README.md#mcp-接入ai-agent)。
MCP 构建通过 `sync-mcp-snapshot.mjs` 复制 `context7.json` 与 `skills/**`；
Pages 部署也复制相同技能源（见 `.github/workflows/deploy.yml`）。两者共用
`write-mcp-manifest.mjs`，只为这些技能文件生成版本与 SHA-256 清单，不包含展示页 HTML。

```bash
pnpm mcp:build
pnpm mcp:serve          # 等价于 --root .（本地模式）
```

- 本地开发：`tigercat-mcp --root /path/to/Tigercat`（读取仓库 checkout；`pnpm mcp:serve` 即此模式）。
- 显式镜像：`--base-url <url>` 或环境变量 `TIGERCAT_MCP_BASE_URL`，版本与文件摘要须匹配随包快照；移除镜像配置可回到默认离线快照。
- 诊断：`tigercat-mcp --doctor` 校验所选技能源的可读性、清单完整性与远程版本及实际正文摘要。

远程 allow-list 由 `context7.json` 的 `skill_files` 清单驱动，`pnpm docs:api` 生成、`pnpm docs:api:check` 与磁盘校验。改动 skill 文件集合后必须重跑 `pnpm docs:api`，否则远程模式会读不到新文件。工具调用顺序见 [SKILL.md](../skills/tigercat/SKILL.md)，本文不重复。

## 内部 helper（仅限仓库脚本）

上面的脚本共享以下 helper 模块。它们**只服务于仓库脚本**：不得被发布包（`packages/*/src`）导入；CLI runtime 有自己的 `packages/cli/src/utils/*`，同样不得反向导入 `scripts/utils/*`。

| 模块                                    | 说明                                                                                                      |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `scripts/utils/term.mjs`                | TTY 感知的彩色终端输出（`c()`）                                                                           |
| `scripts/utils/pnpm.mjs`                | 跨平台 pnpm 调用（`runPnpm`、`getPnpmVersion`、`isPnpmAvailable` 等）                                     |
| `scripts/utils/files.mjs`               | 文件/JSON 读写与目录遍历（`readText`、`readJson`、`writeJson`、`readJsonc`、`walkFiles`、`collectFiles`） |
| `scripts/utils/strings.mjs`             | 字符串工具（`escapeRegExp`）                                                                              |
| `scripts/lib/public-components.mjs`     | 公开组件枚举与类型映射的唯一事实源（生成/校验脚本共用）                                                   |
| `scripts/lib/component-test-groups.mjs` | 组件分组测试文件解析，供 `test:group` 使用                                                                |
| `scripts/lib/ssr-artifacts.mjs`         | Nuxt/Next.js 生成 HTML 与 CSS 检查，工作区和 tarball 示例共用                                             |

## 维护规则

新增脚本时同时完成三件事：

1. 使用 `.mjs` 并保持跨平台。
2. 在根 [package.json](../package.json) 中添加需要的 pnpm 入口。
3. 更新本文件的命令表。

需要文件/JSON 读写、目录遍历或正则转义等通用逻辑时，优先复用 `scripts/utils/*` 中的共享 helper，不要在脚本里重复实现。
