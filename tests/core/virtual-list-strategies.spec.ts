/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import {
  calculateVirtualRange,
  fixedSizeStrategy,
  getFixedVirtualRange,
  variableSizeStrategy,
  dynamicSizeStrategy
} from '@expcat/tigercat-core'
import { createVirtualListMeasure } from '../../packages/core/src/internal/virtual-list-measure'
import { exclusiveRangeToInclusive } from '../../packages/core/src/utils/virtual-list-utils'

describe('VirtualList row measurements', () => {
  it('does not forget a write when a later row temporarily matches its height', () => {
    const cache = createVirtualListMeasure()
    const rows = new Map([
      [0, 70],
      [1, 60],
      [2, 50]
    ])
    let height = 50
    const strategy = {
      ...fixedSizeStrategy(50),
      getItemHeight: () => height,
      updateItemHeight: () => {
        height = height === 70 ? 50 : height + 10
      }
    }
    const measure = () => {
      let changed = false
      rows.forEach((value, index) => {
        if (cache.commit(strategy, index, value, index)) changed = true
      })
      cache.finishBatch(rows)
      return changed
    }
    expect(measure()).toBe(true)
    measure()
    expect(measure()).toBe(false)
  })

  it('deduplicates rounded values until the stored height or row identity changes', () => {
    const cache = createVirtualListMeasure()
    const rows = new Map([[0, true]])
    let height = 40
    const updateItemHeight = vi.fn((_index: number, measured: number) => {
      height = Math.floor(measured / 5) * 5
    })
    const strategy = { ...fixedSizeStrategy(40), getItemHeight: () => height, updateItemHeight }
    const measure = (key: string) => {
      const changed = cache.commit(strategy, 0, 61, key)
      cache.finishBatch(rows)
      return changed
    }

    expect(measure('a')).toBe(true)
    expect(height).toBe(60)
    expect(measure('a')).toBe(false)
    expect(updateItemHeight).toHaveBeenCalledTimes(1)
    height = 40
    expect(measure('a')).toBe(true)
    expect(height).toBe(60)
    expect(measure('b')).toBe(false)
    expect(updateItemHeight).toHaveBeenCalledTimes(3)
  })
})

describe('calculateVirtualRange', () => {
  it('matches exclusive [start, end) with symmetric overscan at scroll 0', () => {
    const exclusive = calculateVirtualRange(0, 400, 1000, 40, 5)
    expect(exclusive).toEqual({ start: 0, end: 15, offsetTop: 0, totalHeight: 40000 })
    expect(exclusiveRangeToInclusive(exclusive)).toEqual({
      startIndex: 0,
      endIndex: 14,
      offsetTop: 0,
      totalHeight: 40000
    })
  })

  it('matches exclusive mid-scroll and inclusive adapter', () => {
    const exclusive = calculateVirtualRange(2000, 400, 1000, 40, 5)
    expect(exclusive.start).toBe(45)
    expect(exclusive.end).toBe(65)
    expect(exclusive.offsetTop).toBe(45 * 40)
    expect(getFixedVirtualRange(2000, 400, 40, 1000, 5)).toEqual({
      startIndex: 45,
      endIndex: 64,
      offsetTop: 45 * 40,
      totalHeight: 40000
    })
  })

  it('uses overscan=0 without an extra inclusive row', () => {
    const exclusive = calculateVirtualRange(0, 400, 1000, 40, 0)
    expect(exclusive.end).toBe(10)
    expect(getFixedVirtualRange(0, 400, 40, 1000, 0).endIndex).toBe(9)
  })

  it('returns an empty window for NaN item height', () => {
    expect(calculateVirtualRange(0, 400, 100, Number.NaN, 5)).toEqual({
      start: 0,
      end: 0,
      offsetTop: 0,
      totalHeight: 0
    })
    expect(getFixedVirtualRange(0, 400, Number.NaN, 100, 5).endIndex).toBe(-1)
  })
})

describe('fixedSizeStrategy', () => {
  const strategy = fixedSizeStrategy(50)

  it('returns correct item height for any index', () => {
    expect(strategy.getItemHeight(0)).toBe(50)
    expect(strategy.getItemHeight(99)).toBe(50)
  })

  it('returns correct item offset', () => {
    expect(strategy.getItemOffset(0)).toBe(0)
    expect(strategy.getItemOffset(5)).toBe(250)
  })

  it('computes range with correct totalHeight and endIndex', () => {
    const range = strategy.getRange(0, 200, 100, 2)
    expect(range.totalHeight).toBe(5000)
    expect(range.startIndex).toBe(0)
    expect(range.endIndex).toBe(5)
  })

  it('computes range from scrolled position', () => {
    const range = strategy.getRange(500, 200, 100, 0)
    expect(range.startIndex).toBe(10)
    expect(range.endIndex).toBe(13)
    expect(range.offsetTop).toBe(500)
  })

  it('returns an empty range for non-positive item height', () => {
    const zero = fixedSizeStrategy(0)
    const range = zero.getRange(120, 400, 100, 5)
    expect(range).toEqual({ startIndex: 0, endIndex: -1, offsetTop: 0, totalHeight: 0 })
  })

  it('returns an empty range when there are no items', () => {
    const range = strategy.getRange(0, 200, 0, 2)
    expect(range).toEqual({ startIndex: 0, endIndex: -1, offsetTop: 0, totalHeight: 0 })
  })
})

