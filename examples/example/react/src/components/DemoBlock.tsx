import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@expcat/tigercat-react/Button'
import { CodeEditor } from '@expcat/tigercat-react/CodeEditor'
import { copyTextToClipboard, readTigerDocumentTheme } from '@expcat/tigercat-core'
import { collectTigerCssVars, observeDemoTheme } from '@demo-shared/themes'
import runtimeUrlsValue from 'virtual:tigercat-playground-runtime'
import type {
  DemoCompileSuccess,
  DemoDiagnostic,
  DemoModuleDescriptor,
  DemoSourceBundle
} from '@demo-shared/playground/types'
import {
  createSandboxDocument,
  getSandboxAttribute,
  isSandboxEvent
} from '@demo-shared/playground/sandbox'
import { createCompilerClient, type CompilerClient } from '@demo-shared/playground/compiler-client'
import { isBenignSandboxRuntimeError } from '@demo-shared/playground/sandbox-errors'
import { demoChrome, demoModuleTitle } from '@demo-shared/chrome'
import { demoProse } from '@demo-shared/zh-hant'
import { clampDemoFrameHeight, resolveDemoViewport } from '@demo-shared/playground/viewport'
import { useLang } from '../context/lang'
import stylesheetUrl from '@demo-shared/sandbox.css?url'

interface DemoBlockProps {
  module: DemoModuleDescriptor
  className?: string
}

interface ConsoleEntry {
  level: string
  message: string
}

type SandboxCompileResult = DemoCompileSuccess & { enableTailwindJit: boolean }

function hasModifiedFiles(
  files: Record<string, string>,
  baseFiles: Record<string, string> | undefined
): boolean {
  if (!baseFiles) return false
  return Object.keys(files).some((file) => files[file] !== baseFiles[file])
}

let compiler: CompilerClient | null = null

function getCompiler(): CompilerClient {
  if (compiler) return compiler
  compiler = createCompilerClient(
    () =>
      new Worker(new URL('../playground/compiler.worker.ts', import.meta.url), {
        type: 'module'
      })
  )
  return compiler
}

function compileBundle(bundle: DemoSourceBundle): Promise<DemoCompileSuccess> {
  return getCompiler().compile(bundle)
}

function normalizeDiagnostics(error: unknown): DemoDiagnostic[] {
  if (Array.isArray(error)) return error as DemoDiagnostic[]
  return [{ text: error instanceof Error ? error.message : String(error) }]
}

function absoluteRuntimeUrls() {
  return Object.fromEntries(
    Object.entries(runtimeUrlsValue).map(([key, value]) => [
      key,
      value ? new URL(value, window.location.origin).href : value
    ])
  ) as typeof runtimeUrlsValue
}

function languageForFile(file: string): 'typescript' | 'javascript' | 'css' | 'json' | 'plain' {
  if (/\.tsx?$/.test(file)) return 'typescript'
  if (/\.jsx?$/.test(file)) return 'javascript'
  if (file.endsWith('.css')) return 'css'
  if (file.endsWith('.json')) return 'json'
  return 'plain'
}

