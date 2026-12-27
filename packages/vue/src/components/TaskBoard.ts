import {
  defineComponent,
  computed,
  ref,
  watch,
  h,
  isVNode,
  PropType,
  type VNode,
  onMounted,
  onBeforeUnmount,
  getCurrentInstance
} from 'vue'
import {
  classNames,
  coerceClassValue,
  mergeStyleValues,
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
  type TaskBoardColumn,
  type TaskBoardCard,
  type TaskBoardSwimlane,
  type TaskBoardCardMoveEvent,
  type TaskBoardColumnMoveEvent,
  type TaskBoardMoveValidator,
  type TigerLocale,
  type TigerLocaleTaskBoard,
  type TaskBoardDragSnapshot
} from '@expcat/tigercat-core'
import { createTaskBoardMoveGuard } from '../../../core/src/internal/task-board-move'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'
import { hasEmitHandler } from '../utils/emit-with-return'

export interface VueTaskBoardProps {
  columns?: TaskBoardColumn[]
  defaultColumns?: TaskBoardColumn[]
  draggable?: boolean
  columnDraggable?: boolean
  enforceWipLimit?: boolean
  beforeCardMove?: TaskBoardMoveValidator<TaskBoardCardMoveEvent>
  beforeColumnMove?: TaskBoardMoveValidator<TaskBoardColumnMoveEvent>
  onCardAdd?: (columnId: string | number) => void
  onColumnAdd?: () => void
  filterText?: string
  hiddenColumns?: (string | number)[]
  showCardCount?: boolean
  allowAddCard?: boolean
  allowAddColumn?: boolean
  swimlanes?: TaskBoardSwimlane[]
  swimlaneField?: string
  onSwimlaneCollapse?: (laneId: string | number, collapsed: boolean) => void
  locale?: Partial<TigerLocale>
  labels?: Partial<TigerLocaleTaskBoard>
  className?: string
  style?: Record<string, string | number>
}

