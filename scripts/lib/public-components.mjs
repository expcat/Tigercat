import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const CATEGORIES = {
  Basic: [
    'avatar',
    'badge',
    'button',
    'code',
    'divider',
    'empty',
    'highlight',
    'icon',
    'copy-button',
    'image',
    'image-compare',
    'inplace',
    'kbd',
    'link',
    'marquee',
    'qrcode',
    'rate',
    'result',
    'segmented',
    'split-button',
    'statistic',
    'tag',
    'text',
    'watermark'
  ],
  Form: [
    'auto-complete',
    'cascader',
    'checkbox',
    'color-picker',
    'color-swatch',
    'cron-editor',
    'datepicker',
    'form',
    'input',
    'input-group',
    'input-number',
    'input-otp',
    'mask-input',
    'mentions',
    'number-keyboard',
    'tags-input',
    'radio',
    'select',
    'signature',
    'slider',
    'switch',
    'textarea',
    'timepicker',
    'transfer',
    'tree-select',
    'upload'
  ],
  Feedback: [
    'alert',
    'drawer',
    'loading',
    'message',
    'modal',
    'notification',
    'popconfirm',
    'popover',
    'progress',
    'loading-bar',
    'tooltip',
    'tour'
  ],
  Layout: [
    'aspect-ratio',
    'card',
    'carousel',
    'container',
    'descriptions',
    'grid',
    'layout',
    'masonry',
    'list',
    'resizable',
    'scroll-area',
    'skeleton',
    'space',
    'splitter'
  ],
  Navigation: [
    'affix',
    'anchor',
    'back-top',
    'breadcrumb',
    'dropdown',
    'context-menu',
    'navigation-menu',
    'page-header',
    'float-button',
    'fullscreen',
    'menu',
    'pagination',
    'scroll-spy',
    'spotlight',
    'steps',
    'tabs',
    'tree'
  ],
  Data: ['calendar', 'collapse', 'countdown', 'data-export', 'table', 'timeline'],
  Charts: [
    'chart',
    'chart-core',
    'chart-cartesian',
    'chart-radial',
    'chart-visualization',
    'gantt',
    'org-chart'
  ],
  Advanced: [
    'code-editor',
    'drag',
    'file-manager',
    'image-annotation',
    'infinite-scroll',
    'markdown-editor',
    'print-layout',
    'rich-text-editor',
    'virtual-list',
    'virtual-table'
  ],
  Composite: [
    'activity-feed',
    'assignee-picker',
    'chat',
    'comment-thread',
    'form-wizard',
    'schema-form',
    'app-shell',
    'notification-bell',
    'notification-center',
    'table-toolbar',
    'task-board',
    'workflow-timeline',
    'workflow-action-bar',
    'workflow-viewer',
    'workflow-detail-shell',
    'workflow-designer'
  ],
  Core: ['base', 'events', 'floating-popup', 'generics', 'locale', 'slots', 'theme']
}

export const CATEGORY_SLUGS = Object.fromEntries(
  Object.keys(CATEGORIES).map((category) => [category, category.toLowerCase()])
)

const CATEGORY_BY_TYPE_NAME = new Map(
  Object.entries(CATEGORIES).flatMap(([category, typeNames]) =>
    typeNames.map((typeName) => [typeName, category])
  )
)

const NON_COMPONENT_TYPE_NAMES = new Set([
  'BaseChart',
  'ChartInteraction',
  'ChartWithAxes',
  'FormCondition',
  'FormRule',
  'FormError',
  'GenericComponent',
  'GenericProps',
  'TigerLocale'
])

