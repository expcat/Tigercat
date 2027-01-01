import { init, parse } from 'es-module-lexer'
import type { DemoLang } from '../app-config'
import type { DemoFramework, DemoModuleMeta, DemoRuntimeUrls, DemoSandboxEvent } from './types'
import { RESIZE_OBSERVER_LOOP } from './sandbox-errors'

interface SandboxDocumentOptions {
  framework: DemoFramework
  meta: DemoModuleMeta
  js: string
  css: string
  imports: string[]
  runtimeUrls: DemoRuntimeUrls
  stylesheetUrl: string
  channelId: string
  lang: DemoLang
  theme: string
  colorScheme: 'light' | 'dark'
  cssVars: string
  modules?: Record<string, string>
  /** Load `@tailwindcss/browser` Wasm. Stock demos already have parent CSS. */
  enableTailwindJit?: boolean
}

function isHiddenOverlay(node: Element): boolean {
  if (!(node instanceof HTMLElement)) return true
  if (node.hidden || node.getAttribute('aria-hidden') === 'true') return true
  const view = node.ownerDocument.defaultView
  if (!view) return false
  const style = view.getComputedStyle(node)
  return style.display === 'none' || style.visibility === 'hidden'
}

/** Side drawers pin both edges, so their box is the iframe rather than content. */
function panelStretchesToViewport(panel: Element): boolean {
  const view = panel.ownerDocument.defaultView
  if (!view) return false
  const style = view.getComputedStyle(panel)
  if (style.position !== 'absolute' && style.position !== 'fixed') return false
  const top = Number.parseFloat(style.top)
  const bottom = Number.parseFloat(style.bottom)
  return Number.isFinite(top) && Number.isFinite(bottom) && top <= 1 && bottom <= 1
}

/**
 * Dialogs cap themselves with `max-height: 90dvh` and `flex-1` bodies, which
 * collapse to the current iframe. Relax those caps for one measurement so the
 * frame can grow to the panel, then shrink when it closes.
 */
function measureUnconstrainedPanelBottom(panel: HTMLElement, scrollY: number): number {
  const view = panel.ownerDocument.defaultView
  const nodes = [panel, ...panel.querySelectorAll<HTMLElement>('*')]
  const saved = nodes.map((node) => node.style.cssText)
  for (const node of nodes) {
    if (!view) break
    const style = view.getComputedStyle(node)
    const maxHeight = style.maxHeight
    const limitedByViewport =
      /(?:d|s|l)?vh\b/.test(maxHeight) ||
      (maxHeight.endsWith('px') && Number.parseFloat(maxHeight) <= (view.innerHeight || 0))
    if (limitedByViewport) node.style.maxHeight = 'none'
    if (
      style.overflowY === 'auto' ||
      style.overflowY === 'scroll' ||
      style.overflowY === 'hidden'
    ) {
      node.style.overflow = 'visible'
    }
    if (style.flexGrow !== '0') {
      node.style.flexGrow = '0'
      node.style.flexBasis = 'auto'
    }
  }
  const box = panel.getBoundingClientRect()
  const parent = panel.parentElement
  const parentStyle = parent && view ? view.getComputedStyle(parent) : null
  const padding =
    (Number.parseFloat(parentStyle?.paddingTop ?? '') || 0) +
    (Number.parseFloat(parentStyle?.paddingBottom ?? '') || 0)
  const bottom = Math.max(box.bottom + scrollY, box.height + padding)
  nodes.forEach((node, index) => {
    node.style.cssText = saved[index] ?? ''
  })
  return bottom
}

/**
 * Content height of a demo iframe. `html, body { min-height: 100% }` stretches
 * the document to the current frame. Clearing that min-height lets
 * `body.scrollHeight` fall back to in-flow content, but `html.scrollHeight`
 * stays at least the iframe viewport, so it cannot be used or the frame never
 * shrinks. Open overlays are included so the frame can grow, then shrink again.
 * Viewport-filling shells (modal / drawer) contribute their panel, not the
 * stretched iframe, so a closed trigger stays short. Fixed message and
 * notification toasts do not affect scrollHeight, so an open stack is
 * measured from its box.
 * `reserveSandboxToastClearance` shifts in-flow content out from under that
 * stack before this measurement, so the frame grows below the toast instead
 * of leaving demo controls underneath it.
 */
