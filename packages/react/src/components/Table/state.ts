import { useEffect, useMemo, useRef, useState } from 'react'
import {
  DEFAULT_TABLE_SORT,
  EMPTY_TABLE_FILTER_RULES,
  EMPTY_TABLE_FILTERS,
  EMPTY_TABLE_HIDDEN_KEYS,
  EMPTY_TABLE_RECORDS,
  applyTableColumnOrder,
  commitTableCellEdit,
  freezeTableColumnWidths,
  getNextTableColumnFixed,
  getNextTableExpandKeys,
  getNextTableSelectAllKeys,
  getNextTableSelectRowKeys,
  getNextTableSortState,
  calculatePagination,
  buildTableGroupBlocks,
  getFixedColumnOffsets,
  hasTableSelectionColumn,
  paginateData,
  resolveTableDisplayColumns,
  resolveTablePaginationTotal,
  resolveTableProcessedRows,
  indexTableDataSource,
  mergeTableFilterValue,
  mergeTablePagination,
  commitValidatedCellEdit,
  dragMoveAnnouncement,
  nextMultiSort,
  reorderByHandle,
  toggleCollapsedKey,
  coerceTableEditValue,
  getTableCellValue,
  getTableSelectionState,
  resolveTableColumnWidth,
  resolveTableExportRecords,
  resolveTableKeyList,
  resolveTableQueryPage,
  resolveTableRowKeys,
  resolveTableSelectLoadedKeys,
  shouldSkipTableLocalProcessing,
  tableRowKeyId,
  type FilterRule,
  type PaginationConfig,
  type SortState,
  type TableColumn,
  type TableExportScope,
  type TableFixedPosition,
  type ExpandableConfig,
  type RowSelectionConfig
} from '@expcat/tigercat-core'
import { downloadTableExport, exportTableData } from '@expcat/tigercat-core/utils/table-export'
import { formatTableCsvColumns } from '../../../../core/src/internal/table-csv'
import {
  prepareTableData,
  projectTableData,
  type TablePipelineOps
} from '../../../../core/src/internal/table-pipeline'
import type { TableContext, TableProps } from './types'

const tablePipelineOps: TablePipelineOps = {
  indexTableDataSource,
  resolveTableProcessedRows,
  resolveTableDisplayColumns,
  resolveTableRowKeys,
  paginateData,
  buildTableGroupBlocks,
  resolveTablePaginationTotal,
  calculatePagination,
  getTableSelectionState,
  hasTableSelectionColumn,
  getFixedColumnOffsets
}

/**
 * Inputs consumed by the Table state hook. Mirrors the props that influence
 * derived data + handlers but excludes pure render-only props.
 */
export interface UseTableStateInput {
  columns: TableProps['columns']
  dataSource?: Record<string, unknown>[]
  hiddenColumnKeys?: string[]
  defaultHiddenColumnKeys?: string[]
  sort?: SortState
  defaultSort?: SortState
  filters?: Record<string, unknown>
  defaultFilters?: Record<string, unknown>
  pagination: PaginationConfig | false | undefined
  rowSelection?: RowSelectionConfig
  expandable?: ExpandableConfig
  rowKey: string | ((record: Record<string, unknown>) => string | number)
  editable: boolean
  editableCells?: Record<string, number[]>
  filterMode: 'basic' | 'advanced'
  advancedFilterRules?: FilterRule[]
  groupBy?: string
  sorts?: { key: string; direction: 'asc' | 'desc' }[]
  columnLockable?: boolean
  columnWidths?: Record<string, number>
  collapsedGroupKeys?: string[]
  exportScope?: TableExportScope
  exportFilename: string
  columnOrder?: string[]
  columnFixed?: Record<string, TableFixedPosition | false>
  sortLocale?: string
  rowDraggable?: boolean
  measuredColumnWidths?: Record<string, number>
  containerWidth?: number

