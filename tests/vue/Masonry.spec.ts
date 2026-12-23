/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it, vi, type MockInstance } from 'vitest'
import { render } from '@testing-library/vue'
import { h, nextTick, ref } from 'vue'
import { Masonry } from '@expcat/tigercat-vue/Masonry'
import type { MasonryInstance } from '@expcat/tigercat-core'
import { expectNoA11yViolationsIsolated } from '../utils'
import { MockResizeObserver } from '../utils/mock-observers'

const LABELS = ['alpha', 'bravo', 'charlie', 'delta']

function itemNodes(labels: string[]) {
  return labels.map((label) => h('div', { key: label }, label))
}

/** happy-dom reports every layout box as 0 — stub the measurement source. */
function stubItemHeights(container: HTMLElement, heights: number[]): void {
  const items = container.querySelectorAll<HTMLElement>('[data-masonry-item]')
  for (const item of items) {
    const index = Number(item.dataset.masonryItem)
    Object.defineProperty(item, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({ height: heights[index] ?? 0 }) as DOMRect
    })
  }
}

/** Stub measurement for elements that do not exist yet (dynamic insert). */
function stubPrototypeHeights(heights: number[]): MockInstance {
  return vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement
  ) {
    const index = Number(this.dataset.masonryItem)
    const height = this.hasAttribute('data-masonry-item') ? (heights[index] ?? 0) : 0
    const width = this.hasAttribute('data-masonry') ? 200 : 0
    return { height, top: 0, left: 0, right: width, bottom: height, width } as DOMRect
  })
}

function itemInlineStarts(container: HTMLElement): number[] {
  return Array.from(container.querySelectorAll<HTMLElement>('[data-masonry-item]')).map((item) =>
    Number.parseFloat(item.style.insetInlineStart || item.style.left || '0')
  )
}

