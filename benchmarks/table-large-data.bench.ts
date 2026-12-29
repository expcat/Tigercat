import { bench, describe, expect } from 'vitest'
import {
  getTableCellClasses,
  getTableHeaderCellClasses,
  getTableRowClasses,
  getTableVirtualRecommendation,
  sortData,
  filterTableData,
  paginateData,
  resolveTableRowKeys,
  resolveTableView,
  type TableColumn
} from '@expcat/tigercat-core'

interface BenchRow extends Record<string, unknown> {
  id: number
}

const COLUMN_COUNT = 40
const ROW_COUNT = 10_000
/** The last column holds this many groups, interleaved row by row. */
const GROUP_COUNT = 10

function makeColumns(count: number): TableColumn<BenchRow>[] {
  return Array.from({ length: count }, (_, index) => ({
    key: `field_${index}`,
    title: `Field ${index}`,
    width: 120,
    sortable: index % 3 === 0,
    align: index % 4 === 0 ? 'right' : 'left'
  }))
}

/** Row ids equal source indices, so a page can be checked by source index. */
function makeRows(rowCount: number, colCount: number): BenchRow[] {
  return Array.from({ length: rowCount }, (_, rowIndex) => {
    const row: BenchRow = { id: rowIndex }
    for (let colIndex = 0; colIndex < colCount; colIndex++) {
      row[`field_${colIndex}`] = `R${rowIndex}C${colIndex}`
    }
    row[`field_${colCount - 1}`] = `G${rowIndex % GROUP_COUNT}`
    return row
  })
}

const columns = makeColumns(COLUMN_COUNT)
const rows = makeRows(ROW_COUNT, COLUMN_COUNT)

describe('Table large data render prep', () => {
  bench('virtual recommendation for 10k rows', () => {
    getTableVirtualRecommendation({ dataLength: rows.length })
  })

  // One sample is enough: every iteration handles the same 200 rows × 40 columns.
  bench('10000 rows: visible row and cell class generation', () => {
    const visibleRows = rows.slice(0, 200)
    for (let rowIndex = 0; rowIndex < visibleRows.length; rowIndex++) {
      getTableRowClasses(true, true, rowIndex % 2 === 0)
      for (const column of columns) {
        getTableCellClasses('md', column.align ?? 'left')
      }
    }
  })

  bench('sort 10k rows by numeric id descending', () => {
    sortData(rows, 'id', 'desc')
  })

  bench('filter 10k rows by string cell value', () => {
    filterTableData(rows, [], { field_2: 'R99' })
  })

  bench('paginate 10k rows at middle page', () => {
    paginateData(rows, 50, 100)
  })

  bench('combined sort + filter + paginate 10k rows', () => {
    const filtered = filterTableData(rows, [], { field_1: 'R1' })
    const sorted = sortData(filtered, 'id', 'asc')
    paginateData(sorted, 2, 100)
  })

  bench('header cell class generation for wide table', () => {
    for (const column of columns) {
      getTableHeaderCellClasses('md', column.align ?? 'left', column.sortable ?? false)
    }
  })
})

