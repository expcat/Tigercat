/**
 * Table component utilities and styling functions
 */

import { classNames } from './class-names'
import { devWarn } from './dev-warn'
import { isBrowser } from './env'
import { RESPONSIVE_BREAKPOINT_FALLBACK_PX } from './responsive'
import { getTableColumnDataKey } from './table-column-field'
import { treeKeyId } from './tree-utils'
import type {
  TableSize,
  ColumnAlign,
  SortDirection,
  SortState,
  TableColumn,
  TableResponsiveMode,
  TableCardBreakpoint,
  TableFixedCellClassNameContext,
  TableFixedHeaderClassNameContext,
  TableFixedPosition,
  TableCardLayoutItem
} from '../types/table'
import { calculateVirtualRange } from './virtual-list-utils'

/**
 * Base table container classes
 */
export const tableContainerClasses = 'relative w-full overflow-auto'

/**
 * Base table classes.
 *
 * Uses `border-separate` + `border-spacing-0` (not `border-collapse`) on purpose:
 * `position: sticky` on `<th>`/`<td>` is unreliable under `border-collapse`
 * (fixed/locked columns drift or jitter while scrolling horizontally). In the
 * separate model sticky cells pin correctly. The trade-off is that borders on
 * `<tr>`/`<thead>` are not painted, so every horizontal separator must live on
 * the cells — see `getTableHeaderClasses`, `getTableRowClasses`,
 * `getExpandedRowClasses`, `tableSummaryRowClasses` and `tableGroupHeaderClasses`.
 */
export const tableBaseClasses = 'w-full border-separate border-spacing-0'

export const tableResponsiveTableClasses = 'max-sm:min-w-max'

export const tableResponsiveCardListClasses = 'hidden max-sm:grid max-sm:gap-3 max-sm:p-3'

/**
 * Static breakpoint → class maps for responsive card mode.
 *
 * Tailwind's JIT compiler only sees literal class strings, so each breakpoint
 * must be spelled out in full — never build `max-${bp}:hidden` dynamically.
 */
const CARD_HIDE_CLASSES: Record<TableCardBreakpoint, string> = {
  sm: 'max-sm:hidden',
  md: 'max-md:hidden',
  lg: 'max-lg:hidden'
}

const CARD_MINW_CLASSES: Record<TableCardBreakpoint, string> = {
  sm: 'max-sm:min-w-max',
  md: 'max-md:min-w-max',
  lg: 'max-lg:min-w-max'
}

const CARD_LIST_CLASSES: Record<TableCardBreakpoint, string> = {
  sm: 'hidden max-sm:grid max-sm:gap-3 max-sm:p-3',
  md: 'hidden max-md:grid max-md:gap-3 max-md:p-3',
  lg: 'hidden max-lg:grid max-lg:gap-3 max-lg:p-3'
}

export const tableResponsiveCardClasses =
  'rounded-[var(--tiger-radius-md)] border border-[var(--tiger-border)]/30 bg-[var(--tiger-surface)] shadow-sm'

export function getTableResponsiveCardClasses(cardPadding: string | false | undefined): string {
  return classNames(
    tableResponsiveCardClasses,
    cardPadding === false ? undefined : (cardPadding ?? 'p-3')
  )
}

export const tableResponsiveCardRowClasses =
  'grid grid-cols-[minmax(7rem,40%)_1fr] gap-3 border-b border-[var(--tiger-border)]/30 py-2 last:border-b-0'

export const tableResponsiveCardLabelClasses =
  'text-xs font-medium uppercase tracking-wider text-[var(--tiger-text-secondary)]'

export const tableResponsiveCardValueClasses =
  'min-w-0 text-sm text-[var(--tiger-text)] break-words'

export const tableResponsiveCardTitleClasses =
  'mb-2 text-sm font-semibold text-[var(--tiger-text)] break-words'

export const tableBackgroundClasses = 'bg-[var(--tiger-table-bg,var(--tiger-surface))]'

export const tableHeaderBackgroundClasses =
  'bg-[var(--tiger-table-header-bg,var(--tiger-surface-muted))]'

export const tableRowHoverClasses =
  'hover:bg-[var(--tiger-table-hover-bg,var(--tiger-outline-bg-hover))] transition-colors'

export const tableRowGroupHoverClasses =
  'group-hover:bg-[var(--tiger-table-hover-bg,var(--tiger-outline-bg-hover))]'

export const tableRowStripedClasses =
  'bg-[var(--tiger-table-stripe-bg,var(--tiger-surface-muted))]/50'

/**
 * Opaque striped background for sticky fixed cells.
 *
 * Fixed cells float above other columns, so the translucent
 * `tableRowStripedClasses` would let underlying content show through while
 * scrolling horizontally. color-mix yields the same visual color as the
 * 50% stripe overlay sitting on the table background.
 */
export const tableFixedCellStripedClasses =
  'bg-[color-mix(in_srgb,var(--tiger-table-stripe-bg,var(--tiger-surface-muted))_50%,var(--tiger-table-bg,var(--tiger-surface)))]'

export function getTableResponsiveTableClasses(
  mode: TableResponsiveMode,
  breakpoint: TableCardBreakpoint = 'sm'
): string {
  return mode === 'card' ? CARD_HIDE_CLASSES[breakpoint] : CARD_MINW_CLASSES[breakpoint]
}

/**
 * Resolve the card-list container classes for the configured breakpoint.
 */
export function getTableResponsiveCardListClasses(breakpoint: TableCardBreakpoint = 'sm'): string {
  return CARD_LIST_CLASSES[breakpoint]
}

/**
 * Card-list classes when JS owns which tree is mounted (no CSS hide).
 */
export const tableCardListVisibleClasses = 'grid gap-3 p-3'

/**
 * Sentinel option for the card-layout sort Select. `''` is Select's unselected
 * value, so "clear sort" cannot share it.
 */
export const TABLE_CARD_SORT_NONE = '__tiger-table-sort-none__'

