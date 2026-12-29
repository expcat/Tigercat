/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent, waitFor } from '@testing-library/vue'
import { h, nextTick, ref } from 'vue'
import { ScrollArea } from '@expcat/tigercat-vue/ScrollArea'
import type { ScrollAreaInstance, ScrollAreaScrollDetail } from '@expcat/tigercat-core'
import { expectNoA11yViolationsIsolated } from '../utils'

type Dimensions = Partial<
  Record<'scrollHeight' | 'clientHeight' | 'scrollWidth' | 'clientWidth', number>
>

/** happy-dom reports every layout box as 0 — stub the metrics the state derives from. */
function stubViewport(viewport: HTMLElement, dimensions: Dimensions): void {
  for (const [key, value] of Object.entries(dimensions)) {
    Object.defineProperty(viewport, key, { configurable: true, value })
  }
}

function getViewport(container: HTMLElement): HTMLElement {
  return container.querySelector('[data-scroll-area-viewport]') as HTMLElement
}

/** Render with overflowing content, then let the component re-measure. */
async function renderOverflowing(
  props: Record<string, unknown> = {},
  dimensions: Dimensions = { scrollHeight: 400, clientHeight: 200 }
) {
  const utils = render(ScrollArea, {
    props,
    slots: { default: () => h('p', 'tall content') }
  })
  const viewport = getViewport(utils.container)
  stubViewport(viewport, { scrollWidth: 200, clientWidth: 200, ...dimensions })
  await fireEvent.scroll(viewport)
  return { ...utils, viewport }
}

