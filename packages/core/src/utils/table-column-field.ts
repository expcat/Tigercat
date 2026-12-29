// Record field of a table column (`dataKey` if set, else `key`).
//
// Type-only import on purpose: the CSV subpath and the DataExport value helpers need
// only this rule. Taking it from `./table-utils` would load the table, virtual-list,
// responsive and tree utilities with it. `./table-utils` re-exports the name so the
// Core root keeps publishing it.

import type { TableColumn } from '../types/table'

/**
 * Record field used by cells, sort, filter, and export: `dataKey` if set, else `key`.
 */
export function getTableColumnDataKey<T = Record<string, unknown>>(
  column: Pick<TableColumn<T>, 'key' | 'dataKey'>
): string {
  return column.dataKey || column.key
}