export function measureSandboxContentHeight(doc: Document): number {
  const html = doc.documentElement
  const body = doc.body
  if (!html || !body) return 0
  const htmlMin = html.style.minHeight
  const bodyMin = body.style.minHeight
  html.style.minHeight = '0'
  body.style.minHeight = '0'
  let height = body.scrollHeight
  const view = doc.defaultView
  const scrollY = view?.scrollY ?? 0
  // Keep this literal equal to DEMO_OVERLAY_STAGE_HEIGHT. The function is
  // copied into the iframe via toString(), so it cannot close over imports.
  const overlayStageHeight = 720
  for (const node of doc.querySelectorAll('[data-tiger-overlay-layer]')) {
    if (isHiddenOverlay(node)) continue
    const box = node.getBoundingClientRect()
    height = Math.max(height, box.bottom + scrollY)
    for (const child of node.querySelectorAll('*')) {
      const childBox = child.getBoundingClientRect()
      if (childBox.height > 0) height = Math.max(height, childBox.bottom + scrollY)
    }
    const panel = node.querySelector(
      '[data-tiger-modal]:not([data-tiger-overlay-layer]), [data-tiger-drawer]:not([data-tiger-overlay-layer])'
    )
    if (!(panel instanceof HTMLElement)) continue
    if (panelStretchesToViewport(panel)) {
      height = Math.max(height, overlayStageHeight)
      continue
    }
    height = Math.max(height, measureUnconstrainedPanelBottom(panel, scrollY))
  }
  for (const node of doc.querySelectorAll(
    '[data-tiger-message-container], [data-tiger-notification-container]'
  )) {
    if (isHiddenOverlay(node)) continue
    const box = node.getBoundingClientRect()
    if (box.height > 0) height = Math.max(height, box.bottom + scrollY)
  }
  html.style.minHeight = htmlMin
  body.style.minHeight = bodyMin
  return Math.ceil(height)
}

/**
 * Fixed message and notification stacks paint over the iframe viewport and
 * do not push layout. Pad `#root` so the demo controls clear the stack.
 */
export function reserveSandboxToastClearance(doc: Document): void {
  const root = doc.getElementById('root')
  if (!root) return
  const view = doc.defaultView
  let topInset = 0
  let bottomInset = 0
  for (const node of doc.querySelectorAll(
    '[data-tiger-message-container], [data-tiger-notification-container]'
  )) {
    if (isHiddenOverlay(node)) continue
    const box = node.getBoundingClientRect()
    if (box.height <= 0) continue
    const position =
      node.getAttribute('data-tiger-message-position') ??
      node.getAttribute('data-tiger-notification-position') ??
      'top'
    if (position.startsWith('bottom')) {
      const viewport = view?.innerHeight ?? box.bottom
      bottomInset = Math.max(bottomInset, Math.max(0, viewport - box.top))
    } else {
      topInset = Math.max(topInset, box.bottom)
    }
  }
  const gap = 8
  const body = doc.body
  const bodyStyle = body && view ? view.getComputedStyle(body) : null
  const bodyPadTop = Number.parseFloat(bodyStyle?.paddingTop ?? '') || 0
  const bodyPadBottom = Number.parseFloat(bodyStyle?.paddingBottom ?? '') || 0
  const topNeeded = topInset > 0 ? Math.max(0, Math.ceil(topInset - bodyPadTop + gap)) : 0
  const bottomNeeded =
    bottomInset > 0 ? Math.max(0, Math.ceil(bottomInset - bodyPadBottom + gap)) : 0
  root.style.paddingTop = topNeeded > 0 ? `${topNeeded}px` : ''
  root.style.paddingBottom = bottomNeeded > 0 ? `${bottomNeeded}px` : ''
}

function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/-->/g, '--\\u003e')
}

function resolveTigercatRuntimeUrl(specifier: string, urls: DemoRuntimeUrls): string {
  const match = /^@expcat\/tigercat-(?:react|vue)\/([^/]+)$/.exec(specifier)
  if (match) {
    const subpathUrl = urls[`tigercat-${match[1]}`]
    if (subpathUrl) return subpathUrl
  }
  return urls.tigercat
}