export const FRAMEWORK_COMPONENTS = {
  ConfigProvider: {
    category: 'Basic',
    typeSource: 'packages/core/src/types/config-provider.ts',
    propsInterfaces: ['ConfigProviderProps'],
    propsRows: [
      {
        name: 'locale?',
        type: 'TigerLocaleInput',
        defaultValue: '-',
        description: 'Locale object, Promise, or loader. Nested providers merge onto the parent.'
      },
      {
        name: 'dir?',
        type: 'TigerLocaleDirection',
        defaultValue: '-',
        description:
          'Explicit text direction. Wins over locale.direction and language-id inference.'
      },
      {
        name: 'theme?',
        type: 'string',
        defaultValue: '-',
        description:
          "Theme name applied to the host document's <html> by the outermost provider (nested providers scope it to their own host)"
      },
      {
        name: 'colorScheme?',
        type: 'ColorScheme',
        defaultValue: '-',
        description:
          "Color scheme. 'auto' follows the class/attr already on <html>; light when neither is set (SSR default)."
      },
      {
        name: 'document?',
        type: 'boolean',
        defaultValue: '-',
        description:
          'When false, this provider only supplies context and does not write <html> of its host document.'
      },
      {
        name: 'iconRegistry?',
        type: 'IconRegistry',
        defaultValue: '-',
        description: 'App-owned icon registry. Wins over the parent registry.'
      }
    ]
  },
  MessageContainer: {
    category: 'Feedback',
    typeSource:
      'packages/react/src/components/MessageContainer.tsx and packages/vue/src/components/MessageContainer.ts',
    sourceFiles: [
      'packages/react/src/components/MessageContainer.tsx',
      'packages/vue/src/components/MessageContainer.ts'
    ],
    propsInterfaces: ['MessageContainerProps', 'VueMessageContainerProps']
  },
  NotificationContainer: {
    category: 'Feedback',
    typeSource:
      'packages/react/src/components/NotificationContainer.tsx and packages/vue/src/components/NotificationContainer.ts',
    sourceFiles: [
      'packages/react/src/components/NotificationContainer.tsx',
      'packages/vue/src/components/NotificationContainer.ts'
    ],
    propsInterfaces: ['NotificationContainerProps', 'VueNotificationContainerProps']
  },
  PrintPageBreak: {
    category: 'Advanced',
    typeSource:
      'packages/react/src/components/PrintLayout.tsx and packages/vue/src/components/PrintLayout.ts',
    sourceFiles: [
      'packages/react/src/components/PrintLayout.tsx',
      'packages/vue/src/components/PrintLayout.ts'
    ],
    propsInterfaces: ['PrintPageBreakProps']
  },
  StepsItem: {
    category: 'Navigation',
    typeSource: 'packages/react/src/components/Steps.tsx and packages/vue/src/components/Steps.ts',
    sourceFiles: [
      'packages/react/src/components/Steps.tsx',
      'packages/vue/src/components/Steps.ts'
    ],
    propsInterfaces: ['StepsItemProps', 'VueStepsItemProps']
  },
  FullscreenButton: {
    category: 'Navigation',
    typeSource: 'packages/core/src/types/fullscreen.ts',
    sourceFiles: [
      'packages/react/src/components/FullscreenButton.tsx',
      'packages/vue/src/components/FullscreenButton.ts'
    ],
    propsInterfaces: ['FullscreenProps']
  }
}

export const PUBLIC_PROPS_TYPE_EXCEPTIONS = new Map([['vue:WaterfallChart', 'WaterfallChartProps']])