export function getTableCardSortValue(sort: SortState): string {
  if (sort.key && sort.direction) return `${sort.key}:${sort.direction}`
  return TABLE_CARD_SORT_NONE
}

export function parseTableCardSortValue(value: string | number | undefined | null): SortState {
  const raw = value == null ? '' : String(value)
  if (!raw || raw === TABLE_CARD_SORT_NONE) {
    return { key: null, direction: null }
  }
  const separatorIndex = raw.lastIndexOf(':')
  if (separatorIndex <= 0) {
    return { key: null, direction: null }
  }
  const key = raw.slice(0, separatorIndex)
  const direction = raw.slice(separatorIndex + 1)
  if (direction !== 'asc' && direction !== 'desc') {
    return { key: null, direction: null }
  }
  return { key, direction }
}

/**
 * Tailwind `max-sm` is `(max-width: ${sm - 1}px)` for a 640px `sm` token.
 */
export function getTableCardViewportQuery(breakpoint: TableCardBreakpoint = 'sm'): string {
  const minWidth = RESPONSIVE_BREAKPOINT_FALLBACK_PX[breakpoint]
  return `(max-width: ${minWidth - 1}px)`
}

/**
 * Subscribe to the card-mode max-width query. Defaults to table layout when
 * matchMedia is unavailable (SSR / node).
 */
export function subscribeTableCardViewport(
  breakpoint: TableCardBreakpoint,
  onChange: (isCardViewport: boolean) => void
): () => void {
  if (!isBrowser() || typeof window.matchMedia !== 'function') {
    onChange(false)
    return () => undefined
  }

  const media = window.matchMedia(getTableCardViewportQuery(breakpoint))
  const emit = (): void => {
    onChange(media.matches)
  }
  emit()

  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', emit)
    return () => media.removeEventListener('change', emit)
  }

  media.addListener(emit)
  return () => media.removeListener(emit)
}

export type TableChromeSlot = 'expand' | 'selection'

export function getTableChromeSlots(options: {
  hasSelectionColumn: boolean
  expand: 'start' | 'end' | false
}): { leading: TableChromeSlot[]; trailing: TableChromeSlot[] } {
  const leading: TableChromeSlot[] = []
  const trailing: TableChromeSlot[] = []
  if (options.expand === 'start') leading.push('expand')
  if (options.hasSelectionColumn) leading.push('selection')
  if (options.expand === 'end') trailing.push('expand')
  return { leading, trailing }
}

export function resolveTableExpandSlot(
  expandable?: { expandIconPosition?: 'start' | 'end' } | null
): 'start' | 'end' | false {
  if (!expandable) return false
  return expandable.expandIconPosition === 'end' ? 'end' : 'start'
}

/**
 * Variable-height extra rows (expand / group headers) are not in the fixed
 * itemHeight window. Virtual scrolling is ignored when either is set.
 */
export function canUseTableVirtualWindow(options: {
  expandable?: unknown
  groupBy?: string
  variableRowHeight?: boolean
  spannedCells?: boolean
}): boolean {
  return (
    !options.expandable && !options.groupBy && !options.variableRowHeight && !options.spannedCells
  )
}

export const tableExportBarClasses = 'mb-2 flex justify-end'

export const tableVirtualSpacerCellClasses = 'border-0 p-0 leading-none'

/**
 * Split visible columns into the card heading column and the body columns.
 *
 * - Columns flagged `hideInCard` are dropped entirely.
 * - The first remaining column flagged `cardTitle` becomes the heading.
 * - Body columns are ordered by `cardPriority` (ascending); columns without a
 *   priority keep their original relative order (Array.sort is stable).
 */
export interface CardColumnLayout<T = Record<string, unknown>> {
  titleColumn?: TableColumn<T>
  bodyColumns: TableColumn<T>[]
}

export function getCardColumns<T = Record<string, unknown>>(
  columns: TableColumn<T>[]
): CardColumnLayout<T> {
  const visible = columns.filter((column) => !column.hideInCard)
  const titleColumn = visible.find((column) => column.cardTitle)
  const bodyColumns = visible
    .filter((column) => column !== titleColumn)
    .sort(
      (a, b) =>
        (a.cardPriority ?? Number.POSITIVE_INFINITY) - (b.cardPriority ?? Number.POSITIVE_INFINITY)
    )

  return { titleColumn, bodyColumns }
}

/**
 * Filter out columns whose key is listed in `hiddenKeys`.
 *
 * Returns the original array reference when no key matches, so memoized
 * consumers (fixed-column offsets, card layout) keep referential stability.
 */
export function filterHiddenColumns<T = Record<string, unknown>>(
  columns: TableColumn<T>[],
  hiddenKeys?: readonly string[]
): TableColumn<T>[] {
  if (!hiddenKeys || hiddenKeys.length === 0) {
    return columns
  }
  const hidden = new Set(hiddenKeys)
  const visible = columns.filter((column) => !hidden.has(column.key))
  return visible.length === columns.length ? columns : visible
}

/** Columns grouped by their logical fixed edge. Order inside each bucket is kept. */
export interface PinnedColumnSlice<T> {
  start: TableColumn<T>[]
  middle: TableColumn<T>[]
  end: TableColumn<T>[]
}

/**
 * Stable split by `fixed`. Only `start` and `end` pin a column; `false` and
 * unset values go to `middle`.
 */
export function splitPinnedColumns<T>(columns: readonly TableColumn<T>[]): PinnedColumnSlice<T> {
  const start: TableColumn<T>[] = []
  const middle: TableColumn<T>[] = []
  const end: TableColumn<T>[] = []
  for (const column of columns) {
    if (column.fixed === 'start') start.push(column)
    else if (column.fixed === 'end') end.push(column)
    else middle.push(column)
  }
  return { start, middle, end }
}

/**
 * Keep fixed columns visually contiguous so sticky offsets never leave gaps.
 * Returns the given array when no column is fixed, so memoized consumers keep
 * referential stability.
 */