function createImportMap(
  framework: DemoFramework,
  imports: string[],
  urls: DemoRuntimeUrls
): Record<string, string> {
  const map: Record<string, string> = {}
  const allImports = new Set(imports)

  if (framework === 'react') {
    allImports.add('react')
    allImports.add('react/jsx-runtime')
    allImports.add('react-dom')
    allImports.add('react-dom/client')
    allImports.add('@demo-runtime/context')
  } else {
    allImports.add('vue')
  }
  allImports.add('@demo-shared/tiger-locale')

  for (const specifier of allImports) {
    if (specifier === 'react') map[specifier] = urls.framework
    else if (specifier === 'react/jsx-runtime') map[specifier] = urls.jsxRuntime ?? ''
    else if (specifier === 'react-dom') map[specifier] = urls.renderer ?? ''
    else if (specifier === 'react-dom/client') map[specifier] = urls.renderer ?? ''
    else if (specifier === 'vue') map[specifier] = urls.framework
    else if (specifier === '@demo-runtime/context') map[specifier] = urls.context ?? ''
    else if (specifier.startsWith('@demo-shared/')) map[specifier] = urls.shared
    else if (specifier.startsWith('@expcat/tigercat-react'))
      map[specifier] = resolveTigercatRuntimeUrl(specifier, urls)
    else if (specifier.startsWith('@expcat/tigercat-vue'))
      map[specifier] = resolveTigercatRuntimeUrl(specifier, urls)
    else if (specifier.startsWith('@expcat/tigercat-core/locales/')) map[specifier] = urls.shared
    else if (specifier === '@expcat/tigercat-core/icons/registry')
      map[specifier] = urls.iconsRegistry
    else if (specifier.startsWith('@expcat/tigercat-core')) map[specifier] = urls.core
  }

  return Object.fromEntries(Object.entries(map).filter(([, value]) => value))
}

async function readSandboxResource(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`无法加载示例资源：${url} (${response.status})`)
  return response.text()
}

interface ModuleImportRecord {
  s: number
  e: number
  d: number
  n: string | undefined
}

interface ParsedModuleSource {
  source: string
  records: ModuleImportRecord[]
}

// Content-hashed production assets are immutable per URL. Only share source and
// lexer records across documents; per-document ids and module rewriting stay local.
const MAX_CACHED_MODULES = 512
const MAX_CACHED_STYLESHEETS = 64
const moduleSourceCache = new Map<string, Promise<ParsedModuleSource>>()
const stylesheetCache = new Map<string, Promise<string>>()

function contentHashedAssetKey(url: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(url, typeof location === 'undefined' ? undefined : location.href)
  } catch {
    return null
  }
  if (parsed.search || parsed.hash) return null
  if (!/(?:^|\/)assets\/(?:[^/]+\/)*[^/]+-[A-Za-z0-9_-]{8,}\.(?:js|css)$/.test(parsed.pathname)) {
    return null
  }
  return parsed.href
}

const HASHED_JS_ASSET_PATH = /(?:^|\/)assets\/(?:[^/]+\/)*[^/]+-[A-Za-z0-9_-]{8,}\.js$/
const SITE_ENTRY_ASSET_PATH = /(?:^|\/)assets\/(?:index|registry)-[A-Za-z0-9_-]{8,}\.js$/

function isHttpUrl(parsed: URL): boolean {
  return parsed.protocol === 'http:' || parsed.protocol === 'https:'
}

/** Deployment base derived from an `/assets/` runtime module URL. */
function siteBaseHref(moduleUrl: string): string {
  const parsed = new URL(moduleUrl)
  const assetIndex = parsed.pathname.indexOf('/assets/')
  if (assetIndex >= 0) return parsed.origin + parsed.pathname.slice(0, assetIndex + 1)
  return new URL('./', parsed).href
}

function isSiteEntryUrl(href: string): boolean {
  const parsed = new URL(href)
  if (SITE_ENTRY_ASSET_PATH.test(parsed.pathname)) return true
  if (typeof document === 'undefined' || typeof location === 'undefined') return false
  for (const script of document.querySelectorAll('script[type="module"][src]')) {
    const src = script.getAttribute('src')
    if (src && new URL(src, location.href).href === parsed.href) return true
  }
  return false
}

