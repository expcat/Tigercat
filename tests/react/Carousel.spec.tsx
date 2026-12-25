/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import React, { createRef, useState } from 'react'
import { Carousel, type CarouselRef } from '@expcat/tigercat-react/Carousel'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { zhCN } from '../../packages/core/src/utils/i18n/locales/zh-CN'
import { zhTW } from '../../packages/core/src/utils/i18n/locales/zh-TW'
import { expectNoA11yViolations } from '../utils/react'

function slides() {
  return [
    <div key="1">
      <button type="button">Slide 1 action</button>
    </div>,
    <div key="2">
      <a href="#two">Slide 2 link</a>
    </div>,
    <div key="3">Slide 3</div>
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
    it('renders dot buttons with aria-current and does not mint a landmark without a name', () => {
      const { container } = render(<Carousel>{slides()}</Carousel>)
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
      render(<Carousel arrows>{slides()}</Carousel>)
      expect(screen.getByRole('button', { name: 'Previous slide' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Next slide' })).toBeInTheDocument()
    })

    it('localizes chrome from the official zhCN object without naming the landmark', () => {
      render(
        <ConfigProvider locale={zhCN}>
          <Carousel arrows>{slides()}</Carousel>
        </ConfigProvider>
      )
      expect(screen.queryByRole('region')).toBeNull()
      expect(document.querySelector('[aria-label="轮播导航"]')).toBeTruthy()
      expect(screen.getByRole('button', { name: '上一张' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '跳转到第 1 张' })).toBeInTheDocument()
    })

    it('uses official zhTW strings instead of simplified Chinese', () => {
      render(
        <ConfigProvider locale={zhTW}>
          <Carousel arrows>{slides()}</Carousel>
        </ConfigProvider>
      )
      expect(screen.getByRole('button', { name: '上一張' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '跳到第 1 張' })).toBeInTheDocument()
    })

    it('names a region only when the caller provides one', () => {
      render(
        <Carousel aria-label="Highlights" arrows>
          {slides()}
        </Carousel>
      )
      expect(screen.getByRole('region', { name: 'Highlights' })).toBeInTheDocument()
    })

    it('forwards native attributes onto the root', () => {
      const { container } = render(
        <Carousel id="hero" data-testid="carousel">
          {slides()}
        </Carousel>
      )
      const root = container.querySelector('[data-tiger-carousel]') as HTMLElement
      expect(root).toHaveAttribute('id', 'hero')
      expect(root).toHaveAttribute('data-testid', 'carousel')
    })

    it('ignores text children so slide count matches Vue', () => {
      const { container } = render(
        <Carousel>
          <div>One</div> <div>Two</div>
        </Carousel>
      )
      expect(
        container.querySelectorAll('[data-tiger-carousel-slide]:not([data-tiger-carousel-clone])')
      ).toHaveLength(2)
    })

    it('refreshes slides and dot buttons when the parent replaces its content', () => {
      function Harness({ items }: { items: string[] }) {
        const content = items.map((item) => <div key={item}>{item}</div>)
        return <Carousel speed={0}>{content}</Carousel>
      }
      const { container, rerender } = render(<Harness items={['Original 1', 'Original 2']} />)
      expect(screen.getAllByRole('button', { name: /Go to slide/ })).toHaveLength(2)

      rerender(<Harness items={['Updated 1', 'Updated 2', 'Added 3']} />)

      expect(
        Array.from(
          container.querySelectorAll('[data-tiger-carousel-slide]'),
          (slide) => slide.textContent
        )
      ).toEqual(['Updated 1', 'Updated 2', 'Added 3'])
      expect(screen.getAllByRole('button', { name: /Go to slide/ })).toHaveLength(3)
      expect(screen.getByRole('status')).toHaveTextContent('Slide 1 of 3')
    })
  })

  describe('Navigation', () => {
    it('moves to the next slide from the arrow and keeps hidden slides inert', async () => {
      const onChange = vi.fn()
      const onBeforeChange = vi.fn()
      const { container } = render(
        <Carousel arrows onChange={onChange} onBeforeChange={onBeforeChange}>
          {slides()}
        </Carousel>
      )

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
      const { container } = render(
        <Carousel arrows defaultCurrentIndex={2} infinite onChange={onChange}>
          {slides()}
        </Carousel>
      )

      await fireEvent.click(screen.getByRole('button', { name: 'Next slide' }))
      expect(onChange).toHaveBeenCalledWith(0, 2)
      const track = container.querySelector('[data-tiger-carousel-track]') as HTMLElement
      expect(track.style.transform).toBe('translate3d(-100%, 0, 0)')
      expect(container.querySelector('[data-tiger-carousel-slide="active"]')).toHaveAttribute(
        'aria-label',
        'Slide 1 of 3'
      )

      fireEvent.transitionEnd(track)
      act(() => {
        vi.advanceTimersByTime(32)
      })
      expect(track.style.transform).toBe('translate3d(0%, 0, 0)')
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

      const { unmount } = render(
        <Carousel defaultCurrentIndex={1} speed={500} infinite={false}>
          {slides()}
        </Carousel>
      )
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

    it('continues through the same cyclic window when rapid nexts interrupt a transition', () => {
      const onChange = vi.fn()
      const { container } = render(
        <Carousel arrows infinite onChange={onChange}>
          {slides()}
        </Carousel>
      )
      const track = container.querySelector('[data-tiger-carousel-track]') as HTMLElement

      fireEvent.click(screen.getByRole('button', { name: 'Next slide' }))
      expect(track.style.transform).toBe('translate3d(-100%, 0, 0)')

      fireEvent.click(screen.getByRole('button', { name: 'Next slide' }))
      // The second step resumes the same window instead of rebasing mid-flight
      // and yanking the entering slide across the viewport.
      expect(track.style.transform).toBe('translate3d(-200%, 0, 0)')
      expect(onChange.mock.calls.map(([current]) => current)).toEqual([1, 2])
    })

    it('re-clamps a finite window when slidesPerView grows', () => {
      const { container, rerender } = render(
        <Carousel defaultCurrentIndex={2} infinite={false} slidesPerView={1}>
          {slides()}
        </Carousel>
      )

      rerender(
        <Carousel defaultCurrentIndex={2} infinite={false} slidesPerView={2}>
          {slides()}
        </Carousel>
      )
      const rendered = container.querySelectorAll('[data-tiger-carousel-slide]')
      expect(rendered[0]).toHaveAttribute('aria-label', 'Slide 2 of 3')
      expect(rendered[0]).not.toHaveAttribute('inert')
      expect(rendered[1]).toHaveAttribute('aria-label', 'Slide 3 of 3')
      expect(rendered[1]).not.toHaveAttribute('inert')
      expect(rendered[2]).toHaveAttribute('aria-label', 'Slide 1 of 3')
      expect(rendered[2]).toHaveAttribute('inert')
    })

    it('does not wrap the track when infinite is false', async () => {
      render(
        <Carousel arrows infinite={false} defaultCurrentIndex={2}>
          {slides()}
        </Carousel>
      )
      expect(screen.getByRole('button', { name: 'Next slide' })).toBeDisabled()
    })

    it('changes slides with pointer swipe and ignores cancel plus vertical drags', async () => {
      const onChange = vi.fn()
      const { container } = render(<Carousel onChange={onChange}>{slides()}</Carousel>)
      const viewport = container.querySelector('[data-tiger-carousel-viewport]') as HTMLElement

      fireEvent.pointerDown(viewport, { pointerId: 1, button: 0, clientX: 180, clientY: 60 })
      fireEvent.pointerMove(viewport, { pointerId: 1, clientX: 120, clientY: 66 })
      fireEvent.pointerUp(viewport, { pointerId: 1, clientX: 120, clientY: 66 })
      expect(onChange).toHaveBeenCalledWith(1, 0)

      onChange.mockClear()
      fireEvent.pointerDown(viewport, { pointerId: 2, button: 0, clientX: 180, clientY: 60 })
      fireEvent.pointerMove(viewport, { pointerId: 2, clientX: 120, clientY: 66 })
      fireEvent.pointerCancel(viewport, { pointerId: 2, clientX: 120, clientY: 66 })
      expect(onChange).not.toHaveBeenCalled()

      fireEvent.pointerDown(viewport, { pointerId: 3, button: 0, clientX: 100, clientY: 100 })
      fireEvent.pointerMove(viewport, { pointerId: 3, clientX: 104, clientY: 180 })
      fireEvent.pointerUp(viewport, { pointerId: 3, clientX: 104, clientY: 180 })
      expect(onChange).not.toHaveBeenCalled()
    })

    it('moves with keyboard and reverses arrows in rtl', () => {
      const ltrChange = vi.fn()
      const ltr = render(
        <ConfigProvider dir="ltr">
          <Carousel onChange={ltrChange}>{slides()}</Carousel>
        </ConfigProvider>
      )
      fireEvent.keyDown(
        ltr.container.querySelector('[data-tiger-carousel-viewport]') as HTMLElement,
        {
          key: 'ArrowRight'
        }
      )
      expect(ltrChange).toHaveBeenCalledWith(1, 0)

      const rtlChange = vi.fn()
      const rtl = render(
        <ConfigProvider dir="rtl">
          <Carousel onChange={rtlChange}>{slides()}</Carousel>
        </ConfigProvider>
      )
      fireEvent.keyDown(
        rtl.container.querySelector('[data-tiger-carousel-viewport]') as HTMLElement,
        {
          key: 'ArrowLeft'
        }
      )
      expect(rtlChange).toHaveBeenCalledWith(1, 0)
    })

    it('does not emit before-change when the index does not change', async () => {
      const onBeforeChange = vi.fn()
      render(<Carousel onBeforeChange={onBeforeChange}>{slides()}</Carousel>)
      await fireEvent.click(screen.getByRole('button', { name: 'Go to slide 1' }))
      expect(onBeforeChange).not.toHaveBeenCalled()
    })

    it('keeps the clamped uncontrolled index after slides shrink and grow again', () => {
      const onBeforeChange = vi.fn()
      const onCurrentIndexChange = vi.fn()
      const onChange = vi.fn()
      const callbacks = { onBeforeChange, onCurrentIndexChange, onChange }
      const { container, rerender } = render(
        <Carousel speed={0} {...callbacks}>
          {slides().slice(0, 3)}
        </Carousel>
      )
      const activeSlide = () =>
        container.querySelector('[data-tiger-carousel-slide="active"]') as HTMLElement
      const slideByLabel = (label: string) =>
        Array.from(container.querySelectorAll('[data-tiger-carousel-slide]')).find(
          (node) => node.getAttribute('aria-label') === label
        ) as HTMLElement

      fireEvent.click(screen.getByRole('button', { name: 'Go to slide 3' }))
      expect(activeSlide()).toHaveAttribute('aria-label', 'Slide 3 of 3')
      expect(onChange).toHaveBeenLastCalledWith(2, 0)

      onBeforeChange.mockClear()
      onCurrentIndexChange.mockClear()
      onChange.mockClear()

      rerender(
        <Carousel speed={0} {...callbacks}>
          {slides().slice(0, 2)}
        </Carousel>
      )
      expect(screen.getByRole('status')).toHaveTextContent('Slide 2 of 2')
      expect(activeSlide()).toHaveAttribute('aria-label', 'Slide 2 of 2')

      rerender(
        <Carousel speed={0} {...callbacks}>
          {slides().slice(0, 3)}
        </Carousel>
      )
      expect(screen.getByRole('status')).toHaveTextContent('Slide 2 of 3')
      expect(activeSlide()).toHaveAttribute('aria-label', 'Slide 2 of 3')
      expect(slideByLabel('Slide 2 of 3')).not.toHaveAttribute('aria-hidden')
      expect(slideByLabel('Slide 1 of 3')).toHaveAttribute('aria-hidden', 'true')
      expect(slideByLabel('Slide 1 of 3')).toHaveAttribute('data-tiger-carousel-slide', 'inactive')
      expect(slideByLabel('Slide 3 of 3')).toHaveAttribute('aria-hidden', 'true')
      expect(slideByLabel('Slide 3 of 3')).toHaveAttribute('data-tiger-carousel-slide', 'inactive')
      expect(onBeforeChange).not.toHaveBeenCalled()
      expect(onCurrentIndexChange).not.toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: 'Go to slide 3' }))
      expect(onBeforeChange.mock.calls).toEqual([[1, 2]])
      expect(onCurrentIndexChange.mock.calls).toEqual([[2]])
      expect(onChange.mock.calls).toEqual([[2, 1]])
      expect(onBeforeChange.mock.invocationCallOrder[0]).toBeLessThan(
        onCurrentIndexChange.mock.invocationCallOrder[0]
      )
      expect(onCurrentIndexChange.mock.invocationCallOrder[0]).toBeLessThan(
        onChange.mock.invocationCallOrder[0]
      )
      expect(activeSlide()).toHaveAttribute('aria-label', 'Slide 3 of 3')
    })

    it('settles on the clamped slide without stale transition state when slides shrink mid-transition', () => {
      const { container, rerender } = render(
        <Carousel speed={500} infinite>
          {slides()}
        </Carousel>
      )
      const track = container.querySelector('[data-tiger-carousel-track]') as HTMLElement
      const activeSlide = () =>
        container.querySelector('[data-tiger-carousel-slide="active"]') as HTMLElement

      fireEvent.click(screen.getByRole('button', { name: 'Go to slide 3' }))
      expect(activeSlide()).toHaveAttribute('aria-label', 'Slide 3 of 3')
      expect(track.style.transform).toBe('translate3d(-200%, 0, 0)')
      expect(track).not.toHaveClass('tiger-carousel-track-instant')

      rerender(
        <Carousel speed={500} infinite>
          {slides().slice(0, 2)}
        </Carousel>
      )
      expect(screen.getByRole('status')).toHaveTextContent('Slide 2 of 2')
      expect(activeSlide()).toHaveTextContent('Slide 2 link')
      expect(activeSlide()).toHaveAttribute('aria-label', 'Slide 2 of 2')
      expect(track.style.transform).toBe('translate3d(0%, 0, 0)')
      expect(track.firstElementChild).toBe(activeSlide())
      expect(track).toHaveClass('tiger-carousel-track-instant')

      rerender(
        <Carousel speed={500} infinite>
          {slides()}
        </Carousel>
      )
      expect(screen.getByRole('status')).toHaveTextContent('Slide 2 of 3')
      expect(activeSlide()).toHaveTextContent('Slide 2 link')
      expect(track.style.transform).toBe('translate3d(0%, 0, 0)')

      act(() => {
        vi.advanceTimersByTime(64)
      })
      expect(track).not.toHaveClass('tiger-carousel-track-instant')
      fireEvent.transitionEnd(track)
      expect(screen.getByRole('status')).toHaveTextContent('Slide 2 of 3')
      expect(activeSlide()).toHaveTextContent('Slide 2 link')
      expect(track.style.transform).toBe('translate3d(0%, 0, 0)')
    })
  })

  describe('Autoplay', () => {
    it('auto-advances and exposes a pause control', async () => {
      const onChange = vi.fn()
      render(
        <Carousel autoplay autoplaySpeed={1000} onChange={onChange}>
          {slides()}
        </Carousel>
      )
      expect(screen.getByRole('button', { name: 'Pause autoplay' })).toBeInTheDocument()
      act(() => {
        vi.advanceTimersByTime(1100)
      })
      expect(onChange).toHaveBeenCalledWith(1, 0)
    })

    it('stops autoplay rAF without a next target and resumes after expanding or leaving the last page', () => {
      const onChange = vi.fn()
      const raf = vi.mocked(requestAnimationFrame)
      const renderWith = (count: number, infinite: boolean, currentIndex?: number) => (
        <Carousel
          autoplay
          autoplaySpeed={300}
          infinite={infinite}
          currentIndex={currentIndex}
          defaultCurrentIndex={0}
          onChange={onChange}>
          {slides().slice(0, count)}
        </Carousel>
      )
      const { rerender } = render(renderWith(1, false))
      expect(screen.getByRole('button', { name: 'Pause autoplay' })).toBeInTheDocument()
      act(() => {
        vi.advanceTimersByTime(1200)
      })
      expect(raf).not.toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()

      rerender(renderWith(3, false, 2))
      expect(raf).not.toHaveBeenCalled()
      act(() => {
        vi.advanceTimersByTime(1000)
      })
      expect(raf).not.toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()

      rerender(renderWith(3, false, 1))
      expect(raf).toHaveBeenCalledTimes(1)
      act(() => {
        vi.advanceTimersByTime(299)
      })
      expect(onChange).not.toHaveBeenCalled()
      act(() => {
        vi.advanceTimersByTime(40)
      })
      expect(onChange).toHaveBeenCalledWith(2, 1)

      onChange.mockClear()
      raf.mockClear()
      rerender(renderWith(1, true, 0))
      expect(raf).not.toHaveBeenCalled()
      act(() => {
        vi.advanceTimersByTime(1000)
      })
      expect(raf).not.toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()

      rerender(renderWith(3, true, 0))
      expect(raf).toHaveBeenCalledTimes(1)
      act(() => {
        vi.advanceTimersByTime(350)
      })
      expect(onChange).toHaveBeenCalledWith(1, 0)
    })

    it('respects controlled index boundaries when deciding whether autoplay can advance', () => {
      const onBeforeChange = vi.fn()
      const onChange = vi.fn()
      const raf = vi.mocked(requestAnimationFrame)
      const { container, rerender } = render(
        <Carousel
          autoplay
          autoplaySpeed={200}
          currentIndex={2}
          infinite={false}
          onBeforeChange={onBeforeChange}
          onChange={onChange}>
          {slides()}
        </Carousel>
      )
      act(() => {
        vi.advanceTimersByTime(1000)
      })
      expect(raf).not.toHaveBeenCalled()
      expect(onBeforeChange).not.toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()
      expect(container.querySelector('[data-tiger-carousel-slide="active"]')).toHaveTextContent(
        'Slide 3'
      )

      rerender(
        <Carousel
          autoplay
          autoplaySpeed={200}
          currentIndex={0}
          infinite={true}
          onBeforeChange={onBeforeChange}
          onChange={onChange}>
          {slides()}
        </Carousel>
      )
      act(() => {
        vi.advanceTimersByTime(650)
      })
      expect(onBeforeChange).toHaveBeenCalledWith(0, 1)
      expect(onChange).toHaveBeenCalledTimes(3)
      expect(container.querySelector('[data-tiger-carousel-slide="active"]')).toHaveTextContent(
        'Slide 1'
      )
    })

    it('keeps autoplay paused when hover and focus overlap', async () => {
      const onChange = vi.fn()
      const { container } = render(
        <Carousel autoplay autoplaySpeed={1000} pauseOnHover pauseOnFocus onChange={onChange}>
          {slides()}
        </Carousel>
      )
      const root = container.querySelector('[data-tiger-carousel]') as HTMLElement
      await fireEvent.mouseEnter(root)
      const tab = screen.getByRole('button', { name: 'Go to slide 1' })
      await fireEvent.focus(tab)
      await fireEvent.mouseLeave(root)
      act(() => {
        vi.advanceTimersByTime(2000)
      })
      expect(onChange).not.toHaveBeenCalled()
    })

    it('does not keep stale hover or focus pause when options are re-enabled after leaving', async () => {
      const onChange = vi.fn()
      const renderWith = (pauseOnHover: boolean, pauseOnFocus: boolean) => (
        <Carousel
          autoplay
          autoplaySpeed={1000}
          pauseOnHover={pauseOnHover}
          pauseOnFocus={pauseOnFocus}
          onChange={onChange}>
          {slides()}
        </Carousel>
      )
      const { container, rerender } = render(renderWith(true, true))
      const root = container.querySelector('[data-tiger-carousel]') as HTMLElement
      const btn = screen.getByRole('button', { name: 'Slide 1 action' })

      await fireEvent.mouseEnter(root)
      rerender(renderWith(false, true))
      await fireEvent.mouseLeave(root)
      rerender(renderWith(true, true))
      act(() => {
        vi.advanceTimersByTime(1100)
      })
      expect(onChange).toHaveBeenCalledWith(1, 0)

      await fireEvent.focusIn(btn)
      rerender(renderWith(true, false))
      await fireEvent.focusOut(root, { relatedTarget: document.body })
      rerender(renderWith(true, true))
      act(() => {
        vi.advanceTimersByTime(1100)
      })
      expect(onChange).toHaveBeenCalledWith(2, 1)

      onChange.mockClear()
      rerender(renderWith(false, false))
      await fireEvent.mouseEnter(root)
      rerender(renderWith(true, false))
      act(() => {
        vi.advanceTimersByTime(1100)
      })
      expect(onChange).not.toHaveBeenCalled()
    })

    it('does not start autoplay when reduced motion is requested', () => {
      vi.stubGlobal(
        'matchMedia',
        vi.fn((query: string) => ({
          matches: query.includes('prefers-reduced-motion'),
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn()
        }))
      )
      const onChange = vi.fn()
      render(
        <Carousel autoplay autoplaySpeed={1000} onChange={onChange}>
          {slides()}
        </Carousel>
      )
      expect(screen.queryByRole('button', { name: 'Pause autoplay' })).toBeNull()
      act(() => {
        vi.advanceTimersByTime(2000)
      })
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
      const { container } = render(
        <Carousel effect="fade" defaultCurrentIndex={1} speed={90} infinite={false}>
          {slides()}
        </Carousel>
      )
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

    it('sizes the track from the current slide rather than the first', async () => {
      const { container } = render(
        <Carousel effect="fade" arrows defaultCurrentIndex={1}>
          <div style={{ height: 40 }}>Short</div>
          <div style={{ height: 120 }}>Tall</div>
          <div style={{ height: 80 }}>Mid</div>
        </Carousel>
      )
      const active = container.querySelector('[data-tiger-carousel-slide="active"]') as HTMLElement
      const inactive = container.querySelectorAll('[data-tiger-carousel-slide="inactive"]')
      expect(active).toHaveTextContent('Tall')
      expect(active).not.toHaveAttribute('inert')
      expect(inactive[0]).toHaveAttribute('inert')
      expect(container.querySelector('[data-tiger-carousel-clone]')).toBeNull()
    })
  })

  describe('Imperative API', () => {
    it('exposes next via ref', () => {
      const carouselRef = createRef<CarouselRef>()
      const onChange = vi.fn()
      render(
        <Carousel ref={carouselRef} onChange={onChange}>
          {slides()}
        </Carousel>
      )
      act(() => {
        carouselRef.current?.next()
      })
      expect(onChange).toHaveBeenCalledWith(1, 0)
    })
  })

  describe('Controlled', () => {
    it('requests currentIndex changes without mutating controlled state', async () => {
      const onCurrentIndexChange = vi.fn()
      const onChange = vi.fn()
      const { rerender } = render(
        <Carousel
          arrows
          currentIndex={1}
          onCurrentIndexChange={onCurrentIndexChange}
          onChange={onChange}>
          {slides()}
        </Carousel>
      )
      await fireEvent.click(screen.getByRole('button', { name: 'Next slide' }))
      expect(onCurrentIndexChange).toHaveBeenCalledWith(2)
      expect(onChange).toHaveBeenCalledWith(2, 1)
      expect(screen.getByRole('button', { name: 'Go to slide 2' })).toHaveAttribute(
        'aria-current',
        'true'
      )

      rerender(
        <Carousel
          arrows
          currentIndex={2}
          onCurrentIndexChange={onCurrentIndexChange}
          onChange={onChange}>
          {slides()}
        </Carousel>
      )
      expect(screen.getByRole('button', { name: 'Go to slide 3' })).toHaveAttribute(
        'aria-current',
        'true'
      )
    })

    it('keeps the last value after dropping the controlled prop', () => {
      function Harness() {
        const [index, setIndex] = useState<number | undefined>(1)
        return (
          <div>
            <button type="button" onClick={() => setIndex(undefined)}>
              Release
            </button>
            <Carousel currentIndex={index} arrows>
              {slides()}
            </Carousel>
          </div>
        )
      }
      const { container } = render(<Harness />)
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
      fireEvent.click(screen.getByRole('button', { name: 'Release' }))
      expectSecondSlide()
    })
  })

  describe('Accessibility', () => {
    it('has no accessibility violations with interactive slide content', async () => {
      vi.useRealTimers()
      const { container } = render(<Carousel arrows>{slides()}</Carousel>)
      await expectNoA11yViolations(container)
    })
  })
})
