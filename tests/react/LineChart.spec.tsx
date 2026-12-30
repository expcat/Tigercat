/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, afterEach } from 'vitest'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { LineChart } from '@expcat/tigercat-react/LineChart'
import { ScatterChart } from '@expcat/tigercat-react/ScatterChart'
import { AreaChart } from '@expcat/tigercat-react/AreaChart'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { renderWithProps, expectNoA11yViolations } from '../utils/render-helpers-react'
import { MockResizeObserver } from '../utils/mock-observers'
import { installFrameScheduler } from '../utils/frame-scheduler'

const basicData = [
  { x: 'Jan', y: 30 },
  { x: 'Feb', y: 40 },
  { x: 'Mar', y: 35 }
]

const defaultSize = { width: 300, height: 200 }

describe('LineChart', () => {
  it('applies series area overrides and includes zero only for effective areas', () => {
    const props = {
      ...defaultSize,
      padding: 20,
      includeZero: false,
      series: [
        { name: 'Filled', data: basicData, showArea: true, areaOpacity: 0.9 },
        { name: 'Unfilled', data: basicData, showArea: false }
      ]
    }
    const { container, rerender } = renderWithProps(LineChart, props)
    expect(container.querySelector('[data-area-series="0"]')).toBeTruthy()
    expect(container.querySelector('[data-area-series="1"]')).toBeNull()
    expect(container.querySelector('linearGradient stop')).toHaveAttribute('stop-opacity', '0.9')
    expect(
      Number(container.querySelector('circle[data-point-index="0"]')!.getAttribute('cy'))
    ).toBeLessThan(160)

    rerender(
      <LineChart
        {...props}
        showArea
        areaOpacity={0.15}
        series={[...props.series, { data: basicData }]}
      />
    )
    expect(container.querySelector('[data-area-series="1"]')).toBeNull()
    expect(container.querySelector('[data-area-series="2"]')).toBeTruthy()
    expect(
      Array.from(container.querySelectorAll('linearGradient stop:first-child'), (stop) =>
        stop.getAttribute('stop-opacity')
      )
    ).toEqual(['0.9', '0.15'])

    rerender(<LineChart {...props} showArea series={[props.series[1]]} />)
    expect(container.querySelector('[data-area-series]')).toBeNull()
    expect(
      Number(container.querySelector('circle[data-point-index="0"]')!.getAttribute('cy'))
    ).toBe(160)
  })

  it('moves the point tab stop without tooltip tracking', () => {
    const { container } = renderWithProps(LineChart, {
      ...defaultSize,
      data: basicData.slice(0, 2),
      selectable: true,
      showTooltip: false
    })
    const [first, second] = container.querySelectorAll<SVGElement>('circle[data-point-index]')
    act(() => first.focus())
    fireEvent.keyDown(first, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(second)
    expect(first).toHaveAttribute('tabindex', '-1')
    expect(second).toHaveAttribute('tabindex', '0')
  })

  it('renders line path', () => {
    const { container } = renderWithProps(LineChart, {
      data: basicData,
      ...defaultSize
    })

    const paths = container.querySelectorAll('path[data-line-series]')
    expect(paths.length).toBeGreaterThan(0)
  })

  it('applies asymmetric default padding leaving room for y-axis labels (S4)', () => {
    const { container } = renderWithProps(LineChart, {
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
    const { container } = renderWithProps(LineChart, {
      data: basicData,
      title: 'Quarterly trend'
    })

    await expectNoA11yViolations(container)
  })

  it('renders empty state with no data', () => {
    const { container } = renderWithProps(LineChart, {
      data: [],
      width: 300,
      height: 200
    })

    expect(container.querySelector('svg')).toBeTruthy()
  })

  it('renders data points when showPoints is true', () => {
    const { container } = renderWithProps(LineChart, {
      data: basicData,
      showPoints: true,
      width: 300,
      height: 200
    })

    const circles = container.querySelectorAll('circle')
    expect(circles.length).toBe(basicData.length)
  })
  it('applies animation attributes when animated is true', () => {
    const { container } = renderWithProps(LineChart, {
      data: basicData,
      animated: true,
      width: 300,
      height: 200
    })

    const path = container.querySelector('path[data-line-series]')
    expect(path).toBeTruthy()
    expect(path!.classList.contains('tiger-line-animated')).toBe(true)
    expect(path!.getAttribute('pathLength')).toBe('1')
  })
  it('keeps named series SVG identities stable when series are inserted', () => {
    const alpha = { name: 'Alpha Series', data: basicData, showArea: true }
    const beta = { name: 'Beta Series', data: basicData, showArea: true }
    const inserted = { name: 'Inserted Series', data: basicData, showArea: true }

    const props = {
      series: [alpha, beta],
      showArea: true,
      strokeGradient: true,
      pointGradient: true,
      showPoints: true,
      width: 300,
      height: 200
    }
    const { container, rerender } = renderWithProps(LineChart, props)

    const alphaArea = container.querySelector(
      'path[data-area-series="0"][data-series-key="line-alpha-series"]'
    )
    const alphaLine = container.querySelector(
      'path[data-line-series="0"][data-series-key="line-alpha-series"]'
    )
    const alphaAreaFill = alphaArea?.getAttribute('fill')
    const alphaLineStroke = alphaLine?.getAttribute('stroke')

    expect(alphaAreaFill).toContain('line-alpha-series')
    expect(alphaLineStroke).toContain('line-alpha-series')

    rerender(React.createElement(LineChart, { ...props, series: [inserted, alpha, beta] }))

    const movedAlphaArea = container.querySelector(
      'path[data-area-series="1"][data-series-key="line-alpha-series"]'
    )
    const movedAlphaLine = container.querySelector(
      'path[data-line-series="1"][data-series-key="line-alpha-series"]'
    )

    expect(movedAlphaArea?.getAttribute('fill')).toBe(alphaAreaFill)
    expect(movedAlphaLine?.getAttribute('stroke')).toBe(alphaLineStroke)
  })

  it('gates point interaction and keyboard focus behind hoverable or point click handlers', () => {
    const onPointClick = vi.fn()

    const passive = renderWithProps(LineChart, {
      data: basicData,
      showPoints: true,
      ...defaultSize
    })
    const passivePoint = passive.container.querySelector('circle[data-point-index="0"]')!
    expect(passivePoint).toHaveAttribute('aria-hidden', 'true')
    expect(passivePoint).not.toHaveAttribute('role')
    expect(passivePoint).not.toHaveAttribute('tabindex')

    const clickable = renderWithProps(LineChart, {
      data: basicData,
      showPoints: true,
      onPointClick,
      ...defaultSize
    })
    const clickablePoint = clickable.container.querySelector('circle[data-point-index="0"]')!
    expect(clickablePoint).toHaveAttribute('role', 'button')
    expect(clickablePoint).toHaveAttribute('tabindex', '0')
    fireEvent.keyDown(clickablePoint, { key: 'Enter' })
    expect(onPointClick).toHaveBeenCalledWith(0, 0, expect.any(Object))
  })

  it('opens the default tooltip on point hover without hoverable', () => {
    const { container } = renderWithProps(LineChart, {
      data: basicData,
      showPoints: true,
      ...defaultSize
    })

    fireEvent.mouseEnter(container.querySelector('circle[data-point-index="0"]')!)
    const tooltip = document.body.querySelector('[data-chart-tooltip]')
    expect(tooltip).toBeTruthy()
    expect(tooltip).toHaveAttribute('role', 'tooltip')
    expect(tooltip?.className).not.toContain('opacity-0')
    expect(tooltip?.textContent).toContain('Jan: 30')
  })

  it.each([
    ['LineChart', LineChart],
    ['AreaChart', AreaChart]
  ] as const)(
    'describes the keyboard-focused point with the open tooltip on %s',
    (_name, Chart) => {
      const { container, unmount } = renderWithProps(Chart, {
        series: [
          { name: 'Alpha', data: basicData.slice(0, 2) },
          { name: 'Beta', data: basicData.slice(0, 2).map((d) => ({ ...d, y: d.y + 10 })) }
        ],
        hoverable: true,
        showPoints: true,
        ...defaultSize
      })
      const points = container.querySelectorAll<SVGElement>('circle[data-point-index]')
      act(() => points[0].focus())
      const firstDesc = points[0].getAttribute('aria-describedby')
      expect(firstDesc).toBeTruthy()
      const tooltip = document.getElementById(firstDesc!)
      expect(tooltip).toHaveAttribute('role', 'tooltip')
      expect(tooltip).toHaveTextContent('Alpha · Jan: 30')
      expect(tooltip).toHaveTextContent('Beta · Jan: 40')
      expect(points[1]).not.toHaveAttribute('aria-describedby')

      fireEvent.keyDown(points[0], { key: 'ArrowRight' })
      expect(document.activeElement).toBe(points[1])
      expect(points[0]).not.toHaveAttribute('aria-describedby')
      expect(points[1]).toHaveAttribute('aria-describedby', firstDesc!)

      fireEvent.keyDown(points[1], { key: 'Escape' })
      expect(points[1]).not.toHaveAttribute('aria-describedby')
      expect(document.getElementById(firstDesc!)).toBeNull()

      act(() => points[0].focus())
      fireEvent.mouseEnter(points[2])
      expect(points[0]).not.toHaveAttribute('aria-describedby')
      fireEvent.blur(points[0])
      expect(Array.from(points).every((point) => !point.hasAttribute('aria-describedby'))).toBe(
        true
      )

      unmount()
      const blank = renderWithProps(Chart, {
        series: [{ name: 'Alpha', data: basicData.slice(0, 2) }],
        hoverable: true,
        showPoints: true,
        tooltipFormatter: () => '\n',
        ...defaultSize
      })
      const blankPoint = blank.container.querySelector<SVGElement>('circle[data-point-index]')!
      act(() => blankPoint.focus())
      expect(blankPoint).not.toHaveAttribute('aria-describedby')
      expect(document.querySelectorAll('[role="tooltip"]')).toHaveLength(0)
      blank.unmount()
    }
  )

  describe('responsive plot scale', () => {
    afterEach(() => {
      MockResizeObserver.reset()
      vi.unstubAllGlobals()
    })

    it('recomputes point positions after observing the parent size', async () => {
      vi.stubGlobal('ResizeObserver', MockResizeObserver)
      const frames = installFrameScheduler()
      const { container } = renderWithProps(LineChart, {
        data: basicData,
        showPoints: true,
        width: 420,
        height: 240,
        responsive: true
      })

      await waitFor(() => expect(MockResizeObserver.instances).toHaveLength(1))
      const svg = container.querySelector('svg')
      const observer = MockResizeObserver.instances[0]

      act(() => {
        observer.trigger(800, 400)
      })
      act(() => {
        frames.flush()
      })

      expect(svg).toHaveAttribute('width', '800')
      expect(svg).toHaveAttribute('height', '400')
      expect(svg).toHaveAttribute('viewBox', '0 0 800 400')

      await waitFor(() => {
        const points = container.querySelectorAll('circle[data-point-index]')
        const last = points[points.length - 1]
        expect(Number(last.getAttribute('cx'))).toBeGreaterThan(500)
      })
    })
  })

  it('tracks the nearest point on the plot when showPoints is off', async () => {
    const { container } = renderWithProps(LineChart, {
      data: basicData,
      showPoints: false,
      ...defaultSize
    })
    const hit = container.querySelector('[data-plot-hit]')!
    fireEvent.mouseMove(hit, { clientX: 40, clientY: 40 })
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    })
    expect(document.body.querySelector('[data-chart-tooltip]')).toBeTruthy()
  })

  it('fires onPointHover on the plot and clears it on exit to the SVG margin', async () => {
    const onPointHover = vi.fn()
    const { container } = renderWithProps(LineChart, {
      data: basicData,
      showPoints: false,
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

  it('uses a single tab stop for selectable points', () => {
    const { container } = renderWithProps(LineChart, {
      series: [
        { name: 'A', data: basicData },
        { name: 'B', data: basicData }
      ],
      selectable: true,
      ...defaultSize
    })
    const points = [...container.querySelectorAll('circle[data-point-index]')]
    expect(points.filter((point) => point.getAttribute('tabindex') === '0')).toHaveLength(1)
    expect(
      points.filter((point) => point.getAttribute('tabindex') === '-1').length
    ).toBeGreaterThan(1)
  })
  it('ignores hover and click on legend-hidden marks', async () => {
    const onHover = vi.fn()
    const onClick = vi.fn()
    const { container } = renderWithProps(LineChart, {
      series: [
        { name: 'Hidden', data: basicData },
        { name: 'Visible', data: basicData }
      ],
      showLegend: true,
      hoverable: true,
      selectable: true,
      onSeriesHover: onHover,
      onSeriesClick: onClick
    })
    fireEvent.click(container.querySelector('[data-legend-item]')!)
    onHover.mockClear()
    const hidden = container.querySelector('g[data-series-type="line"]')!
    fireEvent.mouseEnter(hidden)
    fireEvent.click(hidden)
    expect(onHover).not.toHaveBeenCalled()
    expect(onClick).not.toHaveBeenCalled()
    expect(hidden).toHaveAttribute('pointer-events', 'none')
    expect(hidden).not.toHaveAttribute('tabindex')
  })

  it.each([
    ['LineChart', LineChart],
    ['ScatterChart', ScatterChart]
  ] as const)(
    'passes an explicit aria-label to the svg on %s while keeping fallback labels',
    (_name, Chart) => {
      const data = [{ x: 10, y: 20 }]
      const explicit = renderWithProps(Chart, {
        data,
        ...defaultSize,
        title: 'Monthly sales',
        desc: 'Revenue by month',
        'aria-label': 'Sales trend'
      })
      const svg = explicit.container.querySelector('svg')
      expect(svg).toHaveAttribute('aria-label', 'Sales trend')
      expect(svg).not.toHaveAttribute('aria-labelledby')
      expect(svg).toHaveAttribute('aria-describedby', svg!.querySelector('desc')!.id)
      expect(explicit.container.firstElementChild).toHaveAttribute('aria-label', 'Sales trend')
      explicit.unmount()

      const titled = renderWithProps(Chart, {
        data,
        ...defaultSize,
        title: 'Monthly sales'
      })
      expect(titled.container.querySelector('svg')).toHaveAttribute('aria-label', 'Monthly sales')
      titled.unmount()

      const zh = renderWithProps(Chart, { data, ...defaultSize, locale: zhCN })
      expect(zh.container.querySelector('svg')).toHaveAttribute(
        'aria-label',
        _name === 'LineChart' ? '折线图' : '散点图'
      )
      zh.unmount()

      const html = renderToString(<Chart data={data} {...defaultSize} aria-label="Sales trend" />)
      expect(html).toContain('aria-label="Sales trend"')
    }
  )

  it('names an untitled line chart from the zh-CN locale, including SSR', () => {
    const props = { data: basicData, ...defaultSize, responsive: false }
    const { container } = render(
      <ConfigProvider locale={zhCN}>
        <LineChart {...props} />
      </ConfigProvider>
    )
    expect(container.querySelector('svg')).toHaveAttribute('aria-label', '折线图')
    const html = renderToString(
      <ConfigProvider locale={zhCN}>
        <LineChart {...props} />
      </ConfigProvider>
    )
    expect(html).toContain('aria-label="折线图"')
  })
})
