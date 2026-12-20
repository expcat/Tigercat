import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  calculateVirtualRange,
  calculateVirtualColumnRange,
  virtualTableContainerClasses,
  virtualTableBorderedClasses,
  virtualTableRowClasses,
  virtualTableRowHoverClasses,
  virtualTableRowStripedClasses,
  virtualTableRowSelectedClasses,
  virtualTableFixedCellSelectedClasses,
  type TableColumn
} from '@expcat/tigercat-core'
import {
  getVirtualRowKey,
  getVirtualTableContainerClasses,
  getVirtualTableFixedCellClasses,
  getVirtualTableFixedColumnPosition,
  getVirtualTableFixedHeaderCellClasses,
  getVirtualTableFixedInfo,
  getVirtualTableRowClasses
} from '../../packages/core/src/utils/virtual-table-utils'

describe('virtual-table-utils', () => {
  // ─── calculateVirtualRange ────────────────────────────────

  describe('calculateVirtualRange', () => {
    it('returns empty range for zero rows', () => {
      const r = calculateVirtualRange(0, 400, 0, 48, 5)
      expect(r).toEqual({ start: 0, end: 0, offsetTop: 0, totalHeight: 0 })
    })

    it('returns empty range for zero rowHeight', () => {
      const r = calculateVirtualRange(0, 400, 100, 0, 5)
      expect(r).toEqual({ start: 0, end: 0, offsetTop: 0, totalHeight: 0 })
    })

    it('calculates range at scroll top 0', () => {
      const r = calculateVirtualRange(0, 400, 1000, 40, 5)
      expect(r.start).toBe(0)
      // visible = ceil(400/40) = 10, end = min(1000, 0+10+5) = 15
      expect(r.end).toBe(15)
      expect(r.offsetTop).toBe(0)
      expect(r.totalHeight).toBe(40000)
    })

    it('calculates range mid-scroll', () => {
      // scrollTop=2000 → startRaw=50, overscan=5, start=45
      const r = calculateVirtualRange(2000, 400, 1000, 40, 5)
      expect(r.start).toBe(45)
      // end = min(1000, 50 + 10 + 5) = 65
      expect(r.end).toBe(65)
      expect(r.offsetTop).toBe(45 * 40)
    })

    it('clamps start to 0', () => {
      // scrollTop=80 → startRaw=2, overscan=5, start = max(0, -3) = 0
      const r = calculateVirtualRange(80, 400, 100, 40, 5)
      expect(r.start).toBe(0)
    })

    it('clamps end to totalRows', () => {
      // scrollTop near bottom
      const r = calculateVirtualRange(3900, 400, 100, 40, 5)
      expect(r.end).toBe(100)
    })

    it('uses default overscan of 5', () => {
      const r = calculateVirtualRange(0, 400, 1000, 40)
      expect(r.end).toBe(15)
    })

    it('clamps negative and non-finite inputs to a stable empty or finite range', () => {
      expect(calculateVirtualRange(Number.NaN, 400, 100, 40, 5)).toEqual({
        start: 0,
        end: 15,
        offsetTop: 0,
        totalHeight: 4000
      })
      expect(calculateVirtualRange(-40, 400, 100, 40, -5)).toEqual({
        start: 0,
        end: 10,
        offsetTop: 0,
        totalHeight: 4000
      })
      expect(calculateVirtualRange(0, Number.POSITIVE_INFINITY, 100, 40, 5)).toEqual({
        start: 0,
        end: 0,
        offsetTop: 0,
        totalHeight: 4000
      })
      expect(calculateVirtualRange(0, 400, Number.POSITIVE_INFINITY, 40, 5)).toEqual({
        start: 0,
        end: 0,
        offsetTop: 0,
        totalHeight: 0
      })
      expect(calculateVirtualRange(0, 400, 100, Number.NaN, 5)).toEqual({
        start: 0,
        end: 0,
        offsetTop: 0,
        totalHeight: 0
      })
    })
  })

  describe('calculateVirtualColumnRange', () => {
    const widths = [120, 120, 120, 120, 120, 120, 120, 120, 120, 120]

    it('returns the visible columns at scroll 0', () => {
      const range = calculateVirtualColumnRange(0, 400, widths, 1)
      expect(range.start).toBe(0)
      expect(range.end).toBeGreaterThan(0)
      expect(range.end).toBeLessThan(widths.length)
      expect(range.inlineBefore).toBe(0)
    })

    it('advances the window after a horizontal scroll', () => {
      const range = calculateVirtualColumnRange(360, 400, widths, 0)
      expect(range.start).toBe(3)
      expect(range.end).toBeGreaterThan(range.start)
      expect(range.inlineBefore).toBe(360)
    })

    it('covers mid-range, empty, and trailing columns', () => {
      expect(calculateVirtualColumnRange(0, 400, [], 2)).toEqual({
        start: 0,
        end: 0,
        inlineBefore: 0,
        inlineAfter: 0
      })
      const tail = calculateVirtualColumnRange(960, 400, widths, 0)
      expect(tail.end).toBe(widths.length)
      expect(tail.inlineAfter).toBe(0)
    })

    it('returns an empty window for NaN, zero, or negative viewport', () => {
      expect(calculateVirtualColumnRange(0, Number.NaN, widths, 2)).toEqual({
        start: 0,
        end: 0,
        inlineBefore: 0,
        inlineAfter: 0
      })
      expect(calculateVirtualColumnRange(0, 0, widths, 2).end).toBe(0)
      expect(calculateVirtualColumnRange(0, -40, widths, 2).end).toBe(0)
    })

    it('treats negative column widths as 0', () => {
      const range = calculateVirtualColumnRange(0, 200, [100, -50, 100], 0)
      expect(range.start).toBe(0)
      expect(range.end).toBe(3)
    })
  })

  // ─── getRowKey ────────────────────────────────────────────

  describe('getVirtualRowKey', () => {
    it('defaults to id when no rowKey is passed', () => {
      expect(getVirtualRowKey({ id: 1 }, 5)).toBe(1)
    })

    it('returns property value for string key', () => {
      expect(getVirtualRowKey({ id: 42, name: 'a' }, 0, 'id')).toBe(42)
    })

    it('uses function key', () => {
      const fn = (row: { id: number }, idx: number) => `${row.id}-${idx}`
      expect(getVirtualRowKey({ id: 7 }, 3, fn)).toBe('7-3')
    })

    it('documents a missing id as a tiger-row index selection fallback', () => {
      const typeSrc = readFileSync(
        resolve(process.cwd(), 'packages/core/src/types/virtual-table.ts'),
        'utf8'
      )
      const utilSrc = readFileSync(
        resolve(process.cwd(), 'packages/core/src/utils/virtual-table-utils.ts'),
        'utf8'
      )
      const rowKeyComment = typeSrc.slice(
        typeSrc.lastIndexOf('/**', typeSrc.indexOf('rowKey?:')),
        typeSrc.indexOf('rowKey?:')
      )
      const keyComment = utilSrc.slice(
        utilSrc.lastIndexOf('/**', utilSrc.indexOf('key: string | number | undefined')),
        utilSrc.indexOf('key: string | number | undefined')
      )
      const getterComment = utilSrc.slice(
        utilSrc.lastIndexOf('/**', utilSrc.indexOf('export function getVirtualRowKey')),
        utilSrc.indexOf('export function getVirtualRowKey')
      )
      for (const comment of [rowKeyComment, getterComment]) {
        expect(comment).toContain('tiger-row:<index>')
        expect(comment).not.toContain('not used for selection')
        expect(comment).not.toContain('for DOM only')
      }
      expect(keyComment).toContain('tiger-row:<index>')
      expect(keyComment).not.toContain('omitted when the row has no identity')
    })
  })

  // ─── getVirtualTableContainerClasses ──────────────────────

  describe('getVirtualTableContainerClasses', () => {
    it('returns base classes when not bordered', () => {
      const cls = getVirtualTableContainerClasses(false)
      expect(cls).toBe(virtualTableContainerClasses)
    })

    it('includes bordered classes', () => {
      const cls = getVirtualTableContainerClasses(true)
      expect(cls).toContain(virtualTableContainerClasses)
      expect(cls).toContain(virtualTableBorderedClasses)
    })

    it('appends custom className', () => {
      const cls = getVirtualTableContainerClasses(false, 'my-class')
      expect(cls).toContain('my-class')
    })
  })

  // ─── getVirtualTableRowClasses ────────────────────────────

  describe('getVirtualTableRowClasses', () => {
    it('returns base + hover classes', () => {
      const cls = getVirtualTableRowClasses(0, false, false)
      expect(cls).toContain(virtualTableRowClasses)
      expect(cls).toContain(virtualTableRowHoverClasses)
    })

    it('adds striped for odd index', () => {
      const cls = getVirtualTableRowClasses(1, true, false)
      expect(cls).toContain(virtualTableRowStripedClasses)
    })

    it('does not add striped for even index', () => {
      const cls = getVirtualTableRowClasses(0, true, false)
      expect(cls).not.toContain(virtualTableRowStripedClasses)
    })

    it('adds selected class', () => {
      const cls = getVirtualTableRowClasses(0, false, true)
      expect(cls).toContain(virtualTableRowSelectedClasses)
    })
  })

  describe('fixed column helpers', () => {
    const fixedColumns: TableColumn[] = [
      {
        key: 'id',
        title: 'ID',
        width: 80,
        fixed: 'start',
        fixedClassName: ({ selected, view }) => (selected ? `${view}-selected` : 'fixed-cell'),
        fixedHeaderClassName: ({ fixed }) => `header-${fixed}`
      },
      { key: 'name', title: 'Name', width: 160 },
      { key: 'action', title: 'Action', width: 100, fixed: 'end' }
    ]

    it('resolves fixed positions from virtual table metadata', () => {
      const fixedInfo = getVirtualTableFixedInfo(fixedColumns)
      expect(getVirtualTableFixedColumnPosition(fixedColumns[0], fixedInfo)).toBe('start')
      expect(getVirtualTableFixedColumnPosition(fixedColumns[2], fixedInfo)).toBe('end')
      expect(getVirtualTableFixedColumnPosition(fixedColumns[1], fixedInfo)).toBeUndefined()
    })

    it('builds fixed body classes with selected state support', () => {
      const fixedInfo = getVirtualTableFixedInfo(fixedColumns)
      const classes = getVirtualTableFixedCellClasses({
        column: fixedColumns[0],
        record: { id: 1, name: 'Row 1' },
        rowIndex: 1,
        striped: true,
        selected: true,
        fixedInfo
      })

      expect(classes).toContain(virtualTableFixedCellSelectedClasses)
      // Sticky cells must stay opaque — the translucent row selected class
      // would let underlying columns show through while scrolling.
      expect(classes).not.toContain(virtualTableRowSelectedClasses)
      expect(virtualTableFixedCellSelectedClasses).not.toContain('/5')
      expect(classes).toContain('virtual-table-selected')
    })

    it('builds fixed header classes with custom overrides', () => {
      const fixedInfo = getVirtualTableFixedInfo(fixedColumns)
      const classes = getVirtualTableFixedHeaderCellClasses(fixedColumns[0], fixedInfo, true)

      expect(classes).toContain('header-start')
    })
  })
})
