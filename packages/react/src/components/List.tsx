import React, { forwardRef, useId, useMemo, useRef, useState, useLayoutEffect } from 'react'
import {
  classNames,
  reorderSequence,
  mergeTigerLocale,
  getListClasses,
  getListItemClasses,
  getListItemExtraClasses,
  getListHeaderFooterClasses,
  getListGridColumnClass,
  getListGridGapStyle,
  getListSourceIndex,
  resolveListGridColumnCount,
  resolveListVirtualItemHeight,
  paginateData,
  calculatePagination,
  listWrapperClasses,
  listSizeClasses,
  listEmptyStateClasses,
  listLoadingOverlayClasses,
  listItemMetaClasses,
  listItemAvatarClasses,
  listItemContentClasses,
  listItemTitleClasses,
  listItemDescriptionClasses,
  listGridContainerClasses,
  listDragHandleClasses,
  getBuiltInPaginationContainerClasses,
  resolvePaginationDisplayMode,
  getPaginationLabels,
  getListLabels,
  getScrollAreaLabels,
  formatPaginationTotal,
  observeElementSize,
  devWarn,
  type ComponentSize,
  type ListItemLayout,
  type ListItem,
  type ListPaginationConfig,
  type ListProps as CoreListProps,
  type ListGrid,
  type TigerLocale
} from '@expcat/tigercat-core'
import { VirtualList } from './VirtualList'
import { Pagination } from './Pagination'
import { Empty } from './Empty'
import { Loading } from './Loading'
import { useTigerConfig } from './tiger-config'
import { useDrag } from '../hooks/useDrag'
import { isElementOfAnyRealm } from '../utils/node-realm'

export interface ListProps<T extends ListItem = ListItem>
  extends
    Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'draggable'>,
    Omit<CoreListProps<T>, 'header' | 'footer'> {
  dataSource?: T[]
  header?: React.ReactNode
  footer?: React.ReactNode
  grid?: ListGrid
  rowKey?: string | ((item: T, index: number) => string | number)
  renderItem?: (item: T, index: number) => React.ReactNode
  item?: (item: T, index: number) => React.ReactNode
  meta?: (item: T, index: number) => React.ReactNode
  actions?: (item: T, index: number) => React.ReactNode
  onItemClick?: (item: T, index: number) => void
  onPageChange?: (page: { current: number; pageSize: number }) => void
  onReorder?: (items: T[], from: number, to: number) => void
  locale?: Partial<TigerLocale>
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!isElementOfAnyRealm(target)) return false
  return Boolean(target.closest('button, a, input, textarea, select, [data-list-drag-handle]'))
}

