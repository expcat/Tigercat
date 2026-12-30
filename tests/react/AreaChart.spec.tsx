/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { act, fireEvent } from '@testing-library/react'
import { AreaChart } from '@expcat/tigercat-react/AreaChart'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { renderWithProps, expectNoA11yViolations } from '../utils/render-helpers-react'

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
  it('handles series, legend, point, and keyboard interactions', () => {
    const onHoveredIndexChange = vi.fn()
    const onSelectedIndexChange = vi.fn()
    const onSeriesHover = vi.fn()
    const onSeriesClick = vi.fn()
    const onPointHover = vi.fn()
    const onPointClick = vi.fn()

    const { container } = renderWithProps(AreaChart, {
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
      legendFormatter: (series, index) => `${index}:${series.name}`,
      tooltipFormatter: (datum, seriesIndex) => `s${seriesIndex}:${datum.y}`,
      onHoveredIndexChange,
      onSelectedIndexChange,
      onSeriesHover,
      onSeriesClick,
      onPointHover,
      onPointClick,
      ...defaultSize
    })

    const seriesGroups = container.querySelectorAll('g[data-series-type="area"]')
    fireEvent.mouseEnter(seriesGroups[0])
    fireEvent.mouseLeave(seriesGroups[0])
    fireEvent.click(seriesGroups[0])
    fireEvent.keyDown(seriesGroups[0], { key: 'Enter' })
    fireEvent.keyDown(seriesGroups[0], { key: 'Escape' })

    expect(onHoveredIndexChange).toHaveBeenCalledWith(expect.any(Number))
    expect(onSeriesHover).toHaveBeenCalledWith(expect.any(Number), expect.any(Object))
    expect(onSeriesHover).toHaveBeenCalledWith(null, null)
    expect(onSelectedIndexChange).toHaveBeenCalledWith(expect.any(Number))
    expect(onSeriesClick).toHaveBeenCalled()

    const point = container.querySelector('circle[data-point-index="0"]')!
    fireEvent.mouseEnter(point, { clientX: 10, clientY: 20 })
    fireEvent.mouseMove(point, { clientX: 30, clientY: 40 })
    fireEvent.click(point)
    fireEvent.mouseLeave(point)

    expect(onPointHover).toHaveBeenCalledWith(expect.any(Number), 0, expect.any(Object))
    expect(onPointHover).toHaveBeenCalledWith(null, null, null)
    expect(onPointClick).toHaveBeenCalledWith(expect.any(Number), 0, expect.any(Object))
    expect(container.querySelector('radialGradient')).toBeInTheDocument()
    expect(container.querySelector('linearGradient[id*="stroke"]')).toBeInTheDocument()
  })

  it('gates point interaction and keyboard focus behind hoverable or point click handlers', () => {
    const onPointClick = vi.fn()

    const passive = renderWithProps(AreaChart, {
      data: basicData,
      showPoints: true,
      ...defaultSize
    })
    const passivePoint = passive.container.querySelector('circle[data-point-index="0"]')!
    expect(passivePoint).toHaveAttribute('aria-hidden', 'true')
    expect(passivePoint).not.toHaveAttribute('role')
    expect(passivePoint).not.toHaveAttribute('tabindex')

    const clickable = renderWithProps(AreaChart, {
      data: basicData,
      showPoints: true,
      onPointClick,
      ...defaultSize
    })
    const clickablePoint = clickable.container.querySelector('circle[data-point-index="0"]')!
    expect(clickablePoint).toHaveAttribute('role', 'button')
    expect(clickablePoint).toHaveAttribute('tabindex', '0')
    fireEvent.keyDown(clickablePoint, { key: ' ' })
    expect(onPointClick).toHaveBeenCalledWith(0, 0, expect.any(Object))
  })

  it('does not paint a fill gradient by default and still tracks the plot', async () => {
    const { container } = renderWithProps(AreaChart, {
      data: basicData,
      ...defaultSize
    })
    expect(container.querySelector('linearGradient')).toBeNull()
    fireEvent.mouseMove(container.querySelector('[data-plot-hit]')!, { clientX: 40, clientY: 40 })
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })
    expect(document.body.querySelector('[data-chart-tooltip]')).toBeTruthy()
  })

  it('fires onPointHover on the plot and clears it on exit to the SVG margin', async () => {
    const onPointHover = vi.fn()
    const { container } = renderWithProps(AreaChart, {
      data: basicData,
      hoverable: true,
      onPointHover,
      ...defaultSize
    })
    const hit = container.querySelector('[data-plot-hit]')!
    fireEvent.mouseMove(hit, { clientX: 40, clientY: 40 })
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })
    expect(onPointHover).toHaveBeenCalledWith(
      expect.any(Number),
      expect.any(Number),
      expect.any(Object)
    )
    expect(document.body.querySelector('[data-chart-tooltip]')).toBeTruthy()

    // Leave with a scan queued. The next frame must not reopen the tooltip.
    fireEvent.mouseMove(hit, { clientX: 80, clientY: 40 })
    fireEvent.mouseLeave(hit.parentElement!, { relatedTarget: hit.closest('svg') })
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })
    expect(onPointHover).toHaveBeenCalledTimes(2)
    expect(onPointHover).toHaveBeenLastCalledWith(null, null, null)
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
    fireEvent.click(container.querySelector('[data-legend-item]')!)
    onSeriesHover.mockClear()
    const hidden = container.querySelector('[data-area-series="0"]')!.parentElement!
    const key = hidden.getAttribute('data-series-key')!
    const point = container.querySelector(`circle[data-series-key="${key}"]`)!
    fireEvent.mouseEnter(hidden)
    fireEvent.click(hidden)
    fireEvent.mouseEnter(point)
    fireEvent.click(point)
    expect(onSeriesHover).not.toHaveBeenCalled()
    expect(onSeriesClick).not.toHaveBeenCalled()
    expect(onPointHover).not.toHaveBeenCalled()
    expect(onPointClick).not.toHaveBeenCalled()
    expect(hidden).toHaveAttribute('pointer-events', 'none')
    expect(point).not.toHaveAttribute('tabindex')
    const hit = container.querySelector('[data-plot-hit]')!
    vi.spyOn(hit, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300, 200))
    fireEvent.mouseMove(hit, {
      clientX: Number(point.getAttribute('cx')),
      clientY: Number(point.getAttribute('cy'))
    })
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })
    expect(onPointHover).toHaveBeenLastCalledWith(1, 0, expect.objectContaining({ y: 3 }))
    expect(document.body.querySelector('[data-chart-tooltip]')).toHaveTextContent('Visible')
  })
})
