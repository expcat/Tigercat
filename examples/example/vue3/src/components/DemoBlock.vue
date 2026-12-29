<script lang="ts">
import { createCompilerClient, type CompilerClient } from '@demo-shared/playground/compiler-client'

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
</script>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { Button } from '@expcat/tigercat-vue/Button'
import { CodeEditor } from '@expcat/tigercat-vue/CodeEditor'
import { copyTextToClipboard, readTigerDocumentTheme } from '@expcat/tigercat-core'
import { collectTigerCssVars, observeDemoTheme } from '@demo-shared/themes'
import runtimeUrlsValue from 'virtual:tigercat-playground-runtime'
import type { DemoLang } from '@demo-shared/app-config'
import { demoChrome, demoModuleTitle } from '@demo-shared/chrome'
import { demoProse } from '@demo-shared/zh-hant'
import { clampDemoFrameHeight, resolveDemoViewport } from '@demo-shared/playground/viewport'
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
import { isBenignSandboxRuntimeError } from '@demo-shared/playground/sandbox-errors'
import stylesheetUrl from '@demo-shared/sandbox.css?url'

const props = defineProps<{
  module: DemoModuleDescriptor
  class?: string
}>()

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

function languageForFile(
  file: string
): 'typescript' | 'javascript' | 'html' | 'css' | 'json' | 'plain' {
  if (/\.tsx?$/.test(file)) return 'typescript'
  if (/\.jsx?$/.test(file)) return 'javascript'
  if (file.endsWith('.vue')) return 'html'
  if (file.endsWith('.css')) return 'css'
  if (file.endsWith('.json')) return 'json'
  return 'plain'
}

const demoLang = inject<Ref<DemoLang>>('demo-lang', ref<DemoLang>('zh-CN'))
const chrome = computed(() => demoChrome(demoLang.value))
const viewport = computed(() => resolveDemoViewport(props.module.route, props.module.meta.viewport))
const moduleTitle = computed(() => demoModuleTitle(props.module.meta, demoLang.value))
const sectionRef = ref<HTMLElement | null>(null)
const iframeRef = ref<HTMLIFrameElement | null>(null)
const visible = ref(false)
const editorOpen = ref(false)
const originalBundle = ref<DemoSourceBundle | null>(null)
const files = ref<Record<string, string>>({})
const selectedFile = ref('')
const status = ref<
  'idle' | 'loading' | 'ready' | 'dirty' | 'compiling' | 'compile-error' | 'runtime-error'
>('idle')
const diagnostics = ref<DemoDiagnostic[]>([])
const consoleEntries = ref<ConsoleEntry[]>([])
const compiled = ref<SandboxCompileResult | null>(null)
const sandbox = ref<{ channelId: string; document: string } | null>(null)
const iframeHeight = ref(clampDemoFrameHeight(undefined, viewport.value))
const themeVersion = ref(0)
let latestRun = 0
let latestSandbox = 0
let intersectionObserver: IntersectionObserver | null = null
let stopThemeObserver: (() => void) | null = null

const isDirty = computed(() => {
  if (!originalBundle.value) return false
  return hasModifiedFiles(files.value, originalBundle.value.files)
})
const selectedSource = computed(() => files.value[selectedFile.value] ?? '')
const sectionClasses = computed(() => (props.class ? `mb-12 ${props.class}` : 'mb-12'))
const editorTheme = computed(() =>
  typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
    ? 'dark'
    : 'light'
)

async function rebuildSandbox(result: SandboxCompileResult): Promise<void> {
  const sandboxId = ++latestSandbox
  const channelId = crypto.randomUUID()
  try {
    const nextDocument = await createSandboxDocument({
      framework: 'vue',
      meta: props.module.meta,
      js: result.js,
      css: result.css,
      imports: result.imports,
      runtimeUrls: absoluteRuntimeUrls(),
      stylesheetUrl: new URL(stylesheetUrl, window.location.origin).href,
      channelId,
      lang: demoLang.value,
      theme: readTigerDocumentTheme().theme,
      colorScheme: readTigerDocumentTheme().colorScheme,
      cssVars: collectTigerCssVars(document.documentElement),
      modules: result.modules,
      enableTailwindJit: result.enableTailwindJit
    })
    if (sandboxId !== latestSandbox) return
    sandbox.value = { channelId, document: nextDocument }
  } catch (error) {
    if (sandboxId !== latestSandbox) return
    diagnostics.value = normalizeDiagnostics(error)
    status.value = 'runtime-error'
  }
}

