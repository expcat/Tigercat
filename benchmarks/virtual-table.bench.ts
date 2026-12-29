import { bench, describe, expect, vi } from 'vitest'
import {
  calculateVirtualRange,
  getTableVirtualWindow,
  getFixedColumnOffsets,
  type TableColumn
} from '@expcat/tigercat-core'
import {
  getVirtualRowKey,
  getVirtualTableContainerClasses,
  getVirtualTableFixedCellStyle,
  getVirtualTableFixedInfo,
  getVirtualTableRowClasses
} from '../packages/core/src/utils/virtual-table-utils'

// ─── Data generators ──────────────────────────────────────────────

function makeColumns(count: number): TableColumn[] {
  const cols: TableColumn[] = []
  for (let i = 0; i < count; i++) {
    const col: TableColumn = { key: `col_${i}`, title: `Column ${i}`, width: 120 }
    if (i < 2) col.fixed = 'start'
    else if (i >= count - 2) col.fixed = 'end'
    cols.push(col)
  }
  return cols
}

function makeRows(rowCount: number, colCount: number, withId = true): Record<string, unknown>[] {
  const rows: Record<string, unknown>[] = []
  for (let r = 0; r < rowCount; r++) {
    const row: Record<string, unknown> = withId ? { id: r } : {}
    for (let c = 0; c < colCount; c++) {
      row[`col_${c}`] = `R${r}C${c}`
    }
    rows.push(row)
  }
  return rows
}

/**
 * Columns with two fixed columns on each side, plus the fixed info the timed
 * code reads. Checked before timing: both sides must carry the two offsets and
 * produce sticky styles, otherwise the benchmark would time empty lookups.
 */
function makeFixedColumns(count: number) {
  const columns = makeColumns(count)
  const fixedInfo = getVirtualTableFixedInfo(columns)
  const last = `col_${count - 1}`
  const secondToLast = `col_${count - 2}`

  expect(fixedInfo.startOffsets).toEqual({ col_0: 0, col_1: 120 })
  expect(fixedInfo.endOffsets).toEqual({ [last]: 0, [secondToLast]: 120 })
  expect(fixedInfo.hasFixedColumns).toBe(true)

  expect(getVirtualTableFixedCellStyle('col_0', fixedInfo)).toEqual({
    position: 'sticky',
    insetInlineStart: '0px',
    zIndex: 10
  })
  expect(getVirtualTableFixedCellStyle('col_1', fixedInfo, 'header')).toEqual({
    position: 'sticky',
    insetInlineStart: '120px',
    zIndex: 30
  })
  expect(getVirtualTableFixedCellStyle(last, fixedInfo)).toEqual({
    position: 'sticky',
    insetInlineEnd: '0px',
    zIndex: 10
  })
  expect(getVirtualTableFixedCellStyle(secondToLast, fixedInfo, 'header')).toEqual({
    position: 'sticky',
    insetInlineEnd: '120px',
    zIndex: 30
  })
  expect(getVirtualTableFixedCellStyle(`col_${Math.floor(count / 2)}`, fixedInfo)).toBeUndefined()

  return { columns, fixedInfo }
}

// ─── calculateVirtualRange ────────────────────────────────────────

describe('VirtualTable: calculateVirtualRange', () => {
  bench('10k rows, single scroll position', () => {
    calculateVirtualRange(4800, 600, 10_000, 48, 5)
  })

  bench('10k rows, 500 sequential scroll positions', () => {
    for (let i = 0; i < 500; i++) {
      calculateVirtualRange(i * 96, 600, 10_000, 48, 5)
    }
  })

  bench('100k rows, single scroll position', () => {
    calculateVirtualRange(240_000, 600, 100_000, 48, 5)
  })
})

// ─── getFixedColumnOffsets (sticky columns) ───────────────────────

describe('VirtualTable: Fixed column offsets', () => {
  const { columns: cols50 } = makeFixedColumns(50)
  const { columns: cols1000 } = makeFixedColumns(1000)

  bench('getFixedColumnOffsets — 50 columns', () => {
    getFixedColumnOffsets(cols50)
  })

  bench('getFixedColumnOffsets — 1000 columns', () => {
    getFixedColumnOffsets(cols1000)
  })

  bench('getVirtualTableFixedInfo — 1000 columns', () => {
    getVirtualTableFixedInfo(cols1000)
  })
})

// ─── getVirtualTableFixedCellStyle ────────────────────────────────

describe('VirtualTable: Sticky cell style lookup', () => {
  const { fixedInfo } = makeFixedColumns(1000)

  bench('getVirtualTableFixedCellStyle — fixed left column', () => {
    getVirtualTableFixedCellStyle('col_0', fixedInfo)
  })

  bench('getVirtualTableFixedCellStyle — non-fixed column', () => {
    getVirtualTableFixedCellStyle('col_500', fixedInfo)
  })

  bench('getVirtualTableFixedCellStyle — fixed right column', () => {
    getVirtualTableFixedCellStyle('col_999', fixedInfo)
  })

  bench('1000 cells style lookup per row', () => {
    for (let c = 0; c < 1000; c++) {
      getVirtualTableFixedCellStyle(`col_${c}`, fixedInfo)
    }
  })
})