function ListInner<T extends ListItem>(
  {
    dataSource = [],
    size = 'md' as ComponentSize,
    bordered = false,
    loading = false,
    emptyText,
    locale,
    split = true,
    itemLayout = 'horizontal' as ListItemLayout,
    header,
    footer,
    pagination = false,
    grid,
    virtual = false,
    virtualHeight = 400,
    virtualItemHeight,
    virtualOverscan = 5,
    rowKey = 'id',
    hoverable = false,
    renderItem,
    item: itemSlot,
    meta: metaSlot,
    actions: actionsSlot,
    children,
    onItemClick,
    onPageChange,
    className,
    draggable: isDraggable = false,
    onReorder,
    ...divProps
  }: ListProps<T>,
  ref: React.ForwardedRef<HTMLDivElement>
) {
  const config = useTigerConfig()
  const mergedLocale = useMemo(
    () => mergeTigerLocale(config.locale, locale),
    [config.locale, locale]
  )
  const labels = getListLabels(mergedLocale)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [containerWidth, setContainerWidth] = useState(0)

  useLayoutEffect(() => {
    if (!grid) return undefined
    return observeElementSize(rootRef.current, ({ width }) => setContainerWidth(width))
  }, [grid])

  const paginationCfg = pagination !== false && typeof pagination === 'object' ? pagination : null
  const isRemotePagination = paginationCfg?.remote === true
  const [internalCurrentPage, setInternalCurrentPage] = useState(paginationCfg?.current || 1)
  const [internalCurrentPageSize, setInternalCurrentPageSize] = useState(
    paginationCfg?.pageSize || 10
  )
  const currentPage =
    paginationCfg?.current !== undefined ? paginationCfg.current : internalCurrentPage
  const currentPageSize =
    paginationCfg?.pageSize !== undefined ? paginationCfg.pageSize : internalCurrentPageSize

  // Per-instance container id: two Lists must never see each other's drag.
  const listDragContainerId = `tiger-list-${useId()}`
  const drag = useDrag({
    containerId: listDragContainerId,
    config: { handleSelector: '[data-list-drag-handle]' },
    onDrop: (event) => {
      const from = dataSource.findIndex((item, index) => getItemKey(item, index) === event.item.id)
      const to = event.overItem
        ? dataSource.findIndex((item, index) => getItemKey(item, index) === event.overItem?.id)
        : event.toIndex
      if (from < 0 || to < 0 || from === to) return
      onReorder?.(reorderSequence(dataSource, from, to), from, to)
    }
  })

  if (virtual && grid) {
    devWarn('List.virtualGrid', 'List: `virtual` is ignored when `grid` is set.')
  }
  const useVirtual = virtual && !grid
  const itemHeight = resolveListVirtualItemHeight(size, virtualItemHeight)

  const paginatedData = useMemo(() => {
    if (pagination === false) return dataSource
    if (isRemotePagination) return dataSource
    return paginateData(dataSource, currentPage, currentPageSize)
  }, [dataSource, currentPage, currentPageSize, pagination, isRemotePagination])

  const paginationTotal = isRemotePagination
    ? (paginationCfg?.total ?? dataSource.length)
    : dataSource.length
  const paginationInfo =
    pagination === false ? null : calculatePagination(paginationTotal, currentPage, currentPageSize)

  const gridColumnCount = grid ? resolveListGridColumnCount(grid, containerWidth) : 1

  const handlePageChange = (page: number) => {
    if (paginationCfg?.current === undefined) setInternalCurrentPage(page)
    onPageChange?.({ current: page, pageSize: currentPageSize })
  }
  const handlePageSizeChange = (pageSize: number) => {
    if (paginationCfg?.pageSize === undefined) setInternalCurrentPageSize(pageSize)
    if (paginationCfg?.current === undefined) setInternalCurrentPage(1)
    onPageChange?.({ current: 1, pageSize })
  }

  const getItemKey = (item: T, index: number): string | number => {
    if (typeof rowKey === 'function') return rowKey(item, index)
    return (item[rowKey] as string | number) ?? index
  }

  const renderDefaultListItem = (item: T) => {
    const metaContent: React.ReactNode[] = []
    if (item.avatar) {
      metaContent.push(
        <div key="avatar" className={listItemAvatarClasses}>
          {typeof item.avatar === 'string' ? (
            <img
              src={item.avatar}
              alt={item.title ? '' : labels.avatarAlt}
              className="w-10 h-10 rounded-full object-cover"
            />
          ) : (
            (item.avatar as React.ReactNode)
          )}
        </div>
      )
    }
    const contentChildren: React.ReactNode[] = []
    if (item.title) {
      contentChildren.push(
        <div key="title" className={listItemTitleClasses}>
          {item.title}
        </div>
      )
    }
    if (item.description) {
      contentChildren.push(
        <div key="description" className={listItemDescriptionClasses}>
          {item.description}
        </div>
      )
    }
    if (contentChildren.length > 0) {
      metaContent.push(
        <div key="content" className={listItemContentClasses}>
          {contentChildren}
        </div>
      )
    }
    return (
      <>
        {metaContent.length > 0 ? <div className={listItemMetaClasses}>{metaContent}</div> : null}
        {item.extra != null && typeof item.extra !== 'boolean' ? (
          <div
            className={getListItemExtraClasses(itemLayout)}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}>
            {item.extra as React.ReactNode}
          </div>
        ) : null}
      </>
    )
  }

  const renderListItem = (item: T, pageIndex: number) => {
    const sourceIndex = getListSourceIndex(
      pageIndex,
      currentPage,
      currentPageSize,
      isRemotePagination
    )
    const key = getItemKey(item, sourceIndex)
    const divided = split && !grid
    const itemClasses = getListItemClasses(size, itemLayout, divided, hoverable)
    const clickable = typeof onItemClick === 'function'
    const bindings = isDraggable
      ? drag.getDragItemProps({
          id: key,
          index: sourceIndex,
          containerId: listDragContainerId
        })
      : {}
    const {
      className: dragClassName,
      onPointerDown,
      onKeyDown: onDragKeyDown,
      draggable: _d,
      ...dragRest
    } = bindings as Record<string, unknown>

    const body = itemSlot
      ? itemSlot(item, sourceIndex)
      : metaSlot
        ? metaSlot(item, sourceIndex)
        : renderItem
          ? renderItem(item, sourceIndex)
          : renderDefaultListItem(item)
    const handleReorderKey = (event: React.KeyboardEvent) => {
      if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
      event.preventDefault()
      event.stopPropagation()
      const to = event.key === 'ArrowUp' ? sourceIndex - 1 : sourceIndex + 1
      if (to < 0 || to >= dataSource.length) return
      onReorder?.(reorderSequence(dataSource, sourceIndex, to), sourceIndex, to)
    }

    const ItemTag = useVirtual ? 'div' : 'li'
    return (
      <ItemTag
        key={key}
        className={classNames(itemClasses, dragClassName as string | undefined)}
        tabIndex={clickable && renderItem ? (loading ? -1 : 0) : undefined}
        onKeyDown={(event) => {
          if (drag.isDragging) {
            ;(onDragKeyDown as ((event: React.KeyboardEvent) => void) | undefined)?.(event)
            if (event.defaultPrevented) return
          }
          if (!clickable || !renderItem || loading || event.target !== event.currentTarget) return
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          onItemClick?.(item, sourceIndex)
        }}
        onClick={
          clickable
            ? (event) => {
                if (loading || isInteractiveTarget(event.target)) return
                onItemClick?.(item, sourceIndex)
              }
            : undefined
        }
        {...(dragRest as React.HTMLAttributes<HTMLElement>)}>
        {isDraggable ? (
          <button
            type="button"
            disabled={loading}
            data-list-drag-handle=""
            className={listDragHandleClasses}
            aria-label={labels.dragHandleAriaLabel}
            onPointerDown={(event) => {
              event.stopPropagation()
              ;(onPointerDown as ((e: React.PointerEvent) => void) | undefined)?.(event)
            }}
            onKeyDown={handleReorderKey}
            onClick={(event) => event.stopPropagation()}>
            ⋮⋮
          </button>
        ) : null}
        {clickable && !renderItem ? (
          <button
            type="button"
            disabled={loading}
            className="flex min-w-0 flex-1 items-center text-start"
            onClick={() => onItemClick?.(item, sourceIndex)}>
            {body}
          </button>
        ) : (
          body
        )}
        {actionsSlot ? (
          <div data-tiger-list-actions="" onClick={(event) => event.stopPropagation()}>
            {actionsSlot(item, sourceIndex)}
          </div>
        ) : null}
      </ItemTag>
    )
  }

  const renderItems = () => {
    if (dataSource.length > 0 && children) {
      devWarn(
        'List.children',
        '[Tigercat] List received both dataSource and children. Children are ignored.'
      )
    }
    if (paginatedData.length === 0 && !loading) {
      return (
        <div className={listEmptyStateClasses}>
          <Empty
            description={emptyText ?? mergedLocale?.common?.emptyText}
            showImage={false}
            locale={mergedLocale}
          />
        </div>
      )
    }

    if (useVirtual) {
      return (
        <VirtualList
          role="list"
          ariaLabel={divProps['aria-label'] ?? getScrollAreaLabels(mergedLocale).ariaLabel}
          aria-labelledby={divProps['aria-labelledby']}
          itemCount={paginatedData.length}
          itemHeight={itemHeight}
          height={virtualHeight}
          overscan={virtualOverscan}
          renderItem={({ index }) => renderListItem(paginatedData[index], index)}
        />
      )
    }

    const items = paginatedData.map((item, index) => renderListItem(item, index))

    if (grid) {
      return (
        <ul
          className={classNames(
            listGridContainerClasses,
            getListGridColumnClass(gridColumnCount),
            grid.gutter === undefined && 'gap-4'
          )}
          style={getListGridGapStyle(grid.gutter)}
          {...(isDraggable ? drag.getDropZoneProps() : {})}>
          {items}
        </ul>
      )
    }

    return <ul {...(isDraggable ? drag.getDropZoneProps() : {})}>{items}</ul>
  }

  const renderPaginationBar = () => {
    if (pagination === false || !paginationInfo) return null
    const { totalPages } = paginationInfo
    const paginationConfig = pagination as ListPaginationConfig
    const paginationLabels = getPaginationLabels(mergedLocale)
    const localeCode = mergedLocale?.locale
    const { simple, showQuickJumper } = resolvePaginationDisplayMode(totalPages, paginationConfig)
    const totalText =
      paginationConfig.totalText ??
      ((value: number, range: [number, number]) =>
        formatPaginationTotal(paginationLabels.totalText, value, range, localeCode))
    return (
      <div className={getBuiltInPaginationContainerClasses()}>
        <Pagination
          size={size}
          align="right"
          current={currentPage}
          pageSize={currentPageSize}
          total={paginationTotal}
          simple={simple}
          showQuickJumper={showQuickJumper}
          ellipsisJump={paginationConfig.ellipsisJump}
          showSizeChanger={paginationConfig.showSizeChanger !== false}
          showTotal={paginationConfig.showTotal !== false}
          totalText={totalText}
          pageIndicatorText={paginationConfig.pageIndicatorText}
          pageSizeOptions={paginationConfig.pageSizeOptions || [10, 20, 50, 100]}
          locale={mergedLocale}
          onChange={(page) => handlePageChange(page)}
          onPageSizeChange={(_page, pageSize) => handlePageSizeChange(pageSize)}
        />
      </div>
    )
  }

  const setRef = (node: HTMLDivElement | null) => {
    rootRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }

  return (
    <div
      {...divProps}
      ref={setRef}
      className={classNames(
        listWrapperClasses,
        getListClasses(bordered),
        listSizeClasses[size],
        className
      )}>
      {header != null && typeof header !== 'boolean' ? (
        <div className={getListHeaderFooterClasses(size, false)}>{header}</div>
      ) : null}
      <div className="relative" aria-busy={loading || undefined}>
        <div inert={loading || undefined}>{renderItems()}</div>
        {loading ? (
          <div className={listLoadingOverlayClasses} data-tiger-list-skeleton="" aria-hidden="true">
            <div className="h-8 animate-pulse rounded bg-neutral-200" />
            <Loading variant="spinner" aria-hidden role="presentation" />
          </div>
        ) : null}
      </div>
      {footer != null && typeof footer !== 'boolean' ? (
        <div className={getListHeaderFooterClasses(size, true)}>{footer}</div>
      ) : null}
      {renderPaginationBar()}
    </div>
  )
}

export const List = forwardRef(ListInner) as <T extends ListItem = ListItem>(
  props: ListProps<T> & { ref?: React.Ref<HTMLDivElement> }
) => React.ReactElement | null

export default List
