/**
 * @vitest-environment happy-dom
 */

import { parse } from 'es-module-lexer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCompilerClient } from '../../examples/example/shared/playground/compiler-client'
import {
  createSandboxDocument,
  getSandboxAttribute,
  measureSandboxContentHeight,
  reserveSandboxToastClearance
} from '../../examples/example/shared/playground/sandbox'
import { DEMO_OVERLAY_STAGE_HEIGHT } from '../../examples/example/shared/playground/viewport'
import {
  diagnosticsIncludeWasmOutOfMemory,
  isBenignSandboxRuntimeError,
  isWasmOutOfMemoryError
} from '../../examples/example/shared/playground/sandbox-errors'
import type {
  DemoCompileRequest,
  DemoSourceBundle
} from '../../examples/example/shared/playground/types'

const WASM_OOM =
  'WebAssembly.instantiate(): Out of memory: Cannot allocate Wasm memory for new instance'

vi.mock('es-module-lexer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('es-module-lexer')>()
  return { ...actual, parse: vi.fn(actual.parse) }
})

const bundle: DemoSourceBundle = {
  entry: '/App.vue',
  files: { '/App.vue': '<template><div /></template>' },
  sourceHash: 'test'
}

function sandboxOptions(enableTailwindJit?: boolean) {
  return {
    framework: 'vue' as const,
    meta: { id: 'demo', title: 'Demo', entry: '/App.vue', order: 1 },
    js: 'export default {}',
    css: '',
    imports: [] as string[],
    runtimeUrls: {
      framework: 'https://example.test/vue.js',
      tigercat: 'https://example.test/tigercat.js',
      core: 'https://example.test/core.js',
      iconsRegistry: 'https://example.test/icons-registry.js',
      shared: 'https://example.test/shared.js',
      tailwind: 'https://example.test/tailwind.js'
    },
    stylesheetUrl: 'https://example.test/parent.css',
    channelId: 'channel-1',
    lang: 'zh-CN' as const,
    theme: 'classic',
    colorScheme: 'light' as const,
    cssVars: '',
    enableTailwindJit
  }
}

