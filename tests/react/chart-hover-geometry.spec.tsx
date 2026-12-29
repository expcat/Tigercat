/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, afterEach } from 'vitest'
import React from 'react'
import { fireEvent, render } from '@testing-library/react'
import { LineChart } from '@expcat/tigercat-react/LineChart'
import { AreaChart } from '@expcat/tigercat-react/AreaChart'
import { BarChart } from '@expcat/tigercat-react/BarChart'
import { ScatterChart } from '@expcat/tigercat-react/ScatterChart'
import { getScatterPointPath } from '@expcat/tigercat-core'

const layoutCalls = vi.hoisted(() => ({ line: 0, area: 0, bar: 0, scatter: 0, linePath: 0 }))
vi.mock('@expcat/tigercat-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@expcat/tigercat-core')>()
  return {
    ...actual,
    layoutLineSeries: (...args: Parameters<typeof actual.layoutLineSeries>) => {
      layoutCalls.line += 1
      return actual.layoutLineSeries(...args)
    },
    layoutAreaSeries: (...args: Parameters<typeof actual.layoutAreaSeries>) => {
      layoutCalls.area += 1
      return actual.layoutAreaSeries(...args)
    },
    layoutBarRects: (...args: Parameters<typeof actual.layoutBarRects>) => {
      layoutCalls.bar += 1
      return actual.layoutBarRects(...args)
    },
    layoutScatterPoints: (...args: Parameters<typeof actual.layoutScatterPoints>) => {
      layoutCalls.scatter += 1
      return actual.layoutScatterPoints(...args)
    },
    createLinePath: (...args: Parameters<typeof actual.createLinePath>) => {
      layoutCalls.linePath += 1
      return actual.createLinePath(...args)
    }
  }
})

const cats = Array.from({ length: 30 }, (_, i) => ({ x: `C${i}`, y: i + 5 }))
const series = [
  { name: 'S0', data: cats },
  { name: 'S1', data: cats.map((d) => ({ x: d.x, y: d.y * 0.6 })) }
]
const size = {
  width: 480,
  height: 260,
  responsive: false,
  animated: false,
  hoverable: true,
  showTooltip: false,
  showLegend: true
}

function resetCalls() {
  layoutCalls.line = 0
  layoutCalls.area = 0
  layoutCalls.bar = 0
  layoutCalls.scatter = 0
  layoutCalls.linePath = 0
}

function geomSnapshot(svg: SVGSVGElement) {
  return Array.from(svg.querySelectorAll('path[d], [data-point-index], [data-bar-index]'), (el) =>
    [
      el.tagName,
      el.getAttribute('d') ?? '',
      el.getAttribute('x') ?? '',
      el.getAttribute('y') ?? '',
      el.getAttribute('cx') ?? '',
      el.getAttribute('cy') ?? '',
      el.getAttribute('width') ?? '',
      el.getAttribute('height') ?? ''
    ].join('|')
  ).join('\n')
}

function opacitiesOf(nodes: Element[]) {
  return nodes.map((el) => el.getAttribute('opacity') ?? 'none')
}