// 别名经 MCP normalizeName 归一化后按子串匹配任务文本;中文别名须 ≥2 字且避免
// 过泛词(如 选择器/提示/步骤/编辑器),否则会在无关任务里误命中组件。
export const COMPONENT_ROUTE_ALIASES = {
  Grid: ['Row', 'Col'],
  栅格: ['Row', 'Col'],
  Kanban: ['TaskBoard'],
  看板: ['TaskBoard'],
  DonutChart: ['PieChart'],
  Donut: ['PieChart'],
  ImageViewer: ['ImagePreview'],
  按钮: ['Button'],
  按钮组: ['ButtonGroup'],
  分裂按钮: ['SplitButton'],
  分割按钮: ['SplitButton'],
  浮动按钮: ['FloatButton'],
  悬浮按钮: ['FloatButton'],
  图标: ['Icon'],
  按键: ['Kbd'],
  快捷键: ['Kbd'],
  键盘按键: ['Kbd'],
  文本高亮: ['Highlight'],
  关键词高亮: ['Highlight'],
  跑马灯: ['Marquee'],
  循环滚动: ['Marquee'],
  头像: ['Avatar'],
  徽标: ['Badge'],
  徽章: ['Badge'],
  标签: ['Tag'],
  标签页: ['Tabs'],
  选项卡: ['Tabs'],
  输入框: ['Input'],
  数字输入框: ['InputNumber'],
  文本域: ['Textarea'],
  多行输入: ['Textarea'],
  下拉选择: ['Select'],
  下拉框: ['Select'],
  下拉菜单: ['Dropdown'],
  右键菜单: ['ContextMenu'],
  上下文菜单: ['ContextMenu'],
  导航菜单: ['NavigationMenu'],
  站点导航: ['NavigationMenu'],
  MegaMenu: ['NavigationMenu'],
  页头: ['PageHeader'],
  页面头部: ['PageHeader'],
  自动完成: ['AutoComplete'],
  自动补全: ['AutoComplete'],
  提及: ['Mentions'],
  单选框: ['Radio'],
  复选框: ['Checkbox'],
  多选框: ['Checkbox'],
  开关: ['Switch'],
  滑块: ['Slider'],
  评分: ['Rate'],
  日期选择: ['DatePicker'],
  日期选择器: ['DatePicker'],
  时间选择: ['TimePicker'],
  级联选择: ['Cascader'],
  树选择: ['TreeSelect'],
  穿梭框: ['Transfer'],
  上传: ['Upload'],
  裁剪上传: ['CropUpload'],
  表单: ['Form'],
  表单项: ['FormItem'],
  表单向导: ['FormWizard'],
  动态表单: ['SchemaForm'],
  Schema表单: ['SchemaForm'],
  表单schema: ['SchemaForm'],
  表格: ['Table'],
  虚拟表格: ['VirtualTable'],
  表格工具栏: ['DataTableWithToolbar'],
  虚拟列表: ['VirtualList'],
  无限滚动: ['InfiniteScroll'],
  分页: ['Pagination'],
  列表: ['List'],
  树形控件: ['Tree'],
  树形: ['Tree'],
  轮播: ['Carousel'],
  走马灯: ['Carousel'],
  折叠面板: ['Collapse'],
  描述列表: ['Descriptions'],
  空状态: ['Empty'],
  骨架屏: ['Skeleton'],
  时间轴: ['Timeline'],
  时间线: ['Timeline'],
  日历: ['Calendar'],
  弹窗: ['Modal'],
  对话框: ['Modal'],
  模态框: ['Modal'],
  抽屉: ['Drawer'],
  气泡确认: ['Popconfirm'],
  气泡卡片: ['Popover'],
  文字提示: ['Tooltip'],
  工具提示: ['Tooltip'],
  警告提示: ['Alert'],
  全局提示: ['Message'],
  消息: ['Message'],
  加载中: ['Loading'],
  顶部加载条: ['LoadingBar'],
  顶部加载: ['LoadingBar'],
  加载条: ['LoadingBar'],
  进度条: ['Progress'],
  结果页: ['Result'],
  面包屑: ['Breadcrumb'],
  菜单: ['Menu'],
  步骤条: ['Steps'],
  步进器: ['InputNumber'],
  分段控制器: ['Segmented'],
  锚点: ['Anchor'],
  回到顶部: ['BackTop'],
  返回顶部: ['BackTop'],
  固钉: ['Affix'],
  滚动监听: ['ScrollSpy'],
  布局: ['Layout'],
  应用壳: ['AppShell'],
  后台壳: ['AppShell'],
  侧边栏: ['Sidebar'],
  容器: ['Container'],
  分割线: ['Divider'],
  分割面板: ['Splitter'],
  宽高比: ['AspectRatio'],
  宽高比容器: ['AspectRatio'],
  滚动区域: ['ScrollArea'],
  滚动容器: ['ScrollArea'],
  瀑布流: ['Masonry'],
  瀑布流布局: ['Masonry'],
  间距: ['Space'],
  卡片: ['Card'],
  统计数值: ['Statistic'],
  二维码: ['QRCode'],
  水印: ['Watermark'],
  倒计时: ['Countdown'],
  图片: ['Image'],
  图片预览: ['ImagePreview'],
  图片裁剪: ['ImageCropper'],
  图片标注: ['ImageAnnotation'],
  图片对比: ['ImageCompare'],
  对比滑块: ['ImageCompare'],
  图片对比滑块: ['ImageCompare'],
  富文本: ['RichTextEditor'],
  代码编辑器: ['CodeEditor'],
  markdown编辑器: ['MarkdownEditor'],
  cron编辑器: ['CronEditor'],
  颜色选择器: ['ColorPicker'],
  取色器: ['ColorPicker'],
  签名: ['Signature'],
  数字键盘: ['NumberKeyboard'],
  折线图: ['LineChart'],
  柱状图: ['BarChart'],
  饼图: ['PieChart'],
  环形图: ['PieChart'],
  面积图: ['AreaChart'],
  散点图: ['ScatterChart'],
  雷达图: ['RadarChart'],
  仪表盘: ['GaugeChart'],
  热力图: ['HeatmapChart'],
  漏斗图: ['FunnelChart'],
  旭日图: ['SunburstChart'],
  矩形树图: ['TreeMapChart'],
  甘特图: ['Gantt'],
  组织架构图: ['OrgChart'],
  任务看板: ['TaskBoard'],
  全屏看图: ['ImagePreview'],
  聊天窗口: ['ChatWindow'],
  评论: ['CommentThread'],
  活动流: ['ActivityFeed'],
  工作流时间线: ['WorkflowTimeline'],
  审批时间线: ['WorkflowTimeline'],
  审批操作条: ['WorkflowActionBar'],
  工作流视图: ['WorkflowViewer'],
  审批流程树: ['WorkflowViewer'],
  工作流设计器: ['WorkflowDesigner'],
  流程设计器: ['WorkflowDesigner'],
  审批设计器: ['WorkflowDesigner'],
  工作流详情壳: ['WorkflowDetailShell'],
  审批详情壳: ['WorkflowDetailShell'],
  文件管理: ['FileManager'],
  通知中心: ['NotificationCenter'],
  新手引导: ['Tour'],
  漫游式引导: ['Tour'],
  聚光灯: ['Spotlight'],
  全局配置: ['ConfigProvider'],
  打印布局: ['PrintLayout'],
  数据导出: ['DataExport']
}

