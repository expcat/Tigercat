import type { TableColumn } from '../types/table'

/** Width changes can redistribute space without resizing the table or its wrapper. */
export function tableWidthKey<T>(
  columns: TableColumn<T>[],
  controlled?: Record<string, number>
): string {
  return JSON.stringify(columns.map(({ key, width }) => [key, width, controlled?.[key]]))
}
