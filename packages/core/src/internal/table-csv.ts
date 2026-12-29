import type { TableColumn } from '../types/table'
import { resolveDataExportColumns } from '../utils/data-export-value'
import { getTableColumnDataKey } from '../utils/table-column-field'

/**
 * Select columns on the original records, then address cells by position.
 * Two visible columns can read the same field and format it differently.
 */
export function formatTableCsvColumns<T extends Record<string, unknown>>(
  columns: TableColumn<T>[],
  records: T[]
): [columns: TableColumn<unknown[]>[], rows: unknown[][]] {
  const visible = resolveDataExportColumns(columns, records)
  const headers = visible.map((column, index) => ({ key: String(index), title: column.title }))
  const rows = records.map((record) =>
    visible.map((column) => {
      const value = record[getTableColumnDataKey(column)]
      const formatter = column.cellFormatter
      return formatter ? formatter(value, record) : value
    })
  )
  return [headers, rows]
}