export const TIGERCAT_TOPIC_ROUTES = {
  setup: {
    title: 'Setup and installation',
    references: ['skills/tigercat/references/getting-started.md'],
    keywords: ['setup', 'install', 'gettingstarted', 'start', 'quickstart', '安装', '开始']
  },
  cli: {
    title: 'CLI and scaffolding',
    references: ['skills/tigercat/references/cli.md'],
    keywords: ['cli', 'command', 'scaffold', 'generate', '命令', '脚手架']
  },
  theme: {
    title: 'Theme and dark mode',
    references: ['skills/tigercat/references/theme.md'],
    keywords: ['theme', 'dark', 'mode', 'color', '主题', '暗色', '颜色']
  },
  i18n: {
    title: 'Locale and i18n',
    references: ['skills/tigercat/references/i18n.md'],
    keywords: ['i18n', 'locale', 'language', 'translation', '国际化', '语言', '文案']
  },
  ssr: {
    title: 'SSR integration',
    references: ['skills/tigercat/references/ssr.md'],
    keywords: ['ssr', 'serverrender', 'nuxt', 'next', 'hydration', '服务端']
  },
  accessibility: {
    title: 'Accessibility and keyboard support',
    references: ['skills/tigercat/references/accessibility.md'],
    keywords: ['a11y', 'accessibility', 'aria', 'keyboard', '无障碍', '键盘']
  },
  performance: {
    title: 'Performance and bundle size',
    references: ['skills/tigercat/references/performance.md'],
    keywords: ['performance', 'perf', 'bundle', 'size', 'lazy', '性能', '体积']
  },
  release: {
    title: 'Maintainer release workflow',
    references: ['skills/tigercat/references/release.md'],
    keywords: ['release', 'publish', 'rc', 'version', '发布', '版本']
  },
  tokens: {
    title: 'Design tokens',
    references: ['skills/tigercat/references/tokens.md'],
    keywords: ['token', 'tokens', 'design', 'figma', '变量']
  },
  app: {
    title: 'Application shell and routing',
    references: ['skills/tigercat/references/recipes/building-apps.md'],
    keywords: ['app', 'shell', 'routing', 'route', 'layout', '应用', '路由', '布局']
  },
  commandApis: {
    title: 'Root command APIs',
    references: ['skills/tigercat/references/command-apis.md'],
    keywords: [
      'notification',
      'message',
      'toast',
      'imperative',
      'commandapi',
      'loadingbar',
      '通知',
      '消息',
      '加载条'
    ]
  }
}

/**
 * One alias map: subcomponents and command roots share the parent's file.
 * There is no second identity-alias table.
 */
const PACKAGE_EXPORT_TARGET_ALIASES = new Map([
  ['AnchorLink', 'Anchor'],
  ['BreadcrumbItem', 'Breadcrumb'],
  ['DropdownItem', 'Dropdown'],
  ['DropdownMenu', 'Dropdown'],
  ['ContextMenuItem', 'ContextMenu'],
  ['ContextMenuMenu', 'ContextMenu'],
  ['ContextMenuSub', 'ContextMenu'],
  ['NavigationMenuContent', 'NavigationMenu'],
  ['NavigationMenuItem', 'NavigationMenu'],
  ['NavigationMenuLink', 'NavigationMenu'],
  ['NavigationMenuList', 'NavigationMenu'],
  ['NavigationMenuTrigger', 'NavigationMenu'],
  ['FloatButtonGroup', 'FloatButton'],
  ['InputGroupAddon', 'InputGroup'],
  ['MenuItem', 'Menu'],
  ['MenuItemGroup', 'Menu'],
  ['PrintPageBreak', 'PrintLayout'],
  ['StepsItem', 'Steps'],
  ['SubMenu', 'Menu'],
  ['TabPane', 'Tabs'],
  ['Message', 'MessageRoot'],
  ['LoadingBar', 'LoadingBarRoot'],
  ['WorkflowActionBar', 'WorkflowTimeline']
])

export const FRAMEWORK_ROOT_PACKAGE_EXPORT = {
  types: './dist/index.d.mts',
  import: './dist/index.mjs',
  default: './dist/index.mjs'
}

export function pascalToKebab(value) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()
}

export function normalizeComponentName(name) {
  return name
}

export function propsInterfaceToComponentName(propsInterface) {
  const name = normalizeComponentName(
    propsInterface
      .replace(/^Vue/, '')
      .replace(/^React/, '')
      .replace(/Props$/, '')
      .replace(/ConfigProvider$/, 'ConfigProvider')
  )

  if (!/^[A-Z]/.test(name)) return null
  if (NON_COMPONENT_TYPE_NAMES.has(name)) return null
  if (/^(Base|Generic|Use|Tiger|React|Vue)$/.test(name)) return null
  return name
}

