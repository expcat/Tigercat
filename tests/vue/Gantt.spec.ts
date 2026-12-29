/**
 * @vitest-environment happy-dom
 */

import { fireEvent, render, waitFor } from '@testing-library/vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, reactive } from 'vue'
import { Gantt } from '@expcat/tigercat-vue/Gantt'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import {
  computeGanttLayout,
  ganttProgressClasses,
  normalizeChartPadding,
  type GanttTask
} from '@expcat/tigercat-core'
import { MockResizeObserver } from '../utils/mock-observers'
import { installFrameScheduler } from '../utils/frame-scheduler'
import { expectNoA11yViolationsIsolated } from '../utils'

const data: GanttTask[] = [
  { id: 'design', label: 'Design', start: '2026-01-01', end: '2026-01-05', progress: 40 },
  {
    id: 'build',
    label: 'Build',
    start: '2026-01-05',
    end: '2026-01-12',
    progress: 70,
    dependencies: ['design']
  }
]

describe('Gantt', () => {
  it.each([undefined, false, true])(
    'passes responsive=%s to the shell and canvas',
    (responsive) => {
      const { container } = render(Gantt, { props: { data, responsive } })
      const shell = container.firstElementChild
      const canvasHost = container.querySelector('svg')?.parentElement
      expect(shell?.classList.contains('w-full')).toBe(responsive === true)
      expect(canvasHost?.classList.contains('h-full')).toBe(responsive === true)
    }
  )

  it('clips task labels that exceed the label column', () => {
    const tasks: GanttTask[] = [
      {
        id: 'long',
        label: 'A very long task name that overflows the label column',
        start: '2026-01-01',
        end: '2026-01-05'
      }
    ]
    const taskLabelWidth = 36
    const width = 760
    const { container } = render(Gantt, { props: { data: tasks, taskLabelWidth, width } })
    const textNode = container.querySelector('[data-gantt-tasks] text')
    const rect = container.querySelector('clipPath rect')
    const padding = normalizeChartPadding(24)
    const layout = computeGanttLayout(tasks, {
      width: Math.max(0, width - padding.left - padding.right),
      rowHeight: 40,
      barHeight: 18,
      taskLabelWidth,
      timelineHeight: 36,
      minBarWidth: 6,
      scale: 'week'
    })
    const clipId = rect?.parentElement?.getAttribute('id')
    expect(textNode?.getAttribute('clip-path')).toBe('url(#' + clipId + ')')
    expect(rect).toHaveAttribute('x', String(layout.labelX))
    expect(rect).toHaveAttribute('y', '0')
    expect(rect).toHaveAttribute('width', String(layout.labelWidth))
    expect(rect).toHaveAttribute('height', String(layout.height))
  })

  it('moves the task tab stop with arrow keys', async () => {
    const { container } = render(Gantt, { props: { data, selectable: true } })
    const [first, second] = container.querySelectorAll<SVGElement>('[data-gantt-task-id]')
    expect(first).toHaveAttribute('tabindex', '0')
    expect(second).toHaveAttribute('tabindex', '-1')
    first.focus()
    await fireEvent.keyDown(first, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(second)
    expect(first).toHaveAttribute('tabindex', '-1')
    expect(second).toHaveAttribute('tabindex', '0')
  })

  it('renders svg tasks, rows and dependencies', () => {
    const { container } = render(Gantt, { props: { data } })

    expect(container.querySelector('svg')).toBeInTheDocument()
    expect(container.querySelectorAll('[data-gantt-tasks="true"] > g')).toHaveLength(2)
    expect(container.querySelectorAll('[data-gantt-rows="true"] rect')).toHaveLength(2)
    expect(container.querySelectorAll('[data-gantt-dependencies="true"] path')).toHaveLength(1)
  })

  it('renders title, desc and task labels', () => {
    const { container, getByText } = render(Gantt, {
      props: { data, title: 'Plan', desc: 'Release plan' }
    })

    expect(container.querySelector('title')?.textContent).toBe('Plan')
    expect(container.querySelector('desc')?.textContent).toBe('Release plan')
    expect(getByText('Design')).toBeInTheDocument()
  })

  it('selects tasks when selectable', async () => {
    const { getByRole, emitted } = render(Gantt, { props: { data, selectable: true } })

    await fireEvent.click(getByRole('button', { name: 'Design, 2026-01-01 to 2026-01-05, 40%' }))

    expect(emitted()['update:selectedId']).toEqual([['design']])
    expect(emitted()['task-click']).toEqual([[data[0]]])
  })

  it('emits hover events when hoverable', async () => {
    const { getByRole, emitted } = render(Gantt, { props: { data, hoverable: true } })

    await fireEvent.mouseEnter(
      getByRole('button', { name: 'Build, 2026-01-05 to 2026-01-12, 70%' })
    )
    await fireEvent.mouseLeave(
      getByRole('button', { name: 'Build, 2026-01-05 to 2026-01-12, 70%' })
    )

    expect(emitted()['task-hover']).toEqual([[data[1]], [null]])
  })

  it('supports keyboard selection', async () => {
    const { getByRole, emitted } = render(Gantt, { props: { data, selectable: true } })

    await fireEvent.keyDown(getByRole('button', { name: 'Build, 2026-01-05 to 2026-01-12, 70%' }), {
      key: 'Enter'
    })

    expect(emitted()['update:selectedId']).toEqual([['build']])
  })

  it('lays out deduplicated tasks in contiguous rows with original id callbacks', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      const duplicateData: GanttTask[] = [
        { id: 1, label: 'First', start: '2026-01-01', end: '2026-01-05' },
        { id: '1', label: 'Duplicate', start: '2026-01-02', end: '2026-01-06' },
        { id: 'b', label: 'B', start: '2026-01-04', end: '2026-01-08' }
      ]
      const { container, getByRole, emitted } = render(Gantt, {
        props: {
          data: duplicateData,
          padding: 0,
          minDate: '2026-01-01',
          maxDate: '2026-02-10',
          selectable: true
        }
      })

      const bars = container.querySelectorAll<SVGElement>('[data-gantt-task-index]')
      expect(bars).toHaveLength(2)
      expect([...bars].map((bar) => bar.getAttribute('data-gantt-task-index'))).toEqual(['0', '1'])
      expect(container.querySelector('clipPath rect')).toHaveAttribute('height', '116')
      expect(
        [...container.querySelectorAll('[data-gantt-tasks] text')].map((node) =>
          node.getAttribute('y')
        )
      ).toEqual(['60', '100'])
      expect(
        [...container.querySelectorAll('[data-gantt-rows] rect')].map((node) =>
          node.getAttribute('y')
        )
      ).toEqual(['36', '76'])
      expect([...bars].map((bar) => bar.querySelector('rect')?.getAttribute('y'))).toEqual([
        '47',
        '87'
      ])
      expect([...bars].map((bar) => bar.querySelector('rect')?.getAttribute('fill'))).toEqual([
        'var(--tiger-chart-1)',
        'var(--tiger-chart-2)'
      ])

      await fireEvent.click(bars[0])
      expect(emitted()['update:selectedId']?.at(-1)).toEqual([1])
      bars[0].focus()
      await fireEvent.keyDown(bars[0], { key: 'ArrowDown' })
      expect(document.activeElement).toBe(bars[1])
      expect(bars[1]).toHaveAttribute('tabindex', '0')
      await fireEvent.keyDown(bars[1], { key: 'Enter' })
      expect(emitted()['update:selectedId']?.at(-1)).toEqual(['b'])
      expect(getByRole('button', { name: /B, 2026/ })).toBe(bars[1])
    } finally {
      warn.mockRestore()
    }
  })

  it('supports custom colors and className', () => {
    const { container } = render(Gantt, {
      props: { data, colors: ['#ff0000'], className: 'gantt' }
    })

    expect(container.firstElementChild).toHaveClass('gantt')
    expect(container.querySelector('rect[fill="#ff0000"]')).toBeInTheDocument()
  })

  it('shows and hides progress and dependencies', async () => {
    const padding = normalizeChartPadding(24)
    const layout = computeGanttLayout(data, {
      width: 760 - padding.left - padding.right,
      rowHeight: 40,
      barHeight: 18,
      taskLabelWidth: 140,
      timelineHeight: 36,
      minBarWidth: 6,
      scale: 'week'
    })
    const taskRects = (container: HTMLElement, id: string) => [
      ...container.querySelectorAll(`[data-gantt-task-id="${id}"] > rect`)
    ]
    const { container, rerender } = render(Gantt, { props: { data } })

    expect(container.querySelector('[data-gantt-dependencies="true"]')).toBeInTheDocument()
    expect(
      container.querySelectorAll('[data-gantt-dependencies="true"] path').length
    ).toBeGreaterThan(0)
    for (const task of layout.tasks) {
      const rects = taskRects(container, String(task.id))
      if ((task.task.progress ?? 0) > 0) {
        expect(rects).toHaveLength(2)
        expect(Number(rects[1]?.getAttribute('width'))).toBeGreaterThan(0)
        expect(Number(rects[1]?.getAttribute('width'))).toBeLessThanOrEqual(
          Number(rects[0]?.getAttribute('width'))
        )
        expect(Number(rects[1]?.getAttribute('width'))).toBeCloseTo(task.progressWidth, 5)
        expect(rects[1]).toHaveAttribute('class', ganttProgressClasses)
      } else {
        expect(rects).toHaveLength(1)
      }
    }

    await rerender({ data, showProgress: false, showDependencies: false })

    expect(container.querySelector('[data-gantt-dependencies="true"]')).not.toBeInTheDocument()
    for (const task of layout.tasks) {
      expect(taskRects(container, String(task.id))).toHaveLength(1)
    }
  })

  it('supports custom date formatter', () => {
    const { getByText } = render(Gantt, {
      props: { data, scale: 'month', dateFormatter: (date: Date) => `${date.getMonth() + 1}月` }
    })

    expect(getByText('1月')).toBeInTheDocument()
  })

  it('has no accessibility violations', async () => {
    const { container } = render(Gantt, { props: { data, title: 'Gantt chart' } })
    await expectNoA11yViolationsIsolated(container)
  })

  describe('Edge Cases and Boundary', () => {
    it.each(['day', 'week', 'month'] as const)('renders %s scale boundary', (scale) => {
      const { container } = render(Gantt, { props: { data, scale } })

      expect(container.querySelectorAll('[data-gantt-axis="true"] text').length).toBeGreaterThan(0)
    })

    it('renders empty data without task or dependency nodes', () => {
      const { container } = render(Gantt, { props: { data: [] } })

      expect(container.querySelectorAll('[data-gantt-tasks="true"] > g')).toHaveLength(0)
      expect(container.querySelectorAll('[data-gantt-dependencies="true"] path')).toHaveLength(0)
    })

    it('prevents disabled tasks from becoming selectable', async () => {
      const disabledData: GanttTask[] = [{ ...data[0], disabled: true }]
      const { getByRole, emitted } = render(Gantt, {
        props: { data: disabledData, selectable: true }
      })

      await fireEvent.click(getByRole('group', { name: 'Design, 2026-01-01 to 2026-01-05, 40%' }))

      expect(emitted()['update:selectedId']).toBeUndefined()
      expect(emitted()['task-click']).toBeUndefined()
    })

    it('renders today marker when the range includes today', () => {
      const today = new Date()
      const minDate = new Date(today)
      minDate.setDate(today.getDate() - 1)
      const maxDate = new Date(today)
      maxDate.setDate(today.getDate() + 1)
      const { container } = render(Gantt, {
        props: { data, showToday: true, now: today, minDate, maxDate }
      })

      expect(container.querySelector('[data-gantt-today="true"]')).toBeInTheDocument()
    })
  })

  describe('bar drag', () => {
    const dragData: GanttTask[] = [
      { id: 'design', label: 'Design', start: '2026-01-01', end: '2026-01-05', progress: 40 }
    ]
    const dragProps = {
      data: dragData,
      minDate: '2026-01-01',
      maxDate: '2026-01-31',
      selectable: true,
      draggable: true
    }

    it('moves a bar and emits date changes after a day-scale drag', async () => {
      const { container, emitted, rerender } = render(Gantt, { props: dragProps })
      const bar = container.querySelector('[data-gantt-task-id="design"]') as SVGElement
      const startX = Number(bar.querySelector('rect')?.getAttribute('x'))

      await fireEvent.pointerDown(bar, { pointerId: 1, clientX: 200, button: 0 })
      await fireEvent.pointerMove(document, { pointerId: 1, clientX: 240 })
      await fireEvent.pointerUp(document, { pointerId: 1, clientX: 240 })

      const changed = emitted()['task-change']?.[0]?.[0] as GanttTask
      expect(changed.id).toBe('design')
      expect(changed.start).toBe('2026-01-03')
      expect(changed.end).toBe('2026-01-07')
      expect(emitted()['update:data']?.[0]?.[0][0].start).toBe('2026-01-03')
      expect(emitted()['task-click']).toBeUndefined()
      expect(emitted()['update:selectedId']).toBeUndefined()

      expect(
        Number(container.querySelector('[data-gantt-task-id="design"] rect')?.getAttribute('x'))
      ).toBe(startX)

      const nextData = emitted()['update:data']?.[0]?.[0] as GanttTask[]
      await rerender({ ...dragProps, data: nextData })
      expect(
        Number(container.querySelector('[data-gantt-task-id="design"] rect')?.getAttribute('x'))
      ).not.toBe(startX)
    })

    it('processes a bubbling bar pointermove once and commits the final pointerup position', async () => {
      const tasks: GanttTask[] = [{ ...dragData[0] }]
      const { container, emitted } = render(Gantt, { props: { ...dragProps, data: tasks } })
      const bar = container.querySelector('[data-gantt-task-id="design"]') as SVGElement

      await fireEvent.pointerDown(bar, { pointerId: 1, clientX: 200, button: 0 })
      const findSpy = vi.spyOn(tasks, 'find')
      try {
        await fireEvent(
          bar,
          new PointerEvent('pointermove', {
            pointerId: 1,
            clientX: 240,
            bubbles: true,
            cancelable: true
          })
        )
        expect(findSpy).toHaveBeenCalledTimes(1)
        expect(bar.getAttribute('transform')).toContain('translate(')

        // A distinct event at the same clientX must still be processed.
        findSpy.mockClear()
        await fireEvent(
          bar,
          new PointerEvent('pointermove', {
            pointerId: 1,
            clientX: 240,
            bubbles: true,
            cancelable: true
          })
        )
        expect(findSpy).toHaveBeenCalledTimes(1)
      } finally {
        findSpy.mockRestore()
      }

      await fireEvent(
        bar,
        new PointerEvent('pointerup', {
          pointerId: 1,
          clientX: 280,
          bubbles: true,
          cancelable: true
        })
      )
      expect(emitted()['task-change']).toHaveLength(1)
      expect(emitted()['task-change']?.[0]?.[0]).toMatchObject({
        id: 'design',
        start: '2026-01-05',
        end: '2026-01-09'
      })
      expect(emitted()['update:data']).toHaveLength(1)
    })

    it('treats a tiny pointer gesture as a click, not a date change', async () => {
      const { container, emitted } = render(Gantt, { props: dragProps })
      const bar = container.querySelector('[data-gantt-task-id="design"]') as SVGElement
      const startX = Number(bar.querySelector('rect')?.getAttribute('x'))

      await fireEvent.pointerDown(bar, { pointerId: 1, clientX: 200, button: 0 })
      await fireEvent.pointerUp(bar, { pointerId: 1, clientX: 201 })

      expect(emitted()['update:data']).toBeUndefined()
      expect(emitted()['task-change']).toBeUndefined()
      expect(emitted()['update:selectedId']).toEqual([['design']])
      expect(Number(bar.querySelector('rect')?.getAttribute('x'))).toBe(startX)
    })

    it('does not drag a disabled bar', async () => {
      const disabledData: GanttTask[] = [{ ...dragData[0], disabled: true }]
      const { container, emitted } = render(Gantt, {
        props: { ...dragProps, data: disabledData }
      })
      const bar = container.querySelector('[data-gantt-task-id="design"]') as SVGElement
      const startX = Number(bar.querySelector('rect')?.getAttribute('x'))

      await fireEvent.pointerDown(bar, { pointerId: 1, clientX: 200, button: 0 })
      await fireEvent.pointerMove(document, { pointerId: 1, clientX: 240 })
      await fireEvent.pointerUp(document, { pointerId: 1, clientX: 240 })

      expect(emitted()['update:data']).toBeUndefined()
      expect(emitted()['task-change']).toBeUndefined()
      expect(Number(bar.querySelector('rect')?.getAttribute('x'))).toBe(startX)
    })

    it('cancels an in-flight drag when the source task is disabled mid-drag', async () => {
      const reactiveData = reactive<GanttTask[]>([
        { id: 'design', label: 'Design', start: '2026-01-01', end: '2026-01-05' }
      ])
      const { container, emitted } = render(Gantt, {
        props: { ...dragProps, data: reactiveData }
      })
      const bar = container.querySelector('[data-gantt-task-id="design"]') as SVGElement

      await fireEvent.pointerDown(bar, { pointerId: 1, clientX: 200, button: 0 })
      await fireEvent.pointerMove(document, { pointerId: 1, clientX: 240 })
      expect(bar.getAttribute('transform')).toContain('translate')

      reactiveData[0].disabled = true
      await nextTick()
      expect(bar.getAttribute('transform')).toBeNull()

      await fireEvent.pointerUp(document, { pointerId: 1, clientX: 240 })
      expect(emitted()['update:data']).toBeUndefined()
      expect(emitted()['task-change']).toBeUndefined()
    })
  })
  describe('responsive plot width', () => {
    afterEach(() => {
      MockResizeObserver.reset()
      vi.unstubAllGlobals()
    })

    it('recomputes axis and task geometry from observed inner width when responsive', async () => {
      vi.stubGlobal('ResizeObserver', MockResizeObserver)
      const frames = installFrameScheduler()
      const { container } = render(Gantt, {
        props: {
          data,
          width: 760,
          height: 360,
          responsive: true,
          scale: 'week',
          minDate: '2026-01-01',
          maxDate: '2026-01-28'
        }
      })
      await waitFor(() => expect(MockResizeObserver.instances).toHaveLength(1))
      const svg = container.querySelector('svg')
      const axisLine = container.querySelector('[data-gantt-axis] line')
      const firstBar = container.querySelector('[data-gantt-task-id="build"] > rect')
      const initialAxisEnd = Number(axisLine?.getAttribute('x2'))
      const initialBarWidth = Number(firstBar?.getAttribute('width'))

      MockResizeObserver.instances[0].trigger(360, 360)
      frames.flush()

      await waitFor(() => expect(svg).toHaveAttribute('width', '360'))
      await waitFor(() => {
        expect(Number(axisLine?.getAttribute('x2'))).toBe(312)
      })
      expect(Number(axisLine?.getAttribute('x2'))).not.toBe(initialAxisEnd)
      expect(Number(firstBar?.getAttribute('width'))).toBeLessThan(initialBarWidth)
      const lastRowRect = container.querySelectorAll('[data-gantt-rows] rect')[1]
      expect(lastRowRect).toHaveAttribute('width', '312')
      expect(svg).toHaveAttribute('height', '360')

      MockResizeObserver.instances[0].trigger(560, 360)
      frames.flush()
      await waitFor(() => {
        expect(Number(axisLine?.getAttribute('x2'))).toBe(512)
      })
    })
  })

  describe('axis alignment', () => {
    const readAxis = (container: Element) => {
      const axis = container.querySelector('[data-gantt-axis="true"]')
      const line = axis?.querySelector('line')
      const tickXs = Array.from(axis?.querySelectorAll('g line') ?? []).map((node) =>
        Number(node.getAttribute('x1'))
      )
      const bars = Array.from(container.querySelectorAll('[data-gantt-task-id]')).map((group) =>
        group.querySelector('rect')
      )
      return {
        x1: Number(line?.getAttribute('x1')),
        x2: Number(line?.getAttribute('x2')),
        tickXs,
        bars
      }
    }

    const expectBarsAndTicksWithin = (
      axis: ReturnType<typeof readAxis>,
      start: number,
      end: number
    ) => {
      expect(axis.tickXs.length).toBeGreaterThan(0)
      for (const tickX of axis.tickXs) {
        expect(tickX).toBeGreaterThanOrEqual(start)
        expect(tickX).toBeLessThanOrEqual(end)
      }
      for (const bar of axis.bars) {
        const x = Number(bar?.getAttribute('x'))
        const width = Number(bar?.getAttribute('width'))
        expect(x).toBeGreaterThanOrEqual(start)
        expect(x + width).toBeLessThanOrEqual(end + 1e-6)
      }
    }

    it('aligns the axis line with the timeline range in LTR and RTL', () => {
      const width = 760
      const padding = normalizeChartPadding(24)
      const innerWidth = width - padding.left - padding.right
      const taskLabelWidth = 140
      const ltrLayout = computeGanttLayout(data, { width: innerWidth, taskLabelWidth })

      const ltr = render(Gantt, { props: { data, width } })
      const ltrAxis = readAxis(ltr.container)
      expect(ltrAxis.x1).toBe(taskLabelWidth)
      expect(ltrAxis.x1).toBe(ltrLayout.timelineX)
      expect(ltrAxis.x2).toBe(innerWidth)
      expect(ltrAxis.x2).toBe(ltrLayout.timelineX + ltrLayout.timelineWidth)
      expectBarsAndTicksWithin(ltrAxis, ltrAxis.x1, ltrAxis.x2)

      const rtl = render({
        render: () =>
          h(ConfigProvider, { dir: 'rtl', document: false }, () =>
            h(Gantt, { data, width, taskLabelWidth })
          )
      })
      const rtlAxis = readAxis(rtl.container)
      const expectedTimelineWidth = innerWidth - taskLabelWidth
      expect(rtlAxis.x1).toBe(0)
      expect(rtlAxis.x2).toBe(expectedTimelineWidth)
      expectBarsAndTicksWithin(rtlAxis, 0, expectedTimelineWidth)

      const rtlRoot = render(Gantt, { props: { data, width }, attrs: { dir: 'rtl' } })
      const rootAxis = readAxis(rtlRoot.container)
      expect(rootAxis.x1).toBe(0)
      expect(rootAxis.x2).toBe(expectedTimelineWidth)
      expectBarsAndTicksWithin(rootAxis, 0, expectedTimelineWidth)
    })

    it('keeps the LTR axis endpoints together and non-negative in narrow containers', async () => {
      for (const width of [100, 180]) {
        const { container } = render(Gantt, { props: { data, width, taskLabelWidth: 140 } })
        const axis = readAxis(container)
        expect(axis.x1).toBeGreaterThanOrEqual(0)
        expect(axis.x2).toBeGreaterThanOrEqual(axis.x1)
        expect(axis.x2).toBe(axis.x1)
        expect(axis.tickXs.every((tickX) => tickX >= axis.x1)).toBe(true)
      }

      vi.stubGlobal('ResizeObserver', MockResizeObserver)
      const frames = installFrameScheduler()
      try {
        const { container } = render(Gantt, {
          props: { data, width: 760, height: 360, responsive: true, taskLabelWidth: 140 }
        })
        await waitFor(() => expect(MockResizeObserver.instances).toHaveLength(1))
        const svg = container.querySelector('svg')

        MockResizeObserver.instances[0].trigger(180, 360)
        frames.flush()

        await waitFor(() => expect(svg).toHaveAttribute('width', '180'))
        const axis = readAxis(container)
        expect(axis.x1).toBe(140)
        expect(axis.x2).toBe(axis.x1)
        expect(axis.tickXs.every((tickX) => tickX >= axis.x1)).toBe(true)
      } finally {
        MockResizeObserver.reset()
        vi.unstubAllGlobals()
      }
    })

    it('keeps RTL bars inside the timeline and clamps RTL drag previews to timeline bounds', async () => {
      const narrowTasks: GanttTask[] = [
        { id: 'early', label: 'Early', start: '2026-01-01', end: '2026-01-05', progress: 50 },
        { id: 'end', label: 'End', start: '2026-01-20', end: '2026-01-20', progress: 100 }
      ]

      const narrowRtl = render(Gantt, {
        props: {
          data: narrowTasks,
          width: 200,
          taskLabelWidth: 140,
          minDate: '2026-01-01',
          maxDate: '2026-01-20',
          draggable: true
        },
        attrs: { dir: 'rtl' }
      })
      // innerWidth = 200 - 48 = 152, timelineWidth = 152 - 140 = 12
      const endBar = narrowRtl.container.querySelector('[data-gantt-task-id="end"]') as SVGElement
      const endRect = endBar.querySelector('rect') as SVGRectElement
      const barX = Number(endRect.getAttribute('x'))
      const barWidth = Number(endRect.getAttribute('width'))
      expect(barX).toBeGreaterThanOrEqual(0)
      expect(barX + barWidth).toBeLessThanOrEqual(12 + 1e-6)

      // Dragging far right (+300px) must clamp preview to timelineWidth - barX - barWidth
      await fireEvent.pointerDown(endBar, { pointerId: 1, clientX: 100, button: 0 })
      await fireEvent.pointerMove(document, { pointerId: 1, clientX: 400 })
      const rightTransform = endBar.getAttribute('transform') ?? 'translate(0 0)'
      const rightDelta = Number(rightTransform.match(/translate\(([-\d.]+)/)?.[1] ?? 0)
      expect(barX + rightDelta + barWidth).toBeLessThanOrEqual(12 + 1e-6)
      expect(rightDelta).toBeCloseTo(12 - barX - barWidth, 6)
      await fireEvent.pointerUp(document, { pointerId: 1, clientX: 400 })

      // Dragging far left (-300px) must clamp preview to -barX
      await fireEvent.pointerDown(endBar, { pointerId: 2, clientX: 100, button: 0 })
      await fireEvent.pointerMove(document, { pointerId: 2, clientX: -200 })
      const leftTransform = endBar.getAttribute('transform') ?? 'translate(0 0)'
      const leftDelta = Number(leftTransform.match(/translate\(([-\d.]+)/)?.[1] ?? 0)
      expect(barX + leftDelta).toBeGreaterThanOrEqual(-1e-6)
      expect(leftDelta).toBeCloseTo(-barX, 6)
      await fireEvent.pointerCancel(document, { pointerId: 2, clientX: -200 })

      // Zero timelineWidth (innerWidth 100 < taskLabelWidth 140) renders zero-width bars in RTL
      const zeroRtl = render(Gantt, {
        props: { data: narrowTasks, width: 148, taskLabelWidth: 140, draggable: true },
        attrs: { dir: 'rtl' }
      })
      const rects = Array.from(zeroRtl.container.querySelectorAll('[data-gantt-task-id]')).flatMap(
        (group) => Array.from(group.querySelectorAll('rect'))
      )
      expect(rects.length).toBeGreaterThanOrEqual(2)
      for (const rect of rects) {
        expect(Number(rect.getAttribute('x'))).toBe(0)
        expect(Number(rect.getAttribute('width'))).toBe(0)
      }
    })
  })
})
