/**
 * Two-stage table pipeline shared by Core, React, and Vue.
 *
 * Preparation (filter, sort, group, row keys) is cached separately from the
 * page/selection/geometry projection so selection, pagination, and width
 * updates never re-run comparators or filters.
 *
 * Runtime helpers arrive through `ops` (injected from each package's own Core
 * imports) so bundlers never inline `table-utils` into framework chunks.
 */

import type {
  ExpandableConfig,
  FilterRule,
  PaginationConfig,
  RowSelectionConfig,
  SortState,
  TableColumn,
  TableFixedPosition
} from '../types/table'
import { getTableColumnDataKey } from '../utils/table-column-field'
import type { TableIndexedRow, TableView } from '../utils/table-controller'

const NO_FILTERS: Record<string, unknown> = {}
const NO_RULES: FilterRule[] = []
const NO_KEYS: (string | number)[] = []
const NO_SORT: SortState = { key: null, direction: null }

export interface TablePipelineOps {
  indexTableDataSource: typeof import('../utils/table-controller').indexTableDataSource
  resolveTableProcessedRows: typeof import('../utils/table-controller').resolveTableProcessedRows
  resolveTableDisplayColumns: typeof import('../utils/table-controller').resolveTableDisplayColumns
  resolveTableRowKeys: typeof import('../utils/table-utils').resolveTableRowKeys
  paginateData: typeof import('../utils/table-utils').paginateData
  buildTableGroupBlocks: typeof import('../utils/table-group-utils').buildTableGroupBlocks
  resolveTablePaginationTotal: typeof import('../utils/table-controller').resolveTablePaginationTotal
  calculatePagination: typeof import('../utils/table-utils').calculatePagination
  getTableSelectionState: typeof import('../utils/table-utils').getTableSelectionState
  hasTableSelectionColumn: typeof import('../utils/table-utils').hasTableSelectionColumn
  getFixedColumnOffsets: typeof import('../utils/table-utils').getFixedColumnOffsets
}

export interface TablePrepareInput<T> {
  columns: TableColumn<T>[]
  dataSource: T[]
  hiddenColumnKeys?: string[]
  columnOrder?: string[]
  fixedOverrides?: Record<string, TableFixedPosition | false>
  filters?: Record<string, unknown>
  sort?: SortState
  filterMode?: 'basic' | 'advanced'
  advancedFilterRules?: FilterRule[]
  groupBy?: string
  skipLocalProcessing: boolean
  rowKey?: string | ((record: T) => string | number)
  getRowKey?: (record: T) => string | number
  sourceRowKeys?: (string | number)[]
  sortLocale?: string
  sorts?: { key: string; direction: 'asc' | 'desc' }[]
}

export interface TablePrepared<T> {
  displayColumns: TableColumn<T>[]
  rows: TableIndexedRow<T>[]
  processedData: T[]
  processedRowKeys: (string | number)[]
  groupKeys: string[] | null
}

export interface TableProjectInput<T> {
  prepared: TablePrepared<T>
  pagination: PaginationConfig | false
  currentPage: number
  currentPageSize: number
  rowSelection?: RowSelectionConfig<T>
  expandable?: ExpandableConfig<T>
  selectedRowKeys?: (string | number)[]
  columnWidths?: Record<string, number>
  measuredColumnWidths?: Record<string, number>
  containerWidth?: number
  rowDraggable?: boolean
}

