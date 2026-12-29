import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  classNames,
  getTaskBoardLabels,
  mergeTigerLocale,
  resolveLocaleText,
  taskBoardBaseClasses,
  taskBoardColumnClasses,
  taskBoardColumnHeaderClasses,
  taskBoardColumnBodyClasses,
  taskBoardCardClasses,
  taskBoardCardDraggingClasses,
  taskBoardDropIndicatorClasses,
  taskBoardColumnDropTargetClasses,
  taskBoardColumnDraggingClasses,
  taskBoardEmptyClasses,
  taskBoardWipExceededClasses,
  taskBoardAddCardClasses,
  kanbanCardCountClasses,
  kanbanSwimlaneClasses,
  kanbanSwimlaneHeaderClasses,
  kanbanSwimlaneDotClasses,
  kanbanAddColumnClasses,
  kanbanFilterHighlightClasses,
  getColumnCardCount,
  moveCard,
  reorderColumns,
  isWipExceeded,
  bindTaskBoardColumnId,
  describeTaskBoardGrabAnnouncement,
  isTaskBoardNestedControl,
  nextTaskBoardRovingCardId,
  appendDefaultTaskBoardCard,
  appendDefaultTaskBoardColumn,
  createTaskBoardDragController,
  createDefaultDragSnapshot,
  treeKeyId,
  resolveTaskBoardView,
  type TaskBoardProps as CoreTaskBoardProps,
  type TaskBoardColumn,
  type TaskBoardCard,
  type TaskBoardDragSnapshot,
  type TaskBoardDragController,
  type TaskBoardViewColumn
} from '@expcat/tigercat-core'
import { createTaskBoardMoveGuard } from '../../../core/src/internal/task-board-move'
import { useTigerConfig } from './tiger-config'
import { useControlledState } from '../hooks/useControlledState'

interface CardItemProps {
  card: TaskBoardCard
  column: TaskBoardColumn
  visibleCards: readonly TaskBoardCard[]
  tabIndex: 0 | -1
  onRovingChange: (cardId: string | number) => void
  isDragging: boolean
  isKbGrabbed: boolean
  draggable: boolean
  dragHintText: string
  filterHit: boolean
  renderCard?: (ctx: {
    card: TaskBoardCard
    column: TaskBoardColumn
    isDragging: boolean
  }) => React.ReactNode
  dragCtrl: TaskBoardDragController
}

const CardItem: React.FC<CardItemProps> = ({
  card,
  column,
  visibleCards,
  tabIndex,
  onRovingChange,
  isDragging,
  isKbGrabbed,
  draggable,
  dragHintText,
  filterHit,
  renderCard,
  dragCtrl
}) => {
  const cardClasses = classNames(
    taskBoardCardClasses,
    isDragging && taskBoardCardDraggingClasses,
    filterHit && kanbanFilterHighlightClasses,
    isKbGrabbed &&
      'ring-2 ring-[var(--tiger-primary)] ring-offset-2 shadow-[0_0_12px_rgba(37,99,235,0.25)]'
  )

  return (
    <div
      className={cardClasses}
      draggable={draggable}
      tabIndex={tabIndex}
      role="listitem"
      title={dragHintText}
      data-tiger-taskboard-card=""
      data-tiger-taskboard-card-id={String(card.id)}
      data-tiger-taskboard-card-key={treeKeyId(card.id)}
      onDragStart={(e) => {
        if (e.dataTransfer) dragCtrl.cardDragStart(e.dataTransfer, card, column)
      }}
      onDragEnd={() => dragCtrl.dragEnd()}
      onTouchStart={(e) =>
        dragCtrl.cardTouchStart(e.nativeEvent, e.currentTarget as HTMLElement, card, column)
      }
      onTouchMove={(e) => dragCtrl.cardTouchMove(e.nativeEvent)}
      onTouchEnd={() => dragCtrl.cardTouchEnd()}
      onKeyDown={(e) => {
        if (isTaskBoardNestedControl(e.target, e.currentTarget)) return
        if (dragCtrl.cardKeyDown(e.key, card, column)) {
          e.preventDefault()
          if (e.key === 'Escape') e.stopPropagation()
          return
        }
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
        const nextId = nextTaskBoardRovingCardId(
          visibleCards,
          card.id,
          e.key === 'ArrowDown' ? 'down' : 'up'
        )
        if (nextId == null || nextId === card.id) return
        onRovingChange(nextId)
        e.preventDefault()
        const nextKey = treeKeyId(nextId)
        const list =
          e.currentTarget.closest('[data-tiger-taskboard-column-body]') ??
          e.currentTarget.closest('[role="list"]')
        queueMicrotask(() => {
          const target = Array.from(
            list?.querySelectorAll<HTMLElement>('[data-tiger-taskboard-card]') ?? []
          ).find((el) => el.getAttribute('data-tiger-taskboard-card-key') === nextKey)
          target?.focus()
        })
      }}>
      {renderCard ? (
        renderCard({ card, column, isDragging })
      ) : (
        <>
          <div className="font-medium text-sm text-[var(--tiger-text)]">{card.title}</div>
          {card.description && (
            <div
              className={
                filterHit
                  ? 'mt-1 text-xs text-[var(--tiger-text)] line-clamp-2'
                  : 'mt-1 text-xs text-[var(--tiger-text-secondary)] line-clamp-2'
              }>
              {card.description}
            </div>
          )}
        </>
      )}
    </div>
  )
}

