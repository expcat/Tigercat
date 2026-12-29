import React, { forwardRef, useImperativeHandle, useState } from 'react'
import type {
  RowSelectionConfig,
  VirtualTableHandle,
  VirtualTableProps
} from '@expcat/tigercat-core'
import {
  getVirtualTableColumnWidths,
  resolveVirtualTableColumnVirtualization
} from '@expcat/tigercat-core'
import { Table, type TableProps } from './Table'

function VirtualTableInner<T extends Record<string, unknown>>(
  props: VirtualTableProps<T>,
  ref: React.ForwardedRef<VirtualTableHandle>
): React.ReactElement {
  const [scrollIndex, setScrollIndex] = useState<number | undefined>(undefined)
  const [scrollCommand, setScrollCommand] = useState<{ seq: number; index: number }>()
  useImperativeHandle(
    ref,
    () => ({
      scrollToIndex(index: number) {
        setScrollIndex(index)
        setScrollCommand((prev) => ({ seq: (prev?.seq ?? 0) + 1, index }))
      }
    }),
    []
  )
  const rowSelection = props.rowSelection
    ? ({
        ...props.rowSelection,
        showCheckbox: props.rowSelection.showCheckbox ?? false
      } as RowSelectionConfig)
    : undefined
  const testId = (props as { 'data-testid'?: string })['data-testid']
  // The wrapper contract only virtualizes plain numeric-width columns;
  // fixed columns or unresolved widths fall back to full rendering.
  const forwarded = props as unknown as TableProps<T>
  const columns = props.columns
  const hasFixedColumns =
    !!props.virtualizeColumns && (columns?.some((column) => !!column.fixed) ?? false)
  const columnGuard = props.virtualizeColumns
    ? resolveVirtualTableColumnVirtualization({
        virtualizeColumns: props.virtualizeColumns,
        hasFixedColumns,
        widths: hasFixedColumns
          ? []
          : getVirtualTableColumnWidths(columns ?? [], forwarded.columnWidths),
        viewportWidth: typeof props.width === 'number' ? props.width : 0
      })
    : { active: false, viewportWidth: 0 }
  const tableProps = {
    ...forwarded,
    virtual: true,
    virtualizeColumns: columnGuard.active,
    overscan: props.overscan ?? 2,
    pagination: props.pagination === undefined ? false : props.pagination,
    rowSelection,
    scrollToIndex: scrollIndex,
    _scrollCommand: scrollCommand
  }
  delete (tableProps as { 'data-testid'?: string })['data-testid']
  return (
    <div data-testid={testId}>
      <Table {...tableProps} />
    </div>
  )
}

export const VirtualTable = forwardRef(VirtualTableInner) as <T extends Record<string, unknown>>(
  props: VirtualTableProps<T> & { ref?: React.ForwardedRef<VirtualTableHandle> }
) => React.ReactElement

export type { VirtualTableProps, VirtualTableHandle }