async function run(bundle: DemoSourceBundle) {
  const runId = ++latestRun
  status.value = 'compiling'
  diagnostics.value = []
  consoleEntries.value = []
  try {
    const result = await compileBundle(bundle)
    if (runId !== latestRun) return
    const nextResult: SandboxCompileResult = {
      ...result,
      enableTailwindJit: hasModifiedFiles(bundle.files, originalBundle.value?.files)
    }
    compiled.value = nextResult
    await rebuildSandbox(nextResult)
  } catch (error) {
    if (runId !== latestRun) return
    diagnostics.value = normalizeDiagnostics(error)
    status.value = 'compile-error'
  }
}

async function loadAndRun() {
  if (originalBundle.value) return
  status.value = 'loading'
  try {
    const bundle = await props.module.loadSource()
    originalBundle.value = bundle
    files.value = { ...bundle.files }
    selectedFile.value = bundle.entry
    await run(bundle)
  } catch (error) {
    diagnostics.value = [{ text: error instanceof Error ? error.message : String(error) }]
    status.value = 'compile-error'
  }
}

function handleRun() {
  if (!originalBundle.value) return
  void run({ ...originalBundle.value, files: { ...files.value } })
}

function handleReset() {
  if (!originalBundle.value) return
  files.value = { ...originalBundle.value.files }
  selectedFile.value = originalBundle.value.entry
  void run({ ...originalBundle.value, files: { ...originalBundle.value.files } })
}

function updateSelectedSource(value: string) {
  files.value = { ...files.value, [selectedFile.value]: value }
  status.value = 'dirty'
}

function handleEditorKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
    event.preventDefault()
    handleRun()
  }
}

function onMessage(event: MessageEvent) {
  if (
    !sandbox.value ||
    event.source !== iframeRef.value?.contentWindow ||
    !isSandboxEvent(event.data) ||
    event.data.channelId !== sandbox.value.channelId
  ) {
    return
  }
  if (event.data.type === 'ready') {
    status.value = isDirty.value ? 'dirty' : 'ready'
  }
  if (event.data.type === 'runtime-error') {
    if (isBenignSandboxRuntimeError(event.data.message)) return
    diagnostics.value = [{ text: event.data.message ?? chrome.value.runtimeFailed }]
    status.value = 'runtime-error'
  }
  if (event.data.type === 'console') {
    consoleEntries.value = [
      ...consoleEntries.value,
      { level: event.data.level ?? 'log', message: event.data.message ?? '' }
    ].slice(-100)
  }
  if (event.data.type === 'resize' && viewport.value.mode !== 'fixed') {
    iframeHeight.value = clampDemoFrameHeight(event.data.height, viewport.value)
  }
}

onMounted(() => {
  if (sectionRef.value) {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          visible.value = true
          intersectionObserver?.disconnect()
          void loadAndRun()
        }
      },
      { rootMargin: '500px 0px' }
    )
    intersectionObserver.observe(sectionRef.value)
  }
  stopThemeObserver = observeDemoTheme(() => themeVersion.value++)
  window.addEventListener('message', onMessage)
})

watch([demoLang, themeVersion], () => {
  const result = compiled.value
  if (result) void rebuildSandbox(result)
})

onBeforeUnmount(() => {
  latestSandbox++
  intersectionObserver?.disconnect()
  stopThemeObserver?.()
  window.removeEventListener('message', onMessage)
})
</script>

