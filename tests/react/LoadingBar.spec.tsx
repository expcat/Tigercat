/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import { act, render, waitFor } from '@testing-library/react'
import { createDocumentConfigHandle } from '@expcat/tigercat-core'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { LOADING_BAR_FINISH_HIDE_DELAY_MS } from '../../packages/core/src/utils/loading-bar-utils'
import { jaJP } from '@expcat/tigercat-core/locales/ja-JP'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { LoadingBar } from '@expcat/tigercat-react/LoadingBar'
import { LoadingBarContainer } from '@expcat/tigercat-react/LoadingBarContainer'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { expectNoA11yViolations } from '../utils/react'

function getBar() {
  return document.querySelector('[data-tiger-loading-bar]')
}

function getContainer() {
  return document.querySelector('[data-tiger-loading-bar-container]')
}

async function flushHost() {
  await act(async () => {
    await Promise.resolve()
  })
}

describe('LoadingBar (React)', () => {
  beforeAll(async () => {
    LoadingBar.start()
    await waitFor(() => {
      expect(document.querySelector('[data-tiger-loading-bar-container]')).toBeTruthy()
    })
    LoadingBar.clear()
    document.body.innerHTML = ''
  })

  beforeEach(() => {
    act(() => {
      LoadingBar.clear()
    })
    document.body.innerHTML = ''
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    act(() => {
      LoadingBar.clear()
    })
    document.body.innerHTML = ''
  })

  it('renders then cleans a cold error status in reduced motion without a progressbar', () => {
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

    act(() => {
      LoadingBar.error()
    })
    expect(document.querySelectorAll('[role="status"]')).toHaveLength(1)
    expect(document.querySelector('[role="status"]')?.textContent).toBe('Loading failed')
    expect(getContainer()).toBeNull()
    expect(document.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(1)

    act(() => {
      vi.runAllTimers()
    })
    expect(document.querySelector('[role="status"]')).toBeNull()
    expect(document.querySelector('[data-tiger-imperative-host]')).toBeNull()
  })

  it('shows a top progressbar on start without a live region', async () => {
    act(() => {
      LoadingBar.start()
    })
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

    act(() => {
      LoadingBar.start({ container: '#loading-bar-host-a' })
    })
    expect(first.querySelector('[data-tiger-imperative-host]')).toBeTruthy()

    act(() => {
      LoadingBar.start({ container: '#loading-bar-host-b' })
    })
    expect(first.querySelector('[data-tiger-imperative-host]')).toBeNull()
    expect(second.querySelector('[data-tiger-imperative-host]')).toBeTruthy()
  })

  it('does not throw on an illegal container selector', () => {
    expect(() => {
      act(() => {
        LoadingBar.start({ container: '[' })
      })
    }).not.toThrow()
  })

  it('finish completes then hides the bar', async () => {
    vi.useFakeTimers()
    act(() => {
      LoadingBar.start()
    })
    act(() => {
      LoadingBar.finish()
    })
    expect(getContainer()?.getAttribute('data-tiger-loading-bar-status')).toBe('success')
    expect(getContainer()?.getAttribute('aria-valuenow')).toBe('100')
    act(() => {
      vi.advanceTimersByTime(LOADING_BAR_FINISH_HIDE_DELAY_MS)
    })
    expect(getBar()).toBeNull()
    expect(document.querySelector('[data-tiger-loading-bar-container]')).toBeNull()
  })

  it('set writes a determinate percentage', () => {
    act(() => {
      LoadingBar.start()
      LoadingBar.set(40)
    })
    expect(getContainer()?.getAttribute('aria-valuenow')).toBe('40')
  })

  it('uses official loading text when ariaLabel is omitted', () => {
    render(
      <ConfigProvider locale={zhCN}>
        <span />
      </ConfigProvider>
    )
    act(() => {
      LoadingBar.start()
    })
    expect(getContainer()?.getAttribute('aria-label')).toBe(zhCN.common?.loadingText)

    LoadingBar.clear()
    render(
      <ConfigProvider locale={zhTW}>
        <span />
      </ConfigProvider>
    )
    act(() => {
      LoadingBar.start()
    })
    expect(getContainer()?.getAttribute('aria-label')).toBe(zhTW.common?.loadingText)

    LoadingBar.clear()
    render(
      <ConfigProvider locale={jaJP}>
        <span />
      </ConfigProvider>
    )
    act(() => {
      LoadingBar.start()
    })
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
    iframeOwner.apply({ lang: 'en' })
    iframeOwner.setLocale(zhCN)

    try {
      act(() => {
        LoadingBar.start({ container: iframeSlot })
      })
      await flushHost()
      const bar = iframeDoc.querySelector('[data-tiger-loading-bar-container]')
      expect(bar?.getAttribute('aria-label')).toBe(zhCN.common?.loadingText)
      expect(iframeDoc.querySelector('[role="status"]')?.textContent).toBe(zhCN.common?.loadingText)
      expect(iframeSlot.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(1)
      expect(document.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(0)

      act(() => {
        LoadingBar.start({ container: mainSlot })
      })
      await flushHost()
      expect(iframeDoc.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(0)
      expect(mainSlot.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(1)
      expect(getContainer()?.getAttribute('aria-label')).toBe(enUS.common?.loadingText)
      expect(document.querySelector('[role="status"]')?.textContent).toBe(enUS.common?.loadingText)

      act(() => {
        LoadingBar.start({ container: iframeSlot })
      })
      await flushHost()
      expect(mainSlot.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(0)
      expect(
        iframeDoc.querySelector('[data-tiger-loading-bar-container]')?.getAttribute('aria-label')
      ).toBe(zhCN.common?.loadingText)

      act(() => {
        LoadingBar.clear()
      })
      await flushHost()
      vi.useFakeTimers()
      act(() => {
        LoadingBar.start({ container: iframeSlot })
      })
      await flushHost()
      act(() => {
        LoadingBar.finish()
      })
      await flushHost()
      expect(iframeDoc.querySelector('[role="status"]')?.textContent).toBe(
        zhCN.common?.loadingFinishedText
      )
      act(() => {
        vi.runAllTimers()
      })
      await flushHost()
      expect(iframeDoc.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(0)
      expect(iframeDoc.querySelector('[data-tiger-loading-bar-container]')).toBeNull()
    } finally {
      vi.useRealTimers()
      act(() => {
        LoadingBar.clear()
      })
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
      act(() => {
        LoadingBar.start({ container: iframeSlot })
      })
      await flushHost()
      expect(
        iframeDoc.querySelector('[data-tiger-loading-bar-container]')?.getAttribute('aria-label')
      ).toBe(enUS.common?.loadingText)
      expect(iframeDoc.querySelector('[role="status"]')?.textContent).toBe(enUS.common?.loadingText)

      mainOwner.setLocale(zhCN)
      act(() => {
        LoadingBar.set(40)
      })
      await flushHost()
      expect(
        iframeDoc.querySelector('[data-tiger-loading-bar-container]')?.getAttribute('aria-label')
      ).toBe(zhCN.common?.loadingText)
      expect(iframeDoc.querySelector('[role="status"]')?.textContent).toBe(zhCN.common?.loadingText)
    } finally {
      act(() => {
        LoadingBar.clear()
      })
      await flushHost()
      mainOwner.dispose()
      iframe.remove()
    }
  })

  it('clamps declarative valuenow and does not put live on the bar', async () => {
    const { rerender, unmount } = render(<LoadingBarContainer percentage={150} status="loading" />)
    const bar = document.querySelector('[data-tiger-loading-bar-container]')
    expect(bar?.getAttribute('aria-valuenow')).toBe('100')
    expect(bar?.getAttribute('aria-live')).toBeNull()
    rerender(<LoadingBarContainer percentage={Number.NaN} status="idle" />)
    expect(
      document.querySelector('[data-tiger-loading-bar-container]')?.getAttribute('aria-valuenow')
    ).toBe('0')
    await expectNoA11yViolations(
      document.querySelector('[data-tiger-loading-bar-container]') as HTMLElement
    )
    unmount()
  })
})