export const TaskBoard = defineComponent({
  name: 'TigerTaskBoard',
  inheritAttrs: false,
  props: {
    columns: {
      type: Array as PropType<TaskBoardColumn[]>,
      default: undefined
    },
    defaultColumns: {
      type: Array as PropType<TaskBoardColumn[]>,
      default: () => []
    },
    draggable: { type: Boolean, default: true },
    columnDraggable: { type: Boolean, default: true },
    enforceWipLimit: { type: Boolean, default: false },
    beforeCardMove: {
      type: Function as PropType<TaskBoardMoveValidator<TaskBoardCardMoveEvent>>,
      default: undefined
    },
    beforeColumnMove: {
      type: Function as PropType<TaskBoardMoveValidator<TaskBoardColumnMoveEvent>>,
      default: undefined
    },
    filterText: { type: String, default: '' },
    hiddenColumns: {
      type: Array as PropType<(string | number)[]>,
      default: () => []
    },
    showCardCount: { type: Boolean, default: false },
    allowAddCard: { type: Boolean, default: false },
    allowAddColumn: { type: Boolean, default: false },
    swimlanes: {
      type: Array as PropType<TaskBoardSwimlane[]>,
      default: undefined
    },
    swimlaneField: {
      type: String,
      default: undefined
    },
    locale: {
      type: Object as PropType<Partial<TigerLocale>>,
      default: undefined
    },
    labels: {
      type: Object as PropType<Partial<TigerLocaleTaskBoard>>,
      default: undefined
    },
    className: {
      type: String,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, string | number>>,
      default: undefined
    }
  },
  emits: [
    'card-move',
    'column-move',
    'card-add',
    'column-add',
    'update:columns',
    'swimlane-collapse'
  ],
  setup(props, { slots, attrs, emit }) {
    const instance = getCurrentInstance()
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getTaskBoardLabels(mergedLocale.value, props.labels))
    const dir = computed<'ltr' | 'rtl'>(() => (config.value.direction === 'rtl' ? 'rtl' : 'ltr'))

    const innerColumns = ref<TaskBoardColumn[]>(
      props.columns !== undefined ? props.columns : (props.defaultColumns ?? [])
    )

    watch(
      () => props.columns,
      (value) => {
        if (value !== undefined) innerColumns.value = value
      }
    )

    const currentColumns = computed(() =>
      props.columns !== undefined ? props.columns : innerColumns.value
    )

    const collapsedOverride = ref<Record<string, boolean>>({})

    const hasFilterText = computed(() => Boolean((props.filterText || '').trim()))

    const view = computed(() =>
      resolveTaskBoardView({
        columns: currentColumns.value,
        filterText: props.filterText,
        hiddenColumns: props.hiddenColumns,
        swimlanes: props.swimlanes,
        swimlaneField: props.swimlaneField,
        unassignedLabel: labels.value.unassignedSwimlaneText,
        collapsedLaneState: collapsedOverride.value
      })
    )

    const updateColumns = (next: TaskBoardColumn[]) => {
      innerColumns.value = next
      emit('update:columns', next)
    }

    const hasListener = (eventName: string): boolean => hasEmitHandler(instance, eventName)

    const addCardToColumn = (columnId: string | number) => {
      const handled = hasListener('card-add')
      emit('card-add', columnId)
      if (!handled) {
        const col = currentColumns.value.find((item) => item.id === columnId)
        if (
          props.enforceWipLimit &&
          col &&
          col.wipLimit != null &&
          col.wipLimit > 0 &&
          col.cards.length >= col.wipLimit
        ) {
          return
        }
        updateColumns(
          appendDefaultTaskBoardCard(currentColumns.value, columnId, labels.value.newCardTitle)
        )
      }
    }

    const addColumn = () => {
      const handled = hasListener('column-add')
      emit('column-add')
      if (!handled) {
        updateColumns(
          appendDefaultTaskBoardColumn(currentColumns.value, labels.value.newColumnTitle)
        )
      }
    }

    const toggleSwimlane = (laneId: string | number, collapsed: boolean) => {
      emit('swimlane-collapse', laneId, collapsed)
      collapsedOverride.value = { ...collapsedOverride.value, [treeKeyId(laneId)]: collapsed }
    }

    const dragSnap = ref<TaskBoardDragSnapshot>(createDefaultDragSnapshot())
    const boardRef = ref<HTMLElement | null>(null)
    const rovingCardIds = ref(new Map<string, string | number>())
    const columnRovingKey = (id: string | number) => `${typeof id}:${String(id)}`
    let unmounted = false

    const applyCardMove = async (
      cardId: string | number,
      fromColumnId: string | number,
      toColumnId: string | number,
      toIdx: number
    ) => {
      const sourceColumns = currentColumns.value
      const result = moveCard(sourceColumns, cardId, fromColumnId, toColumnId, toIdx, {
        enforceWipLimit: props.enforceWipLimit
      })
      if (!result) return

      const beforeMove = props.beforeCardMove
      if (beforeMove) {
        const isCurrent = createTaskBoardMoveGuard(sourceColumns, result.event)
        const ok = await beforeMove(result.event)
        if (!ok || unmounted || !isCurrent(currentColumns.value)) return
      }

      updateColumns(result.columns)
      emit('card-move', result.event)
    }

    const applyColumnMove = async (fromIdx: number, toIdx: number) => {
      const sourceColumns = currentColumns.value
      const result = reorderColumns(sourceColumns, fromIdx, toIdx)
      if (!result) return

      const beforeMove = props.beforeColumnMove
      if (beforeMove) {
        const isCurrent = createTaskBoardMoveGuard(sourceColumns)
        const ok = await beforeMove(result.event)
        if (!ok || unmounted || !isCurrent(currentColumns.value)) return
      }

      updateColumns(result.columns)
      emit('column-move', result.event)
    }

    const dragCtrl = createTaskBoardDragController(
      {
        onStateChange: (s) => {
          dragSnap.value = s
        },
        applyCardMove,
        applyColumnMove,
        getBoardEl: () => boardRef.value,
        getView: () => view.value,
        getSourceColumns: () => currentColumns.value,
        getDir: () => dir.value
      },
      { draggable: props.draggable, columnDraggable: props.columnDraggable }
    )

    watch(
      () => [props.draggable, props.columnDraggable] as const,
      () =>
        dragCtrl.setOptions({ draggable: props.draggable, columnDraggable: props.columnDraggable })
    )

    onMounted(() => {
      dragCtrl.init()
    })
    onBeforeUnmount(() => {
      unmounted = true
      dragCtrl.dispose()
    })

    const wrapperClasses = computed(() =>
      classNames(
        taskBoardBaseClasses,
        props.className,
        coerceClassValue((attrs as Record<string, unknown>).class)
      )
    )

    const wrapperStyle = computed(() =>
      mergeStyleValues((attrs as Record<string, unknown>).style, props.style)
    )

    const renderCard = (
      card: TaskBoardCard,
      column: TaskBoardColumn,
      visibleCards: readonly TaskBoardCard[],
      tabIndex: 0 | -1
    ) => {
      const isDragging = dragSnap.value.drag?.type === 'card' && dragSnap.value.drag.id === card.id
      const isKbGrabbed =
        dragSnap.value.kbDrag?.type === 'card' && dragSnap.value.kbDrag.id === card.id
      const cardClasses = classNames(
        taskBoardCardClasses,
        isDragging && taskBoardCardDraggingClasses,
        hasFilterText.value && kanbanFilterHighlightClasses,
        isKbGrabbed &&
          'ring-2 ring-[var(--tiger-primary)] ring-offset-2 shadow-[0_0_12px_rgba(37,99,235,0.25)]'
      )

      const cardAttrs = {
        key: treeKeyId(card.id),
        class: cardClasses,
        draggable: props.draggable,
        tabindex: tabIndex,
        role: 'listitem',
        title: labels.value.dragHintText,
        'data-tiger-taskboard-card': '',
        'data-tiger-taskboard-card-id': String(card.id),
        'data-tiger-taskboard-card-key': treeKeyId(card.id),
        onDragstart: (e: DragEvent) => {
          if (e.dataTransfer) dragCtrl.cardDragStart(e.dataTransfer, card, column)
        },
        onDragend: () => dragCtrl.dragEnd(),
        onTouchstart: (e: TouchEvent) =>
          dragCtrl.cardTouchStart(e, e.currentTarget as HTMLElement, card, column),
        onTouchmove: (e: TouchEvent) => dragCtrl.cardTouchMove(e),
        onTouchend: () => dragCtrl.cardTouchEnd(),
        onKeydown: (e: KeyboardEvent) => {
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
          const nextMap = new Map(rovingCardIds.value)
          nextMap.set(columnRovingKey(column.id), nextId)
          rovingCardIds.value = nextMap
          e.preventDefault()
          const nextKey = treeKeyId(nextId)
          const currentEl = e.currentTarget as HTMLElement | null
          const list =
            currentEl?.closest('[data-tiger-taskboard-column-body]') ??
            currentEl?.closest('[role="list"]')
          queueMicrotask(() => {
            const target = Array.from(
              list?.querySelectorAll<HTMLElement>('[data-tiger-taskboard-card]') ?? []
            ).find((el) => el.getAttribute('data-tiger-taskboard-card-key') === nextKey)
            target?.focus()
          })
        }
      }

      if (slots.card) {
        return h('div', cardAttrs, slots.card({ card, column, isDragging }))
      }

      return h('div', cardAttrs, [
        h('div', { class: 'font-medium text-sm text-[var(--tiger-text)]' }, card.title),
        card.description
          ? h(
              'div',
              {
                class: hasFilterText.value
                  ? 'mt-1 text-xs text-[var(--tiger-text)] line-clamp-2'
                  : 'mt-1 text-xs text-[var(--tiger-text-secondary)] line-clamp-2'
              },
              card.description
            )
          : null
      ])
    }

    const renderColumnNode = (viewColumn: (typeof view.value.columns)[number]) => {
      const column = viewColumn.source
      const rovingId = rovingCardIds.value.get(columnRovingKey(column.id))
      const rovingActive =
        rovingId == null ? undefined : viewColumn.visibleCards.find((card) => card.id === rovingId)
      const dockId = rovingActive?.id ?? viewColumn.visibleCards[0]?.id
      const kbGrabbing = dragSnap.value.kbDrag?.type === 'card'
      const isDropTarget =
        (dragSnap.value.drag?.type === 'card' || kbGrabbing) &&
        dragSnap.value.dropTargetColumnId === column.id
      const isColDragging =
        (dragSnap.value.drag?.type === 'column' && dragSnap.value.drag.id === column.id) ||
        (dragSnap.value.kbDrag?.type === 'column' && dragSnap.value.kbDrag.id === column.id)
      const dropIdx = isDropTarget ? dragSnap.value.dropIndex : -1
      const wipOver = isWipExceeded(column)
      const cardCount = getColumnCardCount(column)
      const countLabel = cardCount.limit
        ? `${cardCount.count}/${cardCount.limit}`
        : `${cardCount.count}`
      const wipTitle =
        column.wipLimit != null
          ? resolveLocaleText(labels.value.wipLimitText.replace('{limit}', String(column.wipLimit)))
          : undefined

      const colClasses = classNames(
        taskBoardColumnClasses,
        isDropTarget && taskBoardColumnDropTargetClasses,
        isColDragging && taskBoardColumnDraggingClasses
      )

      const headerContent = slots['column-header']
        ? slots['column-header']({ column })
        : [
            h('span', { class: wipOver ? taskBoardWipExceededClasses : undefined }, [
              column.title,
              !props.showCardCount && cardCount.limit != null
                ? h(
                    'span',
                    {
                      class: classNames(
                        'ms-2 text-xs font-normal [transition:var(--tiger-transition-quick)] px-1.5 py-0.5 rounded',
                        wipOver
                          ? 'bg-red-50 dark:bg-red-950/30 text-[var(--tiger-error)] font-semibold border border-red-200/30 dark:border-red-900/30 shadow-xs'
                          : 'opacity-70 bg-[var(--tiger-border)]/20 text-[var(--tiger-text-secondary)]'
                      ),
                      title: wipTitle
                    },
                    `(${countLabel})`
                  )
                : null
            ]),
            props.showCardCount
              ? h(
                  'span',
                  {
                    class: classNames(
                      kanbanCardCountClasses,
                      wipOver &&
                        `${taskBoardWipExceededClasses} bg-red-50 dark:bg-red-950/30 border border-red-200/50 dark:border-red-900/30 font-semibold shadow-xs`
                    ),
                    title: wipTitle
                  },
                  countLabel
                )
              : null,
            column.description
              ? h(
                  'span',
                  {
                    class:
                      'text-xs font-normal text-[var(--tiger-text-secondary)] truncate max-w-[120px]'
                  },
                  column.description
                )
              : null
          ]

      const header = h(
        'div',
        {
          class: taskBoardColumnHeaderClasses,
          draggable: props.columnDraggable,
          role: props.columnDraggable ? 'button' : undefined,
          tabindex: props.columnDraggable ? 0 : undefined,
          onDragstart: (e: DragEvent) => {
            if (e.dataTransfer) dragCtrl.columnDragStart(e.dataTransfer, column)
          },
          onDragend: () => dragCtrl.dragEnd(),
          onTouchstart: (e: TouchEvent) =>
            dragCtrl.columnTouchStart(e, e.currentTarget as HTMLElement, column),
          onTouchmove: (e: TouchEvent) => dragCtrl.columnTouchMove(e),
          onTouchend: () => dragCtrl.columnTouchEnd(),
          onKeydown: (e: KeyboardEvent) => {
            if (isTaskBoardNestedControl(e.target, e.currentTarget)) return
            if (!dragCtrl.columnKeyDown(e.key, column)) return
            e.preventDefault()
            if (e.key === 'Escape') e.stopPropagation()
          },
          ...styleProp(props.columnDraggable ? 'cursor: grab' : undefined)
        },
        headerContent
      )

      const renderCardNode = (card: TaskBoardCard, visibleIndex: number) => {
        const nodes = []
        if (isDropTarget && dropIdx === visibleIndex) {
          nodes.push(
            h('div', { key: `drop-${visibleIndex}`, class: taskBoardDropIndicatorClasses })
          )
        }
        nodes.push(
          renderCard(
            card,
            column,
            viewColumn.visibleCards,
            props.draggable && card.id === dockId ? 0 : -1
          )
        )
        return nodes
      }

      let cards
      let hasSwimlanes = false
      if (viewColumn.groups && viewColumn.groups.length > 0) {
        hasSwimlanes = true
        let offset = 0
        cards = viewColumn.groups.map((group) => {
          const prefix = offset
          if (!group.swimlane.collapsed) offset += group.cards.length
          return h(
            'div',
            {
              key: treeKeyId(group.swimlane.id),
              class: kanbanSwimlaneClasses,
              'data-tiger-kanban-swimlane': '',
              'data-tiger-kanban-swimlane-id': String(group.swimlane.id)
            },
            [
              h(
                'button',
                {
                  type: 'button',
                  class: kanbanSwimlaneHeaderClasses,
                  'aria-expanded': !group.swimlane.collapsed,
                  onClick: () => toggleSwimlane(group.swimlane.id, !group.swimlane.collapsed)
                },
                [
                  group.swimlane.color
                    ? h('span', {
                        class: kanbanSwimlaneDotClasses,
                        style: { backgroundColor: group.swimlane.color }
                      })
                    : null,
                  h('span', null, group.swimlane.label),
                  h(
                    'span',
                    { class: 'ms-auto text-xs text-[var(--tiger-text-secondary)]' },
                    String(group.cards.length)
                  )
                ]
              ),
              group.swimlane.collapsed
                ? null
                : group.cards.length > 0
                  ? h(
                      'div',
                      { role: 'list' },
                      group.cards.flatMap((card, i) => renderCardNode(card, prefix + i))
                    )
                  : null
            ]
          )
        })
        if (isDropTarget && dropIdx >= viewColumn.visibleCards.length) {
          cards = cards.concat([
            h('div', { key: 'drop-end', class: taskBoardDropIndicatorClasses })
          ])
        }
      } else if (viewColumn.visibleCards.length > 0) {
        cards = viewColumn.visibleCards.flatMap((card, i) => renderCardNode(card, i))
        if (isDropTarget && dropIdx >= viewColumn.visibleCards.length) {
          cards = cards.concat([
            h('div', { key: 'drop-end', class: taskBoardDropIndicatorClasses })
          ])
        }
      } else if (isDropTarget) {
        cards = [h('div', { key: 'drop-empty', class: taskBoardDropIndicatorClasses })]
      } else if (slots['empty-column']) {
        const slotNodes = slots['empty-column']({ column })
        const onlyNode = slotNodes.length === 1 ? slotNodes[0] : undefined
        cards =
          isVNode(onlyNode) &&
          (onlyNode.props as Record<string, unknown> | null)?.role === 'listitem'
            ? slotNodes
            : [h('div', { role: 'listitem' }, slotNodes)]
      } else {
        cards = [
          h(
            'div',
            { role: 'listitem', class: taskBoardEmptyClasses },
            resolveLocaleText(labels.value.emptyColumnText)
          )
        ]
      }

      const body = h(
        'div',
        {
          class: taskBoardColumnBodyClasses,
          role: hasSwimlanes ? 'group' : 'list',
          'aria-label': column.title,
          tabindex: viewColumn.visibleCards.length === 0 ? 0 : undefined,
          'data-tiger-taskboard-column-body': '',
          onDragover: (e: DragEvent) => {
            e.preventDefault()
            dragCtrl.cardDragOver(e.clientY, e.currentTarget as HTMLElement, column)
          },
          onDrop: (e: DragEvent) => {
            e.preventDefault()
            if (e.dataTransfer) dragCtrl.cardDrop(e.dataTransfer, column)
          },
          onDragleave: (e: DragEvent) =>
            dragCtrl.dragLeave(e.currentTarget as HTMLElement, e.relatedTarget as Element | null),
          onKeydown: (e: KeyboardEvent) => {
            if (e.target !== e.currentTarget) return
            if (dragCtrl.columnBodyKeyDown(e.key, column)) e.preventDefault()
          }
        },
        cards
      )

      const showAddCard = props.allowAddCard || hasListener('card-add')
      const atWip =
        props.enforceWipLimit &&
        column.wipLimit != null &&
        column.wipLimit > 0 &&
        column.cards.length >= column.wipLimit
      const footer = slots['column-footer']
        ? slots['column-footer']({ column })
        : showAddCard
          ? h(
              'button',
              {
                type: 'button',
                class: classNames('border-t border-[var(--tiger-border)]', taskBoardAddCardClasses),
                disabled: atWip,
                onClick: () => addCardToColumn(column.id)
              },
              [h('span', null, '+'), h('span', null, resolveLocaleText(labels.value.addCardText))]
            )
          : null

      return h(
        'div',
        {
          key: treeKeyId(column.id),
          class: colClasses,
          onVnodeMounted: (vnode: VNode) =>
            bindTaskBoardColumnId(vnode.el as Element | null, column.id),
          onVnodeUpdated: (vnode: VNode) =>
            bindTaskBoardColumnId(vnode.el as Element | null, column.id),
          'data-tiger-taskboard-column': '',
          'data-tiger-taskboard-column-id': String(column.id),
          onDragover:
            dragSnap.value.drag?.type === 'column'
              ? (e: DragEvent) => {
                  e.preventDefault()
                  dragCtrl.columnDragOver()
                }
              : undefined,
          onDrop:
            dragSnap.value.drag?.type === 'column'
              ? (e: DragEvent) => {
                  e.preventDefault()
                  if (e.dataTransfer) dragCtrl.columnDrop(e.dataTransfer, e.clientX)
                }
              : undefined
        },
        [header, body, footer]
      )
    }

    return () => {
      const children = view.value.columns.map((col) => renderColumnNode(col))

      if (props.allowAddColumn) {
        children.push(
          h(
            'button',
            {
              key: '__add-column',
              type: 'button',
              class: kanbanAddColumnClasses,
              onClick: () => addColumn()
            },
            '+ ' + resolveLocaleText(labels.value.addColumnText)
          )
        )
      }

      const liveMessage = describeTaskBoardGrabAnnouncement(
        dragSnap.value,
        view.value,
        labels.value.grabAnnouncementText,
        labels.value.columnGrabAnnouncementText
      )
      const ariaLabel =
        typeof attrs['aria-label'] === 'string' && attrs['aria-label'].trim()
          ? attrs['aria-label']
          : resolveLocaleText(labels.value.boardAriaLabel)

      return h(
        'div',
        {
          ...attrs,
          ref: boardRef,
          class: wrapperClasses.value,
          ...styleProp(wrapperStyle.value),
          role: attrs.role ?? 'region',
          'aria-label': ariaLabel,
          'data-tiger-task-board': ''
        },
        [h('div', { class: 'sr-only', 'aria-live': 'assertive' }, liveMessage), ...children]
      )
    }
  }
})

export default TaskBoard