describe('Table large data view resolution', () => {
  const page = 2
  const pageSize = 50
  // Both Table frameworks resolve the source keys once, before resolving a view.
  const sourceRowKeys = resolveTableRowKeys(rows, 'id')
  const viewInput = {
    columns,
    dataSource: rows,
    currentPage: page,
    currentPageSize: pageSize,
    pagination: { defaultPageSize: pageSize },
    rowKey: 'id',
    sourceRowKeys
  }
  const pageStart = (page - 1) * pageSize
  const totalPages = rows.length / pageSize

  const view = resolveTableView(viewInput)
  // Nothing is sorted or filtered, so the page is a slice of the source data.
  const expectedSourceIndices = Array.from({ length: pageSize }, (_, index) => pageStart + index)
  expect(view.pageSourceIndices).toEqual(expectedSourceIndices)
  expect(view.pageRowKeys).toEqual(expectedSourceIndices)
  expect(view.paginatedData).toHaveLength(pageSize)
  expect(view.processedData).toHaveLength(rows.length)
  expect(view.displayColumns).toHaveLength(columns.length)
  expect(view.paginationInfo?.totalPages).toBe(totalPages)
  expect(view.groupBlocks).toBeNull()

  bench(
    `resolveTableView — ${rows.length} rows × ${columns.length} cols, no sort/filter, page ${page} of ${totalPages} × ${pageSize} rows: source rows ${pageStart}..${pageStart + pageSize - 1}`,
    () => {
      resolveTableView(viewInput)
    }
  )

  const groupField = columns[columns.length - 1].key
  const groupedInput = { ...viewInput, groupBy: groupField }
  const groupedView = resolveTableView(groupedInput)
  // Groups keep first-appearance order and group g holds rows g, g + 10, …, so
  // grouped position p maps back to source row
  // (p % rowsPerGroup) * GROUP_COUNT + Math.floor(p / rowsPerGroup).
  const rowsPerGroup = rows.length / GROUP_COUNT
  const expectedGroupedSourceIndices = Array.from(
    { length: rows.length },
    (_, position) => (position % rowsPerGroup) * GROUP_COUNT + Math.floor(position / rowsPerGroup)
  )
  expect(groupedView.pageSourceIndices).toEqual(
    expectedGroupedSourceIndices.slice(pageStart, pageStart + pageSize)
  )
  expect(groupedView.paginatedData).toHaveLength(pageSize)
  expect(groupedView.groupBlocks).toEqual([
    {
      key: String(groupedView.paginatedData[0][groupField]),
      count: rowsPerGroup,
      continued: true,
      records: groupedView.paginatedData
    }
  ])

  bench(
    `resolveTableView — ${rows.length} rows × ${columns.length} cols, group by ${groupField} (${GROUP_COUNT} groups), page ${page} of ${totalPages} × ${pageSize} rows: source rows ${groupedView.pageSourceIndices[0]}..${groupedView.pageSourceIndices[pageSize - 1]} step ${groupedView.pageSourceIndices[1] - groupedView.pageSourceIndices[0]}, 1 continued block`,
    () => {
      resolveTableView(groupedInput)
    }
  )

  // Same rows and groups, read through a column whose key differs from its dataKey.
  const groupColumnKey = 'groupCol'
  const dataKeyColumns = columns.map((column, index) =>
    index === columns.length - 1 ? { ...column, key: groupColumnKey, dataKey: groupField } : column
  )
  const dataKeyGroupedInput = { ...viewInput, columns: dataKeyColumns, groupBy: groupColumnKey }
  const dataKeyGroupedView = resolveTableView(dataKeyGroupedInput)
  expect(dataKeyGroupedView.displayColumns[columns.length - 1]).toMatchObject({
    key: groupColumnKey,
    dataKey: groupField
  })
  // A group key read from the column key instead of its dataKey would find no
  // such field, put every row in one group and return source rows 0..49.
  expect(dataKeyGroupedView.pageSourceIndices).toEqual(
    expectedGroupedSourceIndices.slice(pageStart, pageStart + pageSize)
  )
  expect(dataKeyGroupedView.groupBlocks).toEqual([
    {
      key: 'G0',
      count: rowsPerGroup,
      continued: true,
      records: dataKeyGroupedView.paginatedData
    }
  ])

  bench(
    `resolveTableView — ${rows.length} rows × ${columns.length} cols, group by ${groupColumnKey} with dataKey ${groupField} (${GROUP_COUNT} groups), page ${page} of ${totalPages} × ${pageSize} rows: source rows ${dataKeyGroupedView.pageSourceIndices[0]}..${dataKeyGroupedView.pageSourceIndices[pageSize - 1]} step ${dataKeyGroupedView.pageSourceIndices[1] - dataKeyGroupedView.pageSourceIndices[0]}, 1 continued block`,
    () => {
      resolveTableView(dataKeyGroupedInput)
    }
  )
})