export function getCategoryForTypeName(typeName) {
  return CATEGORY_BY_TYPE_NAME.get(typeName) || 'Other'
}

export function collectPublicComponentExports(indexContent) {
  const componentExports = new Set()
  const exportRegex = /export\s+\{([^}]+)\}\s+from\s+['"]\.\/components\//g
  let match

  while ((match = exportRegex.exec(indexContent)) !== null) {
    const specifiers = match[1].split(',').map((specifier) => specifier.trim())
    for (const specifier of specifiers) {
      const name = specifier.split(/\s+as\s+/)[0].trim()
      if (/^[A-Z]/.test(name) && !/Context$/.test(name) && !/Key$/i.test(name)) {
        componentExports.add(name)
      }
    }
  }

  return [...componentExports].sort((a, b) => a.localeCompare(b))
}

export function getComponentPackageSubpath(component) {
  return `./${component}`
}

export function getComponentPackageTarget(component) {
  return PACKAGE_EXPORT_TARGET_ALIASES.get(component) || component
}

export function getComponentPackageExport(component) {
  const target = getComponentPackageTarget(component)

  return {
    types: `./dist/components/${target}.d.mts`,
    import: `./dist/components/${target}.mjs`,
    default: `./dist/components/${target}.mjs`
  }
}

const CORE_LOCALE_IDS = [
  'en-US',
  'zh-CN',
  'zh-TW',
  'ja-JP',
  'ko-KR',
  'th-TH',
  'vi-VN',
  'id-ID',
  'es-ES',
  'fr-FR',
  'de-DE',
  'pt-BR',
  'ar-SA'
]

const CORE_ICON_GROUPS = ['common', 'picker', 'status', 'table', 'registry']

function coreConditionalExport(types, importPath) {
  return { types, import: importPath }
}

/**
 * Single entry table for core package exports and the tsup entry map.
 * Conditions are `types` + `import` only.
 */
