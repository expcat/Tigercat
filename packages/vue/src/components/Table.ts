import {
  computed,
  defineComponent,
  getCurrentInstance,
  h,
  mergeProps,
  normalizeStyle,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  useId,
  watch,
  type VNode,
  type VNodeChild
} from 'vue'
import {
  classNames,
  canUseTableVirtualWindow,
  createTableResizeObserverController,
  formatTableSelectRowAriaLabel,
  formatTableSelectionCount,
  formatTableSortAnnouncement,
  formatTableSortByText,
  manageLiveRegion,
  tableRowKeyId,
  getCardColumns,
  getCardGridInfo,
  getTableColgroup,
  hasTableSelectionColumn,
  resolveTableExpandSlot,
  tableExportBarClasses,
  getImmediateTigerLocale,
  getTableLabels,
  getTableWrapperClasses,
  getTableResponsiveCardClasses,
  getTableResponsiveTableClasses,
  devWarn,
  getTableVirtualRecommendation,
  getTableVirtualWindow,
  resolveScrollportViewport,
  virtualizeMiddleColumns,
  getTableColumnRenderEntries,
  parseWidthToPx,
  nextGridCell,
  resolveTableKeyboardMode,
  getTableCardSortValue,
  parseTableCardSortValue,
  subscribeTableCardViewport,
  TABLE_CARD_SORT_NONE,
  tableCardListVisibleClasses,
  isActivationKey,
  isLazyTigerLocale,
  mergeTigerLocale,
  resolveTigerLocale,
  tableBaseClasses,
  tableResponsiveCardLabelClasses,
  tableResponsiveCardRowClasses,
  tableResponsiveCardTitleClasses,
  tableResponsiveCardValueClasses,
  tableLoadingOverlayClasses,
  type TableCardLayoutItem,
  type TableColumn,
  type TigerLocale,
  type TigerLocaleInput
} from '@expcat/tigercat-core'
import { tableWidthKey } from '../../../core/src/internal/table-widths'
import {
  cardWindowSpacers,
  measureCardListGeometry,
  resolveCardWindowRange,
  resolveCardWindowStride
} from '../../../core/src/internal/table-card-window'
import { useTigerConfig } from './tiger-config'
import { Button } from './Button'
import { Checkbox } from './Checkbox'
import { Empty } from './Empty'
import { Radio } from './Radio'
import { Select } from './Select'
import { tableEmits, tableProps, type VueTableProps } from './Table/props'
import { useTableState } from './Table/state'
import { Loading } from './Loading'
import { renderTableHeader } from './Table/render-header'
import { renderTableBody } from './Table/render-body'
import { renderSummaryRow } from './Table/render-summary'
import { renderPagination } from './Table/render-pagination'
import type { TableInternalProps } from './Table/types'
import { styleProp } from '../utils/style-prop'

export type { VueTableProps, VueTableProps as TableProps }

