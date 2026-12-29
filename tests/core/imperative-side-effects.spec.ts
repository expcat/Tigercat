/**
 * @vitest-environment happy-dom
 */

import { execFile } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { promisify } from 'node:util'
import { act, render, waitFor } from '@testing-library/react'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import { Message as ReactMessage, notification as reactNotification } from '@expcat/tigercat-react'
import { ConfigProvider as ReactConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { Message as VueMessage, notification as vueNotification } from '@expcat/tigercat-vue'
import { ConfigProvider as VueConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'

function readText(path: string) {
  return readFileSync(resolve(process.cwd(), path), 'utf-8')
}

const execFileAsync = promisify(execFile)

async function runPool<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let cursor = 0
  async function runNext(): Promise<void> {
    while (cursor < items.length) {
      const index = cursor++
      results[index] = await worker(items[index])
    }
  }
  await Promise.all(Array.from({ length: limit }, () => runNext()))
  return results
}

function builtFeedbackDistReady(): boolean {
  return ['vue', 'react'].every((framework) =>
    [
      `packages/${framework}/dist/index.mjs`,
      `packages/${framework}/dist/internal/imperative-bridge.mjs`,
      `packages/${framework}/dist/components/MessageRoot.mjs`,
      `packages/${framework}/dist/components/NotificationRoot.mjs`,
      `packages/${framework}/dist/components/LoadingBarRoot.mjs`
    ].every((file) => existsSync(resolve(process.cwd(), file)))
  )
}

function builtFeedbackDistForSpecialRun(): boolean {
  const ready = builtFeedbackDistReady()
  if (!ready && process.env.TIGER_REQUIRE_BUILT_FEEDBACK_DIST === '1') {
    throw new Error(
      'Built feedback dist is required for test:special (missing packages/{vue,react}/dist entry or imperative files). Run pnpm build before pnpm test:special.'
    )
  }
  return ready
}

async function flushMicrotasks() {
  await Promise.resolve()
  await Promise.resolve()
}

async function actImperativeReact(callback: () => void) {
  await act(async () => {
    callback()
    await vi.dynamicImportSettled()
  })
}

async function flushVueDom() {
  await nextTick()
  await flushMicrotasks()
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  await nextTick()
  await flushMicrotasks()
}

function clearImperativeDom() {
  ReactMessage.clear()
  reactNotification.clear()
  VueMessage.clear()
  vueNotification.clear()
  document.body.innerHTML = ''
}

describe('imperative API sideEffects regression', () => {
  beforeEach(async () => {
    await actImperativeReact(clearImperativeDom)
  })

  afterEach(async () => {
    await actImperativeReact(clearImperativeDom)
    vi.useRealTimers()
  })

  it.each([
    'packages/react/src/components/MessageContainer.tsx',
    'packages/react/src/components/NotificationContainer.tsx',
    'packages/vue/src/components/MessageContainer.ts',
    'packages/vue/src/components/NotificationContainer.ts'
  ])('%s stays free of singleton mounting logic', (sourcePath) => {
    const source = readText(sourcePath)

    expect(source).not.toContain('createRoot')
    expect(source).not.toContain('react-dom')
    expect(source).not.toContain('createApp')
    expect(source).not.toContain('isBrowser')
    expect(source).not.toContain('normalizeStringOption')
    expect(source).not.toContain('createInstanceCounter')
    expect(source).not.toContain('createNotificationStackUpdateScheduler')
  })

  it.each([
    ['React Message', 'packages/react/src/components/Message.tsx', './MessageContainer'],
    [
      'React notification',
      'packages/react/src/components/Notification.tsx',
      './NotificationContainer'
    ],
    ['Vue Message', 'packages/vue/src/components/Message.ts', './MessageContainer'],
    ['Vue notification', 'packages/vue/src/components/Notification.ts', './NotificationContainer']
  ])(
    '%s singleton references its container module as types only',
    (_label, sourcePath, importPath) => {
      // The singleton is a lazy chunk and the root entry re-exports the container. A static
      // reference from the singleton puts the container back into the root's static closure.
      const typeOnlyExports = new RegExp(`export type \\{[^}]*\\} from '${importPath}'`, 'g')
      expect(readText(sourcePath).replace(typeOnlyExports, '')).not.toContain(importPath)
    }
  )

  it.each([
    [
      'React',
      'packages/react/src/index.tsx',
      'MessageContainer',
      'Message',
      './components/MessageContainer',
      './components/MessageRoot',
      './components/Message'
    ],
    [
      'React',
      'packages/react/src/index.tsx',
      'NotificationContainer',
      'notification',
      './components/NotificationContainer',
      './components/NotificationRoot',
      './components/Notification'
    ],
    [
      'Vue',
      'packages/vue/src/index.ts',
      'MessageContainer',
      'Message',
      './components/MessageContainer',
      './components/MessageRoot',
      './components/Message'
    ],
    [
      'Vue',
      'packages/vue/src/index.ts',
      'NotificationContainer',
      'notification',
      './components/NotificationContainer',
      './components/NotificationRoot',
      './components/Notification'
    ]
  ])(
    '%s root entry keeps %s export separate from %s imperative module',
    (
      _framework,
      sourcePath,
      containerExport,
      imperativeExport,
      containerPath,
      rootPath,
      imperativePath
    ) => {
      const source = readText(sourcePath)

      expect(source).toContain(`export { ${containerExport} } from '${containerPath}'`)
      expect(source).toContain(`export { ${imperativeExport} } from '${rootPath}'`)
      expect(source).not.toContain(
        `export { ${containerExport}, ${imperativeExport} } from '${imperativePath}'`
      )
      expect(source).not.toContain(
        `export { ${imperativeExport}, ${containerExport} } from '${imperativePath}'`
      )
    }
  )

  it('mounts React Message and Notification from the package root entry', async () => {
    const view = render(
      React.createElement(ReactConfigProvider, null, React.createElement('span', null, 'app'))
    )
    await actImperativeReact(() => {
      ReactMessage.info({ content: 'React root message', duration: 0 })
      reactNotification.info({ title: 'React root notification', duration: 0 })
    })

    await waitFor(() => {
      expect(document.querySelector('[data-tiger-message]')?.textContent).toContain(
        'React root message'
      )
      expect(document.querySelector('[data-tiger-notification]')?.textContent).toContain(
        'React root notification'
      )
    })
    view.unmount()
  })

  it('mounts Vue Message and Notification from the package root entry', async () => {
    const root = document.createElement('div')
    document.body.append(root)
    const app = createApp({
      render: () => h(VueConfigProvider, () => h('span', 'app'))
    })
    app.mount(root)
    VueMessage.info({ content: 'Vue root message', duration: 0 })
    vueNotification.info({ title: 'Vue root notification', duration: 0 })
    await flushVueDom()

    await waitFor(() => {
      expect(document.querySelector('[data-tiger-message]')?.textContent).toContain(
        'Vue root message'
      )
      expect(document.querySelector('[data-tiger-notification]')?.textContent).toContain(
        'Vue root notification'
      )
    })
    app.unmount()
    root.remove()
  })

  it.runIf(builtFeedbackDistForSpecialRun())(
    'keeps cold interleaved open/clear/open ordered across root and subpath entries',
    async () => {
      const script = `
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

const [framework, preloadMode, open1Entry, clearEntry, open2Entry, apiName] = process.argv.slice(1)
const require = createRequire(process.cwd() + '/package.json')
const { Window } = require('happy-dom')
const window = new Window()
for (const key of [
  'document', 'HTMLElement', 'Element', 'Node', 'SVGElement', 'MutationObserver',
  'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle'
]) {
  globalThis[key] =
    typeof window[key] === 'function' && !/^[A-Z]/.test(key)
      ? window[key].bind(window)
      : window[key]
}
globalThis.window = window

const packageExports = JSON.parse(
  readFileSync('packages/' + framework + '/package.json', 'utf8')
).exports
const importFramework = (exportName) =>
  import(
    pathToFileURL(
      resolve('packages/' + framework + '/' + packageExports[exportName].import)
    ).href
  )

let rootModule = null
const subModules = {}
if (preloadMode === 'preload') {
  const [root, message, notification, loadingBar] = await Promise.all([
    importFramework('.'),
    importFramework('./Message'),
    importFramework('./notification'),
    importFramework('./LoadingBar')
  ])
  rootModule = root
  subModules.Message = message.Message
  subModules.notification = notification.notification
  subModules.LoadingBar = loadingBar.LoadingBar
}

async function getApi(entry, kind) {
  if (entry === 'root') {
    rootModule ??= await importFramework('.')
    return rootModule[kind]
  }
  if (!subModules[kind]) {
    subModules[kind] = (await importFramework(kind === 'notification' ? './notification' : './' + kind))[kind]
  }
  return subModules[kind]
}

async function flush() {
  await Promise.resolve()
  await Promise.resolve()
  if (framework === 'vue') {
    const { nextTick } = await import(import.meta.resolve('vue', pathToFileURL(process.cwd() + '/package.json').href))
    await nextTick()
  }
  await new Promise((resolveFrame) => requestAnimationFrame(() => resolveFrame()))
  await Promise.resolve()
}

const providerModule = await importFramework('./ConfigProvider')
const mountNode = document.createElement('div')
document.body.append(mountNode)
let unmount = () => {}
if (framework === 'vue') {
  const { createApp, h } = await import(import.meta.resolve('vue', pathToFileURL(process.cwd() + '/package.json').href))
  const app = createApp({ render: () => h(providerModule.ConfigProvider, null, () => h('span', 'app')) })
  app.mount(mountNode)
  unmount = () => app.unmount()
} else {
  const React = await import('react')
  const { createRoot } = await import('react-dom/client')
  const reactRoot = createRoot(mountNode)
  reactRoot.render(React.createElement(providerModule.ConfigProvider, null, React.createElement('span', null, 'app')))
  unmount = () => reactRoot.unmount()
}

try {
  for (let i = 0; i < 120 && !mountNode.textContent.includes('app'); i++) {
    await new Promise((resolveFrame) => requestAnimationFrame(() => resolveFrame()))
  }
  await flush()
  if (apiName === 'Message') {
    let firstClosed = 0
    await (await getApi(open1Entry, 'Message')).info({ content: 'm-first', duration: 0, onClose: () => firstClosed++ })
    await (await getApi(clearEntry, 'Message')).clear()
    await (await getApi(open2Entry, 'Message')).info({ content: 'm-second', duration: 0 })
    for (let i = 0; i < 4; i++) { await delay(40); await flush() }
    const items = [...document.querySelectorAll('[data-tiger-message]')].map((node) => node.textContent)
    console.log(JSON.stringify({ firstClosed, items }))
  } else if (apiName === 'notification') {
    let firstClosed = 0
    await (await getApi(open1Entry, 'notification')).info({ title: 'n-first', duration: 0, onClose: () => firstClosed++ })
    await (await getApi(clearEntry, 'notification')).clear()
    await (await getApi(open2Entry, 'notification')).info({ title: 'n-second', duration: 0 })
    for (let i = 0; i < 4; i++) { await delay(40); await flush() }
    const items = [...document.querySelectorAll('[data-tiger-notification]')].map((node) => node.textContent)
    console.log(JSON.stringify({ firstClosed, items }))
  } else {
    await (await getApi(open1Entry, 'LoadingBar')).start()
    await (await getApi(clearEntry, 'LoadingBar')).clear()
    await (await getApi(open2Entry, 'LoadingBar')).start()
    for (let i = 0; i < 4; i++) { await delay(40); await flush() }
    const statusAfterStart = document.querySelector('[data-tiger-loading-bar-container]')?.getAttribute('data-tiger-loading-bar-status') ?? null
    await (await getApi(open2Entry, 'LoadingBar')).finish()
    await flush()
    const statusAfterOneFinish = document.querySelector('[data-tiger-loading-bar-container]')?.getAttribute('data-tiger-loading-bar-status') ?? null
    console.log(JSON.stringify({ statusAfterStart, statusAfterOneFinish }))
  }
} finally {
  rootModule?.Message.clear()
  rootModule?.notification.clear()
  rootModule?.LoadingBar.clear()
  subModules.Message?.clear()
  subModules.notification?.clear()
  subModules.LoadingBar?.clear()
  await flush()
  unmount()
  window.close()
}
`

      const sequences: Array<[string, string, string]> = [
        ['root', 'subpath', 'subpath'],
        ['subpath', 'root', 'root'],
        ['root', 'root', 'root'],
        ['subpath', 'subpath', 'subpath'],
        ['root', 'subpath', 'root'],
        ['subpath', 'root', 'subpath']
      ]
      const jobs = (['vue', 'react'] as const).flatMap((framework) =>
        (['preload', 'dynamic'] as const).flatMap((mode) =>
          (['Message', 'notification', 'LoadingBar'] as const).flatMap((apiName) =>
            sequences.map((sequence) => ({ framework, mode, apiName, sequence }))
          )
        )
      )

      await runPool(jobs, 8, async (job) => {
        const label = `${job.framework} ${job.mode} ${job.apiName} ${job.sequence.join('->')}`
        const { stdout } = await execFileAsync(
          process.execPath,
          [
            '--input-type=module',
            '-e',
            script,
            job.framework,
            job.mode,
            ...job.sequence,
            job.apiName
          ],
          { cwd: process.cwd(), timeout: 20_000 }
        )
        const line = stdout
          .trim()
          .split('\n')
          .find((entry) => entry.startsWith('{'))
        const result = JSON.parse(line ?? '{}') as {
          firstClosed?: number
          items?: string[]
          statusAfterStart?: string | null
          statusAfterOneFinish?: string | null
        }
        if (job.apiName === 'LoadingBar') {
          expect(result, label).toMatchObject({
            statusAfterStart: 'loading',
            statusAfterOneFinish: 'success'
          })
          return
        }
        const prefix = job.apiName === 'Message' ? 'm-' : 'n-'
        expect(result, label).toEqual({
          firstClosed: 1,
          items: [`${prefix}second`]
        })
      })
    },
    60_000
  )

  it.runIf(builtFeedbackDistForSpecialRun())(
    'keeps cold clear incremental dist file counts unchanged in the 24-cell matrix',
    async () => {
      const script = `
import { readFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

const [framework, entry, mode, apiName] = process.argv.slice(1)
const exportsMap = JSON.parse(
  readFileSync('packages/' + framework + '/package.json', 'utf8')
).exports
const mapping = exportsMap[entry === 'root' ? '.' : './' + apiName]
const dist = resolve('packages/' + framework + '/dist') + '/'
if (mode === 'dom') {
  const { Window } = createRequire(process.cwd() + '/package.json')('happy-dom')
  const window = new Window()
  for (const key of [
    'document', 'HTMLElement', 'Element', 'Node',
    'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle'
  ]) {
    globalThis[key] = typeof window[key] === 'function' && !/^[A-Z]/.test(key) ? window[key].bind(window) : window[key]
  }
  globalThis.window = window
}
const files = new Set()
registerHooks({
  load(url, context, next) {
    const result = next(url, context)
    if (url.startsWith('file:') && fileURLToPath(url).startsWith(dist)) {
      files.add(fileURLToPath(url).slice(dist.length))
    }
    return result
  }
})
const { [apiName]: api } = await import(
  pathToFileURL(resolve('packages/' + framework + '/' + mapping.import)).href
)
const before = new Set(files)
api.clear()
await delay(120)
console.log(JSON.stringify({ added: [...files].filter((file) => !before.has(file)), hosts: globalThis.document?.querySelectorAll('[data-tiger-imperative-host]').length ?? 0 }))
process.exit(0)
`

      const jobs = (['vue', 'react'] as const).flatMap((framework) =>
        (['root', 'subpath'] as const).flatMap((entry) =>
          (['dom', 'ssr'] as const).flatMap((mode) =>
            (['Message', 'notification', 'LoadingBar'] as const).map((apiName) => ({
              framework,
              entry,
              mode,
              apiName
            }))
          )
        )
      )

      await runPool(jobs, 8, async (job) => {
        const label = `${job.framework} ${job.entry} ${job.mode} ${job.apiName}`
        const { stdout } = await execFileAsync(
          process.execPath,
          ['--input-type=module', '-e', script, job.framework, job.entry, job.mode, job.apiName],
          { cwd: process.cwd(), timeout: 20_000 }
        )
        const result = JSON.parse(stdout.trim()) as { added: string[]; hosts: number }
        if (job.mode === 'ssr' || job.entry === 'subpath') {
          expect(result.added, label).toEqual([])
          return
        }

        const rootFile =
          job.apiName === 'notification'
            ? 'components/NotificationRoot.mjs'
            : `components/${job.apiName}Root.mjs`
        expect(result.added.slice().sort(), label).toHaveLength(2)
        expect(result.added, label).toContain(rootFile)
        expect(
          result.added.some((file) => /^chunk-[^/]+\.mjs$/.test(file)),
          label
        ).toBe(true)
        expect(
          result.added.some((file) =>
            /(?:^|\/)(?:Message|Notification|LoadingBar)-[^/]+\.mjs$/.test(file)
          ),
          label
        ).toBe(false)
        expect(result.hosts, label).toBe(0)
      })
    },
    60_000
  )

  it.runIf(builtFeedbackDistForSpecialRun())(
    'retries root-only commands after one failed proxy load without replaying stale commands',
    async () => {
      const script = `
import { readFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

const [framework, apiName] = process.argv.slice(1)
const { Window } = createRequire(process.cwd() + '/package.json')('happy-dom')
const window = new Window({ url: 'http://localhost/' })
for (const key of [
  'document', 'HTMLElement', 'Element', 'Node', 'SVGElement', 'MutationObserver',
  'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle'
]) {
  if (window[key] !== undefined) {
    globalThis[key] =
      typeof window[key] === 'function' && !/^[A-Z]/.test(key)
        ? window[key].bind(window)
        : window[key]
  }
}
globalThis.window = window

const unhandledMessages = []
process.on('unhandledRejection', (error) => {
  unhandledMessages.push(error instanceof Error ? error.message : String(error))
})

const rootProxyFile = apiName === 'notification' ? 'NotificationRoot.mjs' : 'MessageRoot.mjs'
const targetFile = resolve(process.cwd(), 'packages', framework, 'dist', 'components', rootProxyFile)
let failedOnce = false
let hookHits = 0
registerHooks({
  load(url, context, next) {
    if (url.startsWith('file:') && fileURLToPath(url) === targetFile) {
      hookHits++
      if (!failedOnce) {
        failedOnce = true
        throw new Error('SIMULATED_ROOT_PROXY_LOAD_FAILURE')
      }
    }
    return next(url, context)
  }
})

const packageExports = JSON.parse(
  readFileSync('packages/' + framework + '/package.json', 'utf8')
).exports
const importFramework = (exportName) =>
  import(
    pathToFileURL(
      resolve('packages/' + framework + '/' + packageExports[exportName].import)
    ).href
  )

const rootModule = await importFramework('.')
const providerModule = await importFramework('./ConfigProvider')
const mountNode = document.createElement('div')
document.body.append(mountNode)
if (framework === 'vue') {
  const { createApp, h } = await import(import.meta.resolve('vue', pathToFileURL(process.cwd() + '/package.json').href))
  createApp({ render: () => h(providerModule.ConfigProvider, null, () => h('span', 'app')) }).mount(mountNode)
} else {
  const React = await import('react')
  const { createRoot } = await import('react-dom/client')
  createRoot(mountNode).render(
    React.createElement(providerModule.ConfigProvider, null, React.createElement('span', null, 'app'))
  )
}

const flush = async () => {
  await Promise.resolve()
  await Promise.resolve()
  if (framework === 'vue') {
    const { nextTick } = await import(import.meta.resolve('vue', pathToFileURL(process.cwd() + '/package.json').href))
    await nextTick()
  }
  await new Promise((resolveFrame) => requestAnimationFrame(() => resolveFrame()))
  await Promise.resolve()
}

for (let i = 0; i < 120 && !mountNode.textContent.includes('app'); i++) {
  await delay(10)
  await flush()
}

const selector = apiName === 'Message' ? '[data-tiger-message]' : '[data-tiger-notification]'
const domTexts = () => [...document.querySelectorAll(selector)].map((node) => node.textContent)
const open = (tag) => {
  if (apiName === 'Message') rootModule.Message.info({ content: tag, duration: 0 })
  else rootModule.notification.info({ title: tag, duration: 0 })
}

const tags = ['first-after-fail', 'second-after-fail', 'later-3', 'later-4', 'later-5']
open(tags[0])
await delay(150)
await flush()
const afterFirst = { hookHits, domTexts: domTexts() }
open(tags[1])
await delay(150)
await flush()
const afterSecond = { hookHits, domTexts: domTexts() }
for (const tag of tags.slice(2)) {
  open(tag)
  await delay(60)
  await flush()
}
const afterFive = { hookHits, domTexts: domTexts() }

await importFramework(apiName === 'notification' ? './notification' : './Message')
await delay(200)
await flush()
const textsAfterSubpathLoad = domTexts()

console.log(JSON.stringify({
  framework,
  apiName,
  afterFirst,
  afterSecond,
  afterFive,
  textsAfterSubpathLoad,
  unhandledCount: unhandledMessages.length,
  unhandledMessages
}))
process.exit(0)
`

      const jobs = (['vue', 'react'] as const).flatMap((framework) =>
        (['Message', 'notification'] as const).map((apiName) => ({ framework, apiName }))
      )

      await runPool(jobs, 4, async (job) => {
        const label = `${job.framework} ${job.apiName}`
        const { stdout } = await execFileAsync(
          process.execPath,
          ['--input-type=module', '-e', script, job.framework, job.apiName],
          { cwd: process.cwd(), timeout: 20_000 }
        )
        const result = JSON.parse(stdout.trim()) as {
          afterFirst: { hookHits: number; domTexts: string[] }
          afterSecond: { hookHits: number; domTexts: string[] }
          afterFive: { hookHits: number; domTexts: string[] }
          textsAfterSubpathLoad: string[]
          unhandledCount: number
          unhandledMessages: string[]
        }
        const expectedLater = ['second-after-fail', 'later-3', 'later-4', 'later-5']
        expect(result.afterFirst.hookHits, label).toBe(1)
        expect(result.afterFirst.domTexts, label).toEqual([])
        expect(result.afterSecond.hookHits, label).toBe(2)
        expect(
          result.afterSecond.domTexts.some((text) => text?.includes('second-after-fail')),
          label
        ).toBe(true)
        expect(result.afterFive.hookHits, label).toBe(2)
        expect(result.afterFive.domTexts, label).toHaveLength(4)
        for (const [index, tag] of expectedLater.entries()) {
          expect(result.afterFive.domTexts[index], label).toContain(tag)
        }
        expect(result.textsAfterSubpathLoad, label).toEqual(result.afterFive.domTexts)
        expect(
          result.textsAfterSubpathLoad.some((text) => text?.includes('first-after-fail')),
          label
        ).toBe(false)
        expect(result.unhandledCount, label).toBe(1)
        expect(result.unhandledMessages, label).toEqual(['SIMULATED_ROOT_PROXY_LOAD_FAILURE'])
      })
    },
    60_000
  )
})
