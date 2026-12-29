/**
 * @vitest-environment happy-dom
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { runInNewContext } from 'node:vm'
import { build } from 'esbuild'
import { describe, it, expect, vi } from 'vitest'
import * as vue from 'vue'
import { defineComponent, h, nextTick, onUpdated, ref } from 'vue'
import { render, fireEvent } from '@testing-library/vue'
import * as core from '@expcat/tigercat-core'
import type { VirtualListSizeStrategy } from '@expcat/tigercat-core'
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
  it('renders only visible items (+ overscan)', async () => {
    const { container, rerender } = render(VirtualList, {
      props: defaultProps,
      slots: {
        default: ({ index }: { index: number }) => `Item ${index}`
      }
    })
    // Items are wrapped in divs inside the absolute-positioned container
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

    // Mid-scroll window with explicit overscan 0 -> 5: [20, 30) then [15, 35).
    await rerender({ ...defaultProps, overscan: 0 })
    outer.scrollTop = 800
    await fireEvent.scroll(outer)
    expect(itemContainer.children.length).toBe(10)
    expect(itemContainer.firstElementChild?.textContent).toBe('Item 20')
    expect(itemContainer.lastElementChild?.textContent).toBe('Item 29')

    await rerender({ ...defaultProps, overscan: 5 })
    await fireEvent.scroll(outer)
    expect(itemContainer.children.length).toBe(20)
    expect(itemContainer.firstElementChild?.textContent).toBe('Item 15')
    expect(itemContainer.lastElementChild?.textContent).toBe('Item 34')
    expect(itemContainer.firstElementChild).toHaveAttribute('aria-posinset', '16')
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

  it('keeps consecutive native arrow keys in one task monotonic while preserving frame-by-frame keys', async () => {
    const onScroll = vi.fn()
    const { container } = render(VirtualList, {
      props: {
        itemCount: 20,
        estimatedItemHeight: 40,
        height: 120,
        overscan: 0,
        ariaLabel: 'Rows',
        onScroll
      },
      slots: {
        default: ({ index }: { index: number }) => `Item ${index}`
      }
    })
    const outer = container.firstElementChild as HTMLElement
    outer.focus()
    const press = (target: HTMLElement, key: string) =>
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

    const sameTaskSeq: number[] = []
    for (let i = 0; i < 5; i++) {
      expect(press(outer, 'ArrowDown')).toBe(false)
      sameTaskSeq.push(outer.scrollTop)
    }
    expect(sameTaskSeq).toEqual([0, 0, 40, 80, 120])
    await nextTick()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    expect(outer.scrollTop).toBe(120)

    const homeEndSeq: number[] = []
    for (const key of ['End', 'End', 'Home', 'Home']) {
      press(outer, key)
      homeEndSeq.push(outer.scrollTop)
    }
    expect(homeEndSeq).toEqual([680, 680, 0, 0])

    press(outer, 'Home')
    await nextTick()
    outer.scrollTop = 400
    press(outer, 'ArrowDown')
    expect(outer.scrollTop).toBe(400)

    const { container: frameContainer } = render(VirtualList, {
      props: {
        itemCount: 20,
        estimatedItemHeight: 40,
        height: 120,
        overscan: 0,
        ariaLabel: 'Frame rows'
      },
      slots: {
        default: ({ index }: { index: number }) => `Item ${index}`
      }
    })
    const frameOuter = frameContainer.firstElementChild as HTMLElement
    const frameSeq: number[] = []
    for (let i = 0; i < 5; i++) {
      press(frameOuter, 'ArrowDown')
      await nextTick()
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      frameSeq.push(frameOuter.scrollTop)
    }
    expect(frameSeq).toEqual([0, 0, 40, 80, 120])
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

  it('renders with overscan=0', async () => {
    const { container, rerender } = render(VirtualList, {
      props: { itemCount: 100, itemHeight: 40, height: 200, overscan: 0 },
      slots: { default: ({ index }: { index: number }) => `Item ${index}` }
    })
    const outer = container.firstElementChild as HTMLElement
    const inner = outer.firstElementChild as HTMLElement
    const itemContainer = inner.firstElementChild as HTMLElement
    // 200/40 = 5 visible, overscan 0, exclusive end → 5 items
    expect(itemContainer.children.length).toBe(5)
    expect(itemContainer.firstElementChild?.textContent).toBe('Item 0')
    expect(itemContainer.lastElementChild?.textContent).toBe('Item 4')

    await rerender({ itemCount: 100, itemHeight: 40, height: 200, overscan: 5 })
    // endRaw = ceil(200/40) = 5, + overscan 5 -> exclusive end 10
    expect(itemContainer.children.length).toBe(10)
    expect(itemContainer.firstElementChild?.textContent).toBe('Item 0')
    expect(itemContainer.lastElementChild?.textContent).toBe('Item 9')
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

  it('warns once when fixed row content overflows itemHeight and stays silent when it fits', async () => {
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
      const first = render(VirtualList, {
        props: {
          itemCount: 20,
          itemHeight: 40,
          height: 120,
          overscan: 0,
          getItemKey: (index: number) => `fixed-overflow-${index}`
        },
        slots: { default: ({ index }: { index: number }) => `Item ${index}` }
      })
      await nextTick()
      expect(warnSpy).toHaveBeenCalledTimes(1)
      expect(warnSpy).toHaveBeenCalledWith(
        'Fixed row height 40px is smaller than the measured content (90px)'
      )

      contentHeight = 40
      core.resetDevWarnCache()
      warnSpy.mockClear()
      const second = render(VirtualList, {
        props: {
          itemCount: 20,
          itemHeight: 40,
          height: 120,
          overscan: 0,
          getItemKey: (index: number) => `fixed-fit-${index}`
        },
        slots: { default: ({ index }: { index: number }) => `Item ${index}` }
      })
      await nextTick()
      expect(warnSpy).not.toHaveBeenCalled()
      first.unmount()
      second.unmount()

      vi.stubEnv('NODE_ENV', 'production')
      contentHeight = 90
      scrollHeightReads = 0
      core.resetDevWarnCache()
      warnSpy.mockClear()
      const prodList = render(VirtualList, {
        props: {
          itemCount: 20,
          itemHeight: 40,
          height: 120,
          overscan: 0,
          getItemKey: (index: number) => `fixed-prod-${index}`
        },
        slots: { default: ({ index }: { index: number }) => `Item ${index}` }
      })
      await nextTick()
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

  it('uses only literal NODE_ENV guard and skips diagnostic getItemKey in production bundles', async () => {
    const sourcePath = path.resolve(process.cwd(), 'packages/vue/src/components/VirtualList.ts')
    const source = readFileSync(sourcePath, 'utf8')

    async function loadWithLiteralEnv(nodeEnv: string, minify: boolean) {
      const result = await build({
        stdin: {
          contents: source,
          resolveDir: path.dirname(sourcePath),
          loader: 'ts'
        },
        bundle: true,
        write: false,
        format: 'cjs',
        platform: 'neutral',
        minify,
        external: ['vue', '@expcat/tigercat-core'],
        define: { 'process.env.NODE_ENV': JSON.stringify(nodeEnv) },
        logLevel: 'silent'
      })
      const code = result.outputFiles[0].text
      const mod = { exports: {} as Record<string, unknown> }
      // Sandbox has no `process` global: only static replacement can provide NODE_ENV.
      runInNewContext(code, {
        module: mod,
        exports: mod.exports,
        require: (id: string) => (id === 'vue' ? vue : core)
      })
      return { code, Component: mod.exports.VirtualList as typeof VirtualList }
    }

    const devWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const original = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight')!
    let scrollHeightReads = 0
    Object.defineProperty(Element.prototype, 'scrollHeight', {
      configurable: true,
      get() {
        if (this.getAttribute('role') === 'listitem') {
          scrollHeightReads += 1
          return 90
        }
        return 0
      }
    })
    try {
      core.resetDevWarnCache()
      const devBuilt = await loadWithLiteralEnv('development', false)
      const devList = render(devBuilt.Component, {
        props: { itemCount: 20, itemHeight: 40, height: 120, overscan: 0, className: 'dev-a' },
        slots: { default: ({ index }: { index: number }) => `Item ${index}` }
      })
      await nextTick()
      expect(devWarnSpy).toHaveBeenCalledTimes(1)
      expect(devWarnSpy).toHaveBeenCalledWith(
        'Fixed row height 40px is smaller than the measured content (90px)'
      )
      await devList.rerender({
        itemCount: 20,
        itemHeight: 40,
        height: 120,
        overscan: 0,
        className: 'dev-b'
      })
      await nextTick()
      expect(devWarnSpy).toHaveBeenCalledTimes(1)
      devList.unmount()

      core.resetDevWarnCache()
      devWarnSpy.mockClear()
      scrollHeightReads = 0
      const prodBuilt = await loadWithLiteralEnv('production', true)
      expect(prodBuilt.code).not.toContain('process')
      expect(prodBuilt.code).not.toContain('VirtualList.itemHeight')
      expect(prodBuilt.code).not.toContain('is smaller than the measured content')
      expect(prodBuilt.code).not.toContain('JSON.stringify')

      const keySpy = vi.fn((index: number) => `prod-row-${index}`)
      const prodList = render(prodBuilt.Component, {
        props: {
          itemCount: 20,
          itemHeight: 40,
          height: 120,
          overscan: 0,
          className: 'prod-a',
          getItemKey: keySpy
        },
        slots: { default: ({ index }: { index: number }) => `Item ${index}` }
      })
      await nextTick()
      const rowCount = prodList.container.querySelectorAll('[role="listitem"]').length
      expect(rowCount).toBeGreaterThan(0)
      expect(keySpy).toHaveBeenCalledTimes(rowCount)
      expect(devWarnSpy).not.toHaveBeenCalled()
      expect(scrollHeightReads).toBe(0)

      keySpy.mockClear()
      await prodList.rerender({
        itemCount: 20,
        itemHeight: 40,
        height: 120,
        overscan: 0,
        className: 'prod-b',
        getItemKey: keySpy
      })
      await nextTick()
      expect(keySpy).toHaveBeenCalledTimes(rowCount)
      expect(devWarnSpy).not.toHaveBeenCalled()
      expect(scrollHeightReads).toBe(0)
      prodList.unmount()
      expect(source).not.toContain('import.meta')
    } finally {
      Object.defineProperty(Element.prototype, 'scrollHeight', original)
      devWarnSpy.mockRestore()
      core.resetDevWarnCache()
    }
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

  it('updates dynamic window from row ResizeObserver without parent updates and cleans up observers', async () => {
    const originalOffsetHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'offsetHeight'
    )
    MockResizeObserver.reset()
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    const heights = new Map<HTMLElement, number>()
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        return heights.get(this as HTMLElement) ?? 40
      }
    })
    try {
      const { container, unmount } = render(VirtualList, {
        props: { itemCount: 20, estimatedItemHeight: 40, height: 120, overscan: 0 },
        slots: { default: ({ index }: { index: number }) => `Row ${index}` }
      })
      await nextTick()
      const outer = container.firstElementChild as HTMLElement
      const inner = outer.firstElementChild as HTMLElement
      const rowEls = () => Array.from(outer.querySelectorAll('[role="listitem"]')) as HTMLElement[]
      const rowObservers = () =>
        MockResizeObserver.instances.filter(
          (item) =>
            item.disconnect.mock.calls.length === 0 &&
            item.observe.mock.calls.some(([target]) => rowEls().includes(target as HTMLElement))
        )
      const triggerRow = async (el: HTMLElement, height: number) => {
        heights.set(el, height)
        for (const item of MockResizeObserver.instances) {
          if (item.disconnect.mock.calls.length === 0 && item.observe.mock.calls[0]?.[0] === el) {
            item.trigger(100, height)
          }
        }
        await nextTick()
      }

      expect(inner.style.height).toBe('800px')
      expect(rowEls().length).toBe(3)
      expect(rowObservers().length).toBe(3)
      const firstRow = rowEls()[0]
      const thirdRow = rowEls()[2]
      await triggerRow(firstRow, 88)
      expect(inner.style.height).toBe('848px')
      expect(rowEls().length).toBe(2)
      expect(rowObservers().length).toBe(2)
      expect(
        MockResizeObserver.instances.find((item) => item.observe.mock.calls[0]?.[0] === thirdRow)
          ?.disconnect.mock.calls.length
      ).toBeGreaterThan(0)

      await triggerRow(firstRow, 88)
      expect(inner.style.height).toBe('848px')
      expect(rowObservers().length).toBe(2)

      outer.scrollTop = 160
      await fireEvent.scroll(outer)
      await nextTick()
      expect(
        rowObservers().every((item) =>
          rowEls().includes(item.observe.mock.calls[0]?.[0] as HTMLElement)
        )
      ).toBe(true)
      unmount()
      expect(
        MockResizeObserver.instances.every((item) => item.disconnect.mock.calls.length > 0)
      ).toBe(true)
    } finally {
      vi.unstubAllGlobals()
      if (originalOffsetHeight) {
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeight)
      }
    }
  })

  it('binds row observers only for measurable rows and follows current DOM order on identity changes', async () => {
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
    const activeTargets = () =>
      MockResizeObserver.instances
        .filter((item) => item.disconnect.mock.calls.length === 0)
        .map((item) => item.observe.mock.calls[0]?.[0] as HTMLElement)
    try {
      const fixed = render(VirtualList, {
        props: { itemCount: 20, itemHeight: 40, height: 120, overscan: 0 }
      })
      await nextTick()
      expect(activeTargets().filter((el) => el.getAttribute('role') === 'listitem')).toHaveLength(0)
      fixed.unmount()

      const variable = render(VirtualList, {
        props: { itemCount: 20, getItemHeight: (i: number) => (i % 2 ? 60 : 30), height: 120 }
      })
      await nextTick()
      expect(activeTargets().filter((el) => el.getAttribute('role') === 'listitem')).toHaveLength(0)
      variable.unmount()

      const order = ref(['a', 'b', 'c', 'd'])
      const Wrapper = defineComponent({
        setup() {
          return () =>
            h(
              VirtualList,
              {
                itemCount: order.value.length,
                estimatedItemHeight: 40,
                height: 160,
                overscan: 0,
                getItemKey: (i: number) => order.value[i] ?? i
              },
              {
                default: ({ index }: { index: number }) =>
                  h('div', { 'data-id': order.value[index] }, order.value[index])
              }
            )
        }
      })
      const { unmount } = render(Wrapper)
      await nextTick()
      await nextTick()
      expect(activeTargets().filter((el) => el.getAttribute('role') === 'listitem')).toHaveLength(4)

      order.value = ['c', 'd', 'a', 'b']
      await nextTick()
      await nextTick()
      const activeRows = activeTargets().filter((el) => el.getAttribute('role') === 'listitem')
      expect(activeRows).toHaveLength(4)
      expect(activeRows.map((el) => el.textContent).sort()).toEqual(['a', 'b', 'c', 'd'])
      expect(activeRows.every((el) => el.parentElement?.contains(el))).toBe(true)
      unmount()

      const heightRef = ref(80)
      const HeightWrapper = defineComponent({
        setup() {
          return () =>
            h(VirtualList, {
              itemCount: 20,
              estimatedItemHeight: 40,
              height: heightRef.value,
              overscan: 0,
              getItemKey: (i: number) => `row-${i}`
            })
        }
      })
      const grown = render(HeightWrapper)
      await nextTick()
      expect(activeTargets().filter((el) => el.getAttribute('role') === 'listitem')).toHaveLength(2)
      heightRef.value = 120
      await nextTick()
      await nextTick()
      const windowRows = Array.from(
        grown.container.querySelectorAll('[role="listitem"]')
      ) as HTMLElement[]
      const observedRows = activeTargets().filter((el) => windowRows.includes(el))
      expect(windowRows).toHaveLength(3)
      expect(new Set(observedRows)).toEqual(new Set(windowRows))
      grown.unmount()

      const scrolled = render(VirtualList, {
        props: {
          itemCount: 20,
          estimatedItemHeight: 40,
          height: 120,
          overscan: 0,
          getItemKey: (i: number) => `row-${i}`
        },
        slots: { default: ({ index }: { index: number }) => `Row ${index}` }
      })
      await nextTick()
      const scroller = scrolled.container.firstElementChild as HTMLElement
      scroller.scrollTop = 40
      await fireEvent.scroll(scroller)
      await nextTick()
      await nextTick()
      const scrolledRows = Array.from(
        scrolled.container.querySelectorAll('[role="listitem"]')
      ) as HTMLElement[]
      const scrolledObserved = activeTargets().filter((el) => scrolledRows.includes(el))
      expect(scrolledRows.map((el) => el.textContent)).toEqual(['Row 1', 'Row 2', 'Row 3'])
      expect(new Set(scrolledObserved)).toEqual(new Set(scrolledRows))
      scrolled.unmount()
      expect(
        MockResizeObserver.instances.every((item) => item.disconnect.mock.calls.length > 0)
      ).toBe(true)
    } finally {
      vi.unstubAllGlobals()
      if (originalOffsetHeight) {
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeight)
      }
    }
  })

  it('syncs positional keys once per built-in dynamic strategy and itemCount', async () => {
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
        return { ...strategy, setItemKeys: setItemKeysSpy } as VirtualListSizeStrategy
      })
    vi.stubGlobal('ResizeObserver', undefined)
    const count = ref(1000)
    const keyFn = ref<((index: number) => string) | undefined>(undefined)
    const customSetItemKeys = vi.fn()
    const customStrategy = {
      getRange: core.fixedSizeStrategy(40).getRange,
      getItemHeight: () => 40,
      getItemOffset: (index: number) => index * 40,
      updateItemHeight: () => undefined,
      setItemKeys: customSetItemKeys
    }
    const strategyProp = ref<VirtualListSizeStrategy | undefined>(undefined)
    try {
      const wrapper = defineComponent({
        setup: () => () =>
          h(VirtualList, {
            itemCount: count.value,
            estimatedItemHeight: 40,
            height: 200,
            overscan: 2,
            getItemKey: keyFn.value,
            sizeStrategy: strategyProp.value
          })
      })
      const { container, unmount } = render(wrapper)
      const outer = container.firstElementChild as HTMLElement
      expect(setItemKeysSpy).toHaveBeenCalledTimes(1)
      expect(setItemKeysSpy.mock.calls[0][0]).toHaveLength(1000)
      for (let step = 1; step <= 5; step++) {
        outer.scrollTop = step * 80
        await fireEvent.scroll(outer)
        await nextTick()
      }
      expect(setItemKeysSpy).toHaveBeenCalledTimes(1)
      count.value = 1200
      await nextTick()
      await nextTick()
      expect(setItemKeysSpy).toHaveBeenCalledTimes(2)
      expect(setItemKeysSpy.mock.calls[1][0]).toHaveLength(1200)
      const beforeSwitchToExplicit = positionalCalls()
      keyFn.value = (index) => `row-${index}`
      await nextTick()
      await nextTick()
      expect(positionalCalls()).toBe(beforeSwitchToExplicit)
      const beforeExplicit = positionalCalls()
      keyFn.value = undefined
      await nextTick()
      await nextTick()
      expect(positionalCalls()).toBe(beforeExplicit + 1)

      strategyProp.value = customStrategy
      await nextTick()
      strategyProp.value = undefined
      await nextTick()
      const customBeforeFixed = customSetItemKeys.mock.calls.length
      strategyProp.value = customStrategy
      await nextTick()
      expect(customSetItemKeys.mock.calls.length).toBeGreaterThan(customBeforeFixed)
      const customBeforeScroll = customSetItemKeys.mock.calls.length
      for (let step = 1; step <= 5; step++) {
        outer.scrollTop = step * 80
        await fireEvent.scroll(outer)
        await nextTick()
      }
      expect(customSetItemKeys.mock.calls.length).toBeGreaterThan(customBeforeScroll)
      unmount()
    } finally {
      strategySpy.mockRestore()
      vi.unstubAllGlobals()
    }
  })

  it.each([false, true])(
    'updates window rows and total height on itemCount changes (getItemKey=%s)',
    async (withKey) => {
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
      try {
        for (const [initial, seq] of [
          [1, [1, 2, 1, 2]],
          [5, [5, 2, 5, 2]],
          [3, [3, 4, 3, 4]],
          [4, [4, 0, 4, 0]]
        ] as const) {
          const count = ref<number>(initial)
          const { container, unmount } = render(
            defineComponent({
              setup: () => () =>
                h(VirtualList, {
                  itemCount: count.value,
                  estimatedItemHeight: 40,
                  height: 200,
                  overscan: 0,
                  getItemKey: withKey ? (i: number) => 'row-' + i : undefined
                })
            })
          )
          await nextTick()
          const inner = (container.firstElementChild as HTMLElement)
            .firstElementChild as HTMLElement
          for (const next of seq) {
            count.value = next
            await nextTick()
            const rows = container.querySelectorAll('[role="listitem"]')
            expect(rows.length).toBe(Math.min(next, 5))
            expect(inner.style.height).toBe(next * 40 + 'px')
            expect(Array.from(rows).map((el) => el.getAttribute('aria-posinset'))).toEqual(
              Array.from({ length: Math.min(next, 5) }, (_, i) => String(i + 1))
            )
          }
          unmount()
        }
      } finally {
        if (originalOffsetHeight) {
          Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeight)
        }
      }
    }
  )

  it('syncs reordered and inline getItemKey values before custom strategy getRange', async () => {
    let currentKeys: readonly (string | number)[] = []
    const seenKeysPerRange: string[][] = []
    const heightOf = (key: string | number) =>
      key === 'a' ? 80 : key === 'b' ? 20 : key === 'd' ? 100 : 40
    const customStrategy: VirtualListSizeStrategy = {
      setItemKeys: (keys) => {
        currentKeys = keys
      },
      getRange: (_scrollTop, _viewport, itemCount) => {
        seenKeysPerRange.push(currentKeys.map(String))
        let totalHeight = 0
        for (let i = 0; i < itemCount; i++) totalHeight += heightOf(currentKeys[i])
        const offsetTop = itemCount > 0 ? heightOf(currentKeys[0]) : 0
        return { startIndex: 0, endIndex: itemCount - 1, offsetTop, totalHeight }
      },
      getItemHeight: (i) => heightOf(currentKeys[i]),
      getItemOffset: (i) => i * 40,
      updateItemHeight: () => undefined
    }
    const order = ref(['a', 'b', 'c', 'd'])
    const tick = ref(0)
    const { container, unmount } = render(
      defineComponent({
        setup: () => () => {
          void tick.value
          return h(VirtualList, {
            itemCount: order.value.length,
            sizeStrategy: customStrategy,
            height: 400,
            overscan: 0,
            getItemKey: (i: number) => order.value[i]
          })
        }
      })
    )
    await nextTick()
    const inner = (container.firstElementChild as HTMLElement).firstElementChild as HTMLElement
    const transform = () => (inner.firstElementChild as HTMLElement).style.transform
    expect(inner.style.height).toBe('240px')
    expect(transform()).toBe('translateY(80px)')

    order.value = ['c', 'b', 'a', 'd']
    await nextTick()
    expect(inner.style.height).toBe('240px')
    expect(transform()).toBe('translateY(40px)')
    expect(seenKeysPerRange.at(-1)).toEqual(['c', 'b', 'a', 'd'])

    const before = seenKeysPerRange.length
    for (let i = 0; i < 3; i++) {
      tick.value++
      await nextTick()
    }
    expect(seenKeysPerRange.length).toBeGreaterThan(before)
    expect(seenKeysPerRange.at(-1)).toEqual(['c', 'b', 'a', 'd'])
    expect(container.querySelectorAll('[role="listitem"]')).toHaveLength(4)
    unmount()
  })

  it('remeasures a reset row and retries rejected heights after remount', async () => {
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
    const resize = async (height: number) => {
      for (const observer of MockResizeObserver.instances) {
        if (observer.disconnect.mock.calls.length === 0) observer.trigger(100, height)
      }
      await nextTick()
    }
    try {
      const { container, rerender } = render(VirtualList, {
        props: {
          itemCount: keys.length,
          getItemKey: (index: number) => keys[index],
          sizeStrategy: strategy,
          height: 100
        },
        slots: { default: ({ index }: { index: number }) => keys[index] }
      })
      const inner = container.firstElementChild?.firstElementChild as HTMLElement
      await nextTick()
      expect(inner.style.height).toBe('60px')

      heights.clear()
      await resize(60)
      expect(heights.get('a')).toBe(60)
      keys = []
      await rerender({ itemCount: 0 })
      keys = ['a']
      await rerender({ itemCount: 1 })
      expect(heights.get('a')).toBe(60)

      keys = []
      await rerender({ itemCount: 0 })
      accept = false
      keys = ['a']
      await rerender({ itemCount: 1 })
      expect(heights.has('a')).toBe(false)
      const rejectedCalls = update.mock.calls.length
      await rerender({ height: 101 })
      await resize(60)
      expect(update).toHaveBeenCalledTimes(rejectedCalls)
      keys = []
      await rerender({ itemCount: 0 })
      accept = true
      keys = ['a']
      await rerender({ itemCount: 1 })
      expect(heights.get('a')).toBe(60)

      expect(inner.style.height).toBe('60px')
    } finally {
      offsetHeight.mockRestore()
      vi.unstubAllGlobals()
    }
  })

  it.each([2, 3])(
    'settles when a strategy cycles through %i heights across rows',
    async (cycle) => {
      const offsetHeight = vi
        .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
        .mockReturnValue(40)
      let step = 0
      const height = () => 50 + step * 10
      const update = vi.fn(() => {
        step = (step + 1) % cycle
      })
      const strategy: VirtualListSizeStrategy = {
        getRange: (_scroll, _height, count) => ({
          startIndex: 0,
          endIndex: Math.min(2, count - 1),
          offsetTop: 0,
          totalHeight: count * height()
        }),
        getItemHeight: height,
        getItemOffset: (index) => index * height(),
        updateItemHeight: update
      }
      try {
        const view = render(VirtualList, {
          props: { itemCount: 3, sizeStrategy: strategy, height: 120 },
          slots: { default: 'Row' }
        })
        await nextTick()
        expect(view.container.querySelectorAll('[role="listitem"]')).toHaveLength(3)
        expect(update.mock.calls.length).toBeLessThan(10)
        view.unmount()
      } finally {
        offsetHeight.mockRestore()
      }
    }
  )

  it('stops remeasuring when custom sizeStrategy rejects heights and retries on strategy or size change', async () => {
    const originalOffsetHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'offsetHeight'
    )
    MockResizeObserver.reset()
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    const domHeights = new Map<Element, number>()
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        return domHeights.get(this as HTMLElement) ?? 40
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
    const storedHeights = new Map<string | number, number>()
    const normalStrategy: VirtualListSizeStrategy = {
      getRange: (st, vp, count, os) => {
        const r = fixed50.getRange(st, vp, count, os)
        const total = Array.from({ length: count }, (_, i) =>
          normalStrategy.getItemHeight(i)
        ).reduce((sum, h) => sum + h, 0)
        return { ...r, totalHeight: total }
      },
      getItemHeight: (i) => storedHeights.get(i) ?? 50,
      getItemOffset: (i) => i * 50,
      updateItemHeight: (i, measured, key) => {
        storedHeights.set(key ?? i, measured)
      }
    }
    const strategyRef = ref<VirtualListSizeStrategy>(rejectingStrategy)
    let updatedCount = 0
    const outerError = vi.fn()
    const { container, unmount } = render(
      defineComponent({
        errorCaptured(err) {
          outerError(err)
          return false
        },
        setup() {
          onUpdated(() => {
            updatedCount++
          })
          return () =>
            h(
              VirtualList,
              {
                itemCount: 20,
                height: 120,
                overscan: 0,
                sizeStrategy: strategyRef.value
              },
              { default: ({ index }: { index: number }) => `Row ${index}` }
            )
        }
      })
    )
    const inner = (container.firstElementChild as HTMLElement).firstElementChild as HTMLElement
    try {
      await nextTick()
      expect(outerError).not.toHaveBeenCalled()
      expect(updatedCount).toBeLessThan(10)
      const mountedUpdates = rejectUpdates.mock.calls.length
      expect(mountedUpdates).toBeGreaterThan(0)
      expect(mountedUpdates).toBeLessThan(10)
      expect(inner.style.height).toBe('1000px')

      // Re-observing the same rejected height must not write again or re-render.
      for (const item of MockResizeObserver.instances) {
        if (item.disconnect.mock.calls.length === 0) item.trigger(100, 40)
      }
      await nextTick()
      await nextTick()
      expect(rejectUpdates.mock.calls.length).toBe(mountedUpdates)
      expect(updatedCount).toBeLessThan(10)

      // Swapping in an accepting strategy resets the attempted-value cache.
      strategyRef.value = normalStrategy
      await nextTick()
      await nextTick()
      expect(normalStrategy.getItemHeight(0)).toBe(40)
      expect(inner.style.height).toBe('970px')
      const settledUpdates = updatedCount
      await nextTick()
      await nextTick()
      expect(updatedCount).toBe(settledUpdates)

      // A real DOM size change is still measured after earlier attempts.
      const firstRow = container.querySelector('[role="listitem"]') as HTMLElement
      domHeights.set(firstRow, 88)
      for (const item of MockResizeObserver.instances) {
        if (
          item.disconnect.mock.calls.length === 0 &&
          item.observe.mock.calls[0]?.[0] === firstRow
        ) {
          item.trigger(100, 88)
        }
      }
      await nextTick()
      expect(normalStrategy.getItemHeight(0)).toBe(88)
      expect(inner.style.height).toBe('1018px')
    } finally {
      unmount()
      vi.unstubAllGlobals()
      if (originalOffsetHeight) {
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeight)
      }
    }
  })
})
