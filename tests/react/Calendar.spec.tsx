/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { act, render, screen, fireEvent } from '@testing-library/react'
import React, { useState } from 'react'
import { Calendar } from '@expcat/tigercat-react/Calendar'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { toIsoDate, type CalendarEvent } from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { jaJP } from '@expcat/tigercat-core/locales/ja-JP'
import { arSA } from '@expcat/tigercat-core/locales/ar-SA'
import { expectNoA11yViolations } from '../utils/react'

const testDate = new Date(2024, 5, 15)
const now = new Date(2024, 5, 15)

function dayButton(iso: string): HTMLElement {
  const el = document.querySelector(`[data-date="${iso}"]`)
  if (!el) throw new Error(`missing ${iso}`)
  return el as HTMLElement
}

describe('Calendar', () => {
  it('paints the current month when value and now are omitted', async () => {
    render(<Calendar />)
    expect(await screen.findByRole('grid')).toBeInTheDocument()
    expect(document.querySelectorAll('[data-date]').length).toBeGreaterThan(20)
  })

  it('opens an empty panel for a newly selected date while the clock is unavailable', () => {
    vi.stubGlobal(
      'Date',
      new Proxy(Date, {
        construct(target, args, newTarget) {
          return Reflect.construct(target, args.length ? args : [NaN], newTarget)
        }
      })
    )
    try {
      const { container, rerender } = render(<Calendar value={null} />)
      expect(screen.queryByRole('grid')).not.toBeInTheDocument()

      rerender(<Calendar value="2024-06-20" />)
      expect(screen.getAllByRole('gridcell')).toHaveLength(42)
      expect(dayButton('2024-06-20')).toHaveAttribute('aria-selected', 'true')
      expect(container.querySelector('[aria-current="date"]')).toBeNull()

      rerender(<Calendar value="2024-06-20" now={now} />)
      expect(dayButton('2024-06-15')).toHaveAttribute('aria-current', 'date')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('renders the month title and weekday headers', () => {
    render(<Calendar value={testDate} now={now} />)
    expect(screen.getByText('June 2024')).toBeInTheDocument()
    expect(screen.getByText('Sun')).toBeInTheDocument()
    expect(screen.getByRole('grid')).toHaveAttribute('aria-labelledby')
  })

  it('keeps an uncontrolled selection after click', () => {
    render(<Calendar defaultValue={testDate} now={now} />)
    fireEvent.click(dayButton('2024-06-20'))
    expect(dayButton('2024-06-20')).toHaveAttribute('aria-selected', 'true')
  })

  it('follows a controlled value and checks only dates in the drawn panels', () => {
    const disabledDate = vi.fn((date: Date) => date.getDate() === 1)
    const visibleDates = () => screen.getAllByRole('gridcell').map((cell) => cell.dataset.date)
    const { rerender } = render(<Calendar value={testDate} now={now} disabledDate={disabledDate} />)
    expect(screen.getByText('June 2024')).toBeInTheDocument()
    const juneDates = visibleDates()
    rerender(<Calendar value={new Date(2024, 7, 20)} now={now} disabledDate={disabledDate} />)
    expect(screen.getByRole('button', { name: /August 2024/ })).toBeInTheDocument()
    expect(dayButton('2024-08-20')).toHaveAttribute('aria-selected', 'true')
    expect(dayButton('2024-08-01')).toBeDisabled()
    expect(new Set(disabledDate.mock.calls.map(([date]) => toIsoDate(date)))).toEqual(
      new Set([...juneDates, ...visibleDates()])
    )
  })

  it('does not reset the panel when the same day is passed as a new Date', () => {
    const { rerender } = render(<Calendar value={testDate} now={now} />)
    fireEvent.click(screen.getByLabelText('Next month'))
    expect(screen.getByRole('button', { name: /July 2024/ })).toBeInTheDocument()
    rerender(<Calendar value={new Date(2024, 5, 15)} now={now} />)
    expect(screen.getByRole('button', { name: /July 2024/ })).toBeInTheDocument()
  })

  it('navigates months and wraps the year', () => {
    render(<Calendar value={new Date(2024, 11, 1)} now={now} />)
    fireEvent.click(screen.getByLabelText('Next month'))
    expect(screen.getByRole('button', { name: /January 2025/ })).toBeInTheDocument()
  })

  it('emits onChange for an enabled day and ignores a disabled day', () => {
    const onChange = vi.fn()
    render(
      <Calendar
        value={testDate}
        now={now}
        disabledDate={(date) => date.getDate() === 20}
        onChange={onChange}
      />
    )
    fireEvent.click(dayButton('2024-06-20'))
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.click(dayButton('2024-06-21'))
    expect((onChange.mock.calls[0][0] as Date).getDate()).toBe(21)
  })

  it('clicks a padding day and jumps to that month', () => {
    const onChange = vi.fn()
    render(<Calendar value={testDate} now={now} onChange={onChange} />)
    fireEvent.click(dayButton('2024-07-01'))
    expect(screen.getByRole('button', { name: /July 2024/ })).toBeInTheDocument()
    expect((onChange.mock.calls[0][0] as Date).getMonth()).toBe(6)
  })

  it('year view click selects the 1st and switches to month mode when mode is uncontrolled', () => {
    const onChange = vi.fn()
    const onPanelChange = vi.fn()
    render(
      <Calendar
        defaultValue={testDate}
        now={now}
        onChange={onChange}
        onPanelChange={onPanelChange}
      />
    )
    fireEvent.click(screen.getByText('June 2024'))
    expect(screen.getByRole('button', { name: /^2024,/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('gridcell', { name: 'Mar' }))
    expect(onChange).toHaveBeenCalled()
    expect((onChange.mock.calls[0][0] as Date).getMonth()).toBe(2)
    expect(onPanelChange).toHaveBeenCalledWith(expect.any(Date), 'month')
    expect(screen.getByRole('button', { name: /March 2024/ })).toBeInTheDocument()
  })

  it('controlled year mode does not lie about the drawn panel', () => {
    const onPanelChange = vi.fn()
    render(<Calendar mode="year" value={testDate} now={now} onPanelChange={onPanelChange} />)
    fireEvent.click(screen.getByRole('gridcell', { name: 'Mar' }))
    expect(onPanelChange).toHaveBeenCalledWith(expect.any(Date), 'month')
    expect(screen.getByRole('button', { name: /^2024,/ })).toBeInTheDocument()
    expect(screen.getByRole('gridcell', { name: 'Mar' })).toBeInTheDocument()
  })

  it('moves year-view focus by a row with vertical arrows', () => {
    render(<Calendar mode="year" value={new Date(2024, 0, 1)} now={now} />)
    const january = screen.getByRole('gridcell', { name: 'Jan' })
    const april = screen.getByRole('gridcell', { name: 'Apr' })

    act(() => january.focus())
    fireEvent.keyDown(january, { key: 'ArrowDown' })
    expect(april).toHaveFocus()

    fireEvent.keyDown(april, { key: 'ArrowUp' })
    expect(january).toHaveFocus()
  })

  it('moves focus with arrows and skips disabled days', () => {
    render(
      <Calendar
        value={new Date(2024, 5, 14)}
        now={now}
        disabledDate={(date) => date.getDay() === 0 || date.getDay() === 6}
      />
    )
    const start = dayButton('2024-06-14')
    act(() => start.focus())
    fireEvent.keyDown(start, { key: 'ArrowRight' })
    expect(dayButton('2024-06-17')).toHaveFocus()
  })

  it('keeps focus on the paging button after a cross-month focus attempt fails', () => {
    const january = new Date(2026, 0, 5)
    const onPanelChange = vi.fn()
    const onChange = vi.fn()

    function Harness() {
      const [blocked, setBlocked] = useState(false)
      return (
        <Calendar
          value={january}
          now={january}
          weekStartsOn={0}
          disabledDate={(date) => blocked && toIsoDate(date) === '2026-02-05'}
          onChange={onChange}
          onPanelChange={(date, mode) => {
            setBlocked(date.getMonth() === 1)
            onPanelChange(date, mode)
          }}
        />
      )
    }

    render(<Harness />)
    const start = dayButton('2026-01-05')
    act(() => start.focus())
    fireEvent.keyDown(start, { key: 'PageDown' })
    expect(dayButton('2026-02-05')).toBeDisabled()
    expect(dayButton('2026-02-01')).toHaveAttribute('tabindex', '0')

    const previous = screen.getByLabelText('Previous month')
    act(() => previous.focus())
    fireEvent.click(previous)

    expect(previous).toHaveFocus()
    expect(dayButton('2026-02-05')).toBeEnabled()
    expect(dayButton('2026-02-05')).toHaveAttribute('tabindex', '0')
    expect(onPanelChange.mock.calls).toEqual([
      [new Date(2026, 1, 1), 'month'],
      [new Date(2026, 0, 1), 'month']
    ])
    expect(onChange).not.toHaveBeenCalled()
  })

  it('flips inline arrows in RTL', () => {
    render(
      <ConfigProvider locale={arSA}>
        <Calendar value={testDate} now={now} />
      </ConfigProvider>
    )
    const start = dayButton('2024-06-15')
    act(() => start.focus())
    fireEvent.keyDown(start, { key: 'ArrowRight' })
    expect(dayButton('2024-06-14')).toHaveFocus()
  })

  it('uses official locale objects for navigation copy and week start', () => {
    const { rerender } = render(
      <ConfigProvider locale={zhCN}>
        <Calendar value={testDate} now={now} />
      </ConfigProvider>
    )
    expect(screen.getByLabelText('下个月')).toBeInTheDocument()
    expect(screen.getByText('周一')).toBeInTheDocument()
    expect(dayButton('2024-06-15').textContent).toBe('15')
    expect(dayButton('2024-06-01').textContent).toBe('1')
    expect(dayButton('2024-06-15').getAttribute('aria-label')).toContain('2024年6月15日')

    rerender(
      <ConfigProvider locale={zhTW}>
        <Calendar value={testDate} now={now} />
      </ConfigProvider>
    )
    expect(screen.getByLabelText('下個月')).toBeInTheDocument()

    rerender(
      <ConfigProvider locale={jaJP}>
        <Calendar value={testDate} now={now} />
      </ConfigProvider>
    )
    expect(screen.getByLabelText('翌月')).toBeInTheDocument()
  })

  it('forwards ref and aria-label to the root', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(<Calendar ref={ref} value={testDate} now={now} aria-label="Team calendar" />)
    expect(ref.current).toHaveAttribute('aria-label', 'Team calendar')
    expect(ref.current).toHaveAttribute('data-tiger', 'calendar')
  })

  it('has no axe violations for month and year views with disabled dates', async () => {
    const { container, rerender } = render(
      <Calendar
        value={testDate}
        now={now}
        disabledDate={(date) => date.getDay() === 0}
        aria-label="June calendar"
      />
    )
    await expectNoA11yViolations(container)
    rerender(
      <Calendar
        mode="year"
        value={testDate}
        now={now}
        disabledDate={(date) => date.getMonth() === 2}
        aria-label="2024 calendar"
      />
    )
    await expectNoA11yViolations(container)
  })
})

describe('Calendar controlled follow', () => {
  it('lets a parent move the value to another month', () => {
    function Harness() {
      const [date, setDate] = useState(testDate)
      return (
        <div>
          <button type="button" onClick={() => setDate(new Date(2024, 7, 20))}>
            Jump
          </button>
          <Calendar value={date} now={now} onChange={setDate} />
        </div>
      )
    }
    render(<Harness />)
    fireEvent.click(screen.getByText('Jump'))
    expect(screen.getByRole('button', { name: /August 2024/ })).toBeInTheDocument()
  })
})

describe('Calendar date cells', () => {
  it('renders default event dots and includes the count in the aria-label', () => {
    render(
      <Calendar
        value={testDate}
        now={now}
        events={[{ title: 'Ship', date: '2024-06-15', color: '#2563eb' }]}
      />
    )
    const cell = dayButton('2024-06-15')
    expect(cell.getAttribute('aria-label') ?? '').toMatch(/1 events/)
    expect(cell.querySelectorAll('[aria-hidden="true"] span').length).toBeGreaterThan(0)
  })

  it('uses dateCellRender instead of default dots', () => {
    render(
      <Calendar
        value={testDate}
        now={now}
        events={[{ title: 'Ship', date: '2024-06-15' }]}
        dateCellRender={(_date, extra) => <span>{extra.events[0]?.title}</span>}
      />
    )
    const cell = dayButton('2024-06-15')
    expect(cell.querySelector('[aria-hidden="true"]')).toBeNull()
    expect(cell.parentElement).toHaveTextContent('Ship')
  })

  it('gives every week number in the month grid a row header role', () => {
    const { container } = render(<Calendar value={testDate} now={now} />)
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

  it('reads each event date once per render and isolates cell event arrays across updates', () => {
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
    const dateCellRender = (
      _date: Date,
      extra: {
        iso: string
        events: Array<{ title: string }>
        inCurrentMonth: boolean
      }
    ) => {
      seen.push({ iso: extra.iso, events: extra.events, inCurrentMonth: extra.inCurrentMonth })
      if (seen.length % 42 === 1) roundReads.push(dateReads)
      return null
    }
    const { rerender } = render(
      <Calendar
        value={new Date(2024, 5, 6)}
        now={now}
        events={events}
        dateCellRender={dateCellRender}
      />
    )
    const first = seen.find((s) => s.iso === '2024-06-10')
    expect(first?.events).toHaveLength(168)
    expect(first?.events[0]).toBe(events[0])
    expect(first?.inCurrentMonth).toBe(true)
    expect(new Set(seen.map((s) => s.events)).size).toBe(seen.length)
    first!.events.length = 0

    seen.length = 0
    roundReads.length = 0
    dateReads = 0
    rerender(
      <Calendar
        value={new Date(2024, 5, 7)}
        now={now}
        events={events}
        dateCellRender={dateCellRender}
      />
    )
    expect(roundReads.length).toBeGreaterThanOrEqual(2)
    expect(roundReads[0]).toBe(168)
    for (let i = 1; i < roundReads.length; i++) {
      expect(roundReads[i] - roundReads[i - 1]).toBe(168)
    }
    expect(seen.find((s) => s.iso === '2024-06-10')?.events).toHaveLength(168)
    expect(seen.find((s) => s.iso === '2024-06-11')?.events).toHaveLength(0)
  })

  it('skips invalid event dates, keeps input order and refreshes replaced event arrays', () => {
    const invalid = [
      { title: 'BadNull', date: null as unknown as string },
      { title: 'BadEmpty', date: '' },
      { title: 'BadNaN', date: new Date(NaN) },
      { title: 'BadString', date: 'not-a-date' }
    ]
    const initial = [
      { key: 'dup', title: 'First', date: '2024-06-15', color: '#111111' },
      { key: 'dup', title: 'Second', date: new Date(2024, 5, 15, 10), color: 'red' },
      { key: 'pad', title: 'PadDay', date: '2024-05-31' },
      ...invalid
    ]
    const extras: Record<string, { events: unknown[]; inCurrentMonth: boolean }> = {}
    const renderCell = (date: Date, extra: { events: unknown[]; inCurrentMonth: boolean }) => {
      extras[toIsoDate(date)] = extra
      return null
    }
    const { rerender } = render(<Calendar value={testDate} now={now} events={initial} />)
    const cell = dayButton('2024-06-15')
    expect(cell.getAttribute('aria-label')).toBe('Saturday, June 15, 2024, 2 events. First, Second')
    expect(cell.querySelectorAll('[aria-hidden="true"] span')).toHaveLength(2)

    rerender(<Calendar value={testDate} now={now} events={initial} dateCellRender={renderCell} />)
    expect(extras['2024-05-31']?.events).toHaveLength(1)
    expect(extras['2024-05-31']?.inCurrentMonth).toBe(false)
    expect(extras['2024-06-14']?.events).toHaveLength(0)

    rerender(
      <Calendar
        value={testDate}
        now={now}
        events={[{ title: 'Replaced', date: '2024-06-15' }]}
        dateCellRender={renderCell}
      />
    )
    expect(dayButton('2024-06-15').getAttribute('aria-label')).toBe(
      'Saturday, June 15, 2024, 1 events. Replaced'
    )
  })
})