describe('chart hover geometry stability (O205)', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('does not re-run Line, Area or Bar layout on hover, selection, legend toggle or click', () => {
    for (const kind of ['line', 'area', 'bar'] as const) {
      const onSeriesClick = vi.fn()
      const onBarClick = vi.fn()
      const Chart = kind === 'line' ? LineChart : kind === 'area' ? AreaChart : BarChart
      const props =
        kind === 'bar'
          ? { ...size, data: cats, showValueLabels: true, selectable: true, onBarClick }
          : { ...size, series, selectable: true, onSeriesClick }
      const { container, rerender, unmount } = render(<Chart {...(props as never)} />)
      const svg = container.querySelector('svg')!
      const marks =
        kind === 'bar'
          ? Array.from(container.querySelectorAll('rect[data-bar-index]'))
          : Array.from(container.querySelectorAll(`g[data-series-type="${kind}"]`))
      const labels = Array.from(container.querySelectorAll('[data-value-label]'))
      expect(marks.length).toBeGreaterThan(1)
      const markIndex = (el: Element) =>
        kind === 'bar'
          ? Number(el.getAttribute('data-bar-index'))
          : el.getAttribute('data-series-name') === 'S0'
            ? 0
            : 1
      const geomBefore = geomSnapshot(svg)
      resetCalls()

      const hoveredTarget = marks.find((el) => markIndex(el) === 1)!
      const leftTarget = marks.find((el) => markIndex(el) !== 1)!
      fireEvent.mouseEnter(hoveredTarget)
      expect(marks.map((el) => el.getAttribute('opacity'))).toEqual(
        marks.map((el) => (markIndex(el) === 1 ? '1' : '0.25'))
      )
      if (kind === 'bar') {
        expect(opacitiesOf(labels).every((o) => o === '1' || o === '0.25')).toBe(true)
        expect(opacitiesOf(labels)).toContain('0.25')
      }
      fireEvent.mouseLeave(hoveredTarget)
      expect(opacitiesOf(marks)).toEqual(marks.map(() => 'none'))

      rerender(<Chart {...({ ...props, selectedIndex: 0, hoveredIndex: 1 } as never)} />)
      expect(marks.map((el) => el.getAttribute('opacity'))).toEqual(
        marks.map((el) => (markIndex(el) === 0 ? '1' : '0.25'))
      )
      rerender(<Chart {...({ ...props, selectedIndex: null, hoveredIndex: 1 } as never)} />)
      expect(marks.map((el) => el.getAttribute('opacity'))).toEqual(
        marks.map((el) => (markIndex(el) === 1 ? '1' : '0.25'))
      )

      fireEvent.click(leftTarget)
      if (kind === 'bar') {
        expect(onBarClick).toHaveBeenCalledWith(
          markIndex(leftTarget),
          expect.objectContaining({ x: `C${markIndex(leftTarget)}` })
        )
      } else {
        expect(onSeriesClick).toHaveBeenCalledWith(
          markIndex(leftTarget),
          expect.objectContaining({ name: markIndex(leftTarget) === 0 ? 'S0' : 'S1' })
        )
      }

      const legendItems = container.querySelectorAll('[data-legend-item]')
      expect(legendItems.length).toBeGreaterThan(0)
      if (kind !== 'bar') {
        const s0Mark = marks.find((el) => markIndex(el) === 0)!
        fireEvent.click(legendItems[0])
        expect(s0Mark.getAttribute('opacity')).toBe('0')
        fireEvent.click(legendItems[0])
        expect(s0Mark.getAttribute('opacity')).toBe('0.25')
      }

      expect(layoutCalls[kind]).toBe(0)
      expect(layoutCalls.linePath).toBe(0)
      expect(geomSnapshot(svg)).toBe(geomBefore)
      unmount()
    }
  })

  it('re-renders only Scatter hover radius, outline and opacity without re-running point layout', () => {
    for (const pointStyle of ['circle', 'square', 'diamond'] as const) {
      const onPointClick = vi.fn()
      const data = cats.slice(0, 6).map((d, i) => ({ x: i, y: d.y, label: `P${i}` }))
      const props = { ...size, data, pointStyle, pointSize: 6, selectable: true, onPointClick }
      const { container, rerender, unmount } = render(<ScatterChart {...props} />)
      const _svg = container.querySelector('svg')!
      const points = Array.from(container.querySelectorAll('[data-point-index]'))
      expect(points).toHaveLength(6)
      const beforeD = points.map((el) => el.getAttribute('d'))
      const beforeXY = points.map((el) =>
        [
          el.getAttribute('cx'),
          el.getAttribute('cy'),
          el.parentElement?.getAttribute('transform')
        ].join('|')
      )
      resetCalls()

      fireEvent.mouseEnter(points[1])
      for (let i = 0; i < points.length; i++) {
        const hovered = i === 1
        const r = hovered ? 8 : 6
        expect(points[i].getAttribute('opacity')).toBe(hovered ? '1' : '0.25')
        if (pointStyle === 'circle') {
          expect(points[i].getAttribute('r')).toBe(String(r))
        } else {
          expect(points[i].getAttribute('d')).toBe(getScatterPointPath(pointStyle, r))
        }
      }

      rerender(<ScatterChart {...props} selectedIndex={2} />)
      for (let i = 0; i < points.length; i++) {
        expect(points[i].getAttribute('opacity')).toBe(i === 2 ? '1' : '0.25')
      }
      const rUnderSelection = pointStyle === 'circle' ? '8' : null
      if (pointStyle === 'circle') {
        expect(points[1].getAttribute('r')).toBe(rUnderSelection)
        expect(points[2].getAttribute('r')).toBe('6')
      } else {
        expect(points[1].getAttribute('d')).toBe(getScatterPointPath(pointStyle, 8))
        expect(points[2].getAttribute('d')).toBe(getScatterPointPath(pointStyle, 6))
      }

      fireEvent.click(points[1])
      expect(onPointClick).toHaveBeenCalledWith(1, expect.objectContaining({ label: 'P1' }))
      rerender(<ScatterChart {...props} selectedIndex={null} hoveredIndex={null} />)
      expect(opacitiesOf(points)).toEqual(points.map(() => 'none'))
      for (let i = 0; i < points.length; i++) {
        if (pointStyle === 'circle') expect(points[i].getAttribute('r')).toBe('6')
        else expect(points[i].getAttribute('d')).toBe(beforeD[i])
        expect(
          [
            points[i].getAttribute('cx'),
            points[i].getAttribute('cy'),
            points[i].parentElement?.getAttribute('transform')
          ].join('|')
        ).toBe(beforeXY[i])
      }

      expect(layoutCalls.scatter).toBe(0)
      unmount()
    }
  })
})
