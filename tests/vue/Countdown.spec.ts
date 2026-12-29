/**
 * @vitest-environment happy-dom
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { render, screen } from '@testing-library/vue'
import { Countdown } from '@expcat/tigercat-vue/Countdown'
import { renderWithProps, expectNoA11yViolations } from '../utils'

const baseTime = 1704067200000

afterEach(() => {
  vi.useRealTimers()
})

describe('Countdown', () => {
  it('renders zero by default', () => {
    renderWithProps(Countdown, {})
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00')
  })

  it('renders an initial value from value and now', () => {
    renderWithProps(Countdown, { value: baseTime + 5000, now: baseTime })
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:05')
  })

  it('supports Date values', () => {
    renderWithProps(Countdown, { value: new Date(baseTime + 61000), now: new Date(baseTime) })
    expect(screen.getByRole('timer')).toHaveTextContent('00:01:01')
  })

  it('supports ISO string values', () => {
    renderWithProps(Countdown, {
      value: '2024-01-01T00:00:10.000Z',
      now: '2024-01-01T00:00:00.000Z'
    })
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:10')
  })

  it('clamps elapsed values to zero', () => {
    renderWithProps(Countdown, { value: baseTime - 1000, now: baseTime })
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00')
  })

  it('renders title, prefix, and suffix', () => {
    renderWithProps(Countdown, {
      title: 'Release',
      prefix: 'T-',
      suffix: 'left',
      value: baseTime + 5000,
      now: baseTime
    })

    expect(screen.getByText('Release')).toBeInTheDocument()
    expect(screen.getByText('T-')).toBeInTheDocument()
    expect(screen.getByText('left')).toBeInTheDocument()
  })

  it('applies className and forwards attrs', () => {
    const { container } = renderWithProps(Countdown, {
      className: 'custom-countdown',
      'data-testid': 'countdown'
    })

    expect(container.querySelector('.custom-countdown')).toBeInTheDocument()
    expect(screen.getByTestId('countdown')).toBeInTheDocument()
  })

  it('supports total-hour default formatting', () => {
    renderWithProps(Countdown, { value: baseTime + 90061000, now: baseTime })
    expect(screen.getByRole('timer')).toHaveTextContent('25:01:01')
  })

  it('supports day-aware custom formatting', () => {
    renderWithProps(Countdown, {
      value: baseTime + 90061000,
      now: baseTime,
      format: 'D days HH:mm:ss'
    })
    expect(screen.getByRole('timer')).toHaveTextContent('1 days 01:01:01')
  })

  it('supports compact custom formatting', () => {
    renderWithProps(Countdown, { value: baseTime + 3723000, now: baseTime, format: 'H:m:s' })
    expect(screen.getByRole('timer')).toHaveTextContent('1:2:3')
  })

  it('names the root from ariaLabel and keeps the timer as the formatted time', () => {
    renderWithProps(Countdown, {
      ariaLabel: '付款倒计时',
      value: baseTime + 5000,
      now: baseTime,
      interval: 0
    })
    const root = screen.getByRole('group', { name: '付款倒计时' })
    expect(root).toBeInTheDocument()
    expect(root).toHaveAttribute('aria-label', '付款倒计时')
    expect(screen.getByRole('timer', { name: '00:00:05' })).toHaveTextContent('00:00:05')
  })

  it('ticks using Date.now after the initial SSR-safe value', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(baseTime)

    renderWithProps(Countdown, { value: baseTime + 3000, now: baseTime, interval: 1000 })
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:03')

    vi.advanceTimersByTime(1000)
    await nextTick()

    expect(screen.getByRole('timer')).toHaveTextContent('00:00:02')
  })

  it('emits change payloads while ticking', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(baseTime)

    const { emitted } = renderWithProps(Countdown, {
      value: baseTime + 3000,
      now: baseTime,
      interval: 1000
    })

    vi.advanceTimersByTime(1000)
    await nextTick()

    expect(emitted().change?.[0][0]).toMatchObject({
      remaining: 2000,
      formatted: '00:00:02',
      finished: false
    })
  })

  it('emits finish once when the countdown reaches zero', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(baseTime)

    const { emitted } = renderWithProps(Countdown, {
      value: baseTime + 1000,
      now: baseTime,
      interval: 1000
    })

    vi.advanceTimersByTime(1000)
    await nextTick()
    vi.advanceTimersByTime(3000)
    await nextTick()

    expect(emitted().finish).toHaveLength(1)
    expect(emitted().finish?.[0][0]).toMatchObject({ remaining: 0, finished: true })
  })

  it('does not start a timer when interval is disabled', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(baseTime)

    const { emitted } = renderWithProps(Countdown, {
      value: baseTime + 3000,
      now: baseTime,
      interval: 0
    })

    vi.advanceTimersByTime(3000)
    await nextTick()

    expect(emitted().change).toBeUndefined()
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:03')
  })

  it('does not start a timer without a target value', async () => {
    vi.useFakeTimers()

    const { emitted } = renderWithProps(Countdown, { interval: 1000 })
    vi.advanceTimersByTime(1000)
    await nextTick()

    expect(emitted().change).toBeUndefined()
  })

  it('resets when value changes', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(baseTime)

    const { rerender } = renderWithProps(Countdown, { value: baseTime + 1000, now: baseTime })
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:01')

    await rerender({ value: baseTime + 5000, now: baseTime })
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:05')
  })

  it('rebuilds once when target and format or interval change in the same batch', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    vi.setSystemTime(baseTime)
    const setIntervalSpy = vi.spyOn(globalThis, 'setInterval')

    const { emitted, rerender, unmount } = renderWithProps(Countdown, {
      value: baseTime + 10000,
      now: baseTime,
      format: 'HH:mm:ss',
      interval: 1000
    })
    expect(setIntervalSpy).toHaveBeenCalledTimes(1)

    await rerender({ value: baseTime + 2000, format: 'mm:ss' })
    await nextTick()
    expect(setIntervalSpy).toHaveBeenCalledTimes(2)
    expect(vi.getTimerCount()).toBe(1)
    expect(screen.getByRole('timer')).toHaveTextContent('00:02')

    await rerender({ value: baseTime + 3000, interval: 500 })
    await nextTick()
    expect(setIntervalSpy).toHaveBeenCalledTimes(3)
    expect(setIntervalSpy).toHaveBeenLastCalledWith(expect.any(Function), 500)
    expect(vi.getTimerCount()).toBe(1)
    expect(screen.getByRole('timer')).toHaveTextContent('00:03')

    vi.setSystemTime(baseTime + 3000)
    await vi.advanceTimersByTimeAsync(500)
    await nextTick()
    vi.setSystemTime(baseTime + 6000)
    await vi.advanceTimersByTimeAsync(3000)
    await nextTick()
    expect(emitted().finish).toHaveLength(1)
    expect(vi.getTimerCount()).toBe(0)

    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('updates when now changes', async () => {
    const { rerender } = renderWithProps(Countdown, { value: baseTime + 5000, now: baseTime })
    await rerender({ value: baseTime + 5000, now: baseTime + 2000 })
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:03')
  })

  it('compares parsed timestamps instead of object identity', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(baseTime)

    const { emitted, rerender } = renderWithProps(Countdown, {
      value: baseTime + 2000,
      now: baseTime,
      interval: 1000
    })
    vi.advanceTimersByTime(2300)
    await nextTick()
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00')
    expect(emitted().finish).toHaveLength(1)

    await rerender({ value: new Date(baseTime + 2000), now: baseTime })
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00')
    await rerender({ value: new Date(baseTime + 2000), now: new Date(baseTime) })
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00')

    await rerender({ value: baseTime + 1000, now: baseTime })
    vi.advanceTimersByTime(3000)
    await nextTick()
    expect(screen.getByRole('timer')).toHaveTextContent('00:00:00')
    expect(emitted().finish).toHaveLength(1)
  })

  it('does not tick or finish when the target is already elapsed', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(baseTime)

    const { emitted, unmount } = renderWithProps(Countdown, {
      value: baseTime - 1000,
      now: baseTime,
      interval: 1000
    })

    vi.advanceTimersByTime(3000)
    await nextTick()
    expect(emitted().change).toBeUndefined()
    expect(emitted().finish).toBeUndefined()
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('announces an elapsed or disabled countdown once on mount', async () => {
    vi.useFakeTimers()
    renderWithProps(Countdown, { value: baseTime - 1000, now: baseTime, interval: 0 })
    await vi.advanceTimersByTimeAsync(16)
    expect(document.querySelector('[data-tiger-live-region]')?.textContent).toBe(
      'Countdown 00:00:00'
    )
  })

  describe('Edge Cases', () => {
    it('handles invalid value without crashing', () => {
      renderWithProps(Countdown, { value: 'invalid-date' })
      expect(screen.getByRole('timer')).toHaveTextContent('00:00:00')
    })
  })

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(baseTime)
      const { container } = render(Countdown, {
        props: { value: baseTime + 5000, now: baseTime }
      })
      vi.advanceTimersByTime(1000)
      await nextTick()
      vi.useRealTimers()
      await expectNoA11yViolations(container)
    })
  })
})