interface ColumnItemProps {
  viewColumn: TaskBoardViewColumn
  isDropTarget: boolean
  isColDragging: boolean
  dropIdx: number
  draggable: boolean
  columnDraggable: boolean
  labels: ReturnType<typeof getTaskBoardLabels>
  hasFilterText: boolean
  renderCardProp?: (ctx: {
    card: TaskBoardCard
    column: TaskBoardColumn
    isDragging: boolean
  }) => React.ReactNode
  renderColumnHeader?: (column: TaskBoardColumn) => React.ReactNode
  renderColumnFooter?: (column: TaskBoardColumn) => React.ReactNode
  renderEmptyColumn?: (column: TaskBoardColumn) => React.ReactNode
  onCardAdd?: (columnId: string | number) => void
  addDisabled: boolean
  dragType: 'card' | 'column' | null
  dragCtrl: TaskBoardDragController
  dragStateId: string | number | null
  kbDragStateId: string | number | null
  showCardCount: boolean
  rovingId: string | number | null
  onRovingChange: (cardId: string | number) => void
  onToggleSwimlane: (laneId: string | number, collapsed: boolean) => void
}

const ColumnItem: React.FC<ColumnItemProps> = ({
  viewColumn,
  isDropTarget,
  isColDragging,
  dropIdx,
  draggable,
  columnDraggable,
  labels,
  hasFilterText,
  renderCardProp,
  renderColumnHeader,
  renderColumnFooter,
  renderEmptyColumn,
  onCardAdd,
  addDisabled,
  dragType,
  dragCtrl,
  dragStateId,
  kbDragStateId,
  showCardCount,
  rovingId,
  onRovingChange,
  onToggleSwimlane
}) => {
  const column = viewColumn.source
  const wipOver = isWipExceeded(column)
  const cardCount = getColumnCardCount(column)
  const rovingActive =
    rovingId == null ? undefined : viewColumn.visibleCards.find((card) => card.id === rovingId)
  const dockId = rovingActive?.id ?? viewColumn.visibleCards[0]?.id

  const colClasses = classNames(
    taskBoardColumnClasses,
    isDropTarget && taskBoardColumnDropTargetClasses,
    isColDragging && taskBoardColumnDraggingClasses
  )

  const renderCardNode = (card: TaskBoardCard, visibleIndex: number) => {
    const nodes: React.ReactNode[] = []
    if (isDropTarget && dropIdx === visibleIndex) {
      nodes.push(<div key={`drop-${visibleIndex}`} className={taskBoardDropIndicatorClasses} />)
    }
    nodes.push(
      <CardItem
        key={treeKeyId(card.id)}
        card={card}
        column={column}
        visibleCards={viewColumn.visibleCards}
        tabIndex={draggable && card.id === dockId ? 0 : -1}
        onRovingChange={onRovingChange}
        isDragging={dragStateId === card.id}
        isKbGrabbed={kbDragStateId === card.id}
        draggable={draggable}
        dragHintText={labels.dragHintText}
        filterHit={hasFilterText}
        renderCard={renderCardProp}
        dragCtrl={dragCtrl}
      />
    )
    return nodes
  }

  let cardsContent: React.ReactNode
  let hasSwimlanes = false
  if (viewColumn.groups && viewColumn.groups.length > 0) {
    hasSwimlanes = true
    let offset = 0
    const nodes: React.ReactNode[] = viewColumn.groups.map((group) => {
      const prefix = offset
      if (!group.swimlane.collapsed) offset += group.cards.length
      return (
        <div
          key={treeKeyId(group.swimlane.id)}
          className={kanbanSwimlaneClasses}
          data-tiger-kanban-swimlane=""
          data-tiger-kanban-swimlane-id={String(group.swimlane.id)}>
          <button
            type="button"
            className={kanbanSwimlaneHeaderClasses}
            aria-expanded={!group.swimlane.collapsed}
            onClick={() => onToggleSwimlane(group.swimlane.id, !group.swimlane.collapsed)}>
            {group.swimlane.color && (
              <span
                className={kanbanSwimlaneDotClasses}
                style={{ backgroundColor: group.swimlane.color }}
              />
            )}
            <span>{group.swimlane.label}</span>
            <span className="ms-auto text-xs text-[var(--tiger-text-secondary)]">
              {group.cards.length}
            </span>
          </button>
          {!group.swimlane.collapsed && group.cards.length > 0 && (
            <div role="list">
              {group.cards.flatMap((card, i) => renderCardNode(card, prefix + i))}
            </div>
          )}
        </div>
      )
    })
    if (isDropTarget && dropIdx >= viewColumn.visibleCards.length) {
      nodes.push(<div key="drop-end" className={taskBoardDropIndicatorClasses} />)
    }
    cardsContent = nodes
  } else if (viewColumn.visibleCards.length > 0) {
    const nodes: React.ReactNode[] = viewColumn.visibleCards.flatMap((card, i) =>
      renderCardNode(card, i)
    )
    if (isDropTarget && dropIdx >= viewColumn.visibleCards.length) {
      nodes.push(<div key="drop-end" className={taskBoardDropIndicatorClasses} />)
    }
    cardsContent = nodes
  } else if (isDropTarget) {
    cardsContent = <div key="drop-empty" className={taskBoardDropIndicatorClasses} />
  } else if (renderEmptyColumn) {
    const emptyNode = renderEmptyColumn(column)
    cardsContent =
      React.isValidElement(emptyNode) &&
      (emptyNode.props as { role?: string }).role === 'listitem' ? (
        emptyNode
      ) : (
        <div role="listitem">{emptyNode}</div>
      )
  } else {
    cardsContent = (
      <div role="listitem" className={taskBoardEmptyClasses}>
        {resolveLocaleText(labels.emptyColumnText)}
      </div>
    )
  }

  const wipTitle =
    column.wipLimit != null
      ? resolveLocaleText(labels.wipLimitText.replace('{limit}', String(column.wipLimit)))
      : undefined
  const countLabel = cardCount.limit
    ? `${cardCount.count}/${cardCount.limit}`
    : `${cardCount.count}`

  return (
    <div
      className={colClasses}
      ref={(el) => bindTaskBoardColumnId(el, column.id)}
      data-tiger-taskboard-column=""
      data-tiger-taskboard-column-id={String(column.id)}
      onDragOver={
        dragType === 'column'
          ? (e: React.DragEvent) => {
              e.preventDefault()
              dragCtrl.columnDragOver()
            }
          : undefined
      }
      onDrop={
        dragType === 'column'
          ? (e: React.DragEvent) => {
              e.preventDefault()
              if (e.dataTransfer) dragCtrl.columnDrop(e.dataTransfer, e.clientX)
            }
          : undefined
      }>
      <div
        className={taskBoardColumnHeaderClasses}
        draggable={columnDraggable}
        role={columnDraggable ? 'button' : undefined}
        tabIndex={columnDraggable ? 0 : undefined}
        onDragStart={(e) => {
          if (e.dataTransfer) dragCtrl.columnDragStart(e.dataTransfer, column)
        }}
        onDragEnd={() => dragCtrl.dragEnd()}
        onTouchStart={(e) =>
          dragCtrl.columnTouchStart(e.nativeEvent, e.currentTarget as HTMLElement, column)
        }
        onTouchMove={(e) => dragCtrl.columnTouchMove(e.nativeEvent)}
        onTouchEnd={() => dragCtrl.columnTouchEnd()}
        onKeyDown={(e) => {
          if (isTaskBoardNestedControl(e.target, e.currentTarget)) return
          if (!dragCtrl.columnKeyDown(e.key, column)) return
          e.preventDefault()
          if (e.key === 'Escape') e.stopPropagation()
        }}
        style={columnDraggable ? { cursor: 'grab' } : undefined}>
        {renderColumnHeader ? (
          renderColumnHeader(column)
        ) : (
          <>
            <span className={wipOver ? taskBoardWipExceededClasses : undefined}>
              {column.title}
              {!showCardCount && cardCount.limit != null ? (
                <span
                  className={classNames(
                    'ms-2 text-xs font-normal [transition:var(--tiger-transition-quick)] px-1.5 py-0.5 rounded',
                    wipOver
                      ? 'bg-red-50 dark:bg-red-950/30 text-[var(--tiger-error)] font-semibold border border-red-200/30 dark:border-red-900/30 shadow-xs'
                      : 'opacity-70 bg-[var(--tiger-border)]/20 text-[var(--tiger-text-secondary)]'
                  )}
                  title={wipTitle}>
                  ({countLabel})
                </span>
              ) : null}
            </span>
            {showCardCount ? (
              <span
                className={classNames(
                  kanbanCardCountClasses,
                  wipOver &&
                    `${taskBoardWipExceededClasses} bg-red-50 dark:bg-red-950/30 border border-red-200/50 dark:border-red-900/30 font-semibold shadow-xs`
                )}
                title={wipTitle}>
                {countLabel}
              </span>
            ) : null}
            {column.description && (
              <span className="text-xs font-normal text-[var(--tiger-text-secondary)] truncate max-w-[120px]">
                {column.description}
              </span>
            )}
          </>
        )}
      </div>

      <div
        className={taskBoardColumnBodyClasses}
        role={hasSwimlanes ? 'group' : 'list'}
        aria-label={column.title}
        tabIndex={viewColumn.visibleCards.length === 0 ? 0 : undefined}
        data-tiger-taskboard-column-body=""
        onDragOver={(e) => {
          e.preventDefault()
          dragCtrl.cardDragOver(e.clientY, e.currentTarget as HTMLElement, column)
        }}
        onDrop={(e) => {
          e.preventDefault()
          if (e.dataTransfer) dragCtrl.cardDrop(e.dataTransfer, column)
        }}
        onDragLeave={(e) =>
          dragCtrl.dragLeave(e.currentTarget as HTMLElement, e.relatedTarget as Element | null)
        }
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return
          if (dragCtrl.columnBodyKeyDown(e.key, column)) e.preventDefault()
        }}>
        {cardsContent}
      </div>

      {renderColumnFooter ? (
        renderColumnFooter(column)
      ) : onCardAdd ? (
        <button
          type="button"
          className={classNames('border-t border-[var(--tiger-border)]', taskBoardAddCardClasses)}
          disabled={addDisabled}
          onClick={() => onCardAdd(column.id)}>
          <span>+</span>
          <span>{resolveLocaleText(labels.addCardText)}</span>
        </button>
      ) : null}
    </div>
  )
}