/** Only immutable, same-origin production chunks under `/assets/` are safe to pull into the closure. */
function isInlineableRootAsset(
  parsed: URL,
  moduleUrl: string,
  allowedOrigins: Set<string>
): boolean {
  if (!isHttpUrl(parsed) || parsed.search || parsed.hash) return false
  if (!HASHED_JS_ASSET_PATH.test(parsed.pathname) || isSiteEntryUrl(parsed.href)) return false
  return parsed.origin === new URL(moduleUrl).origin && allowedOrigins.has(parsed.origin)
}

function resolveRootModuleSpecifier(
  specifier: string,
  moduleUrl: string,
  allowedOrigins: Set<string>
): { inlineUrl: string } | { externalUrl: string } {
  const parsed = new URL(specifier, moduleUrl)
  if (!isHttpUrl(parsed)) return { externalUrl: specifier }
  if (isInlineableRootAsset(parsed, moduleUrl, allowedOrigins)) return { inlineUrl: parsed.href }
  return { externalUrl: parsed.href }
}

const PRELOAD_DEP_ARRAY = /,\s*\[([^\]]*assets\/[^\]]*)\]\s*\)/g
const DEP_LITERAL = /["'`]([^"'`]*assets\/[^"'`]+)["'`]/g

/** Candidate chunk URLs listed in preload call dependency arrays, skipping the global `m.f` table. */
function collectPreloadDepCandidates(source: string, moduleUrl: string): string[] {
  if (isSiteEntryUrl(moduleUrl) || !source.includes('import(')) return []
  const baseHref = siteBaseHref(moduleUrl)
  const candidates = new Set<string>()
  for (const arrayMatch of source.matchAll(PRELOAD_DEP_ARRAY)) {
    for (const match of arrayMatch[1].matchAll(DEP_LITERAL)) {
      const raw = match[1]
      try {
        if (raw.startsWith('http:') || raw.startsWith('https:')) {
          candidates.add(new URL(raw).href)
        } else if (raw.startsWith('./') || raw.startsWith('../')) {
          candidates.add(new URL(raw, moduleUrl).href)
        } else if (raw.startsWith('/')) {
          candidates.add(new URL(raw, moduleUrl).href)
        } else {
          candidates.add(new URL(raw, baseHref).href)
        }
      } catch {
        // Ignore non-URL literals.
      }
    }
  }
  return [...candidates]
}

/** Rewrite `import.meta.resolve` only in Vite's preload helper so blob modules resolve via import map. */
function rewritePreloadHelperResolve(
  source: string,
  urlToId: Map<string, string>,
  moduleUrl: string
): string {
  const table: Record<string, string> = {}
  for (const [url, id] of urlToId) table[url] = id
  const resolver =
    'const __sandboxModuleIds = ' +
    JSON.stringify(table) +
    '\n' +
    'const __sandboxSiteBase = ' +
    JSON.stringify(siteBaseHref(moduleUrl)) +
    '\n' +
    'const __sandboxModuleBase = ' +
    JSON.stringify(moduleUrl) +
    '\n' +
    'let __sandboxFallbackBlob = ""\n' +
    'const __sandboxResolveDep = function (specifier) {\n' +
    '  if (typeof specifier !== "string") return ""\n' +
    '  if (/^(?:blob|data):/.test(specifier)) return specifier\n' +
    '  const direct = /^https?:/.test(specifier) ? specifier : null\n' +
    '  const candidates = []\n' +
    '  try { candidates.push(direct || new URL(specifier, __sandboxModuleBase).href) } catch (e) {}\n' +
    '  if (!direct) candidates.push(__sandboxSiteBase + specifier.replace(/^\\/+/, ""))\n' +
    '  for (let i = 0; i < candidates.length; i++) {\n' +
    '    const id = __sandboxModuleIds[candidates[i]]\n' +
    '    if (id) return import.meta.resolve(id)\n' +
    '  }\n' +
    '  if (!__sandboxFallbackBlob) {\n' +
    '    __sandboxFallbackBlob = URL.createObjectURL(new Blob(["export {}"], { type: "text/javascript" }))\n' +
    '  }\n' +
    '  return __sandboxFallbackBlob\n' +
    '}\n'

  const [records] = parse(source)
  let next = source
  for (const record of [...records].reverse()) {
    if (record.d !== -2) continue
    const token = source.slice(record.s, record.e)
    if (token !== 'import.meta') continue
    const tail = /^\s*\.\s*resolve\b/.exec(source.slice(record.e))
    if (!tail) continue
    next = next.slice(0, record.s) + '__sandboxResolveDep' + next.slice(record.e + tail[0].length)
  }
  return resolver + next
}