export function prepareTableData<T>(
  ops: TablePipelineOps,
  input: TablePrepareInput<T>
): TablePrepared<T> {
  const { columns, dataSource, skipLocalProcessing } = input
  const { resolveTableProcessedRows, resolveTableDisplayColumns, resolveTableRowKeys } = ops
  let rows = resolveTableProcessedRows({
    dataSource,
    columns,
    filters: input.filters ?? NO_FILTERS,
    sort: input.sort ?? NO_SORT,
    filterMode: input.filterMode ?? 'basic',
    advancedFilterRules: input.advancedFilterRules ?? NO_RULES,
    skipLocalProcessing,
    sortLocale: input.sortLocale,
    sorts: input.sorts
  })

  let groupKeys: string[] | null = null
  if (input.groupBy && !skipLocalProcessing) {
    const groupColumn = columns.find((column) => column.key === input.groupBy)
    const groupField = groupColumn ? getTableColumnDataKey(groupColumn) : input.groupBy
    const grouped = new Map<string, TableIndexedRow<T>[]>()
    for (const row of rows) {
      const key = String((row.record as Record<string, unknown>)[groupField] ?? '')
      const groupRows = grouped.get(key)
      if (groupRows) groupRows.push(row)
      else grouped.set(key, [row])
    }
    const groupedRows = new Array<TableIndexedRow<T>>(rows.length)
    const groupedKeys = new Array<string>(rows.length)
    let position = 0
    for (const [key, groupRows] of grouped) {
      for (const row of groupRows) {
        groupedRows[position] = row
        groupedKeys[position] = key
        position += 1
      }
    }
    rows = groupedRows
    groupKeys = groupedKeys
  }

  const sourceKeys =
    input.sourceRowKeys && input.sourceRowKeys.length === dataSource.length
      ? input.sourceRowKeys
      : resolveTableRowKeys(dataSource, input.rowKey ?? 'id', input.getRowKey)

  return {
    displayColumns: resolveTableDisplayColumns({
      columns,
      columnOrder: input.columnOrder,
      hiddenColumnKeys: input.hiddenColumnKeys,
      fixedOverrides: input.fixedOverrides
    }),
    rows,
    processedData: rows.map((row) => row.record),
    processedRowKeys: rows.map((row) => sourceKeys[row.sourceIndex] ?? row.sourceIndex),
    groupKeys
  }
}

export function projectTableData<T>(
  ops: TablePipelineOps,
  input: TableProjectInput<T>
): TableView<T> {
  const { prepared, pagination } = input
  const {
    displayColumns,
    rows: preparedRows,
    processedData,
    processedRowKeys,
    groupKeys
  } = prepared
  const {
    paginateData,
    buildTableGroupBlocks,
    resolveTablePaginationTotal,
    calculatePagination,
    getTableSelectionState,
    hasTableSelectionColumn,
    getFixedColumnOffsets
  } = ops
  const isRemote = pagination !== false && pagination.remote === true

  let pageStart = 0
  let pageRows = preparedRows
  if (pagination !== false && !isRemote) {
    pageStart = (Math.max(1, input.currentPage) - 1) * Math.max(1, input.currentPageSize)
    pageRows = paginateData(preparedRows, input.currentPage, input.currentPageSize)
  }

  const paginatedData = pageRows.map((row) => row.record)
  const pageSourceIndices = pageRows.map((row) => row.sourceIndex)
  const pageRowKeys = pageRows.map(
    (row, index) => processedRowKeys[pageStart + index] ?? row.sourceIndex
  )

  const groupBlocks = groupKeys
    ? buildTableGroupBlocks({
        rows: processedData,
        groupKeys,
        pageStart,
        pageEnd: pageStart + pageRows.length
      })
    : null

  const total = resolveTablePaginationTotal(pagination, preparedRows.length)
  const paginationInfo =
    pagination === false
      ? null
      : calculatePagination(total, input.currentPage, input.currentPageSize)

  const selectionState = getTableSelectionState({
    records: paginatedData,
    rowKeys: pageRowKeys,
    selectedRowKeys: input.selectedRowKeys ?? NO_KEYS,
    getCheckboxProps: input.rowSelection?.getCheckboxProps
  })

  let totalColumnCount = displayColumns.length
  if (hasTableSelectionColumn(input.rowSelection)) totalColumnCount += 1
  if (input.expandable) totalColumnCount += 1
  if (input.rowDraggable) totalColumnCount += 1

  return {
    displayColumns,
    processedData,
    paginatedData,
    pageRowKeys,
    processedRowKeys,
    pageSourceIndices,
    groupBlocks,
    paginationInfo,
    paginationConfig: pagination === false ? null : pagination,
    allSelected: selectionState.allSelected,
    someSelected: selectionState.someSelected,
    selectableRowKeys: selectionState.selectableRowKeys,
    totalColumnCount,
    fixedColumnsInfo: getFixedColumnOffsets(
      displayColumns,
      input.measuredColumnWidths,
      input.containerWidth,
      input.columnWidths
    )
  }
}