export function orderTableFixedColumns<T = Record<string, unknown>>(
  columns: TableColumn<T>[]
): TableColumn<T>[] {
  const { start, middle, end } = splitPinnedColumns(columns)
  if (start.length === 0 && end.length === 0) return columns
  return [...start, ...middle, ...end]
}

/**
 * Parse a column width into a pixel number.
 *
 * Notes:
 * - Returns 0 when width is undefined or not a pixel value.
 * - For sticky/fixed columns, a numeric (or px string) width is recommended.
 */
export function parseWidthToPx(width?: string | number, containerWidth?: number): number {
  if (typeof width === 'number' && Number.isFinite(width)) {
    return width
  }

  if (typeof width === 'string') {
    const trimmed = width.trim()
    const percent = trimmed.match(/^(\d+(?:\.\d+)?)%$/)
    if (percent) {
      if (typeof containerWidth === 'number' && containerWidth > 0) {
        return (Number(percent[1]) / 100) * containerWidth
      }
      return 0
    }
    const match = trimmed.match(/^(\d+(?:\.\d+)?)(px)?$/)
    if (match) {
      return Number(match[1])
    }
    if (trimmed) {
      devWarn(
        `Table.width.${trimmed}`,
        `Table column width "${trimmed}" is not px or %; fixed columns need a resolvable width`
      )
    }
  }

  return 0
}

/**
 * Tailwind action-column widths used by the selection / expand cells
 * (`getCheckboxCellClasses` / `getExpandIconCellClasses` → `w-8`/`w-10`/`w-12`).
 *
 * Mirrored here so the `<colgroup>` pins those columns to the exact same width
 * the cells already render at.
 */
const TABLE_ACTION_COLUMN_WIDTH: Record<TableSize, string> = {
  sm: '2rem',
  md: '2.5rem',
  lg: '3rem'
}

function controlledColumnWidth(key: string, widths?: Record<string, number>): number | undefined {
  const width = widths?.[key]
  return typeof width === 'number' && Number.isFinite(width) && width >= 0 ? width : undefined
}

/**
 * Resolve the CSS width shared by col, th, td and the horizontal window.
 *
 * - Controlled pixels win, then declared `width` (number → `"Npx"`, string passed through).
 * - Otherwise the frozen (first-measured) width is used.
 * - Returns `undefined` when neither is available so the column stays auto-sized
 *   until its first measurement is captured.
 */
export function resolveTableColumnWidth<T = Record<string, unknown>>(
  column: Pick<TableColumn<T>, 'key' | 'width'>,
  frozenWidths: Record<string, number> | undefined = undefined,
  columnWidths?: Record<string, number>
): string | undefined {
  const width = controlledColumnWidth(column.key, columnWidths) ?? column.width
  if (width !== undefined) {
    return typeof width === 'number' ? `${width}px` : width
  }

  const frozen = frozenWidths?.[column.key]
  return frozen && frozen > 0 ? `${frozen}px` : undefined
}

export interface TableColgroupEntry {
  key: string
  width?: string
}

export interface TableColgroupOptions<T = Record<string, unknown>> {
  columns: TableColumn<T>[]
  frozenWidths?: Record<string, number>
  columnWidths?: Record<string, number>
  size: TableSize
  hasSelectionColumn: boolean
  expand: 'start' | 'end' | false
}

/**
 * Build the ordered `<colgroup>` descriptor for a table.
 *
 * The order mirrors the rendered cells: an optional leading expand column, an
 * optional selection column, the data columns, then an optional trailing expand
 * column. Pinning every column width via `<col>` decouples column width from a
 * column's `fixed`/lock state, so toggling a lock no longer reflows widths and
 * the measure → offset → reflow → re-measure feedback loop is broken.
 */
export function getTableColgroup<T = Record<string, unknown>>(
  options: TableColgroupOptions<T>
): TableColgroupEntry[] {
  const { columns, frozenWidths = {}, size, hasSelectionColumn, expand } = options
  const actionWidth = TABLE_ACTION_COLUMN_WIDTH[size]
  const entries: TableColgroupEntry[] = []

  if (expand === 'start') {
    entries.push({ key: '__expand__', width: actionWidth })
  }
  if (hasSelectionColumn) {
    entries.push({ key: '__selection__', width: actionWidth })
  }
  for (const column of columns) {
    entries.push({
      key: column.key,
      width: resolveTableColumnWidth(column, frozenWidths, options.columnWidths)
    })
  }
  if (expand === 'end') {
    entries.push({ key: '__expand__', width: actionWidth })
  }

  return entries
}

export function hasTableSelectionColumn(rowSelection?: { showCheckbox?: boolean } | null): boolean {
  return !!rowSelection && rowSelection.showCheckbox !== false
}

export interface TableSelectionStateInput<T = Record<string, unknown>> {
  records: T[]
  rowKeys: (string | number)[]
  selectedRowKeys: (string | number)[]
  getCheckboxProps?: (record: T) => { disabled?: boolean } | undefined
}

export interface TableSelectionState {
  selectableRowKeys: (string | number)[]
  allSelected: boolean
  someSelected: boolean
}

export function tableRowKeyId(key: string | number): string {
  return treeKeyId(key)
}

export function getTableSelectionState<T = Record<string, unknown>>(
  input: TableSelectionStateInput<T>
): TableSelectionState {
  const selectedSet = new Set(input.selectedRowKeys.map((key) => tableRowKeyId(key)))
  const selectableRowKeys = input.rowKeys.filter((key, index) => {
    const record = input.records[index]
    return !input.getCheckboxProps?.(record)?.disabled
  })
  const allSelected =
    selectableRowKeys.length > 0 &&
    selectableRowKeys.every((key) => selectedSet.has(tableRowKeyId(key)))
  const someSelected =
    selectableRowKeys.some((key) => selectedSet.has(tableRowKeyId(key))) && !allSelected

  return { selectableRowKeys, allSelected, someSelected }
}

