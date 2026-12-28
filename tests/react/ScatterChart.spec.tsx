import { describe, it, expect, vi } from 'vitest'
import { act, fireEvent, waitFor } from '@testing-library/react'
import { ScatterChart } from '@expcat/tigercat-react/ScatterChart'
import { renderWithProps, expectNoA11yViolations } from '../utils/render-helpers-react'
import { zhCN } from '../../packages/core/src/utils/i18n/locales/zh-CN'

const defaultSize = { width: 240, height: 160 }

describe('ScatterChart', () => {
  it.each(['circle', 'square'] as const)(
    'moves %s focus and tab stop with only a click handler',
    (pointStyle) => {
      const { container } = renderWithProps(ScatterChart, {
        ...defaultSize,
        data: [
          { x: 10, y: 20 },
          { x: 30, y: 40 }
        ],
        pointStyle,
        onPointClick: vi.fn()
      })
      const [first, second] = container.querySelectorAll<SVGElement>('[data-point-index]')
      act(() => first.focus())
      fireEvent.keyDown(first, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(second)
      expect(first).toHaveAttribute('tabindex', '-1')
      expect(second).toHaveAttribute('tabindex', '0')
    }
  )

  it('renders points', () => {
    const { container } = renderWithProps(ScatterChart, {
      data: [
        { x: 10, y: 20 },
        { x: 20, y: 30 },
        { x: 30, y: 40 }
      ],
      ...defaultSize
    })

    expect(container.querySelectorAll('circle')).toHaveLength(3)
  })

  it('passes basic a11y checks', async () => {
    const { container } = renderWithProps(ScatterChart, {
      data: [{ x: 10, y: 20 }],
      title: 'Stores'
    })

    await expectNoA11yViolations(container)
  })

  it('localizes generated point and legend aria labels', () => {
    const { container } = renderWithProps(ScatterChart, {
      data: [{ x: 10, y: 20 }],
      showLegend: true,
      locale: zhCN,
      ...defaultSize
    })

    expect(container.querySelector('[data-chart-legend="true"]')).toHaveAttribute(
      'aria-label',
      '图表图例'
    )
  })

  it('renders empty state with no data', () => {
    const { container } = renderWithProps(ScatterChart, {
      data: [],
      ...defaultSize
    })

    expect(container.querySelectorAll('circle')).toHaveLength(0)
    expect(container.querySelector('svg')).toBeTruthy()
  })
  describe('interaction', () => {
    const interactiveData = [
      { x: 10, y: 20, label: 'Point A' },
      { x: 30, y: 40, label: 'Point B' },
      { x: 50, y: 60, label: 'Point C' }
    ]

    it('adds cursor-pointer class when hoverable', () => {
      const { container } = renderWithProps(ScatterChart, {
        data: interactiveData,
        hoverable: true,
        ...defaultSize
      })

      expect(container.querySelector('circle')?.getAttribute('class')).toContain('cursor-pointer')
    })

    it('renders legend when showLegend is true', () => {
      const { container } = renderWithProps(ScatterChart, {
        data: interactiveData,
        showLegend: true,
        ...defaultSize
      })

      expect(container.querySelector('[data-chart-legend="true"]')).toBeTruthy()
    })
  })

  describe('pointStyle and animated', () => {
    const diamondData = [
      { x: 10, y: 25 },
      { x: 55, y: 75 }
    ]

    it('keeps animated points hidden when their legend item is toggled off', async () => {
      const { container } = renderWithProps(ScatterChart, {
        data: diamondData,
        animated: true,
        showLegend: true,
        selectable: true,
        ...defaultSize
      })
      const [first, second] = container.querySelectorAll('[data-point-index]')
      await waitFor(() => expect(first).toHaveClass('tiger-scatter-entrance'))

      fireEvent.click(container.querySelector('[data-legend-item]')!)

      expect(first).toHaveAttribute('opacity', '0')
      expect(first).not.toHaveClass('tiger-scatter-entrance')
      expect(second).toHaveClass('tiger-scatter-entrance')
    })

    it('keeps distinct SVG translates for animated diamond points', async () => {
      const { container } = renderWithProps(ScatterChart, {
        data: diamondData,
        pointStyle: 'diamond',
        animated: true,
        ...defaultSize
      })

      await waitFor(() => {
        const points = container.querySelectorAll('[data-point-index]')
        expect(points).toHaveLength(2)
        expect([...points].every((el) => el.classList.contains('tiger-scatter-entrance'))).toBe(
          true
        )
      })

      const points = [...container.querySelectorAll('[data-point-index]')]
      expect(container.querySelectorAll('path[data-point-index]')).toHaveLength(2)

      const translates = points.map(readPointTranslate)
      const keys = new Set(translates.map(([x, y]) => `${x},${y}`))
      expect(keys.size).toBe(translates.length)
      expect(translates.every(([x, y]) => x === 0 && y === 0)).toBe(false)
    })

    it('keeps numeric cx/cy on animated circle points', async () => {
      const { container } = renderWithProps(ScatterChart, {
        data: diamondData,
        animated: true,
        ...defaultSize
      })

      await waitFor(() => {
        const circles = container.querySelectorAll('circle[data-point-index]')
        expect(circles).toHaveLength(2)
        expect([...circles].every((el) => el.classList.contains('tiger-scatter-entrance'))).toBe(
          true
        )
      })

      const circles = [...container.querySelectorAll('circle[data-point-index]')]
      const cxs = circles.map((el) => Number(el.getAttribute('cx')))
      const cys = circles.map((el) => Number(el.getAttribute('cy')))
      expect(cxs.every(Number.isFinite)).toBe(true)
      expect(cys.every(Number.isFinite)).toBe(true)
      expect(cxs.every((n) => n === 0) && cys.every((n) => n === 0)).toBe(false)
    })

    it('translates non-animated diamond points without the entrance class', () => {
      const { container } = renderWithProps(ScatterChart, {
        data: diamondData,
        pointStyle: 'diamond',
        ...defaultSize
      })

      const points = [...container.querySelectorAll('[data-point-index]')]
      expect(points).toHaveLength(2)
      points.forEach((el) => {
        expect(el.classList.contains('tiger-scatter-entrance')).toBe(false)
      })

      const translates = points.map(readPointTranslate)
      const keys = new Set(translates.map(([x, y]) => `${x},${y}`))
      expect(keys.size).toBe(translates.length)
      expect(translates.every(([x, y]) => x === 0 && y === 0)).toBe(false)
    })
  })

  it('fires onPointClick without selectable and keeps item.color under gradient', () => {
    const onPointClick = vi.fn()
    const { container } = renderWithProps(ScatterChart, {
      data: [{ x: 10, y: 20, color: '#abc' }],
      gradient: true,
      onPointClick,
      ...defaultSize
    })
    const point = container.querySelector('circle[data-point-index]')!
    expect(point.getAttribute('fill')).toMatch(/^url\(#tiger-scatter-grad-/)
    fireEvent.click(point)
    expect(onPointClick).toHaveBeenCalledWith(0, expect.objectContaining({ x: 10, y: 20 }))
  })

  it('shares radial gradients by point color and keeps solid fill when gradient is off', () => {
    const data = [
      { x: 1, y: 2, color: '#0ea5e9', size: 6 },
      { x: 3, y: 4, color: 'var(--tiger-primary)', size: 10 },
      { x: 5, y: 6, color: '#0ea5e9', size: 14 }
    ]
    const { container, rerender } = renderWithProps(ScatterChart, {
      data,
      gradient: true,
      pointStyle: 'diamond',
      ...defaultSize
    })
    const svg = container.querySelector('svg')!
    expect(svg.querySelectorAll('defs > radialGradient')).toHaveLength(2)
    const paths = Array.from(container.querySelectorAll('path[data-point-index]'))
    const fills = paths.map((p) => p.getAttribute('fill'))
    expect(fills[0]).toBe(fills[2])
    expect(fills[0]).not.toBe(fills[1])
    for (const fill of fills) {
      const grad = svg.querySelector('#' + fill!.slice(5, -1))!
      expect(grad).not.toBeNull()
      expect(grad.querySelectorAll('stop')[1].getAttribute('stop-color')).toBe(
        grad.querySelectorAll('stop')[2].getAttribute('stop-color')
      )
    }
    rerender(<ScatterChart data={data} gradient={false} pointStyle="diamond" {...defaultSize} />)
    expect(container.querySelectorAll('radialGradient')).toHaveLength(0)
    expect(
      Array.from(container.querySelectorAll('path[data-point-index]')).map((p) =>
        p.getAttribute('fill')
      )
    ).toEqual(['#0ea5e9', 'var(--tiger-primary)', '#0ea5e9'])
  })

  it('localizes the tooltip when a point has no label', () => {
    const { container } = renderWithProps(ScatterChart, {
      data: [{ x: 10, y: 20 }],
      locale: zhCN,
      ...defaultSize
    })
    fireEvent.mouseEnter(container.querySelector('circle[data-point-index]')!)
    expect(document.body.querySelector('[data-chart-tooltip]')?.textContent).toContain('第 1 个点')
  })
  it('ignores hover and click on legend-hidden marks', async () => {
    const onHover = vi.fn()
    const onClick = vi.fn()
    const { container } = renderWithProps(ScatterChart, {
      data: [
        { x: 1, y: 10 },
        { x: 2, y: 20 }
      ],
      showLegend: true,
      hoverable: true,
      selectable: true,
      onHoveredIndexChange: onHover,
      onPointClick: onClick
    })
    fireEvent.click(container.querySelector('[data-legend-item]')!)
    onHover.mockClear()
    const hidden = container.querySelector('[data-point-index="0"]')!
    fireEvent.mouseEnter(hidden)
    fireEvent.click(hidden)
    expect(onHover).not.toHaveBeenCalled()
    expect(onClick).not.toHaveBeenCalled()
    expect(hidden).toHaveAttribute('pointer-events', 'none')
    expect(hidden).not.toHaveAttribute('tabindex')
  })

  it('names the svg from the title or the zh-CN scatter label', () => {
    const untitled = renderWithProps(ScatterChart, {
      data: [{ x: 10, y: 20 }],
      locale: zhCN,
      ...defaultSize
    })
    expect(untitled.container.querySelector('svg')).toHaveAttribute('aria-label', '散点图')
    untitled.unmount()

    const titled = renderWithProps(ScatterChart, {
      data: [{ x: 10, y: 20 }],
      locale: zhCN,
      title: '季度',
      ...defaultSize
    })
    expect(titled.container.querySelector('svg')).toHaveAttribute('aria-label', '季度')
  })

  it('keeps legend items as divs when only a point click handler is set', () => {
    const onPointClick = vi.fn()
    const { container } = renderWithProps(ScatterChart, {
      data: [
        { x: 10, y: 20 },
        { x: 30, y: 40 }
      ],
      showLegend: true,
      onPointClick,
      ...defaultSize
    })
    const items = [...container.querySelectorAll('[data-legend-item]')]
    expect(items.length).toBeGreaterThan(0)
    items.forEach((item) => expect(item.tagName).toBe('DIV'))
    fireEvent.click(container.querySelector('[data-point-index="0"]')!)
    expect(onPointClick).toHaveBeenCalledTimes(1)
  })
})

function readPointTranslate(el: Element): [number, number] {
  const transform =
    el.getAttribute('transform') ?? el.parentElement?.getAttribute('transform') ?? ''
  const match = /translate\(\s*(-?[\d.]+)\s*(?:,|\s)\s*(-?[\d.]+)\s*\)/.exec(transform)
  expect(match, `expected translate() on point or wrapper, got "${transform}"`).toBeTruthy()
  return [Number(match![1]), Number(match![2])]
}
