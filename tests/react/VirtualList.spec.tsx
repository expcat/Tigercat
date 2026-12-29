/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent, act } from '@testing-library/react'
import React, { createRef } from 'react'
import * as core from '@expcat/tigercat-core'
import type { VirtualListSizeStrategy } from '@expcat/tigercat-core'
import { VirtualList, type VirtualListHandle } from '@expcat/tigercat-react/VirtualList'
import { expectNoA11yViolations } from '../utils/react'
import { MockResizeObserver } from '../utils/mock-observers'

describe('VirtualList', () => {
  const defaultProps = {
    itemCount: 1000,
    itemHeight: 40,
    height: 400,
    renderItem: ({ index }: { index: number }) => <div>Item {index}</div>
  }

  it.each([undefined, 'Items'])('chains native keydown with ariaLabel=%s', (ariaLabel) => {
    const onKeyDown = vi.fn()
    const { container } = render(
      <VirtualList {...defaultProps} ariaLabel={ariaLabel} onKeyDown={onKeyDown} />
    )
    const outer = container.firstElementChild as HTMLElement
    fireEvent.keyDown(outer, { key: 'End' })
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    expect(onKeyDown.mock.calls[0][0].defaultPrevented).toBe(Boolean(ariaLabel))
    expect(outer.scrollTop > 0).toBe(Boolean(ariaLabel))
  })

  // --- Basic rendering ---
  it('renders with default props', () => {
    const { container } = render(<VirtualList {...defaultProps} />)
    expect(container.firstElementChild).toBeInTheDocument()
  })

  it('renders scrollable container with correct height', () => {
    const { container } = render(<VirtualList {...defaultProps} />)
    const outer = container.firstElementChild as HTMLElement
    expect(outer.style.height).toBe('400px')
  })

  it('renders inner spacer with total height', () => {
    const { container } = render(<VirtualList {...defaultProps} />)
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    expect(inner.style.height).toBe('40000px')
  })

  it('applies className', () => {
    const { container } = render(<VirtualList {...defaultProps} className="my-vl" />)
    expect(container.querySelector('.my-vl')).toBeInTheDocument()
  })

  // --- Visible items ---
  it('renders only visible items (+ overscan)', () => {
    const { container } = render(<VirtualList {...defaultProps} />)
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    const itemContainer = inner.firstElementChild as HTMLElement
    // Default overscan is 5: startRaw=0, endRaw=400/40=10 -> [0, 15).
    expect(itemContainer.children.length).toBe(15)
    const initialLabels = Array.from(itemContainer.children, (node) => node.textContent)
    expect(initialLabels).toEqual(Array.from({ length: 15 }, (_, index) => `Item ${index}`))
    expect(itemContainer.firstElementChild).toHaveAttribute('role', 'listitem')
    expect(itemContainer.firstElementChild).toHaveAttribute('aria-posinset', '1')
    expect(itemContainer.lastElementChild).toHaveAttribute('aria-posinset', '15')

    // Mid-scroll window: startRaw=800/40=20, endRaw=ceil(1200/40)=30, overscan 5 -> [15, 35).
    outer.scrollTop = 800
    fireEvent.scroll(outer)
    expect(itemContainer.children.length).toBe(20)
    expect(itemContainer.firstElementChild?.textContent).toBe('Item 15')
    expect(itemContainer.lastElementChild?.textContent).toBe('Item 34')
    expect(itemContainer.firstElementChild).toHaveAttribute('aria-posinset', '16')
  })

  // --- Scroll event ---
  it('calls onScroll with the current scrollTop', () => {
    const onScroll = vi.fn()
    const { container } = render(<VirtualList {...defaultProps} onScroll={onScroll} />)
    const outer = container.firstElementChild as HTMLElement
    outer.scrollTop = 500
    fireEvent.scroll(outer)
    expect(onScroll).toHaveBeenCalledWith(500)
  })

  it('keeps arrow keys anchored to the scrolled window', () => {
    const { container } = render(<VirtualList {...defaultProps} ariaLabel="Rows" overscan={0} />)
    const outer = container.firstElementChild as HTMLElement
    outer.scrollTop = 800
    fireEvent.scroll(outer)

    fireEvent.keyDown(outer, { key: 'ArrowDown' })
    expect(outer.scrollTop).toBe(800)

    fireEvent.keyDown(outer, { key: 'ArrowUp' })
    expect(outer.scrollTop).toBe(800)

    fireEvent.keyDown(outer, { key: 'ArrowUp' })
    expect(outer.scrollTop).toBe(760)
  })

  it('keeps consecutive native arrow keys in one task monotonic while preserving frame-by-frame keys', async () => {
    const onScroll = vi.fn()
    const { container } = render(
      <VirtualList
        itemCount={20}
        estimatedItemHeight={40}
        height={120}
        overscan={0}
        ariaLabel="Rows"
        onScroll={onScroll}
        renderItem={({ index }) => <div style={{ height: '40px' }}>Item {index}</div>}
      />
    )
    const outer = container.firstElementChild as HTMLElement
    outer.focus()
    const press = (target: HTMLElement, key: string) =>
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

    const sameTaskSeq: number[] = []
    act(() => {
      for (let i = 0; i < 5; i++) {
        expect(press(outer, 'ArrowDown')).toBe(false)
        sameTaskSeq.push(outer.scrollTop)
      }
    })
    expect(sameTaskSeq).toEqual([0, 0, 40, 80, 120])
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })
    expect(outer.scrollTop).toBe(120)

    const homeEndSeq: number[] = []
    act(() => {
      for (const key of ['End', 'End', 'Home', 'Home']) {
        press(outer, key)
        homeEndSeq.push(outer.scrollTop)
      }
    })
    expect(homeEndSeq).toEqual([680, 680, 0, 0])

    act(() => {
      press(outer, 'Home')
    })
    act(() => {
      outer.scrollTop = 400
      press(outer, 'ArrowDown')
    })
    expect(outer.scrollTop).toBe(400)

    const { container: frameContainer } = render(
      <VirtualList
        itemCount={20}
        estimatedItemHeight={40}
        height={120}
        overscan={0}
        ariaLabel="Frame rows"
        renderItem={({ index }) => <div style={{ height: '40px' }}>Item {index}</div>}
      />
    )
    const frameOuter = frameContainer.firstElementChild as HTMLElement
    const frameSeq: number[] = []
    for (let i = 0; i < 5; i++) {
      await act(async () => {
        press(frameOuter, 'ArrowDown')
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      })
      frameSeq.push(frameOuter.scrollTop)
    }
    expect(frameSeq).toEqual([0, 0, 40, 80, 120])
  })

  // --- Variable size via getItemHeight ---
  it('renders variable-height items via getItemHeight prop', () => {
    const getItemHeight = (index: number) => (index % 2 === 0 ? 30 : 60)
    const { container } = render(
      <VirtualList
        itemCount={100}
        getItemHeight={getItemHeight}
        height={400}
        overscan={2}
        renderItem={({ index }) => <div>Item {index}</div>}
      />
    )
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    // total: 50*30 + 50*60 = 1500 + 3000 = 4500
    expect(inner.style.height).toBe('4500px')

    const itemContainer = inner.firstElementChild as HTMLElement
    const firstItem = itemContainer.firstElementChild as HTMLElement
    expect(firstItem.style.height).toBe('')
  })

  // --- Custom sizeStrategy ---
  it('uses custom sizeStrategy prop', () => {
    const customStrategy = {
      getRange: () => ({ startIndex: 0, endIndex: 2, offsetTop: 0, totalHeight: 300 }),
      getItemHeight: () => 100,
      getItemOffset: (i: number) => i * 100
    }
    const { container } = render(
      <VirtualList
        itemCount={3}
        sizeStrategy={customStrategy}
        height={200}
        renderItem={({ index }) => <div>Item {index}</div>}
      />
    )
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    expect(inner.style.height).toBe('300px')
    const itemContainer = inner.firstElementChild as HTMLElement
    expect(itemContainer.children.length).toBe(3)
  })

  // --- Edge cases ---
  it('renders with zero items', () => {
    const { container } = render(
      <VirtualList
        itemCount={0}
        itemHeight={40}
        height={400}
        renderItem={defaultProps.renderItem}
      />
    )
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    expect(inner.style.height).toBe('0px')
  })

  it('renders with single item', () => {
    const { container } = render(
      <VirtualList
        itemCount={1}
        itemHeight={40}
        height={400}
        renderItem={defaultProps.renderItem}
      />
    )
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    expect(inner.style.height).toBe('40px')
    const itemContainer = inner.firstElementChild as HTMLElement
    expect(itemContainer.children.length).toBe(1)
  })

  it('renders with very large itemCount', () => {
    const { container } = render(
      <VirtualList
        itemCount={100_000}
        itemHeight={40}
        height={400}
        renderItem={defaultProps.renderItem}
      />
    )
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    expect(inner.style.height).toBe('4000000px')
    const itemContainer = inner.firstElementChild as HTMLElement
    expect(itemContainer.children.length).toBeLessThan(30)
  })

  it('renders with overscan=0', () => {
    const { container, rerender } = render(
      <VirtualList
        itemCount={100}
        itemHeight={40}
        height={200}
        overscan={0}
        renderItem={defaultProps.renderItem}
      />
    )
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    const itemContainer = inner.firstElementChild as HTMLElement
    // 200/40 = 5 visible, overscan 0, exclusive end → 5 items
    expect(itemContainer.children.length).toBe(5)
    expect(itemContainer.firstElementChild?.textContent).toBe('Item 0')
    expect(itemContainer.lastElementChild?.textContent).toBe('Item 4')

    rerender(
      <VirtualList
        itemCount={100}
        itemHeight={40}
        height={200}
        overscan={5}
        renderItem={defaultProps.renderItem}
      />
    )
    // endRaw = ceil(200/40) = 5, + overscan 5 -> exclusive end 10
    expect(itemContainer.children.length).toBe(10)
    expect(itemContainer.firstElementChild?.textContent).toBe('Item 0')
    expect(itemContainer.lastElementChild?.textContent).toBe('Item 9')
  })

  it('renders with estimatedItemHeight (dynamic strategy)', () => {
    const originalOffsetHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'offsetHeight'
    )
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        if (!this.hasAttribute('role') || this.getAttribute('role') !== 'listitem') {
          return originalOffsetHeight?.get?.call(this) ?? 0
        }
        const posinset = Number(this.getAttribute('aria-posinset')) - 1
        return posinset >= 20 ? 80 : 0
      }
    })
    try {
      const { container } = render(
        <VirtualList
          itemCount={50}
          estimatedItemHeight={60}
          height={300}
          overscan={5}
          renderItem={defaultProps.renderItem}
        />
      )
      const outer = container.firstElementChild as HTMLElement
      const inner = outer.firstElementChild as HTMLElement
      const firstRow = () => inner.querySelector('[role="listitem"]')

      // Before scroll: 50 unmeasured items at estimated 60px; new rows (>= index 20) are 80px.
      expect(inner.style.height).toBe('3000px')
      expect(firstRow()?.textContent).toBe('Item 0')
      expect(firstRow()).toHaveAttribute('aria-posinset', '1')

      // Scroll to px 1200: startRaw=20 (>=20), window [15, 28] gets measured at 80px
      // while indices 15..19 keep estimate 60px (0px read is not committed) and 29..49 keep 60px:
      // 20 * 60 + 10 * 80 + 20 * 60 = 3200px (not 3000px), first item = 15.
      outer.scrollTop = 1200
      fireEvent.scroll(outer)
      expect(inner.style.height).toBe('3200px')
      expect(inner.style.height).not.toBe('3000px')
      expect(firstRow()?.textContent).toBe('Item 15')
      expect(firstRow()).toHaveAttribute('aria-posinset', '16')
    } finally {
      if (originalOffsetHeight) {
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeight)
      }
    }
  })

  it('applies height=0 gracefully', () => {
    const { container } = render(
      <VirtualList itemCount={10} itemHeight={40} height={0} renderItem={defaultProps.renderItem} />
    )
    const outer = container.firstElementChild as HTMLElement
    expect(outer.style.height).toBe('0px')
  })
  it('forwards data attributes onto the scroller', () => {
    const { getByTestId } = render(<VirtualList {...defaultProps} data-testid="vl-root" />)
    expect(getByTestId('vl-root')).toHaveAttribute('role', 'list')
  })

  it('pins fixed-height items without clipping the focus ring', () => {
    const { container } = render(<VirtualList {...defaultProps} overscan={0} />)
    const item = container.querySelector('[role="listitem"]') as HTMLElement
    expect(item.style.height).toBe('40px')
    expect(item.style.overflow).not.toBe('hidden')
  })

  it('warns once when fixed row content overflows itemHeight and stays silent when it fits', () => {
    core.resetDevWarnCache()
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const original = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight')!
    let contentHeight = 90
    let scrollHeightReads = 0
    Object.defineProperty(Element.prototype, 'scrollHeight', {
      configurable: true,
      get() {
        if (this.getAttribute('role') === 'listitem') scrollHeightReads += 1
        return this.getAttribute('role') === 'listitem' ? contentHeight : 0
      }
    })
    try {
      const props = {
        ...defaultProps,
        itemCount: 20,
        height: 120,
        overscan: 0,
        getItemKey: (index: number) => `fixed-overflow-${index}`
      }
      const first = render(<VirtualList {...props} />)
      expect(warnSpy).toHaveBeenCalledTimes(1)
      expect(warnSpy).toHaveBeenCalledWith(
        'Fixed row height 40px is smaller than the measured content (90px)'
      )

      contentHeight = 40
      core.resetDevWarnCache()
      warnSpy.mockClear()
      const second = render(<VirtualList {...props} getItemKey={(i) => `fixed-fit-${i}`} />)
      expect(warnSpy).not.toHaveBeenCalled()
      first.unmount()
      second.unmount()

      vi.stubEnv('NODE_ENV', 'production')
      contentHeight = 90
      scrollHeightReads = 0
      core.resetDevWarnCache()
      warnSpy.mockClear()
      const prodList = render(<VirtualList {...props} getItemKey={(i) => `fixed-prod-${i}`} />)
      expect(warnSpy).not.toHaveBeenCalled()
      expect(scrollHeightReads).toBe(0)
      prodList.unmount()
    } finally {
      vi.unstubAllEnvs()
      Object.defineProperty(Element.prototype, 'scrollHeight', original)
      warnSpy.mockRestore()
      core.resetDevWarnCache()
    }
  })

  it('updates the visible window after scrolling', () => {
    const { container } = render(<VirtualList {...defaultProps} overscan={0} />)
    const outer = container.firstElementChild as HTMLElement
    outer.scrollTop = 500
    fireEvent.scroll(outer)
    const labels = [...container.querySelectorAll('[role="listitem"]')].map(
      (node) => node.textContent
    )
    expect(labels).toContain('Item 12')
  })

  it('scrolls to an index through the imperative handle', () => {
    const ref = createRef<VirtualListHandle>()
    const { container } = render(
      <VirtualList {...defaultProps} overscan={0} ref={ref} aria-label="Rows" />
    )
    act(() => {
      ref.current?.scrollToIndex(500)
    })
    expect(ref.current?.getScrollElement()?.scrollTop).toBe(20000)
    expect(container.textContent).toContain('Item 500')
  })

  it('keeps row observers bound when measured sizes stay unchanged', () => {
    const originalOffsetHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'offsetHeight'
    )
    let rowHeight = 40
    let firstRow: HTMLElement | null = null
    MockResizeObserver.reset()
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        return this === firstRow ? rowHeight : 40
      }
    })

    try {
      const props = {
        itemCount: 20,
        estimatedItemHeight: 40,
        height: 120,
        overscan: 0,
        renderItem: ({ index }: { index: number }) => <div>Row {index}</div>
      }
      const { container, rerender } = render(<VirtualList {...props} />)
      const inner = container.firstElementChild?.firstElementChild as HTMLElement
      firstRow = container.querySelector('[role="listitem"]')
      expect(inner.style.height).toBe('800px')
      expect(MockResizeObserver.instances.length).toBeGreaterThan(0)
      const createdBefore = MockResizeObserver.instances.length
      const disconnectedBefore = MockResizeObserver.instances.reduce(
        (sum, observer) => sum + observer.disconnect.mock.calls.length,
        0
      )

      act(() => {
        for (const observer of [...MockResizeObserver.instances]) observer.trigger(100, 40)
      })
      rerender(<VirtualList {...props} />)
      act(() => {
        for (const observer of [...MockResizeObserver.instances]) observer.trigger(100, 40)
      })

      expect(MockResizeObserver.instances.length - createdBefore).toBe(0)
      const disconnectedAfter = MockResizeObserver.instances.reduce(
        (sum, observer) => sum + observer.disconnect.mock.calls.length,
        0
      )
      expect(disconnectedAfter - disconnectedBefore).toBe(0)

      rowHeight = 88
      act(() => {
        for (const observer of [...MockResizeObserver.instances]) observer.trigger(100, 88)
      })
      expect(inner.style.height).toBe('848px')
    } finally {
      vi.unstubAllGlobals()
      if (originalOffsetHeight) {
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeight)
      }
    }
  })

  it('updates the visible row count on each itemCount 1 -> 2 -> 1 -> 2 change', () => {
    MockResizeObserver.reset()
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    const originalOffsetHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'offsetHeight'
    )
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        return 40
      }
    })
    const renderList = (count: number) => (
      <VirtualList
        itemCount={count}
        estimatedItemHeight={40}
        height={120}
        overscan={0}
        getItemKey={(index) => `row-${index}`}
        renderItem={({ index }) => <div>Row {index}</div>}
      />
    )
    try {
      const { container, rerender } = render(renderList(1))
      const visibleCounts = [container.querySelectorAll('[role="listitem"]').length]
      for (const count of [2, 1, 2]) {
        rerender(renderList(count))
        act(() => {
          for (const observer of MockResizeObserver.instances) {
            if (!observer.disconnect.mock.calls.length) observer.trigger(100, 40)
          }
        })
        visibleCounts.push(container.querySelectorAll('[role="listitem"]').length)
      }
      expect(visibleCounts).toEqual([1, 2, 1, 2])
    } finally {
      vi.unstubAllGlobals()
      if (originalOffsetHeight) {
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeight)
      }
    }
  })

  describe('Accessibility', () => {
    it('names the list and has no axe violations with visible items', async () => {
      const { container, getByRole } = render(
        <VirtualList {...defaultProps} aria-label="Rows" overscan={0} />
      )
      expect(getByRole('list')).toHaveAccessibleName('Rows')
      expect(container.querySelectorAll('[role="listitem"]').length).toBeGreaterThan(0)
      await expectNoA11yViolations(container)
    })
  })

  it('syncs positional keys once per built-in dynamic strategy and itemCount', () => {
    const originalDynamic = core.dynamicSizeStrategy
    const setItemKeysSpy = vi.fn()
    const positionalCalls = () =>
      setItemKeysSpy.mock.calls.filter(([keys]) => typeof keys[0] === 'number').length
    const strategySpy = vi
      .spyOn(core, 'dynamicSizeStrategy')
      .mockImplementation((estimatedHeight, initialCount) => {
        const strategy = originalDynamic(estimatedHeight, initialCount)
        setItemKeysSpy.mockImplementation(
          strategy.setItemKeys ? strategy.setItemKeys.bind(strategy) : () => undefined
        )
        return { ...strategy, setItemKeys: setItemKeysSpy }
      })
    vi.stubGlobal('ResizeObserver', undefined)
    const customSetItemKeys = vi.fn()
    const customStrategy = {
      getRange: core.fixedSizeStrategy(40).getRange,
      getItemHeight: () => 40,
      getItemOffset: (index: number) => index * 40,
      updateItemHeight: () => undefined,
      setItemKeys: customSetItemKeys
    }
    const renderList = (
      count: number,
      getItemKey?: (index: number) => string,
      sizeStrategy?: VirtualListSizeStrategy
    ) => (
      <VirtualList
        itemCount={count}
        estimatedItemHeight={40}
        height={200}
        overscan={2}
        getItemKey={getItemKey}
        sizeStrategy={sizeStrategy}
        renderItem={({ index }) => <div>Row {index}</div>}
      />
    )
    try {
      const { container, rerender } = render(renderList(1000))
      const outer = container.firstElementChild as HTMLElement
      expect(setItemKeysSpy).toHaveBeenCalledTimes(1)
      expect(setItemKeysSpy.mock.calls[0][0]).toHaveLength(1000)
      for (let step = 1; step <= 5; step++) {
        outer.scrollTop = step * 80
        fireEvent.scroll(outer)
      }
      expect(setItemKeysSpy).toHaveBeenCalledTimes(1)
      rerender(renderList(1200))
      expect(setItemKeysSpy).toHaveBeenCalledTimes(2)
      expect(setItemKeysSpy.mock.calls[1][0]).toHaveLength(1200)
      const beforeExplicit = positionalCalls()
      rerender(renderList(1200, (index) => `row-${index}`))
      expect(positionalCalls()).toBe(beforeExplicit)
      rerender(renderList(1200))
      expect(positionalCalls()).toBe(beforeExplicit + 1)

      rerender(renderList(1200, undefined, customStrategy))
      rerender(renderList(1200, undefined, undefined))
      rerender(renderList(1200, undefined, customStrategy))
      const customBeforeScroll = customSetItemKeys.mock.calls.length
      for (let step = 1; step <= 5; step++) {
        outer.scrollTop = step * 80
        fireEvent.scroll(outer)
      }
      expect(customSetItemKeys.mock.calls.length).toBeGreaterThan(customBeforeScroll)
    } finally {
      strategySpy.mockRestore()
      vi.unstubAllGlobals()
    }
  })

  it('remeasures a reset row and retries rejected heights after remount', () => {
    MockResizeObserver.reset()
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    const offsetHeight = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(60)
    let keys = ['a']
    let accept = true
    const heights = new Map<string | number, number>()
    const update = vi.fn((_index: number, measured: number, key?: string | number) => {
      if (accept) heights.set(key!, measured)
    })
    const strategy: VirtualListSizeStrategy = {
      setItemKeys: (next) => {
        for (const key of heights.keys()) if (!next.includes(key)) heights.delete(key)
      },
      getItemHeight: (index) => heights.get(keys[index]) ?? 40,
      getItemOffset: (index) => index * 40,
      getRange: (_scroll, _height, count) => ({
        startIndex: 0,
        endIndex: count - 1,
        offsetTop: 0,
        totalHeight: count * (heights.get(keys[0]) ?? 40)
      }),
      updateItemHeight: update
    }
    const view = () => (
      <VirtualList
        itemCount={keys.length}
        getItemKey={(index) => keys[index]}
        sizeStrategy={strategy}
        height={100}
        renderItem={({ index }) => <div>{keys[index]}</div>}
      />
    )
    const resize = (height: number) =>
      act(() => {
        for (const observer of MockResizeObserver.instances) {
          if (observer.disconnect.mock.calls.length === 0) observer.trigger(100, height)
        }
      })
    try {
      const { container, rerender } = render(view())
      const inner = container.firstElementChild?.firstElementChild as HTMLElement
      expect(inner.style.height).toBe('60px')

      heights.clear()
      resize(60)
      expect(heights.get('a')).toBe(60)
      keys = []
      rerender(view())
      keys = ['a']
      rerender(view())
      expect(heights.get('a')).toBe(60)

      keys = []
      rerender(view())
      accept = false
      keys = ['a']
      rerender(view())
      expect(heights.has('a')).toBe(false)
      const rejectedCalls = update.mock.calls.length
      rerender(view())
      resize(60)
      expect(update).toHaveBeenCalledTimes(rejectedCalls)
      keys = []
      rerender(view())
      accept = true
      keys = ['a']
      rerender(view())
      expect(heights.get('a')).toBe(60)

      expect(inner.style.height).toBe('60px')
    } finally {
      offsetHeight.mockRestore()
      vi.unstubAllGlobals()
    }
  })

  it('deduplicates unaccepted or oscillating strategy writes across rerenders and row resizes', () => {
    const originalOffsetHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'offsetHeight'
    )
    MockResizeObserver.reset()
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        return 40
      }
    })

    const rejectUpdates = vi.fn()
    const fixed50 = core.fixedSizeStrategy(50)
    const rejectingStrategy: VirtualListSizeStrategy = {
      getRange: fixed50.getRange,
      getItemHeight: () => 50,
      getItemOffset: fixed50.getItemOffset,
      updateItemHeight: rejectUpdates
    }
    const renderList = (strategy: VirtualListSizeStrategy) => (
      <VirtualList
        itemCount={20}
        height={120}
        overscan={0}
        sizeStrategy={strategy}
        renderItem={({ index }) => <div>Row {index}</div>}
      />
    )

    try {
      const { container, rerender } = render(renderList(rejectingStrategy))
      const inner = container.firstElementChild?.firstElementChild as HTMLElement
      expect(inner.style.height).toBe('1000px')
      const mountedUpdates = rejectUpdates.mock.calls.length
      expect(mountedUpdates).toBeGreaterThan(0)
      expect(mountedUpdates).toBeLessThan(10)

      rerender(renderList(rejectingStrategy))
      act(() => {
        for (const observer of [...MockResizeObserver.instances]) {
          if (observer.disconnect.mock.calls.length === 0) observer.trigger(100, 40)
        }
      })
      expect(rejectUpdates.mock.calls.length).toBe(mountedUpdates)

      // Oscillating A/B strategy must not trigger React's update-depth error (#185).
      let flip = false
      const oscillateUpdates = vi.fn()
      const oscillatingStrategy: VirtualListSizeStrategy = {
        getRange: (_st, _vp, count) => {
          const unit = flip ? 60 : 50
          return {
            startIndex: 0,
            endIndex: Math.min(2, count - 1),
            offsetTop: 0,
            totalHeight: count * unit
          }
        },
        getItemHeight: () => (flip ? 60 : 50),
        getItemOffset: (i) => i * (flip ? 60 : 50),
        updateItemHeight: () => {
          oscillateUpdates()
          flip = !flip
        }
      }
      expect(() => {
        rerender(renderList(oscillatingStrategy))
      }).not.toThrow()
      expect(container.querySelectorAll('[role="listitem"]').length).toBeGreaterThan(0)
      expect(oscillateUpdates.mock.calls.length).toBeLessThan(10)

      // Switching to a normal accepting strategy still measures fresh heights.
      const stored = new Map<string | number, number>()
      const acceptingStrategy: VirtualListSizeStrategy = {
        getRange: () => ({ startIndex: 0, endIndex: 2, offsetTop: 0, totalHeight: 970 }),
        getItemHeight: (i) => stored.get(i) ?? 50,
        getItemOffset: (i) => i * 50,
        updateItemHeight: (i, measured, key) => {
          stored.set(key ?? i, measured)
        }
      }
      rerender(renderList(acceptingStrategy))
      expect(acceptingStrategy.getItemHeight(0)).toBe(40)
    } finally {
      vi.unstubAllGlobals()
      if (originalOffsetHeight) {
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeight)
      }
    }
  })

  it('renders current itemCount on explicit-key replacements without error boundary capture', () => {
    const originalOffsetHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'offsetHeight'
    )
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        return 40
      }
    })
    const caught: unknown[] = []
    class Boundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
      state = { failed: false }
      static getDerivedStateFromError() {
        return { failed: true }
      }
      componentDidCatch(error: unknown) {
        caught.push(error)
      }
      render() {
        return this.state.failed ? <div data-testid="boundary-fallback" /> : this.props.children
      }
    }
    const makeItems = (prefix: string, count: number) =>
      Array.from({ length: count }, (_, index) => ({ id: `${prefix}-${index}` }))
    const mountList = (items: Array<{ id: string }>) => (
      <Boundary>
        <VirtualList
          itemCount={items.length}
          estimatedItemHeight={40}
          height={120}
          overscan={0}
          getItemKey={(index) => items[index].id}
          renderItem={({ index }) => <div>{items[index].id}</div>}
        />
      </Boundary>
    )

    try {
      for (const [from, to] of [
        [3, 1],
        [3, 2],
        [5, 2]
      ]) {
        const first = makeItems('s1', from)
        const initialVisible = Math.min(from, 3)
        const { container, rerender, unmount } = render(mountList(first))
        expect(container.querySelectorAll('[role="listitem"]')).toHaveLength(initialVisible)

        const next = makeItems('s2', to)
        rerender(mountList(next))
        expect(container.querySelector('[data-testid="boundary-fallback"]')).toBeNull()
        expect(container.querySelectorAll('[role="listitem"]')).toHaveLength(to)

        const grown = makeItems('s3', from)
        rerender(mountList(grown))
        expect(container.querySelectorAll('[role="listitem"]')).toHaveLength(initialVisible)
        rerender(mountList([]))
        expect(container.querySelectorAll('[role="listitem"]')).toHaveLength(0)
        rerender(mountList(next))
        expect(container.querySelectorAll('[role="listitem"]')).toHaveLength(to)
        unmount()
      }

      // Same itemCount with reordered keys must also sync before getRange.
      let order = ['a', 'b', 'c']
      const reorderList = () => (
        <VirtualList
          itemCount={order.length}
          estimatedItemHeight={40}
          height={120}
          overscan={0}
          getItemKey={(index) => order[index]}
          renderItem={({ index }) => <div>{order[index]}</div>}
        />
      )
      const reordered = render(reorderList())
      order = ['c', 'a', 'b']
      reordered.rerender(reorderList())
      expect(
        Array.from(reordered.container.querySelectorAll('[role="listitem"]')).map(
          (el) => el.textContent
        )
      ).toEqual(['c', 'a', 'b'])
      reordered.unmount()
      expect(caught).toEqual([])
    } finally {
      if (originalOffsetHeight) {
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeight)
      }
    }
  })

  it('syncs custom strategy keys before getRange when keys or itemCount change', () => {
    let currentKeys: readonly (string | number)[] = []
    const keysSeenByRange: Array<readonly (string | number)[]> = []
    const setItemKeys = vi.fn((keys: readonly (string | number)[]) => {
      currentKeys = keys
    })
    const customStrategy: VirtualListSizeStrategy = {
      setItemKeys,
      getRange: (_scrollTop, _viewport, count) => {
        keysSeenByRange.push(currentKeys)
        return {
          startIndex: 0,
          endIndex: count - 1,
          offsetTop: 0,
          totalHeight: count * 40
        }
      },
      getItemHeight: () => 40,
      getItemOffset: (i) => i * 40,
      updateItemHeight: () => undefined
    }
    const renderList = (items: string[]) => (
      <VirtualList
        itemCount={items.length}
        sizeStrategy={customStrategy}
        height={200}
        overscan={0}
        getItemKey={(index) => items[index]}
        renderItem={({ index }) => <div>{items[index]}</div>}
      />
    )
    const { container, rerender } = render(renderList(['a', 'b', 'c']))
    expect(keysSeenByRange[0]).toEqual(['a', 'b', 'c'])

    rerender(renderList(['x']))
    expect(keysSeenByRange.at(-1)).toEqual(['x'])
    expect(container.querySelectorAll('[role="listitem"]')).toHaveLength(1)

    // Same keys on a rerender must not repeat setItemKeys before getRange.
    const setCallsBefore = setItemKeys.mock.calls.length
    rerender(renderList(['x']))
    expect(setItemKeys.mock.calls.length).toBe(setCallsBefore + 1)
    expect(keysSeenByRange.at(-1)).toEqual(['x'])

    rerender(renderList(['y', 'z']))
    expect(keysSeenByRange.at(-1)).toEqual(['y', 'z'])
  })

  it('does not loop renders with inline getItemKey across grow and shrink updates', () => {
    const renderItem = vi.fn(({ index }: { index: number }) => <div>Row {index}</div>)
    const view = (count: number) => (
      <VirtualList
        itemCount={count}
        estimatedItemHeight={40}
        height={200}
        overscan={1}
        getItemKey={(i) => `inline-${i}`}
        renderItem={renderItem}
      />
    )
    const { container, rerender } = render(view(3))
    for (const count of [5, 2, 4, 1, 3]) {
      renderItem.mockClear()
      rerender(view(count))
      expect(container.querySelector('[role="listitem"]')?.getAttribute('aria-setsize')).toBe(
        String(count)
      )
      // Settled window renders its visible rows once per commit without update loops.
      expect(renderItem.mock.calls.length).toBeLessThanOrEqual(10)
    }
  })
})