export function getNextTableSelectAllKeys(
  selectedRowKeys: (string | number)[],
  selectableRowKeys: (string | number)[],
  checked: boolean
): (string | number)[] {
  const selectableSet = new Set(selectableRowKeys.map((key) => tableRowKeyId(key)))
  if (!checked) {
    return selectedRowKeys.filter((key) => !selectableSet.has(tableRowKeyId(key)))
  }

  const next = [...selectedRowKeys]
  const nextSet = new Set(next.map((key) => tableRowKeyId(key)))
  for (const key of selectableRowKeys) {
    const id = tableRowKeyId(key)
    if (!nextSet.has(id)) {
      next.push(key)
      nextSet.add(id)
    }
  }
  return next
}

/**
 * Freeze the first measured width of each auto-sized column.
 *
 * Columns with a controlled or declared width already have a layout input.
 * Existing frozen entries are preserved; removed columns are pruned. When the
 * result is identical to `previousFrozen` the **same reference** is returned so
 * reactive consumers do not re-render — this is what keeps the ResizeObserver
 * from looping.
 */
export function freezeTableColumnWidths<T = Record<string, unknown>>(
  columns: Pick<TableColumn<T>, 'key' | 'width'>[],
  measuredWidths: Record<string, number> = {},
  previousFrozen: Record<string, number> = {},
  columnWidths?: Record<string, number>
): Record<string, number> {
  const next: Record<string, number> = {}

  for (const column of columns) {
    if (
      column.width !== undefined ||
      controlledColumnWidth(column.key, columnWidths) !== undefined
    ) {
      continue
    }
    const existing = previousFrozen[column.key]
    if (existing !== undefined) {
      next[column.key] = existing
      continue
    }
    const measured = measuredWidths[column.key]
    if (measured && measured > 0) {
      next[column.key] = measured
    }
  }

  const previousKeys = Object.keys(previousFrozen)
  const nextKeys = Object.keys(next)
  const unchanged =
    previousKeys.length === nextKeys.length &&
    nextKeys.every((key) => previousFrozen[key] === next[key])

  return unchanged ? previousFrozen : next
}

/**
 * Calculate sticky offsets for fixed columns.
 */
export function getFixedColumnOffsets<T = Record<string, unknown>>(
  columns: TableColumn<T>[],
  measuredColumnWidths: Record<string, number> = {},
  containerWidth?: number,
  columnWidths?: Record<string, number>
): {
  startOffsets: Record<string, number>
  endOffsets: Record<string, number>
  minTableWidth: number
  hasFixedColumns: boolean
} {
  const startOffsets: Record<string, number> = {}
  const endOffsets: Record<string, number> = {}
  let hasStartFixedColumns = false
  let hasEndFixedColumns = false

  // Sticky cells follow browser redistribution. Before this layout has a
  // positive measurement (including SSR), use the requested width.
  function offsetWidth(column: TableColumn<T>): number {
    const measured = measuredColumnWidths[column.key]
    if (measured > 0) return measured
    return (
      controlledColumnWidth(column.key, columnWidths) ??
      parseWidthToPx(column.width, containerWidth)
    )
  }

  let start = 0
  for (const column of columns) {
    if (column.fixed !== 'start') continue
    const width = offsetWidth(column)
    if (!(width > 0)) {
      devWarn(
        'Table.fixed.unmeasured',
        `Fixed column "${column.key}" has no resolvable width and is not pinned`
      )
      continue
    }
    startOffsets[column.key] = start
    hasStartFixedColumns = true
    start += width
  }

  let end = 0
  for (let i = columns.length - 1; i >= 0; i--) {
    const column = columns[i]
    if (column.fixed !== 'end') continue
    const width = offsetWidth(column)
    if (!(width > 0)) {
      devWarn(
        'Table.fixed.unmeasured',
        `Fixed column "${column.key}" has no resolvable width and is not pinned`
      )
      continue
    }
    endOffsets[column.key] = end
    hasEndFixedColumns = true
    end += width
  }

  const minTableWidth = columns.reduce((sum, col) => sum + offsetWidth(col), 0)
  const hasFixedColumns = hasStartFixedColumns || hasEndFixedColumns

  return { startOffsets, endOffsets, minTableWidth, hasFixedColumns }
}

/** Fixed body cell. Above ordinary cells, below the sticky header. */
export const TABLE_FIXED_CELL_Z_INDEX = 10
/** Sticky header row. Above fixed body cells. */
export const TABLE_STICKY_HEADER_Z_INDEX = 20
/** Fixed column inside the sticky header. Above the header row and fixed body cells. */
export const TABLE_FIXED_HEADER_Z_INDEX = 30

export interface TableFixedColumnStyle {
  position: 'sticky'
  insetInlineStart?: string
  insetInlineEnd?: string
  zIndex: number
}

export interface TableFixedColumnOffsetInfo {
  startOffsets: Record<string, number>
  endOffsets: Record<string, number>
}

export function getFixedColumnPosition<T = Record<string, unknown>>(
  column: Pick<TableColumn<T>, 'key' | 'fixed'>,
  fixedInfo: TableFixedColumnOffsetInfo
): TableFixedPosition | undefined {
  if (column.key in fixedInfo.startOffsets) return 'start'
  if (column.key in fixedInfo.endOffsets) return 'end'
  return undefined
}

export function getFixedColumnStyle<T = Record<string, unknown>>(
  column: Pick<TableColumn<T>, 'key' | 'fixed'>,
  fixedInfo: TableFixedColumnOffsetInfo,
  zIndex: number
): TableFixedColumnStyle | undefined {
  const fixed = getFixedColumnPosition(column, fixedInfo)
  if (fixed === 'start') {
    return {
      position: 'sticky',
      insetInlineStart: `${fixedInfo.startOffsets[column.key] ?? 0}px`,
      zIndex
    }
  }

  if (fixed === 'end') {
    return {
      position: 'sticky',
      insetInlineEnd: `${fixedInfo.endOffsets[column.key] ?? 0}px`,
      zIndex
    }
  }

  return undefined
}