  onChange?: TableProps['onChange']
  onRowClick?: (record: Record<string, unknown>, index: number) => void
  onSelectionChange?: TableProps['onSelectionChange']
  onSortChange?: TableProps['onSortChange']
  onFilterChange?: TableProps['onFilterChange']
  onHiddenColumnKeysChange?: TableProps['onHiddenColumnKeysChange']
  onPageChange?: TableProps['onPageChange']
  onExpandChange?: TableProps['onExpandChange']
  onCellChange?: TableProps['onCellChange']
  onColumnOrderChange?: (columns: TableColumn[]) => void
  onColumnFixedChange?: TableProps['onColumnFixedChange']
  onRowOrderChange?: (rows: Record<string, unknown>[]) => void
  onExport?: TableProps['onExport']
  onSelectLoaded?: () => void
}

export function useTableState(input: UseTableStateInput): TableContext {
  const {
    columns,
    dataSource,
    hiddenColumnKeys,
    defaultHiddenColumnKeys,
    sort,
    defaultSort,
    filters,
    defaultFilters,
    pagination,
    rowSelection,
    expandable,
    rowKey,
    editable,
    editableCells,
    filterMode,
    advancedFilterRules,
    groupBy,
    sorts,
    columnLockable,
    columnWidths,
    collapsedGroupKeys,
    exportScope = 'all',
    exportFilename,
    columnOrder: columnOrderProp,
    columnFixed: columnFixedProp,
    sortLocale,
    rowDraggable,
    measuredColumnWidths,
    containerWidth,
    onChange,
    onRowClick,
    onSelectionChange,
    onSortChange,
    onFilterChange,
    onHiddenColumnKeysChange,
    onPageChange,
    onExpandChange,
    onCellChange,
    onColumnOrderChange,
    onColumnFixedChange,
    onRowOrderChange,
    onExport,
    onSelectLoaded
  } = input

  const sourceData = dataSource ?? EMPTY_TABLE_RECORDS

  const isSortControlled = sort !== undefined
  const isFiltersControlled = filters !== undefined
  const isHiddenColumnsControlled = hiddenColumnKeys !== undefined

  const paginationMerged = useMemo(() => mergeTablePagination(pagination), [pagination])
  const paginationConfig: PaginationConfig | null =
    paginationMerged === false ? null : paginationMerged
  const isCurrentPageControlled = paginationConfig?.current !== undefined
  const isPageSizeControlled = paginationConfig?.pageSize !== undefined

  const selectionControl = resolveTableKeyList(
    rowSelection?.selectedRowKeys,
    'rowSelection.selectedRowKeys'
  )
  const expandControl = resolveTableKeyList(
    expandable?.expandedRowKeys,
    'expandable.expandedRowKeys'
  )

  const [uncontrolledSortState, setUncontrolledSortState] = useState<SortState>(
    defaultSort ?? DEFAULT_TABLE_SORT
  )
  const [uncontrolledHiddenColumnKeys, setUncontrolledHiddenColumnKeys] = useState<string[]>(
    defaultHiddenColumnKeys ?? hiddenColumnKeys ?? EMPTY_TABLE_HIDDEN_KEYS
  )
  const [uncontrolledFilterState, setUncontrolledFilterState] = useState<Record<string, unknown>>(
    defaultFilters ?? EMPTY_TABLE_FILTERS
  )
  const [uncontrolledCurrentPage, setUncontrolledCurrentPage] = useState(
    () => paginationConfig?.defaultCurrent ?? paginationConfig?.current ?? 1
  )
  const [uncontrolledCurrentPageSize, setUncontrolledCurrentPageSize] = useState(
    () => paginationConfig?.defaultPageSize ?? paginationConfig?.pageSize ?? 10
  )
  const [uncontrolledSelectedRowKeys, setUncontrolledSelectedRowKeys] = useState<
    (string | number)[]
  >(rowSelection?.defaultSelectedRowKeys ?? [])
  const [uncontrolledExpandedRowKeys, setUncontrolledExpandedRowKeys] = useState<
    (string | number)[]
  >(expandable?.defaultExpandedRowKeys ?? [])
  const [multiSort, setMultiSort] = useState(sorts)
  const [localWidths, setLocalWidths] = useState<Record<string, number>>({})
  const widthMap = columnWidths ?? localWidths
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>(() => [
    ...(collapsedGroupKeys ?? [])
  ])
  const [selectionLive, setSelectionLive] = useState('')
  const [dragLive, setDragLive] = useState('')
  const [previousSelectionCount, setPreviousSelectionCount] = useState<number | null>(null)
  useEffect(() => {
    setMultiSort(sorts)
  }, [sorts])
  useEffect(() => {
    if (collapsedGroupKeys) setCollapsedGroups([...collapsedGroupKeys])
  }, [collapsedGroupKeys])
  const groupCollapseEnabled = collapsedGroupKeys !== undefined
  const [columnOrder, setColumnOrder] = useState<string[] | null>(null)
  const [fixedOverrides, setFixedOverrides] = useState<Record<string, TableFixedPosition | false>>(
    {}
  )
  const isColumnOrderControlled = columnOrderProp !== undefined
  const isColumnFixedControlled = columnFixedProp !== undefined

  const sortState = isSortControlled ? (sort as SortState) : uncontrolledSortState
  const effectiveHiddenColumnKeys = isHiddenColumnsControlled
    ? (hiddenColumnKeys as string[])
    : uncontrolledHiddenColumnKeys
  const filterState = isFiltersControlled
    ? (filters as Record<string, unknown>)
    : uncontrolledFilterState
  const currentPage = isCurrentPageControlled
    ? (paginationConfig!.current as number)
    : uncontrolledCurrentPage
  const currentPageSize = isPageSizeControlled
    ? (paginationConfig!.pageSize as number)
    : uncontrolledCurrentPageSize
  const selectedRowKeys = selectionControl.controlled
    ? selectionControl.keys
    : uncontrolledSelectedRowKeys
  const expandedRowKeys = expandControl.controlled
    ? expandControl.keys
    : uncontrolledExpandedRowKeys

  const prevColumnKeys = useRef(columns.map((column) => column.key).join('\0'))
  const columnKeysSignature = columns.map((column) => column.key).join('\0')
  if (prevColumnKeys.current !== columnKeysSignature) {
    prevColumnKeys.current = columnKeysSignature
    if (!isColumnOrderControlled && columnOrder !== null) {
      setColumnOrder(null)
    }
  }

  const parentFixedRef = useRef<Record<string, TableFixedPosition | false | undefined>>({})
  if (!isColumnFixedControlled) {
    const dropped: string[] = []
    for (const column of columns) {
      const previous = parentFixedRef.current[column.key]
      if (
        previous !== undefined &&
        previous !== column.fixed &&
        Object.prototype.hasOwnProperty.call(fixedOverrides, column.key)
      ) {
        dropped.push(column.key)
      }
    }
    if (dropped.length > 0) {
      const next = { ...fixedOverrides }
      for (const key of dropped) delete next[key]
      setFixedOverrides(next)
    }
  }
  parentFixedRef.current = Object.fromEntries(columns.map((column) => [column.key, column.fixed]))

  const effectiveColumnOrder = isColumnOrderControlled
    ? columnOrderProp
    : (columnOrder ?? undefined)
  const effectiveFixedOverrides = useMemo(
    () => (isColumnFixedControlled ? (columnFixedProp ?? {}) : fixedOverrides),
    [isColumnFixedControlled, columnFixedProp, fixedOverrides]
  )

  const getRowKey = rowSelection?.getRowKey
  const sourceRowKeys = useMemo(
    () => resolveTableRowKeys(sourceData, rowKey, getRowKey),
    [sourceData, rowKey, getRowKey]
  )

  const skipLocalProcessing = shouldSkipTableLocalProcessing(paginationMerged)
  const prepared = useMemo(
    () =>
      prepareTableData(tablePipelineOps, {
        columns,
        dataSource: sourceData,
        hiddenColumnKeys: effectiveHiddenColumnKeys,
        columnOrder: effectiveColumnOrder,
        fixedOverrides: effectiveFixedOverrides,
        filters: filterState,
        sort: sortState,
        filterMode,
        advancedFilterRules: advancedFilterRules ?? EMPTY_TABLE_FILTER_RULES,
        groupBy,
        skipLocalProcessing,
        rowKey,
        getRowKey,
        sourceRowKeys,
        sortLocale,
        sorts: multiSort
      }),
    [
      columns,
      sourceData,
      effectiveHiddenColumnKeys,
      effectiveColumnOrder,
      effectiveFixedOverrides,
      filterState,
      sortState,
      filterMode,
      advancedFilterRules,
      groupBy,
      skipLocalProcessing,
      rowKey,
      getRowKey,
      sourceRowKeys,
      sortLocale,
      multiSort
    ]
  )

  const view = useMemo(
    () =>
      projectTableData(tablePipelineOps, {
        prepared,
        pagination: paginationMerged,
        currentPage,
        currentPageSize,
        rowSelection,
        expandable,
        selectedRowKeys,
        columnWidths: widthMap,
        measuredColumnWidths,
        containerWidth,
        rowDraggable
      }),
    [
      prepared,
      paginationMerged,
      currentPage,
      currentPageSize,
      rowSelection,
      expandable,
      selectedRowKeys,
      widthMap,
      measuredColumnWidths,
      containerWidth,
      rowDraggable
    ]
  )

  const selectedRowKeySet = useMemo(
    () => new Set(selectedRowKeys.map((key) => tableRowKeyId(key))),
    [selectedRowKeys]
  )
  const expandedRowKeySet = useMemo(
    () => new Set(expandedRowKeys.map((key) => tableRowKeyId(key))),
    [expandedRowKeys]
  )

  const [frozenColumnWidths, setFrozenColumnWidths] = useState<Record<string, number>>({})

  useEffect(() => {
    setFrozenColumnWidths((prev) =>
      freezeTableColumnWidths(view.displayColumns, measuredColumnWidths, prev, widthMap)
    )
  }, [view.displayColumns, measuredColumnWidths, widthMap])

  function emitChange(next: {
    sort?: SortState
    filters?: Record<string, unknown>
    pagination?: { current: number; pageSize: number } | null
  }) {
    onChange?.({
      sort: next.sort ?? sortState,
      filters: next.filters ?? filterState,
      pagination:
        next.pagination !== undefined
          ? next.pagination
          : paginationMerged !== false
            ? { current: currentPage, pageSize: currentPageSize }
            : null
    })
  }

  function handleSetHiddenColumns(hiddenKeys: string[]) {
    if (!isHiddenColumnsControlled) {
      setUncontrolledHiddenColumnKeys(hiddenKeys)
    }
    onHiddenColumnKeysChange?.(hiddenKeys)
  }

  function toggleColumnLock(columnKey: string) {
    const original = columns.find((column) => column.key === columnKey)?.fixed
    const current = isColumnFixedControlled
      ? Object.prototype.hasOwnProperty.call(columnFixedProp ?? {}, columnKey)
        ? columnFixedProp?.[columnKey]
        : original
      : Object.prototype.hasOwnProperty.call(fixedOverrides, columnKey)
        ? fixedOverrides[columnKey]
        : original
    const nextFixed = getNextTableColumnFixed(current, original)
    if (!isColumnFixedControlled) {
      setFixedOverrides({ ...fixedOverrides, [columnKey]: nextFixed })
    }
    const fullColumns = applyTableColumnOrder(columns, effectiveColumnOrder).map((column) =>
      column.key === columnKey ? { ...column, fixed: nextFixed } : column
    )
    onColumnFixedChange?.(columnKey, nextFixed, fullColumns)
  }

  function queryPage(): number {
    const nextPage = resolveTableQueryPage(isCurrentPageControlled, currentPage)
    if (!isCurrentPageControlled && nextPage !== currentPage) {
      setUncontrolledCurrentPage(nextPage)
    }
    return nextPage
  }

  function handleSetSort(newSortState: SortState) {
    if (!isSortControlled) {
      setUncontrolledSortState(newSortState)
    }
    const nextPage = queryPage()
    onSortChange?.(newSortState)
    emitChange({
      sort: newSortState,
      pagination:
        paginationMerged !== false ? { current: nextPage, pageSize: currentPageSize } : null
    })
    if (paginationMerged !== false && nextPage !== currentPage) {
      onPageChange?.({ current: nextPage, pageSize: currentPageSize })
    }
  }

  function handleSort(columnKey: string) {
    const column = view.displayColumns.find((item) => item.key === columnKey)
    if (!column || !column.sortable) return
    if (multiSort !== undefined) {
      applyMultiSort(columnKey)
      return
    }
    handleSetSort(getNextTableSortState(sortState, columnKey))
  }

  function handleFilter(columnKey: string, value: unknown) {
    const newFilterState = mergeTableFilterValue(filterState, columnKey, value)
    if (!isFiltersControlled) {
      setUncontrolledFilterState(newFilterState)
    }
    const nextPage = queryPage()
    onFilterChange?.(newFilterState)
    if (paginationMerged !== false) {
      onPageChange?.({ current: nextPage, pageSize: currentPageSize })
    }
    emitChange({
      filters: newFilterState,
      pagination:
        paginationMerged !== false ? { current: nextPage, pageSize: currentPageSize } : null
    })
  }

  function handlePageChange(page: number) {
    if (!isCurrentPageControlled) {
      setUncontrolledCurrentPage(page)
    }
    onPageChange?.({ current: page, pageSize: currentPageSize })
    emitChange({ pagination: { current: page, pageSize: currentPageSize } })
  }

  function handlePageSizeChange(pageSize: number) {
    if (!isPageSizeControlled) {
      setUncontrolledCurrentPageSize(pageSize)
    }
    const nextPage = queryPage()
    onPageChange?.({ current: nextPage, pageSize })
    emitChange({ pagination: { current: nextPage, pageSize } })
  }

  function handleToggleExpand(key: string | number, record: Record<string, unknown>) {
    const next = getNextTableExpandKeys(expandedRowKeys, key)
    if (!expandControl.controlled) {
      setUncontrolledExpandedRowKeys(next.keys)
    }
    onExpandChange?.(next.keys, record, next.expanded)
  }

  function handleRowClick(record: Record<string, unknown>, index: number, key: string | number) {
    onRowClick?.(record, index)
    if (expandable?.expandRowByClick) {
      const isExpandableRow = expandable?.rowExpandable ? expandable.rowExpandable(record) : true
      if (isExpandableRow) {
        handleToggleExpand(key, record)
      }
    }
    if (rowSelection && rowSelection.showCheckbox === false) {
      const selected = selectedRowKeys.some((item) => tableRowKeyId(item) === tableRowKeyId(key))
      handleSelectRow(key, !selected)
    }
  }

  const loadedSelectableRowKeys = useMemo(
    () =>
      getTableSelectionState({
        records: view.processedData,
        rowKeys: view.processedRowKeys,
        selectedRowKeys,
        getCheckboxProps: rowSelection?.getCheckboxProps
      }).selectableRowKeys,
    [view, selectedRowKeys, rowSelection]
  )

  function handleSelectRow(key: string | number, checked: boolean) {
    const selectable = view.selectableRowKeys.some(
      (item) => tableRowKeyId(item) === tableRowKeyId(key)
    )
    if (!selectable) return
    const newKeys = getNextTableSelectRowKeys({
      selectedRowKeys,
      key,
      checked,
      type: rowSelection?.type
    })
    if (!selectionControl.controlled) {
      setUncontrolledSelectedRowKeys(newKeys)
    }
    onSelectionChange?.(newKeys)
  }

  function handleSelectAll(checked: boolean) {
    const newKeys = getNextTableSelectAllKeys(selectedRowKeys, view.selectableRowKeys, checked)
    if (!selectionControl.controlled) {
      setUncontrolledSelectedRowKeys(newKeys)
    }
    onSelectionChange?.(newKeys)
  }

  function handleSelectLoaded(checked = true) {
    const remote = shouldSkipTableLocalProcessing(paginationMerged)
    const result = resolveTableSelectLoadedKeys({
      remote,
      selectedKeys: selectedRowKeys,
      loadedSelectableKeys: loadedSelectableRowKeys,
      checked
    })
    if (result.emitOnly) {
      onSelectLoaded?.()
      return
    }
    if (!selectionControl.controlled) {
      setUncontrolledSelectedRowKeys(result.keys)
    }
    onSelectionChange?.(result.keys)
  }

  const [editingCell, setEditingCell] = useState<{ rowIndex: number; columnKey: string } | null>(
    null
  )
  // Select editors keep the raw option type (string | number) so blur commits
  // and validation retries do not stringify numeric options. Text and number
  // editors always store strings.
  const [editingValue, setEditingValue] = useState<string | number>('')

  function isCellEditable(columnKey: string, rowIndex: number): boolean {
    const column = columns.find((item) => item.key === columnKey)
    if (column?.edit) return true
    if (!editable) return false
    if (!editableCells) return true
    return editableCells[columnKey]?.includes(rowIndex) === true
  }

  function startEditing(rowIndex: number, columnKey: string, currentValue: unknown) {
    setEditingCell({ rowIndex, columnKey })
    const column = columns.find((item) => item.key === columnKey)
    setEditingValue(
      column?.edit === 'select' && typeof currentValue === 'number'
        ? currentValue
        : String(currentValue ?? '')
    )
  }

  function commitEdit(rawOverride?: unknown) {
    if (!editingCell) return
    const raw = rawOverride !== undefined ? rawOverride : editingValue
    const column = columns.find((item) => item.key === editingCell.columnKey)
    if (column?.edit || column?.validate) {
      const result = commitValidatedCellEdit({
        data: sourceData as Record<string, unknown>[],
        rowIndex: editingCell.rowIndex,
        column,
        raw
      })
      if (!result.ok) return
      onCellChange?.(editingCell.rowIndex, editingCell.columnKey, result.value, result.nextData)
      setEditingCell(null)
      return
    }
    const original = column
      ? getTableCellValue(sourceData[editingCell.rowIndex] ?? {}, column)
      : undefined
    const value = coerceTableEditValue(original, String(raw ?? ''))
    const nextData = commitTableCellEdit(sourceData, editingCell.rowIndex, column, value)
    onCellChange?.(editingCell.rowIndex, editingCell.columnKey, value, nextData)
    setEditingCell(null)
  }

  function cancelEdit() {
    setEditingCell(null)
  }

  function handleExport() {
    const options = {
      scope: exportScope,
      pageRecords: view.paginatedData,
      processedRecords: view.processedData,
      processedKeys: view.processedRowKeys,
      selectedKeys: selectedRowKeys
    }
    const columns = view.displayColumns
    const formatColumns = columns.some((column) => column.cellFormatter)
    const rows = resolveTableExportRecords(options)
    const content = formatColumns
      ? exportTableData(...formatTableCsvColumns(columns, rows))
      : exportTableData(columns, rows)
    downloadTableExport(content, exportFilename)
    onExport?.(content)
  }

  const [dragColumnKey, setDragColumnKey] = useState<string | null>(null)

  function handleDragStart(columnKey: string) {
    setDragColumnKey(columnKey)
  }

  function applyMultiSort(columnKey: string) {
    const next = nextMultiSort(multiSort ?? [], columnKey)
    setMultiSort(next)
    onSortChange?.(next[0] ?? null)
  }

  function applyColumnWidth(key: string, width: number) {
    setLocalWidths((current) => ({ ...current, [key]: width }))
  }

  function toggleGroup(key: string) {
    setCollapsedGroups((current) => toggleCollapsedKey(current, key))
  }

  function replaceSelectedKeys(keys: (string | number)[]) {
    // Panel announcements bypass the single-row path; route them through the
    // loaded selectable set so disabled rows can neither be selected nor
    // cleared, and keys outside the loaded set stay untouched.
    const selectableIds = new Set(loadedSelectableRowKeys.map((key) => tableRowKeyId(key)))
    const requested = keys.filter((key) => selectableIds.has(tableRowKeyId(key)))
    const preserved = getNextTableSelectAllKeys(selectedRowKeys, loadedSelectableRowKeys, false)
    const nextKeys = getNextTableSelectAllKeys(preserved, requested, true)
    if (!selectionControl.controlled) setUncontrolledSelectedRowKeys(nextKeys)
    onSelectionChange?.(nextKeys)
  }

  function handleDrop(targetKey: string) {
    if (!dragColumnKey || dragColumnKey === targetKey) return
    const fullColumns = applyTableColumnOrder(columns, effectiveColumnOrder)
    const from = fullColumns.findIndex((column) => column.key === dragColumnKey)
    const to = fullColumns.findIndex((column) => column.key === targetKey)
    const nextColumns = reorderByHandle(fullColumns, from, to)
    setDragLive(dragMoveAnnouncement(from, to))
    if (!isColumnOrderControlled) {
      setColumnOrder(nextColumns.map((column) => column.key))
    }
    onColumnOrderChange?.(nextColumns)
    setDragColumnKey(null)
  }

  const [dragRowKey, setDragRowKey] = useState<string | number | null>(null)

  function handleRowDragStart(rowKeyValue: string | number) {
    setDragRowKey(rowKeyValue)
  }

  function handleRowDrop(targetKey: string | number) {
    if (dragRowKey === null || dragRowKey === targetKey) return
    const from = sourceRowKeys.findIndex((key) => tableRowKeyId(key) === tableRowKeyId(dragRowKey))
    const to = sourceRowKeys.findIndex((key) => tableRowKeyId(key) === tableRowKeyId(targetKey))
    const nextRows = reorderByHandle(sourceData, from, to)
    setDragLive(dragMoveAnnouncement(from, to))
    onRowOrderChange?.(nextRows)
    setDragRowKey(null)
  }

  return {
    paginationConfig,
    displayColumns: view.displayColumns,
    fixedColumnsInfo: view.fixedColumnsInfo,
    frozenColumnWidths,
    columnWidth: (column) =>
      resolveTableColumnWidth(
        column,
        columnLockable || view.fixedColumnsInfo.hasFixedColumns ? frozenColumnWidths : undefined,
        widthMap
      ),
    processedData: view.processedData,
    paginatedData: view.paginatedData,
    pageRowKeys: view.pageRowKeys,
    pageSourceIndices: view.pageSourceIndices,
    selectedRowKeySet,
    expandedRowKeySet,
    totalColumnCount: view.totalColumnCount,
    paginationInfo: view.paginationInfo,
    allSelected: view.allSelected,
    someSelected: view.someSelected,
    groupBlocks: view.groupBlocks,
    processedRowKeys: view.processedRowKeys,
    sortState,
    filterState,
    currentPage,
    currentPageSize,
    hiddenColumnKeys: effectiveHiddenColumnKeys,
    selectedRowKeys,
    loadedSelectableRowKeys,
    editingCell,
    editingValue,
    setEditingValue,
    toggleColumnLock,
    handleSetHiddenColumns,
    handleSort,
    handleFilter,
    handlePageChange,
    handlePageSizeChange,
    handleSetSort,
    handleRowClick,
    handleToggleExpand,
    handleSelectRow,
    handleSelectAll,
    handleSelectLoaded,
    isCellEditable,
    startEditing,
    commitEdit,
    cancelEdit,
    handleExport,
    handleDragStart,
    handleDrop,
    handleRowDragStart,
    handleRowDrop,
    applyMultiSort,
    applyColumnWidth,
    toggleGroup,
    replaceSelectedKeys,
    multiSort,
    widthMap,
    collapsedGroups,
    groupCollapseEnabled,
    selectionLive,
    dragLive,
    setPreviousSelectionCount,
    previousSelectionCount,
    setSelectionLive
  }
}