function trimCache<V>(cache: Map<string, V>, limit: number): void {
  while (cache.size > limit) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    cache.delete(oldest)
  }
}

async function readParsedModule(url: string): Promise<ParsedModuleSource> {
  await init
  const source = await readSandboxResource(url)
  const [imports] = parse(source)
  return {
    source,
    records: imports.map((record) => ({
      s: record.s,
      e: record.e,
      d: record.d,
      n: record.n
    }))
  }
}

function readRuntimeModule(url: string): Promise<ParsedModuleSource> {
  const key = contentHashedAssetKey(url)
  if (!key) return readParsedModule(url)
  const cached = moduleSourceCache.get(key)
  if (cached) {
    moduleSourceCache.delete(key)
    moduleSourceCache.set(key, cached)
    return cached
  }
  const pending = readParsedModule(url).catch((error: unknown) => {
    if (moduleSourceCache.get(key) === pending) moduleSourceCache.delete(key)
    throw error
  })
  moduleSourceCache.set(key, pending)
  trimCache(moduleSourceCache, MAX_CACHED_MODULES)
  return pending
}

const INLINE_CSS_EXPORT =
  /^\s*export\s+default\s+("(?:[^"\\]|\\[\s\S])*")\s*;?\s*(?:\/\/#[^\n]*\s*)?$/

function isCssModuleResponse(response: Response, text: string): boolean {
  const contentType = response.headers.get('content-type') ?? ''
  if (/javascript|ecmascript/i.test(contentType)) return true
  if (text.includes('__vite__updateStyle')) return true
  return /^\s*export\s+default\s+"/m.test(text)
}

/** `?url&inline` yields a data URI in Vite, so drop `url` before requesting the compiled CSS text. */
function inlineStylesheetUrl(url: string): string {
  const isAbsolute = /^[a-z][a-z\d+.-]*:/i.test(url)
  const parsed = new URL(url, 'http://sandbox.invalid')
  parsed.searchParams.delete('url')
  parsed.searchParams.set('inline', '')
  return isAbsolute ? parsed.href : parsed.pathname + parsed.search + parsed.hash
}

async function fetchStylesheet(url: string, depth = 0): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`无法加载示例资源：${url} (${response.status})`)
  const text = await response.text()
  // Production assets and style-element requests already return plain CSS.
  if (!isCssModuleResponse(response, text)) return text
  if (depth >= 2) throw new Error(`无法解析示例样式模块：${url}`)

  // Vite dev serves `?url` targets as JS HMR wrappers on plain fetch; `?inline` exports the CSS text.
  const inlineUrl = inlineStylesheetUrl(url)
  const inlineResponse = await fetch(inlineUrl)
  if (!inlineResponse.ok) {
    throw new Error(`无法加载示例资源：${inlineUrl} (${inlineResponse.status})`)
  }
  const inlineSource = await inlineResponse.text()
  const match = INLINE_CSS_EXPORT.exec(inlineSource)
  if (!match) {
    if (!isCssModuleResponse(inlineResponse, inlineSource)) return inlineSource
    throw new Error(`无法解析示例样式模块：${inlineUrl}`)
  }
  let decoded: unknown
  try {
    decoded = JSON.parse(match[1])
  } catch {
    throw new Error(`无法解析示例样式模块：${inlineUrl}`)
  }
  if (typeof decoded !== 'string' || decoded.includes('__vite__updateStyle')) {
    throw new Error(`无法解析示例样式模块：${inlineUrl}`)
  }
  // A `?url` wrapper may export a bare asset path instead of CSS; follow only CSS file paths.
  if (!decoded.startsWith('data:') && !/\s|[{}]/.test(decoded)) {
    try {
      const target = new URL(decoded, inlineUrl)
      if (/\.(?:css|less|scss|sass|styl|stylus|pcss|postcss)$/i.test(target.pathname)) {
        return fetchStylesheet(target.href, depth + 1)
      }
    } catch {
      // Treat non-URL strings as CSS text below.
    }
  }
  return decoded
}