export interface TaskBoardProps
  extends
    Omit<
      CoreTaskBoardProps,
      'style' | 'renderCard' | 'renderColumnHeader' | 'renderColumnFooter' | 'renderEmptyColumn'
    >,
    Omit<React.HTMLAttributes<HTMLDivElement>, 'children' | 'style' | 'draggable'> {
  renderCard?: (ctx: {
    card: TaskBoardCard
    column: TaskBoardColumn
    isDragging: boolean
  }) => React.ReactNode
  renderColumnHeader?: (column: TaskBoardColumn) => React.ReactNode
  renderColumnFooter?: (column: TaskBoardColumn) => React.ReactNode
  renderEmptyColumn?: (column: TaskBoardColumn) => React.ReactNode
  style?: React.CSSProperties
}

export const TaskBoard: React.FC<TaskBoardProps> = ({
  columns: controlledColumns,
  defaultColumns = [],
  draggable = true,
  columnDraggable = true,
  enforceWipLimit = false,
  beforeCardMove,
  beforeColumnMove,
  onCardMove,
  onColumnMove,
  onColumnsChange,
  onCardAdd,
  filterText = '',
  hiddenColumns,
  showCardCount = false,
  allowAddCard = false,
  allowAddColumn = false,
  onColumnAdd,
  renderCard: renderCardProp,
  renderColumnHeader,
  renderColumnFooter,
  renderEmptyColumn,
  swimlanes,
  swimlaneField,
  onSwimlaneCollapse,
  locale,
  labels: labelsOverride,
  className,
  style,
  ...rest
}) => {
  const config = useTigerConfig()
  const mergedLocale = useMemo(
    () => mergeTigerLocale(config.locale, locale),
    [config.locale, locale]
  )
  const labels = useMemo(
    () => getTaskBoardLabels(mergedLocale, labelsOverride),
    [mergedLocale, labelsOverride]
  )
  const dir: 'ltr' | 'rtl' = config.direction === 'rtl' ? 'rtl' : 'ltr'

  const [currentColumns, setCurrentColumns] = useControlledState<TaskBoardColumn[]>({
    value: controlledColumns,
    defaultValue: defaultColumns,
    onChange: onColumnsChange
  })

  const [collapsedOverride, setCollapsedOverride] = useState<Record<string, boolean>>({})

  const view = useMemo(
    () =>
      resolveTaskBoardView({
        columns: currentColumns,
        filterText,
        hiddenColumns,
        swimlanes,
        swimlaneField,
        unassignedLabel: labels.unassignedSwimlaneText,
        collapsedLaneState: collapsedOverride
      }),
    [
      currentColumns,
      filterText,
      hiddenColumns,
      swimlanes,
      swimlaneField,
      collapsedOverride,
      labels.unassignedSwimlaneText
    ]
  )
  const hasFilterText = Boolean(filterText.trim())

  const columnsRef = useRef(currentColumns)
  columnsRef.current = currentColumns
  const mountedRef = useRef(true)
  const viewRef = useRef(view)
  viewRef.current = view
  const dirRef = useRef(dir)
  dirRef.current = dir

  const consumerOnCardAdd = onCardAdd
  const showAddCard = Boolean(allowAddCard || consumerOnCardAdd)
  const handleCardAdd = useCallback(
    (columnId: string | number) => {
      if (consumerOnCardAdd == null) {
        const col = columnsRef.current.find((item) => item.id === columnId)
        if (
          enforceWipLimit &&
          col &&
          col.wipLimit != null &&
          col.wipLimit > 0 &&
          col.cards.length >= col.wipLimit
        ) {
          return
        }
        setCurrentColumns(
          appendDefaultTaskBoardCard(columnsRef.current, columnId, labels.newCardTitle)
        )
      }
      consumerOnCardAdd?.(columnId)
    },
    [consumerOnCardAdd, enforceWipLimit, labels.newCardTitle, setCurrentColumns]
  )

  const handleColumnAdd = useCallback(() => {
    if (onColumnAdd == null) {
      setCurrentColumns(appendDefaultTaskBoardColumn(columnsRef.current, labels.newColumnTitle))
    }
    onColumnAdd?.()
  }, [onColumnAdd, labels.newColumnTitle, setCurrentColumns])

  const handleToggleSwimlane = useCallback(
    (laneId: string | number, collapsed: boolean) => {
      onSwimlaneCollapse?.(laneId, collapsed)
      setCollapsedOverride((prev) => ({ ...prev, [treeKeyId(laneId)]: collapsed }))
    },
    [onSwimlaneCollapse]
  )

  const [dragSnap, setDragSnap] = useState<TaskBoardDragSnapshot>(createDefaultDragSnapshot)
  const [rovingCardIds, setRovingCardIds] = useState<ReadonlyMap<string, string | number>>(
    () => new Map()
  )
  const boardRef = useRef<HTMLDivElement>(null)
  const columnRovingKey = (id: string | number) => `${typeof id}:${String(id)}`

  const beforeCardMoveRef = useRef(beforeCardMove)
  beforeCardMoveRef.current = beforeCardMove
  const beforeColumnMoveRef = useRef(beforeColumnMove)
  beforeColumnMoveRef.current = beforeColumnMove
  const onCardMoveRef = useRef(onCardMove)
  onCardMoveRef.current = onCardMove
  const onColumnMoveRef = useRef(onColumnMove)
  onColumnMoveRef.current = onColumnMove
  const enforceWipLimitRef = useRef(enforceWipLimit)
  enforceWipLimitRef.current = enforceWipLimit

  const applyCardMove = useCallback(
    async (
      cardId: string | number,
      fromColumnId: string | number,
      toColumnId: string | number,
      toIdx: number
    ) => {
      const sourceColumns = columnsRef.current
      const result = moveCard(sourceColumns, cardId, fromColumnId, toColumnId, toIdx, {
        enforceWipLimit: enforceWipLimitRef.current
      })
      if (!result) return

      const beforeMove = beforeCardMoveRef.current
      if (beforeMove) {
        const isCurrent = createTaskBoardMoveGuard(sourceColumns, result.event)
        const ok = await beforeMove(result.event)
        if (!ok || !mountedRef.current || !isCurrent(columnsRef.current)) return
      }

      setCurrentColumns(result.columns)
      onCardMoveRef.current?.(result.event)
    },
    [setCurrentColumns]
  )

  const applyColumnMove = useCallback(
    async (fromIdx: number, toIdx: number) => {
      const sourceColumns = columnsRef.current
      const result = reorderColumns(sourceColumns, fromIdx, toIdx)
      if (!result) return

      const beforeMove = beforeColumnMoveRef.current
      if (beforeMove) {
        const isCurrent = createTaskBoardMoveGuard(sourceColumns)
        const ok = await beforeMove(result.event)
        if (!ok || !mountedRef.current || !isCurrent(columnsRef.current)) return
      }

      setCurrentColumns(result.columns)
      onColumnMoveRef.current?.(result.event)
    },
    [setCurrentColumns]
  )

  const applyCardMoveRef = useRef(applyCardMove)
  applyCardMoveRef.current = applyCardMove
  const applyColumnMoveRef = useRef(applyColumnMove)
  applyColumnMoveRef.current = applyColumnMove

  const dragCtrlRef = useRef<TaskBoardDragController | null>(null)
  if (!dragCtrlRef.current) {
    dragCtrlRef.current = createTaskBoardDragController(
      {
        onStateChange: setDragSnap,
        applyCardMove: (...args) => applyCardMoveRef.current(...args),
        applyColumnMove: (...args) => applyColumnMoveRef.current(...args),
        getBoardEl: () => boardRef.current,
        getView: () => viewRef.current,
        getSourceColumns: () => columnsRef.current,
        getDir: () => dirRef.current
      },
      { draggable, columnDraggable }
    )
  }
  const dragCtrl = dragCtrlRef.current

  useEffect(() => {
    dragCtrl.setOptions({ draggable, columnDraggable })
  }, [draggable, columnDraggable, dragCtrl])

  useEffect(() => {
    mountedRef.current = true
    dragCtrl.init()
    return () => {
      mountedRef.current = false
      dragCtrl.dispose()
    }
  }, [dragCtrl])

  const wrapperClasses = useMemo(() => classNames(taskBoardBaseClasses, className), [className])

  const dragType = dragSnap.drag?.type ?? null
  const dragStateId = (dragSnap.drag?.type === 'card' ? dragSnap.drag.id : null) as
    string | number | null
  const kbDragStateId = (dragSnap.kbDrag?.type === 'card' ? dragSnap.kbDrag.id : null) as
    string | number | null
  const kbGrabbing = dragSnap.kbDrag?.type === 'card'
  const liveMessage = describeTaskBoardGrabAnnouncement(
    dragSnap,
    view,
    labels.grabAnnouncementText,
    labels.columnGrabAnnouncementText
  )
  const ariaLabel =
    typeof rest['aria-label'] === 'string' && rest['aria-label'].trim()
      ? rest['aria-label']
      : resolveLocaleText(labels.boardAriaLabel)

  return (
    <div
      {...rest}
      ref={boardRef}
      className={wrapperClasses}
      style={style}
      role={rest.role ?? 'region'}
      aria-label={ariaLabel}
      data-tiger-task-board="">
      <div className="sr-only" aria-live="assertive">
        {liveMessage}
      </div>
      {view.columns.map((viewColumn) => {
        const col = viewColumn.source
        const isDropTarget =
          (dragSnap.drag?.type === 'card' || kbGrabbing) && dragSnap.dropTargetColumnId === col.id
        const isColDragging =
          (dragSnap.drag?.type === 'column' && dragSnap.drag.id === col.id) ||
          (dragSnap.kbDrag?.type === 'column' && dragSnap.kbDrag.id === col.id)
        const atWip =
          enforceWipLimit &&
          col.wipLimit != null &&
          col.wipLimit > 0 &&
          col.cards.length >= col.wipLimit

        return (
          <ColumnItem
            key={treeKeyId(col.id)}
            viewColumn={viewColumn}
            isDropTarget={Boolean(isDropTarget)}
            isColDragging={isColDragging}
            dropIdx={isDropTarget ? dragSnap.dropIndex : -1}
            draggable={draggable}
            columnDraggable={columnDraggable}
            labels={labels}
            hasFilterText={hasFilterText}
            renderCardProp={renderCardProp}
            renderColumnHeader={renderColumnHeader}
            renderColumnFooter={renderColumnFooter}
            renderEmptyColumn={renderEmptyColumn}
            onCardAdd={showAddCard ? handleCardAdd : undefined}
            addDisabled={Boolean(atWip)}
            dragType={dragType}
            dragCtrl={dragCtrl}
            dragStateId={dragStateId}
            kbDragStateId={kbDragStateId}
            showCardCount={showCardCount}
            rovingId={rovingCardIds.get(columnRovingKey(col.id)) ?? null}
            onRovingChange={(cardId) => {
              setRovingCardIds((prev) => {
                const next = new Map(prev)
                next.set(columnRovingKey(col.id), cardId)
                return next
              })
            }}
            onToggleSwimlane={handleToggleSwimlane}
          />
        )
      })}
      {allowAddColumn && (
        <button type="button" className={kanbanAddColumnClasses} onClick={handleColumnAdd}>
          + {resolveLocaleText(labels.addColumnText)}
        </button>
      )}
    </div>
  )
}

export default TaskBoard
