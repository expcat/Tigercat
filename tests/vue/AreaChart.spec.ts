/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { fireEvent } from '@testing-library/vue'
import { AreaChart } from '@expcat/tigercat-vue/AreaChart'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { renderWithProps, expectNoA11yViolations } from '../utils'

const basicData = [
  { x: 'Jan', y: 30 },
  { x: 'Feb', y: 40 },
  { x: 'Mar', y: 35 }
]

const defaultSize = { width: 300, height: 200 }

describe('AreaChart', () => {
  it('names an untitled area chart from the zh-CN locale', () => {
    const { container } = renderWithProps(AreaChart, { data: basicData, locale: zhCN })
    expect(container.querySelector('svg')).toHaveAccessibleName('面积图')
  })

  it('renders area path', () => {
    const { container } = renderWithProps(AreaChart, {
      data: basicData,
      ...defaultSize
    })

    const paths = container.querySelectorAll('path[data-area-series]')
    expect(paths.length).toBeGreaterThan(0)
  })

  it('applies asymmetric default padding leaving room for y-axis labels (S4)', () => {
    const { container } = renderWithProps(AreaChart, {
      data: [
        { x: 'A', y: 100 },
        { x: 'B', y: 200 }
      ],
      ...defaultSize
    })

    // ChartCanvas wraps the plot in <g transform="translate(padding.left, padding.top)">.
    // The default must stay generous enough that 3-digit / currency y-axis tick labels
    // and the bottom x-axis label are not clipped.
    const wrapper = container.querySelector('g[transform]')
    const m = /translate\((\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?)\)/.exec(
      wrapper?.getAttribute('transform') || ''
    )
    expect(m).not.toBeNull()
    expect(Number(m![1])).toBeGreaterThanOrEqual(40)
    expect(Number(m![2])).toBeGreaterThanOrEqual(16)
  })

  it('passes basic a11y checks', async () => {
    const { container } = renderWithProps(AreaChart, {
      data: basicData,
      title: 'Traffic'
    })

    await expectNoA11yViolations(container)
  })

  it('renders empty state with no data', () => {
    const { container } = renderWithProps(AreaChart, {
      data: [],
      width: 300,
      height: 200
    })

    expect(container.querySelector('svg')).toBeTruthy()
  })

  it('renders data points when showPoints is true', () => {
    const { container } = renderWithProps(AreaChart, {
      data: basicData,
      showPoints: true,
      width: 300,
      height: 200
    })

    const circles = container.querySelectorAll('circle')
    expect(circles.length).toBe(basicData.length)
  })
  it('applies the draw class when animated is true', () => {
    const { container } = renderWithProps(AreaChart, {
      data: basicData,
      animated: true,
      ...defaultSize
    })

    expect(container.querySelector('.tiger-area-animated')).toBeTruthy()
    expect(container.querySelector('style')).toBeNull()
  })
  it('handles series, legend, point, and keyboard interactions', async () => {
    const { container, emitted } = renderWithProps(AreaChart, {
      series: [
        { name: 'Series A', data: basicData, showPoints: true, pointHollow: true },
        { name: 'Series B', data: basicData, showPoints: true, strokeDasharray: '4 2' }
      ],
      showPoints: true,
      hoverable: true,
      selectable: true,
      showLegend: true,
      pointGradient: true,
      strokeGradient: true,
      animated: true,
      legendFormatter: (series: { name?: string }, index: number) => `${index}:${series.name}`,
      tooltipFormatter: (datum: { y: number }, seriesIndex: number) => `s${seriesIndex}:${datum.y}`,
      ...defaultSize
    })

    const seriesGroups = container.querySelectorAll('g[data-series-type="area"]')
    await fireEvent.mouseEnter(seriesGroups[0])
    await fireEvent.mouseLeave(seriesGroups[0])
    await fireEvent.click(seriesGroups[0])
    await fireEvent.keyDown(seriesGroups[0], { key: 'Enter' })
    await fireEvent.keyDown(seriesGroups[0], { key: 'Escape' })

    expect(emitted()['series-hover']).toBeTruthy()
    expect(emitted()['series-click']).toBeTruthy()
    expect(emitted()['update:selectedIndex']).toBeTruthy()

    const point = container.querySelector('circle[data-point-index="0"]')!
    await fireEvent.mouseEnter(point, { clientX: 10, clientY: 20 })
    await fireEvent.mouseMove(point, { clientX: 30, clientY: 40 })
    await fireEvent.click(point)
    await fireEvent.mouseLeave(container.querySelector('[data-plot-hit]')!.parentElement!)

    expect(emitted()['point-hover']).toBeTruthy()
    expect(emitted()['point-click']).toBeTruthy()
    expect(container.querySelector('radialGradient')).toBeInTheDocument()
    expect(container.querySelector('linearGradient[id*="stroke"]')).toBeInTheDocument()
  })

  it('gates point interaction and keyboard focus behind hoverable or point click handlers', async () => {
    const passive = renderWithProps(AreaChart, {
      data: basicData,
      showPoints: true,
      ...defaultSize
    })
    const passivePoint = passive.container.querySelector('circle[data-point-index="0"]')!
    expect(passivePoint).toHaveAttribute('aria-hidden', 'true')
    expect(passivePoint).not.toHaveAttribute('role')
    expect(passivePoint).not.toHaveAttribute('tabindex')

    const onPointClick = vi.fn()
    const clickable = renderWithProps(AreaChart, {
      data: basicData,
      showPoints: true,
      onPointClick,
      ...defaultSize
    })
    const clickablePoint = clickable.container.querySelector('circle[data-point-index="0"]')!
    expect(clickablePoint).toHaveAttribute('role', 'button')
    expect(clickablePoint).toHaveAttribute('tabindex', '0')
    await fireEvent.keyDown(clickablePoint, { key: ' ' })
    expect(onPointClick).toHaveBeenCalledWith(0, 0, expect.any(Object))
    expect(clickable.emitted()['point-click']).toBeTruthy()
  })

  it('does not paint a fill gradient by default and still tracks the plot', async () => {
    const { container } = renderWithProps(AreaChart, {
      data: basicData,
      ...defaultSize
    })
    expect(container.querySelector('linearGradient')).toBeNull()
    await fireEvent.mouseMove(container.querySelector('[data-plot-hit]')!, {
      clientX: 40,
      clientY: 40
    })
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    expect(document.body.querySelector('[data-chart-tooltip]')).toBeTruthy()
  })

  it('emits point-hover on the plot and clears it on exit to the SVG margin', async () => {
    const { container, emitted } = renderWithProps(AreaChart, {
      data: basicData,
      hoverable: true,
      ...defaultSize
    })
    const hit = container.querySelector('[data-plot-hit]')!
    await fireEvent.mouseMove(hit, {
      clientX: 40,
      clientY: 40
    })
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    expect(emitted()['point-hover']).toBeTruthy()
    expect(emitted()['point-hover']?.[0]?.[0]).toEqual(expect.any(Number))
    expect(emitted()['point-hover']?.[0]?.[1]).toEqual(expect.any(Number))
    expect(document.body.querySelector('[data-chart-tooltip]')).toBeTruthy()

    // Leave with a scan queued. The next frame must not reopen the tooltip.
    await fireEvent.mouseMove(hit, { clientX: 80, clientY: 40 })
    await fireEvent.mouseLeave(hit.parentElement!, { relatedTarget: hit.closest('svg') })
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    expect(emitted()['point-hover']).toHaveLength(2)
    expect(emitted()['point-hover']?.at(-1)).toEqual([null, null, null])
    expect(document.body.querySelector('[data-chart-tooltip]')).toBeNull()
  })

  it('renders stacked series without rewriting a dashed stroke', () => {
    const { container } = renderWithProps(AreaChart, {
      series: [
        {
          name: 'A',
          data: [
            { x: 'Jan', y: 4 },
            { x: 'Feb', y: 8 }
          ]
        },
        {
          name: 'B',
          data: [
            { x: 'Jan', y: 2 },
            { x: 'Mar', y: -1 }
          ],
          strokeDasharray: '4 2'
        }
      ],
      stacked: true,
      curve: 'monotone',
      animated: true,
      ...defaultSize
    })
    expect(container.querySelectorAll('path[data-area-series]')).toHaveLength(2)
    const dashed = container.querySelector('path[stroke-dasharray="4 2"]')
    expect(dashed).toBeTruthy()
    expect(dashed).not.toHaveAttribute('pathLength')
  })
  it('excludes legend-hidden series from events, focus, and nearest-point tooltips', async () => {
    const onSeriesHover = vi.fn()
    const onSeriesClick = vi.fn()
    const onPointHover = vi.fn()
    const onPointClick = vi.fn()
    const { container } = renderWithProps(AreaChart, {
      series: [
        { name: 'Hidden', data: [{ x: 'Mon', y: 10 }] },
        { name: 'Visible', data: [{ x: 'Mon', y: 3 }] }
      ],
      width: 300,
      height: 200,
      padding: 0,
      responsive: false,
      showLegend: true,
      showPoints: true,
      hoverable: true,
      selectable: true,
      onSeriesHover,
      onSeriesClick,
      onPointHover,
      onPointClick
    })
    await fireEvent.click(container.querySelector('[data-legend-item]')!)
    onSeriesHover.mockClear()
    const hidden = container.querySelector('[data-area-series="0"]')!.parentElement!
    const key = hidden.getAttribute('data-series-key')!
    const point = container.querySelector(`circle[data-series-key="${key}"]`)!
    await fireEvent.mouseEnter(hidden)
    await fireEvent.click(hidden)
    await fireEvent.mouseEnter(point)
    await fireEvent.click(point)
    expect(onSeriesHover).not.toHaveBeenCalled()
    expect(onSeriesClick).not.toHaveBeenCalled()
    expect(onPointHover).not.toHaveBeenCalled()
    expect(onPointClick).not.toHaveBeenCalled()
    expect(hidden).toHaveAttribute('pointer-events', 'none')
    expect(point).not.toHaveAttribute('tabindex')
    const hit = container.querySelector('[data-plot-hit]')!
    vi.spyOn(hit, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300, 200))
    await fireEvent.mouseMove(hit, {
      clientX: Number(point.getAttribute('cx')),
      clientY: Number(point.getAttribute('cy'))
    })
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    expect(onPointHover).toHaveBeenLastCalledWith(1, 0, expect.objectContaining({ y: 3 }))
    expect(document.body.querySelector('[data-chart-tooltip]')).toHaveTextContent('Visible')
  })

  it('detaches point focus and blur handlers while a legend series is hidden', async () => {
    const onPointHover = vi.fn()
    const series = [
      {
        name: 'Alpha',
        data: [
          { x: 'Mon', y: 10, label: 'A1' },
          { x: 'Tue', y: 20, label: 'A2' }
        ],
        showPoints: true
      },
      {
        name: 'Beta',
        data: [
          { x: 'Mon', y: 15, label: 'B1' },
          { x: 'Tue', y: 25, label: 'B2' }
        ],
        showPoints: true
      }
    ]
    const { container } = renderWithProps(AreaChart, {
      series,
      showLegend: true,
      showPoints: true,
      hoverable: true,
      selectable: true,
      width: 300,
      height: 200,
      responsive: false,
      onPointHover
    })
    const attrSnapshot = () =>
      [...container.querySelectorAll('circle[data-point-index]')].map((el) => ({
        role: el.getAttribute('role'),
        ariaHidden: el.getAttribute('aria-hidden'),
        ariaLabel: el.getAttribute('aria-label'),
        tabindex: el.getAttribute('tabindex')
      }))
    const initialAttrs = attrSnapshot()

    await fireEvent.click(container.querySelector('[data-legend-item]')!)
    const points = container.querySelectorAll('circle[data-point-index]')
    for (const point of [points[0], points[1]]) {
      expect(point).not.toHaveAttribute('role')
      expect(point).not.toHaveAttribute('aria-label')
      expect(point).not.toHaveAttribute('tabindex')
      expect(point).toHaveAttribute('aria-hidden', 'true')
    }
    await fireEvent.click(container.querySelector('[data-legend-item]')!)
    expect(attrSnapshot()).toEqual(initialAttrs)

    await fireEvent.click(container.querySelector('[data-legend-item]')!)
    const hiddenPoint = points[0]
    const visiblePoint = points[2]
    await fireEvent.mouseEnter(visiblePoint, { clientX: 10, clientY: 20 })
    expect(document.body.querySelector('[data-chart-tooltip]')).not.toBeNull()
    onPointHover.mockClear()
    await fireEvent.focus(hiddenPoint)
    await fireEvent.blur(hiddenPoint)
    expect(onPointHover).not.toHaveBeenCalled()
    expect(document.body.querySelector('[data-chart-tooltip]')).not.toBeNull()
    await expectNoA11yViolations(container)

    await fireEvent.click(container.querySelector('[data-legend-item]')!)
    // Native mouseleave does not bubble from the circle to the plot group.
    await fireEvent.mouseLeave(container.querySelector('[data-plot-hit]')!.parentElement!)
    expect(attrSnapshot()).toEqual(initialAttrs)
    await fireEvent.focus(points[0])
    expect(points[0]).toHaveAttribute('tabindex', '0')
    expect(document.body.querySelector('[data-chart-tooltip]')).not.toBeNull()
  })
})