describe('variableSizeStrategy', () => {
  // Item 0 = 20, item 1 = 40, item 2 = 60, item 3 = 30, item 4 = 50
  const heights = [20, 40, 60, 30, 50]
  const getHeight = (i: number) => heights[i] ?? 40
  const strategy = variableSizeStrategy(getHeight, 5)

  it('returns per-item height', () => {
    expect(strategy.getItemHeight(0)).toBe(20)
    expect(strategy.getItemHeight(2)).toBe(60)
  })

  it('returns correct offsets via prefix sum', () => {
    expect(strategy.getItemOffset(0)).toBe(0)
    expect(strategy.getItemOffset(1)).toBe(20)
    expect(strategy.getItemOffset(2)).toBe(60) // 20 + 40
    expect(strategy.getItemOffset(3)).toBe(120) // 20 + 40 + 60
  })

  it('computes range with correct totalHeight and last intersecting endIndex', () => {
    const range = strategy.getRange(0, 100, 5, 0)
    expect(range.totalHeight).toBe(200)
    expect(range.startIndex).toBe(0)
    expect(range.endIndex).toBe(2)
  })

  it('returns empty range for zero items', () => {
    const empty = variableSizeStrategy(() => 40, 0)
    const range = empty.getRange(0, 100, 0, 2)
    expect(range.startIndex).toBe(0)
    expect(range.endIndex).toBe(-1)
    expect(range.totalHeight).toBe(0)
  })

  it('binary search finds correct start from scrolled position', () => {
    // scroll past item 0 (20px) and item 1 (40px) → should start at item 2
    const range = strategy.getRange(60, 100, 5, 0)
    expect(range.startIndex).toBe(2)
  })

  it('keeps offsets of unchanged rows and rewrites from the first changed row', () => {
    let heights = [20, 40]
    const read = (index: number) => heights[index] ?? 0
    const synced = variableSizeStrategy(read, heights.length)

    heights = [80, 40, 30]
    synced.syncHeights!(read, heights.length)
    expect([0, 1, 2, 3].map((i) => synced.getItemOffset(i))).toEqual([0, 80, 120, 150])

    heights = [20, 40]
    synced.syncHeights!(read, heights.length)
    expect([0, 1, 2].map((i) => synced.getItemOffset(i))).toEqual([0, 20, 60])
  })

  it('rejects an invalid height on a kept row when the count changes', () => {
    let heights = [20, 40]
    const read = (index: number) => heights[index] ?? 0
    const synced = variableSizeStrategy(read, heights.length)

    heights = [20, 0, 30]
    expect(() => synced.syncHeights!(read, heights.length)).toThrow(RangeError)
  })
})

describe('dynamicSizeStrategy', () => {
  it('uses estimated height before measurement', () => {
    const strategy = dynamicSizeStrategy(30, 10)
    expect(strategy.getItemHeight(0)).toBe(30)
    expect(strategy.getItemOffset(3)).toBe(90) // 3 * 30
  })

  it('uses measured height after updateItemHeight', () => {
    const strategy = dynamicSizeStrategy(30, 5)
    strategy.updateItemHeight!(0, 50)
    strategy.updateItemHeight!(1, 20)

    expect(strategy.getItemHeight(0)).toBe(50)
    expect(strategy.getItemHeight(1)).toBe(20)
    expect(strategy.getItemHeight(2)).toBe(30) // still estimated

    expect(strategy.getItemOffset(0)).toBe(0)
    expect(strategy.getItemOffset(1)).toBe(50)
    expect(strategy.getItemOffset(2)).toBe(70) // 50 + 20
  })

  it('computes correct totalHeight mixing measured and estimated', () => {
    const strategy = dynamicSizeStrategy(30, 4)
    strategy.updateItemHeight!(1, 50)
    // items: 30 + 50 + 30 + 30 = 140
    const range = strategy.getRange(0, 200, 4, 0)
    expect(range.totalHeight).toBe(140)
  })

  it('rebuilds cached offsets from the earliest changed item', () => {
    const strategy = dynamicSizeStrategy(30, 100_000)
    strategy.updateItemHeight!(10, 50)
    strategy.updateItemHeight!(50_000, 20)

    expect(strategy.getItemOffset(11)).toBe(350)
    expect(strategy.getItemOffset(50_001)).toBe(1_500_040)

    const range = strategy.getRange(2_999_400, 300, 100_000, 2)
    expect(range.startIndex).toBeGreaterThan(99_900)
    expect(range.totalHeight).toBe(3_000_010)
  })

  it('ignores invalid measurements and unchanged heights', () => {
    const strategy = dynamicSizeStrategy(30, 3)
    strategy.updateItemHeight!(-1, 50)
    strategy.updateItemHeight!(3, 50)
    strategy.updateItemHeight!(1, Number.NaN)
    strategy.updateItemHeight!(1, 0)
    strategy.updateItemHeight!(1, 30)

    expect(strategy.getRange(0, 100, 3, 0).totalHeight).toBe(90)
  })

  it('returns empty range for zero items', () => {
    const strategy = dynamicSizeStrategy(30, 0)
    const range = strategy.getRange(0, 100, 0, 2)
    expect(range.endIndex).toBe(-1)
    expect(range.totalHeight).toBe(0)
  })

  it('keeps measured heights when itemCount grows', () => {
    const strategy = dynamicSizeStrategy(30, 10)
    strategy.updateItemHeight!(0, 50)
    expect(strategy.getItemHeight(0)).toBe(50)
    const grown = strategy.getRange(0, 200, 20, 0)
    expect(grown.totalHeight).toBe(50 + 19 * 30)
    expect(strategy.getItemHeight(0)).toBe(50)
    expect(strategy.getItemOffset(1)).toBe(50)
  })
})
