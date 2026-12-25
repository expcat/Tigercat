/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/vue'
import { h, ref, nextTick, Text } from 'vue'
import { Carousel } from '@expcat/tigercat-vue/Carousel'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { zhCN } from '../../packages/core/src/utils/i18n/locales/zh-CN'
import { zhTW } from '../../packages/core/src/utils/i18n/locales/zh-TW'
import { expectNoA11yViolations } from '../utils'

function slideNodes() {
  return [
    h('div', { key: '1' }, [h('button', { type: 'button' }, 'Slide 1 action')]),
    h('div', { key: '2' }, [h('a', { href: '#two' }, 'Slide 2 link')]),
    h('div', { key: '3' }, 'Slide 3')
  ]
}

describe('Carousel', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback: FrameRequestCallback) => {
        return globalThis.setTimeout(() => callback(globalThis.performance.now()), 16)
      })
    )
    vi.stubGlobal(
      'cancelAnimationFrame',
      vi.fn((handle: number) => {
        globalThis.clearTimeout(handle)
      })
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  describe('Rendering', () => {
    it('renders dot buttons and does not mint a landmark without a name', () => {
      const { container } = render(Carousel, {
        slots: { default: () => slideNodes() }
      })
      const root = container.querySelector('[data-tiger-carousel]') as HTMLElement
      expect(root).toHaveAttribute('role', 'group')
      expect(root).not.toHaveAttribute('aria-label')
      expect(screen.getAllByRole('button', { name: /Go to slide/ })).toHaveLength(3)
      expect(screen.getByRole('button', { name: 'Go to slide 1' })).toHaveAttribute(
        'aria-current',
        'true'
      )
    })

    it('renders arrows when arrows is true', () => {
      render(Carousel, {
        props: { arrows: true },
        slots: { default: () => slideNodes() }
      })
      expect(screen.getByRole('button', { name: 'Previous slide' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Next slide' })).toBeInTheDocument()
    })

    it('localizes chrome from the official zhCN object without naming the landmark', () => {
      render({
        setup() {
          return () =>
            h(ConfigProvider, { locale: zhCN }, () =>
              h(Carousel, { arrows: true }, () => slideNodes())
            )
        }
      })
      expect(screen.queryByRole('region')).toBeNull()
      expect(document.querySelector('[aria-label="轮播导航"]')).toBeTruthy()
      expect(screen.getByRole('button', { name: '上一张' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '跳转到第 1 张' })).toBeInTheDocument()
    })

    it('uses official zhTW strings instead of simplified Chinese', () => {
      render({
        setup() {
          return () =>
            h(ConfigProvider, { locale: zhTW }, () =>
              h(Carousel, { arrows: true }, () => slideNodes())
            )
        }
      })
      expect(screen.getByRole('button', { name: '上一張' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '跳到第 1 張' })).toBeInTheDocument()
    })

    it('names a region only when the caller provides one', () => {
      render(Carousel, {
        attrs: { 'aria-label': 'Highlights' },
        props: { arrows: true },
        slots: { default: () => slideNodes() }
      })
      expect(screen.getByRole('region', { name: 'Highlights' })).toBeInTheDocument()
    })

    it('drops text nodes so slide count matches React', () => {
      const { container } = render(Carousel, {
        slots: {
          default: () => [
            h('div', { key: '1' }, 'One'),
            h(Text, '   '),
            h('div', { key: '2' }, 'Two')
          ]
        }
      })
      expect(
        container.querySelectorAll('[data-tiger-carousel-slide]:not([data-tiger-carousel-clone])')
      ).toHaveLength(2)
    })

    it('refreshes slides and dot buttons when the parent replaces its content', async () => {
      const items = ref(['Original 1', 'Original 2'])
      const { container } = render({
        setup() {
          return () => {
            const content = items.value.map((item) => h('div', { key: item }, item))
            return h(Carousel, { speed: 0 }, () => content)
          }
        }
      })
      expect(screen.getAllByRole('button', { name: /Go to slide/ })).toHaveLength(2)

      items.value = ['Updated 1', 'Updated 2', 'Added 3']
      await nextTick()

      expect(
        Array.from(
          container.querySelectorAll('[data-tiger-carousel-slide]'),
          (slide) => slide.textContent
        )
      ).toEqual(['Updated 1', 'Updated 2', 'Added 3'])
      expect(screen.getAllByRole('button', { name: /Go to slide/ })).toHaveLength(3)
      expect(screen.getByRole('status')).toHaveTextContent('Slide 1 of 3')
    })

    it('cancels an in-flight transition when slides shrink and grow again', async () => {
      const items = ref(['A', 'B', 'C'])
      const { container } = render({
        setup() {
          return () => {
            const content = items.value.map((item) => h('div', { key: item }, item))
            return h(Carousel, { speed: 500 }, () => content)
          }
        }
      })
      const track = container.querySelector('[data-tiger-carousel-track]') as HTMLElement

      expect(screen.getByRole('status')).toHaveTextContent('Slide 1 of 3')
      await fireEvent.click(screen.getByRole('button', { name: 'Go to slide 3' }))
      expect(screen.getByRole('status')).toHaveTextContent('Slide 3 of 3')
      expect(track.style.transform).toBe('translate3d(-200%, 0, 0)')

      items.value = ['A', 'B']
      await nextTick()

      expect(screen.getByRole('status')).toHaveTextContent('Slide 2 of 2')
      expect(track.style.transform).toBe('translate3d(0%, 0, 0)')
      expect(track.firstElementChild).toHaveTextContent('B')
      expect(track).toHaveClass('tiger-carousel-track-instant')

      items.value = ['A', 'B', 'C']
      await nextTick()

      expect(screen.getByRole('status')).toHaveTextContent('Slide 2 of 3')
      expect(track.style.transform).toBe('translate3d(0%, 0, 0)')
      expect(track.firstElementChild).toHaveTextContent('B')

      vi.advanceTimersByTime(32)
      await nextTick()
      expect(track).not.toHaveClass('tiger-carousel-track-instant')

      await fireEvent.transitionEnd(track)

      expect(screen.getByRole('status')).toHaveTextContent('Slide 2 of 3')
      expect(track.style.transform).toBe('translate3d(0%, 0, 0)')
      expect(track.firstElementChild).toHaveTextContent('B')
    })

    it('cancels the pending backward transition frames on unmount', async () => {
      const queue = new Map<number, FrameRequestCallback>()
      let nextId = 1
      let executed = 0
      vi.stubGlobal(
        'requestAnimationFrame',
        vi.fn((cb: FrameRequestCallback) => {
          const id = nextId++
          queue.set(id, (ts: number) => {
            executed++
            cb(ts)
          })
          return id
        })
      )
      const cancelSpy = vi.fn((id: number) => {
        queue.delete(id)
      })
      vi.stubGlobal('cancelAnimationFrame', cancelSpy)

      const { unmount } = render(Carousel, {
        props: { defaultCurrentIndex: 1, speed: 500, infinite: false },
        slots: { default: () => slideNodes() }
      })
      expect(queue.size).toBe(0)

      await fireEvent.click(screen.getByRole('button', { name: 'Go to slide 1' }))
      expect(queue.size).toBe(1)

      unmount()
      expect(queue.size).toBe(0)
      expect(cancelSpy).toHaveBeenCalled()

      for (const cb of Array.from(queue.values())) cb(16)
      expect(executed).toBe(0)
      expect(queue.size).toBe(0)
    })
  })

  describe('Navigation', () => {
    it('moves to the next slide from the arrow and keeps hidden slides inert', async () => {
      const onChange = vi.fn()
      const onBeforeChange = vi.fn()
      const { container } = render(Carousel, {
        props: { arrows: true, onChange, onBeforeChange },
        slots: { default: () => slideNodes() }
      })

      await fireEvent.click(screen.getByRole('button', { name: 'Next slide' }))
      expect(onBeforeChange).toHaveBeenCalledWith(0, 1)
      expect(onChange).toHaveBeenCalledWith(1, 0)
      expect(screen.getByRole('button', { name: 'Go to slide 2' })).toHaveAttribute(
        'aria-current',
        'true'
      )
      expect(container.querySelector('[data-tiger-carousel-slide="inactive"]')).toHaveAttribute(
        'inert'
      )
      expect(screen.queryByRole('button', { name: 'Slide 1 action' })).toBeNull()
      expect(screen.getByRole('link', { name: 'Slide 2 link' })).toBeInTheDocument()
    })

    it('slides one slot through the cyclic window when wrapping instead of rewinding', async () => {
      const onChange = vi.fn()
      const { container } = render(Carousel, {
        props: { arrows: true, defaultCurrentIndex: 2, infinite: true, onChange },
        slots: { default: () => slideNodes() }
      })

      await fireEvent.click(screen.getByRole('button', { name: 'Next slide' }))
      expect(onChange).toHaveBeenCalledWith(0, 2)
      const track = container.querySelector('[data-tiger-carousel-track]') as HTMLElement
      expect(track.style.transform).toBe('translate3d(-100%, 0, 0)')
      expect(container.querySelector('[data-tiger-carousel-slide="active"]')).toHaveAttribute(
        'aria-label',
        'Slide 1 of 3'
      )

      fireEvent.transitionEnd(track)
      vi.advanceTimersByTime(32)
      await nextTick()
      expect(track.style.transform).toBe('translate3d(0%, 0, 0)')
    })

    it('continues through the same cyclic window when rapid nexts interrupt a transition', async () => {
      const onChange = vi.fn()
      const { container } = render(Carousel, {
        props: { arrows: true, infinite: true, onChange },
        slots: { default: () => slideNodes() }
      })
      const track = container.querySelector('[data-tiger-carousel-track]') as HTMLElement

      await fireEvent.click(screen.getByRole('button', { name: 'Next slide' }))
      await nextTick()
      expect(track.style.transform).toBe('translate3d(-100%, 0, 0)')

      await fireEvent.click(screen.getByRole('button', { name: 'Next slide' }))
      await nextTick()
      // The second step resumes the same window instead of rebasing mid-flight
      // and yanking the entering slide across the viewport.
      expect(track.style.transform).toBe('translate3d(-200%, 0, 0)')
      expect(onChange.mock.calls.map(([current]) => current)).toEqual([1, 2])
    })

    it('re-clamps a finite window when slidesPerView grows', async () => {
      const { container, rerender } = render(Carousel, {
        props: { defaultCurrentIndex: 2, infinite: false, slidesPerView: 1 },
        slots: { default: () => slideNodes() }
      })

      await rerender({ slidesPerView: 2 })
      const rendered = container.querySelectorAll('[data-tiger-carousel-slide]')
      expect(rendered[0]).toHaveAttribute('aria-label', 'Slide 2 of 3')
      expect(rendered[0]).not.toHaveAttribute('inert')
      expect(rendered[1]).toHaveAttribute('aria-label', 'Slide 3 of 3')
      expect(rendered[1]).not.toHaveAttribute('inert')
      expect(rendered[2]).toHaveAttribute('aria-label', 'Slide 1 of 3')
      expect(rendered[2]).toHaveAttribute('inert')
    })

    it('does not wrap the track when infinite is false', () => {
      render(Carousel, {
        props: { arrows: true, infinite: false, defaultCurrentIndex: 2 },
        slots: { default: () => slideNodes() }
      })
      expect(screen.getByRole('button', { name: 'Next slide' })).toBeDisabled()
    })

    it('changes slides with pointer swipe and ignores cancel plus vertical drags', async () => {
      const onChange = vi.fn()
      const { container } = render(Carousel, {
        props: { onChange },
        slots: { default: () => slideNodes() }
      })
      const viewport = container.querySelector('[data-tiger-carousel-viewport]') as HTMLElement

      await fireEvent.pointerDown(viewport, { pointerId: 1, button: 0, clientX: 180, clientY: 60 })
      await fireEvent.pointerMove(viewport, { pointerId: 1, clientX: 120, clientY: 66 })
      await fireEvent.pointerUp(viewport, { pointerId: 1, clientX: 120, clientY: 66 })
      expect(onChange).toHaveBeenCalledWith(1, 0)

      onChange.mockClear()
      await fireEvent.pointerDown(viewport, { pointerId: 2, button: 0, clientX: 180, clientY: 60 })
      await fireEvent.pointerMove(viewport, { pointerId: 2, clientX: 120, clientY: 66 })
      await fireEvent.pointerCancel(viewport, { pointerId: 2, clientX: 120, clientY: 66 })
      expect(onChange).not.toHaveBeenCalled()

      await fireEvent.pointerDown(viewport, { pointerId: 3, button: 0, clientX: 100, clientY: 100 })
      await fireEvent.pointerMove(viewport, { pointerId: 3, clientX: 104, clientY: 180 })
      await fireEvent.pointerUp(viewport, { pointerId: 3, clientX: 104, clientY: 180 })
      expect(onChange).not.toHaveBeenCalled()
    })

    it('moves with keyboard and reverses arrows in rtl', async () => {
      const ltrChange = vi.fn()
      const { container } = render({
        setup() {
          return () =>
            h(ConfigProvider, { dir: 'ltr' }, () =>
              h(Carousel, { onChange: ltrChange }, () => slideNodes())
            )
        }
      })
      await fireEvent.keyDown(container.querySelector('[data-tiger-carousel]') as HTMLElement, {
        key: 'ArrowRight'
      })
      expect(ltrChange).toHaveBeenCalledWith(1, 0)

      const rtlChange = vi.fn()
      const rtl = render({
        setup() {
          return () =>
            h(ConfigProvider, { dir: 'rtl' }, () =>
              h(Carousel, { onChange: rtlChange }, () => slideNodes())
            )
        }
      })
      await fireEvent.keyDown(rtl.container.querySelector('[data-tiger-carousel]') as HTMLElement, {
        key: 'ArrowLeft'
      })
      expect(rtlChange).toHaveBeenCalledWith(1, 0)
    })
  })

  describe('Autoplay', () => {
    it('auto-advances and exposes a pause control', () => {
      const onChange = vi.fn()
      render(Carousel, {
        props: { autoplay: true, autoplaySpeed: 1000, onChange },
        slots: { default: () => slideNodes() }
      })
      expect(screen.getByRole('button', { name: 'Pause autoplay' })).toBeInTheDocument()
      vi.advanceTimersByTime(1100)
      expect(onChange).toHaveBeenCalledWith(1, 0)
    })

    it('stops autoplay rAF without a next target and resumes after expanding or leaving the last page', async () => {
      const onChange = vi.fn()
      const raf = vi.mocked(requestAnimationFrame)
      let count = 1
      const { rerender } = render(Carousel, {
        props: {
          autoplay: true,
          autoplaySpeed: 300,
          infinite: false,
          defaultCurrentIndex: 0,
          onChange
        },
        slots: { default: () => slideNodes().slice(0, count) }
      })
      // Pause control visibility still follows autoplayEnabled, not canAdvance.
      expect(screen.getByRole('button', { name: 'Pause autoplay' })).toBeInTheDocument()
      vi.advanceTimersByTime(1200)
      expect(raf).not.toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()

      count = 3
      await rerender({ infinite: true })
      expect(raf).toHaveBeenCalledTimes(1)
      vi.advanceTimersByTime(299)
      expect(onChange).not.toHaveBeenCalled()
      vi.advanceTimersByTime(40)
      expect(onChange).toHaveBeenCalledTimes(1)

      onChange.mockClear()
      raf.mockClear()
      await rerender({ infinite: false, defaultCurrentIndex: 2, currentIndex: 2 })
      expect(raf).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1000)
      expect(raf).not.toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()

      await rerender({ currentIndex: 0 })
      expect(raf).toHaveBeenCalled()
      vi.advanceTimersByTime(350)
      expect(onChange).toHaveBeenCalledWith(1, 0)
    })

    it('respects controlled index boundaries when deciding whether autoplay can advance', async () => {
      const onBeforeChange = vi.fn()
      const onChange = vi.fn()
      const raf = vi.mocked(requestAnimationFrame)
      const { container, rerender } = render(Carousel, {
        props: {
          autoplay: true,
          autoplaySpeed: 200,
          currentIndex: 2,
          infinite: false,
          onBeforeChange,
          onChange
        },
        slots: { default: () => slideNodes() }
      })
      vi.advanceTimersByTime(1000)
      expect(raf).not.toHaveBeenCalled()
      expect(onBeforeChange).not.toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()
      expect(container.querySelector('[data-tiger-carousel-slide="active"]')).toHaveTextContent(
        'Slide 3'
      )

      await rerender({ currentIndex: 0, infinite: true })
      vi.advanceTimersByTime(650)
      expect(onBeforeChange).toHaveBeenCalledWith(0, 1)
      expect(onChange).toHaveBeenCalledTimes(3)
      expect(container.querySelector('[data-tiger-carousel-slide="active"]')).toHaveTextContent(
        'Slide 1'
      )
    })

    it('keeps autoplay paused when hover and focus overlap', async () => {
      const onChange = vi.fn()
      const { container } = render(Carousel, {
        props: {
          autoplay: true,
          autoplaySpeed: 1000,
          pauseOnHover: true,
          pauseOnFocus: true,
          onChange
        },
        slots: { default: () => slideNodes() }
      })
      const root = container.querySelector('[data-tiger-carousel]') as HTMLElement
      await fireEvent.mouseEnter(root)
      await fireEvent.focusIn(screen.getByRole('button', { name: 'Go to slide 1' }))
      await fireEvent.mouseLeave(root)
      vi.advanceTimersByTime(2000)
      expect(onChange).not.toHaveBeenCalled()
    })

    it('does not keep stale hover or focus pause when options are re-enabled after leaving', async () => {
      const onChange = vi.fn()
      const { container, rerender } = render(Carousel, {
        props: {
          autoplay: true,
          autoplaySpeed: 1000,
          pauseOnHover: true,
          pauseOnFocus: true,
          onChange
        },
        slots: { default: () => slideNodes() }
      })
      const root = container.querySelector('[data-tiger-carousel]') as HTMLElement
      const btn = screen.getByRole('button', { name: 'Slide 1 action' })

      await fireEvent.mouseEnter(root)
      await rerender({ pauseOnHover: false })
      await fireEvent.mouseLeave(root)
      await rerender({ pauseOnHover: true })
      vi.advanceTimersByTime(1100)
      expect(onChange).toHaveBeenCalledWith(1, 0)

      await fireEvent.focusIn(btn)
      await rerender({ pauseOnFocus: false })
      await fireEvent.focusOut(root, { relatedTarget: document.body })
      await rerender({ pauseOnFocus: true })
      vi.advanceTimersByTime(1100)
      expect(onChange).toHaveBeenCalledWith(2, 1)

      onChange.mockClear()
      await rerender({ pauseOnHover: false, pauseOnFocus: false })
      await fireEvent.mouseEnter(root)
      await rerender({ pauseOnHover: true })
      vi.advanceTimersByTime(1100)
      expect(onChange).not.toHaveBeenCalled()
    })
  })

  describe('Fade', () => {
    it('navigates backward without instant state or window plan frames', async () => {
      const queue = new Map<number, FrameRequestCallback>()
      let nextId = 1
      vi.stubGlobal(
        'requestAnimationFrame',
        vi.fn((cb: FrameRequestCallback) => {
          const id = nextId++
          queue.set(id, cb)
          return id
        })
      )
      const { container } = render(Carousel, {
        props: { effect: 'fade', defaultCurrentIndex: 1, speed: 90, infinite: false },
        slots: { default: () => slideNodes() }
      })
      expect(queue.size).toBe(0)

      await fireEvent.click(screen.getByRole('button', { name: 'Go to slide 1' }))

      const track = container.querySelector('[data-tiger-carousel-track]') as HTMLElement
      const rendered = Array.from(container.querySelectorAll('[data-tiger-carousel-slide]'))
      expect(screen.getByRole('status')).toHaveTextContent('Slide 1 of 3')
      expect(track).not.toHaveClass('tiger-carousel-track-instant')
      expect(rendered.map((node) => node.getAttribute('aria-label'))).toEqual([
        'Slide 1 of 3',
        'Slide 2 of 3',
        'Slide 3 of 3'
      ])
      expect(rendered.map((node) => node.getAttribute('data-tiger-carousel-slide'))).toEqual([
        'active',
        'inactive',
        'inactive'
      ])
      for (const node of rendered) {
        expect((node as HTMLElement).style.getPropertyValue('--tiger-carousel-duration')).toBe(
          '90ms'
        )
      }
      expect(queue.size).toBe(0)
      expect(vi.mocked(requestAnimationFrame)).not.toHaveBeenCalled()
    })

    it('sizes the track from the current slide rather than the first', () => {
      const { container } = render(Carousel, {
        props: { effect: 'fade', arrows: true, defaultCurrentIndex: 1 },
        slots: {
          default: () => [
            h('div', { key: '1', style: { height: '40px' } }, 'Short'),
            h('div', { key: '2', style: { height: '120px' } }, 'Tall'),
            h('div', { key: '3', style: { height: '80px' } }, 'Mid')
          ]
        }
      })
      const active = container.querySelector('[data-tiger-carousel-slide="active"]') as HTMLElement
      const inactive = container.querySelectorAll('[data-tiger-carousel-slide="inactive"]')
      expect(active).toHaveTextContent('Tall')
      expect(active).not.toHaveAttribute('inert')
      expect(inactive[0]).toHaveAttribute('inert')
      expect(container.querySelector('[data-tiger-carousel-clone]')).toBeNull()
    })
  })

  describe('Imperative API', () => {
    it('exposes next via ref', async () => {
      const onChange = vi.fn()
      const carouselRef = ref<CarouselMethodsLike>()

      render({
        setup() {
          return () => h(Carousel, { ref: carouselRef, onChange }, { default: () => slideNodes() })
        }
      })

      carouselRef.value?.next()
      await nextTick()
      expect(onChange).toHaveBeenCalledWith(1, 0)
    })
  })

  describe('Controlled', () => {
    it('requests currentIndex updates without mutating controlled state', async () => {
      const onUpdateCurrentIndex = vi.fn()
      const onChange = vi.fn()
      const { rerender } = render(Carousel, {
        props: {
          arrows: true,
          currentIndex: 1,
          'onUpdate:currentIndex': onUpdateCurrentIndex,
          onChange
        },
        slots: { default: () => slideNodes() }
      })

      await fireEvent.click(screen.getByRole('button', { name: 'Next slide' }))
      expect(onUpdateCurrentIndex).toHaveBeenCalledWith(2)
      expect(onChange).toHaveBeenCalledWith(2, 1)
      expect(screen.getByRole('button', { name: 'Go to slide 2' })).toHaveAttribute(
        'aria-current',
        'true'
      )

      await rerender({ currentIndex: 2 })
      expect(screen.getByRole('button', { name: 'Go to slide 3' })).toHaveAttribute(
        'aria-current',
        'true'
      )
    })

    it('keeps the last value after dropping the controlled prop', async () => {
      const { container, rerender } = render(Carousel, {
        props: { currentIndex: 1, arrows: true },
        slots: { default: () => slideNodes() }
      })
      const expectSecondSlide = () => {
        const rendered = container.querySelectorAll('[data-tiger-carousel-slide]')
        expect(Array.from(rendered, (slide) => slide.getAttribute('aria-label'))).toEqual([
          'Slide 2 of 3',
          'Slide 3 of 3',
          'Slide 1 of 3'
        ])
        expect(rendered[0]).toHaveAttribute('data-tiger-carousel-slide', 'active')
        expect(screen.getByRole('button', { name: 'Go to slide 2' })).toHaveAttribute(
          'aria-current',
          'true'
        )
        expect(
          (container.querySelector('[data-tiger-carousel-track]') as HTMLElement).style.transform
        ).toBe('translate3d(0%, 0, 0)')
      }
      expectSecondSlide()
      await rerender({ currentIndex: undefined })
      expectSecondSlide()
    })
  })

  describe('Accessibility', () => {
    it('has no accessibility violations with interactive slide content', async () => {
      vi.useRealTimers()
      const { container } = render(Carousel, {
        props: { arrows: true },
        slots: { default: () => slideNodes() }
      })
      await expectNoA11yViolations(container)
    })
  })
})

interface CarouselMethodsLike {
  next: () => void
  prev: () => void
  goTo: (index: number) => void
}
