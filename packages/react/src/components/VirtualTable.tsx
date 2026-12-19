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
  useImperativeHandle(
    ref,
    () => ({
      scrollToIndex(index: number) {
        setScrollIndex(index)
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
  const columnGuard = resolveVirtualTableColumnVirtualization({
    virtualizeColumns: props.virtualizeColumns,
    hasFixedColumns: (props.columns ?? []).some((column) => !!column.fixed),
    widths: getVirtualTableColumnWidths([...(props.columns ?? [])], forwarded.columnWidths),
    viewportWidth: typeof props.width === 'number' ? props.width : 0
  })
  const tableProps = {
    ...forwarded,
    virtual: true,
    virtualizeColumns: columnGuard.active,
    overscan: props.overscan ?? 2,
    pagination: props.pagination === undefined ? false : props.pagination,
    rowSelection,
    scrollToIndex: scrollIndex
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
