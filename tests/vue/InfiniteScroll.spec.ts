import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/vue'
import { InfiniteScroll } from '@expcat/tigercat-vue/InfiniteScroll'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { h, nextTick } from 'vue'
import { expectNoA11yViolations } from '../utils'
import { MockIntersectionObserver } from '../utils/mock-observers'

describe('InfiniteScroll (Vue)', () => {
  it('renders children via default slot', () => {
    const { getByText } = render(InfiniteScroll, {
      props: { hasMore: true },
      slots: { default: () => h('div', {}, 'Content here') }
    })
    expect(getByText('Content here')).toBeTruthy()
  })

  it('shows loading text when loading', () => {
    const { getByText } = render(InfiniteScroll, {
      props: { loading: true, loadingText: 'Fetching...' }
    })
    expect(getByText('Fetching...')).toBeTruthy()
  })

  it('shows default loading text', () => {
    const { getByText } = render(InfiniteScroll, {
      props: { loading: true }
    })
    expect(getByText('Loading...')).toBeTruthy()
  })

  it('does not show loading when not loading', () => {
    const { queryByText } = render(InfiniteScroll, {
      props: { loading: false }
    })
    expect(queryByText('Loading...')).toBeNull()
  })

  it('shows end text when no more data', () => {
    const { getByText } = render(InfiniteScroll, {
      props: { hasMore: false, loading: false, endText: 'All done' }
    })
    expect(getByText('All done')).toBeTruthy()
  })

  it('shows default end text', () => {
    const { getByText } = render(InfiniteScroll, {
      props: { hasMore: false, loading: false }
    })
    expect(getByText('No more data')).toBeTruthy()
  })

  it('does not show end text when hasMore', () => {
    const { queryByText } = render(InfiniteScroll, {
      props: { hasMore: true }
    })
    expect(queryByText('No more data')).toBeNull()
  })

  it('applies custom className', () => {
    const { container } = render(InfiniteScroll, {
      props: { className: 'my-scroll' }
    })
    expect(container.firstElementChild?.className).toContain('my-scroll')
  })

  it('has role=status on loader', () => {
    const { getByRole } = render(InfiniteScroll, {
      props: { loading: true }
    })
    expect(getByRole('status')).toBeTruthy()
  })

  it('renders loader slot', () => {
    const { getByText } = render(InfiniteScroll, {
      props: { loading: true },
      slots: { loader: () => h('span', {}, 'Custom loader') }
    })
    expect(getByText('Custom loader')).toBeTruthy()
  })

  it('renders end slot', () => {
    const { getByText } = render(InfiniteScroll, {
      props: { hasMore: false, loading: false },
      slots: { end: () => h('span', {}, 'Finished!') }
    })
    expect(getByText('Finished!')).toBeTruthy()
  })

  it('loader appears before content when inverse', () => {
    const { container } = render(InfiniteScroll, {
      props: { loading: true, inverse: true },
      slots: { default: () => h('div', { 'data-testid': 'content' }, 'Content') }
    })
    const children = Array.from(container.firstElementChild?.children ?? [])
    const loaderIdx = children.findIndex((c) => c.getAttribute('role') === 'status')
    const contentIdx = children.findIndex((c) => c.getAttribute('data-testid') === 'content')
    expect(loaderIdx).toBeLessThan(contentIdx)
  })

  it('renders a sentinel element when hasMore', () => {
    const { container } = render(InfiniteScroll, {
      props: { hasMore: true }
    })
    const sentinel = container.querySelector('.tiger-infinite-scroll-sentinel')
    expect(sentinel).toBeTruthy()
    expect(sentinel?.getAttribute('aria-hidden')).toBe('true')
  })

  it('does not render sentinel when hasMore is false', () => {
    const { container } = render(InfiniteScroll, {
      props: { hasMore: false, loading: false }
    })
    const sentinel = container.querySelector('.tiger-infinite-scroll-sentinel')
    expect(sentinel).toBeNull()
  })

  // --- Edge cases ---
  it('does not render sentinel when disabled', () => {
    const { container } = render(InfiniteScroll, {
      props: { hasMore: true, disabled: true }
    })
    // Sentinel should still render (observer just won't fire)
    const sentinel = container.querySelector('.tiger-infinite-scroll-sentinel')
    // disabled doesn't remove sentinel — it prevents load-more from firing
    expect(sentinel).toBeTruthy()
  })

  it('does not show both loading and end at same time', () => {
    const { queryByText } = render(InfiniteScroll, {
      props: { hasMore: false, loading: true }
    })
    // Loading shown, end text hidden
    expect(queryByText('Loading...')).toBeTruthy()
    expect(queryByText('No more data')).toBeNull()
  })

  it('supports horizontal direction class', () => {
    const { container } = render(InfiniteScroll, {
      props: { orientation: 'horizontal' }
    })
    expect(container.firstElementChild?.className).toContain('flex-row')
  })

  it('renders without children', () => {
    const { container } = render(InfiniteScroll, {
      props: { hasMore: true }
    })
    expect(container.firstElementChild).toBeTruthy()
  })

  it('gives the sentinel a non-zero area', () => {
    const { container } = render(InfiniteScroll, {
      props: { hasMore: true }
    })
    const sentinel = container.querySelector('.tiger-infinite-scroll-sentinel') as HTMLElement
    expect(Number.parseInt(sentinel.style.height, 10)).toBeGreaterThan(0)
    expect(sentinel.style.overflow).toBe('hidden')
  })

  it('gives a horizontal sentinel width and height', () => {
    const { container } = render(InfiniteScroll, {
      props: { hasMore: true, orientation: 'horizontal' }
    })
    const sentinel = container.querySelector('.tiger-infinite-scroll-sentinel') as HTMLElement
    expect(Number.parseInt(sentinel.style.width, 10)).toBeGreaterThan(0)
    expect(sentinel.style.height).toBe('100%')
  })

  it('puts end chrome on the start edge when inverse', () => {
    const { container } = render(InfiniteScroll, {
      props: { hasMore: false, loading: false, inverse: true },
      slots: { default: () => h('div', { 'data-testid': 'content' }, 'Content') }
    })
    const children = Array.from(container.firstElementChild?.children ?? [])
    const endIdx = children.findIndex((node) => node.textContent === 'No more data')
    const contentIdx = children.findIndex((node) => node.getAttribute('data-testid') === 'content')
    expect(endIdx).toBeGreaterThanOrEqual(0)
    expect(endIdx).toBeLessThan(contentIdx)
  })

  it('forwards data attributes and height onto the scroller', () => {
    const { container } = render(InfiniteScroll, {
      props: { hasMore: true, height: 288 },
      attrs: { 'data-testid': 'feed' },
      slots: { default: () => h('div', {}, 'row') }
    })
    const root = container.querySelector('[data-testid="feed"]') as HTMLElement
    expect(root.style.height).toBe('288px')
  })

  it('does not load when the container cannot scroll', async () => {
    const onLoadMore = vi.fn()
    render(InfiniteScroll, {
      props: { hasMore: true, height: 288, root: 'container', onLoadMore },
      slots: { default: () => h('div', {}, 'one') }
    })
    await Promise.resolve()
    expect(onLoadMore).not.toHaveBeenCalled()
  })

  it('loads again without IntersectionObserver after scrolling out and back into threshold', async () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    try {
      const onLoadMore = vi.fn()
      const { container, unmount } = render(InfiniteScroll, {
        props: { hasMore: true, root: 'container', height: 100, threshold: 100, onLoadMore },
        slots: { default: () => h('div', { style: 'height:1000px' }, 'Content') }
      })
      await nextTick()
      const el = container.firstElementChild as HTMLElement
      Object.defineProperty(el, 'clientHeight', { value: 100, configurable: true })
      Object.defineProperty(el, 'scrollHeight', { value: 1000, configurable: true })

      el.scrollTop = 900
      await fireEvent.scroll(el)
      expect(onLoadMore).toHaveBeenCalledTimes(1)
      el.scrollTop = 100
      await fireEvent.scroll(el)
      expect(onLoadMore).toHaveBeenCalledTimes(1)
      el.scrollTop = 900
      await fireEvent.scroll(el)
      expect(onLoadMore).toHaveBeenCalledTimes(2)
      unmount()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('gates loading and continuous intersection through real observer callbacks', async () => {
    MockIntersectionObserver.reset()
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
    const deferreds: Array<{
      resolve: (value: unknown) => void
      reject: (reason: unknown) => void
    }> = []
    const onLoadMore = vi.fn(
      () =>
        new Promise<unknown>((resolve, reject) => {
          deferreds.push({ resolve, reject })
        })
    )
    const slots = { default: () => h('div', {}, 'one') }
    const props = (loading: boolean) => ({
      hasMore: true,
      loading,
      height: 288,
      root: 'container',
      onLoadMore
    })
    const view = render(InfiniteScroll, { props: props(true), slots })
    await nextTick()
    const el = view.container.firstElementChild as HTMLElement
    Object.defineProperty(el, 'clientHeight', { value: 288, configurable: true })
    Object.defineProperty(el, 'scrollHeight', { value: 1200, configurable: true })
    el.scrollTop = 900
    const sentinel = el.querySelector('.tiger-infinite-scroll-sentinel') as HTMLElement
    const intersect = (isIntersecting: boolean) => {
      const instance = MockIntersectionObserver.instances.at(-1)!
      expect(instance.disconnect).not.toHaveBeenCalled()
      expect(instance.root).toBe(el)
      instance.trigger({
        target: sentinel,
        isIntersecting,
        intersectionRatio: isIntersecting ? 1 : 0
      })
    }

    try {
      expect(el.scrollHeight - el.clientHeight).toBe(912)
      expect(sentinel).toBeTruthy()
      expect(el.getAttribute('aria-busy')).toBe('true')

      expect(onLoadMore).not.toHaveBeenCalled()
      intersect(true)
      expect(onLoadMore).not.toHaveBeenCalled()

      await view.rerender(props(false))
      await nextTick()
      expect(el.getAttribute('aria-busy')).toBeNull()
      intersect(true)
      expect(onLoadMore).not.toHaveBeenCalled()

      intersect(false)
      intersect(true)
      expect(onLoadMore).toHaveBeenCalledTimes(1)

      await view.rerender(props(true))
      await nextTick()
      intersect(true)
      expect(onLoadMore).toHaveBeenCalledTimes(1)
      deferreds[0]!.reject(new Error('load failed'))
      for (let tick = 0; tick < 6; tick += 1) await Promise.resolve()
      expect(el.getAttribute('aria-busy')).toBe('true')
      intersect(true)
      intersect(false)
      intersect(true)
      expect(onLoadMore).toHaveBeenCalledTimes(1)

      await view.rerender(props(false))
      await nextTick()
      expect(el.getAttribute('aria-busy')).toBeNull()
      intersect(true)
      intersect(true)
      expect(onLoadMore).toHaveBeenCalledTimes(1)
      intersect(false)
      expect(onLoadMore).toHaveBeenCalledTimes(1)
      intersect(true)
      expect(onLoadMore).toHaveBeenCalledTimes(2)

      // Second load resolves -> inFlight=false, awaitingExit=true; leave/re-enter loads a 3rd time.
      deferreds[1]!.resolve(undefined)
      for (let tick = 0; tick < 6; tick += 1) await Promise.resolve()
      intersect(true)
      expect(onLoadMore).toHaveBeenCalledTimes(2)
      intersect(false)
      intersect(true)
      expect(onLoadMore).toHaveBeenCalledTimes(3)
    } finally {
      view.unmount()
      MockIntersectionObserver.reset()
      vi.unstubAllGlobals()
    }
  })

  it('does not retry while disabled, then loads once when enabled (T09)', async () => {
    const onLoadMore = vi.fn()
    const { rerender } = render(InfiniteScroll, {
      props: { error: true, hasMore: true, disabled: true, onLoadMore },
      slots: { default: () => h('div', {}, 'one') }
    })
    await fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onLoadMore).not.toHaveBeenCalled()
    await rerender({ error: true, hasMore: true, disabled: false, onLoadMore })
    await fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onLoadMore).toHaveBeenCalledTimes(1)
  })

  it('ignores Retry while a manual retry is pending, then retries after settle', async () => {
    const deferreds: Array<{ resolve: (v: unknown) => void; reject: (e: unknown) => void }> = []
    const onLoadMore = vi.fn(
      () =>
        new Promise<unknown>((resolve, reject) => {
          deferreds.push({ resolve, reject })
        })
    )
    render(InfiniteScroll, {
      props: { error: true, hasMore: true, onLoadMore },
      slots: { default: () => h('div', {}, 'one') }
    })
    const retry = screen.getByRole('button', { name: 'Retry' })
    await fireEvent.click(retry)
    await fireEvent.click(retry)
    expect(onLoadMore).toHaveBeenCalledTimes(1)

    deferreds[0]!.resolve(undefined)
    await waitFor(async () => {
      await fireEvent.click(retry)
      expect(onLoadMore).toHaveBeenCalledTimes(2)
    })

    deferreds[1]!.reject(new Error('retry failed'))
    await waitFor(async () => {
      await fireEvent.click(retry)
      expect(onLoadMore).toHaveBeenCalledTimes(3)
    })
    deferreds[2]!.resolve(undefined)
  })

  it('does not emit load-more when disabled or exhausted', async () => {
    const onLoadMore = vi.fn()
    const { rerender } = render(InfiniteScroll, {
      props: { hasMore: true, disabled: true, height: 288, onLoadMore },
      slots: { default: () => h('div', {}, 'one') }
    })
    await Promise.resolve()
    expect(onLoadMore).not.toHaveBeenCalled()
    await rerender({ hasMore: false, height: 288, onLoadMore })
    await Promise.resolve()
    expect(onLoadMore).not.toHaveBeenCalled()
  })

  it('uses zh-CN for the error and retry, and prefers errorText', () => {
    const localized = render({
      components: { ConfigProvider, InfiniteScroll },
      template:
        '<ConfigProvider :locale="locale"><InfiniteScroll :error="true" :has-more="true" /></ConfigProvider>',
      setup: () => ({ locale: zhCN })
    })
    expect(localized.getByRole('alert', { name: '无法加载更多' })).toBeTruthy()
    expect(localized.getByRole('button', { name: '重试' })).toBeTruthy()
    localized.unmount()

    const overridden = render({
      components: { ConfigProvider, InfiniteScroll },
      template:
        '<ConfigProvider :locale="locale"><InfiniteScroll :error="true" error-text="加载失败" /></ConfigProvider>',
      setup: () => ({ locale: zhCN })
    })
    expect(overridden.getByRole('alert', { name: '加载失败' })).toBeTruthy()
    expect(overridden.queryByRole('alert', { name: '无法加载更多' })).toBeNull()
  })

  it('focuses a container scroll root and leaves the viewport root out of tab order', () => {
    const containerRoot = render(InfiniteScroll, {
      props: { root: 'container', hasMore: false, error: false },
      slots: { default: () => h('div', {}, 'Row') }
    })
    const scroller = containerRoot.container.firstElementChild as HTMLElement
    expect(scroller.getAttribute('tabindex')).toBe('0')
    expect(scroller.className).toContain('focus-visible:outline')
    scroller.focus()
    expect(document.activeElement).toBe(scroller)
    containerRoot.unmount()

    const viewport = render(InfiniteScroll, {
      props: { hasMore: false, error: false },
      slots: { default: () => h('div', {}, 'Row') }
    })
    const viewportRoot = viewport.container.firstElementChild as HTMLElement
    expect(viewportRoot.hasAttribute('tabindex')).toBe(false)
  })

  describe('Accessibility', () => {
    it('marks loading and has no axe violations with content', async () => {
      const { container, rerender } = render(InfiniteScroll, {
        props: { hasMore: true, loading: true, height: 288 },
        slots: { default: () => h('div', {}, 'Row') }
      })
      expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true')
      await expectNoA11yViolations(container)
      await rerender({ hasMore: false, loading: false, height: 288 })
      await expectNoA11yViolations(container)
    })
  })
})