export const Table = defineComponent({
  name: 'TigerTable',
  inheritAttrs: false,
  props: tableProps,
  emits: tableEmits as unknown as string[],
  setup(props, { attrs, emit, slots }) {
    const config = useTigerConfig()
    const instance = getCurrentInstance()
    const wrapperRef = ref<HTMLElement | null>(null)
    const tableRef = ref<HTMLTableElement | null>(null)
    const measuredColumnWidths = ref<Record<string, number>>({})
    // Clear the old geometry before an auto column can freeze a released override.
    const widthKey = computed(() => tableWidthKey(props.columns, props.columnWidths))
    watch(
      widthKey,
      () => {
        measuredColumnWidths.value = {}
      },
      { flush: 'sync' }
    )
    const measuredRowHeights = ref<Record<number, number>>({})
    const measuredContainerSize = ref({ width: 0, height: 0 })
    const virtualScrollerRef = ref<HTMLElement | null>(null)
    const cardListRef = ref<HTMLElement | null>(null)
    const cardScrollerRef = ref<HTMLElement | null>(null)
    const cardStride = ref<number | null>(null)
    const cardUneven = ref(false)
    const cardClientHeight = ref(0)
    let cardObserver: ResizeObserver | undefined
    let cardObservedEl: HTMLElement | null = null
    const pendingVirtualFocus = ref<{ row: number; column?: number } | null>(null)
    watch(
      pendingVirtualFocus,
      (position) => {
        if (!position) return
        const { row, column } = position
        const target = tableRef.value?.querySelector<HTMLElement>(
          column == null
            ? `tr[data-tiger-table-page-index="${row}"]`
            : `[data-tiger-grid-cell="${row}-${column}"]`
        )
        if (target) {
          target.focus()
          if (column != null) gridCell.value = { row, column }
        }
        pendingVirtualFocus.value = null
      },
      { flush: 'post' }
    )
    const virtualClientHeight = ref(0)
    const columnScrollLeft = ref(0)
    const uncontrolledCardViewport = ref(false)
    const activeRowIndex = ref(0)
    const gridCell = ref({ row: 0, column: 0 })
    const cardViewportControlled = computed(() => props.cardViewport !== undefined)
    const isCardViewport = computed(() =>
      cardViewportControlled.value ? Boolean(props.cardViewport) : uncontrolledCardViewport.value
    )
    const selectionGroupName = useId()
    let stopCardViewport: (() => void) | undefined
    const sortLocale = ref<string | undefined>(undefined)
    const ctx = useTableState(
      props as TableInternalProps,
      emit,
      measuredColumnWidths,
      measuredContainerSize,
      sortLocale
    )
    const resolvedPaginationLocale = ref<Partial<TigerLocale> | undefined>()
    const resolvedTableLocale = ref<Partial<TigerLocale> | undefined>()
    let paginationLocaleResolveId = 0
    let tableLocaleResolveId = 0

    const paginationLocaleInput = computed<TigerLocaleInput | false | undefined>(() =>
      props.pagination !== false && typeof props.pagination === 'object'
        ? props.pagination.locale
        : undefined
    )
    const isPaginationI18nDisabled = computed(() => paginationLocaleInput.value === false)
    const tableLocaleInput = computed<TigerLocaleInput | undefined>(() => props.locale)

    watch(
      paginationLocaleInput,
      (locale) => {
        const resolveId = ++paginationLocaleResolveId

        if (!locale) {
          resolvedPaginationLocale.value = undefined
          return
        }

        const immediateLocale = getImmediateTigerLocale(locale)
        resolvedPaginationLocale.value = immediateLocale

        if (!isLazyTigerLocale(locale)) return

        resolveTigerLocale(locale)
          .then((nextLocale) => {
            if (resolveId === paginationLocaleResolveId) {
              resolvedPaginationLocale.value = nextLocale
            }
          })
          .catch(() => {
            if (resolveId === paginationLocaleResolveId) {
              resolvedPaginationLocale.value = immediateLocale
            }
          })
      },
      { immediate: true }
    )

    const paginationLocale = computed(() =>
      isPaginationI18nDisabled.value
        ? undefined
        : mergeTigerLocale(config.value.locale, resolvedPaginationLocale.value)
    )

    watch(
      tableLocaleInput,
      (locale) => {
        const resolveId = ++tableLocaleResolveId

        if (!locale) {
          resolvedTableLocale.value = undefined
          return
        }

        const immediateLocale = getImmediateTigerLocale(locale)
        resolvedTableLocale.value = immediateLocale

        if (!isLazyTigerLocale(locale)) return

        resolveTigerLocale(locale)
          .then((nextLocale) => {
            if (resolveId === tableLocaleResolveId) {
              resolvedTableLocale.value = nextLocale
            }
          })
          .catch(() => {
            if (resolveId === tableLocaleResolveId) {
              resolvedTableLocale.value = immediateLocale
            }
          })
      },
      { immediate: true }
    )

    const tableLocale = computed(() =>
      mergeTigerLocale(config.value.locale, resolvedTableLocale.value)
    )
    watch(
      tableLocale,
      (locale) => {
        sortLocale.value = locale?.locale
      },
      { immediate: true }
    )

    const tableLabels = computed(() => {
      const overrides =
        props.emptyText === undefined
          ? props.labels
          : { ...props.labels, emptyText: props.emptyText }
      return getTableLabels(tableLocale.value, overrides)
    })

    const liveRegion = manageLiveRegion('polite')
    const announced = ref<{ count: number; sort: string } | null>(null)
    watch(
      () =>
        [
          ctx.selectedRowKeySet.value.size,
          ctx.sortState.value.key,
          ctx.sortState.value.direction
        ] as const,
      ([count, key, direction]) => {
        const sort = `${key ?? ''}:${direction ?? ''}`
        const previous = announced.value
        announced.value = { count, sort }
        if (!previous) return
        if (previous.count !== count) {
          liveRegion.announce(
            formatTableSelectionCount(
              tableLabels.value.selectionCountText,
              count,
              tableLocale.value?.locale
            )
          )
        }
        if (previous.sort !== sort && key && direction) {
          const column = ctx.displayColumns.value.find((item) => item.key === key)
          liveRegion.announce(
            formatTableSortAnnouncement(
              tableLabels.value.sortAnnouncementText,
              String(column?.title ?? key),
              direction === 'asc'
                ? tableLabels.value.sortAscendingText
                : tableLabels.value.sortDescendingText
            )
          )
        }
      }
    )
    onBeforeUnmount(() => liveRegion.destroy())

    const cardLayoutMap = computed(() => {
      const map = new Map<string, TableCardLayoutItem>()
      if (props.cardLayout) {
        for (const item of props.cardLayout) {
          map.set(item.key, item)
        }
      }
      return map
    })

    const hasCustomCardLayout = computed(() => {
      return (
        ctx.displayColumns.value.some((col) => col.cardGrid) ||
        (props.cardLayout && props.cardLayout.length > 0)
      )
    })

    const resizeController = createTableResizeObserverController({
      onResize: (snapshot) => {
        if (!areNumberRecordsEqual(measuredColumnWidths.value, snapshot.columnWidths)) {
          measuredColumnWidths.value = snapshot.columnWidths
        }
        if (!areNumberRecordsEqual(measuredRowHeights.value, snapshot.rowHeights)) {
          measuredRowHeights.value = snapshot.rowHeights
        }
        const nextSize = { width: snapshot.containerWidth, height: snapshot.containerHeight }
        if (
          measuredContainerSize.value.width !== nextSize.width ||
          measuredContainerSize.value.height !== nextSize.height
        ) {
          measuredContainerSize.value = nextSize
        }
        const scroller = virtualScrollerRef.value
        if (scroller && virtualClientHeight.value !== scroller.clientHeight) {
          virtualClientHeight.value = scroller.clientHeight
        }
      }
    })

    const shouldObserveGeometry = computed(() => {
      const resolvedProps = props as TableInternalProps
      const virtualRecommendation = getTableVirtualRecommendation({
        virtual: resolvedProps.virtual,
        autoVirtual: resolvedProps.autoVirtual,
        dataLength: ctx.paginatedData.value.length,
        threshold: resolvedProps.virtualThreshold
      })
      return (
        virtualRecommendation.enabled ||
        resolvedProps.columnLockable ||
        ctx.displayColumns.value.some(
          (column) => column.fixed === 'start' || column.fixed === 'end'
        )
      )
    })

    function attachResizeObserver() {
      resizeController.disconnect()
      if (!shouldObserveGeometry.value || !wrapperRef.value) return
      resizeController.observe(wrapperRef.value, tableRef.value)
    }

    watch(
      [
        shouldObserveGeometry,
        widthKey,
        () => ctx.displayColumns.value.length,
        () => ctx.paginatedData.value.length
      ],
      () => attachResizeObserver()
    )

    onMounted(() => attachResizeObserver())

    function scrollVirtualToIndex(index: number | undefined) {
      if (typeof index !== 'number' || !virtualScrollerRef.value) return
      const top = Math.max(0, index) * props.virtualItemHeight
      virtualScrollerRef.value.scrollTop = top
      ctx.virtualScrollTop.value = top
    }

    watch(
      () => props.scrollToIndex,
      (index) => scrollVirtualToIndex(index)
    )

    watch(
      () => props._scrollCommand,
      (command) => {
        if (command) scrollVirtualToIndex(command.index)
      }
    )

    watch(
      () => ctx.currentPage.value,
      () => {
        ctx.virtualScrollTop.value = 0
        if (virtualScrollerRef.value) virtualScrollerRef.value.scrollTop = 0
        if (cardScrollerRef.value) cardScrollerRef.value.scrollTop = 0
      }
    )

    onUpdated(() => {
      const scroller = virtualScrollerRef.value
      if (scroller && virtualClientHeight.value !== scroller.clientHeight) {
        virtualClientHeight.value = scroller.clientHeight
      }
      syncCardGeometry()
      const cardScroller = cardScrollerRef.value
      if (cardScroller && Math.abs(cardScroller.scrollTop - ctx.virtualScrollTop.value) > 1) {
        cardScroller.scrollTop = ctx.virtualScrollTop.value
      }
    })

    function subscribeCardViewport() {
      stopCardViewport?.()
      stopCardViewport = undefined
      if (cardViewportControlled.value || props.responsiveMode !== 'card') {
        if (!cardViewportControlled.value) uncontrolledCardViewport.value = false
        return
      }
      stopCardViewport = subscribeTableCardViewport(props.cardBreakpoint, (next) => {
        uncontrolledCardViewport.value = next
      })
    }
    subscribeCardViewport()
    onMounted(() => subscribeCardViewport())
    watch(
      () => [props.responsiveMode, props.cardBreakpoint, props.cardViewport] as const,
      () => {
        if (!cardViewportControlled.value && props.responsiveMode !== 'card') {
          uncontrolledCardViewport.value = false
        }
        subscribeCardViewport()
      }
    )

    onBeforeUnmount(() => {
      stopCardViewport?.()
      resizeController.disconnect()
      cardObserver?.disconnect()
    })

    function syncCardGeometry() {
      const resolvedProps = props as TableInternalProps
      const active =
        resolvedProps.responsiveMode === 'card' &&
        isCardViewport.value &&
        !resolvedProps.loading &&
        ctx.paginatedData.value.length > 0 &&
        typeof resolvedProps.cardItemHeight === 'number' &&
        Number.isFinite(resolvedProps.cardItemHeight) &&
        resolvedProps.cardItemHeight > 0 &&
        typeof resolvedProps.virtualHeight === 'number' &&
        Number.isFinite(resolvedProps.virtualHeight) &&
        resolvedProps.virtualHeight > 0
      const listEl = active ? cardListRef.value : null
      const el = cardScrollerRef.value
      const measured = measureCardListGeometry(listEl, active)
      const nextStride = measured.stride
      const nextUneven = measured.uneven
      const nextClientHeight = el ? el.clientHeight : 0
      if (cardStride.value !== nextStride) cardStride.value = nextStride
      if (cardUneven.value !== nextUneven) cardUneven.value = nextUneven
      if (cardClientHeight.value !== nextClientHeight) {
        cardClientHeight.value = nextClientHeight
      }
      if (listEl !== cardObservedEl) {
        cardObserver?.disconnect()
        cardObserver = undefined
        cardObservedEl = listEl
        if (listEl && typeof ResizeObserver !== 'undefined') {
          cardObserver = new ResizeObserver(syncCardGeometry)
          cardObserver.observe(listEl)
        }
      }
    }
    onMounted(syncCardGeometry)

    return () => {
      const resolvedProps = props as TableInternalProps
      const virtualRecommendation = getTableVirtualRecommendation({
        virtual: resolvedProps.virtual,
        autoVirtual: resolvedProps.autoVirtual,
        dataLength: ctx.paginatedData.value.length,
        threshold: resolvedProps.virtualThreshold
      })
      const virtualAllowed = canUseTableVirtualWindow({
        expandable: resolvedProps.expandable,
        groupBy: resolvedProps.groupBy
      })
      if (virtualRecommendation.enabled && !virtualAllowed) {
        devWarn(
          'Table.virtual',
          'Table virtual window is off because expanded rows or groups do not have one fixed height'
        )
      }
      const declaredRowHeight = resolvedProps.virtualItemHeight
      const unevenRows = Object.values(measuredRowHeights.value).some(
        (height) => Math.abs(height - declaredRowHeight) > 1
      )
      if (virtualRecommendation.enabled && virtualAllowed && unevenRows) {
        devWarn(
          'Table.virtual.rowHeight',
          'Table virtual window is off because a measured row does not match virtualItemHeight'
        )
      }
      const showCardTree = resolvedProps.responsiveMode === 'card' && isCardViewport.value
      const showTableTree = !showCardTree
      const virtualViewport = resolveScrollportViewport(
        virtualClientHeight.value,
        typeof resolvedProps.virtualHeight === 'number' ? resolvedProps.virtualHeight : 0
      )
      const pageFits =
        virtualViewport > 0 && ctx.paginatedData.value.length * declaredRowHeight <= virtualViewport
      const effectiveVirtual =
        virtualRecommendation.enabled && virtualAllowed && !unevenRows && !pageFits && !showCardTree
      const wrapperStyle = resolvedProps.maxHeight
        ? {
            maxHeight:
              typeof resolvedProps.maxHeight === 'number'
                ? `${resolvedProps.maxHeight}px`
                : resolvedProps.maxHeight
          }
        : undefined

      const virtualWindow = effectiveVirtual
        ? getTableVirtualWindow(
            ctx.virtualScrollTop.value,
            virtualViewport,
            declaredRowHeight,
            ctx.paginatedData.value.length,
            resolvedProps.overscan
          )
        : undefined
      const focusVirtualRow = (index: number, edge: 'down' | 'up', column?: number) => {
        const target =
          edge === 'down'
            ? Math.max(0, (index + 1) * declaredRowHeight - virtualViewport)
            : index * declaredRowHeight
        if (virtualScrollerRef.value) virtualScrollerRef.value.scrollTop = target
        ctx.virtualScrollTop.value = target
        pendingVirtualFocus.value = { row: index, column }
      }
      const renderProps = {
        ...resolvedProps,
        emptyText: tableLabels.value.emptyText,
        // Rows become keyboard-activable when a row-click listener is bound or
        // row selection is enabled (mirrors React's onRowClick/rowSelection).
        interactiveRows:
          !!resolvedProps.rowSelection || typeof instance?.vnode.props?.onRowClick === 'function',
        virtualWindow,
        selectionName: selectionGroupName,
        activeRowIndex: activeRowIndex.value,
        onActiveRowIndex: (index: number) => {
          activeRowIndex.value = index
        },
        onVirtualRowFocus: focusVirtualRow,
        gridCell: gridCell.value
      } as TableInternalProps & {
        virtualWindow?: ReturnType<typeof getTableVirtualWindow>
        selectionName?: string
        gridCell?: { row: number; column: number }
      }
      const tableContent = (() => {
        if (!showTableTree) return null

        // Never feed stretched cell geometry back into the table minimum.
        const widths = ctx.displayColumns.value.map((column) =>
          parseWidthToPx(ctx.columnWidth(column))
        )
        const minTableWidth = widths.reduce((sum, width) => sum + width, 0)
        const columnSlice = virtualizeMiddleColumns({
          columns: ctx.displayColumns.value,
          widths,
          scrollLeft: columnScrollLeft.value,
          viewportWidth: typeof resolvedProps.width === 'number' ? resolvedProps.width : 0,
          overscan: resolvedProps.overscan,
          dir: config.value.direction === 'rtl' ? 'rtl' : 'ltr',
          enabled: resolvedProps.virtualizeColumns
        })
        const columnEntries = columnSlice.active
          ? getTableColumnRenderEntries(ctx.displayColumns.value, columnSlice)
          : undefined
        const tableRenderProps = { ...renderProps, columnEntries }

        const shouldPinColumns =
          resolvedProps.columnLockable ||
          ctx.fixedColumnsInfo.value.hasFixedColumns ||
          !!columnEntries
        const colgroup = shouldPinColumns
          ? h(
              'colgroup',
              getTableColgroup({
                columns: columnEntries
                  ? columnEntries.map((entry) =>
                      entry.kind === 'spacer'
                        ? ({ key: entry.key, title: '', width: entry.width } as TableColumn)
                        : entry.column
                    )
                  : ctx.displayColumns.value,
                frozenWidths: ctx.frozenColumnWidths.value,
                columnWidths: ctx.widthMap.value,
                size: resolvedProps.size,
                hasSelectionColumn: hasTableSelectionColumn(resolvedProps.rowSelection),
                expand: resolveTableExpandSlot(resolvedProps.expandable)
              }).map((entry, index) =>
                h('col', {
                  key: `${entry.key}-${index}`,
                  ...styleProp(entry.width ? { width: entry.width } : undefined)
                })
              )
            )
          : null

        const tableChildren = [
          colgroup,
          renderTableHeader(ctx, tableRenderProps, slots, tableLabels.value),
          renderTableBody(ctx, tableRenderProps, slots, tableLabels.value),
          renderSummaryRow(ctx, tableRenderProps)
        ]

        const tableInner = h(
          'table',
          {
            ref: tableRef,
            'aria-label': resolvedProps.ariaLabel || tableLabels.value.tableAriaLabel,
            'aria-rowcount': resolvedProps.virtual
              ? String(ctx.paginatedData.value.length + 1)
              : undefined,
            'aria-colcount': resolvedProps.virtualizeColumns
              ? String(ctx.displayColumns.value.length)
              : undefined,
            'data-keyboard-mode': resolvedProps.grid ? resolveTableKeyboardMode(true) : undefined,
            'data-grid-cell': resolvedProps.grid
              ? `${gridCell.value.row}-${gridCell.value.column}`
              : undefined,
            tabindex: resolvedProps.grid ? 0 : undefined,
            onKeydown: resolvedProps.grid
              ? (event: KeyboardEvent) => {
                  const next = nextGridCell({
                    row: gridCell.value.row,
                    column: gridCell.value.column,
                    rowCount: ctx.paginatedData.value.length,
                    columnCount: ctx.displayColumns.value.length,
                    key: event.key
                  })
                  if (!next || !event.key.startsWith('Arrow')) return
                  if (next.row === gridCell.value.row && next.column === gridCell.value.column) {
                    return
                  }
                  event.preventDefault()
                  const cell = tableRef.value?.querySelector<HTMLElement>(
                    `[data-tiger-grid-cell="${next.row}-${next.column}"]`
                  )
                  if (cell) {
                    cell.focus()
                    gridCell.value = next
                  } else {
                    if (
                      virtualWindow &&
                      (next.row < virtualWindow.startIndex || next.row > virtualWindow.endIndex)
                    ) {
                      focusVirtualRow(
                        next.row,
                        next.row > gridCell.value.row ? 'down' : 'up',
                        next.column
                      )
                    }
                    if (
                      columnSlice.active &&
                      !columnEntries?.some(
                        (entry) =>
                          entry.kind === 'column' &&
                          entry.column === ctx.displayColumns.value[next.column]
                      )
                    ) {
                      const offset = ctx.displayColumns.value
                        .slice(0, next.column)
                        .reduce(
                          (total, column, index) => total + (column.fixed ? 0 : widths[index]),
                          0
                        )
                      const target = config.value.direction === 'rtl' ? -offset : offset
                      const scroller = effectiveVirtual
                        ? virtualScrollerRef.value
                        : wrapperRef.value
                      if (scroller) scroller.scrollLeft = target
                      columnScrollLeft.value = target
                      pendingVirtualFocus.value = next
                    }
                  }
                }
              : undefined,
            class: classNames(
              tableBaseClasses,
              resolvedProps.responsiveMode === 'scroll'
                ? getTableResponsiveTableClasses(
                    resolvedProps.responsiveMode,
                    resolvedProps.cardBreakpoint
                  )
                : undefined,
              resolvedProps.tableLayout === 'fixed' ? 'table-fixed' : 'table-auto'
            ),
            ...styleProp(
              (ctx.fixedColumnsInfo.value.hasFixedColumns || columnSlice.active) && minTableWidth
                ? { minWidth: `${minTableWidth}px` }
                : undefined
            )
          },
          tableChildren
        )

        if (!effectiveVirtual) return tableInner
        return h(
          'div',
          {
            ref: virtualScrollerRef,
            tabindex: 0,
            role: 'region',
            'aria-label': resolvedProps.ariaLabel || tableLabels.value.tableAriaLabel,
            style: {
              height:
                typeof resolvedProps.virtualHeight === 'number'
                  ? `${resolvedProps.virtualHeight}px`
                  : resolvedProps.virtualHeight,
              overflow: 'auto'
            },
            onScroll: (e: Event) => {
              const target = e.target as HTMLElement
              ctx.virtualScrollTop.value = target.scrollTop
              columnScrollLeft.value = target.scrollLeft
            }
          },
          [tableInner]
        )
      })()

      const cardContent = (() => {
        if (!showCardTree) return null

        const cardChildren: VNodeChild[] = []
        const sortableColumns = ctx.displayColumns.value.filter((column) => column.sortable)

        if (
          resolvedProps.rowSelection &&
          resolvedProps.rowSelection.type !== 'radio' &&
          resolvedProps.rowSelection.showCheckbox !== false &&
          !resolvedProps.loading &&
          ctx.paginatedData.value.length > 0
        ) {
          cardChildren.push(
            h(
              'div',
              {
                class:
                  'flex items-center justify-between rounded-[var(--tiger-radius-md)] border border-[var(--tiger-border)] bg-[var(--tiger-surface)] px-3 py-2'
              },
              [
                h(
                  Checkbox,
                  {
                    size: 'sm',
                    modelValue: ctx.allSelected.value,
                    indeterminate: ctx.someSelected.value,
                    onChange: (checked: boolean) => ctx.handleSelectAll(checked)
                  },
                  { default: () => tableLabels.value.selectAllText }
                )
              ]
            )
          )
        }

        if (sortableColumns.length > 0) {
          cardChildren.push(
            h(
              'div',
              {
                class:
                  'rounded-[var(--tiger-radius-md)] border border-[var(--tiger-border)] bg-[var(--tiger-surface)] px-3 py-2'
              },
              [
                h(Select, {
                  size: 'sm',
                  'aria-label': tableLabels.value.sortMenuAriaLabel,
                  modelValue: getTableCardSortValue(ctx.sortState.value),
                  options: [
                    { label: tableLabels.value.clearSortText, value: TABLE_CARD_SORT_NONE },
                    ...sortableColumns.flatMap((column) => [
                      {
                        label: `${formatTableSortByText(tableLabels.value.sortByText, column.title)} ↑`,
                        value: `${column.key}:asc`
                      },
                      {
                        label: `${formatTableSortByText(tableLabels.value.sortByText, column.title)} ↓`,
                        value: `${column.key}:desc`
                      }
                    ])
                  ],
                  clearable: false,
                  'onUpdate:modelValue': (value: string | number | undefined) => {
                    ctx.handleSetSort(parseTableCardSortValue(value))
                  }
                })
              ]
            )
          )
        }

        const cardWindowInput = {
          cardItemHeight: resolvedProps.cardItemHeight,
          virtualHeight: resolvedProps.virtualHeight,
          count: ctx.paginatedData.value.length,
          scrollTop: ctx.virtualScrollTop.value,
          clientHeight: cardClientHeight.value,
          stride: cardStride.value,
          uneven: cardUneven.value
        }
        const cardHeightWindow = resolveCardWindowRange(cardWindowInput)
        const cardWindowStride = resolveCardWindowStride(cardWindowInput)
        const cardSpacers = cardWindowSpacers(
          cardHeightWindow,
          cardWindowStride,
          ctx.paginatedData.value.length
        )

        if (resolvedProps.loading) {
          // Data is hidden under the overlay, matching table tbody.
        } else if (ctx.paginatedData.value.length === 0) {
          cardChildren.push(
            h(
              'div',
              {
                class: getTableResponsiveCardClasses(resolvedProps.cardPadding),
                role: 'status',
                'aria-live': 'polite'
              },
              [h(Empty, { showImage: false, description: tableLabels.value.emptyText })]
            )
          )
        } else {
          const cardStart = cardHeightWindow ? cardHeightWindow.start : 0
          const cardEnd = cardHeightWindow ? cardHeightWindow.end : ctx.paginatedData.value.length
          const windowItems: VNodeChild[] = []
          if (cardHeightWindow && cardSpacers.top > 0) {
            windowItems.push(
              h('div', {
                key: '__tiger-card-spacer-top',
                'aria-hidden': 'true',
                style: { height: `${cardSpacers.top}px` }
              })
            )
          }
          windowItems.push(
            ...ctx.paginatedData.value.slice(cardStart, cardEnd).map((record, offset) => {
              const index = cardStart + offset
              const sourceIndex = ctx.pageSourceIndices.value[index] ?? index
              const key = ctx.paginatedRowKeys.value[index]
              const isExpanded = ctx.expandedRowKeySet.value.has(tableRowKeyId(key))
              const isSelected = ctx.selectedRowKeySet.value.has(tableRowKeyId(key))
              const isRowExpandable = resolvedProps.expandable
                ? resolvedProps.expandable.rowExpandable
                  ? resolvedProps.expandable.rowExpandable(record)
                  : true
                : false

              const { titleColumn, bodyColumns } = getCardColumns(ctx.displayColumns.value)
              const renderCardCellContent = (column: TableColumn) => {
                const dataKey = column.dataKey || column.key
                return (
                  slots[`cell-${column.key}`]?.({ record, index: sourceIndex }) ??
                  (column.render
                    ? (column.render(record, sourceIndex) as string)
                    : (record[dataKey] as string))
                )
              }

              const controls: VNode[] = []
              if (resolvedProps.rowSelection && resolvedProps.rowSelection.showCheckbox !== false) {
                const checkboxProps = resolvedProps.rowSelection.getCheckboxProps?.(record) || {}
                controls.push(
                  h('span', { onClick: (event: Event) => event.stopPropagation() }, [
                    resolvedProps.rowSelection.type === 'radio'
                      ? h(Radio, {
                          name: selectionGroupName,
                          value: key,
                          modelValue: isSelected,
                          disabled: checkboxProps.disabled,
                          'aria-label': formatTableSelectRowAriaLabel(
                            tableLabels.value.selectRowAriaLabel,
                            index + 1,
                            tableLocale.value?.locale
                          ),
                          onChange: () => ctx.handleSelectRow(key, true)
                        })
                      : h(Checkbox, {
                          size: 'sm',
                          modelValue: isSelected,
                          disabled: checkboxProps.disabled,
                          'aria-label': formatTableSelectRowAriaLabel(
                            tableLabels.value.selectRowAriaLabel,
                            index + 1,
                            tableLocale.value?.locale
                          ),
                          onChange: (checked: boolean) => ctx.handleSelectRow(key, checked)
                        })
                  ])
                )
              }
              if (resolvedProps.expandable && isRowExpandable) {
                controls.push(
                  h(
                    'button',
                    {
                      type: 'button',
                      class: 'text-sm text-[var(--tiger-primary)]',
                      'aria-expanded': isExpanded,
                      onClick: (event: Event) => {
                        event.stopPropagation()
                        ctx.handleToggleExpand(key, record)
                      }
                    },
                    isExpanded ? tableLabels.value.collapseText : tableLabels.value.expandText
                  )
                )
              }

              const renderDefaultCardFields = () => {
                const titleContent = titleColumn ? renderCardCellContent(titleColumn) : null
                const titleNode = titleColumn
                  ? h('div', { class: tableResponsiveCardTitleClasses }, [titleContent])
                  : null
                const rows = hasCustomCardLayout.value
                  ? [
                      h(
                        'div',
                        {
                          class: classNames(
                            'grid grid-cols-12 mt-2',
                            resolvedProps.cardFieldGap ?? 'gap-3'
                          )
                        },
                        bodyColumns.map((column) => {
                          const layoutItem = cardLayoutMap.value.get(column.key)
                          const gridInfo = getCardGridInfo(column, layoutItem)

                          if (gridInfo.hideLabel) {
                            return h(
                              'div',
                              {
                                key: column.key,
                                class: classNames(
                                  gridInfo.className,
                                  gridInfo.divider && 'border-t border-[var(--tiger-border)] pt-3'
                                )
                              },
                              [renderCardCellContent(column)]
                            )
                          }

                          if (gridInfo.labelPosition === 'top') {
                            return h(
                              'div',
                              {
                                key: column.key,
                                class: classNames(
                                  gridInfo.className,
                                  gridInfo.divider && 'border-t border-[var(--tiger-border)] pt-3'
                                )
                              },
                              [
                                h(
                                  'div',
                                  {
                                    class: classNames(
                                      'text-xs font-medium uppercase tracking-wider text-[var(--tiger-text-secondary)] mb-1',
                                      gridInfo.labelClassName
                                    )
                                  },
                                  column.title
                                ),
                                h(
                                  'div',
                                  {
                                    class: classNames(
                                      'min-w-0 text-sm text-[var(--tiger-text)] break-words',
                                      gridInfo.valueClassName
                                    )
                                  },
                                  [renderCardCellContent(column)]
                                )
                              ]
                            )
                          }

                          return h(
                            'div',
                            {
                              key: column.key,
                              class: classNames(
                                gridInfo.className,
                                'grid grid-cols-[auto_1fr] gap-2 items-baseline',
                                gridInfo.divider && 'border-t border-[var(--tiger-border)] pt-3'
                              )
                            },
                            [
                              h(
                                'div',
                                {
                                  class: classNames(
                                    'text-xs font-medium uppercase tracking-wider text-[var(--tiger-text-secondary)] shrink-0',
                                    gridInfo.labelClassName
                                  )
                                },
                                column.title
                              ),
                              h(
                                'div',
                                {
                                  class: classNames(
                                    'min-w-0 text-sm text-[var(--tiger-text)] break-words',
                                    gridInfo.valueClassName
                                  )
                                },
                                [renderCardCellContent(column)]
                              )
                            ]
                          )
                        })
                      )
                    ]
                  : bodyColumns.map((column) =>
                      h('div', { key: column.key, class: tableResponsiveCardRowClasses }, [
                        h('div', { class: tableResponsiveCardLabelClasses }, column.title),
                        h('div', { class: tableResponsiveCardValueClasses }, [
                          renderCardCellContent(column)
                        ])
                      ])
                    )
                const titleWithInlineControls =
                  titleNode &&
                  resolvedProps.cardSelectionPosition === 'title-inline' &&
                  controls.length
                    ? h(
                        'div',
                        {
                          class: classNames(
                            tableResponsiveCardTitleClasses,
                            'flex items-center gap-3'
                          )
                        },
                        [...controls, h('span', { class: 'min-w-0 flex-1' }, [titleContent])]
                      )
                    : titleNode
                return [
                  controls.length &&
                  (!titleNode || resolvedProps.cardSelectionPosition !== 'title-inline')
                    ? h('div', { class: 'mb-2 flex items-center gap-3' }, controls)
                    : null,
                  titleWithInlineControls,
                  ...rows
                ]
              }

              const expandedContent =
                resolvedProps.expandable && isExpanded && isRowExpandable
                  ? (slots['expanded-row']?.({ record, index: sourceIndex }) ??
                    resolvedProps.expandable.expandedRowRender?.(record, sourceIndex))
                  : null

              const cardContext = {
                record,
                index: sourceIndex,
                columns: ctx.displayColumns.value,
                selected: isSelected,
                expanded: isExpanded,
                toggleExpand: () => ctx.handleToggleExpand(key, record),
                selectRow: (checked: boolean) => ctx.handleSelectRow(key, checked)
              }
              const customCard =
                slots.card?.(cardContext) ?? resolvedProps.renderCard?.(cardContext)
              const resolvedCardClassName =
                typeof resolvedProps.cardClassName === 'function'
                  ? resolvedProps.cardClassName(record, sourceIndex)
                  : resolvedProps.cardClassName

              const hasCardControls = controls.length > 0
              const cardInteractive =
                !!resolvedProps.rowSelection ||
                typeof instance?.vnode.props?.onRowClick === 'function'

              return h(
                'div',
                {
                  key,
                  'data-tiger-card-item': '',
                  class: classNames(
                    getTableResponsiveCardClasses(resolvedProps.cardPadding),
                    resolvedCardClassName
                  ),
                  tabindex: cardInteractive && !hasCardControls ? 0 : undefined,
                  onClick: () => ctx.handleRowClick(record, sourceIndex, key),
                  onKeydown:
                    cardInteractive && !hasCardControls
                      ? (event: KeyboardEvent) => {
                          if (event.target !== event.currentTarget) return
                          if (isActivationKey(event)) {
                            event.preventDefault()
                            ctx.handleRowClick(record, sourceIndex, key)
                          }
                        }
                      : undefined
                },
                customCard !== undefined && customCard !== null
                  ? [customCard as VNodeChild]
                  : [
                      ...renderDefaultCardFields(),
                      expandedContent
                        ? h(
                            'div',
                            {
                              class: 'mt-3 border-t border-[var(--tiger-border)] pt-3'
                            },
                            [expandedContent as VNodeChild]
                          )
                        : null
                    ]
              )
            })
          )
          if (cardHeightWindow && cardSpacers.bottom > 0) {
            windowItems.push(
              h('div', {
                key: '__tiger-card-spacer-bottom',
                'aria-hidden': 'true',
                style: { height: `${cardSpacers.bottom}px` }
              })
            )
          }
          if (cardHeightWindow) {
            cardChildren.push(
              h(
                'div',
                {
                  ref: cardScrollerRef,
                  class: 'grid gap-3',
                  'data-tiger-card-scrollport': '',
                  tabindex: 0,
                  role: 'region',
                  'aria-label': resolvedProps.ariaLabel || tableLabels.value.tableAriaLabel,
                  style: {
                    height: `${Number(resolvedProps.virtualHeight)}px`,
                    overflowY: 'auto',
                    alignContent: 'start'
                  },
                  onScroll: (event: Event) => {
                    ctx.virtualScrollTop.value = (event.currentTarget as HTMLElement).scrollTop
                  }
                },
                windowItems
              )
            )
          } else {
            cardChildren.push(...windowItems)
          }
        }

        return h(
          'div',
          {
            ref: cardListRef,
            class: tableCardListVisibleClasses,
            'data-tiger-table-mobile': 'card',
            'data-tiger-card-window': cardHeightWindow
              ? `${cardHeightWindow.start}-${cardHeightWindow.end}`
              : undefined
          },
          cardChildren
        )
      })()

      const { style: attrStyle, ...restAttrs } = attrs
      return h(
        'div',
        mergeProps(
          {
            ref: wrapperRef,
            class: getTableWrapperClasses(
              resolvedProps.bordered,
              resolvedProps.maxHeight,
              !effectiveVirtual
            ),
            ...styleProp(normalizeStyle([wrapperStyle, attrStyle])),
            // Without a row window the wrapper itself is the horizontal
            // scrollport, so it owns the column-window scroll position.
            onScroll:
              resolvedProps.virtualizeColumns && !effectiveVirtual
                ? (event: Event) => {
                    columnScrollLeft.value = (event.target as HTMLElement).scrollLeft
                  }
                : undefined,
            'data-tiger-virtual': effectiveVirtual ? 'enabled' : undefined,
            'data-tiger-virtual-recommended': virtualRecommendation.recommended
              ? 'true'
              : undefined,
            'data-tiger-virtual-threshold': virtualRecommendation.recommended
              ? virtualRecommendation.threshold
              : undefined,
            'data-tiger-measured-row-height':
              Object.values(measuredRowHeights.value)[0] || undefined,
            'data-tiger-table-layout': showCardTree ? 'card' : 'table',
            'aria-busy': resolvedProps.loading
          },
          restAttrs
        ),
        [
          ctx.dragLive.value
            ? h('div', { role: 'status', 'data-tiger-drag-live': '' }, ctx.dragLive.value)
            : null,
          resolvedProps.exportable &&
            h('div', { class: tableExportBarClasses }, [
              h(
                Button,
                {
                  type: 'button',
                  variant: 'secondary',
                  size: 'sm',
                  onClick: ctx.handleExport,
                  'aria-label': tableLabels.value.exportCsvAriaLabel
                },
                { default: () => tableLabels.value.exportCsvText }
              )
            ]),

          tableContent,
          cardContent,

          resolvedProps.loading &&
            h(
              'div',
              {
                class: tableLoadingOverlayClasses,
                role: 'status',
                'aria-live': 'polite',
                'aria-label': tableLabels.value.loadingText
              },
              [
                h(Loading, { 'aria-hidden': true, role: 'presentation' }),
                h('span', { class: 'sr-only' }, tableLabels.value.loadingText)
              ]
            ),

          renderPagination(ctx, renderProps, {
            locale: paginationLocale.value,
            disableI18n: isPaginationI18nDisabled.value
          })
        ]
      )
    }
  }
})

export default Table

function areNumberRecordsEqual(
  current: Record<string | number, number>,
  next: Record<string | number, number>
): boolean {
  const currentKeys = Object.keys(current)
  const nextKeys = Object.keys(next)
  return (
    currentKeys.length === nextKeys.length && nextKeys.every((key) => current[key] === next[key])
  )
}
