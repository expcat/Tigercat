import type { TableColumn } from '../types/table'

/** Above this column count a first-index map beats per-cell linear indexOf. */
const TABLE_COLUMN_INDEX_MAP_MIN = 16

const UNUSED_COLUMN_INDEX = () => -1

/**
 * Resolve a column's position with the same first-match semantics as
 * Array.prototype.indexOf. Callers pass enabled=false when column positions are
 * not rendered (non-grid body); wide tables reuse a first-index map.
 */
export function createTableColumnIndexLookup(
  columns: readonly TableColumn[],
  enabled = true
): (column: TableColumn) => number {
  if (!enabled) return UNUSED_COLUMN_INDEX
  if (columns.length < TABLE_COLUMN_INDEX_MAP_MIN) {
    return (column) => columns.indexOf(column)
  }
  const firstIndexByColumn = new Map<TableColumn, number>()
  columns.forEach((column, index) => {
    if (!firstIndexByColumn.has(column)) firstIndexByColumn.set(column, index)
  })
  return (column) => firstIndexByColumn.get(column) ?? -1
}
