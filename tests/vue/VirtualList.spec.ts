/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { render, fireEvent } from '@testing-library/vue'
import { VirtualList } from '@expcat/tigercat-vue/VirtualList'
import type { VirtualListHandle } from '@expcat/tigercat-vue/VirtualList'
import { renderWithProps, expectNoA11yViolations } from '../utils'
import { MockResizeObserver } from '../utils/mock-observers'

describe('VirtualList', () => {
  const defaultProps = {
    itemCount: 1000,
    itemHeight: 40,
    height: 400
  }

  it.each([undefined, 'Items'])('chains native keydown with ariaLabel=%s', async (ariaLabel) => {
    const onKeydown = vi.fn()
    const secondListener = vi.fn()
    const { container } = render(VirtualList, {
      props: { ...defaultProps, ariaLabel },
      attrs: { onKeydown: [onKeydown, secondListener] }
    })
    const outer = container.firstElementChild as HTMLElement
    await fireEvent.keyDown(outer, { key: 'End' })
    expect(onKeydown).toHaveBeenCalledTimes(1)
    expect(secondListener).toHaveBeenCalledTimes(1)
    expect(onKeydown.mock.calls[0][0].defaultPrevented).toBe(Boolean(ariaLabel))
    expect(outer.scrollTop > 0).toBe(Boolean(ariaLabel))
  })

  // --- Basic rendering ---
  it('renders with default props', () => {
    const { container } = renderWithProps(VirtualList, defaultProps)
    expect(container.firstElementChild).toBeInTheDocument()
  })

  it('renders scrollable container with correct height', () => {
    const { container } = renderWithProps(VirtualList, defaultProps)
    const outer = container.firstElementChild as HTMLElement
    expect(outer.style.height).toBe('400px')
  })

  it('renders inner spacer with total height', () => {
    const { container } = renderWithProps(VirtualList, defaultProps)
    // Structure: outer > inner (totalHeight) > absolute positioned container
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    // 1000 items * 40px = 40000px
    expect(inner.style.height).toBe('40000px')
  })

  it('applies className prop', () => {
    const { container } = renderWithProps(VirtualList, { ...defaultProps, className: 'my-vl' })
    expect(container.querySelector('.my-vl')).toBeInTheDocument()
  })

  // --- Visible items ---
  it('renders only visible items (+ overscan)', () => {
    const { container } = render(VirtualList, {
      props: defaultProps,
      slots: {
        default: ({ index }: { index: number }) => `Item ${index}`
      }
    })
    // Items are wrapped in divs inside the absolute-positioned container
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    const itemContainer = inner.firstElementChild as HTMLElement
    const items = itemContainer.children
    // 400px / 40px = 10 visible, + 5 overscan = ~15
    expect(items.length).toBeGreaterThanOrEqual(10)
    expect(items.length).toBeLessThanOrEqual(25)
  })

  // --- Custom overscan ---
  it('respects overscan prop', () => {
    const { container } = render(VirtualList, {
      props: { ...defaultProps, overscan: 5 },
      slots: {
        default: ({ index }: { index: number }) => `Item ${index}`
      }
    })
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    const itemContainer = inner.firstElementChild as HTMLElement
    const items = itemContainer.children
    expect(items.length).toBeGreaterThanOrEqual(10)
  })

  // --- Scroll event ---
  it('emits scroll with the current scrollTop', async () => {
    const onScroll = vi.fn()
    const { container } = render(VirtualList, {
      props: { ...defaultProps, onScroll }
    })
    const outer = container.firstElementChild as HTMLElement
    outer.scrollTop = 500
    await fireEvent.scroll(outer)
    expect(onScroll).toHaveBeenCalledWith(500)
  })

  it('keeps arrow keys anchored to the scrolled window', async () => {
    const { container } = render(VirtualList, {
      props: {
        ...defaultProps,
        ariaLabel: 'Rows',
        overscan: 0
      }
    })
    const outer = container.firstElementChild as HTMLElement
    outer.scrollTop = 800
    await fireEvent.scroll(outer)

    await fireEvent.keyDown(outer, { key: 'ArrowDown' })
    expect(outer.scrollTop).toBe(800)

    await fireEvent.keyDown(outer, { key: 'ArrowUp' })
    expect(outer.scrollTop).toBe(800)

    await fireEvent.keyDown(outer, { key: 'ArrowUp' })
    expect(outer.scrollTop).toBe(760)
  })

  // --- Variable size via getItemHeight ---
  it('renders variable-height items via getItemHeight prop', () => {
    const getItemHeight = (index: number) => (index % 2 === 0 ? 30 : 60)
    const { container } = renderWithProps(VirtualList, {
      itemCount: 100,
      getItemHeight,
      height: 400,
      overscan: 2
    })
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    // total: 50*30 + 50*60 = 4500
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
    const { container } = renderWithProps(VirtualList, {
      itemCount: 3,
      sizeStrategy: customStrategy,
      height: 200
    })
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    expect(inner.style.height).toBe('300px')
    const itemContainer = inner.firstElementChild as HTMLElement
    expect(itemContainer.children.length).toBe(3)
  })

  // --- Edge cases ---
  it('renders with zero items', () => {
    const { container } = renderWithProps(VirtualList, {
      itemCount: 0,
      itemHeight: 40,
      height: 400
    })
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    expect(inner.style.height).toBe('0px')
  })

  it('renders with single item', () => {
    const { container } = render(VirtualList, {
      props: { itemCount: 1, itemHeight: 40, height: 400 },
      slots: { default: ({ index }: { index: number }) => `Item ${index}` }
    })
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    expect(inner.style.height).toBe('40px')
    const itemContainer = inner.firstElementChild as HTMLElement
    expect(itemContainer.children.length).toBe(1)
  })

  it('renders with very large itemCount', () => {
    const { container } = renderWithProps(VirtualList, {
      itemCount: 100_000,
      itemHeight: 40,
      height: 400
    })
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    expect(inner.style.height).toBe('4000000px')
    const itemContainer = inner.firstElementChild as HTMLElement
    // Only visible + overscan should render, not all 100k
    expect(itemContainer.children.length).toBeLessThan(30)
  })

  it('renders with overscan=0', () => {
    const { container } = render(VirtualList, {
      props: { itemCount: 100, itemHeight: 40, height: 200, overscan: 0 },
      slots: { default: ({ index }: { index: number }) => `Item ${index}` }
    })
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    const itemContainer = inner.firstElementChild as HTMLElement
    // 200/40 = 5 visible, overscan 0, exclusive end → 5 items
    expect(itemContainer.children.length).toBe(5)
  })

  it('renders with estimatedItemHeight (dynamic strategy)', () => {
    const { container } = renderWithProps(VirtualList, {
      itemCount: 50,
      estimatedItemHeight: 60,
      height: 300
    })
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    // 50 * 60 = 3000
    expect(inner.style.height).toBe('3000px')
  })

  it('applies height=0 gracefully', () => {
    const { container } = renderWithProps(VirtualList, {
      itemCount: 10,
      itemHeight: 40,
      height: 0
    })
    const outer = container.firstElementChild as HTMLElement
    expect(outer.style.height).toBe('0px')
  })
  it('forwards data attributes onto the scroller', () => {
    const { container } = render(VirtualList, {
      props: defaultProps,
      attrs: { 'data-testid': 'vl-root' }
    })
    const root = container.querySelector('[data-testid="vl-root"]') as HTMLElement
    expect(root).toHaveAttribute('role', 'list')
  })

  it('pins fixed-height items and clips overflow', () => {
    const { container } = render(VirtualList, {
      props: { ...defaultProps, overscan: 0 },
      slots: { default: ({ index }: { index: number }) => `Item ${index}` }
    })
    const item = container.querySelector('[role="listitem"]') as HTMLElement
    expect(item.style.height).toBe('40px')
    expect(item.style.overflow).not.toBe('hidden')
  })

  it('updates the visible window after scrolling', async () => {
    const { container } = render(VirtualList, {
      props: { ...defaultProps, overscan: 0 },
      slots: { default: ({ index }: { index: number }) => `Item ${index}` }
    })
    const outer = container.firstElementChild as HTMLElement
    outer.scrollTop = 500
    await fireEvent.scroll(outer)
    expect(container.textContent).toContain('Item 12')
  })

  it('scrolls to an index through the exposed handle', async () => {
    const exposed = ref<VirtualListHandle | null>(null)
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(
            VirtualList,
            {
              ref: (value: VirtualListHandle | null) => {
                exposed.value = value
              },
              itemCount: 1000,
              itemHeight: 40,
              height: 400,
              overscan: 0,
              ariaLabel: 'Rows'
            },
            { default: ({ index }: { index: number }) => `Item ${index}` }
          )
      }
    })
    const { container } = render(Wrapper)
    exposed.value?.scrollToIndex(500)
    await nextTick()
    expect(exposed.value?.getScrollElement()?.scrollTop).toBe(20000)
    expect(container.textContent).toContain('Item 500')
  })

  describe('Accessibility', () => {
    it('names the list and has no axe violations with visible items', async () => {
      const { container, getByRole } = render(VirtualList, {
        props: { ...defaultProps, ariaLabel: 'Rows', overscan: 0 },
        slots: { default: ({ index }: { index: number }) => `Item ${index}` }
      })
      expect(getByRole('list')).toHaveAccessibleName('Rows')
      expect(container.querySelectorAll('[role="listitem"]').length).toBeGreaterThan(0)
      await expectNoA11yViolations(container)
    })
  })
  it('disconnects each instance container observation on unmount', () => {
    MockResizeObserver.reset()
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    try {
      const mounted = [0, 1, 2].map(() =>
        render(VirtualList, {
          props: { itemCount: 20, itemHeight: 40, height: 100 }
        })
      )
      const activeCount = () =>
        MockResizeObserver.instances.filter((item) => item.disconnect.mock.calls.length === 0)
          .length

      expect(MockResizeObserver.instances).toHaveLength(3)
      expect(activeCount()).toBe(3)
      mounted.forEach(({ container }) => {
        const target = container.firstElementChild
        expect(
          MockResizeObserver.instances.some((item) => item.observe.mock.calls[0]?.[0] === target)
        ).toBe(true)
      })

      const disconnectTotals = [1, 2, 3]
      mounted.forEach(({ unmount }, index) => {
        expect(() => unmount()).not.toThrow()
        expect(activeCount()).toBe(2 - index)
        expect(
          MockResizeObserver.instances.reduce(
            (sum, item) => sum + item.disconnect.mock.calls.length,
            0
          )
        ).toBe(disconnectTotals[index])
      })
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('mounts and unmounts without errors when ResizeObserver is unavailable', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    try {
      const { container, unmount } = render(VirtualList, {
        props: { itemCount: 20, itemHeight: 40, height: 100 }
      })
      expect(container.querySelectorAll('[role="listitem"]').length).toBeGreaterThan(0)
      expect(() => unmount()).not.toThrow()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
