import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import {
  classNames,
  canUseTableVirtualWindow,
  createTableResizeObserverController,
  getTableWrapperClasses,
  getCardColumns,
  getCardGridInfo,
  getTableColgroup,
  hasTableSelectionColumn,
  resolveTableExpandSlot,
  tableExportBarClasses,
  getTableResponsiveCardClasses,
  getTableResponsiveTableClasses,
  getTableVirtualRecommendation,
  getTableVirtualWindow,
  devWarn,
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
  formatTableSelectRowAriaLabel,
  formatTableSelectionCount,
  formatTableSortAnnouncement,
  formatTableSortByText,
  manageLiveRegion,
  tableRowKeyId,
  getTableLabels,
  isActivationKey,
  tableBaseClasses,
  tableResponsiveCardLabelClasses,
  tableResponsiveCardRowClasses,
  tableResponsiveCardTitleClasses,
  tableResponsiveCardValueClasses,
  tableLoadingOverlayClasses,
  getImmediateTigerLocale,
  isLazyTigerLocale,
  mergeTigerLocale,
  resolveTigerLocale,
  type RowSelectionConfig,
  type ExpandableConfig,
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
import { Loading } from './Loading'
import { Radio } from './Radio'
import { Select } from './Select'
import { useTableState } from './Table/state'
import { renderTableHeader } from './Table/render-header'
import { renderTableBody } from './Table/render-body'
import { renderSummaryRow } from './Table/render-summary'
import { renderPagination } from './Table/render-pagination'
import type { TableProps } from './Table/types'

export type { TableProps } from './Table/types'

export function Table<T extends Record<string, unknown> = Record<string, unknown>>({
  columns,
  columnLockable = false,
  dataSource,
  hiddenColumnKeys,
  defaultHiddenColumnKeys,
  sort,
  defaultSort,
  filters,
  defaultFilters,
  size = 'md',
  bordered = false,
  striped = false,
  hoverable = true,
  loading = false,
  locale,
  labels,
  emptyText,
  pagination,
  rowSelection,
  expandable,
  rowKey = 'id',
  rowClassName,
  stickyHeader = false,
  maxHeight,
  tableLayout = 'auto',
  responsiveMode = 'scroll',
  cardBreakpoint = 'sm',
  cardClassName,
  renderCard,
  cardLayout,
  cardSelectionPosition = 'controls-row',
  cardPadding,
  cardFieldGap = 'gap-3',
  // v0.6.0 props
  virtual = false,
  autoVirtual = false,
  virtualHeight = 400,
  virtualItemHeight = 40,
  virtualThreshold = 1000,
  virtualizeColumns = false,
  width = 'auto',
  overscan = 5,
  scrollToIndex,
  _scrollCommand: scrollCommand,
  sorts,
  columnWidths,
  grid = false,
  collapsedGroupKeys,
  cardItemHeight,
  editable = false,
  editableCells,
  filterMode = 'basic',
  advancedFilterRules,
  columnDraggable = false,
  rowDraggable = false,
  summaryRow,
  groupBy,
  exportable = false,
  exportScope = 'all',
  exportFilename = 'export',
  columnOrder,
  columnFixed,
  cardViewport,
  ariaLabel,
  onChange,
  onRowClick,
  onSelectionChange,
  onSortChange,
  onFilterChange,
  onHiddenColumnKeysChange,
  onPageChange,
  onExpandChange,
  onCellChange,
  onColumnOrderChange,
  onColumnFixedChange,
  onRowOrderChange,
  onExport,
  onSelectLoaded,
  className,
  ...props
}: TableProps<T>) {
  const config = useTigerConfig()
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const tableRef = useRef<HTMLTableElement | null>(null)
  // A column can resize without changing the table's outer box. Refresh only
  // when the supplied widths change, and never freeze a released override.
  const widthKey = useMemo(() => tableWidthKey(columns, columnWidths), [columns, columnWidths])
  const [measurement, setMeasurement] = useState<{
    source: string
    widths: Record<string, number>
  }>()
  const [measuredRowHeights, setMeasuredRowHeights] = useState<Record<number, number>>({})
  const [measuredContainerSize, setMeasuredContainerSize] = useState({ width: 0, height: 0 })
  const [uncontrolledCardViewport, setUncontrolledCardViewport] = useState(false)
  const [activeRowIndex, setActiveRowIndex] = useState(0)
  const [gridCell, setGridCell] = useState({ row: 0, column: 0 })
  const cardViewportControlled = cardViewport !== undefined
  const isCardViewport = cardViewportControlled ? Boolean(cardViewport) : uncontrolledCardViewport
  const selectionGroupName = useId()
  const internalRowSelection = rowSelection as
    RowSelectionConfig<Record<string, unknown>> | undefined
  const internalExpandable = expandable as ExpandableConfig<Record<string, unknown>> | undefined
  const internalRowClassName = rowClassName as
    string | ((record: Record<string, unknown>, index: number) => string) | undefined
  const paginationLocaleInput: TigerLocaleInput | false | undefined =
    pagination !== false && typeof pagination === 'object' ? pagination.locale : undefined
  const tableLocaleInput: TigerLocaleInput | undefined = locale
  const isPaginationI18nDisabled = paginationLocaleInput === false
  const immediatePaginationLocale = useMemo(
    () =>
      paginationLocaleInput && !isPaginationI18nDisabled
        ? getImmediateTigerLocale(paginationLocaleInput)
        : undefined,
    [isPaginationI18nDisabled, paginationLocaleInput]
  )
  const [resolvedPaginationLocale, setResolvedPaginationLocale] = useState<
    Partial<TigerLocale> | undefined
  >(immediatePaginationLocale)
  const immediateTableLocale = useMemo(
    () => (tableLocaleInput ? getImmediateTigerLocale(tableLocaleInput) : undefined),
    [tableLocaleInput]
  )
  const [resolvedTableLocale, setResolvedTableLocale] = useState<Partial<TigerLocale> | undefined>(
    immediateTableLocale
  )

  useEffect(() => {
    let active = true
    setResolvedPaginationLocale(immediatePaginationLocale)

    if (
      paginationLocaleInput &&
      !isPaginationI18nDisabled &&
      isLazyTigerLocale(paginationLocaleInput)
    ) {
      resolveTigerLocale(paginationLocaleInput)
        .then((nextLocale) => {
          if (active) setResolvedPaginationLocale(nextLocale)
        })
        .catch(() => {
          if (active) setResolvedPaginationLocale(immediatePaginationLocale)
        })
    }

    return () => {
      active = false
    }
  }, [isPaginationI18nDisabled, paginationLocaleInput, immediatePaginationLocale])

  useEffect(() => {
    let active = true
    setResolvedTableLocale(immediateTableLocale)

    if (tableLocaleInput && isLazyTigerLocale(tableLocaleInput)) {
      resolveTigerLocale(tableLocaleInput)
        .then((nextLocale) => {
          if (active) setResolvedTableLocale(nextLocale)
        })
        .catch(() => {
          if (active) setResolvedTableLocale(immediateTableLocale)
        })
    }

    return () => {
      active = false
    }
  }, [tableLocaleInput, immediateTableLocale])

  const paginationLocale = useMemo(
    () =>
      isPaginationI18nDisabled
        ? undefined
        : mergeTigerLocale(config.locale, resolvedPaginationLocale),
    [config.locale, isPaginationI18nDisabled, resolvedPaginationLocale]
  )

  const tableLocale = useMemo(
    () => mergeTigerLocale(config.locale, resolvedTableLocale),
    [config.locale, resolvedTableLocale]
  )

  const tableLabelOverrides = useMemo(
    () => (emptyText === undefined ? labels : { ...labels, emptyText }),
    [emptyText, labels]
  )

  const tableLabels = useMemo(
    () => getTableLabels(tableLocale, tableLabelOverrides),
    [tableLabelOverrides, tableLocale]
  )

  const ctx = useTableState({
    columns: columns as TableProps['columns'],
    columnLockable,
    dataSource: dataSource as Record<string, unknown>[],
    hiddenColumnKeys,
    defaultHiddenColumnKeys,
    sort,
    defaultSort,
    filters,
    defaultFilters,
    pagination,
    rowSelection: internalRowSelection,
    expandable: internalExpandable,
    rowKey: rowKey as string | ((record: Record<string, unknown>) => string | number),
    editable,
    editableCells,
    filterMode,
    advancedFilterRules,
    groupBy,
    sorts,
    columnWidths,
    collapsedGroupKeys,
    exportScope,
    exportFilename,
    columnOrder,
    columnFixed,
    sortLocale: tableLocale?.locale,
    rowDraggable,
    measuredColumnWidths: measurement?.source === widthKey ? measurement.widths : undefined,
    containerWidth: measuredContainerSize.width,
    onChange,
    onRowClick: onRowClick as
      ((record: Record<string, unknown>, index: number) => void) | undefined,
    onSelectionChange,
    onSortChange,
    onFilterChange,
    onHiddenColumnKeysChange,
    onPageChange,
    onExpandChange: onExpandChange as
      | ((
          expandedKeys: (string | number)[],
          record: Record<string, unknown>,
          expanded: boolean
        ) => void)
      | undefined,
    onCellChange: onCellChange
      ? (rowIndex, columnKey, newValue, nextData) => {
          onCellChange(rowIndex, columnKey, newValue, nextData as T[])
        }
      : undefined,
    onColumnOrderChange: onColumnOrderChange as ((columns: TableColumn[]) => void) | undefined,
    onColumnFixedChange: onColumnFixedChange as TableProps['onColumnFixedChange'],
    onRowOrderChange: onRowOrderChange as ((rows: Record<string, unknown>[]) => void) | undefined,
    onExport,
    onSelectLoaded
  })

  const cardLayoutMap = useMemo(() => {
    const map = new Map<string, TableCardLayoutItem>()
    if (cardLayout) {
      for (const item of cardLayout) {
        map.set(item.key, item)
      }
    }
    return map
  }, [cardLayout])

  const hasCustomCardLayout = useMemo(() => {
    return ctx.displayColumns.some((col) => col.cardGrid) || (cardLayout && cardLayout.length > 0)
  }, [ctx.displayColumns, cardLayout])

  const virtualRecommendation = useMemo(
    () =>
      getTableVirtualRecommendation({
        virtual,
        autoVirtual,
        dataLength: ctx.paginatedData.length,
        threshold: virtualThreshold
      }),
    [autoVirtual, ctx.paginatedData.length, virtual, virtualThreshold]
  )

  const virtualAllowed = canUseTableVirtualWindow({ expandable: internalExpandable, groupBy })
  if (virtualRecommendation.enabled && !virtualAllowed) {
    devWarn(
      'Table.virtual',
      'Table virtual window is off because expanded rows or groups do not have one fixed height'
    )
  }
  const showCardTree = responsiveMode === 'card' && isCardViewport
  const showTableTree = !showCardTree

  const liveRegion = useRef<ReturnType<typeof manageLiveRegion> | null>(null)
  useEffect(() => {
    const region = manageLiveRegion('polite')
    liveRegion.current = region
    return () => {
      region.destroy()
      liveRegion.current = null
    }
  }, [])
  const announcedRef = useRef<{ count: number; sort: string } | null>(null)
  const selectedCount = ctx.selectedRowKeySet.size
  const sortSignature = `${ctx.sortState.key ?? ''}:${ctx.sortState.direction ?? ''}`
  useEffect(() => {
    const previous = announcedRef.current
    announcedRef.current = { count: selectedCount, sort: sortSignature }
    if (!previous || !liveRegion.current) return
    if (previous.count !== selectedCount) {
      liveRegion.current.announce(
        formatTableSelectionCount(
          tableLabels.selectionCountText,
          selectedCount,
          tableLocale?.locale
        )
      )
    }
    if (previous.sort !== sortSignature && ctx.sortState.key && ctx.sortState.direction) {
      const column = ctx.displayColumns.find((item) => item.key === ctx.sortState.key)
      liveRegion.current.announce(
        formatTableSortAnnouncement(
          tableLabels.sortAnnouncementText,
          String(column?.title ?? ctx.sortState.key),
          ctx.sortState.direction === 'asc'
            ? tableLabels.sortAscendingText
            : tableLabels.sortDescendingText
        )
      )
    }
  }, [
    ctx.displayColumns,
    ctx.sortState.direction,
    ctx.sortState.key,
    selectedCount,
    sortSignature,
    tableLabels.selectionCountText,
    tableLabels.sortAnnouncementText,
    tableLabels.sortAscendingText,
    tableLabels.sortDescendingText,
    tableLocale?.locale
  ])

  useEffect(() => {
    if (cardViewportControlled || responsiveMode !== 'card') {
      if (!cardViewportControlled) setUncontrolledCardViewport(false)
      return undefined
    }
    return subscribeTableCardViewport(cardBreakpoint, setUncontrolledCardViewport)
  }, [cardViewportControlled, responsiveMode, cardBreakpoint])

  // Row windowing: track the scroll position and compute the visible slice.
  const [virtualScrollTop, setVirtualScrollTop] = useState(0)
  const [columnScrollLeft, setColumnScrollLeft] = useState(0)
  const virtualScrollerRef = useRef<HTMLDivElement>(null)
  const scrollVirtualToIndex = useCallback(
    (index: number | undefined) => {
      if (typeof index !== 'number' || !virtualScrollerRef.current) return
      const top = Math.max(0, index) * virtualItemHeight
      virtualScrollerRef.current.scrollTop = top
      setVirtualScrollTop(top)
    },
    [virtualItemHeight]
  )
  useEffect(() => {
    scrollVirtualToIndex(scrollToIndex)
  }, [scrollToIndex, scrollVirtualToIndex])
  useEffect(() => {
    if (scrollCommand) scrollVirtualToIndex(scrollCommand.index)
  }, [scrollCommand, scrollVirtualToIndex])
  const [virtualClientHeight, setVirtualClientHeight] = useState(0)
  const declaredRowHeight = virtualItemHeight
  const unevenRows = Object.values(measuredRowHeights).some(
    (height) => Math.abs(height - declaredRowHeight) > 1
  )
  if (virtualRecommendation.enabled && virtualAllowed && unevenRows) {
    devWarn(
      'Table.virtual.rowHeight',
      'Table virtual window is off because a measured row does not match virtualItemHeight'
    )
  }
  const virtualViewport = resolveScrollportViewport(
    virtualClientHeight,
    typeof virtualHeight === 'number' ? virtualHeight : 0
  )
  const pageFits =
    virtualViewport > 0 && ctx.paginatedData.length * declaredRowHeight <= virtualViewport
  const effectiveVirtual =
    virtualRecommendation.enabled && virtualAllowed && !unevenRows && !pageFits && !showCardTree
  const virtualWindow = useMemo(
    () =>
      effectiveVirtual
        ? getTableVirtualWindow(
            virtualScrollTop,
            virtualViewport,
            declaredRowHeight,
            ctx.paginatedData.length,
            overscan
          )
        : undefined,
    [
      effectiveVirtual,
      virtualScrollTop,
      virtualViewport,
      declaredRowHeight,
      ctx.paginatedData.length,
      overscan
    ]
  )
  const [pendingVirtualFocus, setPendingVirtualFocus] = useState<{
    row: number
    column?: number
  } | null>(null)
  const focusVirtualRow = useCallback(
    (index: number, edge: 'down' | 'up', column?: number) => {
      const target =
        edge === 'down'
          ? Math.max(0, (index + 1) * declaredRowHeight - virtualViewport)
          : index * declaredRowHeight
      if (virtualScrollerRef.current) virtualScrollerRef.current.scrollTop = target
      setVirtualScrollTop(target)
      setPendingVirtualFocus({ row: index, column })
    },
    [declaredRowHeight, virtualViewport]
  )
  useEffect(() => {
    if (!pendingVirtualFocus) return
    const { row, column } = pendingVirtualFocus
    const target = tableRef.current?.querySelector<HTMLElement>(
      column == null
        ? `tr[data-tiger-table-page-index="${row}"]`
        : `[data-tiger-grid-cell="${row}-${column}"]`
    )
    if (target) {
      target.focus()
      if (column != null) setGridCell({ row, column })
    }
    setPendingVirtualFocus(null)
  }, [pendingVirtualFocus])
  const shouldObserveGeometry =
    effectiveVirtual ||
    columnLockable ||
    ctx.displayColumns.some((column) => column.fixed === 'start' || column.fixed === 'end')

  const cardListRef = useRef<HTMLDivElement>(null)
  const cardScrollerRef = useRef<HTMLDivElement>(null)
  const [cardGeometry, setCardGeometry] = useState({
    stride: null as number | null,
    uneven: false,
    clientHeight: 0
  })
  const cardGeometryRef = useRef(cardGeometry)
  const cardObserverRef = useRef<{ el: HTMLElement; stop: () => void } | null>(null)
  const cardCandidate =
    showCardTree &&
    typeof cardItemHeight === 'number' &&
    Number.isFinite(cardItemHeight) &&
    cardItemHeight > 0 &&
    typeof virtualHeight === 'number' &&
    Number.isFinite(virtualHeight) &&
    virtualHeight > 0
  useLayoutEffect(() => {
    const listEl =
      cardCandidate && typeof window !== 'undefined' && !loading && ctx.paginatedData.length > 0
        ? cardListRef.current
        : null
    const applyMeasure = () => {
      const measured = measureCardListGeometry(
        listEl,
        cardGeometryRef.current.uneven || Boolean(cardScrollerRef.current)
      )
      const scroller = cardScrollerRef.current
      const next = {
        stride: measured.stride,
        uneven: measured.uneven,
        clientHeight: scroller ? scroller.clientHeight : 0
      }
      const prev = cardGeometryRef.current
      if (
        prev.stride !== next.stride ||
        prev.uneven !== next.uneven ||
        prev.clientHeight !== next.clientHeight
      ) {
        cardGeometryRef.current = next
        setCardGeometry(next)
      }
    }
    applyMeasure()
    if (cardObserverRef.current && cardObserverRef.current.el !== listEl) {
      cardObserverRef.current.stop()
      cardObserverRef.current = null
    }
    if (listEl && !cardObserverRef.current && typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(applyMeasure)
      observer.observe(listEl)
      cardObserverRef.current = { el: listEl, stop: () => observer.disconnect() }
    }
  })
  useLayoutEffect(() => {
    const scroller = cardScrollerRef.current
    if (scroller && Math.abs(scroller.scrollTop - virtualScrollTop) > 1) {
      scroller.scrollTop = virtualScrollTop
    }
  })
  useEffect(
    () => () => {
      cardObserverRef.current?.stop()
      cardObserverRef.current = null
    },
    []
  )

  useEffect(() => {
    setVirtualScrollTop(0)
    if (virtualScrollerRef.current) virtualScrollerRef.current.scrollTop = 0
    if (cardScrollerRef.current) cardScrollerRef.current.scrollTop = 0
  }, [ctx.currentPage])

  const wrapperStyle = useMemo(() => {
    return maxHeight
      ? {
          maxHeight: typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight
        }
      : undefined
  }, [maxHeight])

  useEffect(() => {
    if (!shouldObserveGeometry) {
      return undefined
    }

    const wrapper = wrapperRef.current
    if (!wrapper) {
      return undefined
    }

    const controller = createTableResizeObserverController({
      onResize: (snapshot) => {
        setMeasurement((prev) =>
          prev &&
          prev.source === widthKey &&
          areNumberRecordsEqual(prev.widths, snapshot.columnWidths)
            ? prev
            : { source: widthKey, widths: snapshot.columnWidths }
        )
        setMeasuredRowHeights((prev) =>
          areNumberRecordsEqual(prev, snapshot.rowHeights) ? prev : snapshot.rowHeights
        )
        setMeasuredContainerSize((prev) =>
          prev.width === snapshot.containerWidth && prev.height === snapshot.containerHeight
            ? prev
            : { width: snapshot.containerWidth, height: snapshot.containerHeight }
        )
        const scroller = virtualScrollerRef.current
        if (scroller) {
          const next = scroller.clientHeight
          setVirtualClientHeight((current) => (current === next ? current : next))
        }
      }
    })

    controller.observe(wrapper, tableRef.current)
    return () => controller.disconnect()
  }, [shouldObserveGeometry, ctx.displayColumns.length, ctx.paginatedData.length, widthKey])

  const buildTableContent = (): React.ReactNode => {
    if (!showTableTree) return null
    // Never feed stretched cell geometry back into the table minimum.
    const widths = ctx.displayColumns.map((column) => parseWidthToPx(ctx.columnWidth(column)))
    const minTableWidth = widths.reduce((sum, width) => sum + width, 0)
    const columnSlice = virtualizeMiddleColumns({
      columns: ctx.displayColumns,
      widths,
      scrollLeft: columnScrollLeft,
      viewportWidth: typeof width === 'number' ? width : 0,
      overscan,
      dir: config.direction === 'rtl' ? 'rtl' : 'ltr',
      enabled: virtualizeColumns
    })
    const columnEntries = columnSlice.active
      ? getTableColumnRenderEntries(ctx.displayColumns, columnSlice)
      : undefined

    const tableInner = (
      <table
        ref={tableRef}
        className={classNames(
          tableBaseClasses,
          responsiveMode === 'scroll'
            ? getTableResponsiveTableClasses(responsiveMode, cardBreakpoint)
            : undefined,
          tableLayout === 'fixed' ? 'table-fixed' : 'table-auto',
          className
        )}
        {...props}
        data-keyboard-mode={grid ? resolveTableKeyboardMode(true) : undefined}
        data-grid-cell={grid ? `${gridCell.row}-${gridCell.column}` : undefined}
        tabIndex={grid ? 0 : undefined}
        onKeyDown={(event) => {
          if (grid) {
            const next = nextGridCell({
              row: gridCell.row,
              column: gridCell.column,
              rowCount: ctx.paginatedData.length,
              columnCount: ctx.displayColumns.length,
              key: event.key
            })
            if (
              next &&
              event.key.startsWith('Arrow') &&
              (next.row !== gridCell.row || next.column !== gridCell.column)
            ) {
              event.preventDefault()
              const cell = tableRef.current?.querySelector<HTMLElement>(
                `[data-tiger-grid-cell="${next.row}-${next.column}"]`
              )
              if (cell) {
                cell.focus()
                setGridCell(next)
              } else {
                if (
                  virtualWindow &&
                  (next.row < virtualWindow.startIndex || next.row > virtualWindow.endIndex)
                ) {
                  focusVirtualRow(next.row, next.row > gridCell.row ? 'down' : 'up', next.column)
                }
                if (
                  columnSlice.active &&
                  !columnEntries?.some(
                    (entry) =>
                      entry.kind === 'column' && entry.column === ctx.displayColumns[next.column]
                  )
                ) {
                  const offset = ctx.displayColumns
                    .slice(0, next.column)
                    .reduce((total, column, index) => total + (column.fixed ? 0 : widths[index]), 0)
                  const target = config.direction === 'rtl' ? -offset : offset
                  const scroller = effectiveVirtual
                    ? virtualScrollerRef.current
                    : wrapperRef.current
                  if (scroller) scroller.scrollLeft = target
                  setColumnScrollLeft(target)
                  setPendingVirtualFocus(next)
                }
              }
            }
          }
          ;(props as React.TableHTMLAttributes<HTMLTableElement>).onKeyDown?.(event)
        }}
        aria-label={ariaLabel || tableLabels.tableAriaLabel}
        aria-rowcount={virtual ? ctx.paginatedData.length + 1 : undefined}
        aria-colcount={virtualizeColumns ? ctx.displayColumns.length : undefined}
        style={
          (ctx.fixedColumnsInfo.hasFixedColumns || columnSlice.active) && minTableWidth
            ? {
                ...(props as React.HTMLAttributes<HTMLTableElement>).style,
                minWidth: `${minTableWidth}px`
              }
            : (props as React.HTMLAttributes<HTMLTableElement>).style
        }>
        {(columnLockable || ctx.fixedColumnsInfo.hasFixedColumns || columnEntries) && (
          <colgroup>
            {getTableColgroup({
              columns: columnEntries
                ? columnEntries.map((entry) =>
                    entry.kind === 'spacer'
                      ? ({ key: entry.key, title: '', width: entry.width } as TableColumn)
                      : entry.column
                  )
                : ctx.displayColumns,
              frozenWidths: ctx.frozenColumnWidths,
              columnWidths: ctx.widthMap,
              size,
              hasSelectionColumn: hasTableSelectionColumn(internalRowSelection),
              expand: resolveTableExpandSlot(internalExpandable)
            }).map((entry, index) => (
              <col
                key={`${entry.key}-${index}`}
                style={entry.width ? { width: entry.width } : undefined}
              />
            ))}
          </colgroup>
        )}
        {renderTableHeader(ctx, {
          size,
          stickyHeader,
          rowSelection: internalRowSelection,
          expandable: internalExpandable,
          columnLockable,
          columnDraggable,
          lockColumnAriaLabel: tableLabels.lockColumnAriaLabel,
          unlockColumnAriaLabel: tableLabels.unlockColumnAriaLabel,
          labels: tableLabels,
          selectionName: selectionGroupName,
          filterMode,
          columnEntries
        })}
        {renderTableBody(ctx, {
          size,
          hoverable,
          striped,
          loading,
          emptyText: tableLabels.emptyText,
          rowSelection: internalRowSelection,
          expandable: internalExpandable,
          labels: tableLabels,
          rowClassName: internalRowClassName,
          rowDraggable,
          interactiveRows: !!onRowClick || !!internalRowSelection,
          virtualWindow,
          virtualItemHeight,
          columnEntries,
          selectionName: selectionGroupName,
          activeRowIndex,
          onActiveRowIndex: setActiveRowIndex,
          onVirtualRowFocus: focusVirtualRow,
          grid,
          gridCell
        })}
        {renderSummaryRow(ctx, {
          size,
          rowSelection: internalRowSelection,
          expandable: internalExpandable,
          summaryRow,
          columnEntries
        })}
      </table>
    )

    if (!effectiveVirtual) return tableInner
    return (
      <div
        ref={virtualScrollerRef}
        tabIndex={0}
        role="region"
        aria-label={ariaLabel || tableLabels.tableAriaLabel}
        style={{
          height: typeof virtualHeight === 'number' ? `${virtualHeight}px` : virtualHeight,
          overflow: 'auto'
        }}
        onScroll={(e) => {
          const target = e.target as HTMLDivElement
          setVirtualScrollTop(target.scrollTop)
          setColumnScrollLeft(target.scrollLeft)
        }}>
        {tableInner}
      </div>
    )
  }

  const cardWindowInput = {
    cardItemHeight,
    virtualHeight,
    count: ctx.paginatedData.length,
    scrollTop: virtualScrollTop,
    clientHeight: cardGeometry.clientHeight,
    stride: cardGeometry.stride,
    uneven: cardGeometry.uneven
  }
  const cardHeightWindow = resolveCardWindowRange(cardWindowInput)
  const cardStride = resolveCardWindowStride(cardWindowInput)
  const cardSpacers = cardWindowSpacers(cardHeightWindow, cardStride, ctx.paginatedData.length)
  const cardStart = cardHeightWindow?.start ?? 0

  return (
    <div
      ref={wrapperRef}
      className={getTableWrapperClasses(bordered, maxHeight, !effectiveVirtual)}
      style={wrapperStyle}
      // Without a row window the wrapper itself is the horizontal
      // scrollport, so it owns the column-window scroll position.
      onScroll={
        virtualizeColumns && !effectiveVirtual
          ? (e) => {
              setColumnScrollLeft((e.target as HTMLDivElement).scrollLeft)
            }
          : undefined
      }
      data-tiger-virtual={effectiveVirtual ? 'enabled' : undefined}
      data-tiger-virtual-recommended={virtualRecommendation.recommended ? 'true' : undefined}
      data-tiger-virtual-threshold={
        virtualRecommendation.recommended ? virtualRecommendation.threshold : undefined
      }
      data-tiger-measured-row-height={Object.values(measuredRowHeights)[0] || undefined}
      data-tiger-table-layout={showCardTree ? 'card' : 'table'}
      aria-busy={loading}>
      {ctx.dragLive ? (
        <div role="status" data-tiger-drag-live="">
          {ctx.dragLive}
        </div>
      ) : null}
      {exportable && (
        <div className={tableExportBarClasses}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-label={tableLabels.exportCsvAriaLabel}
            onClick={ctx.handleExport}>
            {tableLabels.exportCsvText}
          </Button>
        </div>
      )}

      {buildTableContent()}

      {showCardTree && (
        <div
          ref={cardListRef}
          className={tableCardListVisibleClasses}
          data-tiger-table-mobile="card"
          data-tiger-card-window={
            cardHeightWindow ? `${cardHeightWindow.start}-${cardHeightWindow.end}` : undefined
          }>
          {internalRowSelection?.type !== 'radio' &&
          internalRowSelection?.showCheckbox !== false &&
          internalRowSelection &&
          !loading &&
          ctx.paginatedData.length > 0 ? (
            <div className="flex items-center justify-between rounded-[var(--tiger-radius-md)] border border-[var(--tiger-border)] bg-[var(--tiger-surface)] px-3 py-2">
              <Checkbox
                size="sm"
                checked={ctx.allSelected}
                indeterminate={ctx.someSelected}
                onChange={(checked) => ctx.handleSelectAll(checked)}>
                {tableLabels.selectAllText}
              </Checkbox>
            </div>
          ) : null}
          {ctx.displayColumns.some((column) => column.sortable) ? (
            <div className="rounded-[var(--tiger-radius-md)] border border-[var(--tiger-border)] bg-[var(--tiger-surface)] px-3 py-2">
              <Select
                size="sm"
                aria-label={tableLabels.sortMenuAriaLabel}
                value={getTableCardSortValue(ctx.sortState)}
                options={[
                  { label: tableLabels.clearSortText, value: TABLE_CARD_SORT_NONE },
                  ...ctx.displayColumns
                    .filter((column) => column.sortable)
                    .flatMap((column) => [
                      {
                        label: `${formatTableSortByText(tableLabels.sortByText, column.title)} ↑`,
                        value: `${column.key}:asc`
                      },
                      {
                        label: `${formatTableSortByText(tableLabels.sortByText, column.title)} ↓`,
                        value: `${column.key}:desc`
                      }
                    ])
                ]}
                clearable={false}
                onChange={(value) => {
                  ctx.handleSetSort(parseTableCardSortValue(value))
                }}
              />
            </div>
          ) : null}
          {(() => {
            const cardItems = loading ? null : ctx.paginatedData.length === 0 ? (
              <div
                className={getTableResponsiveCardClasses(cardPadding)}
                role="status"
                aria-live="polite">
                <Empty showImage={false} description={tableLabels.emptyText} />
              </div>
            ) : (
              <>
                {cardHeightWindow && cardSpacers.top > 0 ? (
                  <div
                    key="__tiger-card-spacer-top"
                    aria-hidden="true"
                    style={{ height: `${cardSpacers.top}px` }}
                  />
                ) : null}
                {(cardHeightWindow
                  ? ctx.paginatedData.slice(cardStart, cardHeightWindow.end)
                  : ctx.paginatedData
                ).map((record, offset) => {
                  const index = cardStart + offset
                  const sourceIndex = ctx.pageSourceIndices[index] ?? index
                  const key = ctx.pageRowKeys[index]
                  const isExpanded = ctx.expandedRowKeySet.has(tableRowKeyId(key))
                  const isSelected = ctx.selectedRowKeySet.has(tableRowKeyId(key))
                  const isRowExpandable = internalExpandable
                    ? internalExpandable.rowExpandable
                      ? internalExpandable.rowExpandable(record)
                      : true
                    : false
                  const expandedContent =
                    internalExpandable && isExpanded && isRowExpandable
                      ? internalExpandable.expandedRowRender?.(record, sourceIndex)
                      : null
                  const expandedNode = expandedContent as React.ReactNode
                  const renderContext = {
                    record: record as T,
                    index: sourceIndex,
                    columns: ctx.displayColumns as TableColumn<T>[],
                    selected: isSelected,
                    expanded: isExpanded,
                    toggleExpand: () => ctx.handleToggleExpand(key, record),
                    selectRow: (checked: boolean) => ctx.handleSelectRow(key, checked)
                  }
                  const customCard = renderCard?.(renderContext)
                  const resolvedCardClassName =
                    typeof cardClassName === 'function'
                      ? cardClassName(record as T, sourceIndex)
                      : cardClassName
                  const controlsNode =
                    (internalRowSelection?.showCheckbox !== false && internalRowSelection) ||
                    (internalExpandable && isRowExpandable) ? (
                      <>
                        {internalRowSelection && internalRowSelection.showCheckbox !== false && (
                          <span onClick={(event) => event.stopPropagation()}>
                            {internalRowSelection.type === 'radio' ? (
                              <Radio
                                name={selectionGroupName}
                                value={key}
                                checked={isSelected}
                                disabled={internalRowSelection.getCheckboxProps?.(record)?.disabled}
                                aria-label={formatTableSelectRowAriaLabel(
                                  tableLabels.selectRowAriaLabel,
                                  index + 1,
                                  tableLocale?.locale
                                )}
                                onChange={() => ctx.handleSelectRow(key, true)}
                              />
                            ) : (
                              <Checkbox
                                size="sm"
                                checked={isSelected}
                                disabled={internalRowSelection.getCheckboxProps?.(record)?.disabled}
                                aria-label={formatTableSelectRowAriaLabel(
                                  tableLabels.selectRowAriaLabel,
                                  index + 1,
                                  tableLocale?.locale
                                )}
                                onChange={(checked) => ctx.handleSelectRow(key, checked)}
                              />
                            )}
                          </span>
                        )}
                        {internalExpandable && isRowExpandable && (
                          <button
                            type="button"
                            className="text-sm text-[var(--tiger-primary)]"
                            aria-expanded={isExpanded}
                            onClick={(event) => {
                              event.stopPropagation()
                              ctx.handleToggleExpand(key, record)
                            }}>
                            {isExpanded ? tableLabels.collapseText : tableLabels.expandText}
                          </button>
                        )}
                      </>
                    ) : null

                  const hasCardControls = Boolean(controlsNode)
                  const cardInteractive = Boolean(onRowClick || internalRowSelection)

                  return (
                    <div
                      key={key}
                      data-tiger-card-item=""
                      className={classNames(
                        getTableResponsiveCardClasses(cardPadding),
                        resolvedCardClassName
                      )}
                      tabIndex={cardInteractive && !hasCardControls ? 0 : undefined}
                      onClick={() => ctx.handleRowClick(record, sourceIndex, key)}
                      onKeyDown={
                        cardInteractive && !hasCardControls
                          ? (event) => {
                              if (event.target !== event.currentTarget) return
                              if (isActivationKey(event)) {
                                event.preventDefault()
                                ctx.handleRowClick(record, sourceIndex, key)
                              }
                            }
                          : undefined
                      }>
                      {customCard !== undefined && customCard !== null ? (
                        (customCard as React.ReactNode)
                      ) : (
                        <>
                          {(() => {
                            const { titleColumn, bodyColumns } = getCardColumns(ctx.displayColumns)
                            const renderCellContent = (column: TableColumn) => {
                              const dataKey = column.dataKey || column.key
                              return column.render
                                ? (column.render(record, sourceIndex) as React.ReactNode)
                                : (record[dataKey] as React.ReactNode)
                            }

                            if (hasCustomCardLayout) {
                              return (
                                <>
                                  {titleColumn && (
                                    <div
                                      className={classNames(
                                        tableResponsiveCardTitleClasses,
                                        cardSelectionPosition === 'title-inline' &&
                                          controlsNode &&
                                          'flex items-center gap-3'
                                      )}>
                                      {cardSelectionPosition === 'title-inline' && controlsNode}
                                      <span className="min-w-0 flex-1">
                                        {renderCellContent(titleColumn)}
                                      </span>
                                    </div>
                                  )}
                                  {(!titleColumn || cardSelectionPosition !== 'title-inline') &&
                                    controlsNode && (
                                      <div className="mb-2 flex items-center gap-3">
                                        {controlsNode}
                                      </div>
                                    )}
                                  <div
                                    className={classNames('grid grid-cols-12 mt-2', cardFieldGap)}>
                                    {bodyColumns.map((column) => {
                                      const layoutItem = cardLayoutMap.get(column.key)
                                      const gridInfo = getCardGridInfo(column, layoutItem)

                                      if (gridInfo.hideLabel) {
                                        return (
                                          <div
                                            key={column.key}
                                            className={classNames(
                                              gridInfo.className,
                                              gridInfo.divider &&
                                                'border-t border-[var(--tiger-border)] pt-3'
                                            )}>
                                            {renderCellContent(column)}
                                          </div>
                                        )
                                      }

                                      if (gridInfo.labelPosition === 'top') {
                                        return (
                                          <div
                                            key={column.key}
                                            className={classNames(
                                              gridInfo.className,
                                              gridInfo.divider &&
                                                'border-t border-[var(--tiger-border)] pt-3'
                                            )}>
                                            <div
                                              className={classNames(
                                                'text-xs font-medium uppercase tracking-wider text-[var(--tiger-text-secondary)] mb-1',
                                                gridInfo.labelClassName
                                              )}>
                                              {column.title}
                                            </div>
                                            <div
                                              className={classNames(
                                                'min-w-0 text-sm text-[var(--tiger-text)] break-words',
                                                gridInfo.valueClassName
                                              )}>
                                              {renderCellContent(column)}
                                            </div>
                                          </div>
                                        )
                                      }

                                      return (
                                        <div
                                          key={column.key}
                                          className={classNames(
                                            gridInfo.className,
                                            'grid grid-cols-[auto_1fr] gap-2 items-baseline',
                                            gridInfo.divider &&
                                              'border-t border-[var(--tiger-border)] pt-3'
                                          )}>
                                          <div
                                            className={classNames(
                                              'text-xs font-medium uppercase tracking-wider text-[var(--tiger-text-secondary)] shrink-0',
                                              gridInfo.labelClassName
                                            )}>
                                            {column.title}
                                          </div>
                                          <div
                                            className={classNames(
                                              'min-w-0 text-sm text-[var(--tiger-text)] break-words',
                                              gridInfo.valueClassName
                                            )}>
                                            {renderCellContent(column)}
                                          </div>
                                        </div>
                                      )
                                    })}
                                  </div>
                                </>
                              )
                            }

                            return (
                              <>
                                {titleColumn && (
                                  <div
                                    className={classNames(
                                      tableResponsiveCardTitleClasses,
                                      cardSelectionPosition === 'title-inline' &&
                                        controlsNode &&
                                        'flex items-center gap-3'
                                    )}>
                                    {cardSelectionPosition === 'title-inline' && controlsNode}
                                    <span className="min-w-0 flex-1">
                                      {renderCellContent(titleColumn)}
                                    </span>
                                  </div>
                                )}
                                {(!titleColumn || cardSelectionPosition !== 'title-inline') &&
                                  controlsNode && (
                                    <div className="mb-2 flex items-center gap-3">
                                      {controlsNode}
                                    </div>
                                  )}
                                {bodyColumns.map((column) => (
                                  <div key={column.key} className={tableResponsiveCardRowClasses}>
                                    <div className={tableResponsiveCardLabelClasses}>
                                      {column.title}
                                    </div>
                                    <div className={tableResponsiveCardValueClasses}>
                                      {renderCellContent(column)}
                                    </div>
                                  </div>
                                ))}
                              </>
                            )
                          })()}

                          {expandedNode && (
                            <div className="mt-3 border-t border-[var(--tiger-border)] pt-3">
                              {expandedNode}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )
                })}
                {cardHeightWindow && cardSpacers.bottom > 0 ? (
                  <div
                    key="__tiger-card-spacer-bottom"
                    aria-hidden="true"
                    style={{ height: `${cardSpacers.bottom}px` }}
                  />
                ) : null}
              </>
            )
            if (!cardHeightWindow || loading || ctx.paginatedData.length === 0) return cardItems
            return (
              <div
                ref={cardScrollerRef}
                className="grid gap-3"
                data-tiger-card-scrollport=""
                tabIndex={0}
                role="region"
                aria-label={ariaLabel || tableLabels.tableAriaLabel}
                style={{
                  height: `${Number(virtualHeight)}px`,
                  overflowY: 'auto',
                  alignContent: 'start'
                }}
                onScroll={(e) => setVirtualScrollTop(e.currentTarget.scrollTop)}>
                {cardItems}
              </div>
            )
          })()}
        </div>
      )}

      {loading && (
        <div
          className={tableLoadingOverlayClasses}
          role="status"
          aria-live="polite"
          aria-label={tableLabels.loadingText}>
          <Loading aria-hidden role="presentation" />
          <span className="sr-only">{tableLabels.loadingText}</span>
        </div>
      )}

      {renderPagination(ctx, {
        pagination,
        locale: paginationLocale,
        disableI18n: isPaginationI18nDisabled,
        size
      })}
    </div>
  )
}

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
