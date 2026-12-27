import type {
  TableProps as CoreTableProps,
  SortState,
  PaginationConfig,
  TableColumn,
  TableGroupBlock,
  calculatePagination,
  getFixedColumnOffsets
} from '@expcat/tigercat-core'

/**
 * Public React Table prop interface — core contract plus className.
 */
export interface TableProps<T = Record<string, unknown>> extends CoreTableProps<T> {
  className?: string
  /** @internal Imperative scroll command with a per-call sequence. */
  _scrollCommand?: { seq: number; index: number }
}

/**
 * Internal context returned by `useTableState` and consumed by render-* modules.
 *
 * Records are typed as `Record<string, unknown>` here for ergonomic state-hook
 * implementation; the public `TableProps<T>` API restores generic typing at
 * the wrapper level via narrow casts.
 */
export interface TableContext {
  // computed-equivalent values
  paginationConfig: PaginationConfig | null
  columnWidth: (column: TableColumn) => string | undefined
  displayColumns: TableColumn[]
  fixedColumnsInfo: ReturnType<typeof getFixedColumnOffsets>
  frozenColumnWidths: Record<string, number>
  processedData: Record<string, unknown>[]
  paginatedData: Record<string, unknown>[]
  pageRowKeys: (string | number)[]
  processedRowKeys: (string | number)[]
  pageSourceIndices: number[]
  selectedRowKeySet: Set<string>
  expandedRowKeySet: Set<string>
  totalColumnCount: number
  paginationInfo: ReturnType<typeof calculatePagination> | null
  allSelected: boolean
  someSelected: boolean
  groupBlocks: TableGroupBlock<Record<string, unknown>>[] | null
  sortState: SortState
  filterState: Record<string, unknown>
  currentPage: number
  currentPageSize: number
  hiddenColumnKeys: string[]
  selectedRowKeys: (string | number)[]
  /** Loaded rows that pass getCheckboxProps (disabled rows excluded). */
  loadedSelectableRowKeys: (string | number)[]

  // editable state
  editingCell: { rowIndex: number; columnKey: string } | null
  editingValue: string | number
  setEditingValue: (value: string | number) => void

  // handlers
  toggleColumnLock: (key: string) => void
  handleSetHiddenColumns: (hiddenKeys: string[]) => void
  handleSort: (columnKey: string) => void
  handleFilter: (columnKey: string, value: unknown) => void
  handlePageChange: (page: number) => void
  handlePageSizeChange: (size: number) => void
  handleSetSort: (sort: SortState) => void
  handleRowClick: (record: Record<string, unknown>, index: number, key: string | number) => void
  handleToggleExpand: (key: string | number, record: Record<string, unknown>) => void
  handleSelectRow: (key: string | number, checked: boolean) => void
  handleSelectAll: (checked: boolean) => void
  handleSelectLoaded: (checked?: boolean) => void
  isCellEditable: (columnKey: string, rowIndex: number) => boolean
  startEditing: (rowIndex: number, columnKey: string, currentValue: unknown) => void
  commitEdit: (rawOverride?: unknown) => void
  cancelEdit: () => void
  handleExport: () => void
  handleDragStart: (columnKey: string) => void
  handleDrop: (targetKey: string) => void
  handleRowDragStart: (rowKey: string | number) => void
  handleRowDrop: (targetKey: string | number) => void
  applyMultiSort: (columnKey: string) => void
  applyColumnWidth: (key: string, width: number) => void
  toggleGroup: (key: string) => void
  replaceSelectedKeys: (keys: (string | number)[]) => void
  multiSort: { key: string; direction: 'asc' | 'desc' }[] | undefined
  widthMap: Record<string, number>
  collapsedGroups: string[]
  groupCollapseEnabled: boolean
  selectionLive: string
  dragLive: string
  setPreviousSelectionCount: (count: number | null) => void
  previousSelectionCount: number | null
  setSelectionLive: (text: string) => void
}