function resolveFixedCellClassName<T = Record<string, unknown>>(
  column: TableColumn<T>,
  context: TableFixedCellClassNameContext<T>
): string | undefined {
  if (typeof column.fixedClassName === 'function') {
    return column.fixedClassName(context) || undefined
  }

  return column.fixedClassName || undefined
}

function resolveFixedHeaderClassName<T = Record<string, unknown>>(
  column: TableColumn<T>,
  context: TableFixedHeaderClassNameContext<T>
): string | undefined {
  if (typeof column.fixedHeaderClassName === 'function') {
    return column.fixedHeaderClassName(context) || undefined
  }

  return column.fixedHeaderClassName || undefined
}

export interface TableFixedCellClassOptions<T = Record<string, unknown>> {
  view: 'table' | 'virtual-table'
  column: TableColumn<T>
  record: T
  rowIndex: number
  striped: boolean
  stripedActive: boolean
  selected: boolean
  hoverable: boolean
  fixedInfo: TableFixedColumnOffsetInfo
  selectedClassName?: string
}

export function getTableFixedCellClasses<T = Record<string, unknown>>(
  options: TableFixedCellClassOptions<T>
): string | undefined {
  const fixed = getFixedColumnPosition(options.column, options.fixedInfo)
  if (!fixed) return undefined

  const context: TableFixedCellClassNameContext<T> = {
    view: options.view,
    column: options.column,
    fixed,
    record: options.record,
    rowIndex: options.rowIndex,
    striped: options.striped,
    selected: options.selected,
    hoverable: options.hoverable
  }

  return classNames(
    options.stripedActive ? tableFixedCellStripedClasses : tableBackgroundClasses,
    options.hoverable && tableRowGroupHoverClasses,
    options.selected && options.selectedClassName,
    resolveFixedCellClassName(options.column, context)
  )
}

export interface TableFixedHeaderClassOptions<T = Record<string, unknown>> {
  view: 'table' | 'virtual-table'
  column: TableColumn<T>
  stickyHeader: boolean
  fixedInfo: TableFixedColumnOffsetInfo
}

export function getTableFixedHeaderCellClasses<T = Record<string, unknown>>(
  options: TableFixedHeaderClassOptions<T>
): string | undefined {
  const fixed = getFixedColumnPosition(options.column, options.fixedInfo)
  if (!fixed) return undefined

  const context: TableFixedHeaderClassNameContext<T> = {
    view: options.view,
    column: options.column,
    fixed,
    stickyHeader: options.stickyHeader
  }

  return classNames(
    tableHeaderBackgroundClasses,
    resolveFixedHeaderClassName(options.column, context)
  )
}

export const TABLE_VIRTUAL_RECOMMENDATION_THRESHOLD = 1000

export interface TableVirtualRecommendationOptions {
  virtual?: boolean
  autoVirtual?: boolean
  dataLength: number
  threshold?: number
}

export interface TableVirtualRecommendation {
  enabled: boolean
  autoEnabled: boolean
  recommended: boolean
  threshold: number
  dataLength: number
}

/**
 * Resolve the public Table virtual strategy.
 *
 * Table stays opt-in for virtualization to avoid surprising layout changes.
 * `autoVirtual` defaults to false; large processed-row counts only set
 * `recommended` unless the caller opts in.
 */
export function getTableVirtualRecommendation(
  options: TableVirtualRecommendationOptions
): TableVirtualRecommendation {
  const threshold = options.threshold ?? TABLE_VIRTUAL_RECOMMENDATION_THRESHOLD
  const autoEnabled =
    options.virtual !== true && options.autoVirtual === true && options.dataLength >= threshold
  const enabled = options.virtual === true || autoEnabled

  return {
    enabled,
    autoEnabled,
    recommended: !enabled && options.dataLength >= threshold,
    threshold,
    dataLength: options.dataLength
  }
}

/**
 * Get table wrapper classes
 */
export function getTableWrapperClasses(
  bordered: boolean,
  maxHeight?: string | number,
  scrollable = true
): string {
  return classNames(
    'relative w-full',
    scrollable && 'overflow-auto',
    bordered &&
      'border border-[var(--tiger-border)]/30 rounded-[var(--tiger-radius-md)] overflow-hidden',
    scrollable && maxHeight && 'overflow-y-auto'
  )
}

/**
 * Get table header classes
 */
export function getTableHeaderClasses(stickyHeader: boolean): string {
  return classNames(
    tableHeaderBackgroundClasses,
    // border on cells, not <thead> — the table is `border-separate`
    '[&_th]:border-b [&_th]:border-[var(--tiger-border)]/30',
    stickyHeader && 'sticky top-0 z-20'
  )
}

/**
 * Get table header cell classes
 */
export function getTableHeaderCellClasses(
  size: TableSize,
  align: ColumnAlign,
  sortable: boolean,
  customClassName?: string
): string {
  const paddingClasses = {
    sm: 'px-3 py-2',
    md: 'px-4 py-3',
    lg: 'px-6 py-4'
  }

  const alignClasses = {
    left: 'text-start',
    center: 'text-center',
    right: 'text-end'
  }

  return classNames(
    'font-medium text-[var(--tiger-text-secondary)] text-xs uppercase tracking-wider',
    paddingClasses[size],
    alignClasses[align],
    sortable &&
      'cursor-pointer select-none hover:bg-[var(--tiger-table-bg,var(--tiger-surface))]/60 transition-colors',
    customClassName
  )
}

/**
 * Get table body row classes
 */
export function getTableRowClasses(
  hoverable: boolean,
  striped: boolean,
  isEven: boolean,
  customClassName?: string
): string {
  return classNames(
    // border on cells, not <tr> — the table is `border-separate`; `:not(:last-child)`
    // reproduces the old `last:border-b-0` (every row except the last gets a bottom rule)
    '[&:not(:last-child)>td]:border-b [&:not(:last-child)>td]:border-[var(--tiger-border)]/30',
    hoverable && tableRowHoverClasses,
    striped && isEven && tableRowStripedClasses,
    customClassName
  )
}