describe('Masonry', () => {
  describe('Rendering', () => {
    it('renders slot content inside item wrappers', () => {
      const { container, getByText } = render(Masonry, {
        slots: { default: () => itemNodes(LABELS) }
      })
      expect(getByText('alpha').closest('[data-masonry-item]')).not.toBeNull()
      expect(container.querySelectorAll('[data-masonry-item]')).toHaveLength(4)
    })

    it('renders the default three columns', () => {
      const { container } = render(Masonry, {
        slots: { default: () => itemNodes(LABELS) }
      })
      expect((container.querySelector('[data-masonry]') as HTMLElement).style.columnCount).toBe('3')
    })

    it('applies the default gap and merges attrs class onto the root', () => {
      const { container } = render(Masonry, {
        attrs: { class: 'custom-root' },
        slots: { default: () => itemNodes(LABELS) }
      })
      const root = container.querySelector('[data-masonry]') as HTMLElement
      expect(root.style.columnGap).toBe('16px')
      expect(root.className).toContain('custom-root')
      expect(root.className).toContain('tiger-masonry')
    })

    it('applies custom gap, column and item class names', () => {
      const { container } = render(Masonry, {
        props: { gap: 24, itemClassName: 'item-extra' },
        slots: { default: () => itemNodes(LABELS) }
      })
      const root = container.querySelector('[data-masonry]') as HTMLElement
      expect(root.style.columnGap).toBe('24px')
      expect(container.querySelector('[data-masonry-item]')?.className).toContain('item-extra')
    })
  })

  describe('Measured distribution', () => {
    it('keeps source order in CSS columns by default', async () => {
      const spy = stubPrototypeHeights([100, 50, 150, 10])
      const { container } = render(Masonry, {
        props: { columns: 2 },
        slots: { default: () => itemNodes(LABELS) }
      })
      await nextTick()
      const root = container.querySelector('[data-masonry]') as HTMLElement
      expect(root.style.columnCount).toBe('2')
      expect(root.getAttribute('data-masonry-order')).toBeNull()
      expect(root.style.position).not.toBe('relative')
      expect(itemInlineStarts(container).every((start) => start === 0)).toBe(true)
      spy.mockRestore()
    })

    it('packs items into the currently shortest column', async () => {
      const spy = stubPrototypeHeights([100, 50, 150, 10])
      const { container } = render(Masonry, {
        props: { columns: 2, layout: 'shortest' },
        slots: { default: () => itemNodes(LABELS) }
      })
      await nextTick()
      const root = container.querySelector('[data-masonry]') as HTMLElement
      expect(root.getAttribute('data-masonry-order')).toBe('visual')
      expect(root.textContent).toContain('Visual order differs from source order')
      const lefts = itemInlineStarts(container)
      expect(lefts[0]).toBe(lefts[3])
      expect(lefts[1]).toBe(lefts[2])
      spy.mockRestore()
    })

    it('redistributes when an item is inserted dynamically', async () => {
      const spy = stubPrototypeHeights([100, 50, 150, 10, 5])
      const items = ref(['alpha', 'bravo', 'charlie', 'delta'])
      const { container } = render({
        setup() {
          return () =>
            h(
              Masonry,
              { columns: 2, layout: 'shortest' },
              { default: () => items.value.map((label) => h('div', { key: label }, label)) }
            )
        }
      })

      items.value = [...items.value, 'echo']
      await nextTick()
      await nextTick()

      expect(container.querySelectorAll('[data-masonry-item]')).toHaveLength(5)
      const lefts = itemInlineStarts(container)
      expect(lefts[0]).toBe(lefts[3])
      expect(lefts[0]).toBe(lefts[4])
      expect(lefts[1]).toBe(lefts[2])
      // Column offsets must come from a real measure: all-zero lefts would
      // also satisfy the equalities above (happy-dom reports boxes as 0).
      expect(lefts[1]).toBeGreaterThan(0)
      spy.mockRestore()
    })

    it('drops every item wrapper when the slot empties', async () => {
      const items = ref([...LABELS])
      const { container } = render({
        setup() {
          return () =>
            h(
              Masonry,
              {},
              { default: () => items.value.map((label) => h('div', { key: label }, label)) }
            )
        }
      })

      items.value = []
      await nextTick()
      await nextTick()

      expect(container.querySelectorAll('[data-masonry-item]')).toHaveLength(0)
    })
  })

  describe('Responsive columns and gap', () => {
    it('resolves breakpoint columns from the container', async () => {
      const { container } = render(Masonry, {
        props: { columns: { xs: 1, md: 3 }, style: { width: '400px' } },
        slots: { default: () => itemNodes(LABELS) }
      })
      await nextTick()
      const root = container.querySelector('[data-masonry]') as HTMLElement
      expect(root.style.columnCount === '1' || root.style.columnCount === '3').toBe(true)
    })

    it('resolves a responsive gap from the container', async () => {
      const { container } = render(Masonry, {
        props: { gap: { xs: 8, lg: 32 }, style: { width: '400px' } },
        slots: { default: () => itemNodes(LABELS) }
      })
      await nextTick()
      const root = container.querySelector('[data-masonry]') as HTMLElement
      expect(root.style.columnGap === '8px' || root.style.columnGap === '32px').toBe(true)
    })

    it('keeps the root ResizeObserver and stops reading root rects when numeric columns change', async () => {
      MockResizeObserver.reset()
      vi.stubGlobal('ResizeObserver', MockResizeObserver)
      const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')

      try {
        const { container, rerender, unmount } = render(Masonry, {
          props: { columns: 3, gap: 16 },
          slots: { default: () => itemNodes(LABELS) }
        })
        await nextTick()
        await nextTick()

        const root = container.querySelector('[data-masonry]') as HTMLElement
        const rootObserver = MockResizeObserver.instances.find(({ observe }) =>
          observe.mock.calls.some(([target]) => target === root)
        )!
        const countAfterMount = MockResizeObserver.instances.length

        rootObserver.disconnect.mockClear()
        rectSpy.mockClear()

        await rerender({ columns: 4, gap: 16 })
        await nextTick()

        expect(MockResizeObserver.instances).toHaveLength(countAfterMount)
        expect(rootObserver.disconnect).not.toHaveBeenCalled()
        expect(rectSpy.mock.contexts.filter((ctx) => ctx === root)).toHaveLength(0)
        expect(root.style.columnCount).toBe('4')

        unmount()
        expect(rootObserver.disconnect).toHaveBeenCalledTimes(1)
      } finally {
        rectSpy.mockRestore()
        vi.unstubAllGlobals()
      }
    })
  })

  describe('Layout event', () => {
    it('reports one final layout for a delivery containing multiple resized items', async () => {
      const heights = [100, 50, 150, 10]
      const rectSpy = stubPrototypeHeights(heights)
      const onLayout = vi.fn()
      MockResizeObserver.reset()
      vi.stubGlobal('ResizeObserver', MockResizeObserver)

      try {
        const { container, unmount } = render(Masonry, {
          props: { columns: 2, gap: 10, onLayout },
          slots: { default: () => itemNodes(LABELS) }
        })
        await nextTick()
        await nextTick()
        const items = Array.from(container.querySelectorAll('[data-masonry-item]'))
        const observer = MockResizeObserver.instances.find(({ observe }) =>
          observe.mock.calls.some(([target]) => items.includes(target))
        )!
        expect(onLayout).toHaveBeenLastCalledWith({ columnCount: 2, columnHeights: [160, 170] })
        expect(observer.observe.mock.calls.map(([item]) => item)).toEqual(items)

        heights[0] = 90
        heights[3] = 50
        onLayout.mockClear()
        observer.trigger(90, 50, [items[0], items[3]])
        expect(onLayout).toHaveBeenCalledExactlyOnceWith({
          columnCount: 2,
          columnHeights: [150, 210]
        })

        unmount()
        expect(observer.disconnect).toHaveBeenCalledTimes(1)
        observer.trigger(90, 50, items)
        expect(onLayout).toHaveBeenCalledTimes(1)
      } finally {
        vi.unstubAllGlobals()
        rectSpy.mockRestore()
      }
    })

    it('re-emits layout when the gap changes', async () => {
      const spy = stubPrototypeHeights([100, 50, 150, 10])
      const onLayout = vi.fn()
      const { rerender } = render(Masonry, {
        props: { columns: 2, gap: 16, layout: 'shortest', onLayout },
        slots: { default: () => itemNodes(LABELS) }
      })
      await nextTick()
      await nextTick()
      // distribution [0,3] / [1,2]: c0=100+10+g, c1=50+150+g
      expect(onLayout.mock.calls.at(-1)![0].columnHeights).toEqual([126, 216])

      rerender({ columns: 2, gap: 32, layout: 'shortest', onLayout })
      await nextTick()
      await nextTick()
      expect(onLayout.mock.calls.at(-1)![0].columnHeights).toEqual([142, 232])
      spy.mockRestore()
    })
  })

  describe('Exposed methods', () => {
    /** Mount through a wrapper so `ref` resolves to the exposed instance. */
    function renderWithInstance(props: Record<string, unknown> = {}) {
      const instance = ref<MasonryInstance>()
      const utils = render({
        setup() {
          return () => h(Masonry, { ref: instance, ...props }, { default: () => itemNodes(LABELS) })
        }
      })
      return { ...utils, instance }
    }

    it('re-measures on demand after heights change externally', async () => {
      const onLayout = vi.fn()
      const { container, instance } = renderWithInstance({ columns: 2, onLayout })
      stubItemHeights(container, [100, 50, 150, 10])

      onLayout.mockClear()
      instance.value!.relayout()
      expect(onLayout).toHaveBeenCalledExactlyOnceWith({
        columnCount: 2,
        columnHeights: [166, 176]
      })
      await nextTick()

      const lefts = itemInlineStarts(container)
      expect(lefts[0]).toBe(lefts[3])
      expect(lefts[1]).toBe(lefts[2])
    })

    it('exposes the resolved column count', () => {
      const { instance } = renderWithInstance({ columns: 4 })
      expect(instance.value!.getColumnCount()).toBe(4)
    })
  })

  describe('Accessibility', () => {
    it('has no accessibility violations', async () => {
      const { container } = render(Masonry, {
        slots: { default: () => itemNodes(LABELS) }
      })
      await expectNoA11yViolationsIsolated(container)
    })
  })

  describe('Edge cases', () => {
    it('renders without a default slot', () => {
      const { container } = render(Masonry)
      expect((container.querySelector('[data-masonry]') as HTMLElement).style.columnCount).toBe('3')
      expect(container.querySelectorAll('[data-masonry-item]')).toHaveLength(0)
    })

    it('clamps invalid column counts to one column', () => {
      const { container } = render(Masonry, {
        props: { columns: 0 },
        slots: { default: () => itemNodes(LABELS) }
      })
      expect((container.querySelector('[data-masonry]') as HTMLElement).style.columnCount).toBe('1')
      expect(container.querySelectorAll('[data-masonry-item]')).toHaveLength(4)
    })

    it('survives unmount', () => {
      const { unmount } = render(Masonry, {
        slots: { default: () => itemNodes(LABELS) }
      })
      expect(() => unmount()).not.toThrow()
    })
  })
})
