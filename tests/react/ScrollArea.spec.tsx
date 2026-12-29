/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent, act } from '@testing-library/react'
import React from 'react'
import { ScrollArea } from '@expcat/tigercat-react/ScrollArea'
import type { ScrollAreaInstance, ScrollAreaScrollDetail } from '@expcat/tigercat-core'
import { expectNoA11yViolationsIsolated } from '../utils/react'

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
function renderOverflowing(
  props: React.ComponentProps<typeof ScrollArea> = {},
  dimensions: Dimensions = { scrollHeight: 400, clientHeight: 200 }
) {
  const utils = render(
    <ScrollArea {...props}>
      <p>tall content</p>
    </ScrollArea>
  )
  const viewport = getViewport(utils.container)
  stubViewport(viewport, { scrollWidth: 200, clientWidth: 200, ...dimensions })
  fireEvent.scroll(viewport)
  return { ...utils, viewport }
}

describe('ScrollArea', () => {
  describe('Rendering', () => {
    it('renders children inside the scrolling viewport', () => {
      const { container, getByText } = render(
        <ScrollArea>
          <p>panel body</p>
        </ScrollArea>
      )
      expect(getViewport(container).contains(getByText('panel body'))).toBe(true)
    })

    it('applies the dimension props to the overflowing viewport', () => {
      const { container } = render(
        <ScrollArea maxHeight={240} width="100%">
          <p>body</p>
        </ScrollArea>
      )
      const viewport = getViewport(container)
      expect(viewport.style.maxHeight).toBe('240px')
      expect(viewport.style.width).toBe('100%')
    })

    it('forwards extra props to the root element', () => {
      const { container } = render(
        <ScrollArea className="custom-root" id="log-panel">
          <p>body</p>
        </ScrollArea>
      )
      const root = container.querySelector('[data-scroll-area]') as HTMLElement
      expect(root.className).toContain('custom-root')
      expect(getViewport(container).className).not.toContain('custom-root')
      expect(root.id).toBe('log-panel')
    })
  })

  describe('Scrollbar visibility', () => {
    it('shows the vertical scrollbar once content overflows', () => {
      const { container } = renderOverflowing()
      expect(container.querySelector('[data-scroll-area-scrollbar="y"]')).not.toBeNull()
      expect(container.querySelector('[data-scroll-area-scrollbar="x"]')).toBeNull()
    })

    it('hides the scrollbar while the content fits', () => {
      const { container } = renderOverflowing({}, { scrollHeight: 200, clientHeight: 200 })
      expect(container.querySelector('[data-scroll-area-scrollbar="y"]')).toBeNull()
    })

    it('keeps the scrollbar mounted when scrollbar is always', () => {
      const { container } = renderOverflowing(
        { scrollbar: 'always' },
        { scrollHeight: 200, clientHeight: 200 }
      )
      expect(container.querySelector('[data-scroll-area-scrollbar="y"]')).not.toBeNull()
    })

    it('renders no scrollbar when scrollbar is hidden', () => {
      const { container } = renderOverflowing({ scrollbar: 'hidden' })
      expect(container.querySelector('[data-scroll-area-scrollbar="y"]')).toBeNull()
    })

    it('shows the horizontal scrollbar for a horizontal area', () => {
      const { container } = renderOverflowing(
        { axis: 'horizontal' },
        { scrollWidth: 800, clientWidth: 200, scrollHeight: 200, clientHeight: 200 }
      )
      expect(container.querySelector('[data-scroll-area-scrollbar="x"]')).not.toBeNull()
      expect(container.querySelector('[data-scroll-area-scrollbar="y"]')).toBeNull()
    })
  })

  describe('Scroll events', () => {
    it('calls onScroll with the offset and derived state', () => {
      const onScroll = vi.fn()
      const { viewport } = renderOverflowing({ onScroll })
      viewport.scrollTop = 100
      fireEvent.scroll(viewport)

      const detail = onScroll.mock.calls.at(-1)![0]
      expect(detail.scrollTop).toBe(100)
      expect(detail.state.y.progress).toBeCloseTo(0.5)
    })

    it('skips same-value view commits and reuses the state reference without dropping real changes', () => {
      vi.useFakeTimers()
      try {
        const details: ScrollAreaScrollDetail[] = []
        const instance = React.createRef<ScrollAreaInstance>()
        let commits = 0
        const { container } = render(
          <React.Profiler
            id="scroll-area"
            onRender={() => {
              commits++
            }}>
            <ScrollArea
              ref={instance}
              axis="both"
              scrollbar="always"
              scrollbarSize="md"
              onScroll={(detail) => details.push(detail)}>
              <p>wide and tall</p>
            </ScrollArea>
          </React.Profiler>
        )
        const viewport = getViewport(container)
        stubViewport(viewport, {
          scrollHeight: 400,
          clientHeight: 200,
          scrollWidth: 600,
          clientWidth: 200
        })
        fireEvent.scroll(viewport)
        viewport.scrollTop = 40
        act(() => {
          fireEvent.scroll(viewport)
        })
        // Flush React's boolean-state bailout pass for setScrolling(true) after the position change;
        // each same-value event below runs in its own act() batch like a separate browser scroll event.
        act(() => {
          viewport.dispatchEvent(new Event('scroll', { bubbles: true }))
        })
        const root = container.querySelector('[data-scroll-area]') as HTMLElement
        expect(root.getAttribute('data-scrolling')).toBe('')

        const snapshot = instance.current!.getState()
        commits = 0
        const beforeSame = details.length
        for (let i = 0; i < 10; i++) {
          act(() => {
            viewport.dispatchEvent(new Event('scroll', { bubbles: true }))
          })
        }

        expect(details.length).toBe(beforeSame + 10)
        expect(commits).toBe(0)
        expect(instance.current!.getState()).toBe(snapshot)
        for (const detail of details.slice(beforeSame)) {
          expect(detail.state).toBe(snapshot)
          expect(detail.scrollTop).toBe(40)
          expect(detail.scrollLeft).toBe(0)
        }

        act(() => {
          vi.advanceTimersByTime(599)
        })
        expect(root.getAttribute('data-scrolling')).toBe('')
        act(() => {
          vi.advanceTimersByTime(1)
        })
        expect(root.getAttribute('data-scrolling')).toBeNull()

        commits = 0
        act(() => {
          viewport.scrollTop = 120
          viewport.dispatchEvent(new Event('scroll', { bubbles: true }))
        })
        expect(commits).toBe(1)
        expect(details.length).toBe(beforeSame + 11)
        expect(instance.current!.getState()).not.toBe(snapshot)
        expect(details.at(-1)!.state).toBe(instance.current!.getState())
        expect(details.at(-1)!.state.y.progress).toBeCloseTo(0.6)
      } finally {
        vi.useRealTimers()
      }
    })

    it('keeps stateRef and rendered state in sync after reentrant position writes and prop changes', () => {
      const details: ScrollAreaScrollDetail[] = []
      let viewport: HTMLElement
      const props = { scrollbarSize: 'md' as const }
      const renderTree = (size: 'md' | 'lg') => (
        <ScrollArea
          axis="both"
          scrollbar="always"
          scrollbarSize={size}
          onScroll={(detail) => {
            details.push(detail)
            if (detail.scrollTop === 50) viewport.scrollTop = 90
          }}>
          <p>wide and tall</p>
        </ScrollArea>
      )
      const utils = render(renderTree(props.scrollbarSize))
      viewport = getViewport(utils.container)
      stubViewport(viewport, {
        scrollHeight: 400,
        clientHeight: 200,
        scrollWidth: 600,
        clientWidth: 200
      })
      fireEvent.scroll(viewport)

      viewport.scrollTop = 50
      fireEvent.scroll(viewport)
      const firstCount = details.length
      expect(details.at(-1)!.scrollTop).toBe(50)
      expect(viewport.scrollTop).toBe(90)

      // The next sync (native scroll frame after the reentrant write) must read 90.
      fireEvent.scroll(viewport)
      expect(details.at(-1)!.scrollTop).toBe(90)
      expect(details.at(-1)!.state.y.progress).toBeCloseTo(0.45)
      expect(details.length).toBe(firstCount + 1)
      const afterReentrant = details.at(-1)!.state

      utils.rerender(renderTree('lg'))
      fireEvent.scroll(viewport)
      expect(details.at(-1)!.scrollTop).toBe(90)
      expect(details.at(-1)!.state).not.toBe(afterReentrant)
      expect(details.at(-1)!.state.y.thumbSize).not.toBe(afterReentrant.y.thumbSize)
    })
  })

  describe('Scroll shadows', () => {
    it('renders only the bottom shadow at the top of the range', () => {
      const { container } = renderOverflowing({ shadow: true })
      expect(container.querySelector('[data-scroll-area-shadow="bottom"]')).not.toBeNull()
      expect(container.querySelector('[data-scroll-area-shadow="top"]')).toBeNull()
    })

    it('renders both shadows in the middle of the range', () => {
      const { container, viewport } = renderOverflowing({ shadow: true })
      viewport.scrollTop = 100
      fireEvent.scroll(viewport)
      expect(container.querySelector('[data-scroll-area-shadow="top"]')).not.toBeNull()
      expect(container.querySelector('[data-scroll-area-shadow="bottom"]')).not.toBeNull()
    })

    it('renders no shadow when shadow is off', () => {
      const { container } = renderOverflowing()
      expect(container.querySelector('[data-scroll-area-shadow="bottom"]')).toBeNull()
    })
  })

  describe('Pointer interaction', () => {
    it('jumps to the clicked position on the track', () => {
      const { container, viewport } = renderOverflowing()
      const track = container.querySelector('[data-scroll-area-scrollbar="y"]') as HTMLElement
      // thumb is 100px tall, so a click at 150 centers it at the end of the track
      fireEvent.pointerDown(track, { clientY: 150, button: 0 })
      expect(viewport.scrollTop).toBe(200)
    })

    it('scrolls while dragging the thumb', () => {
      const { container, viewport } = renderOverflowing()
      const thumb = container.querySelector('[data-scroll-area-thumb="y"]') as HTMLElement
      fireEvent.pointerDown(thumb, { clientY: 0, button: 0 })
      act(() => {
        fireEvent.pointerMove(document, { clientY: 50 })
      })
      // 50px of thumb travel over a 100px track maps onto half of the 200px scroll range
      expect(viewport.scrollTop).toBe(100)
      act(() => {
        fireEvent.pointerUp(document, { clientY: 75 })
      })
      expect(viewport.scrollTop).toBe(150)
    })

    it('stops scrolling after the drag ends', () => {
      const { container, viewport } = renderOverflowing()
      const thumb = container.querySelector('[data-scroll-area-thumb="y"]') as HTMLElement
      fireEvent.pointerDown(thumb, { clientY: 0, button: 0 })
      act(() => {
        fireEvent.pointerUp(document, { clientY: 50 })
      })
      act(() => {
        fireEvent.pointerMove(document, { clientY: 100 })
      })
      expect(viewport.scrollTop).toBe(100)
    })
  })

  describe('Exposed methods', () => {
    function renderWithInstance(dimensions: Dimensions = { scrollHeight: 400, clientHeight: 200 }) {
      const instance = React.createRef<ScrollAreaInstance>()
      const utils = render(
        <ScrollArea ref={instance}>
          <p>tall content</p>
        </ScrollArea>
      )
      const viewport = getViewport(utils.container)
      stubViewport(viewport, dimensions)
      return { ...utils, viewport, instance }
    }

    it('scrolls to an absolute offset and back to the top', () => {
      const { viewport, instance } = renderWithInstance()

      act(() => instance.current!.scrollTo({ top: 120 }))
      expect(viewport.scrollTop).toBe(120)
      expect(instance.current!.getState().y.progress).toBeCloseTo(0.6)

      act(() => instance.current!.scrollToTop())
      expect(viewport.scrollTop).toBe(0)
    })

    it('scrolls to the bottom edge', () => {
      const { instance } = renderWithInstance()
      act(() => instance.current!.scrollToBottom())
      expect(instance.current!.getState().y.atEnd).toBe(true)
    })

    it('exposes the viewport element', () => {
      const { container, instance } = renderWithInstance()
      expect(instance.current!.getViewport()).toBe(getViewport(container))
    })
  })

  describe('Accessibility', () => {
    it('does not put a non-overflowing viewport on the tab order', () => {
      const { container } = render(
        <ScrollArea>
          <p>body</p>
        </ScrollArea>
      )
      expect(getViewport(container).getAttribute('tabindex')).toBeNull()
    })

    it('names the region when ariaLabel is provided', () => {
      const { getByRole } = render(
        <ScrollArea ariaLabel="Release notes">
          <p>body</p>
        </ScrollArea>
      )
      expect(getByRole('region', { name: 'Release notes' })).toBeTruthy()
    })

    it('leaves the viewport unlabelled without ariaLabel', () => {
      const { container } = render(
        <ScrollArea>
          <p>body</p>
        </ScrollArea>
      )
      expect(getViewport(container).getAttribute('role')).toBeNull()
    })

    it('hides the decorative scrollbar from assistive tech', () => {
      const { container } = renderOverflowing()
      expect(
        container.querySelector('[data-scroll-area-scrollbar="y"]')?.getAttribute('aria-hidden')
      ).toBe('true')
    })

    it('has no accessibility violations', async () => {
      const { container } = renderOverflowing({ ariaLabel: 'Log output', shadow: true })
      await expectNoA11yViolationsIsolated(container)
    })

    it('names a focusable region when the custom bar is hidden or native', () => {
      for (const props of [{ scrollbar: 'hidden' as const }, { nativeBars: true }]) {
        const { container } = renderOverflowing(props)
        const viewport = getViewport(container)
        expect(viewport.getAttribute('tabindex')).toBe('0')
        expect(viewport.getAttribute('role')).toBe('region')
        expect(viewport.getAttribute('aria-label')).toBe('Scrollable region')
        expect(viewport.style.paddingInlineEnd).toBe('')
      }
    })

    it('forwards aria descriptions and busy state onto the viewport', () => {
      const { container } = renderOverflowing({
        'aria-describedby': 'explanation',
        'aria-busy': true,
        'aria-label': 'Notes'
      })
      const viewport = getViewport(container)
      const root = container.querySelector('[data-scroll-area]') as HTMLElement
      expect(viewport.getAttribute('aria-describedby')).toBe('explanation')
      expect(viewport.getAttribute('aria-busy')).toBe('true')
      expect(viewport.getAttribute('aria-label')).toBe('Notes')
      expect(root.getAttribute('aria-describedby')).toBeNull()
      expect(root.getAttribute('aria-busy')).toBeNull()
    })

    it('hides native scrollbars after an overflowing viewport is measured', () => {
      const shown = renderOverflowing()
      expect(shown.viewport.className).toContain('[scrollbar-width:none]')
      const native = renderOverflowing({ nativeBars: true })
      expect(native.viewport.className).not.toContain('[scrollbar-width:none]')
    })
  })

  describe('Edge cases', () => {
    it('renders without children', () => {
      const { container } = render(<ScrollArea />)
      expect(getViewport(container)).not.toBeNull()
    })

    it('survives unmount in the middle of a thumb drag', () => {
      const { container, unmount } = renderOverflowing()
      const thumb = container.querySelector('[data-scroll-area-thumb="y"]') as HTMLElement
      fireEvent.pointerDown(thumb, { clientY: 0, button: 0 })
      expect(() => unmount()).not.toThrow()
      fireEvent.pointerMove(document, { clientY: 50 })
    })

    it('tolerates a zero-sized viewport', () => {
      const { container } = renderOverflowing({}, { scrollHeight: 0, clientHeight: 0 })
      expect(container.querySelector('[data-scroll-area-scrollbar="y"]')).toBeNull()
    })

    it('steps horizontal keys from live metrics before scroll or resize callbacks run', () => {
      const { viewport } = renderOverflowing(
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
      act(() => {
        viewport.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })
        )
      })
      expect(viewport.scrollLeft).toBe(11)
    })
  })
})
