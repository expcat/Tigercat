import { describe, expect, it, vi } from 'vitest'
import {
  clampGanttDragDeltaX,
  computeGanttLayout,
  ganttDateValuesEqual,
  getGanttTaskAriaLabel,
  moveGanttTaskByPx,
  normalizeGanttDate
} from '@expcat/tigercat-core'
import type { GanttTask } from '@expcat/tigercat-core'

const DAY_MS = 24 * 60 * 60 * 1000

const tasks: GanttTask[] = [
  {
    id: 'design',
    label: 'Design',
    start: '2026-01-01',
    end: '2026-01-05',
    progress: 50,
    color: '#2563eb'
  },
  {
    id: 'build',
    label: 'Build',
    start: '2026-01-05',
    end: '2026-01-12',
    progress: 120,
    dependencies: ['design']
  }
]

describe('gantt-utils', () => {
  it('normalizes supported date values', () => {
    expect(normalizeGanttDate('2026-01-01')).toBe(new Date(2026, 0, 1).getTime())
    expect(normalizeGanttDate(new Date('2026-01-02'))).toBe(new Date('2026-01-02').getTime())
  })

  it('computes task bars within the timeline area', () => {
    const layout = computeGanttLayout(tasks, {
      width: 700,
      taskLabelWidth: 100,
      rowHeight: 40,
      barHeight: 20,
      timelineHeight: 30
    })

    expect(layout.timelineWidth).toBe(600)
    expect(layout.height).toBe(110)
    expect(layout.tasks[0].x).toBe(100)
    expect(layout.tasks[0].y).toBe(40)
    expect(layout.tasks[0].width).toBeGreaterThan(layout.tasks[1].width / 3)
    expect(layout.tasks[1].x).toBeGreaterThan(layout.tasks[0].x)
    // YYYY-MM-DD end is inclusive: 01-01 to 01-05 covers 5 days.
    expect(layout.tasks[0].endMs - layout.tasks[0].startMs).toBe(5 * DAY_MS)
  })

  it('clamps progress width to the rendered bar', () => {
    const layout = computeGanttLayout(tasks, { width: 700, taskLabelWidth: 100 })

    expect(layout.tasks[0].progressWidth).toBe(layout.tasks[0].width / 2)
    expect(layout.tasks[1].progressWidth).toBe(layout.tasks[1].width)
  })

  it('includes the whole maxDate calendar day in the timeline', () => {
    const layout = computeGanttLayout(
      [tasks[0], { id: 'last', label: 'Last day', start: '2026-01-05', end: '2026-01-05' }],
      { minDate: '2026-01-01', maxDate: '2026-01-05', minBarWidth: 0 }
    )

    expect(layout.maxMs).toBe(normalizeGanttDate('2026-01-06'))
    expect(layout.tasks[1].dateEndX).toBeGreaterThan(layout.tasks[1].x)
    expect(layout.tasks[1].width).toBeGreaterThan(0)
  })

  it('creates dependency links from prerequisite tasks to dependents', () => {
    const layout = computeGanttLayout(tasks, { width: 700, taskLabelWidth: 100 })

    expect(layout.dependencies).toHaveLength(1)
    expect(layout.dependencies[0].sourceId).toBe('design')
    expect(layout.dependencies[0].targetId).toBe('build')
  })

  it('builds stable dependency paths', () => {
    const { dependencies } = computeGanttLayout(
      [
        { id: 'a', label: 'A', start: 0, end: 20 },
        { id: 'b', label: 'B', start: 100, end: 120, dependencies: ['a'] }
      ],
      { width: 220, taskLabelWidth: 100, timelineHeight: 10, rowHeight: 40 }
    )
    expect(dependencies[0].path).toBe('M 120 30 L 160 30 L 160 70 L 200 70')
  })

  it('creates timeline ticks for the selected scale', () => {
    const { ticks } = computeGanttLayout(tasks, {
      minDate: '2026-01-01',
      maxDate: '2026-03-15',
      width: 700,
      taskLabelWidth: 100,
      scale: 'month'
    })

    expect(ticks.map((tick) => tick.label)).toEqual(['2026-01', '2026-02', '2026-03'])
  })

  it('returns empty task layout for empty data', () => {
    const layout = computeGanttLayout([], {
      width: 500,
      taskLabelWidth: 100,
      minDate: '2026-01-01',
      maxDate: '2026-01-02'
    })

    expect(layout.tasks).toEqual([])
    expect(layout.dependencies).toEqual([])
    expect(layout.timelineWidth).toBe(400)
  })

  it('formats accessible task labels', () => {
    expect(getGanttTaskAriaLabel(tasks[0])).toBe('Design, 2026-01-01 – 2026-01-05, 50%')
    const { ticks } = computeGanttLayout(
      [{ ...tasks[0], start: '2026-02-03', end: '2026-02-03' }],
      { scale: 'day' }
    )
    expect(ticks[0].label).toBe('2026-02-03')
  })

  it('skips invalid dates instead of painting a bar at now', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const layout = computeGanttLayout(
      [{ id: 'bad', label: 'Bad', start: 'bad-date', end: Number.POSITIVE_INFINITY, progress: 30 }],
      { width: 400, taskLabelWidth: 100, minDate: '2026-01-01', maxDate: '2026-01-10' }
    )

    expect(layout.tasks).toEqual([])
    expect(layout.ticks).toEqual([])
    warn.mockRestore()
  })

  it('keeps visual rows contiguous when duplicate ids are skipped', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      const minDate = '2026-01-01'
      const maxDate = '2026-02-10'
      const options = { width: 760, minDate, maxDate, colors: ['#111111', '#222222', '#333333'] }
      const first = { id: 1, label: 'First', start: '2026-01-01', end: '2026-01-05' }
      const last = {
        id: 'b',
        label: 'B',
        start: '2026-01-04',
        end: '2026-01-08',
        dependencies: [1]
      }
      const layout = computeGanttLayout(
        [
          first,
          { id: '1', label: 'Duplicate', start: '2026-01-02', end: '2026-01-20' },
          last,
          { id: 'bad', label: 'Bad', start: 'invalid', end: maxDate },
          { id: 'b', label: 'Tail duplicate', start: '2026-01-05', end: '2026-01-09' }
        ],
        options
      )
      const withoutDuplicates = computeGanttLayout([first, last], options)

      expect(layout.tasks.map((task) => task.id)).toEqual([1, 'b'])
      expect(layout.tasks.map((task) => task.index)).toEqual([0, 1])
      expect(layout.tasks.map((task) => task.y)).toEqual([47, 87])
      expect(layout.tasks.map((task) => task.y + task.height / 2 + 4)).toEqual([60, 100])
      expect(layout.tasks.map((task) => task.color)).toEqual(['#111111', '#222222'])
      expect(layout.height).toBe(116)
      expect(layout.tasks).toEqual(withoutDuplicates.tasks)
      expect(layout.dependencies).toEqual(withoutDuplicates.dependencies)
      expect(layout.dependencies[0]).toMatchObject({ sourceId: 1, sourceY: 56, targetY: 96 })

      const inferredDomain = computeGanttLayout(
        [first, { id: '1', label: 'Duplicate', start: '2026-01-02', end: '2026-02-10' }, last],
        { width: 760 }
      )
      expect(inferredDomain.maxMs).toBe(normalizeGanttDate('2026-02-11'))
    } finally {
      warn.mockRestore()
    }
  })

  it('infers time range for large task sets without exceeding call argument limits', () => {
    const makeBulkTasks = (count: number): GanttTask[] => {
      const largeTasks: GanttTask[] = new Array(count)
      for (let i = 0; i < count; i++) {
        const start = new Date(2026, 1, 1 + (i % 250))
        const end = new Date(start.getTime() + 3 * DAY_MS)
        largeTasks[i] = {
          id: 'bulk-' + i,
          label: 'Bulk ' + i,
          start: start.getTime(),
          end: end.getTime()
        }
      }
      return largeTasks
    }

    const layout = computeGanttLayout(makeBulkTasks(200000), { width: 1200, scale: 'month' })
    expect(layout.tasks).toHaveLength(200000)

    // Vitest's threads pool uses a larger stack than Node's main thread, where
    // 200,000 spread arguments already overflow. Probe this thread's limit so
    // the same test also fails before the fix under both runners.
    const canSpread = (size: number): boolean => {
      try {
        Math.min(...new Array(size).fill(0))
        return true
      } catch {
        return false
      }
    }
    let lo = 0
    let hi = 200000
    while (canSpread(hi) && hi < 10000000) {
      lo = hi
      hi *= 2
    }
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2)
      if (canSpread(mid)) lo = mid
      else hi = mid - 1
    }
    const aboveLimit = lo + 10000
    const overflowTasks = makeBulkTasks(aboveLimit)
    const minStart = new Date(1960, 4, 12).getTime()
    const maxEnd = new Date(2026, 11, 28).getTime()
    overflowTasks[Math.floor((aboveLimit * 3) / 4)] = {
      id: 'bulk-min',
      label: 'Min',
      start: minStart,
      end: minStart + 5 * DAY_MS
    }
    overflowTasks[aboveLimit - 1] = {
      id: 'bulk-max',
      label: 'Max',
      start: maxEnd - 8 * DAY_MS,
      end: maxEnd
    }

    const overflowLayout = computeGanttLayout(overflowTasks, { width: 1200, scale: 'month' })
    expect(overflowLayout.tasks).toHaveLength(aboveLimit)
    expect(overflowLayout.minMs).toBe(minStart)
    expect(overflowLayout.maxMs).toBe(maxEnd)

    const preEpoch = computeGanttLayout(
      [
        { id: 'p1', label: 'P1', start: '1965-06-10', end: '1965-06-15' },
        { id: 'p2', label: 'P2', start: '1960-01-02', end: '1960-01-03' }
      ],
      { width: 600, scale: 'month' }
    )
    expect(preEpoch.minMs).toBe(normalizeGanttDate('1960-01-02'))
    expect(preEpoch.minMs).toBeLessThan(0)
    expect(preEpoch.maxMs).toBe(normalizeGanttDate('1965-06-16'))
    expect(preEpoch.maxMs).toBeLessThan(0)
  }, 10000)

  // Ten pixels per day for the January drag cases.
  const range = {
    minMs: normalizeGanttDate('2026-01-01'),
    maxMs: normalizeGanttDate('2026-01-31'),
    timelineWidth: 300
  }

  it('maps pixel deltas to the timeline range and ignores invalid moves', () => {
    expect(moveGanttTaskByPx(tasks[0], 10, { ...range, timelineWidth: 50 }).start).toBe(
      '2026-01-07'
    )
    expect(moveGanttTaskByPx(tasks[0], 10, { ...range, timelineWidth: 0 })).toEqual(tasks[0])
    expect(moveGanttTaskByPx(tasks[0], 10, { ...range, maxMs: range.minMs })).toEqual(tasks[0])
    expect(moveGanttTaskByPx(tasks[0], Number.NaN, range)).toEqual(tasks[0])
  })

  it('shifts YYYY-MM-DD tasks by whole local days and keeps duration', () => {
    const next = moveGanttTaskByPx(tasks[0], 10, range)
    expect(next.start).toBe('2026-01-02')
    expect(next.end).toBe('2026-01-06')
    expect(next.id).toBe('design')
    expect(next.progress).toBe(50)
    expect(next.color).toBe('#2563eb')
  })

  it('preserves Date and number value kinds when shifting', () => {
    const startDate = new Date(2026, 0, 1, 9, 30)
    const endDate = new Date(2026, 0, 5, 9, 30)
    const fromDate = moveGanttTaskByPx(
      { id: 'dated', label: 'Dated', start: startDate, end: endDate },
      10,
      range
    )
    expect(fromDate.start).toBeInstanceOf(Date)
    expect((fromDate.start as Date).getDate()).toBe(2)
    expect((fromDate.start as Date).getHours()).toBe(9)
    expect((fromDate.end as Date).getDate()).toBe(6)

    const startMs = new Date(2026, 0, 1).getTime()
    const endMs = new Date(2026, 0, 5).getTime()
    const fromNumber = moveGanttTaskByPx(
      { id: 'ms', label: 'Ms', start: startMs, end: endMs },
      10,
      range
    )
    expect(typeof fromNumber.start).toBe('number')
    expect(fromNumber.start).toBe(new Date(2026, 0, 2).getTime())
    expect(fromNumber.end).toBe(new Date(2026, 0, 6).getTime())
  })

  it('clamps moved windows without shrinking duration', () => {
    const task: GanttTask = {
      id: 'design',
      label: 'Design',
      start: '2026-01-01',
      end: '2026-01-05'
    }
    const left = moveGanttTaskByPx(task, -100, range)
    expect(left.start).toBe('2026-01-01')
    expect(left.end).toBe('2026-01-05')

    const right = moveGanttTaskByPx(task, 400, range)
    expect(right.start).toBe('2026-01-27')
    expect(right.end).toBe('2026-01-31')

    const long: GanttTask = {
      id: 'long',
      label: 'Long',
      start: '2026-01-01',
      end: '2026-03-01'
    }
    const pinned = moveGanttTaskByPx(long, 100, range)
    expect(pinned.start).toBe('2026-01-01')
    expect(normalizeGanttDate(pinned.end) - normalizeGanttDate(pinned.start)).toBe(
      normalizeGanttDate(long.end) - normalizeGanttDate(long.start)
    )
  })

  it('snaps zero and sub-day deltas to the same calendar day', () => {
    const next = moveGanttTaskByPx(tasks[0], 4, range)
    expect(next.start).toBe('2026-01-01')
    expect(next.end).toBe('2026-01-05')

    const layout = computeGanttLayout([tasks[0]], {
      width: 712,
      taskLabelWidth: 140,
      minDate: '2026-01-01',
      maxDate: '2026-01-31'
    })
    const moved = moveGanttTaskByPx(tasks[0], 4, layout)
    expect(moved.start).toBe('2026-01-01')
    expect(moved.end).toBe('2026-01-05')
  })

  it('recognizes matching base dates and changes to either task date', () => {
    const { start, end } = tasks[0]
    expect(ganttDateValuesEqual(start, new Date(2026, 0, 1))).toBe(true)
    expect(ganttDateValuesEqual(end, normalizeGanttDate('2026-01-05'))).toBe(true)
    expect(ganttDateValuesEqual(start, '2026-01-08')).toBe(false)
    expect(ganttDateValuesEqual(end, '2026-01-12')).toBe(false)
  })

  it('keeps narrow-width task geometry non-negative and aligned in LTR and RTL', () => {
    const narrowTasks: GanttTask[] = [
      { id: 'p0', label: 'P0', start: '2026-01-01', end: '2026-01-05', progress: 0 },
      {
        id: 'p50',
        label: 'P50',
        start: '2026-01-04',
        end: '2026-01-12',
        progress: 50,
        dependencies: ['p0']
      },
      {
        id: 'p100',
        label: 'P100',
        start: '2025-12-25',
        end: '2026-01-20',
        progress: 100,
        dependencies: ['p50']
      },
      { id: 'short', label: 'Short', start: '2026-01-08', end: '2026-01-08', progress: 50 }
    ]

    for (const width of [60, 120, 140, 141, 170]) {
      for (const direction of ['ltr', 'rtl'] as const) {
        for (const minBarWidth of [undefined, 8]) {
          for (const taskLabelWidth of [140, 200]) {
            const layout = computeGanttLayout(narrowTasks, {
              width,
              direction,
              minBarWidth,
              taskLabelWidth,
              today: '2026-01-09'
            })
            const rightLimit = Math.max(layout.timelineX, width)
            const axisEnd = layout.timelineX + layout.timelineWidth
            const numbers = [
              layout.width,
              layout.height,
              layout.timelineWidth,
              layout.timelineX,
              layout.labelX,
              layout.labelWidth,
              layout.minMs,
              layout.maxMs,
              layout.todayX
            ]

            expect(layout.timelineWidth).toBe(Math.max(0, width - taskLabelWidth))
            expect(numbers.every((value) => value === null || Number.isFinite(value))).toBe(true)
            if (layout.timelineWidth === 0) {
              expect(layout.todayX === null || layout.todayX === layout.timelineX).toBe(true)
            }
            expect(layout.tasks.length).toBe(narrowTasks.length)
            expect(
              layout.ticks.every((tick) => Number.isFinite(tick.x) && tick.x >= layout.timelineX)
            ).toBe(true)

            for (const bar of layout.tasks) {
              expect(Number.isFinite(bar.x) && Number.isFinite(bar.dateEndX)).toBe(true)
              expect(bar.width).toBeGreaterThanOrEqual(0)
              expect(bar.progressWidth).toBeGreaterThanOrEqual(0)
              expect(bar.progressWidth).toBeLessThanOrEqual(bar.width)
              expect(bar.x).toBeGreaterThanOrEqual(layout.timelineX)
              expect(bar.x).toBeLessThanOrEqual(axisEnd)
              expect(bar.dateEndX).toBeGreaterThanOrEqual(bar.x)
              expect(bar.dateEndX).toBeLessThanOrEqual(axisEnd)
              expect(bar.x + bar.width).toBeLessThanOrEqual(rightLimit)
              expect(bar.dateEndX).toBeLessThanOrEqual(rightLimit)

              if (direction === 'ltr' && width <= layout.timelineX) {
                expect(bar.x).toBe(layout.timelineX)
                expect(bar.width).toBe(0)
                expect(bar.progressWidth).toBe(0)
                expect(bar.dateEndX).toBe(layout.timelineX)
              }
            }
          }
        }
      }
    }
  })

  it('keeps normal-width 760 layout geometry identical to the base snapshot', () => {
    const normalTasks: GanttTask[] = [
      { id: 'a', label: 'Alpha', start: '2026-01-01', end: '2026-01-06', progress: 0 },
      {
        id: 'b',
        label: 'Beta',
        start: '2026-01-04',
        end: '2026-01-11',
        progress: 50,
        dependencies: ['a']
      },
      {
        id: 'c',
        label: 'Gamma',
        start: '2026-01-10',
        end: '2026-01-15',
        progress: 100,
        dependencies: ['b']
      }
    ]
    const snapshot = (layout: ReturnType<typeof computeGanttLayout>) => ({
      width: layout.width,
      height: layout.height,
      timelineWidth: layout.timelineWidth,
      timelineX: layout.timelineX,
      labelX: layout.labelX,
      labelWidth: layout.labelWidth,
      todayX: layout.todayX,
      bars: layout.tasks.map((task) => [
        task.x,
        task.y,
        task.width,
        task.progressWidth,
        task.dateEndX
      ]),
      deps: layout.dependencies.map((dep) => [dep.sourceX, dep.sourceY, dep.targetX, dep.targetY]),
      ticks: layout.ticks.map((tick) => [tick.x, tick.label])
    })

    expect(
      snapshot(
        computeGanttLayout(normalTasks, {
          width: 760,
          minDate: '2026-01-01',
          maxDate: '2026-01-15',
          today: '2026-01-08'
        })
      )
    ).toEqual({
      width: 760,
      height: 156,
      timelineWidth: 620,
      timelineX: 140,
      labelX: 0,
      labelWidth: 140,
      todayX: 429.3333333333333,
      bars: [
        [140, 47, 248, 0, 388],
        [264, 87, 330.66666666666663, 165.33333333333331, 594.6666666666666],
        [512, 127, 248, 248, 760]
      ],
      deps: [
        [388, 56, 264, 96],
        [594.6666666666666, 96, 512, 136]
      ],
      ticks: [
        [264, '2026-01-04'],
        [553.3333333333333, '2026-01-11']
      ]
    })

    expect(
      snapshot(
        computeGanttLayout(normalTasks, {
          width: 760,
          direction: 'rtl',
          minDate: '2026-01-01',
          maxDate: '2026-01-15',
          today: '2026-01-08'
        })
      )
    ).toEqual({
      width: 760,
      height: 156,
      timelineWidth: 620,
      timelineX: 0,
      labelX: 620,
      labelWidth: 140,
      todayX: 289.3333333333333,
      bars: [
        [0, 47, 248, 0, 248],
        [124, 87, 330.66666666666663, 165.33333333333331, 454.66666666666663],
        [372, 127, 248, 248, 620]
      ],
      deps: [
        [248, 56, 124, 96],
        [454.66666666666663, 96, 372, 136]
      ],
      ticks: [
        [124, '2026-01-04'],
        [413.3333333333333, '2026-01-11']
      ]
    })
  })

  it('keeps RTL task bars inside timelineX + timelineWidth in zero and narrow timelines', () => {
    const rtlTasks: GanttTask[] = [
      { id: 'early', label: 'Early', start: '2026-01-01', end: '2026-01-05', progress: 50 },
      { id: 'mid', label: 'Mid', start: '2026-01-08', end: '2026-01-12', progress: 25 },
      { id: 'end', label: 'End', start: '2026-01-20', end: '2026-01-20', progress: 100 }
    ]

    const zeroTimeline = computeGanttLayout(rtlTasks, {
      width: 100,
      taskLabelWidth: 140,
      direction: 'rtl',
      minDate: '2026-01-01',
      maxDate: '2026-01-20'
    })
    expect(zeroTimeline.timelineX).toBe(0)
    expect(zeroTimeline.timelineWidth).toBe(0)
    expect(zeroTimeline.tasks).toHaveLength(3)
    for (const bar of zeroTimeline.tasks) {
      expect(bar.x).toBe(0)
      expect(bar.width).toBe(0)
      expect(bar.progressWidth).toBe(0)
    }

    const narrowTimeline = computeGanttLayout(rtlTasks, {
      width: 152,
      taskLabelWidth: 140,
      direction: 'rtl',
      minDate: '2026-01-01',
      maxDate: '2026-01-20'
    })
    expect(narrowTimeline.timelineWidth).toBe(12)
    for (const bar of narrowTimeline.tasks) {
      expect(bar.x).toBeGreaterThanOrEqual(narrowTimeline.timelineX)
      expect(bar.x + bar.width).toBeLessThanOrEqual(
        narrowTimeline.timelineX + narrowTimeline.timelineWidth + 1e-9
      )
      expect(bar.progressWidth).toBeGreaterThanOrEqual(0)
      expect(bar.progressWidth).toBeLessThanOrEqual(bar.width)
    }
    const lastBar = narrowTimeline.tasks[2]
    expect(lastBar.x + lastBar.width).toBeCloseTo(12, 10)
  })

  it('clamps drag deltaX against RTL timeline bounds while keeping LTR default unchanged', () => {
    const ltrCases: Array<[number, number, number, number, number]> = [
      [-500, 200, 60, 140, 600],
      [500, 200, 60, 140, 600],
      [25, 200, 60, 140, 600],
      [0, 50, 200, 140, 180],
      [Number.NaN, 200, 60, 140, 600]
    ]
    for (const args of ltrCases) {
      const implicit = clampGanttDragDeltaX(...args)
      expect(clampGanttDragDeltaX(...args, 'ltr')).toBe(implicit)
    }
    expect(clampGanttDragDeltaX(-500, 200, 60, 140, 600)).toBe(-60)
    expect(clampGanttDragDeltaX(500, 200, 60, 140, 600)).toBe(340)

    // layoutWidth = 152, taskLabelWidth = 140 -> RTL timeline is [0, 12]
    expect(clampGanttDragDeltaX(-100, 2, 6, 140, 152, 'rtl')).toBe(-2)
    expect(clampGanttDragDeltaX(100, 2, 6, 140, 152, 'rtl')).toBe(4)
    expect(clampGanttDragDeltaX(3, 2, 6, 140, 152, 'rtl')).toBe(3)

    // timelineWidth = 0: bar bounds collapse to 0 and inverted deltas return 0
    expect(clampGanttDragDeltaX(-50, 0, 0, 140, 100, 'rtl')).toBe(0)
    expect(clampGanttDragDeltaX(50, 0, 6, 140, 100, 'rtl')).toBe(0)
  })
})
