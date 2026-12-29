import { reactive } from 'vue'
import { describe, expect, it } from 'vitest'
import {
  commitValidatedCellEdit,
  funnelLayerRatios,
  htmlToMarkdown,
  layoutGroupedOrStackedBars,
  layoutSankey,
  layoutWaterfall,
  narrowWidgetParams,
  sanitizeHtml,
  toggleLegendHidden,
  virtualGridWindow,
  virtualizeMiddleColumns
} from '@expcat/tigercat-core'
import type { TableColumn } from '@expcat/tigercat-core'
import { resolveTableVirtualStrategy } from '../../packages/core/src/utils/w9-data'

describe('w9 data helpers', () => {
  it('keeps one table virtual strategy and leaves variable rows unwindowed', () => {
    expect(resolveTableVirtualStrategy({ virtual: true })).toBe('window')
    expect(resolveTableVirtualStrategy({ virtual: true, variableRowHeight: true })).toBe(
      'passthrough'
    )
    expect(resolveTableVirtualStrategy({ virtual: false })).toBe('passthrough')
  })

  it('virtualizes only the middle columns', () => {
    const columns: TableColumn[] = [
      { key: 'pin', title: 'Pin', width: 80, fixed: 'start' },
      ...Array.from({ length: 8 }, (_, index) => ({
        key: `c${index}`,
        title: `C${index}`,
        width: 120
      }))
    ]
    const slice = virtualizeMiddleColumns({
      columns,
      widths: columns.map((column) => Number(column.width)),
      scrollLeft: 0,
      viewportWidth: 240,
      overscan: 0,
      enabled: true
    })
    expect(slice.active).toBe(true)
    expect(slice.start.map((column) => column.key)).toEqual(['pin'])
    expect(slice.middle.length).toBeLessThan(8)
  })

  it('toggles legend hide without treating it as selection', () => {
    expect(toggleLegendHidden([], '2')).toEqual(['2'])
    expect(toggleLegendHidden(['2'], '2')).toEqual([])
  })

  it('lays out waterfall totals and sankey links', () => {
    const bars = layoutWaterfall([
      { label: 'Open', value: 10, kind: 'total' },
      { label: 'Gain', value: 4, kind: 'increase' },
      { label: 'Loss', value: 3, kind: 'decrease' }
    ])
    expect(bars[0]).toMatchObject({ y0: 0, y1: 10 })
    expect(bars[1]).toMatchObject({ y0: 10, y1: 14 })
    expect(bars[2]).toMatchObject({ y0: 14, y1: 11 })
    const sankey = layoutSankey(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' }
      ],
      [{ source: 'a', target: 'b', value: 5 }],
      400,
      200
    )
    expect(sankey.nodes).toHaveLength(2)
    expect(sankey.links[0].path.startsWith('M')).toBe(true)
    expect(sankey.nodes[0].x).toBeLessThan(sankey.nodes[1].x)

    const cyclic = layoutSankey(
      [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' }
      ],
      [
        { source: 'a', target: 'a', value: 5 },
        { source: 'a', target: 'b', value: 5 },
        { source: 'b', target: 'a', value: 3 }
      ],
      400,
      200
    )
    expect(cyclic.nodes).toHaveLength(2)
    expect(cyclic.links).toHaveLength(3)
    const columnOf = (id: string) => cyclic.nodes.find((node) => node.id === id)?.column
    expect(columnOf('a')).toBe(columnOf('b'))

    const headThenCycle = layoutSankey(
      [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      [
        { source: 'a', target: 'b', value: 5 },
        { source: 'b', target: 'c', value: 5 },
        { source: 'c', target: 'b', value: 5 }
      ],
      400,
      200
    )
    const headColumnOf = (id: string) => headThenCycle.nodes.find((node) => node.id === id)?.column
    expect(headColumnOf('a')).toBe(0)
    expect(headColumnOf('b')).toBe(1)
    expect(headColumnOf('c')).toBe(1)
  })

  it('resolves duplicate, mixed-type, and missing Sankey ids with first-match semantics', () => {
    const nodes = [
      { id: 'dup', label: 'First Label' },
      { id: 'solo' },
      { id: 'dup', label: 'Second Label' },
      { id: 1 as unknown as string, label: 'Numeric One' },
      { id: '1', label: 'String One' }
    ]
    const links = [
      { source: 'dup', target: 'solo', value: 4 },
      { source: 'solo', target: '1', value: 2 },
      { source: '1', target: 'missing', value: 3 },
      { source: 'ghost', target: 'dup', value: 1 }
    ]
    const expectedLtr =
      '{"nodes":[{"id":"dup","label":"First Label","column":0,"x":0,"y":4,"width":20,"height":96},{"id":"dup","label":"First Label","column":0,"x":0,"y":108,"width":20,"height":96},{"id":1,"label":"Numeric One","column":0,"x":0,"y":212,"width":20,"height":24},{"id":"solo","label":"solo","column":1,"x":190,"y":4,"width":20,"height":232},{"id":"1","label":"String One","column":2,"x":380,"y":4,"width":20,"height":232}],"links":[{"source":"dup","target":"solo","value":4,"path":"M 20 156 C 105 156, 105 120, 190 120","width":96},{"source":"solo","target":"1","value":2,"path":"M 210 120 C 295 120, 295 120, 380 120","width":232}]}'
    const expectedRtl =
      '{"nodes":[{"id":"dup","label":"First Label","column":0,"x":380,"y":4,"width":20,"height":96},{"id":"dup","label":"First Label","column":0,"x":380,"y":108,"width":20,"height":96},{"id":1,"label":"Numeric One","column":0,"x":380,"y":212,"width":20,"height":24},{"id":"solo","label":"solo","column":1,"x":190,"y":4,"width":20,"height":232},{"id":"1","label":"String One","column":2,"x":0,"y":4,"width":20,"height":232}],"links":[{"source":"dup","target":"solo","value":4,"path":"M 380 156 C 295 156, 295 120, 210 120","width":96},{"source":"solo","target":"1","value":2,"path":"M 190 120 C 105 120, 105 120, 20 120","width":232}]}'
    expect(JSON.stringify(layoutSankey(nodes, links, 400, 240, 'ltr'))).toBe(expectedLtr)
    expect(JSON.stringify(layoutSankey(reactive(nodes), reactive(links), 400, 240, 'ltr'))).toBe(
      expectedLtr
    )
    expect(JSON.stringify(layoutSankey(nodes, links, 400, 240, 'rtl'))).toBe(expectedRtl)
  })

  it('keeps FIFO column relaxation for wide fan-out chains, long chains, and cycles', () => {
    const branchCount = 12
    const subCount = 3
    const chainLength = 600
    const nodes: Array<{ id: string }> = [{ id: 'root' }]
    const links: Array<{ source: string; target: string; value: number }> = []
    for (let branch = 0; branch < branchCount; branch++) {
      const branchId = `b${branch}`
      nodes.push({ id: branchId })
      links.push({ source: 'root', target: branchId, value: 1 })
      for (let sub = 0; sub < subCount; sub++) {
        const subId = `s${branch}-${sub}`
        nodes.push({ id: subId })
        links.push({ source: branchId, target: subId, value: 1 })
        if (sub === 0) links.push({ source: subId, target: 'join', value: 1 })
      }
    }
    nodes.push({ id: 'join' })
    let previous = 'join'
    for (let step = 0; step < chainLength; step++) {
      const next = `chain-${step}`
      nodes.push({ id: next })
      links.push({ source: previous, target: next, value: 1 })
      previous = next
    }
    // A downstream cycle must stay unconsumed and share the remainder column.
    nodes.push({ id: 'cycle-a' }, { id: 'cycle-b' })
    links.push(
      { source: previous, target: 'cycle-a', value: 1 },
      { source: 'cycle-a', target: 'cycle-b', value: 1 },
      { source: 'cycle-b', target: 'cycle-a', value: 1 }
    )

    const result = layoutSankey(nodes, links, 1200, 400)
    const columns = new Map(result.nodes.map((node) => [node.id, node.column]))
    expect(columns.get('root')).toBe(0)
    for (let branch = 0; branch < branchCount; branch++) {
      expect(columns.get(`b${branch}`)).toBe(1)
      for (let sub = 0; sub < subCount; sub++) {
        expect(columns.get(`s${branch}-${sub}`)).toBe(2)
      }
    }
    expect(columns.get('join')).toBe(3)
    for (let step = 0; step < chainLength; step++) {
      expect(columns.get(`chain-${step}`)).toBe(4 + step)
    }
    const remainderColumn = 4 + chainLength
    expect(columns.get('cycle-a')).toBe(remainderColumn)
    expect(columns.get('cycle-b')).toBe(remainderColumn)
    expect(result.nodes).toHaveLength(nodes.length)
    expect(result.links).toHaveLength(links.length)
  })

  it('windows a multi-column grid with the shared range', () => {
    const window = virtualGridWindow({
      scroll: 0,
      viewport: 80,
      itemCount: 20,
      itemSize: 40,
      columns: 2,
      overscan: 0
    })
    expect(window.columns).toBe(2)
    expect(window.end).toBeLessThan(10)
  })

  it('refuses the next cell value when validation fails', () => {
    const failed = commitValidatedCellEdit({
      data: [{ qty: 1 }],
      rowIndex: 0,
      column: { key: 'qty', edit: 'number', validate: () => 'bad' },
      raw: 2
    })
    expect(failed.ok).toBe(false)
    if (!failed.ok) expect(failed).not.toHaveProperty('nextData')
    const passed = commitValidatedCellEdit({
      data: [{ qty: 1 }],
      rowIndex: 0,
      column: { key: 'qty', edit: 'number', validate: () => true },
      raw: 2
    })
    expect(passed.ok).toBe(true)
    if (passed.ok) expect(passed.nextData[0].qty).toBe(2)
  })

  it('computes funnel ratios from drawn layers', () => {
    const ratios = funnelLayerRatios([100, 50, 25])
    expect(ratios[1].versusPrevious).toBe(0.5)
    expect(ratios[2].versusFirst).toBe(0.25)
  })

  it('drops unknown widget params', () => {
    const params = narrowWidgetParams('number', { min: 1, mystery: true })
    expect(params).toEqual({ min: 1 })
  })

  it('maps pasted b and i tags to markdown markers', () => {
    const markdown = htmlToMarkdown(sanitizeHtml('<b>bold</b><i>item</i><strong>s</strong>'))
    expect(markdown).toContain('**bold**')
    expect(markdown).toContain('*item*')
    expect(markdown).not.toBe('bolditem**s**')
  })

  it('indexes each visible series once while preserving category order and bar values', () => {
    const large = Array.from({ length: 1000 }, (_, i) => ({ x: `C${i}`, y: i + 1 }))
    const series = [
      { key: 's0', data: large.map((point) => ({ ...point })) },
      { key: 's1', data: large.map((point) => ({ ...point, y: point.y * 2 })) }
    ]
    const originalString = globalThis.String
    let stringCalls = 0
    globalThis.String = function (...args: unknown[]) {
      stringCalls += 1
      return (originalString as (...values: unknown[]) => string)(...args)
    }
    let stacked: ReturnType<typeof layoutGroupedOrStackedBars>
    try {
      stacked = layoutGroupedOrStackedBars(series, 'stacked')
    } finally {
      globalThis.String = originalString
    }
    expect(stacked).toHaveLength(2000)
    expect(stacked[0]).toEqual({
      seriesKey: 's0',
      x: 'C0',
      y: 1,
      slot: 0,
      slots: 1,
      stacked: true,
      y0: 0,
      y1: 1
    })
    expect(stacked[1]).toMatchObject({ seriesKey: 's1', x: 'C0', y0: 1, y1: 3 })
    expect(stringCalls).toBeLessThan(10000)

    const edge = [
      {
        key: 'a',
        data: [
          { x: 'skip', y: Number.NaN },
          { x: 'skip', y: 50 },
          { x: 1, y: 3 },
          { x: '1', y: 99 },
          { x: 'neg', y: -4 }
        ]
      },
      {
        key: 'hidden',
        data: [
          { x: 'hidden-only', y: 7 },
          { x: 'neg', y: 100 }
        ]
      },
      {
        key: 'b',
        data: [
          { x: 'neg', y: -2 },
          { x: '1', y: 5 },
          { x: 'skip', y: 9 }
        ]
      }
    ]
    expect(layoutGroupedOrStackedBars(edge, 'stacked', ['hidden'])).toEqual([
      expect.objectContaining({ seriesKey: 'b', x: 'skip', y: 9, y0: 0, y1: 9 }),
      expect.objectContaining({ seriesKey: 'a', x: 1, y0: 0, y1: 3 }),
      expect.objectContaining({ seriesKey: 'b', x: 1, y0: 3, y1: 8 }),
      expect.objectContaining({ seriesKey: 'a', x: 'neg', y0: 0, y1: -4 }),
      expect.objectContaining({ seriesKey: 'b', x: 'neg', y0: -4, y1: -6 })
    ])
    const grouped = layoutGroupedOrStackedBars(edge, 'grouped', ['hidden'])
    expect(grouped.filter((bar) => bar.x === 'skip').map((bar) => bar.y)).toEqual([9])
    expect(grouped.find((bar) => bar.seriesKey === 'b' && bar.x === 1)).toMatchObject({
      slot: 1,
      slots: 2,
      y1: 5
    })
  })
})