/**
 * Get table cell classes
 */
export function getTableCellClasses(
  size: TableSize,
  align: ColumnAlign,
  customClassName?: string
): string {
  const paddingClasses = {
    sm: 'px-3 py-2',
    md: 'px-4 py-3',
    lg: 'px-6 py-4'
  }

  const alignClasses = {
    left: 'text-start',
    center: 'text-center',
    right: 'text-end'
  }

  return classNames(
    'text-sm text-[var(--tiger-text)]',
    paddingClasses[size],
    alignClasses[align],
    customClassName
  )
}

/**
 * Get sort icon classes
 */
export function getSortIconClasses(active: boolean): string {
  return classNames(
    'inline-block ms-1 transition-colors',
    active ? 'text-[var(--tiger-primary)]' : 'text-[var(--tiger-text-secondary)]'
  )
}

/**
 * Reset native button chrome so a sortable header still looks like a `<th>` label.
 */
export const tableSortButtonClasses =
  'inline-flex items-center appearance-none border-0 bg-transparent p-0 font-[inherit] text-inherit cursor-pointer rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--tiger-focus-ring)]/40'

/**
 * Get empty state classes
 */
export const tableEmptyStateClasses = 'text-center py-12 text-[var(--tiger-text-secondary)]'

/**
 * Get loading overlay classes
 */
export const tableLoadingOverlayClasses = classNames(
  'absolute inset-0 bg-[var(--tiger-surface)]/80 flex items-center justify-center z-20'
)

/**
 * Get checkbox cell classes
 */
export function getCheckboxCellClasses(size: TableSize): string {
  const widthClasses = {
    sm: 'w-8',
    md: 'w-10',
    lg: 'w-12'
  }

  return classNames('text-center', widthClasses[size])
}

export function isEmptyTableSortValue(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

/**
 * Default sort. Empty values sort after present values and are not flipped
 * when the caller asks for descending order. Strings use `locale`.
 */
export function defaultSortFn(a: unknown, b: unknown, locale?: string): number {
  const aEmpty = isEmptyTableSortValue(a)
  const bEmpty = isEmptyTableSortValue(b)
  if (aEmpty || bEmpty) {
    if (aEmpty && bEmpty) return 0
    return aEmpty ? 1 : -1
  }

  if (typeof a === 'string' && typeof b === 'string') {
    return a.localeCompare(b, locale)
  }

  if (typeof a === 'number' && typeof b === 'number') {
    return a - b
  }

  return String(a).localeCompare(String(b), locale)
}

// Defined in `./table-column-field` so the CSV and DataExport subpaths reach it without
// this module. Re-exported here because the Core root publishes the name from this bucket.
/**
 * Record field used by cells, sort, filter, and export: `dataKey` if set, else `key`.
 */
export { getTableColumnDataKey }

/**
 * Sort data array by column.
 *
 * Looks up `record[key]` unless `columns` contains a column whose `key` matches —
 * then the field is {@link getTableColumnDataKey} (`dataKey` else `key`).
 */
export function sortData<T>(
  data: T[],
  key: string,
  direction: SortDirection,
  sortFn?: (a: unknown, b: unknown) => number,
  columns?: TableColumn<T>[],
  locale?: string
): T[] {
  if (!direction || !key) {
    return data
  }

  const column = columns?.find((col) => col.key === key)
  const fieldKey = column ? getTableColumnDataKey(column) : key

  const sortedData = [...data].sort((a, b) => {
    const aValue = (a as Record<string, unknown>)[fieldKey]
    const bValue = (b as Record<string, unknown>)[fieldKey]
    const compareResult = sortFn ? sortFn(aValue, bValue) : defaultSortFn(aValue, bValue, locale)
    if (isEmptyTableSortValue(aValue) || isEmptyTableSortValue(bValue)) return compareResult
    return direction === 'asc' ? compareResult : -compareResult
  })

  return sortedData
}

function cellMatchesFilterValue(cellValue: unknown, filterValue: unknown): boolean {
  if (cellValue === filterValue) return true
  if (String(cellValue) === String(filterValue)) return true
  if (typeof filterValue === 'string') {
    return String(cellValue).toLowerCase().includes(filterValue.toLowerCase())
  }
  return false
}

/**
 * Filter data using per-column configuration.
 *
 * A column's `filter.filterFn(cellValue, filterValue)`
 * (when provided) overrides the default substring/equality matching for that key.
 * Columns without a custom `filterFn` fall back to the default behavior.
 * Filter state keys stay `column.key`; the record field is {@link getTableColumnDataKey}.
 * If no column matches a filters key, the lookup falls back to that key.
 */
/**
 * Coalesce text-filter keystrokes onto one frame so the table is not scanned
 * on every keydown.
 */
export function createTableTextFilterCoalescer(
  commit: (value: string) => void,
  requestFrame: (callback: () => void) => number = (callback) =>
    typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame(callback)
      : (setTimeout(callback, 16) as unknown as number),
  cancelFrame: (id: number) => void = (id) => {
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id)
    else clearTimeout(id)
  }
): { push: (value: string) => void; cancel: () => void } {
  let frame = 0
  let pending: string | null = null
  return {
    push(value: string) {
      pending = value
      if (frame) return
      frame = requestFrame(() => {
        frame = 0
        const next = pending
        pending = null
        if (next !== null) commit(next)
      })
    },
    cancel() {
      if (!frame) return
      cancelFrame(frame)
      frame = 0
      pending = null
    }
  }
}