// ─── Row class generation ─────────────────────────────────────────

describe('VirtualTable: Row class generation', () => {
  bench('getVirtualTableRowClasses (plain)', () => {
    getVirtualTableRowClasses(5, false, false)
  })

  bench('getVirtualTableRowClasses (striped + selected)', () => {
    getVirtualTableRowClasses(7, true, true)
  })

  bench('100 rows class generation', () => {
    for (let i = 0; i < 100; i++) {
      getVirtualTableRowClasses(i, true, i % 10 === 0)
    }
  })
})

// ─── Row key extraction ───────────────────────────────────────────

describe('VirtualTable: Row key extraction', () => {
  // `rowsWithId` resolves the id. `rowsWithoutId` has no identity and takes the
  // `tiger-row:<index>` fallback, which warns once per index in development.
  const rowsWithId = makeRows(100, 5)
  const rowsWithoutId = makeRows(100, 5, false)

  // Under a silent console: check both fixtures, then drain the fallback
  // warnings so the timed loop only pays the de-duplication check.
  const drainWarnings = vi.spyOn(console, 'warn').mockImplementation(() => {})
  expect(getVirtualRowKey(rowsWithId[7], 7, 'id')).toBe(7)
  expect(getVirtualRowKey(rowsWithoutId[7], 7)).toBe('tiger-row:7')
  for (let i = 0; i < rowsWithoutId.length; i++) {
    getVirtualRowKey(rowsWithoutId[i], i)
  }
  drainWarnings.mockRestore()

  bench('getVirtualRowKey — index fallback (100 rows)', () => {
    for (let i = 0; i < 100; i++) {
      getVirtualRowKey(rowsWithoutId[i], i)
    }
  })

  bench('getVirtualRowKey — string key (100 rows)', () => {
    for (let i = 0; i < 100; i++) {
      getVirtualRowKey(rowsWithId[i], i, 'id')
    }
  })

  bench('getVirtualRowKey — function key (100 rows)', () => {
    const fn = (row: Record<string, unknown>) => row.id as number
    for (let i = 0; i < 100; i++) {
      getVirtualRowKey(rowsWithId[i], i, fn)
    }
  })
})

// ─── Container class generation ───────────────────────────────────

describe('VirtualTable: Container classes', () => {
  bench('getVirtualTableContainerClasses (plain)', () => {
    getVirtualTableContainerClasses(false)
  })

  bench('getVirtualTableContainerClasses (bordered + className)', () => {
    getVirtualTableContainerClasses(true, 'custom-class')
  })
})

// ─── Combined: simulate render prep for 1000 cols × visible window ──

describe('VirtualTable: Full render prep (1000 cols, 10k rows)', () => {
  const { columns: cols, fixedInfo } = makeFixedColumns(1000)
  const allRows = makeRows(10_000, 1000)

  const scrollTop = 4800
  const viewportHeight = 600
  const rowHeight = 48
  // Explicit: the React and Vue VirtualTable wrappers currently default to
  // different overscan values (D054), so this baseline assumes neither.
  const overscan = 5

  // The row window both Table frameworks render from. The expected window is
  // computed item by item: the rows the viewport touches, plus overscan on each
  // side. The fixture scrolls mid-list, so neither end clamps.
  const firstVisibleRow = Math.floor(scrollTop / rowHeight)
  const lastVisibleRow = Math.ceil((scrollTop + viewportHeight) / rowHeight) - 1
  const visibleRowCount = lastVisibleRow - firstVisibleRow + 1
  const firstRenderedRow = firstVisibleRow - overscan
  const lastRenderedRow = lastVisibleRow + overscan
  const renderedRowCount = lastRenderedRow - firstRenderedRow + 1
  const virtualWindow = getTableVirtualWindow(
    scrollTop,
    viewportHeight,
    rowHeight,
    allRows.length,
    overscan
  )

  expect(virtualWindow).toEqual({
    startIndex: firstRenderedRow,
    endIndex: lastRenderedRow,
    topPad: firstRenderedRow * rowHeight,
    bottomPad: (allRows.length - lastRenderedRow - 1) * rowHeight
  })

  bench(
    `row window + row keys + all cell styles — ${allRows.length} rows, visible ${firstVisibleRow}..${lastVisibleRow} (${visibleRowCount} rows), rendered ${firstRenderedRow}..${lastRenderedRow} (${renderedRowCount} rows, overscan ${overscan}), 1000 cols`,
    () => {
      const rowWindow = getTableVirtualWindow(
        scrollTop,
        viewportHeight,
        rowHeight,
        allRows.length,
        overscan
      )
      const visible = allRows.slice(rowWindow.startIndex, rowWindow.endIndex + 1)
      for (let offset = 0; offset < visible.length; offset++) {
        // Each row is keyed with its own index in the data.
        getVirtualRowKey(visible[offset], rowWindow.startIndex + offset, 'id')
        for (const col of cols) {
          getVirtualTableFixedCellStyle(col.key, fixedInfo)
        }
      }
    }
  )

  bench('header cell style computation (1000 cols)', () => {
    for (const col of cols) {
      getVirtualTableFixedCellStyle(col.key, fixedInfo)
    }
  })
})