export function buildCorePackageEntries() {
  const entries = [
    {
      subpath: '.',
      types: './dist/index.d.ts',
      import: './dist/index.js',
      source: 'src/root-entry.ts'
    },
    {
      subpath: './tailwind',
      types: './dist/tailwind.d.ts',
      import: './dist/tailwind.js',
      source: 'src/tailwind-entry.ts'
    },
    { subpath: './tokens.css', target: './tokens/tokens.css' },
    { subpath: './figma-variables.json', target: './tokens/figma-variables.json' }
  ]

  for (const id of CORE_LOCALE_IDS) {
    entries.push({
      subpath: `./locales/${id}`,
      types: `./dist/locales/${id}.d.ts`,
      import: `./dist/locales/${id}.js`,
      source: `src/utils/i18n/locales/${id}.ts`
    })
  }

  for (const group of CORE_ICON_GROUPS) {
    entries.push({
      subpath: `./icons/${group}`,
      types: `./dist/icons/${group}.d.ts`,
      import: `./dist/icons/${group}.js`,
      source: `src/utils/icons/${group}.ts`
    })
  }

  for (const [subpath, source] of [
    ['./utils/table-export', 'src/utils/table-export.ts'],
    ['./utils/data-export', 'src/utils/data-export.ts'],
    ['./workflow-designer', 'src/workflow-designer.ts'],
    ['./schema-form', 'src/schema-form.ts']
  ]) {
    const stem = source.replace(/^src\//, '').replace(/\.ts$/, '')
    entries.push({
      subpath,
      types: `./dist/${stem}.d.ts`,
      import: `./dist/${stem}.js`,
      source
    })
  }

  return entries
}

export function buildCorePackageExports() {
  const exports = {}
  for (const entry of buildCorePackageEntries()) {
    exports[entry.subpath] = entry.target
      ? entry.target
      : coreConditionalExport(entry.types, entry.import)
  }
  return exports
}

// Build-only entries behind the published root. They are not package exports.
// The aggregate stays the single source of exports, and the theme leaf and the
// token barrel get their own output so the root can re-export them directly.
// Splitting moves the shared code into chunks that the root imports directly,
// so the emitted `internal/*.js` files end up unreferenced. The entries still
// decide the chunk boundaries and must stay.
const CORE_INTERNAL_BUILD_ENTRIES = {
  'internal/aggregate': 'src/index.ts',
  'internal/theme': 'src/themes/default/theme.ts',
  'internal/tokens': 'src/tokens/index.ts'
}

export function buildCoreTsupEntries() {
  const published = Object.fromEntries(
    buildCorePackageEntries()
      .filter((entry) => entry.source)
      .map((entry) => [
        entry.subpath === '.' ? 'index' : entry.subpath.replace(/^\.\//, ''),
        entry.source
      ])
  )
  const { index, ...rest } = published
  return { index, ...CORE_INTERNAL_BUILD_ENTRIES, ...rest }
}

function frameworkFileExport(dir, file) {
  return {
    types: `./dist/${dir}/${file}.d.mts`,
    import: `./dist/${dir}/${file}.mjs`,
    default: `./dist/${dir}/${file}.mjs`
  }
}

/**
 * Hook subpaths come from `use*` exports of hooks/composables.
 * Imperative APIs are the lowercase runtime exports (notification).
 */
export function collectFrameworkRuntimeSubpaths(indexContent, framework) {
  const hookDir = framework === 'react' ? 'hooks' : 'composables'
  const exports = {}
  const exportRegex = /export\s+\{([^}]+)\}\s+from\s+['"](\.\/[^'"]+)['"]/g
  let match

  while ((match = exportRegex.exec(indexContent)) !== null) {
    const source = match[2]
    const file = source.split('/').pop()
    const inHookDir = source.includes(`/${hookDir}/`)
    const inComponents = source.includes('/components/')

    for (const specifier of match[1].split(',')) {
      const parts = specifier.trim().split(/\s+as\s+/)
      if (!parts[0]) continue
      const exported = (parts[1] || parts[0]).trim()
      if (/^use[A-Z]/.test(exported) && inHookDir) {
        exports[`./${exported}`] = frameworkFileExport(hookDir, file)
        continue
      }
      if (/^[a-z]/.test(exported) && !exported.startsWith('use') && inComponents) {
        exports[`./${exported}`] = frameworkFileExport('components', file)
      }
    }
  }

  return exports
}

/**
 * esbuild plugin for the framework tsup build. The lazy LoadingBar host renders
 * `LoadingBarContainer`, which the root entry also re-exports. With `splitting`, a module
 * reached from both the root entry and a dynamic chunk stays in the root's static closure,
 * so any named root import would load the container. The host reads a private copy that
 * only its own chunk reaches. The copy keeps the real path, so its imports still resolve
 * to the shared modules.
 */
export function createLazyLoadingBarHostPlugin() {
  const namespace = 'tigercat-lazy-loading-bar-host'

  return {
    name: namespace,
    setup(build) {
      build.onResolve({ filter: /^\.\/LoadingBarContainer$/ }, (args) => {
        const host = /[/\\]src[/\\]components[/\\]LoadingBar(\.tsx?)$/.exec(args.importer)
        if (!host) return null
        return {
          // esbuild writes `namespace:path` as a comment into the chunk, so keep the checkout
          // directory out of it and pass the real file through pluginData.
          path: `src/components/LoadingBarContainer${host[1]}`,
          namespace,
          pluginData: `${args.importer.slice(0, -host[1].length)}Container${host[1]}`
        }
      })
      build.onLoad({ filter: /\.tsx?$/, namespace }, (args) => ({
        contents: readFileSync(args.pluginData, 'utf8'),
        loader: args.pluginData.endsWith('.tsx') ? 'tsx' : 'ts',
        resolveDir: dirname(args.pluginData)
      }))
    }
  }
}

export function buildFrameworkTsupEntries(components, framework, indexContent) {
  const ext = framework === 'react' ? 'tsx' : 'ts'
  const entries = new Set([framework === 'react' ? 'src/index.tsx' : 'src/index.ts'])
  entries.add('src/internal/imperative-bridge.ts')

  for (const component of components) {
    entries.add(`src/components/${getComponentPackageTarget(component)}.${ext}`)
  }

  const hookDir = framework === 'react' ? 'hooks' : 'composables'
  const runtime = collectFrameworkRuntimeSubpaths(indexContent, framework)
  for (const [subpath, target] of Object.entries(runtime)) {
    const file = target.import
      .split('/')
      .pop()
      .replace(/\.mjs$/, '')
    const dir = target.import.includes(`/${hookDir}/`) ? hookDir : 'components'
    const sourceExt = dir === 'components' ? ext : 'ts'
    entries.add(`src/${dir}/${file}.${sourceExt}`)
  }

  return [...entries]
}

export function buildFrameworkPackageExports(components, framework, indexContent = '') {
  const exports = {
    '.': FRAMEWORK_ROOT_PACKAGE_EXPORT
  }

  for (const component of [...components].sort((a, b) => a.localeCompare(b))) {
    exports[getComponentPackageSubpath(component)] = getComponentPackageExport(component)
  }

  Object.assign(exports, collectFrameworkRuntimeSubpaths(indexContent, framework))

  return exports
}

export function buildFrameworkPackageSubpathFacts(components) {
  return [...components]
    .sort((a, b) => a.localeCompare(b))
    .map((component) => ({
      component,
      subpath: getComponentPackageSubpath(component),
      target: getComponentPackageTarget(component)
    }))
}

export function loadPublicComponentExports(root) {
  const vue = collectPublicComponentExports(
    readFileSync(join(root, 'packages', 'vue', 'src', 'index.ts'), 'utf-8')
  )
  const react = collectPublicComponentExports(
    readFileSync(join(root, 'packages', 'react', 'src', 'index.tsx'), 'utf-8')
  )

  return {
    vue,
    react,
    all: [...new Set([...vue, ...react])].sort((a, b) => a.localeCompare(b))
  }
}

export function loadComponentRecords(root) {
  const typesDir = join(root, 'packages', 'core', 'src', 'types')
  const fileInfoByName = new Map()

  for (const fileName of readdirSync(typesDir)) {
    if (!fileName.endsWith('.ts') || fileName === 'index.ts') continue
    const content = readFileSync(join(typesDir, fileName), 'utf8')
    const propsInterfaces = []
    for (const match of content.matchAll(/export\s+interface\s+(\w*Props)\b/g)) {
      propsInterfaces.push(match[1])
    }
    const typeName = fileName.replace(/\.ts$/, '')
    fileInfoByName.set(typeName, { typeName, fileName, propsInterfaces })
  }

  return buildPublicComponentEntries(root, fileInfoByName, loadPublicComponentExports(root))
}

export function buildPublicComponentEntries(root, fileInfoByName, publicExports) {
  const publicComponentNames = new Set(publicExports.all)
  const entriesByComponent = new Map()

  for (const fileInfo of fileInfoByName.values()) {
    const category = getCategoryForTypeName(fileInfo.typeName)
    if (category === 'Core' || category === 'Other') continue

    for (const propsInterface of fileInfo.propsInterfaces) {
      const component = propsInterfaceToComponentName(propsInterface)
      if (!component || !publicComponentNames.has(component) || entriesByComponent.has(component)) {
        continue
      }

      const slug = componentSlug(component)
      const testGroup = categoryTestGroup(category)
      entriesByComponent.set(component, {
        component,
        category,
        slug,
        testGroup,
        typeModule: fileInfo.fileName.replace(/\.ts$/, ''),
        packageSubpath: getComponentPackageSubpath(component),
        packageTarget: getComponentPackageTarget(component),
        props: `shared/props/${testGroup}.md#${slug}`,
        examples: `examples/${testGroup}.md#${slug}`,
        typeSource: `packages/core/src/types/${fileInfo.fileName}`,
        propsInterfaces: [propsInterface],
        sourceFiles: [`packages/core/src/types/${fileInfo.fileName}`]
      })
    }
  }

  for (const component of publicExports.all) {
    const frameworkInfo = FRAMEWORK_COMPONENTS[component]
    if (!frameworkInfo) continue

    const category = frameworkInfo.category
    const slug = componentSlug(component)
    const testGroup = categoryTestGroup(category)
    entriesByComponent.set(component, {
      component,
      category,
      slug,
      testGroup,
      typeModule: frameworkInfo.typeSource,
      packageSubpath: getComponentPackageSubpath(component),
      packageTarget: getComponentPackageTarget(component),
      props: `shared/props/${testGroup}.md#${slug}`,
      examples: `examples/${testGroup}.md#${slug}`,
      ...frameworkInfo
    })
  }

  for (const component of publicExports.all) {
    if (entriesByComponent.has(component)) continue

    const slug = componentSlug(component)
    entriesByComponent.set(component, {
      component,
      category: 'Other',
      slug,
      testGroup: 'other',
      typeModule: 'unknown',
      packageSubpath: getComponentPackageSubpath(component),
      packageTarget: getComponentPackageTarget(component),
      props: `shared/props/other.md#${slug}`,
      examples: `examples/other.md#${slug}`,
      typeSource: 'unknown',
      propsInterfaces: []
    })
  }

  return [...entriesByComponent.values()].sort(
    (a, b) => a.category.localeCompare(b.category) || a.component.localeCompare(b.component)
  )
}

export function buildTigercatContext7(componentRows, skillFiles = []) {
  const components = {}
  const componentIndex = {}

  for (const row of componentRows) {
    const slug = row.slug || componentSlug(row.component)
    const testGroup = row.testGroup || categoryTestGroup(row.category)
    const references = {
      componentIndex: 'skills/tigercat/references/component-index.md',
      props: row.docProps || `skills/tigercat/references/${row.props.split('#')[0]}`,
      examples: row.docExamples || `skills/tigercat/references/${row.examples.split('#')[0]}`,
      react: 'skills/tigercat/references/react/index.md',
      vue: 'skills/tigercat/references/vue/index.md'
    }

    components[row.component] = {
      name: row.component,
      aliases: Object.entries(COMPONENT_ROUTE_ALIASES)
        .filter(([, targets]) => targets.includes(row.component))
        .map(([alias]) => alias),
      category: row.category,
      slug,
      testGroup,
      packageSubpath: getComponentPackageSubpath(row.component),
      packageTarget: getComponentPackageTarget(row.component),
      typeSource: row.typeSource,
      sourceFiles: row.sourceFiles || [],
      propsInterfaces: row.propsInterfaces || [],
      frameworks: ['react', 'vue'],
      references
    }

    componentIndex[testGroup] ??= {
      props: `skills/tigercat/references/shared/props/${testGroup}.md`,
      vue: references.vue,
      react: references.react,
      components: [],
      examples: `skills/tigercat/references/examples/${testGroup}.md`
    }
    componentIndex[testGroup].components.push(row.component)
  }

  for (const entry of Object.values(componentIndex)) {
    entry.components.sort((a, b) => a.localeCompare(b))
  }

  return {
    url: 'https://context7.com/expcat/tigercat',
    public_key: 'pk_FJkrJukw2qS9fFqa8Lt4m',
    generated_by: 'pnpm docs:api',
    component_count: Object.keys(components).length,
    reference_paths: {
      skill_index: 'skills/tigercat/SKILL.md',
      component_index: 'skills/tigercat/references/component-index.md',
      api_summary: 'skills/tigercat/references/shared/api-summary.md',
      glossary: 'skills/tigercat/references/shared/glossary.md',
      patterns: 'skills/tigercat/references/shared/patterns/common.md',
      shared_props: 'skills/tigercat/references/shared/props',
      examples: 'skills/tigercat/references/examples',
      react: 'skills/tigercat/references/react/index.md',
      vue: 'skills/tigercat/references/vue/index.md'
    },
    // 全部 skill markdown 清单：MCP 远程模式无法列目录，靠它构建 allow-list。
    skill_files: skillFiles,
    aliases: COMPONENT_ROUTE_ALIASES,
    command_apis: {
      notification: {
        name: 'notification',
        title: 'Imperative notification API',
        topic: 'commandApis',
        references: TIGERCAT_TOPIC_ROUTES.commandApis.references
      },
      Message: {
        name: 'Message',
        title: 'Imperative message API',
        topic: 'commandApis',
        references: TIGERCAT_TOPIC_ROUTES.commandApis.references
      },
      LoadingBar: {
        name: 'LoadingBar',
        title: 'Imperative loading bar API',
        topic: 'commandApis',
        references: TIGERCAT_TOPIC_ROUTES.commandApis.references
      }
    },
    topics: TIGERCAT_TOPIC_ROUTES,
    component_index: componentIndex,
    components
  }
}

export function formatComponentIndexType(typeSource) {
  return typeSource
    .replace(/^packages\/core\/src\/types\//, '')
    .replace(/packages\/[^/]+\/src\/components\//g, '')
    .replace(/ and /g, ', ')
}

export function componentSlug(component) {
  return pascalToKebab(component)
}

export function categoryTestGroup(category) {
  return CATEGORY_SLUGS[category] || String(category || 'other').toLowerCase()
}

/**
 * Deleted compat names. `tigercat migrate` reads this list. Do not copy it.
 * Values are the 3.0 names. Import specifier replacements are separate.
 */
export const REMOVED_PUBLIC_NAMES = {
  Kanban: 'TaskBoard',
  ImageViewer: 'ImagePreview',
  DonutChart: 'PieChart',
  Stepper: 'InputNumber',
  DonutChartProps: 'PieChartProps',
  TigerLocaleStepper: 'TigerLocaleInputNumber'
}

/**
 * Removed names whose replacement differs between packages, keyed by the
 * tigercat package suffix. Vue only exports the Vue-prefixed props types, so
 * emitting the core/react name there would break the migrated import.
 */
export const REMOVED_PUBLIC_NAMES_BY_PACKAGE = {
  KanbanProps: { vue: 'VueTaskBoardProps', react: 'TaskBoardProps', core: 'TaskBoardProps' },
  StepperProps: { vue: 'VueInputNumberProps', react: 'InputNumberProps', core: 'InputNumberProps' }
}

/** Old import specifiers rewritten by `tigercat migrate`. */
export const REMOVED_IMPORT_SPECIFIERS = {
  '@expcat/tigercat-core/tailwind/modern': '@expcat/tigercat-core/tailwind'
}

/**
 * Removed DatePicker locale paths. Each `locales/<id>` module exports one
 * locale object whose `datePicker` field is the old preset, and the registry
 * is gone, so `tigercat migrate` keeps declarations on these paths and
 * reports them. A side-effect import of a published locale id is the only
 * form it rewrites, to `replacement/<id>`.
 */
export const REMOVED_DATEPICKER_LOCALES = {
  specifier: '@expcat/tigercat-core/datepicker-locales',
  replacement: '@expcat/tigercat-core/locales',
  localeIds: CORE_LOCALE_IDS
}