export function filterTableData<T>(
  data: T[],
  columns: TableColumn<T>[],
  filters: Record<string, unknown>
): T[] {
  if (!filters || Object.keys(filters).length === 0) {
    return data
  }

  const columnByKey = new Map<string, TableColumn<T>>()
  const filterFnByKey = new Map<string, (value: unknown, filterValue: unknown) => boolean>()
  for (const column of columns) {
    columnByKey.set(column.key, column)
    if (column.filter?.filterFn) {
      filterFnByKey.set(column.key, column.filter.filterFn)
    }
  }

  return data.filter((record) => {
    return Object.entries(filters).every(([key, filterValue]) => {
      if (filterValue === '' || filterValue === null || filterValue === undefined) {
        return true
      }

      const column = columnByKey.get(key)
      const fieldKey = column ? getTableColumnDataKey(column) : key
      const cellValue = (record as Record<string, unknown>)[fieldKey]

      const customFn = filterFnByKey.get(key)
      if (customFn) {
        return customFn(cellValue, filterValue)
      }

      return cellMatchesFilterValue(cellValue, filterValue)
    })
  })
}

/**
 * Visible row window for Table virtual scrolling.
 */
export interface TableVirtualWindow {
  startIndex: number
  endIndex: number
  /** Spacer height (px) above the rendered rows */
  topPad: number
  /** Spacer height (px) below the rendered rows */
  bottomPad: number
}

/**
 * Compute the visible row window for fixed-height table virtual scrolling.
 *
 * Returns the index range to render plus top/bottom spacer heights so the
 * scrollable area keeps its full height.
 */
export function getTableVirtualWindow(
  scrollTop: number,
  viewportHeight: number,
  itemHeight: number,
  rowCount: number,
  overscan = 5
): TableVirtualWindow {
  const range = calculateVirtualRange(scrollTop, viewportHeight, rowCount, itemHeight, overscan)
  const endIndex = range.end - 1
  const rowHeight = Number.isFinite(itemHeight) && itemHeight > 0 ? itemHeight : 0
  return {
    startIndex: range.start,
    endIndex,
    topPad: range.offsetTop,
    bottomPad: Math.max(0, range.totalHeight - range.end * rowHeight)
  }
}

/**
 * Paginate data array. `current` is 1-indexed and clamped to >= 1;
 * `pageSize` is clamped to >= 1.
 */
export function paginateData<T>(data: T[], current: number, pageSize: number): T[] {
  const safePage = Math.max(1, current)
  const safeSize = Math.max(1, pageSize)
  const startIndex = (safePage - 1) * safeSize
  return data.slice(startIndex, startIndex + safeSize)
}

/**
 * Calculate pagination info. `pageSize <= 0` does not become Infinity.
 * `total: 0` yields `totalPages: 0`.
 */
export function calculatePagination(
  total: number,
  current: number,
  pageSize: number
): {
  total: number
  totalPages: number
  startIndex: number
  endIndex: number
  hasNext: boolean
  hasPrev: boolean
} {
  const safeTotal = Math.max(0, total)
  const safePage = Math.max(1, current)
  const safeSize = Math.max(1, pageSize)
  const totalPages = safeTotal === 0 ? 0 : Math.ceil(safeTotal / safeSize)
  const startIndex = safeTotal === 0 ? 0 : (safePage - 1) * safeSize + 1
  const endIndex = Math.min(safePage * safeSize, safeTotal)

  return {
    total: safeTotal,
    totalPages,
    startIndex,
    endIndex,
    hasNext: totalPages > 0 && safePage < totalPages,
    hasPrev: safePage > 1 && totalPages > 0
  }
}

/**
 * Get expand icon cell classes (column width for the expand toggle).
 * Reuses checkbox cell sizing since both are narrow action columns.
 */
export function getExpandIconCellClasses(size: TableSize): string {
  return getCheckboxCellClasses(size)
}

/**
 * Get expand icon button/svg classes
 */
export function getExpandIconClasses(expanded: boolean): string {
  return classNames(
    'inline-block transition-transform duration-200 cursor-pointer text-[var(--tiger-text-secondary)]',
    expanded && 'rotate-90'
  )
}

/**
 * Get expanded row <tr> classes
 */
export function getExpandedRowClasses(): string {
  return classNames(
    // border on cells, not <tr> — the table is `border-separate`
    '[&:not(:last-child)>td]:border-b [&:not(:last-child)>td]:border-[var(--tiger-border)]/30',
    'bg-[var(--tiger-surface-muted)]/30'
  )
}

/**
 * Get expanded row content <td> classes
 */
export function getExpandedRowContentClasses(size: TableSize): string {
  const paddingClasses = {
    sm: 'px-3 py-2',
    md: 'px-4 py-3',
    lg: 'px-6 py-4'
  }

  return classNames('text-sm text-[var(--tiger-text)]', paddingClasses[size])
}

const TABLE_FALLBACK_ROW_PREFIX = 'tiger-row:'

/**
 * `0` and `'0'` are keys. `''`, `null`, and `undefined` are not.
 * Comparison of the returned key uses {@link treeKeyId}.
 */
export function readTableRowKeyValue(value: unknown): string | number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (typeof value === 'string' && value !== '') return value
  return undefined
}

/**
 * Fallback identity that does not stringify to a bare dataSource index.
 * `used` holds {@link treeKeyId} values already taken by real keys.
 */
export function allocateTableFallbackRowKey(index: number, used: Set<string>): string {
  let candidate = `${TABLE_FALLBACK_ROW_PREFIX}${index}`
  while (used.has(candidate)) candidate = `${TABLE_FALLBACK_ROW_PREFIX}${candidate}`
  used.add(candidate)
  return candidate
}

/**
 * Get row key from record.
 *
 * `index` must be the **dataSource** index, not a page offset.
 * A missing identity is not that index.
 */
export function getRowKey<T>(
  record: T,
  rowKey: string | ((record: T) => string | number),
  index: number
): string | number {
  if (typeof rowKey === 'function') {
    const key = readTableRowKeyValue(rowKey(record))
    if (key !== undefined) return key
  } else {
    const key = readTableRowKeyValue((record as Record<string, unknown>)[rowKey])
    if (key !== undefined) return key
  }

  return allocateTableFallbackRowKey(index, new Set())
}

