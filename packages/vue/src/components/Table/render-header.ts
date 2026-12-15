import { defineComponent, h, onBeforeUnmount, ref, watch, type Slots, type VNodeChild } from 'vue'
import {
  classNames,
  createTableTextFilterCoalescer,
  formatTableFilterColumnAriaLabel,
  formatTableSortButtonName,
  formatTableSortByText,
  getCheckboxCellClasses,
  getExpandIconCellClasses,
  getFixedColumnStyle,
  TABLE_FIXED_HEADER_Z_INDEX,
  getInputClasses,
  getTableChromeSlots,
  getTableColumnRenderEntries,
  getTableColumnSpacerStyle,
  getTableFixedHeaderCellClasses,
  getTableHeaderCellClasses,
  getTableHeaderClasses,
  hasTableSelectionColumn,
  resolveTableExpandSlot,
  tableSortButtonClasses,
  type TableColumnRenderEntry,
  type TigerLocaleTable
} from '@expcat/tigercat-core'
import { styleProp } from '../../utils/style-prop'
import { Checkbox } from '../Checkbox'
import { Input } from '../Input'
import { LockIcon, SortIcon } from './icons'
import { isElementOfAnyRealm } from '../../utils/node-realm'
import type { TableContext, TableInternalProps } from './types'

function isHeaderSortClickTarget(target: EventTarget | null): boolean {
  if (!isElementOfAnyRealm(target)) return false
  return Boolean(target.closest('[data-tiger-table-filter], button:not([data-tiger-table-sort])'))
}