export default function DemoBlock({ module, className }: DemoBlockProps) {
  const { lang } = useLang()
  const sectionRef = useRef<HTMLElement | null>(null)
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const latestRunRef = useRef(0)
  const originalBundleRef = useRef<DemoSourceBundle | null>(null)
  const [visible, setVisible] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [originalBundle, setOriginalBundle] = useState<DemoSourceBundle | null>(null)
  const [files, setFiles] = useState<Record<string, string>>({})
  const [selectedFile, setSelectedFile] = useState('')
  const [status, setStatus] = useState<
    'idle' | 'loading' | 'ready' | 'dirty' | 'compiling' | 'compile-error' | 'runtime-error'
  >('idle')
  const [diagnostics, setDiagnostics] = useState<DemoDiagnostic[]>([])
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([])
  const [compiled, setCompiled] = useState<SandboxCompileResult | null>(null)
  const [sandbox, setSandbox] = useState<{ channelId: string; document: string } | null>(null)
  const viewport = useMemo(
    () => resolveDemoViewport(module.route, module.meta.viewport),
    [module.meta.viewport, module.route]
  )
  const [iframeHeight, setIframeHeight] = useState(() => clampDemoFrameHeight(undefined, viewport))
  const chrome = demoChrome(lang)
  const [themeVersion, setThemeVersion] = useState(0)

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '500px 0px' }
    )
    observer.observe(section)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    return observeDemoTheme(() => setThemeVersion((value) => value + 1))
  }, [])

  const isDirty = useMemo(() => {
    if (!originalBundle) return false
    return hasModifiedFiles(files, originalBundle.files)
  }, [files, originalBundle])

  const rebuildSandbox = useCallback(
    async (result: SandboxCompileResult) => {
      const channelId = crypto.randomUUID()
      return {
        channelId,
        document: await createSandboxDocument({
          framework: 'react',
          meta: module.meta,
          js: result.js,
          css: result.css,
          imports: result.imports,
          runtimeUrls: absoluteRuntimeUrls(),
          stylesheetUrl: new URL(stylesheetUrl, window.location.origin).href,
          channelId,
          lang,
          theme: readTigerDocumentTheme().theme,
          colorScheme: readTigerDocumentTheme().colorScheme,
          cssVars: collectTigerCssVars(document.documentElement),
          modules: result.modules,
          enableTailwindJit: result.enableTailwindJit
        })
      }
    },
    [lang, module.meta]
  )

  const run = useCallback(async (bundle: DemoSourceBundle) => {
    const runId = ++latestRunRef.current
    setStatus('compiling')
    setDiagnostics([])
    setConsoleEntries([])
    try {
      const result = await compileBundle(bundle)
      if (runId !== latestRunRef.current) return
      setCompiled({
        ...result,
        enableTailwindJit: hasModifiedFiles(bundle.files, originalBundleRef.current?.files)
      })
    } catch (error) {
      if (runId !== latestRunRef.current) return
      setDiagnostics(normalizeDiagnostics(error))
      setStatus('compile-error')
    }
  }, [])

  useEffect(() => {
    if (!visible || originalBundle) return
    let cancelled = false
    setStatus('loading')
    module
      .loadSource()
      .then((bundle) => {
        if (cancelled) return
        originalBundleRef.current = bundle
        setOriginalBundle(bundle)
        setFiles(bundle.files)
        setSelectedFile(bundle.entry)
        return run(bundle)
      })
      .catch((error) => {
        if (cancelled) return
        setDiagnostics([{ text: error instanceof Error ? error.message : String(error) }])
        setStatus('compile-error')
      })
    return () => {
      cancelled = true
    }
  }, [module, originalBundle, run, visible])

  useEffect(() => {
    let cancelled = false
    if (compiled) {
      void rebuildSandbox(compiled)
        .then((next) => {
          if (!cancelled) setSandbox(next)
        })
        .catch((error: unknown) => {
          if (cancelled) return
          setDiagnostics(normalizeDiagnostics(error))
          setStatus('runtime-error')
        })
    }
    // themeVersion intentionally invalidates the sandbox without recompiling source.
    return () => {
      cancelled = true
    }
  }, [compiled, rebuildSandbox, themeVersion])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        !sandbox ||
        event.source !== iframeRef.current?.contentWindow ||
        !isSandboxEvent(event.data)
      )
        return
      if (event.data.channelId !== sandbox.channelId) return
      if (event.data.type === 'ready') {
        setStatus(isDirty ? 'dirty' : 'ready')
      }
      if (event.data.type === 'runtime-error') {
        if (isBenignSandboxRuntimeError(event.data.message)) return
        setDiagnostics([{ text: event.data.message ?? chrome.runtimeFailed }])
        setStatus('runtime-error')
      }
      if (event.data.type === 'console') {
        setConsoleEntries((entries) =>
          [
            ...entries,
            { level: event.data.level ?? 'log', message: event.data.message ?? '' }
          ].slice(-100)
        )
      }
      if (event.data.type === 'resize' && viewport.mode !== 'fixed') {
        setIframeHeight(clampDemoFrameHeight(event.data.height, viewport))
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [chrome.runtimeFailed, isDirty, sandbox, viewport])

  const handleRun = () => {
    if (!originalBundle) return
    void run({ ...originalBundle, files: { ...files } })
  }

  const handleReset = () => {
    if (!originalBundle) return
    setFiles(originalBundle.files)
    setSelectedFile(originalBundle.entry)
    void run(originalBundle)
  }

  const sectionClasses = className ? `mb-12 ${className}` : 'mb-12'
  const selectedSource = files[selectedFile] ?? ''

  return (
    <section ref={sectionRef} className={sectionClasses} data-demo-id={module.meta.id}>
      <div className="mb-4">
        <h2 className="text-2xl font-bold mb-2 dark:text-gray-100">
          {demoModuleTitle(module.meta, lang)}
        </h2>
        {demoProse(module.meta.description, lang) ? (
          <p className="text-gray-600 dark:text-gray-400">
            {demoProse(module.meta.description, lang)}
          </p>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-950/40">
        <div className="relative bg-white dark:bg-gray-950">
          {!sandbox ? (
            <div
              className="flex min-h-32 items-center justify-center text-sm text-gray-500"
              role="status">
              {status === 'compile-error' ? chrome.compileFailed : chrome.preparing}
            </div>
          ) : (
            <iframe
              ref={iframeRef}
              title={`${demoModuleTitle(module.meta, lang)} ${chrome.previewTitle}`}
              srcDoc={sandbox.document}
              sandbox={getSandboxAttribute(module.meta)}
              allow={
                (module.meta.permissions ?? []).includes('fullscreen') ? 'fullscreen' : undefined
              }
              className="block w-full border-0 bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--tiger-focus-ring)]"
              style={{ height: viewport.height ?? iframeHeight }}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-gray-200 px-3 py-2 dark:border-gray-800">
          <Button
            size="sm"
            variant="secondary"
            className="scroll-my-4"
            data-testid="demo-edit-source"
            onClick={() => setEditorOpen((open) => !open)}>
            {editorOpen ? chrome.hideSource : chrome.editSource}
          </Button>
          {editorOpen ? (
            <>
              <Button
                size="sm"
                data-testid="demo-run"
                onClick={handleRun}
                disabled={!originalBundle || status === 'compiling'}>
                {status === 'compiling' ? chrome.compiling : chrome.run}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                data-testid="demo-reset"
                onClick={handleReset}
                disabled={!isDirty}>
                {chrome.reset}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                data-testid="demo-copy-file"
                onClick={() => void copyTextToClipboard(selectedSource)}>
                {chrome.copyFile}
              </Button>
            </>
          ) : null}
          <span className="ml-auto text-xs text-gray-500" aria-live="polite">
            {isDirty && status !== 'compiling' ? chrome.dirty : status}
          </span>
        </div>

        {editorOpen ? (
          <div className="border-t border-gray-200 p-3 dark:border-gray-800">
            <div className="mb-2 flex flex-wrap gap-1" role="tablist" aria-label={chrome.files}>
              {Object.keys(files)
                .sort()
                .map((file) => (
                  <button
                    key={file}
                    type="button"
                    role="tab"
                    aria-selected={selectedFile === file}
                    className={`rounded px-2 py-1 text-xs ${
                      selectedFile === file
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'
                    }`}
                    onClick={() => setSelectedFile(file)}>
                    {file.slice(1)}
                  </button>
                ))}
            </div>
            <div
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                  event.preventDefault()
                  handleRun()
                }
              }}>
              <CodeEditor
                value={selectedSource}
                language={languageForFile(selectedFile)}
                theme={document.documentElement.classList.contains('dark') ? 'dark' : 'light'}
                minLines={8}
                maxLines={24}
                onChange={(value) => {
                  setFiles((current) => ({ ...current, [selectedFile]: value }))
                  setStatus('dirty')
                }}
              />
            </div>
          </div>
        ) : null}

        {diagnostics.length > 0 ? (
          <div className="border-t border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
            {diagnostics.map((diagnostic, index) => (
              <div key={`${diagnostic.text}-${index}`}>
                {diagnostic.file
                  ? `${diagnostic.file}:${diagnostic.line ?? 0}:${diagnostic.column ?? 0} `
                  : ''}
                {diagnostic.text}
              </div>
            ))}
          </div>
        ) : null}

        {editorOpen && consoleEntries.length > 0 ? (
          <details className="border-t border-gray-200 p-3 text-xs dark:border-gray-800">
            <summary className="cursor-pointer">
              {chrome.console}（{consoleEntries.length}）
            </summary>
            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap">
              {consoleEntries.map((entry) => `[${entry.level}] ${entry.message}`).join('\n')}
            </pre>
          </details>
        ) : null}
      </div>
    </section>
  )
}