describe('example playground sandbox', () => {
  beforeEach(() => {
    vi.mocked(parse).mockClear()
    const sources: Record<string, string> = {
      '/parent.css': 'body { color: red }',
      '/vue.js': 'export const framework = true',
      '/tigercat.js': 'export { core } from "./core.js"',
      '/core.js': 'export const core = true',
      '/icons-registry.js': 'export const iconsRegistry = true',
      '/shared.js': 'export const shared = true',
      '/tailwind.js': 'globalThis.tailwindLoaded = true'
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const source = sources[new URL(url).pathname]
        return new Response(source ?? 'Not found', { status: source === undefined ? 404 : 200 })
      })
    )
  })

  afterEach(() => vi.unstubAllGlobals())

  it('keeps script and form support without granting access to the parent origin', () => {
    const tokens = getSandboxAttribute({
      ...sandboxOptions().meta,
      permissions: ['downloads', 'modals', 'popups', 'fullscreen']
    }).split(' ')
    expect(tokens).toContain('allow-scripts')
    expect(tokens).toContain('allow-forms')
    expect(tokens).not.toContain('allow-same-origin')
    expect(tokens).toContain('allow-downloads')
    expect(tokens).toContain('allow-modals')
    expect(tokens).toContain('allow-popups')
  })

  it('treats Chrome ResizeObserver loop notices as benign', () => {
    expect(
      isBenignSandboxRuntimeError('ResizeObserver loop completed with undelivered notifications.')
    ).toBe(true)
    expect(isBenignSandboxRuntimeError('TypeError: boom')).toBe(false)
  })

  it('detects Wasm out-of-memory compile diagnostics', () => {
    expect(isWasmOutOfMemoryError(WASM_OOM)).toBe(true)
    expect(diagnosticsIncludeWasmOutOfMemory([{ text: WASM_OOM }])).toBe(true)
    expect(diagnosticsIncludeWasmOutOfMemory([{ text: 'syntax error' }])).toBe(false)
  })

  it('measures content height instead of the stretched iframe', () => {
    document.body.innerHTML = '<div id="root" style="height:72px">demo</div>'
    document.documentElement.style.minHeight = '100%'
    document.body.style.minHeight = '100%'
    const scrollHeight = function (this: HTMLElement) {
      return this.style.minHeight === '0' ? 72 : 520
    }
    Object.defineProperty(document.body, 'scrollHeight', {
      configurable: true,
      get: scrollHeight
    })
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      configurable: true,
      get: scrollHeight
    })

    expect(measureSandboxContentHeight(document)).toBe(72)
    expect(document.documentElement.style.minHeight).toBe('100%')
    expect(document.body.style.minHeight).toBe('100%')

    Object.defineProperty(document.documentElement, 'scrollHeight', {
      configurable: true,
      get() {
        return 520
      }
    })
    expect(measureSandboxContentHeight(document)).toBe(72)

    const layer = document.createElement('div')
    layer.setAttribute('data-tiger-overlay-layer', '')
    layer.getBoundingClientRect = () =>
      ({
        bottom: 210,
        height: 120,
        top: 90,
        left: 0,
        right: 0,
        width: 0,
        x: 0,
        y: 90,
        toJSON() {
          return {}
        }
      }) as DOMRect
    document.body.appendChild(layer)
    expect(measureSandboxContentHeight(document)).toBe(210)

    const hidden = document.createElement('div')
    hidden.setAttribute('data-tiger-overlay-layer', '')
    hidden.hidden = true
    hidden.getBoundingClientRect = () =>
      ({
        bottom: 900,
        height: 900,
        top: 0,
        left: 0,
        right: 0,
        width: 0,
        x: 0,
        y: 0,
        toJSON() {
          return {}
        }
      }) as DOMRect
    document.body.appendChild(hidden)
    expect(measureSandboxContentHeight(document)).toBe(210)
  })

  it('sizes an open modal to its panel instead of the short iframe', () => {
    document.body.innerHTML = '<div id="root" style="height:72px">demo</div>'
    const layer = document.createElement('div')
    layer.setAttribute('data-tiger-overlay-layer', '')
    layer.setAttribute('data-tiger-modal-root', '')
    layer.getBoundingClientRect = () =>
      ({
        bottom: 120,
        height: 120,
        top: 0,
        left: 0,
        right: 0,
        width: 0,
        x: 0,
        y: 0,
        toJSON() {
          return {}
        }
      }) as DOMRect
    const panel = document.createElement('div')
    panel.setAttribute('data-tiger-modal', '')
    panel.style.maxHeight = '90px'
    panel.getBoundingClientRect = () => {
      const relaxed = panel.style.maxHeight === 'none'
      const height = relaxed ? 240 : 90
      return {
        bottom: 64 + height,
        height,
        top: 64,
        left: 0,
        right: 0,
        width: 0,
        x: 0,
        y: 64,
        toJSON() {
          return {}
        }
      } as DOMRect
    }
    layer.appendChild(panel)
    document.body.appendChild(layer)
    expect(measureSandboxContentHeight(document)).toBe(304)
    expect(panel.style.maxHeight).toBe('90px')
  })

  it('reserves a stage for an open side drawer that stretches to the iframe', () => {
    document.body.innerHTML = '<div id="root" style="height:72px">demo</div>'
    const layer = document.createElement('div')
    layer.setAttribute('data-tiger-overlay-layer', '')
    layer.setAttribute('data-tiger-drawer-root', '')
    const panel = document.createElement('div')
    panel.setAttribute('data-tiger-drawer', '')
    panel.style.position = 'absolute'
    panel.style.top = '0px'
    panel.style.bottom = '0px'
    layer.appendChild(panel)
    document.body.appendChild(layer)
    expect(measureSandboxContentHeight(document)).toBe(DEMO_OVERLAY_STAGE_HEIGHT)
  })

  it('includes an open message stack that is position fixed', () => {
    document.body.innerHTML = '<div id="root" style="height:72px">demo</div>'
    const toast = document.createElement('div')
    toast.setAttribute('data-tiger-message-container', '')
    toast.getBoundingClientRect = () =>
      ({
        bottom: 148,
        height: 104,
        top: 44,
        left: 0,
        right: 0,
        width: 0,
        x: 0,
        y: 44,
        toJSON() {
          return {}
        }
      }) as DOMRect
    document.body.appendChild(toast)
    expect(measureSandboxContentHeight(document)).toBe(148)

    toast.hidden = true
    expect(measureSandboxContentHeight(document)).toBe(72)
  })

  it('includes an open notification stack that is position fixed', () => {
    document.body.innerHTML = '<div id="root" style="height:72px">demo</div>'
    const toast = document.createElement('div')
    toast.setAttribute('data-tiger-notification-container', '')
    toast.getBoundingClientRect = () =>
      ({
        bottom: 160,
        height: 120,
        top: 40,
        left: 0,
        right: 0,
        width: 0,
        x: 0,
        y: 40,
        toJSON() {
          return {}
        }
      }) as DOMRect
    document.body.appendChild(toast)
    expect(measureSandboxContentHeight(document)).toBe(160)
  })

  it('pads the demo root so controls clear a fixed message stack', () => {
    document.body.innerHTML = '<div id="root" style="height:40px">demo</div>'
    document.body.style.paddingTop = '16px'
    document.body.style.paddingBottom = '16px'
    const toast = document.createElement('div')
    toast.setAttribute('data-tiger-message-container', '')
    toast.setAttribute('data-tiger-message-position', 'top')
    toast.getBoundingClientRect = () =>
      ({
        bottom: 68,
        height: 44,
        top: 24,
        left: 200,
        right: 420,
        width: 220,
        x: 200,
        y: 24,
        toJSON() {
          return {}
        }
      }) as DOMRect
    document.body.appendChild(toast)

    reserveSandboxToastClearance(document)
    expect(document.getElementById('root')?.style.paddingTop).toBe('60px')
    expect(document.getElementById('root')?.style.paddingBottom).toBe('')

    toast.hidden = true
    reserveSandboxToastClearance(document)
    expect(document.getElementById('root')?.style.paddingTop).toBe('')
  })

  it('pads the demo root above a bottom-fixed message stack', () => {
    document.body.innerHTML = '<div id="root">demo</div>'
    document.body.style.paddingBottom = '16px'
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 180 })
    const toast = document.createElement('div')
    toast.setAttribute('data-tiger-message-container', '')
    toast.setAttribute('data-tiger-message-position', 'bottom-left')
    toast.getBoundingClientRect = () =>
      ({
        bottom: 156,
        height: 44,
        top: 112,
        left: 24,
        right: 244,
        width: 220,
        x: 24,
        y: 112,
        toJSON() {
          return {}
        }
      }) as DOMRect
    document.body.appendChild(toast)

    reserveSandboxToastClearance(document)
    expect(document.getElementById('root')?.style.paddingBottom).toBe('60px')
    expect(document.getElementById('root')?.style.paddingTop).toBe('')
  })

  it('pads the demo root so controls clear a fixed notification stack', () => {
    document.body.innerHTML = '<div id="root" style="height:40px">demo</div>'
    document.body.style.paddingTop = '16px'
    const toast = document.createElement('div')
    toast.setAttribute('data-tiger-notification-container', '')
    toast.setAttribute('data-tiger-notification-position', 'top-left')
    toast.getBoundingClientRect = () =>
      ({
        bottom: 136,
        height: 112,
        top: 24,
        left: 24,
        right: 228,
        width: 204,
        x: 24,
        y: 24,
        toJSON() {
          return {}
        }
      }) as DOMRect
    document.body.appendChild(toast)

    reserveSandboxToastClearance(document)
    expect(document.getElementById('root')?.style.paddingTop).toBe('128px')
  })

  it('inlines the content-height measurement in the sandbox document', async () => {
    const stock = await createSandboxDocument(sandboxOptions())
    expect(stock).toContain('function measureSandboxContentHeight')
    expect(stock).toContain('data-tiger-overlay-layer')
    expect(stock).toContain('data-tiger-modal')
    expect(stock).toContain('data-tiger-message-container')
    expect(stock).toContain('data-tiger-notification-container')
    expect(stock).toContain('function reserveSandboxToastClearance')
    expect(stock).toContain('reserveSandboxToastClearance(document)')
    expect(stock).toContain(`overlayStageHeight = ${DEMO_OVERLAY_STAGE_HEIGHT}`)
  })

  it('sets Vue feature flags in the head script before importmap for Vue documents only', async () => {
    const flags = [
      'window.__VUE_OPTIONS_API__ = true',
      'window.__VUE_PROD_DEVTOOLS__ = false',
      'window.__VUE_PROD_HYDRATION_MISMATCH_DETAILS__ = false'
    ]
    const vueDoc = await createSandboxDocument(sandboxOptions())
    const head = vueDoc.slice(vueDoc.indexOf('<head>'), vueDoc.indexOf('</head>'))
    const headScript = head.slice(head.indexOf('<script>'), head.indexOf('</script>'))
    const importMapIndex = headScript.indexOf("mapEl.type = 'importmap'")
    expect(headScript.indexOf(';(function () {')).toBeGreaterThan(-1)
    expect(importMapIndex).toBeGreaterThan(-1)
    for (const flag of flags) {
      const index = headScript.indexOf(flag)
      expect(index).toBeGreaterThan(headScript.indexOf(';(function () {'))
      expect(index).toBeLessThan(importMapIndex)
    }
    expect(headScript.indexOf(flags[0])).toBeLessThan(headScript.indexOf('var imports ='))

    const reactDoc = await createSandboxDocument({
      ...sandboxOptions(),
      framework: 'react' as const
    })
    for (const flag of flags) {
      expect(reactDoc).not.toContain(flag)
    }
    expect(reactDoc).not.toContain('__VUE_OPTIONS_API__')
    expect(reactDoc).not.toContain('__VUE_PROD_DEVTOOLS__')
    expect(reactDoc).not.toContain('__VUE_PROD_HYDRATION_MISMATCH_DETAILS__')
  })

  it('stops self-triggered measurement frames while keeping app mutations observed', async () => {
    const srcdoc = await createSandboxDocument(sandboxOptions())
    const start = srcdoc.indexOf('const channelId =')
    const end = srcdoc.lastIndexOf('\n      try {')
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)

    document.body.innerHTML = '<div id="root" style="height:72px">demo</div>'
    const root = document.getElementById('root')!
    let contentHeight = 72
    Object.defineProperty(document.body, 'scrollHeight', {
      configurable: true,
      get: () => (document.body.style.minHeight === '0' ? contentHeight : 999)
    })

    const frames: FrameRequestCallback[] = []
    const posted: Array<Record<string, unknown>> = []
    const fakeWindow = {
      requestAnimationFrame: (callback: FrameRequestCallback) => {
        frames.push(callback)
        return frames.length
      },
      addEventListener: () => {}
    }
    const fakeConsole = { log() {}, info() {}, warn() {}, error() {} }
    class FakeResizeObserver {
      constructor(_callback: () => void) {}
      observe() {}
    }
    const bootstrap = new Function(
      'window',
      'parent',
      'console',
      'ResizeObserver',
      srcdoc.slice(start, end)
    ) as (
      w: typeof fakeWindow,
      p: { postMessage: (event: Record<string, unknown>) => void },
      c: typeof fakeConsole,
      r: typeof FakeResizeObserver
    ) => void
    bootstrap(
      fakeWindow,
      { postMessage: (event) => posted.push(event) },
      fakeConsole,
      FakeResizeObserver
    )

    const flushFrame = () => {
      for (const callback of frames.splice(0)) callback(0)
    }
    const settleMicrotasks = async () => {
      await Promise.resolve()
      await Promise.resolve()
    }

    root.setAttribute('data-ready', '1')
    await settleMicrotasks()
    expect(frames).toHaveLength(1)
    flushFrame()
    await settleMicrotasks()

    let selfTriggeredFrames = 0
    for (let i = 0; i < 5; i++) {
      selfTriggeredFrames += frames.length
      flushFrame()
      await settleMicrotasks()
    }
    expect(selfTriggeredFrames).toBe(0)
    expect(document.documentElement.style.minHeight).toBe('')
    expect(document.body.style.minHeight).toBe('')
    expect(posted).toEqual([{ channelId: 'channel-1', type: 'resize', height: 72 }])

    contentHeight = 200
    root.setAttribute('data-size', 'tall')
    await settleMicrotasks()
    expect(frames).toHaveLength(1)
    flushFrame()
    await settleMicrotasks()
    expect(frames).toHaveLength(0)

    contentHeight = 72
    root.appendChild(document.createElement('div'))
    await settleMicrotasks()
    expect(frames).toHaveLength(1)
    flushFrame()
    await settleMicrotasks()
    expect(frames).toHaveLength(0)
    expect(posted.map((event) => event.height)).toEqual([72, 200, 72])
  })

  it('maps the icons registry subpath to the module that exports rocketIcon', async () => {
    const { rocketIcon } =
      await import('../../examples/example/shared/playground/runtime-icons-registry')
    expect(rocketIcon.viewBox).toBe('0 0 24 24')
    expect(rocketIcon.paths.length).toBeGreaterThan(0)

    const doc = await createSandboxDocument({
      ...sandboxOptions(),
      imports: ['@expcat/tigercat-core/icons/registry', '@expcat/tigercat-core']
    })
    expect(doc).toContain('"@expcat/tigercat-core/icons/registry"')
    expect(doc).toContain('export const iconsRegistry = true')
    expect(doc).toContain('"@expcat/tigercat-core"')
    expect(doc).toContain('export const core = true')
  })

  it('maps framework subpaths to narrow entries and keeps root and core specifiers on their entries', async () => {
    const runtimeUrls = {
      ...sandboxOptions().runtimeUrls,
      tigercatShell: 'https://example.test/tigercat-shell.js',
      'tigercat-Button': 'https://example.test/subpath-button.js',
      'tigercat-AnchorLink': 'https://example.test/subpath-anchor.js',
      'tigercat-Menu': 'https://example.test/subpath-menu.js'
    }
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      if (url.endsWith('/parent.css')) return new Response('body { color: red }')
      if (url === runtimeUrls.framework) return new Response('export const framework = true')
      const bodies: Record<string, string> = {
        [runtimeUrls.tigercat]: 'export const entry = "root-barrel"',
        [runtimeUrls.tigercatShell]: 'export const entry = "shell-provider"',
        [runtimeUrls['tigercat-Button']]: 'export const entry = "button-only"',
        [runtimeUrls['tigercat-AnchorLink']]: 'export const entry = "anchor-group"',
        [runtimeUrls['tigercat-Menu']]: 'export const entry = "menu-group"',
        [runtimeUrls.shared]: 'export const locale = true',
        [runtimeUrls.core]: 'export const core = true'
      }
      const body = bodies[url]
      return new Response(body ?? 'Not found', { status: body ? 200 : 404 })
    })

    const doc = await createSandboxDocument({
      ...sandboxOptions(),
      runtimeUrls,
      imports: [
        '@expcat/tigercat-react/Button',
        '@expcat/tigercat-react/AnchorLink',
        '@expcat/tigercat-react/Menu',
        '@expcat/tigercat-react',
        '@expcat/tigercat-react/useFormController',
        '@expcat/tigercat-core',
        '@expcat/tigercat-core/locales/zh-CN'
      ]
    })
    const importsJson = /var imports = (\{.*?\})\n/.exec(doc)?.[1]
    const modulesJson = /var modules = (\{.*?\})\n/.exec(doc)?.[1]
    expect(importsJson && modulesJson).toBeTruthy()
    const imports = JSON.parse(importsJson!) as Record<string, string>
    const modules = JSON.parse(modulesJson!) as Record<string, string>
    const codeFor = (specifier: string) => modules[imports[specifier]] ?? ''

    expect(codeFor('@expcat/tigercat-react/Button')).toContain('"button-only"')
    expect(codeFor('@expcat/tigercat-react/AnchorLink')).toContain('"anchor-group"')
    expect(codeFor('@expcat/tigercat-react/Menu')).toContain('"menu-group"')
    expect(codeFor('@expcat/tigercat-react')).toContain('"root-barrel"')
    expect(codeFor('@expcat/tigercat-react/useFormController')).toContain('"root-barrel"')
    expect(codeFor('@expcat/tigercat-core')).toContain('export const core = true')
    expect(codeFor('@expcat/tigercat-core/locales/zh-CN')).toContain('export const locale = true')
  })

  it('mounts the shell from its narrow entry and resolves newly edited imports without the root entry', async () => {
    const runtimeUrls = {
      ...sandboxOptions().runtimeUrls,
      tigercatShell: 'https://example.test/tigercat-shell.js',
      'tigercat-Button': 'https://example.test/subpath-button.js',
      'tigercat-DatePicker': 'https://example.test/subpath-datepicker.js'
    }
    const fetched: string[] = []
    const bodies: Record<string, string> = {
      [runtimeUrls.tigercat]: 'export const entry = "root-barrel"',
      [runtimeUrls.tigercatShell]: 'export const entry = "shell-provider"',
      [runtimeUrls['tigercat-Button']]: 'export const entry = "button-only"',
      [runtimeUrls['tigercat-DatePicker']]: 'export const entry = "datepicker-only"',
      [runtimeUrls.shared]: 'export const shared = true'
    }
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input)
      fetched.push(url)
      if (url.endsWith('/parent.css')) return new Response('body { color: red }')
      if (url === runtimeUrls.framework) return new Response('export const framework = true')
      const body = bodies[url]
      return new Response(body ?? 'export {}', { status: body || url.endsWith('.css') ? 200 : 404 })
    })

    const stockDoc = await createSandboxDocument({
      ...sandboxOptions(),
      runtimeUrls,
      imports: ['@expcat/tigercat-react/Button']
    })
    expect(fetched).not.toContain(runtimeUrls.tigercat)
    const readMapping = (html: string) => {
      const imports = JSON.parse(/var imports = (\{.*?\})\n/.exec(html)?.[1] ?? '{}') as Record<
        string,
        string
      >
      const modules = JSON.parse(/var modules = (\{.*?\})\n/.exec(html)?.[1] ?? '{}') as Record<
        string,
        string
      >
      return (specifier: string) => modules[imports[specifier]] ?? ''
    }
    const stockCode = readMapping(stockDoc)
    expect(stockCode('@demo-runtime/tigercat-shell')).toContain('shell-provider')
    expect(stockCode('@expcat/tigercat-react/Button')).toContain('button-only')
    expect(stockDoc).not.toContain('root-barrel')

    const editedDoc = await createSandboxDocument({
      ...sandboxOptions(),
      runtimeUrls,
      imports: [
        '@expcat/tigercat-react/Button',
        '@expcat/tigercat-react/DatePicker',
        '@expcat/tigercat-react'
      ]
    })
    const editedCode = readMapping(editedDoc)
    expect(editedCode('@demo-runtime/tigercat-shell')).toContain('shell-provider')
    expect(editedCode('@expcat/tigercat-react/DatePicker')).toContain('datepicker-only')
    expect(editedCode('@expcat/tigercat-react')).toContain('root-barrel')
  })

  it('inlines runtime dependencies and styles, loading Tailwind only for edited demos', async () => {
    const stock = await createSandboxDocument(sandboxOptions())
    expect(stock).toContain('body { color: red }')
    expect(stock).toContain('export const core = true')
    expect(stock).not.toContain('https://example.test/')
    expect(stock).not.toContain('tailwindLoaded')

    const edited = await createSandboxDocument(sandboxOptions(true))
    expect(edited).toContain('globalThis.tailwindLoaded = true')
    expect(edited).not.toContain('https://example.test/')
  })

  it('terminates the compiler worker and retries once after Wasm OOM', async () => {
    let created = 0
    let attempts = 0

    const client = createCompilerClient(() => {
      created += 1
      return {
        onmessage: null,
        onmessageerror: null,
        onerror: null,
        postMessage(data: DemoCompileRequest) {
          attempts += 1
          queueMicrotask(() => {
            const payload =
              attempts === 1
                ? {
                    type: 'compile-error' as const,
                    requestId: data.requestId,
                    diagnostics: [{ text: WASM_OOM }]
                  }
                : {
                    type: 'compiled' as const,
                    requestId: data.requestId,
                    js: 'ok',
                    css: '',
                    imports: []
                  }
            this.onmessage?.({ data: payload } as MessageEvent)
          })
        },
        terminate() {}
      } as unknown as Worker
    })

    const result = await client.compile(bundle)
    expect(result.js).toBe('ok')
    expect(created).toBe(2)
    expect(attempts).toBe(2)
  })

  it('reads and parses shared hashed runtime assets once across concurrent documents with distinct imports', async () => {
    const prefix = 'https://cdn.example.test/Tigercat/react/assets'
    const hash = 'Ab12Cd34'
    const fileUrl = (name: string) => prefix + '/' + name + '-' + hash + '.js'
    const runtimeUrls = {
      framework: fileUrl('playground-framework'),
      renderer: fileUrl('playground-renderer'),
      jsxRuntime: fileUrl('playground-jsx'),
      context: fileUrl('playground-context'),
      tigercat: fileUrl('tigercat-root'),
      tigercatShell: fileUrl('tigercat-shell'),
      'tigercat-Button': fileUrl('tigercat-Button'),
      'tigercat-Modal': fileUrl('tigercat-Modal'),
      'tigercat-DatePicker': fileUrl('tigercat-DatePicker'),
      core: fileUrl('playground-core'),
      iconsRegistry: fileUrl('playground-icons'),
      shared: fileUrl('playground-shared'),
      tailwind: fileUrl('playground-tailwind')
    }
    const stylesheetUrl = prefix + '/sandbox-' + hash + '.css'
    const sharedChunkUrl = fileUrl('shared-chunk')
    const alphaUrl = fileUrl('alpha')
    const modalOnlyUrl = fileUrl('modal-only')
    const datepickerOnlyUrl = fileUrl('datepicker-only')
    const hashSuffix = '-' + hash + '.js'
    const bodies: Record<string, string> = {
      [runtimeUrls.framework]:
        'import { alpha } from "./alpha' + hashSuffix + '"\nexport const framework = alpha',
      [runtimeUrls.renderer]: 'export const renderer = "renderer"',
      [runtimeUrls.jsxRuntime]: 'export const jsx = "jsx"',
      [runtimeUrls.context]: 'export const ctx = "ctx"',
      [runtimeUrls.tigercat]: 'export const root = "root"',
      [runtimeUrls.tigercatShell]: 'export const shell = "shell"',
      [runtimeUrls['tigercat-Button']]:
        'export { value as Button } from "./shared-chunk' + hashSuffix + '"',
      [runtimeUrls['tigercat-Modal']]:
        'export const Modal = "modal-entry"; export { modalOnly } from "./modal-only' +
        hashSuffix +
        '"',
      [runtimeUrls['tigercat-DatePicker']]:
        'export { datepickerOnly as DatePicker } from "./datepicker-only' + hashSuffix + '"',
      [runtimeUrls.core]: 'export const core = "core"',
      [runtimeUrls.iconsRegistry]: 'export const icons = "icons"',
      [runtimeUrls.shared]: 'export const shared = "shared"',
      [runtimeUrls.tailwind]: 'export const tailwind = true',
      [sharedChunkUrl]: 'export const value = "shared-chunk-value"',
      [alphaUrl]: 'export const alpha = "alpha-from-framework"',
      [modalOnlyUrl]: 'export const modalOnly = "modal-only-value"',
      [datepickerOnlyUrl]: 'export const datepickerOnly = "datepicker-only-value"'
    }
    const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const href = String(input)
      const body = href === stylesheetUrl ? 'body { color: red }' : bodies[href]
      await Promise.resolve()
      return new Response(body ?? 'Not found', { status: body === undefined ? 404 : 200 })
    })
    vi.stubGlobal('fetch', fetchSpy)

    const base = sandboxOptions()
    const makeOptions = (channelId: string, imports: string[]) => ({
      ...base,
      framework: 'react' as const,
      runtimeUrls,
      stylesheetUrl,
      channelId,
      imports
    })
    const [docA, docB, docC] = await Promise.all([
      createSandboxDocument(
        makeOptions('ch-a', ['@expcat/tigercat-react/Button', '@expcat/tigercat-react/Modal'])
      ),
      createSandboxDocument(makeOptions('ch-b', ['@expcat/tigercat-react/DatePicker'])),
      createSandboxDocument(
        makeOptions('ch-c', ['@expcat/tigercat-react/Button', '@expcat/tigercat-react/Modal'])
      )
    ])

    const fetchCounts = new Map<string, number>()
    for (const call of fetchSpy.mock.calls) {
      const href = String(call[0])
      fetchCounts.set(href, (fetchCounts.get(href) ?? 0) + 1)
    }
    expect(fetchCounts.size).toBeGreaterThan(10)
    expect(fetchCounts.has(sharedChunkUrl)).toBe(true)
    for (const [href, count] of fetchCounts) {
      expect({ href, count }).toEqual({ href, count: 1 })
    }

    const parsedTexts = vi.mocked(parse).mock.calls.map(([source]) => source)
    expect(parsedTexts).toHaveLength(fetchCounts.size - 1)
    for (const [href] of fetchCounts) {
      if (href === stylesheetUrl) continue
      expect(parsedTexts.filter((item) => item === bodies[href])).toHaveLength(1)
    }

    const readDoc = (html: string) => {
      const imports = JSON.parse(/var imports = (\{.*?\})\n/.exec(html)?.[1] ?? '{}') as Record<
        string,
        string
      >
      const modules = JSON.parse(/var modules = (\{.*?\})\n/.exec(html)?.[1] ?? '{}') as Record<
        string,
        string
      >
      return { imports, modules }
    }
    const follow = (doc: ReturnType<typeof readDoc>, specifier: string): string => {
      const entryId = doc.imports[specifier]
      expect(entryId).toBeTruthy()
      const entryCode = doc.modules[entryId ?? ''] ?? ''
      const reExport = /from "(@demo-runtime\/module-\d+)"/.exec(entryCode)?.[1]
      return reExport ? (doc.modules[reExport] ?? '') : entryCode
    }
    const followRelative = (doc: ReturnType<typeof readDoc>, code: string): string => {
      const id = /from "(@demo-runtime\/module-\d+)"/.exec(code)?.[1]
      expect(id).toBeTruthy()
      return id ? (doc.modules[id] ?? '') : ''
    }
    const a = readDoc(docA)
    const b = readDoc(docB)
    const c = readDoc(docC)

    expect(follow(a, '@expcat/tigercat-react/Button')).toContain('shared-chunk-value')
    expect(follow(a, '@expcat/tigercat-react/Modal')).toContain('modal-only-value')
    expect(followRelative(a, a.modules[a.imports['@expcat/tigercat-react/Modal']])).toContain(
      'modal-only-value'
    )
    expect(followRelative(b, b.modules[b.imports['@expcat/tigercat-react/DatePicker']])).toContain(
      'datepicker-only-value'
    )
    expect(followRelative(a, a.modules[a.imports['react']])).toContain('alpha-from-framework')
    expect(followRelative(b, b.modules[b.imports['react']])).toContain('alpha-from-framework')
    expect(b.imports['react']).not.toBe(a.imports['react'])
    expect(Object.values(a.modules).some((code) => code.includes('datepicker-only-value'))).toBe(
      false
    )
    expect(Object.values(b.modules).some((code) => code.includes('modal-only-value'))).toBe(false)
    expect(c).toEqual(a)
    expect(docA).toContain('body { color: red }')
    expect(docB).toContain('body { color: red }')
  })

  it('evicts failed hashed resource promises so retry fetches and parses fresh content', async () => {
    const prefix = 'https://cdn.example.test/Tigercat/react/assets'
    const hash = 'Zy98Xw76'
    const retryUrl = prefix + '/retry-chunk-' + hash + '.js'
    const sheetUrl = prefix + '/retry-sheet-' + hash + '.css'
    const options = {
      ...sandboxOptions(),
      runtimeUrls: {
        ...sandboxOptions().runtimeUrls,
        tigercatShell: retryUrl
      },
      stylesheetUrl: sheetUrl
    }
    let failRequests = true
    let version = 1
    const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const href = String(input)
      if (href === retryUrl && failRequests) throw new TypeError('simulated network failure')
      if (href === sheetUrl && failRequests) return new Response('boom', { status: 500 })
      if (href === retryUrl) return new Response('export const v = ' + version, { status: 200 })
      if (href === sheetUrl) return new Response('body { --v: ' + version + ' }', { status: 200 })
      if (href.endsWith('parent.css')) return new Response('body { color: red }')
      return new Response('export const ok = true')
    })
    vi.stubGlobal('fetch', fetchSpy)

    await expect(createSandboxDocument(options)).rejects.toThrow()
    expect(fetchSpy.mock.calls.filter(([u]) => String(u) === retryUrl)).toHaveLength(1)
    expect(fetchSpy.mock.calls.filter(([u]) => String(u) === sheetUrl)).toHaveLength(1)

    failRequests = false
    version = 2
    const recovered = await createSandboxDocument(options)
    expect(fetchSpy.mock.calls.filter(([u]) => String(u) === retryUrl)).toHaveLength(2)
    expect(fetchSpy.mock.calls.filter(([u]) => String(u) === sheetUrl)).toHaveLength(2)
    expect(recovered).toContain('export const v = 2')
    expect(recovered).toContain('body { --v: 2 }')
    expect(vi.mocked(parse).mock.calls.filter(([s]) => s === 'export const v = 2')).toHaveLength(1)
  })

  it('keeps non-hashed dev resource URLs live across document rebuilds', async () => {
    const devJs = 'http://localhost:5174/src/playground/runtime-shared.ts'
    const devCss = 'http://localhost:5174/src/style.css'
    let live = 1
    const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const href = String(input)
      if (href === devJs) return new Response('export const live = "' + live + '"')
      if (href === devCss) return new Response('body { --live: ' + live + ' }')
      if (href.endsWith('parent.css')) return new Response('body { color: red }')
      return new Response('export const dep = true')
    })
    vi.stubGlobal('fetch', fetchSpy)
    const options = {
      ...sandboxOptions(),
      runtimeUrls: { ...sandboxOptions().runtimeUrls, shared: devJs },
      stylesheetUrl: devCss
    }
    const first = await createSandboxDocument(options)
    live = 2
    const second = await createSandboxDocument(options)
    expect(fetchSpy.mock.calls.filter(([u]) => String(u) === devJs)).toHaveLength(2)
    expect(fetchSpy.mock.calls.filter(([u]) => String(u) === devCss)).toHaveLength(2)
    const moduleBodies = (html: string) =>
      Object.values(
        JSON.parse(/var modules = (\{.*?\})\n/.exec(html)?.[1] ?? '{}') as Record<string, string>
      ).join('\n')
    expect(moduleBodies(first)).toContain('export const live = "1"')
    expect(moduleBodies(second)).toContain('export const live = "2"')
    expect(second).toContain('body { --live: 2 }')
  })

  it('passes plain CSS responses through and caches only hashed stylesheet URLs', async () => {
    const hashedCss = 'https://cdn.example.test/Tigercat/vue/assets/sandbox-A1b2C3d4.css'
    const liveCss = 'https://example.test/@fs/shared/sandbox.css'
    const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const href = String(input)
      if (href === hashedCss) {
        return new Response('body { --hashed: 1 } .block { display: block }', {
          headers: { 'content-type': 'text/css' }
        })
      }
      if (href === liveCss) {
        return new Response('body { --live-css: 1 }', { headers: { 'content-type': 'text/css' } })
      }
      return new Response('export const ok = true')
    })
    vi.stubGlobal('fetch', fetchSpy)

    await createSandboxDocument({ ...sandboxOptions(), stylesheetUrl: hashedCss })
    await createSandboxDocument({ ...sandboxOptions(), stylesheetUrl: hashedCss })
    const liveDoc = await createSandboxDocument({ ...sandboxOptions(), stylesheetUrl: liveCss })

    expect(fetchSpy.mock.calls.filter(([u]) => String(u) === hashedCss)).toHaveLength(1)
    expect(fetchSpy.mock.calls.filter(([u]) => String(u) === liveCss)).toHaveLength(1)
    expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('inline'))).toBe(false)
    expect(liveDoc).toContain('<style>body { --live-css: 1 }</style>')
  })

  it('unwraps Vite dev CSS JS wrappers through ?inline and keeps non-hashed CSS live', async () => {
    const devCss = 'http://localhost:5174/@fs/shared/sandbox.css'
    const inlineUrl = 'http://localhost:5174/@fs/shared/sandbox.css?inline='
    let live = 1
    const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const href = String(input)
      if (href === devCss) {
        const css = 'body { --live: ' + live + ' }'
        return new Response(
          'const __vite__css = ' +
            JSON.stringify(css) +
            '\n__vite__updateStyle(__vite__id, __vite__css)\n',
          { headers: { 'content-type': 'text/javascript' } }
        )
      }
      if (href === inlineUrl) {
        if (live === 2) {
          return new Response('body { --live: 2 }', { headers: { 'content-type': 'text/css' } })
        }
        const css = '.h-full { height: 100% } body { --live: 1 } /* "quoted" \\ */'
        return new Response('export default ' + JSON.stringify(css) + '\n', {
          headers: { 'content-type': 'text/javascript' }
        })
      }
      return new Response('export const dep = true')
    })
    vi.stubGlobal('fetch', fetchSpy)
    const options = { ...sandboxOptions(), stylesheetUrl: devCss }

    const first = await createSandboxDocument(options)
    live = 2
    const second = await createSandboxDocument(options)

    expect(fetchSpy.mock.calls.filter(([u]) => String(u) === devCss)).toHaveLength(2)
    expect(fetchSpy.mock.calls.filter(([u]) => String(u) === inlineUrl)).toHaveLength(2)
    const expectedFirst =
      '<style>.h-full { height: 100% } body { --live: 1 } /* "quoted" \\ */</style>'
    const expectedSecond = '<style>body { --live: 2 }</style>'
    expect(first).toContain(expectedFirst)
    expect(second).toContain(expectedSecond)
    const styleTags = second.match(/<style>[^<]*<\/style>/g) ?? []
    expect(styleTags).toHaveLength(3)
    for (const tag of styleTags) {
      expect(tag).not.toContain('__vite__updateStyle')
      expect(tag).not.toContain('export default')
    }
  })

  it('replaces the ?url query parameter with ?inline instead of a base64 url export', async () => {
    const urlModule = 'http://localhost:5174/@fs/shared/sandbox.css?url'
    const inlineUrl = 'http://localhost:5174/@fs/shared/sandbox.css?inline='
    const css = '.block { display: block } .h-full { height: 100% }'
    const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const href = String(input)
      if (href === urlModule) {
        return new Response('export default ' + JSON.stringify('http://localhost:5174/x.css'), {
          headers: { 'content-type': 'text/javascript' }
        })
      }
      if (href === inlineUrl) {
        return new Response('export default ' + JSON.stringify(css), {
          headers: { 'content-type': 'text/javascript' }
        })
      }
      return new Response('export const dep = true')
    })
    vi.stubGlobal('fetch', fetchSpy)
    const doc = await createSandboxDocument({ ...sandboxOptions(), stylesheetUrl: urlModule })
    expect(doc).toContain('<style>' + css + '</style>')
    const cssCalls = fetchSpy.mock.calls.map(([u]) => String(u)).filter((u) => u.includes('.css'))
    expect(cssCalls).toEqual([urlModule, inlineUrl])
  })

  it('rejects instead of inlining CSS module code when ?inline cannot yield pure CSS', async () => {
    const devCss = 'http://localhost:5174/src/style.css'
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const href = String(input)
        if (href === devCss) {
          return new Response('export default "' + devCss + '"', {
            headers: { 'content-type': 'application/javascript' }
          })
        }
        if (href.includes('inline')) {
          return new Response('export default __vite__updateStyle(1)', {
            headers: { 'content-type': 'text/javascript' }
          })
        }
        return new Response('export const ok = true')
      })
    )

    await expect(
      createSandboxDocument({ ...sandboxOptions(), stylesheetUrl: devCss })
    ).rejects.toThrow()
  })

  it('inlines site-base hashed dynamic chunks and maps Vite preload helper resolution without site entry chunks', async () => {
    const origin = 'https://o303-prod.example.test'
    const base = origin + '/Tigercat/vue/'
    const assets = base + 'assets/'
    const shellUrl = assets + 'playground-runtime/tigercat-shell-O3030001.js'
    const helperUrl = assets + 'playground-runtime/chunk-O3030001.js'
    const exportChunkUrl = assets + 'data-export-O3030002.js'
    const depChunkUrl = assets + 'shared-dep-O3030003.js'
    const nestedChunkUrl = assets + 'nested-O3030004.js'
    const siteEntryUrl = assets + 'index-O3030009.js'
    const extraUrl = assets + 'extra-O3030010.js'
    const runtimeUrls = {
      ...sandboxOptions().runtimeUrls,
      framework: assets + 'playground-runtime/playground-framework-O3030001.js',
      tigercat: shellUrl,
      tigercatShell: shellUrl,
      core: assets + 'playground-runtime/playground-core-O3030001.js',
      shared: assets + 'playground-runtime/playground-shared-O3030001.js',
      iconsRegistry: assets + 'playground-runtime/playground-icons-O3030001.js',
      tailwind: assets + 'playground-runtime/playground-tailwind-O3030001.js'
    }
    const bodies: Record<string, string> = {
      [shellUrl]:
        'import { t as preload } from "./chunk-O3030001.js"\n' +
        'export function run() { return preload(() => import("/Tigercat/vue/assets/data-export-O3030002.js"), ["assets/shared-dep-O3030003.js", "/Tigercat/vue/assets/index-O3030009.js", "assets/extra-O3030010.js"]) }\n' +
        'export default {}',
      [helperUrl]:
        'const seen = {}\n' +
        'const withBase = (p) => "/" + p\n' +
        'const resolveDep = (p) => import.meta.resolve ? import.meta.resolve(p) : new URL(p, import.meta.url).href\n' +
        'export const t = (fn, deps) => {\n' +
        '  const links = deps ? deps.map((dep) => { const url = resolveDep(withBase(dep)); seen[url] = 1; return url }) : []\n' +
        '  return Promise.resolve(links.length).then(() => {\n' +
        '    const evt = new Event("vite:preloadError", { cancelable: true })\n' +
        '    void evt\n' +
        '    return fn()\n' +
        '  })\n' +
        '}\n',
      [exportChunkUrl]:
        'import { nested } from "./nested-O3030004.js"\nexport const dataExportMarker = "o303-data-export" + nested',
      [depChunkUrl]: 'export const depMarker = "o303-shared-dep"',
      [nestedChunkUrl]: 'export const nested = "-nested-ok"',
      [extraUrl]: 'export const extraMarker = "o303-extra-dep"',
      [siteEntryUrl]: 'globalThis.__o303SiteEntryRan = true\nexport const siteEntry = true'
    }
    const fetched: string[] = []
    const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const href = String(input)
      fetched.push(href)
      if (href.endsWith('.css')) return new Response('body { color: red }')
      const body = bodies[href]
      return new Response(body ?? 'export const stub = 1', { status: 200 })
    })
    vi.stubGlobal('fetch', fetchSpy)

    const html = await createSandboxDocument({ ...sandboxOptions(), runtimeUrls })
    const imports = JSON.parse(/var imports = (\{.*?\})\n/.exec(html)?.[1] ?? '{}') as Record<
      string,
      string
    >
    const modules = JSON.parse(/var modules = (\{.*?\})\n/.exec(html)?.[1] ?? '{}') as Record<
      string,
      string
    >
    const allCode = Object.values(modules).join('\n')

    expect(allCode).toContain('o303-data-export')
    expect(allCode).toContain('o303-shared-dep')
    expect(allCode).toContain('-nested-ok')
    expect(allCode).toContain('o303-extra-dep')
    expect(fetched).toContain(extraUrl)
    expect(fetched).not.toContain(siteEntryUrl)
    expect(allCode).not.toContain('__o303SiteEntryRan')

    const shellCode = modules[imports['@demo-runtime/tigercat-shell']]
    const dynamicMatch = /import\("(@demo-runtime\/module-\d+)"\)/.exec(shellCode)
    expect(dynamicMatch).not.toBeNull()
    expect(shellCode).not.toContain('import("/Tigercat/')
    const exportCode = modules[dynamicMatch?.[1] ?? ''] ?? ''
    expect(exportCode).toContain('o303-data-export')
    expect(exportCode).not.toContain('./nested-O3030004.js')

    const helperCode =
      Object.values(modules).find((code) => code.includes('vite:preloadError')) ?? ''
    expect(helperCode).toContain('vite:preloadError')
    expect(helperCode).not.toContain('import.meta.resolve ? import.meta.resolve(')
    expect(helperCode).toContain('__sandboxResolveDep(')
    const exportId = dynamicMatch?.[1] ?? ''
    expect(helperCode).toContain(JSON.stringify(exportChunkUrl) + ':' + JSON.stringify(exportId))
    expect(helperCode).toContain(JSON.stringify(depChunkUrl))
    expect(helperCode).toContain(JSON.stringify(extraUrl))
  })

  it('excludes root site entries and non-hashed root imports while keeping dev imports working', async () => {
    const prodOrigin = 'https://o303-boundary.example.test'
    const assets = prodOrigin + '/Tigercat/react/assets/'
    const rootUrl = assets + 'tigercat-root-Q8w7E6r5.js'
    const indexUrl = assets + 'index-Q8w7E6r6.js'
    const registryUrl = prodOrigin + '/assets/registry-Q8w7E6r7.js'
    const runtimeUrls = {
      ...sandboxOptions().runtimeUrls,
      framework: rootUrl,
      tigercat: rootUrl,
      tigercatShell: rootUrl
    }
    const bodies: Record<string, string> = {
      [rootUrl]:
        'export const root = "root-chunk"\n' +
        'import("/Tigercat/react/assets/index-Q8w7E6r6.js")\n' +
        'import("/assets/registry-Q8w7E6r7.js")\n' +
        'import("/Tigercat/react/assets/app.js")\n' +
        'import("/assets/versioned-Q8w7E6r9.js?v=123")',
      [indexUrl]: 'globalThis.__o303IndexEntryRan = true',
      [registryUrl]: 'globalThis.__o303RegistryRan = true'
    }
    const fetched: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const href = String(input)
        fetched.push(href)
        if (href.endsWith('parent.css')) return new Response('body {}')
        if (
          href.endsWith('tailwind.js') ||
          href.endsWith('core.js') ||
          href.endsWith('shared.js') ||
          href.endsWith('icons-registry.js')
        ) {
          return new Response('export const ok = true')
        }
        const body = bodies[href]
        return new Response(body ?? 'export const x = 1', {
          status: body === undefined ? 404 : 200
        })
      })
    )

    const html = await createSandboxDocument({
      ...sandboxOptions(),
      framework: 'react',
      runtimeUrls,
      imports: ['@expcat/tigercat-react']
    })
    const modules = JSON.parse(/var modules = (\{.*?\})\n/.exec(html)?.[1] ?? '{}') as Record<
      string,
      string
    >
    const allCode = Object.values(modules).join('\n')

    expect(allCode).toContain('root-chunk')
    expect(allCode).not.toContain('__o303IndexEntryRan')
    expect(allCode).not.toContain('__o303RegistryRan')
    expect(fetched).not.toContain(indexUrl)
    expect(fetched).not.toContain(registryUrl)
    expect(fetched).not.toContain(assets + 'app.js')
    expect(fetched).not.toContain(assets + 'versioned-Q8w7E6r9.js?v=123')
    expect(allCode).toContain('import("' + indexUrl + '")')
    expect(allCode).toContain('import("' + registryUrl + '")')
    expect(allCode).toContain('import("' + assets + 'app.js")')
    expect(allCode).toContain('import("' + prodOrigin + '/assets/versioned-Q8w7E6r9.js?v=123")')

    const devTigercat = 'http://localhost:5174/src/playground/runtime-tigercat.ts'
    const devBodies: Record<string, string> = {
      [devTigercat]:
        'import("/src/dev-only-Q8w7E6r8.ts")\nimport "/node_modules/.vite/deps/vue.js?v=abc"\nexport const devEntry = true',
      'http://localhost:5174/src/dev-only-Q8w7E6r8.ts': 'export const liveDev = 1',
      'http://localhost:5174/node_modules/.vite/deps/vue.js?v=abc': 'export const depLive = 2'
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const href = String(input)
        if (href.endsWith('parent.css')) return new Response('body {}')
        if (href.endsWith('tailwind.js')) return new Response('export const tailwind = true')
        const body = devBodies[href]
        return new Response(body ?? 'export const stub = true', { status: 200 })
      })
    )
    const devHtml = await createSandboxDocument({
      ...sandboxOptions(),
      runtimeUrls: {
        ...sandboxOptions().runtimeUrls,
        framework: 'http://localhost:5174/src/playground/runtime-vue.ts',
        tigercat: devTigercat
      }
    })
    const devModules = JSON.parse(/var modules = (\{.*?\})\n/.exec(devHtml)?.[1] ?? '{}') as Record<
      string,
      string
    >
    const devCode = Object.values(devModules).join('\n')
    expect(devCode).toContain('export const devEntry = true')
    expect(devCode).toContain('export const liveDev = 1')
    expect(devCode).toContain('export const depLive = 2')
    expect(devCode).not.toContain('"/src/dev-only')
  })
})