describe('ScrollArea', () => {
  describe('Rendering', () => {
    it('renders slot content inside the scrolling viewport', () => {
      const { container, getByText } = render(ScrollArea, {
        slots: { default: () => h('p', 'panel body') }
      })
      expect(getViewport(container).contains(getByText('panel body'))).toBe(true)
    })

    it('applies the dimension props to the overflowing viewport', () => {
      const { container } = render(ScrollArea, {
        props: { maxHeight: 240, width: '100%' },
        slots: { default: () => h('p', 'body') }
      })
      const viewport = getViewport(container)
      expect(viewport.style.maxHeight).toBe('240px')
      expect(viewport.style.width).toBe('100%')
    })

    it('merges attrs class onto the root', () => {
      const { container } = render(ScrollArea, {
        attrs: { class: 'custom-root' },
        slots: { default: () => h('p', 'body') }
      })
      const root = container.querySelector('[data-scroll-area]') as HTMLElement
      expect(root.className).toContain('custom-root')
      expect(getViewport(container).className).not.toContain('custom-root')
    })
  })

  describe('Scrollbar visibility', () => {
    it('shows the vertical scrollbar once content overflows', async () => {
      const { container } = await renderOverflowing()
      expect(container.querySelector('[data-scroll-area-scrollbar="y"]')).not.toBeNull()
      expect(container.querySelector('[data-scroll-area-scrollbar="x"]')).toBeNull()
    })

    it('hides the scrollbar while the content fits', async () => {
      const { container } = await renderOverflowing({}, { scrollHeight: 200, clientHeight: 200 })
      expect(container.querySelector('[data-scroll-area-scrollbar="y"]')).toBeNull()
    })

    it('keeps the scrollbar mounted when scrollbar is always', async () => {
      const { container } = await renderOverflowing(
        { scrollbar: 'always' },
        { scrollHeight: 200, clientHeight: 200 }
      )
      expect(container.querySelector('[data-scroll-area-scrollbar="y"]')).not.toBeNull()
    })

    it('renders no scrollbar when scrollbar is hidden', async () => {
      const { container } = await renderOverflowing({ scrollbar: 'hidden' })
      expect(container.querySelector('[data-scroll-area-scrollbar="y"]')).toBeNull()
    })

    it('shows the horizontal scrollbar for a horizontal area', async () => {
      const { container } = await renderOverflowing(
        { axis: 'horizontal' },
        { scrollWidth: 800, clientWidth: 200, scrollHeight: 200, clientHeight: 200 }
      )
      expect(container.querySelector('[data-scroll-area-scrollbar="x"]')).not.toBeNull()
      expect(container.querySelector('[data-scroll-area-scrollbar="y"]')).toBeNull()
    })

    it('recomputes both thumb sizes when scrollbarSize changes after mount', async () => {
      const { container, rerender } = await renderOverflowing(
        { axis: 'both', scrollbarSize: 'sm' },
        { scrollWidth: 400, clientWidth: 200, scrollHeight: 400, clientHeight: 200 }
      )
      const thumbY = container.querySelector('[data-scroll-area-thumb="y"]') as HTMLElement
      const thumbX = container.querySelector('[data-scroll-area-thumb="x"]') as HTMLElement
      expect(thumbY.style.height).toBe('97px')
      expect(thumbX.style.width).toBe('97px')

      await rerender({ scrollbarSize: 'lg' })

      await waitFor(() => {
        expect(thumbY.style.height).toBe('93px')
        expect(thumbX.style.width).toBe('93px')
      })
    })
  })

  describe('Scroll events', () => {
    it('emits scroll with the offset and derived state', async () => {
      const onScroll = vi.fn()
      const { viewport } = await renderOverflowing({ onScroll })
      viewport.scrollTop = 100
      await fireEvent.scroll(viewport)

      const detail = onScroll.mock.calls.at(-1)![0]
      expect(detail.scrollTop).toBe(100)
      expect(detail.state.y.progress).toBeCloseTo(0.5)
    })
  })

  describe('Scroll shadows', () => {
    it('renders only the bottom shadow at the top of the range', async () => {
      const { container } = await renderOverflowing({ shadow: true })
      expect(container.querySelector('[data-scroll-area-shadow="bottom"]')).not.toBeNull()
      expect(container.querySelector('[data-scroll-area-shadow="top"]')).toBeNull()
    })

    it('renders both shadows in the middle of the range', async () => {
      const { container, viewport } = await renderOverflowing({ shadow: true })
      viewport.scrollTop = 100
      await fireEvent.scroll(viewport)
      expect(container.querySelector('[data-scroll-area-shadow="top"]')).not.toBeNull()
      expect(container.querySelector('[data-scroll-area-shadow="bottom"]')).not.toBeNull()
    })

    it('renders no shadow when shadow is off', async () => {
      const { container } = await renderOverflowing()
      expect(container.querySelector('[data-scroll-area-shadow="bottom"]')).toBeNull()
    })
  })

  describe('Pointer interaction', () => {
    it('jumps to the clicked position on the track', async () => {
      const { container, viewport } = await renderOverflowing()
      const track = container.querySelector('[data-scroll-area-scrollbar="y"]') as HTMLElement
      // thumb is 100px tall, so a click at 150 centers it at the end of the track
      await fireEvent.pointerDown(track, { clientY: 150, button: 0 })
      expect(viewport.scrollTop).toBe(200)
    })

    it('scrolls while dragging the thumb', async () => {
      const { container, viewport } = await renderOverflowing()
      const thumb = container.querySelector('[data-scroll-area-thumb="y"]') as HTMLElement
      await fireEvent.pointerDown(thumb, { clientY: 0, button: 0 })
      await fireEvent.pointerMove(document, { clientY: 50 })
      // 50px of thumb travel over a 100px track maps onto half of the 200px scroll range
      expect(viewport.scrollTop).toBe(100)
      await fireEvent.pointerUp(document, { clientY: 75 })
      expect(viewport.scrollTop).toBe(150)
    })

    it('stops scrolling after the drag ends', async () => {
      const { container, viewport } = await renderOverflowing()
      const thumb = container.querySelector('[data-scroll-area-thumb="y"]') as HTMLElement
      await fireEvent.pointerDown(thumb, { clientY: 0, button: 0 })
      await fireEvent.pointerUp(document, { clientY: 50 })
      await fireEvent.pointerMove(document, { clientY: 100 })
      expect(viewport.scrollTop).toBe(100)
    })
  })

  describe('Exposed methods', () => {
    /** Mount through a wrapper so `ref` resolves to the exposed instance. */
    function renderWithInstance(dimensions: Dimensions = { scrollHeight: 400, clientHeight: 200 }) {
      const instance = ref<ScrollAreaInstance>()
      const utils = render({
        setup() {
          return () => h(ScrollArea, { ref: instance }, { default: () => h('p', 'tall content') })
        }
      })
      const viewport = getViewport(utils.container)
      stubViewport(viewport, dimensions)
      return { ...utils, viewport, instance }
    }

    it('scrolls to an absolute offset and back to the top', () => {
      const { viewport, instance } = renderWithInstance()

      instance.value!.scrollTo({ top: 120 })
      expect(viewport.scrollTop).toBe(120)
      expect(instance.value!.getState().y.progress).toBeCloseTo(0.6)

      instance.value!.scrollToTop()
      expect(viewport.scrollTop).toBe(0)
    })

    it('scrolls to the bottom edge', () => {
      const { instance } = renderWithInstance()
      instance.value!.scrollToBottom()
      expect(instance.value!.getState().y.atEnd).toBe(true)
    })

    it('exposes the viewport element', () => {
      const { container, instance } = renderWithInstance()
      expect(instance.value!.getViewport()).toBe(getViewport(container))
    })
  })

  describe('Accessibility', () => {
    it('does not put a non-overflowing viewport on the tab order', () => {
      const { container } = render(ScrollArea, { slots: { default: () => h('p', 'body') } })
      expect(getViewport(container).getAttribute('tabindex')).toBeNull()
    })

    it('names the region when ariaLabel is provided', () => {
      const { getByRole } = render(ScrollArea, {
        props: { ariaLabel: 'Release notes' },
        slots: { default: () => h('p', 'body') }
      })
      expect(getByRole('region', { name: 'Release notes' })).toBeTruthy()
    })

    it('leaves the viewport unlabelled without ariaLabel', () => {
      const { container } = render(ScrollArea, { slots: { default: () => h('p', 'body') } })
      expect(getViewport(container).getAttribute('role')).toBeNull()
    })

    it('hides the decorative scrollbar from assistive tech', async () => {
      const { container } = await renderOverflowing()
      expect(
        container.querySelector('[data-scroll-area-scrollbar="y"]')?.getAttribute('aria-hidden')
      ).toBe('true')
    })

    it('has no accessibility violations', async () => {
      const { container } = await renderOverflowing({ ariaLabel: 'Log output', shadow: true })
      await expectNoA11yViolationsIsolated(container)
    })

    it('names a focusable region when the custom bar is hidden or native', async () => {
      for (const props of [{ scrollbar: 'hidden' }, { nativeBars: true }]) {
        const { container } = await renderOverflowing(props)
        const viewport = getViewport(container)
        expect(viewport.getAttribute('tabindex')).toBe('0')
        expect(viewport.getAttribute('role')).toBe('region')
        expect(viewport.getAttribute('aria-label')).toBe('Scrollable region')
        expect(viewport.style.paddingInlineEnd).toBe('')
      }
    })

    it('forwards aria descriptions and busy state onto the viewport', async () => {
      const utils = render(ScrollArea, {
        attrs: {
          'aria-describedby': 'explanation',
          'aria-busy': true,
          'aria-label': 'Notes'
        },
        slots: { default: () => h('p', 'tall content') }
      })
      const viewport = getViewport(utils.container)
      stubViewport(viewport, {
        scrollHeight: 400,
        clientHeight: 200,
        scrollWidth: 200,
        clientWidth: 200
      })
      await fireEvent.scroll(viewport)
      const root = utils.container.querySelector('[data-scroll-area]') as HTMLElement
      expect(viewport.getAttribute('aria-describedby')).toBe('explanation')
      expect(viewport.getAttribute('aria-busy')).toBe('true')
      expect(viewport.getAttribute('aria-label')).toBe('Notes')
      expect(root.getAttribute('aria-describedby')).toBeNull()
      expect(root.getAttribute('aria-busy')).toBeNull()
    })

    it('keeps a static string tabindex of -1 when the area overflows', async () => {
      const utils = render(ScrollArea, {
        attrs: { tabindex: '-1' },
        slots: { default: () => h('p', 'tall content') }
      })
      const viewport = getViewport(utils.container)
      stubViewport(viewport, {
        scrollHeight: 400,
        clientHeight: 200,
        scrollWidth: 200,
        clientWidth: 200
      })
      await fireEvent.scroll(viewport)
      expect(viewport.getAttribute('tabindex')).toBe('-1')
    })

    it('hides native scrollbars after an overflowing viewport is measured', async () => {
      const shown = await renderOverflowing()
      expect(shown.viewport.className).toContain('[scrollbar-width:none]')
      const native = await renderOverflowing({ nativeBars: true })
      expect(native.viewport.className).not.toContain('[scrollbar-width:none]')
    })
  })

  describe('State commit deduplication', () => {
    it('reuses the state snapshot on same-value scroll events without updating the view', async () => {
      const details: ScrollAreaScrollDetail[] = []
      let updates = 0
      const { container } = render(ScrollArea, {
        props: {
          axis: 'both',
          scrollbar: 'always',
          onScroll: (detail: ScrollAreaScrollDetail) => details.push(detail)
        },
        attrs: { onVnodeUpdated: () => updates++ },
        slots: { default: () => h('p', 'tall content') }
      })
      const vp = getViewport(container)
      stubViewport(vp, { scrollHeight: 400, clientHeight: 200, scrollWidth: 600, clientWidth: 200 })
      await fireEvent.scroll(vp)
      await nextTick()

      vp.scrollTop = 40
      vp.dispatchEvent(new Event('scroll'))
      await nextTick()
      updates = 0
      const beforeSame = details.length
      vp.dispatchEvent(new Event('scroll'))
      vp.dispatchEvent(new Event('scroll'))
      await nextTick()

      expect(details.length).toBe(beforeSame + 2)
      expect(details[beforeSame].state).toBe(details[beforeSame + 1].state)
      expect(details[beforeSame].state).toEqual(details[beforeSame + 1].state)
      expect(updates).toBe(0)

      vp.scrollTop = 80
      vp.dispatchEvent(new Event('scroll'))
      await nextTick()

      expect(details.length).toBe(beforeSame + 3)
      expect(details[beforeSame + 2].state).not.toBe(details[beforeSame + 1].state)
      expect(details[beforeSame + 2].state.y.thumbOffset).toBeGreaterThan(
        details[beforeSame + 1].state.y.thumbOffset
      )
      expect(details[beforeSame + 2].state.x).toEqual(details[beforeSame + 1].state.x)
      expect(updates).toBe(1)
    })

    it('deduplicates dual-axis gutter state while syncing gutter changes after props update', async () => {
      const details: ScrollAreaScrollDetail[] = []
      let updates = 0
      const props = ref({
        axis: 'both' as const,
        scrollbar: 'always' as const,
        scrollbarSize: 'md' as const
      })
      const { container } = render({
        setup() {
          return () =>
            h(
              ScrollArea,
              {
                ...props.value,
                onScroll: (detail: ScrollAreaScrollDetail) => details.push(detail)
              },
              { default: () => h('p', 'wide and tall') }
            )
        }
      })
      const vp = getViewport(container)
      stubViewport(vp, { scrollHeight: 400, clientHeight: 200, scrollWidth: 600, clientWidth: 200 })
      await fireEvent.scroll(vp)
      await nextTick()
      updates = 0

      const beforeSame = details.length
      vp.dispatchEvent(new Event('scroll'))
      vp.dispatchEvent(new Event('scroll'))
      await nextTick()
      expect(details.length).toBe(beforeSame + 2)
      expect(details[beforeSame].state).toBe(details[beforeSame + 1].state)
      expect(updates).toBe(0)

      props.value = { ...props.value, scrollbarSize: 'lg' }
      await nextTick()
      const beforeResize = details.length
      vp.dispatchEvent(new Event('scroll'))
      await nextTick()
      expect(details.length).toBe(beforeResize + 1)
      expect(details[beforeResize].state).not.toBe(details[beforeSame + 1].state)
      expect(details[beforeResize].state.y.thumbSize).not.toBe(
        details[beforeSame + 1].state.y.thumbSize
      )
    })
  })

  describe('Edge cases', () => {
    it('renders without a default slot', () => {
      const { container } = render(ScrollArea)
      expect(getViewport(container)).not.toBeNull()
    })

    it('survives unmount in the middle of a thumb drag', async () => {
      const { container, unmount } = await renderOverflowing()
      const thumb = container.querySelector('[data-scroll-area-thumb="y"]') as HTMLElement
      await fireEvent.pointerDown(thumb, { clientY: 0, button: 0 })
      expect(() => unmount()).not.toThrow()
      await fireEvent.pointerMove(document, { clientY: 50 })
    })

    it('tolerates a zero-sized viewport', async () => {
      const { container } = await renderOverflowing({}, { scrollHeight: 0, clientHeight: 0 })
      expect(container.querySelector('[data-scroll-area-scrollbar="y"]')).toBeNull()
    })

    it('steps horizontal keys from live metrics before scroll or resize callbacks run', async () => {
      const { viewport } = await renderOverflowing(
        { axis: 'horizontal' },
        { scrollWidth: 600, clientWidth: 200, scrollHeight: 200, clientHeight: 200 }
      )
      // Synced state sits at progress 0; metrics change in the same task before callbacks run.
      for (const [key, value] of Object.entries({
        scrollLeft: 51,
        scrollWidth: 600,
        clientWidth: 199
      })) {
        Object.defineProperty(viewport, key, { configurable: true, writable: true, value })
      }
      viewport.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })
      )
      expect(viewport.scrollLeft).toBe(11)
    })
  })
})
