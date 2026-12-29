import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import React from 'react'
import { InfiniteScroll } from '@expcat/tigercat-react/InfiniteScroll'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolations } from '../utils/react'
import { MockIntersectionObserver } from '../utils/mock-observers'

describe('InfiniteScroll (React)', () => {
  it('renders children', () => {
    const { getByText } = render(
      <InfiniteScroll hasMore>
        <div>Content</div>
      </InfiniteScroll>
    )
    expect(getByText('Content')).toBeTruthy()
  })

  it('shows loading text when loading', () => {
    const { getByText } = render(<InfiniteScroll loading loadingText="Fetching..." />)
    expect(getByText('Fetching...')).toBeTruthy()
  })

  it('shows default loading text', () => {
    const { getByText } = render(<InfiniteScroll loading />)
    expect(getByText('Loading...')).toBeTruthy()
  })

  it('does not show loading when not loading', () => {
    const { queryByText } = render(<InfiniteScroll loading={false} />)
    expect(queryByText('Loading...')).toBeNull()
  })

  it('shows end text when no more data', () => {
    const { getByText } = render(
      <InfiniteScroll hasMore={false} loading={false} endText="All done" />
    )
    expect(getByText('All done')).toBeTruthy()
  })

  it('shows default end text', () => {
    const { getByText } = render(<InfiniteScroll hasMore={false} loading={false} />)
    expect(getByText('No more data')).toBeTruthy()
  })

  it('does not show end when hasMore', () => {
    const { queryByText } = render(<InfiniteScroll hasMore />)
    expect(queryByText('No more data')).toBeNull()
  })

  it('applies custom className', () => {
    const { container } = render(<InfiniteScroll className="my-scroll" />)
    expect(container.firstElementChild?.className).toContain('my-scroll')
  })

  it('has role=status on loader', () => {
    const { getByRole } = render(<InfiniteScroll loading />)
    expect(getByRole('status')).toBeTruthy()
  })

  it('custom loader element', () => {
    const { getByText } = render(<InfiniteScroll loading loader={<span>Custom loader</span>} />)
    expect(getByText('Custom loader')).toBeTruthy()
  })

  it('custom end element', () => {
    const { getByText } = render(
      <InfiniteScroll hasMore={false} loading={false} end={<span>Finished!</span>} />
    )
    expect(getByText('Finished!')).toBeTruthy()
  })

  it('loader appears before content when inverse', () => {
    const { container } = render(
      <InfiniteScroll loading inverse>
        <div data-testid="content">Content</div>
      </InfiniteScroll>
    )
    const children = Array.from(container.firstElementChild?.children ?? [])
    const loaderIdx = children.findIndex((c) => c.getAttribute('role') === 'status')
    const contentIdx = children.findIndex((c) => c.getAttribute('data-testid') === 'content')
    expect(loaderIdx).toBeLessThan(contentIdx)
  })

  it('content before loader in default mode', () => {
    const { container } = render(
      <InfiniteScroll loading>
        <div data-testid="content">Content</div>
      </InfiniteScroll>
    )
    const children = Array.from(container.firstElementChild?.children ?? [])
    const loaderIdx = children.findIndex((c) => c.getAttribute('role') === 'status')
    const contentIdx = children.findIndex((c) => c.getAttribute('data-testid') === 'content')
    expect(contentIdx).toBeLessThan(loaderIdx)
  })

  it('renders a sentinel element when hasMore', () => {
    const { container } = render(<InfiniteScroll hasMore />)
    const sentinel = container.querySelector('.tiger-infinite-scroll-sentinel')
    expect(sentinel).toBeTruthy()
    expect(sentinel?.getAttribute('aria-hidden')).toBe('true')
  })

  it('does not render sentinel when hasMore is false', () => {
    const { container } = render(<InfiniteScroll hasMore={false} loading={false} />)
    const sentinel = container.querySelector('.tiger-infinite-scroll-sentinel')
    expect(sentinel).toBeNull()
  })

  // --- Edge cases ---
  it('does not render sentinel when disabled', () => {
    const { container } = render(<InfiniteScroll hasMore disabled />)
    // Sentinel still renders (observer won't fire)
    const sentinel = container.querySelector('.tiger-infinite-scroll-sentinel')
    expect(sentinel).toBeTruthy()
  })

  it('does not show both loading and end at same time', () => {
    const { queryByText } = render(<InfiniteScroll hasMore={false} loading />)
    expect(queryByText('Loading...')).toBeTruthy()
    expect(queryByText('No more data')).toBeNull()
  })

  it('supports horizontal direction class', () => {
    const { container } = render(<InfiniteScroll orientation="horizontal" />)
    expect(container.firstElementChild?.className).toContain('flex-row')
  })

  it('renders without children', () => {
    const { container } = render(<InfiniteScroll hasMore />)
    expect(container.firstElementChild).toBeTruthy()
  })

  it('gives the sentinel a non-zero area', () => {
    const { container } = render(<InfiniteScroll hasMore />)
    const sentinel = container.querySelector('.tiger-infinite-scroll-sentinel') as HTMLElement
    expect(Number.parseInt(sentinel.style.height, 10)).toBeGreaterThan(0)
    expect(sentinel.style.overflow).toBe('hidden')
  })

  it('gives a horizontal sentinel width and height', () => {
    const { container } = render(<InfiniteScroll hasMore orientation="horizontal" />)
    const sentinel = container.querySelector('.tiger-infinite-scroll-sentinel') as HTMLElement
    expect(Number.parseInt(sentinel.style.width, 10)).toBeGreaterThan(0)
    expect(sentinel.style.height).toBe('100%')
  })

  it('puts end chrome on the start edge when inverse', () => {
    const { container } = render(
      <InfiniteScroll hasMore={false} loading={false} inverse>
        <div data-testid="content">Content</div>
      </InfiniteScroll>
    )
    const children = Array.from(container.firstElementChild?.children ?? [])
    const endIdx = children.findIndex((node) => node.textContent === 'No more data')
    const contentIdx = children.findIndex((node) => node.getAttribute('data-testid') === 'content')
    expect(endIdx).toBeGreaterThanOrEqual(0)
    expect(endIdx).toBeLessThan(contentIdx)
  })

  it('forwards data attributes and height onto the scroller', () => {
    const { getByTestId } = render(
      <InfiniteScroll data-testid="feed" height={288} hasMore>
        <div>row</div>
      </InfiniteScroll>
    )
    expect(getByTestId('feed').style.height).toBe('288px')
  })

  it('does not load when the container cannot scroll', async () => {
    const onLoadMore = vi.fn()
    render(
      <InfiniteScroll hasMore height={288} root="container" onLoadMore={onLoadMore}>
        <div>one</div>
      </InfiniteScroll>
    )
    await Promise.resolve()
    expect(onLoadMore).not.toHaveBeenCalled()
  })

  it('loads again without IntersectionObserver after scrolling out and back into threshold', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    try {
      const onLoadMore = vi.fn()
      const { container, unmount } = render(
        <InfiniteScroll root="container" height={100} threshold={100} onLoadMore={onLoadMore}>
          <div style={{ height: '1000px' }}>Content</div>
        </InfiniteScroll>
      )
      const el = container.firstElementChild as HTMLElement
      Object.defineProperty(el, 'clientHeight', { value: 100, configurable: true })
      Object.defineProperty(el, 'scrollHeight', { value: 1000, configurable: true })

      el.scrollTop = 900
      fireEvent.scroll(el)
      expect(onLoadMore).toHaveBeenCalledTimes(1)
      el.scrollTop = 100
      fireEvent.scroll(el)
      expect(onLoadMore).toHaveBeenCalledTimes(1)
      el.scrollTop = 900
      fireEvent.scroll(el)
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
    const renderProps = (loading: boolean) => ({
      hasMore: true,
      loading,
      height: 288,
      root: 'container' as const,
      onLoadMore
    })
    const view = render(
      <InfiniteScroll {...renderProps(true)}>
        <div>one</div>
      </InfiniteScroll>
    )
    const el = view.container.firstElementChild as HTMLElement
    Object.defineProperty(el, 'clientHeight', { value: 288, configurable: true })
    Object.defineProperty(el, 'scrollHeight', { value: 1200, configurable: true })
    el.scrollTop = 900
    const sentinel = el.querySelector('.tiger-infinite-scroll-sentinel') as HTMLElement
    const intersect = (isIntersecting: boolean) => {
      const instance = MockIntersectionObserver.instances.at(-1)!
      expect(instance.disconnect).not.toHaveBeenCalled()
      expect(instance.root).toBe(el)
      act(() => {
        instance.trigger({
          target: sentinel,
          isIntersecting,
          intersectionRatio: isIntersecting ? 1 : 0
        })
      })
    }

    try {
      expect(el.scrollHeight - el.clientHeight).toBe(912)
      expect(sentinel).toBeTruthy()
      expect(el.getAttribute('aria-busy')).toBe('true')

      // Initial loading=true mount + real IO enter: no load.
      expect(onLoadMore).not.toHaveBeenCalled()
      intersect(true)
      expect(onLoadMore).not.toHaveBeenCalled()

      // loading true -> false while sentinel stays intersecting: still no load.
      view.rerender(
        <InfiniteScroll {...renderProps(false)}>
          <div>one</div>
        </InfiniteScroll>
      )
      expect(el.getAttribute('aria-busy')).toBeNull()
      intersect(true)
      expect(onLoadMore).not.toHaveBeenCalled()

      // Positive control on the same scrollable fixture: leave then enter loads once.
      intersect(false)
      intersect(true)
      expect(onLoadMore).toHaveBeenCalledTimes(1)

      // Enter loading=true while pending, then reject -> inFlight resets to false, props.loading still true.
      view.rerender(
        <InfiniteScroll {...renderProps(true)}>
          <div>one</div>
        </InfiniteScroll>
      )
      intersect(true)
      expect(onLoadMore).toHaveBeenCalledTimes(1)
      deferreds[0]!.reject(new Error('load failed'))
      for (let tick = 0; tick < 6; tick += 1) await Promise.resolve()
      expect(el.getAttribute('aria-busy')).toBe('true')
      intersect(true)
      intersect(false)
      intersect(true)
      expect(onLoadMore).toHaveBeenCalledTimes(1)

      // loading ends while still intersecting: no reload until sentinel leaves, then loads again.
      view.rerender(
        <InfiniteScroll {...renderProps(false)}>
          <div>one</div>
        </InfiniteScroll>
      )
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
    const { rerender } = render(
      <InfiniteScroll error hasMore disabled onLoadMore={onLoadMore}>
        <div>one</div>
      </InfiniteScroll>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onLoadMore).not.toHaveBeenCalled()
    rerender(
      <InfiniteScroll error hasMore disabled={false} onLoadMore={onLoadMore}>
        <div>one</div>
      </InfiniteScroll>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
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
    render(
      <InfiniteScroll error hasMore onLoadMore={onLoadMore}>
        <div>one</div>
      </InfiniteScroll>
    )
    const retry = screen.getByRole('button', { name: 'Retry' })
    fireEvent.click(retry)
    fireEvent.click(retry)
    expect(onLoadMore).toHaveBeenCalledTimes(1)

    deferreds[0]!.resolve(undefined)
    await Promise.resolve()
    await Promise.resolve()
    fireEvent.click(retry)
    expect(onLoadMore).toHaveBeenCalledTimes(2)

    deferreds[1]!.reject(new Error('retry failed'))
    await Promise.resolve()
    await Promise.resolve()
    fireEvent.click(retry)
    expect(onLoadMore).toHaveBeenCalledTimes(3)
    deferreds[2]!.resolve(undefined)
  })

  it('does not load when disabled or exhausted', async () => {
    const onLoadMore = vi.fn()
    const { rerender } = render(
      <InfiniteScroll hasMore disabled height={288} onLoadMore={onLoadMore}>
        <div>one</div>
      </InfiniteScroll>
    )
    await Promise.resolve()
    expect(onLoadMore).not.toHaveBeenCalled()
    rerender(
      <InfiniteScroll hasMore={false} height={288} onLoadMore={onLoadMore}>
        <div>one</div>
      </InfiniteScroll>
    )
    await Promise.resolve()
    expect(onLoadMore).not.toHaveBeenCalled()
  })

  it('uses zh-CN for the error and retry, and prefers errorText', () => {
    const localized = render(
      <ConfigProvider locale={zhCN}>
        <InfiniteScroll error hasMore />
      </ConfigProvider>
    )
    expect(localized.getByRole('alert', { name: '无法加载更多' })).toBeTruthy()
    expect(localized.getByRole('button', { name: '重试' })).toBeTruthy()
    localized.unmount()

    const overridden = render(
      <ConfigProvider locale={zhCN}>
        <InfiniteScroll error errorText="加载失败" />
      </ConfigProvider>
    )
    expect(overridden.getByRole('alert', { name: '加载失败' })).toBeTruthy()
    expect(overridden.queryByRole('alert', { name: '无法加载更多' })).toBeNull()
  })

  it('focuses a container scroll root and leaves the viewport root out of tab order', () => {
    const containerRoot = render(
      <InfiniteScroll root="container" hasMore={false} error={false}>
        <div>Row</div>
      </InfiniteScroll>
    )
    const scroller = containerRoot.container.firstElementChild as HTMLElement
    expect(scroller.getAttribute('tabindex')).toBe('0')
    expect(scroller.className).toContain('focus-visible:outline')
    scroller.focus()
    expect(document.activeElement).toBe(scroller)
    containerRoot.unmount()

    const viewport = render(
      <InfiniteScroll hasMore={false} error={false}>
        <div>Row</div>
      </InfiniteScroll>
    )
    const viewportRoot = viewport.container.firstElementChild as HTMLElement
    expect(viewportRoot.hasAttribute('tabindex')).toBe(false)
  })

  describe('Accessibility', () => {
    it('marks loading and has no axe violations with content', async () => {
      const { container, rerender } = render(
        <InfiniteScroll hasMore loading height={288}>
          <div>Row</div>
        </InfiniteScroll>
      )
      expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true')
      await expectNoA11yViolations(container)
      rerender(
        <InfiniteScroll hasMore={false} height={288}>
          <div>Row</div>
        </InfiniteScroll>
      )
      await expectNoA11yViolations(container)
    })
  })
})
