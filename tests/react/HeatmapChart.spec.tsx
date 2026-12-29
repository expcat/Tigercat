/**
 * @vitest-environment happy-dom
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToString } from 'react-dom/server'
import { HeatmapChart } from '@expcat/tigercat-react/HeatmapChart'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { renderWithProps, expectNoA11yViolations } from '../utils/render-helpers-react'
import { layoutHeatmap, getHeatmapCellIndexAtPoint } from '@expcat/tigercat-core'
import { act, fireEvent, render } from '@testing-library/react'

const data = [
  { x: 'A', y: 'One', value: 1 },
  { x: 'B', y: 'One', value: 2 },
  { x: 'A', y: 'Two', value: 3 },
  { x: 'B', y: 'Two', value: 4 }
]

const defaultProps = {
  width: 200,
  height: 160,
  padding: 20,
  data,
  xLabels: ['A', 'B'],
  yLabels: ['One', 'Two']
}

function createCanvasContextMock() {
  return {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    setTransform: vi.fn(),
    textAlign: 'start',
    textBaseline: 'alphabetic',
    font: '',
    globalAlpha: 1,
    fillStyle: ''
  }
}

describe('HeatmapChart', () => {
  it.each(['auto', 'canvas'] as const)(
    'exposes every formatted cell value in a readable table in %s DOM and SSR',
    (renderMode) => {
      const props = { ...defaultProps, renderMode, valueFormatter: (value: number) => `${value}%` }
      const { container } = renderWithProps(HeatmapChart, props)
      const ssr = document.createElement('div')
      ssr.innerHTML = renderToString(<HeatmapChart {...props} />)

      for (const root of [container, ssr]) {
        const table = root.querySelector('[data-heatmap-table]')
        expect(table).toHaveClass('sr-only')
        expect(Array.from(table!.querySelectorAll('tbody td'), (cell) => cell.textContent)).toEqual(
          ['1%', '2%', '3%', '4%']
        )
      }
    }
  )

  it.each(['svg', 'canvas'] as const)(
    'moves the %s cell tab stop without tooltip tracking',
    (renderMode) => {
      const { container } = renderWithProps(HeatmapChart, {
        ...defaultProps,
        renderMode,
        showTooltip: false,
        onCellClick: vi.fn()
      })
      if (renderMode === 'canvas') {
        const canvas = container.querySelector<HTMLCanvasElement>('[data-heatmap-canvas]')!
        act(() => canvas.focus())
        fireEvent.keyDown(canvas, { key: 'ArrowRight' })
        expect(canvas).toHaveAttribute('aria-label', expect.stringContaining('B × One: 2'))
      } else {
        const [first, second] = container.querySelectorAll<SVGElement>('[data-heatmap-cell]')
        act(() => first.focus())
        fireEvent.keyDown(first, { key: 'ArrowRight' })
        expect(document.activeElement).toBe(second)
        expect(first).toHaveAttribute('tabindex', '-1')
        expect(second).toHaveAttribute('tabindex', '0')
      }
    }
  )

  let context: ReturnType<typeof createCanvasContextMock>

  beforeEach(() => {
    context = createCanvasContextMock()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders svg cells by default for small heatmaps', () => {
    const { container } = renderWithProps(HeatmapChart, defaultProps)

    expect(container.querySelector('[data-heatmap-canvas]')).toBeNull()
    expect(container.querySelectorAll('[data-heatmap-cell]')).toHaveLength(4)
  })

  it('uses canvas when auto mode exceeds the threshold', () => {
    const { container } = renderWithProps(HeatmapChart, {
      ...defaultProps,
      canvasThreshold: 3,
      cellRadius: 0
    })

    const canvas = container.querySelector('[data-heatmap-canvas]')

    expect(canvas).toBeTruthy()
    expect(canvas).toHaveAttribute('data-heatmap-render-mode', 'canvas')
    expect(container.querySelectorAll('[data-heatmap-cell]')).toHaveLength(0)
    expect(context.fillRect).toHaveBeenCalled()
  })

  it('honors explicit svg mode even above the threshold', () => {
    const { container } = renderWithProps(HeatmapChart, {
      ...defaultProps,
      renderMode: 'svg',
      canvasThreshold: 3
    })

    expect(container.querySelector('[data-heatmap-canvas]')).toBeNull()
    expect(container.querySelectorAll('[data-heatmap-cell]')).toHaveLength(4)
  })

  it('renders x and y axis labels', () => {
    const { container } = renderWithProps(HeatmapChart, defaultProps)
    const texts = Array.from(container.querySelectorAll('text')).map((t) => t.textContent)
    expect(texts).toEqual(expect.arrayContaining(['A', 'B', 'One', 'Two']))
  })

  it('renders cells with showValues enabled', () => {
    const { container } = renderWithProps(HeatmapChart, {
      ...defaultProps,
      showValues: true
    })

    const texts = Array.from(container.querySelectorAll('text')).map((t) => t.textContent)
    expect(texts).toEqual(expect.arrayContaining(['1', '2', '3', '4']))
  })

  it('formats cell values with valueFormatter', () => {
    const { container } = renderWithProps(HeatmapChart, {
      ...defaultProps,
      showValues: true,
      valueFormatter: (v: number) => `${v}%`
    })

    const texts = Array.from(container.querySelectorAll('text')).map((t) => t.textContent)
    expect(texts).toEqual(expect.arrayContaining(['1%', '2%', '3%', '4%']))
  })

  it('renders empty data without errors', () => {
    const { container } = renderWithProps(HeatmapChart, {
      ...defaultProps,
      data: [],
      xLabels: [],
      yLabels: []
    })

    expect(container.querySelectorAll('[data-heatmap-cell]')).toHaveLength(0)
  })

  it('keeps the user cellRadius on the SVG attribute', () => {
    const { container } = renderWithProps(HeatmapChart, {
      ...defaultProps,
      cellRadius: 8
    })
    const cell = container.querySelector('[data-heatmap-cell]')
    expect(cell).toHaveAttribute('rx', '8')
    expect((cell as SVGRectElement).style.rx).toBe('')
  })

  it('applies className on the outer wrapper', () => {
    const { container } = renderWithProps(HeatmapChart, {
      ...defaultProps,
      className: 'my-heatmap'
    })
    expect(container.firstElementChild).toHaveClass('my-heatmap')
  })

  it('passes basic a11y checks', async () => {
    const { container } = renderWithProps(HeatmapChart, { ...defaultProps, title: 'Traffic' })
    await expectNoA11yViolations(container)
  })

  it('hides decorative cells from the accessibility tree by default', () => {
    const { container } = renderWithProps(HeatmapChart, defaultProps)
    const cell = container.querySelector('[data-heatmap-cell]')
    expect(cell).toHaveAttribute('aria-hidden', 'true')
    expect(cell).not.toHaveAttribute('role')
  })

  it('uses a single tab stop when selectable', () => {
    const { container } = renderWithProps(HeatmapChart, { ...defaultProps, selectable: true })
    const cells = container.querySelectorAll('[data-heatmap-cell]')
    expect(cells[0]).toHaveAttribute('role', 'button')
    expect(cells[0]).toHaveAttribute('tabindex', '0')
    expect(cells[1]).toHaveAttribute('tabindex', '-1')
  })

  it('opens the default tooltip on cell hover without hoverable', () => {
    const { container } = renderWithProps(HeatmapChart, defaultProps)

    fireEvent.mouseEnter(container.querySelector('[data-heatmap-cell]')!)
    const tooltip = document.body.querySelector('[data-chart-tooltip]')
    expect(tooltip).toBeTruthy()
    expect(tooltip).toHaveAttribute('role', 'tooltip')
    expect(tooltip?.className).not.toContain('opacity-0')
    expect(tooltip?.textContent).toContain('A × One: 1')
  })

  it('fires cell click for the drawn cell without selectable', () => {
    const onCellClick = vi.fn()
    const columnMajor = [
      { x: 'A', y: 'One', value: 1 },
      { x: 'A', y: 'Two', value: 3 },
      { x: 'B', y: 'One', value: 2 },
      { x: 'B', y: 'Two', value: 4 }
    ]
    const { container } = renderWithProps(HeatmapChart, {
      ...defaultProps,
      data: columnMajor,
      onCellClick
    })
    fireEvent.click(container.querySelectorAll('[data-heatmap-cell]')[1])
    expect(onCellClick).toHaveBeenCalledWith(1, { x: 'B', y: 'One', value: 2 })
  })

  it('passes null for a missing cell', () => {
    const onCellClick = vi.fn()
    const { container } = renderWithProps(HeatmapChart, {
      ...defaultProps,
      data: [{ x: 'A', y: 'One', value: 1 }],
      onCellClick
    })
    fireEvent.click(container.querySelectorAll('[data-heatmap-cell]')[1])
    expect(onCellClick).toHaveBeenCalledWith(1, null)
  })

  it('uses zh-CN tooltip copy from ConfigProvider', () => {
    const { container } = render(
      <ConfigProvider locale={zhCN}>
        <HeatmapChart {...defaultProps} />
      </ConfigProvider>
    )
    fireEvent.mouseEnter(container.querySelector('[data-heatmap-cell]')!)
    expect(document.body.querySelector('[role="tooltip"]')?.textContent).toContain('A × One：1')
  })

  it('places row labels on the inline-end side when direction is rtl', () => {
    const { container } = render(
      <ConfigProvider dir="rtl">
        <HeatmapChart {...defaultProps} responsive={false} />
      </ConfigProvider>
    )
    const label = (text: string) =>
      [...container.querySelectorAll('text')].find((node) => node.textContent === text)
    const row = label('One')
    const leftColumn = label('A')
    const rightColumn = label('B')
    expect(row).toHaveAttribute('text-anchor', 'start')
    expect(Number(row?.getAttribute('x'))).toBeGreaterThan(Number(rightColumn?.getAttribute('x')))
    expect(Number(leftColumn?.getAttribute('x'))).toBeLessThan(
      Number(rightColumn?.getAttribute('x'))
    )
  })

  it('names an untitled heatmap from the zh-CN locale', () => {
    const { container } = render(
      <ConfigProvider locale={zhCN}>
        <HeatmapChart {...defaultProps} responsive={false} />
      </ConfigProvider>
    )
    expect(container.querySelector('svg')).toHaveAttribute('aria-label', '热力图')
  })

  it('reuses formatted table cells across same-cell tooltip moves and refreshes on inputs', async () => {
    const valueFormatter = vi.fn((v: number) => `${v}%`)
    const tooltipFormatter = (datum: { value: number } | null, index: number) =>
      `${index}:${datum?.value}`
    const canvasProps = {
      ...defaultProps,
      width: 400,
      height: 300,
      renderMode: 'canvas' as const,
      showValues: false,
      valueFormatter,
      tooltipFormatter
    }
    const { container, rerender } = render(<HeatmapChart {...canvasProps} responsive={false} />)
    const canvas = container.querySelector<HTMLCanvasElement>('[data-heatmap-canvas]')!
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 400,
      height: 300,
      right: 400,
      bottom: 300,
      x: 0,
      y: 0,
      toJSON: () => ({})
    })
    const tableCells = () =>
      Array.from(
        container.querySelectorAll('[data-heatmap-table] tbody td'),
        (td) => td.textContent
      )
    expect(tableCells()).toEqual(['1%', '2%', '3%', '4%'])

    fireEvent.mouseMove(canvas, { clientX: 60, clientY: 60 })
    for (let i = 0; i < 3; i++) {
      await act(async () => {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      })
    }
    valueFormatter.mockClear()

    for (const [clientX, clientY] of [
      [80, 62],
      [95, 78]
    ]) {
      fireEvent.mouseMove(canvas, { clientX, clientY })
      for (let i = 0; i < 3; i++) {
        await act(async () => {
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        })
      }
      expect(tableCells()).toEqual(['1%', '2%', '3%', '4%'])
      expect(valueFormatter.mock.calls.map((c) => c[0])).not.toContain(4)
    }
    expect(valueFormatter.mock.calls.length).toBeGreaterThan(0)
    expect(valueFormatter.mock.calls.length).toBeLessThan(20)

    rerender(
      <HeatmapChart
        {...canvasProps}
        data={data.map((d) => ({ ...d, value: d.value + 10 }))}
        xLabels={['B', 'A']}
        responsive={false}
      />
    )
    expect(tableCells()).toEqual(['12%', '11%', '14%', '13%'])

    const nextFormatter = (v: number) => `#${v}`
    rerender(<HeatmapChart {...canvasProps} valueFormatter={nextFormatter} responsive={false} />)
    expect(tableCells()).toEqual(['#1', '#2', '#3', '#4'])
  })

  it('hits canvas cells from the prepared grid without rescanning cells per pointer event', () => {
    const cols = 50
    const rows = 50
    const width = 500
    const height = 400
    const cellGap = 3
    const xLabels = Array.from({ length: cols }, (_, i) => `X${i}`)
    const yLabels = Array.from({ length: rows }, (_, i) => `Y${i}`)
    const data = []
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if ((r * 5 + c) % 7 === 0) continue
        data.push({ x: xLabels[c], y: yLabels[r], value: r * cols + c })
      }
    }
    const layout = layoutHeatmap(data, { xLabels, yLabels, width, height, cellGap })
    const onCellClick = vi.fn()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const { container } = render(
      <HeatmapChart
        width={width}
        height={height}
        padding={0}
        responsive={false}
        data={data}
        xLabels={xLabels}
        yLabels={yLabels}
        cellGap={cellGap}
        renderMode="canvas"
        hoverable
        onCellClick={onCellClick}
      />
    )
    const canvas = container.querySelector<HTMLCanvasElement>('[data-heatmap-canvas]')!
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width,
      height,
      right: width,
      bottom: height,
      x: 0,
      y: 0,
      toJSON: () => ({})
    })

    const target = layout.cells[5 * cols + 10]
    const moves = [
      [target.x + 1, target.y + 1],
      [target.x + 2, target.y + 2],
      [target.x + 2, target.y + 2],
      [target.x + target.w + 0.5, target.y + target.h / 2]
    ]
    const clicks = [
      [target.x + target.w / 2, target.y + target.h / 2],
      [target.x + target.w, target.y + target.h / 2],
      [target.x + target.w + 1, target.y + target.h / 2],
      [layout.cells[0].x + 1, layout.cells[0].y + 1],
      [-2, -2]
    ]
    const expectedClicks = clicks.flatMap(([x, y]) => {
      const index = getHeatmapCellIndexAtPoint(layout.cells, x, y)
      return index === null ? [] : [[index, layout.cells[index]?.datum?.value ?? null]]
    })
    const hoverCell = layout.cells[8 * cols + 11]
    const origFind = Array.prototype.find
    const origIter = Array.prototype[Symbol.iterator]
    let findCalls = 0
    let iteratedCells = 0
    const isGrid = (arr: unknown[]): boolean =>
      arr.length === cols * rows && Boolean(arr[0]) && 'heat' in (arr[0] as object)
    let runError: unknown = null
    Array.prototype.find = function (this: unknown[], cb: unknown, ...rest: unknown[]) {
      if (Array.isArray(this) && isGrid(this)) findCalls++
      return origFind.apply(this, [cb, ...rest] as Parameters<typeof Array.prototype.find>)
    } as typeof Array.prototype.find
    Array.prototype[Symbol.iterator] = function (this: unknown[]) {
      const it = origIter.call(this)
      if (!Array.isArray(this) || !isGrid(this)) return it
      return {
        next: (...args: [] | [undefined]) => {
          const res = it.next(...(args as []))
          if (!res.done) iteratedCells++
          return res
        },
        return: (value?: unknown) => {
          it.return?.()
          return { value, done: true }
        },
        [Symbol.iterator]() {
          return this
        }
      } as IterableIterator<unknown>
    }
    try {
      act(() => {
        for (const [x, y] of moves) {
          canvas.dispatchEvent(
            new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: y })
          )
        }
        for (const [x, y] of clicks) {
          canvas.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }))
        }
        canvas.dispatchEvent(
          new MouseEvent('mousemove', {
            bubbles: true,
            clientX: hoverCell.x + hoverCell.w / 2,
            clientY: hoverCell.y + hoverCell.h / 2
          })
        )
      })
    } catch (error) {
      runError = error
    } finally {
      Array.prototype.find = origFind
      Array.prototype[Symbol.iterator] = origIter
    }

    expect(runError).toBeNull()
    expect(onCellClick.mock.calls.map(([i, d]) => [i, d?.value ?? null])).toEqual(expectedClicks)
    expect(hoverCell.empty).toBe(false)
    expect(canvas.getAttribute('aria-label')).toBe(
      `${hoverCell.xLabel} × ${hoverCell.yLabel}: ${hoverCell.value}`
    )
    expect(findCalls).toBe(0)
    expect(iteratedCells).toBe(0)
  })
})