export function renderTableHeader(
  ctx: TableContext,
  props: TableInternalProps,
  slots: Slots,
  labels: Required<TigerLocaleTable>
): VNodeChild {
  const chrome = getTableChromeSlots({
    hasSelectionColumn: hasTableSelectionColumn(props.rowSelection),
    expand: resolveTableExpandSlot(props.expandable)
  })

  const expandHeaderTh = h('th', {
    class: getExpandIconCellClasses(props.size),
    'aria-hidden': 'true'
  })
  const selectionHeaderTh =
    props.rowSelection?.type === 'radio'
      ? h('th', { class: getCheckboxCellClasses(props.size), 'aria-hidden': 'true' })
      : h('th', { class: getCheckboxCellClasses(props.size) }, [
          h(Checkbox, {
            size: 'sm',
            modelValue: ctx.allSelected.value,
            indeterminate: ctx.someSelected.value,
            'aria-label': labels.selectAllText,
            onChange: (checked: boolean) => ctx.handleSelectAll(checked)
          })
        ])

  function chromeTh(slot: 'expand' | 'selection'): VNodeChild {
    return slot === 'expand' ? expandHeaderTh : selectionHeaderTh
  }

  const headerCells: VNodeChild[] = chrome.leading.map((slot) => chromeTh(slot))

  const headerEntries =
    (props as TableInternalProps & { columnEntries?: TableColumnRenderEntry[] }).columnEntries ??
    getTableColumnRenderEntries(ctx.displayColumns.value)
  headerEntries.forEach((entry) => {
    if (entry.kind === 'spacer') {
      headerCells.push(
        h('th', {
          key: entry.key,
          'aria-hidden': 'true',
          style: getTableColumnSpacerStyle(entry.width)
        })
      )
      return
    }
    const column = entry.column
    const sortDirection =
      ctx.multiSort.value !== undefined
        ? (ctx.multiSort.value.find((level) => level.key === column.key)?.direction ?? null)
        : ctx.sortState.value.key === column.key
          ? ctx.sortState.value.direction
          : null

    const ariaSort = column.sortable
      ? sortDirection === 'asc'
        ? 'ascending'
        : sortDirection === 'desc'
          ? 'descending'
          : 'none'
      : undefined

    const fixedStyle = getFixedColumnStyle(
      column,
      ctx.fixedColumnsInfo.value,
      TABLE_FIXED_HEADER_Z_INDEX
    )

    const measuredWidth = ctx.widthMap.value[column.key]
    const widthStyle =
      measuredWidth !== undefined
        ? { width: `${measuredWidth}px` }
        : column.width
          ? {
              width: typeof column.width === 'number' ? `${column.width}px` : column.width
            }
          : undefined

    const style = fixedStyle ? { ...widthStyle, ...fixedStyle } : widthStyle

    const titleContent: VNodeChild[] = []

    const slotContent = slots[`header-${column.key}`]?.()
    if (slotContent && slotContent.length > 0) {
      titleContent.push(...slotContent)
    } else if (column.renderHeader) {
      titleContent.push(column.renderHeader() as VNodeChild)
    } else {
      titleContent.push(column.title)
    }

    const headerContent: VNodeChild[] = []

    if (column.sortable) {
      headerContent.push(
        h(
          'button',
          {
            type: 'button',
            'data-tiger-table-sort': '',
            class: tableSortButtonClasses,
            'aria-label': formatTableSortButtonName(
              labels.sortByText,
              String(column.title),
              sortDirection === 'asc'
                ? labels.sortAscendingText
                : sortDirection === 'desc'
                  ? labels.sortDescendingText
                  : labels.sortNoneText
            ),
            onClick: (event: Event) => {
              event.stopPropagation()
              ctx.handleSort(column.key)
            }
          },
          [...titleContent, SortIcon(sortDirection)]
        )
      )
    } else {
      headerContent.push(...titleContent)
    }

    if (props.columnLockable) {
      headerContent.push(
        h(
          'button',
          {
            type: 'button',
            class: classNames(
              'inline-flex items-center',
              column.fixed === 'start' || column.fixed === 'end'
                ? 'text-[var(--tiger-primary)]'
                : 'text-[var(--tiger-text-secondary)] hover:text-[var(--tiger-text)]'
            ),
            'aria-label': formatTableSortByText(
              column.fixed === 'start' || column.fixed === 'end'
                ? labels.unlockColumnAriaLabel
                : labels.lockColumnAriaLabel,
              String(column.title)
            ),
            onClick: (e: Event) => {
              e.stopPropagation()
              ctx.toggleColumnLock(column.key)
            }
          },
          [LockIcon(column.fixed === 'start' || column.fixed === 'end')]
        )
      )
    }

    const filterValue = ctx.filterState.value[column.key]
    const filterText = filterValue == null ? '' : String(filterValue)

    headerCells.push(
      h(
        'th',
        {
          key: column.key,
          scope: 'col',
          'data-tiger-table-column-key': column.key,
          'data-tiger-col-width': measuredWidth,
          'data-tiger-col-drag-handle': props.columnDraggable ? '' : undefined,
          'aria-sort': ariaSort,
          class: classNames(
            getTableHeaderCellClasses(
              props.size,
              column.align || 'left',
              !!column.sortable,
              column.headerClassName
            ),
            getTableFixedHeaderCellClasses({
              view: 'table',
              column,
              stickyHeader: props.stickyHeader,
              fixedInfo: ctx.fixedColumnsInfo.value
            })
          ),
          ...styleProp(style),
          draggable: props.columnDraggable ? 'true' : undefined,
          onClick: column.sortable
            ? (event: MouseEvent) => {
                if (isHeaderSortClickTarget(event.target)) return
                ctx.handleSort(column.key)
              }
            : undefined,
          onDragstart: props.columnDraggable ? () => ctx.handleDragStart(column.key) : undefined,
          onDragover: props.columnDraggable ? (e: DragEvent) => e.preventDefault() : undefined,
          onDrop: props.columnDraggable ? () => ctx.handleDrop(column.key) : undefined
        },
        [
          h('div', { class: 'flex items-center gap-2' }, headerContent),
          ...(props.filterMode !== 'advanced' &&
          column.filter &&
          (column.filter.type !== 'custom' || column.filter.render)
            ? [
                h(
                  'div',
                  {
                    class: 'mt-2',
                    'data-tiger-table-filter': '',
                    draggable: false,
                    onClick: (e: Event) => e.stopPropagation(),
                    onDragstart: (e: DragEvent) => {
                      e.preventDefault()
                      e.stopPropagation()
                    }
                  },
                  [
                    column.filter.type === 'custom' && column.filter.render
                      ? (column.filter.render() as VNodeChild)
                      : column.filter.type === 'select' && column.filter.options
                        ? h(
                            'select',
                            {
                              class: getInputClasses({ size: 'sm' }),
                              'aria-label': formatTableFilterColumnAriaLabel(
                                labels.filterColumnAriaLabel,
                                String(column.title)
                              ),
                              value: filterText,
                              draggable: false,
                              onChange: (e: Event) =>
                                ctx.handleFilter(column.key, (e.target as HTMLSelectElement).value)
                            },
                            [
                              h('option', { value: '' }, labels.allText),
                              ...column.filter.options.map((opt) =>
                                h('option', { value: opt.value }, opt.label)
                              )
                            ]
                          )
                        : h(TableTextFilter, {
                            value: filterText,
                            label: formatTableFilterColumnAriaLabel(
                              labels.filterColumnAriaLabel,
                              String(column.title)
                            ),
                            placeholder: column.filter.placeholder || labels.filterPlaceholder,
                            onCommit: (value: string) => ctx.handleFilter(column.key, value)
                          })
                  ]
                )
              ]
            : [])
        ]
      )
    )
  })

  headerCells.push(...chrome.trailing.map((slot) => chromeTh(slot)))

  return h('thead', { class: getTableHeaderClasses(props.stickyHeader) }, [h('tr', headerCells)])
}

const TableTextFilter = defineComponent({
  name: 'TigerTableTextFilter',
  props: {
    value: { type: String, default: '' },
    label: { type: String, default: '' },
    placeholder: { type: String, default: '' }
  },
  emits: ['commit'],
  setup(props, { emit }) {
    const draft = ref(props.value)
    watch(
      () => props.value,
      (value) => {
        draft.value = value
      }
    )
    const coalescer = createTableTextFilterCoalescer((value) => emit('commit', value))
    onBeforeUnmount(() => coalescer.cancel())
    return () =>
      h(Input, {
        size: 'sm',
        modelValue: draft.value,
        'aria-label': props.label,
        placeholder: props.placeholder,
        draggable: false,
        'onUpdate:modelValue': (value: string | number | undefined) => {
          draft.value = value == null ? '' : String(value)
          coalescer.push(draft.value)
        }
      })
  }
})