export interface TableRowKeyCache<T> {
  get: (record: T, index: number) => string | number
  getMany: (records: T[], indexOffset?: number) => (string | number)[]
}

/**
 * Create a scoped row-key resolver for one Table derivation pass.
 */
export function createTableRowKeyCache<T>(
  rowKey: string | ((record: T) => string | number)
): TableRowKeyCache<T> {
  const explicitKeyCache = new WeakMap<object, string | number>()

  function get(record: T, index: number): string | number {
    const objectRecord =
      typeof record === 'object' && record !== null ? (record as object) : undefined

    if (objectRecord && explicitKeyCache.has(objectRecord)) {
      return explicitKeyCache.get(objectRecord)!
    }

    const raw =
      typeof rowKey === 'function' ? rowKey(record) : (record as Record<string, unknown>)[rowKey]
    const key = readTableRowKeyValue(raw)

    if (key !== undefined) {
      if (objectRecord) {
        explicitKeyCache.set(objectRecord, key)
      }
      return key
    }

    return allocateTableFallbackRowKey(index, new Set())
  }

  function getMany(records: T[], indexOffset = 0): (string | number)[] {
    return resolveTableRowKeys(records, rowKey, undefined, indexOffset)
  }

  return { get, getMany }
}

/**
 * Resolve every row once. Explicit keys (`0`, `'0'`) win. Missing identities
 * get a fallback that is not equal to any explicit key's string id.
 */
export function resolveTableRowKeys<T>(
  records: T[],
  rowKey: string | ((record: T) => string | number) = 'id',
  getRowKey?: (record: T) => string | number,
  indexOffset = 0
): (string | number)[] {
  const used = new Set<string>()
  const explicit = records.map((record, index) => {
    const raw = getRowKey
      ? getRowKey(record)
      : typeof rowKey === 'function'
        ? rowKey(record)
        : (record as Record<string, unknown>)[rowKey]
    const key = readTableRowKeyValue(raw)
    const sourceIndex = indexOffset + index
    if (key === undefined) {
      devWarn(
        `Table.rowKey.${sourceIndex}`,
        `Row at index ${sourceIndex} has no identity; falling back to a non-index key`
      )
    } else {
      used.add(tableRowKeyId(key))
    }
    return key
  })
  return explicit.map((key, index) =>
    key !== undefined ? key : allocateTableFallbackRowKey(indexOffset + index, used)
  )
}

// --- v0.6.0 additions ---

/**
 * Summary row footer classes
 */
export const tableSummaryRowClasses =
  'bg-[var(--tiger-surface-muted)] font-semibold [&>td]:border-t-2 [&>td]:border-[var(--tiger-border)]/30'

/**
 * Editable cell classes
 */
export function getEditableCellClasses(isEditing: boolean): string {
  return classNames(
    isEditing
      ? 'ring-2 ring-[var(--tiger-primary)] ring-inset bg-[var(--tiger-surface)]'
      : 'cursor-pointer hover:bg-[var(--tiger-primary)]/5'
  )
}

/**
 * Editable cell input classes
 */
export const editableCellInputClasses =
  'w-full bg-transparent border-none outline-none text-sm text-[var(--tiger-text)] p-0'

export const tableRowDragHandleClasses =
  'inline-flex cursor-grab items-center text-[var(--tiger-text-secondary)] active:cursor-grabbing'

const COL_SPAN_CLASSES: Record<number, string> = {
  1: 'sm:col-span-1',
  2: 'sm:col-span-2',
  3: 'sm:col-span-3',
  4: 'sm:col-span-4',
  5: 'sm:col-span-5',
  6: 'sm:col-span-6',
  7: 'sm:col-span-7',
  8: 'sm:col-span-8',
  9: 'sm:col-span-9',
  10: 'sm:col-span-10',
  11: 'sm:col-span-11',
  12: 'sm:col-span-12'
}

const ROW_SPAN_CLASSES: Record<number, string> = {
  1: 'row-span-1',
  2: 'row-span-2',
  3: 'row-span-3',
  4: 'row-span-4',
  5: 'row-span-5',
  6: 'row-span-6'
}

export interface CardGridInfo {
  className: string
  hideLabel: boolean
  labelPosition: 'left' | 'top'
  divider: boolean
  labelClassName?: string
  valueClassName?: string
}

export function getCardGridInfo(
  column: TableColumn,
  layoutItem?: TableCardLayoutItem
): CardGridInfo {
  const colSpan = layoutItem?.colSpan !== undefined ? layoutItem.colSpan : column.cardGrid?.colSpan
  const rowSpan = layoutItem?.rowSpan !== undefined ? layoutItem.rowSpan : column.cardGrid?.rowSpan
  const hideLabel =
    layoutItem?.hideLabel !== undefined
      ? layoutItem.hideLabel
      : (column.cardGrid?.hideLabel ?? false)
  const labelPosition =
    layoutItem?.labelPosition !== undefined
      ? layoutItem.labelPosition
      : (column.cardGrid?.labelPosition ?? 'left')
  const divider =
    layoutItem?.divider !== undefined ? layoutItem.divider : (column.cardGrid?.divider ?? false)
  const labelClassName =
    layoutItem?.labelClassName !== undefined
      ? layoutItem.labelClassName
      : column.cardGrid?.labelClassName
  const valueClassName =
    layoutItem?.valueClassName !== undefined
      ? layoutItem.valueClassName
      : column.cardGrid?.valueClassName

  const colClass =
    colSpan && COL_SPAN_CLASSES[colSpan]
      ? classNames('col-span-12', COL_SPAN_CLASSES[colSpan])
      : 'col-span-12'
  const rowClass = rowSpan && ROW_SPAN_CLASSES[rowSpan] ? ROW_SPAN_CLASSES[rowSpan] : ''

  return {
    className: classNames(colClass, rowClass, 'min-w-0 break-words', layoutItem?.className),
    hideLabel,
    labelPosition,
    divider,
    labelClassName,
    valueClassName
  }
}