function readStylesheet(url: string): Promise<string> {
  const key = contentHashedAssetKey(url)
  if (!key) return fetchStylesheet(url)
  const cached = stylesheetCache.get(key)
  if (cached) {
    stylesheetCache.delete(key)
    stylesheetCache.set(key, cached)
    return cached
  }
  const pending = fetchStylesheet(url).catch((error: unknown) => {
    if (stylesheetCache.get(key) === pending) stylesheetCache.delete(key)
    throw error
  })
  stylesheetCache.set(key, pending)
  trimCache(stylesheetCache, MAX_CACHED_STYLESHEETS)
  return pending
}

/** Fetch in the host, then let the opaque-origin frame create its own module blobs. */
async function inlineRuntimeModules(
  imports: Record<string, string>,
  productionAssets: boolean
): Promise<{
  imports: Record<string, string>
  modules: Record<string, string>
}> {
  await init
  const ids = new Map<string, string>()
  const urlToId = new Map<string, string>()
  const modules: Record<string, string> = {}
  const allowedOrigins = new Set<string>()
  for (const url of Object.values(imports)) {
    try {
      allowedOrigins.add(new URL(url).origin)
    } catch {
      // Ignore relative entries in tests.
    }
  }
  let pending: string[] = []
  const enqueue = (url: string): string => {
    const existing = ids.get(url)
    if (existing) return existing
    const id = `@demo-runtime/module-${ids.size}`
    ids.set(url, id)
    urlToId.set(url, id)
    pending.push(url)
    return id
  }
  const mappedImports = Object.fromEntries(
    Object.entries(imports).map(([specifier, url]) => [specifier, enqueue(url)])
  )
  const isPreloadHelper = (source: string): boolean =>
    source.includes('import.meta.resolve') && source.includes('vite:preloadError')
  while (pending.length > 0) {
    const batch = pending
    pending = []
    const batchSources = await Promise.all(
      batch.map(async (url) => {
        const parsed = await readRuntimeModule(url)
        return { url, ...parsed }
      })
    )
    for (const { url, source: originalSource, records } of batchSources) {
      if (!productionAssets) {
        let source = originalSource
        for (const record of [...records].reverse()) {
          if (!record.n || !/^(?:[./]|https?:)/.test(record.n)) continue
          const id = enqueue(new URL(record.n, url).href)
          const replacement = record.d === -1 ? id : JSON.stringify(id)
          source = `${source.slice(0, record.s)}${replacement}${source.slice(record.e)}`
        }
        modules[ids.get(url)!] = source
        continue
      }

      // Preload dependency arrays hold chunk paths that only `import.meta.resolve` reads at runtime.
      const depCandidates = isPreloadHelper(originalSource)
        ? []
        : collectPreloadDepCandidates(originalSource, url)
      for (const candidate of depCandidates) {
        const target = new URL(candidate)
        if (isInlineableRootAsset(target, url, allowedOrigins)) enqueue(target.href)
      }

      let source = originalSource
      for (const record of [...records].reverse()) {
        if (!record.n || !/^(?:[./]|https?:)/.test(record.n)) continue
        if (record.n.startsWith('/')) {
          const resolved = resolveRootModuleSpecifier(record.n, url, allowedOrigins)
          const value = 'inlineUrl' in resolved ? enqueue(resolved.inlineUrl) : resolved.externalUrl
          const replacement = record.d === -1 ? value : JSON.stringify(value)
          source = `${source.slice(0, record.s)}${replacement}${source.slice(record.e)}`
          continue
        }
        const id = enqueue(new URL(record.n, url).href)
        const replacement = record.d === -1 ? id : JSON.stringify(id)
        source = `${source.slice(0, record.s)}${replacement}${source.slice(record.e)}`
      }
      modules[ids.get(url)!] = source
    }
  }

  // Preload helpers call `import.meta.resolve` at click time, after module ids are final.
  // Re-run with the complete id table so every preload dep maps to its inlined module.
  if (productionAssets) {
    for (const url of ids.keys()) {
      const key = ids.get(url)!
      const source = modules[key]
      if (isPreloadHelper(source)) modules[key] = rewritePreloadHelperResolve(source, urlToId, url)
    }
  }
  return { imports: mappedImports, modules }
}