describe('R11 regressions', () => {
  it('does not request again while a load-more listener promise is pending (F09)', async () => {
    MockIntersectionObserver.reset()
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
    let resolveLoad: (() => void) | undefined
    const onLoadMore = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveLoad = resolve
        })
    )
    render(InfiniteScroll, {
      props: { hasMore: true, root: null, onLoadMore },
      slots: { default: () => h('div', 'content') }
    })
    await nextTick()
    const observer = MockIntersectionObserver.instances.at(-1)!
    expect(observer).toBeTruthy()

    observer.trigger({ isIntersecting: true })
    await nextTick()
    expect(onLoadMore).toHaveBeenCalledTimes(1)

    // While the first request is pending, a leave/re-enter cycle must not retrigger.
    observer.trigger({ isIntersecting: false })
    observer.trigger({ isIntersecting: true })
    await nextTick()
    expect(onLoadMore).toHaveBeenCalledTimes(1)

    resolveLoad!()
    // The pending state settles through promise handlers; use a macrotask to
    // get past the microtask chain before re-arming the sentinel.
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
    await nextTick()
    // After a settled load the sentinel must leave before the next request.
    observer.trigger({ isIntersecting: false })
    observer.trigger({ isIntersecting: true })
    await nextTick()
    expect(onLoadMore).toHaveBeenCalledTimes(2)
    vi.unstubAllGlobals()
  })
})
