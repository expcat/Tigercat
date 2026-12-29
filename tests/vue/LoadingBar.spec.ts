/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import { createDocumentConfigHandle } from '@expcat/tigercat-core'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { LOADING_BAR_FINISH_HIDE_DELAY_MS } from '../../packages/core/src/utils/loading-bar-utils'
import { jaJP } from '@expcat/tigercat-core/locales/ja-JP'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { LoadingBar } from '@expcat/tigercat-vue/LoadingBar'
import { LoadingBarContainer } from '@expcat/tigercat-vue/LoadingBarContainer'
import { ConfigProvider } from '../../packages/vue/src/components/ConfigProvider'
import { expectNoA11yViolations } from '../utils'

function getBar() {
  return document.querySelector('[data-tiger-loading-bar]')
}

function getContainer() {
  return document.querySelector('[data-tiger-loading-bar-container]')
}

async function flushHost() {
  await Promise.resolve()
  await nextTick()
}

function mountProvider(locale: typeof zhCN) {
  const app = createApp({
    render: () => h(ConfigProvider, { locale }, () => h('span'))
  })
  const root = document.createElement('div')
  document.body.append(root)
  app.mount(root)
  return () => {
    app.unmount()
    root.remove()
  }
}

describe('LoadingBar (Vue)', () => {
  beforeAll(async () => {
    LoadingBar.start()
    await vi.waitFor(() => {
      expect(document.querySelector('[data-tiger-loading-bar-container]')).toBeTruthy()
    })
    LoadingBar.clear()
    document.body.innerHTML = ''
  })

  beforeEach(async () => {
    LoadingBar.clear()
    document.body.innerHTML = ''
    await flushHost()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    LoadingBar.clear()
    document.body.innerHTML = ''
  })

  it('renders then cleans a cold error status in reduced motion without a progressbar', async () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn()
      }))
    )

    LoadingBar.error()
    await flushHost()
    expect(document.querySelectorAll('[role="status"]')).toHaveLength(1)
    expect(document.querySelector('[role="status"]')?.textContent).toBe('Loading failed')
    expect(getContainer()).toBeNull()
    expect(document.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(1)

    vi.runAllTimers()
    await flushHost()
    expect(document.querySelector('[role="status"]')).toBeNull()
    expect(document.querySelector('[data-tiger-imperative-host]')).toBeNull()
  })

  it('shows a top progressbar on start without a live region', async () => {
    LoadingBar.start()
    await flushHost()
    expect(getContainer()?.getAttribute('role')).toBe('progressbar')
    expect(getContainer()?.getAttribute('aria-busy')).toBe('true')
    expect(getContainer()?.getAttribute('aria-live')).toBeNull()
    expect(getContainer()?.id).toBeFalsy()
    expect(getBar()).toBeTruthy()
  })

  it('mounts into a custom container and moves when start is called again', async () => {
    const first = document.createElement('div')
    const second = document.createElement('div')
    first.id = 'loading-bar-host-a'
    second.id = 'loading-bar-host-b'
    document.body.append(first, second)

    LoadingBar.start({ container: '#loading-bar-host-a' })
    await flushHost()
    expect(first.querySelector('[data-tiger-imperative-host]')).toBeTruthy()

    LoadingBar.start({ container: '#loading-bar-host-b' })
    await flushHost()
    expect(first.querySelector('[data-tiger-imperative-host]')).toBeNull()
    expect(second.querySelector('[data-tiger-imperative-host]')).toBeTruthy()
  })

  it('finish completes then hides the bar', async () => {
    vi.useFakeTimers()
    LoadingBar.start()
    await flushHost()
    LoadingBar.finish()
    await flushHost()
    expect(getContainer()?.getAttribute('data-tiger-loading-bar-status')).toBe('success')
    expect(getContainer()?.getAttribute('aria-valuenow')).toBe('100')
    vi.advanceTimersByTime(LOADING_BAR_FINISH_HIDE_DELAY_MS)
    await flushHost()
    expect(getBar()).toBeNull()
  })

  it('set writes a determinate percentage', async () => {
    LoadingBar.start()
    LoadingBar.set(40)
    await flushHost()
    expect(getContainer()?.getAttribute('aria-valuenow')).toBe('40')
  })

  it('uses official loading text when ariaLabel is omitted', async () => {
    mountProvider(zhCN)
    LoadingBar.start()
    await flushHost()
    expect(getContainer()?.getAttribute('aria-label')).toBe(zhCN.common?.loadingText)

    LoadingBar.clear()
    mountProvider(zhTW)
    LoadingBar.start()
    await flushHost()
    expect(getContainer()?.getAttribute('aria-label')).toBe(zhTW.common?.loadingText)

    LoadingBar.clear()
    mountProvider(jaJP)
    LoadingBar.start()
    await flushHost()
    expect(getContainer()?.getAttribute('aria-label')).toBe(jaJP.common?.loadingText)
  })

  it('uses the target document owner locale and follows cross-document moves', async () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const iframeDoc = iframe.contentDocument!
    const iframeSlot = iframeDoc.createElement('section')
    iframeDoc.body.appendChild(iframeSlot)
    const mainSlot = document.createElement('section')
    document.body.appendChild(mainSlot)

    const mainOwner = createDocumentConfigHandle(document.documentElement)
    mainOwner.setLocale(enUS)
    const iframeOwner = createDocumentConfigHandle(iframeDoc.documentElement)
    // Owner locale decides the copy, not the html lang attribute.
    iframeOwner.apply({ lang: 'en' })
    iframeOwner.setLocale(zhCN)

    try {
      LoadingBar.start({ container: iframeSlot })
      await flushHost()
      const bar = iframeDoc.querySelector('[data-tiger-loading-bar-container]')
      expect(bar?.getAttribute('aria-label')).toBe(zhCN.common?.loadingText)
      expect(iframeDoc.querySelector('[role="status"]')?.textContent).toBe(zhCN.common?.loadingText)
      expect(iframeSlot.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(1)
      expect(document.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(0)

      LoadingBar.start({ container: mainSlot })
      await flushHost()
      expect(iframeDoc.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(0)
      expect(mainSlot.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(1)
      expect(getContainer()?.getAttribute('aria-label')).toBe(enUS.common?.loadingText)
      expect(document.querySelector('[role="status"]')?.textContent).toBe(enUS.common?.loadingText)

      LoadingBar.start({ container: iframeSlot })
      await flushHost()
      expect(mainSlot.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(0)
      expect(
        iframeDoc.querySelector('[data-tiger-loading-bar-container]')?.getAttribute('aria-label')
      ).toBe(zhCN.common?.loadingText)

      LoadingBar.clear()
      await flushHost()
      vi.useFakeTimers()
      LoadingBar.start({ container: iframeSlot })
      await flushHost()
      LoadingBar.finish()
      await flushHost()
      expect(iframeDoc.querySelector('[role="status"]')?.textContent).toBe(
        zhCN.common?.loadingFinishedText
      )
      vi.runAllTimers()
      await flushHost()
      expect(iframeDoc.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(0)
      expect(iframeDoc.querySelector('[data-tiger-loading-bar-container]')).toBeNull()
    } finally {
      vi.useRealTimers()
      LoadingBar.clear()
      await flushHost()
      iframeOwner.dispose()
      mainOwner.dispose()
      iframe.remove()
      mainSlot.remove()
    }
  })

  it('falls back to the main document locale when the target document has no owner', async () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const iframeDoc = iframe.contentDocument!
    iframeDoc.documentElement.setAttribute('lang', 'zh-CN')
    const iframeSlot = iframeDoc.createElement('section')
    iframeDoc.body.appendChild(iframeSlot)
    const mainOwner = createDocumentConfigHandle(document.documentElement)
    mainOwner.setLocale(enUS)

    try {
      LoadingBar.start({ container: iframeSlot })
      await flushHost()
      expect(
        iframeDoc.querySelector('[data-tiger-loading-bar-container]')?.getAttribute('aria-label')
      ).toBe(enUS.common?.loadingText)
      expect(iframeDoc.querySelector('[role="status"]')?.textContent).toBe(enUS.common?.loadingText)

      mainOwner.setLocale(zhCN)
      LoadingBar.set(40)
      await flushHost()
      expect(
        iframeDoc.querySelector('[data-tiger-loading-bar-container]')?.getAttribute('aria-label')
      ).toBe(zhCN.common?.loadingText)
      expect(iframeDoc.querySelector('[role="status"]')?.textContent).toBe(zhCN.common?.loadingText)
    } finally {
      LoadingBar.clear()
      await flushHost()
      mainOwner.dispose()
      iframe.remove()
    }
  })

  it('clamps declarative valuenow and does not put live on the bar', async () => {
    const root = document.createElement('div')
    document.body.append(root)
    const app = createApp({
      render: () => h(LoadingBarContainer, { percentage: 150, status: 'loading' })
    })
    app.mount(root)
    await nextTick()
    expect(getContainer()?.getAttribute('aria-valuenow')).toBe('100')
    expect(getContainer()?.getAttribute('aria-live')).toBeNull()
    await expectNoA11yViolations(getContainer() as HTMLElement)
    app.unmount()
  })
})
