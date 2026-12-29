import { describe, expect, it } from 'vitest'
import { getStableChartGradientPrefix, stackSeriesData } from '@expcat/tigercat-core'

describe('chart format utilities', () => {
  it('creates stable gradient prefixes from normalized instance ids', () => {
    expect(getStableChartGradientPrefix('line', ':r0:')).toBe('tiger-line-grad-r0')
    expect(getStableChartGradientPrefix('bar', 'chart 1')).toBe('tiger-bar-grad-chart-1')
    expect(getStableChartGradientPrefix('pie', '---')).toBe('tiger-pie-grad-0')
  })

  it('stacks series data by matching x values', () => {
    const series = [
      [
        { x: 'Jan', y: 2 },
        { x: 'Feb', y: 4 }
      ],
      [
        { x: 'Jan', y: 3 },
        { x: 'Feb', y: -1 }
      ],
      [{ x: 'Jan', y: 5 }]
    ]

    expect(stackSeriesData(series)).toEqual([
      [
        { original: { x: 'Jan', y: 2 }, y0: 0, y1: 2 },
        { original: { x: 'Feb', y: 4 }, y0: 0, y1: 4 }
      ],
      [
        { original: { x: 'Jan', y: 3 }, y0: 2, y1: 5 },
        { original: { x: 'Feb', y: -1 }, y0: 0, y1: -1 }
      ],
      [
        { original: { x: 'Jan', y: 5 }, y0: 5, y1: 10 },
        { original: { x: 'Feb', y: 0 }, y0: 4, y1: 4 }
      ]
    ])
  })

  it('returns an empty stack for empty series input', () => {
    expect(stackSeriesData([])).toEqual([])
  })

  it('merges x keys by String(x) and keeps each series real datum', () => {
    const numberFirst = [{ x: 1, y: 2 }]
    const stringSecond = [{ x: '1', y: 3 }]
    const mixed = stackSeriesData([numberFirst, stringSecond])
    expect(mixed[0][0]).toEqual({ original: { x: 1, y: 2 }, y0: 0, y1: 2 })
    expect(mixed[1][0].original).toBe(stringSecond[0])
    expect(mixed[1][0]).toEqual({ original: { x: '1', y: 3 }, y0: 2, y1: 5 })

    const reversed = stackSeriesData([stringSecond, numberFirst])
    expect(reversed[1][0].original).toBe(numberFirst[0])
    expect(reversed[1][0]).toEqual({ original: { x: 1, y: 2 }, y0: 3, y1: 5 })

    // A series repeats a key across types and the first datum still wins.
    const duplicated = stackSeriesData([
      [
        { x: 1, y: 1 },
        { x: '1', y: 9 }
      ],
      [{ x: '1', y: 5 }]
    ])
    expect(duplicated[0][0].y1).toBe(1)
    expect(duplicated[1][0]).toEqual({ original: { x: '1', y: 5 }, y0: 1, y1: 6 })

    // Object x values collide on String(x) and merge into one column.
    const objectA = { x: { k: 'a' }, y: 2 }
    const objectB = { x: { k: 'b' }, y: 3 }
    const objects = stackSeriesData([[objectA], [objectB]])
    expect(objects[0]).toHaveLength(1)
    expect(objects[1][0].original).toBe(objectB)
    expect(objects[1][0]).toEqual({ original: { x: { k: 'b' }, y: 3 }, y0: 2, y1: 5 })

    // Union order follows first appearance across the input series.
    const ordered = stackSeriesData([
      [
        { x: 'b', y: 1 },
        { x: 'a', y: 2 }
      ],
      [{ x: 'c', y: 3 }]
    ])
    expect(ordered[0].map((item) => item.original.x)).toEqual(['b', 'a', 'c'])
  })
})
