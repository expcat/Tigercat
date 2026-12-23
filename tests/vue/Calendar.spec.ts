/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/vue'
import { Calendar } from '@expcat/tigercat-vue/Calendar'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { toIsoDate, type CalendarEvent } from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { jaJP } from '@expcat/tigercat-core/locales/ja-JP'
import { expectNoA11yViolations } from '../utils'
import { h, toRaw } from 'vue'

const testDate = new Date(2024, 5, 15)
const now = new Date(2024, 5, 15)

function dayButton(iso: string): HTMLElement {
  const el = document.querySelector(`[data-date="${iso}"]`)
  if (!el) throw new Error(`missing ${iso}`)
  return el as HTMLElement
}

function renderCalendar(props: Record<string, unknown> = {}) {
  return render(Calendar, { props: { now, ...props } })
}

describe('Calendar', () => {
  it('takes a client clock snapshot on mount and when the controlled clock is withdrawn', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date(2024, 5, 15))
      const { container, rerender } = render(Calendar)
      expect(await screen.findAllByRole('gridcell')).toHaveLength(42)
      const today = () => container.querySelector('[aria-current="date"]')
      expect(today()).toBe(dayButton('2024-06-15'))

      const controlled = new Date(2024, 5, 16)
      await rerender({ now: controlled })
      expect(today()).toBe(dayButton('2024-06-16'))

      vi.setSystemTime(new Date(2024, 5, 17))
      await rerender({ now: undefined })
      expect(today()).toBe(dayButton('2024-06-17'))

      await rerender({ now: controlled })
      vi.setSystemTime(new Date(2024, 5, 18))
      await rerender({ now: new Date(NaN) })
      expect(today()).toBe(dayButton('2024-06-18'))

      await rerender({ now: controlled })
      expect(today()).toBe(dayButton('2024-06-16'))
    } finally {
      vi.useRealTimers()
    }
  })

  it('renders the month title and weekday headers', () => {
    renderCalendar({ modelValue: testDate })
    expect(screen.getByText('June 2024')).toBeInTheDocument()
    expect(screen.getByText('Sun')).toBeInTheDocument()
    expect(screen.getByRole('grid')).toHaveAttribute('aria-labelledby')
  })

  it('keeps an uncontrolled selection after click', async () => {
    renderCalendar({ defaultValue: testDate })
    await fireEvent.click(dayButton('2024-06-20'))
    expect(dayButton('2024-06-20')).toHaveAttribute('aria-selected', 'true')
  })

  it('follows a controlled value and checks only dates in the drawn panels', async () => {
    const disabledDate = vi.fn((date: Date) => date.getDate() === 1)
    const visibleDates = () => screen.getAllByRole('gridcell').map((cell) => cell.dataset.date)
    const { rerender } = renderCalendar({ modelValue: testDate, disabledDate })
    expect(screen.getByText('June 2024')).toBeInTheDocument()
    const juneDates = visibleDates()
    await rerender({ modelValue: new Date(2024, 7, 20), now, disabledDate })
    expect(screen.getByRole('button', { name: /August 2024/ })).toBeInTheDocument()
    expect(dayButton('2024-08-20')).toHaveAttribute('aria-selected', 'true')
    expect(dayButton('2024-08-01')).toBeDisabled()
    expect(new Set(disabledDate.mock.calls.map(([date]) => toIsoDate(date)))).toEqual(
      new Set([...juneDates, ...visibleDates()])
    )
  })

  it('navigates months and wraps the year', async () => {
    renderCalendar({ modelValue: new Date(2024, 11, 1) })
    await fireEvent.click(screen.getByLabelText('Next month'))
    expect(screen.getByRole('button', { name: /January 2025/ })).toBeInTheDocument()
  })

  it('emits update:modelValue for an enabled day and ignores a disabled day', async () => {
    const onUpdate = vi.fn()
    render(Calendar, {
      props: {
        modelValue: testDate,
        now,
        disabledDate: (date: Date) => date.getDate() === 20,
        'onUpdate:modelValue': onUpdate
      }
    })
    await fireEvent.click(dayButton('2024-06-20'))
    expect(onUpdate).not.toHaveBeenCalled()
    await fireEvent.click(dayButton('2024-06-21'))
    expect((onUpdate.mock.calls[0][0] as Date).getDate()).toBe(21)
  })

  it('clicks a padding day and jumps to that month', async () => {
    const onUpdate = vi.fn()
    render(Calendar, {
      props: { modelValue: testDate, now, 'onUpdate:modelValue': onUpdate }
    })
    await fireEvent.click(dayButton('2024-07-01'))
    expect(screen.getByRole('button', { name: /July 2024/ })).toBeInTheDocument()
    expect((onUpdate.mock.calls[0][0] as Date).getMonth()).toBe(6)
  })

  it('year view click selects the 1st and switches to month mode when mode is uncontrolled', async () => {
    const onUpdate = vi.fn()
    const onPanelChange = vi.fn()
    render(Calendar, {
      props: {
        defaultValue: testDate,
        now,
        'onUpdate:modelValue': onUpdate,
        onPanelChange
      }
    })
    await fireEvent.click(screen.getByText('June 2024'))
    expect(screen.getByRole('button', { name: /^2024,/ })).toBeInTheDocument()
    await fireEvent.click(screen.getByRole('gridcell', { name: 'Mar' }))
    expect((onUpdate.mock.calls[0][0] as Date).getMonth()).toBe(2)
    expect(onPanelChange).toHaveBeenCalledWith(expect.any(Date), 'month')
    expect(screen.getByRole('button', { name: /March 2024/ })).toBeInTheDocument()
  })

  it('moves year-view focus by a row with vertical arrows', async () => {
    renderCalendar({ mode: 'year', modelValue: new Date(2024, 0, 1) })
    const january = screen.getByRole('gridcell', { name: 'Jan' })
    const april = screen.getByRole('gridcell', { name: 'Apr' })

    january.focus()
    await fireEvent.keyDown(january, { key: 'ArrowDown' })
    expect(april).toHaveFocus()

    await fireEvent.keyDown(april, { key: 'ArrowUp' })
    expect(january).toHaveFocus()
  })

  it('moves focus with arrows and skips disabled days', async () => {
    renderCalendar({
      modelValue: new Date(2024, 5, 14),
      disabledDate: (date: Date) => date.getDay() === 0 || date.getDay() === 6
    })
    const start = dayButton('2024-06-14')
    start.focus()
    await fireEvent.keyDown(start, { key: 'ArrowRight' })
    expect(dayButton('2024-06-17')).toHaveFocus()
  })

  it('uses official locale objects for navigation copy and week start', () => {
    render({
      setup() {
        return () =>
          h(ConfigProvider, { locale: zhCN }, () => h(Calendar, { modelValue: testDate, now }))
      }
    })
    expect(screen.getByLabelText('下个月')).toBeInTheDocument()
    expect(screen.getByText('周一')).toBeInTheDocument()
    expect(dayButton('2024-06-15').textContent).toBe('15')
    expect(dayButton('2024-06-01').textContent).toBe('1')
    expect(dayButton('2024-06-15').getAttribute('aria-label')).toContain('2024年6月15日')
  })

  it('uses Traditional Chinese navigation copy from zhTW', () => {
    render({
      setup() {
        return () =>
          h(ConfigProvider, { locale: zhTW }, () => h(Calendar, { modelValue: testDate, now }))
      }
    })
    expect(screen.getByLabelText('下個月')).toBeInTheDocument()
  })

  it('uses Japanese navigation copy from jaJP', () => {
    render({
      setup() {
        return () =>
          h(ConfigProvider, { locale: jaJP }, () => h(Calendar, { modelValue: testDate, now }))
      }
    })
    expect(screen.getByLabelText('翌月')).toBeInTheDocument()
  })

  it('has no axe violations for a labelled month view with disabled dates', async () => {
    const { container } = render(Calendar, {
      props: {
        modelValue: testDate,
        now,
        disabledDate: (date: Date) => date.getDay() === 0,
        'aria-label': 'June calendar'
      }
    })
    await expectNoA11yViolations(container)
  })

  it('renders default event dots and includes the count in the aria-label', () => {
    renderCalendar({
      modelValue: testDate,
      events: [{ title: 'Ship', date: '2024-06-15', color: '#2563eb' }]
    })
    const cell = dayButton('2024-06-15')
    expect(cell.getAttribute('aria-label') ?? '').toMatch(/1 events/)
    expect(cell.querySelector('[aria-hidden="true"]')).not.toBeNull()
  })

  it('keeps a fullscreen month grid stable around week numbers and custom cells', () => {
    const { container } = render({
      setup() {
        return () =>
          h(ConfigProvider, { locale: zhCN }, () =>
            h(
              Calendar,
              {
                fullscreen: true,
                modelValue: testDate,
                now,
                events: [{ title: 'Ship', date: '2024-06-15' }]
              },
              {
                dateCell: () => '1'
              }
            )
          )
      }
    })
    expect(screen.getByRole('columnheader', { name: '周' })).toBeInTheDocument()
    expect(container.querySelector('[data-tiger="calendar"]')?.className).toContain('w-full')
    expect(container.querySelector('[data-tiger="calendar"]')?.className).not.toContain('w-72')
    const cell = dayButton('2024-06-15').parentElement
    expect(cell?.className).toContain('h-[4.5rem]')
    expect(cell?.className).toContain('overflow-hidden')
    expect(cell?.textContent).toContain('1')
    expect(cell?.textContent).toContain('Ship')
  })

  it('gives every week number in the month grid a row header role', () => {
    const { container } = renderCalendar({ modelValue: testDate })
    const grid = screen.getByRole('grid')
    expect(grid).toHaveAttribute('aria-colcount', '8')
    const rows = grid.querySelectorAll('[role="row"]')
    expect(rows).toHaveLength(7)
    for (const row of rows) {
      const cells = row.querySelectorAll(
        '[role="columnheader"], [role="rowheader"], [role="gridcell"]'
      )
      expect(cells).toHaveLength(8)
    }
    const weekNumbers = container.querySelectorAll('[data-week-number]')
    expect(weekNumbers).toHaveLength(6)
    for (const cell of weekNumbers) expect(cell).toHaveAttribute('role', 'rowheader')
  })

  it('uses the dateCell slot instead of default dots', () => {
    render(Calendar, {
      props: {
        modelValue: testDate,
        now,
        events: [{ title: 'Ship', date: '2024-06-15' }]
      },
      slots: {
        dateCell: ({ events }: { events: Array<{ title?: string }> }) => events[0]?.title ?? ''
      }
    })
    const cell = dayButton('2024-06-15')
    expect(cell.querySelector('[aria-hidden="true"]')).toBeNull()
    expect(cell.parentElement).toHaveTextContent('Ship')
  })

  it('reads each event date once per render and isolates slot arrays across updates', async () => {
    let dateReads = 0
    const events: CalendarEvent[] = Array.from({ length: 168 }, (_, i) => {
      const raw = i % 2 === 0 ? '2024-06-10' : new Date(2024, 5, 10, 9)
      const item: CalendarEvent = { title: 'E' + i, date: raw }
      Object.defineProperty(item, 'date', {
        enumerable: true,
        get() {
          dateReads++
          return raw
        }
      })
      return item
    })
    const seen: Array<{ iso: string; events: unknown[]; inCurrentMonth: boolean }> = []
    const roundReads: number[] = []
    const { rerender } = render(Calendar, {
      props: { modelValue: new Date(2024, 5, 6), now, events },
      slots: {
        dateCell: (slotProps: {
          date: Date
          events: unknown[]
          extra: { iso: string; events: unknown[]; inCurrentMonth: boolean }
        }) => {
          expect(slotProps.events).toBe(slotProps.extra.events)
          seen.push({
            iso: slotProps.extra.iso,
            events: slotProps.events,
            inCurrentMonth: slotProps.extra.inCurrentMonth
          })
          if (seen.length % 42 === 1) roundReads.push(dateReads)
          return null
        }
      }
    })
    const first = seen.find((s) => s.iso === '2024-06-10')
    expect(first?.events).toHaveLength(168)
    expect(toRaw(first?.events[0] as CalendarEvent)).toBe(events[0])
    expect(first?.inCurrentMonth).toBe(true)
    expect(new Set(seen.map((s) => s.events)).size).toBe(seen.length)
    first!.events.length = 0

    seen.length = 0
    roundReads.length = 0
    dateReads = 0
    await rerender({ modelValue: new Date(2024, 5, 7), now, events })
    expect(roundReads.length).toBeGreaterThanOrEqual(1)
    expect(roundReads[0]).toBe(168)
    expect(dateReads).toBe(roundReads.length * 168)
    for (let i = 1; i < roundReads.length; i++) {
      expect(roundReads[i] - roundReads[i - 1]).toBe(168)
    }
    expect(seen.find((s) => s.iso === '2024-06-10')?.events).toHaveLength(168)
    expect(seen.find((s) => s.iso === '2024-06-11')?.events).toHaveLength(0)
  })

  it('skips invalid event dates, keeps input order and refreshes replaced event arrays', async () => {
    const initial: CalendarEvent[] = [
      { key: 'dup', title: 'First', date: '2024-06-15', color: '#111111' },
      { key: 'dup', title: 'Second', date: new Date(2024, 5, 15, 10), color: 'red' },
      { key: 'pad', title: 'PadDay', date: '2024-05-31' },
      { title: 'BadNull', date: null as unknown as string },
      { title: 'BadEmpty', date: '' },
      { title: 'BadNaN', date: new Date(NaN) },
      { title: 'BadString', date: 'not-a-date' }
    ]
    const extras: Record<string, { events: unknown[]; inCurrentMonth: boolean }> = {}
    const slots = {
      dateCell: (arg: { date: Date; extra: { events: unknown[]; inCurrentMonth: boolean } }) => {
        extras[toIsoDate(arg.date)] = arg.extra
        return null
      }
    }
    const dotsView = render(Calendar, { props: { modelValue: testDate, now, events: initial } })
    let cell = dayButton('2024-06-15')
    expect(cell.getAttribute('aria-label')).toBe('Saturday, June 15, 2024, 2 events. First, Second')
    expect(cell.querySelectorAll('[aria-hidden="true"] span')).toHaveLength(2)
    dotsView.unmount()

    const { rerender } = render(Calendar, {
      props: { modelValue: testDate, now, events: initial },
      slots
    })
    cell = dayButton('2024-06-15')
    expect(cell.getAttribute('aria-label')).toBe('Saturday, June 15, 2024, 2 events. First, Second')
    expect(extras['2024-05-31']?.events).toHaveLength(1)
    expect(extras['2024-05-31']?.inCurrentMonth).toBe(false)
    expect(extras['2024-06-14']?.events).toHaveLength(0)

    await rerender({
      modelValue: testDate,
      now,
      events: [{ title: 'Replaced', date: '2024-06-15' }]
    })
    expect(dayButton('2024-06-15').getAttribute('aria-label')).toBe(
      'Saturday, June 15, 2024, 1 events. Replaced'
    )
  })
})