export async function createSandboxDocument(options: SandboxDocumentOptions): Promise<string> {
  const importMap = createImportMap(options.framework, options.imports, options.runtimeUrls)
  const htmlClass = options.colorScheme === 'dark' ? 'dark' : ''
  const tigerStyleAttr = options.theme ? ` data-tiger-theme="${options.theme}"` : ''
  const cssVarsAttr = options.cssVars ? ` style="${options.cssVars.replace(/"/g, '&quot;')}"` : ''
  const reactRefreshUrl =
    options.framework === 'react' && options.runtimeUrls.framework.includes('/src/')
      ? new URL('/@react-refresh', options.runtimeUrls.framework).href
      : null
  importMap['@demo-runtime/tigercat-shell'] =
    options.runtimeUrls.tigercatShell ?? options.runtimeUrls.tigercat
  importMap['@demo-runtime/shared'] = options.runtimeUrls.shared
  if (reactRefreshUrl) importMap['@demo-runtime/refresh'] = reactRefreshUrl
  if (options.enableTailwindJit) importMap['@demo-runtime/tailwind'] = options.runtimeUrls.tailwind
  const [runtime, stylesheet] = await Promise.all([
    inlineRuntimeModules(importMap, Boolean(contentHashedAssetKey(options.runtimeUrls.framework))),
    readStylesheet(options.stylesheetUrl)
  ])
  const reactRefreshPreamble = reactRefreshUrl
    ? `
        const RefreshRuntime = (await import('@demo-runtime/refresh')).default
        RefreshRuntime.injectIntoGlobalHook(window)
        window.$RefreshReg$ = () => {}
        window.$RefreshSig$ = () => (type) => type
        window.__vite_plugin_react_preamble_installed__ = true
      `
    : ''
  const featureFlagPreamble =
    options.framework === 'vue'
      ? `
        window.__VUE_OPTIONS_API__ = true
        window.__VUE_PROD_DEVTOOLS__ = false
        window.__VUE_PROD_HYDRATION_MISMATCH_DETAILS__ = false
      `
      : ''
  const mountCode =
    options.framework === 'react'
      ? `
        const ReactModule = await import('react')
        const React = ReactModule.default ?? ReactModule
        const { createRoot } = await import('react-dom/client')
        const Tiger = await import('@demo-runtime/tigercat-shell')
        const Shared = await import('@demo-runtime/shared')
        const Context = await import('@demo-runtime/context')
        const root = createRoot(document.getElementById('root'), { identifierPrefix: channelId + '-' })
        root.render(
          React.createElement(
            Context.LangContext.Provider,
            { value: { lang } },
            React.createElement(
              Tiger.ConfigProvider,
              { locale: Shared.getDemoTigerLocale(lang), theme, colorScheme },
              React.createElement(demo.default)
            )
          )
        )
      `
      : `
        const Vue = await import('vue')
        const Tiger = await import('@demo-runtime/tigercat-shell')
        const Shared = await import('@demo-runtime/shared')
        const Root = Vue.defineComponent({
          setup() {
            Vue.provide('demo-lang', Vue.ref(lang))
            return () => Vue.h(
              Tiger.ConfigProvider,
              { locale: Shared.getDemoTigerLocale(lang), theme, colorScheme },
              { default: () => Vue.h(demo.default) }
            )
          }
        })
        const app = Vue.createApp(Root)
        app.config.idPrefix = channelId + '-'
        app.mount('#root')
      `

  return `<!doctype html>
<html lang="${options.lang}" class="${htmlClass}"${tigerStyleAttr}${cssVarsAttr}>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob: http: https:; style-src 'unsafe-inline' http: https:; img-src data: blob: http: https:; font-src data: http: https:; media-src data: blob: http: https:; connect-src http: https:;" />
    <script>
      ;(function () {
        ${featureFlagPreamble}
        var imports = ${safeJson(runtime.imports)}
        var modules = ${safeJson({ ...runtime.modules, ...options.modules })}
        var urls = {}
        for (var spec in modules) {
          urls[spec] = URL.createObjectURL(
            new Blob([modules[spec]], { type: 'text/javascript' })
          )
        }
        for (var spec in imports) imports[spec] = urls[imports[spec]]
        var mapEl = document.createElement('script')
        mapEl.type = 'importmap'
        mapEl.textContent = JSON.stringify({ imports: { ...imports, ...urls } })
        document.head.appendChild(mapEl)
      })()
    </script>
    <style>${stylesheet}</style>
    <style>${options.css}</style>
    <style>html,body{margin:0;min-height:100%;background:transparent}body{padding:1rem;box-sizing:border-box}#root{min-height:1px}</style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module">
      const channelId = ${safeJson(options.channelId)}
      const lang = ${safeJson(options.lang)}
      const theme = ${safeJson(options.theme)}
      const colorScheme = ${safeJson(options.colorScheme)}
      const send = (event) => parent.postMessage({ channelId, ...event }, '*')
      const stringify = (value) => {
        try {
          if (typeof value === 'string') return value
          return JSON.stringify(value)
        } catch {
          return String(value)
        }
      }
      for (const level of ['log', 'info', 'warn', 'error']) {
        const original = console[level].bind(console)
        console[level] = (...args) => {
          original(...args)
          send({ type: 'console', level, message: args.map(stringify).join(' ') })
        }
      }
      window.addEventListener('error', (event) => {
        const message = event.error?.stack || event.message || ''
        if (typeof event.message === 'string' && ${RESIZE_OBSERVER_LOOP}.test(event.message)) {
          event.preventDefault()
          return
        }
        if (${RESIZE_OBSERVER_LOOP}.test(message)) return
        send({ type: 'runtime-error', message })
      })
      window.addEventListener('unhandledrejection', (event) => {
        const message = event.reason?.stack || stringify(event.reason)
        if (typeof message === 'string' && ${RESIZE_OBSERVER_LOOP}.test(message)) return
        send({ type: 'runtime-error', message })
      })
      ${isHiddenOverlay.toString()}
      ${panelStretchesToViewport.toString()}
      ${measureUnconstrainedPanelBottom.toString()}
      const measureSandboxContentHeight = ${measureSandboxContentHeight.toString()}
      const reserveSandboxToastClearance = ${reserveSandboxToastClearance.toString()}
      let lastSentHeight = 0
      let resizeFrame = 0
      const sendResize = () => {
        if (resizeFrame) return
        resizeFrame = window.requestAnimationFrame(() => {
          resizeFrame = 0
          const height = measureHeight()
          if (height === lastSentHeight) return
          lastSentHeight = height
          send({ type: 'resize', height })
        })
      }
      const mutationObserver = new MutationObserver(sendResize)
      const measureHeight = () => {
        reserveSandboxToastClearance(document)
        const height = measureSandboxContentHeight(document)
        mutationObserver.takeRecords()
        return height
      }
      new ResizeObserver(sendResize).observe(document.body)
      mutationObserver.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true
      })

      try {
        ${reactRefreshPreamble}
        ${options.enableTailwindJit ? "await import('@demo-runtime/tailwind')" : ''}
        const source = ${safeJson(options.js)}
        const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
        const demo = await import(url)
        if (!demo.default) throw new Error('示例入口必须默认导出组件')
        ${mountCode}
        send({ type: 'ready' })
      } catch (error) {
        send({ type: 'runtime-error', message: error?.stack || String(error) })
      }
    </script>
  </body>
</html>`
}

export function isSandboxEvent(value: unknown): value is DemoSandboxEvent {
  if (!value || typeof value !== 'object') return false
  const event = value as Partial<DemoSandboxEvent>
  return (
    typeof event.channelId === 'string' &&
    (event.type === 'ready' ||
      event.type === 'resize' ||
      event.type === 'console' ||
      event.type === 'runtime-error')
  )
}

export function getSandboxAttribute(meta: DemoModuleMeta): string {
  const tokens = new Set(['allow-scripts', 'allow-forms'])
  for (const permission of meta.permissions ?? []) {
    if (permission === 'downloads') tokens.add('allow-downloads')
    if (permission === 'modals') tokens.add('allow-modals')
    if (permission === 'popups') tokens.add('allow-popups')
  }
  return [...tokens].join(' ')
}