<template>
  <section ref="sectionRef" :class="sectionClasses" :data-demo-id="module.meta.id">
    <div class="mb-4">
      <h2 class="text-2xl font-bold mb-2 dark:text-gray-100">{{ moduleTitle }}</h2>
      <p
        v-if="demoProse(module.meta.description, demoLang)"
        class="text-gray-600 dark:text-gray-400">
        {{ demoProse(module.meta.description, demoLang) }}
      </p>
    </div>

    <div
      class="overflow-hidden rounded-lg border border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-950/40">
      <div class="relative bg-white dark:bg-gray-950">
        <div
          v-if="!sandbox"
          class="flex min-h-32 items-center justify-center text-sm text-gray-500"
          role="status">
          {{ status === 'compile-error' ? chrome.compileFailed : chrome.preparing }}
        </div>
        <iframe
          v-else
          ref="iframeRef"
          :title="`${moduleTitle} ${chrome.previewTitle}`"
          :srcdoc="sandbox.document"
          :sandbox="getSandboxAttribute(module.meta)"
          :allow="(module.meta.permissions ?? []).includes('fullscreen') ? 'fullscreen' : undefined"
          class="block w-full border-0 bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--tiger-focus-ring)]"
          :style="{ height: `${viewport.height ?? iframeHeight}px` }" />
      </div>

      <div
        class="flex flex-wrap items-center gap-2 border-t border-gray-200 px-3 py-2 dark:border-gray-800">
        <Button
          size="sm"
          variant="secondary"
          class="scroll-my-4"
          data-testid="demo-edit-source"
          @click="editorOpen = !editorOpen">
          {{ editorOpen ? chrome.hideSource : chrome.editSource }}
        </Button>
        <template v-if="editorOpen">
          <Button
            size="sm"
            data-testid="demo-run"
            :disabled="!originalBundle || status === 'compiling'"
            @click="handleRun">
            {{ status === 'compiling' ? chrome.compiling : chrome.run }}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            data-testid="demo-reset"
            :disabled="!isDirty"
            @click="handleReset">
            {{ chrome.reset }}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            data-testid="demo-copy-file"
            @click="copyTextToClipboard(selectedSource)">
            {{ chrome.copyFile }}
          </Button>
        </template>
        <span class="ml-auto text-xs text-gray-500" aria-live="polite">
          {{ isDirty && status !== 'compiling' ? chrome.dirty : status }}
        </span>
      </div>

      <div v-if="editorOpen" class="border-t border-gray-200 p-3 dark:border-gray-800">
        <div class="mb-2 flex flex-wrap gap-1" role="tablist" :aria-label="chrome.files">
          <button
            v-for="file in Object.keys(files).sort()"
            :key="file"
            type="button"
            role="tab"
            :aria-selected="selectedFile === file"
            :class="[
              'rounded px-2 py-1 text-xs',
              selectedFile === file
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'
            ]"
            @click="selectedFile = file">
            {{ file.slice(1) }}
          </button>
        </div>
        <div @keydown="handleEditorKeydown">
          <CodeEditor
            :model-value="selectedSource"
            :language="languageForFile(selectedFile)"
            :theme="editorTheme"
            :min-lines="8"
            :max-lines="24"
            @update:model-value="updateSelectedSource" />
        </div>
      </div>

      <div
        v-if="diagnostics.length > 0"
        class="border-t border-red-200 bg-red-50 p-3 text-sm text-red-700"
        role="alert">
        <div v-for="(diagnostic, index) in diagnostics" :key="`${diagnostic.text}-${index}`">
          <template v-if="diagnostic.file">
            {{ diagnostic.file }}:{{ diagnostic.line ?? 0 }}:{{ diagnostic.column ?? 0 }}
          </template>
          {{ diagnostic.text }}
        </div>
      </div>

      <details
        v-if="editorOpen && consoleEntries.length > 0"
        class="border-t border-gray-200 p-3 text-xs dark:border-gray-800">
        <summary class="cursor-pointer">
          {{ chrome.console }}（{{ consoleEntries.length }}）
        </summary>
        <pre class="mt-2 max-h-40 overflow-auto whitespace-pre-wrap">{{
          consoleEntries.map((entry) => `[${entry.level}] ${entry.message}`).join('\n')
        }}</pre>
      </details>
    </div>
  </section>
</template>
