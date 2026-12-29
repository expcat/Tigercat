import {
  computed,
  defineComponent,
  h,
  onBeforeUnmount,
  PropType,
  ref,
  shallowRef,
  useId,
  watch
} from 'vue'
import {
  classNames,
  chartMarkTabIndex,
  nextChartRovingIndex,
  isChartNavigationKey,
  coerceClassValue,
  clampGanttDragDeltaX,
  computeGanttLayout,
  ganttDependencyAnchors,
  ganttRowWindow,
  ganttVisibleWindow,
  isGanttMilestone,
  ganttAxisTextClasses,
  ganttDateValuesEqual,
  normalizeGanttDate,
  ganttDependencyClasses,
  ganttLabelClasses,
  ganttProgressClasses,
  ganttRowClasses,
  ganttTodayLineClasses,
  getCartesianChartShellClasses,
  getChartLabels,
  mergeTigerLocale,
  normalizeChartPadding,
  getGanttTaskAriaLabel,
  getGanttTaskClasses,
  isBrowser,
  moveGanttTaskByPx,
  readPageWritingDirection,
  resolveCallerInstant,
  resolveChartWritingDirection,
  type ChartPadding,
  type GanttDateValue,
  type GanttLayoutTask,
  type GanttProps as CoreGanttProps,
  type GanttScale,
  type GanttTask,
  type TigerLocale,
  type TigerLocaleChart
} from '@expcat/tigercat-core'
import { ChartCanvas } from './ChartCanvas'
import { useResponsiveChartSize } from '../composables/useResponsiveChartSize'
import { renderGanttBind } from './w9-chart-bind'
import { useTigerConfig } from './tiger-config'

const GANTT_BAR_CLICK_PX = 4

interface GanttBarDragSession {
  pointerId: number
  startClientX: number
  scale: number
  task: GanttLayoutTask
  sourceTask: GanttTask
  sourceStartMs: number
  sourceEndMs: number
  barX: number
  barWidth: number
  taskLabelWidth: number
  layoutWidth: number
  minMs: number
  maxMs: number
  timelineWidth: number
  deltaX: number
  captureTarget: Element | null
  moveEvents: WeakSet<PointerEvent>
}

export interface VueGanttProps extends CoreGanttProps {
  padding?: ChartPadding
  onTaskClick?: (task: GanttTask) => void
  onTaskChange?: (task: GanttTask) => void
}

export type GanttProps = VueGanttProps

export const Gantt = defineComponent({
  name: 'TigerGantt',
  inheritAttrs: false,
  props: {
    data: { type: Array as PropType<GanttTask[]>, required: true },
    width: { type: Number, default: 760 },
    height: { type: Number, default: 360 },
    padding: { type: [Number, Object] as PropType<ChartPadding>, default: 24 },
    responsive: { type: Boolean, default: false },
    scale: { type: String as PropType<GanttScale>, default: 'week' },
    rowHeight: { type: Number, default: 40 },
    barHeight: { type: Number, default: 18 },
    taskLabelWidth: { type: Number, default: 140 },
    timelineHeight: { type: Number, default: 36 },
    minDate: { type: [String, Number, Date] as PropType<GanttDateValue> },
    maxDate: { type: [String, Number, Date] as PropType<GanttDateValue> },
    minBarWidth: { type: Number, default: 6 },
    showToday: { type: Boolean, default: false },
    now: {
      type: [Date, Number, String] as PropType<Date | number | string | null>,
      default: undefined
    },
    showProgress: { type: Boolean, default: true },
    showDependencies: { type: Boolean, default: true },
    hoverable: { type: Boolean, default: false },
    selectable: { type: Boolean, default: false },
    selectedId: {
      type: [String, Number, null] as PropType<string | number | null>,
      default: undefined
    },
    activeOpacity: { type: Number, default: 1 },
    inactiveOpacity: { type: Number, default: 0.25 },
    draggable: { type: Boolean, default: false },
    dateFormatter: {
      type: Function as PropType<(date: Date, scale: GanttScale) => string>
    },
    weekStartsOn: { type: Number as PropType<0 | 1 | 2 | 3 | 4 | 5 | 6> },
    colors: { type: Array as PropType<string[]> },
    title: { type: String },
    desc: { type: String },
    ariaLabel: { type: String },
    locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined },
    labels: { type: Object as PropType<Partial<TigerLocaleChart>>, default: undefined },
    className: { type: String },
    bind: {
      type: Object as PropType<{
        tasks?: { id: string; start: number; end: number }[]
        dependency?: 'FS' | 'SS' | 'FF' | 'SF'
        source?: { x: number; width: number }
        target?: { x: number; width: number }
        window?: { start: number; end: number }
        rowHeight?: number
        viewportHeight?: number
      }>,
      default: undefined
    },
    onTaskClick: { type: Function as PropType<(task: GanttTask) => void> },
    onTaskChange: { type: Function as PropType<(task: GanttTask) => void> }
  },
  emits: ['update:selectedId', 'task-click', 'task-hover', 'task-change', 'update:data'],
  setup(props, { emit, attrs }) {
    const labelClipId = useId()
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getChartLabels(mergedLocale.value, props.labels))
    const direction = computed(() => {
      const attrDir = typeof attrs.dir === 'string' ? attrs.dir : undefined
      return resolveChartWritingDirection(
        attrDir || config.value.direction || mergedLocale.value?.direction,
        readPageWritingDirection()
      )
    })
    const innerSelectedId = ref<string | number | null>(null)
    const hoveredId = ref<string | number | null>(null)
    const focusedIndex = ref(0)
    // shallowRef keeps sourceTask identity comparable to plain (non-reactive)
    // props items; a deep ref would wrap them in reactive proxies.
    const dragSession = shallowRef<GanttBarDragSession | null>(null)
    const dragPreview = ref<{ id: string | number; deltaX: number } | null>(null)
    let documentPointerListening = false
    let suppressClick = false
    const resolvedSelectedId = computed(() =>
      props.selectedId === undefined ? innerSelectedId.value : props.selectedId
    )
    const canDrag = computed(() => props.draggable)
    const resolvedPadding = computed(() => normalizeChartPadding(props.padding))
    const { innerRect, onResolvedSizeChange } = useResponsiveChartSize(
      () => props.width,
      () => props.height,
      () => props.padding,
      () => props.responsive
    )
    const layoutInputWidth = computed(() =>
      props.responsive
        ? innerRect.value.width
        : Math.max(0, props.width - resolvedPadding.value.left - resolvedPadding.value.right)
    )
    const layout = computed(() =>
      computeGanttLayout(props.data, {
        width: layoutInputWidth.value,
        rowHeight: props.rowHeight,
        barHeight: props.barHeight,
        taskLabelWidth: props.taskLabelWidth,
        timelineHeight: props.timelineHeight,
        minDate: props.minDate,
        maxDate: props.maxDate,
        minBarWidth: props.minBarWidth,
        scale: props.scale,
        colors: props.colors,
        today: props.showToday ? (resolveCallerInstant(props.now) ?? undefined) : undefined,
        dateFormatter: props.dateFormatter,
        weekStartsOn: props.weekStartsOn,
        direction: direction.value
      })
    )
    const plotWidth = computed(() =>
      Math.max(
        props.width,
        layout.value.width + resolvedPadding.value.left + resolvedPadding.value.right
      )
    )
    const plotHeight = computed(() =>
      Math.max(
        props.height,
        layout.value.height + resolvedPadding.value.top + resolvedPadding.value.bottom
      )
    )
    const activeId = computed(() => resolvedSelectedId.value ?? hoveredId.value)
    const enabledTaskIndexes = computed(() =>
      layout.value.tasks.filter((task) => !task.task.disabled).map((task) => task.index)
    )
    const resolvedFocusedIndex = computed(() =>
      enabledTaskIndexes.value.includes(focusedIndex.value)
        ? focusedIndex.value
        : (enabledTaskIndexes.value[0] ?? null)
    )

    const selectTask = (task: GanttLayoutTask) => {
      if (task.task.disabled) return
      if (props.selectable) {
        const nextId = resolvedSelectedId.value === task.id ? null : task.id
        if (props.selectedId === undefined) innerSelectedId.value = nextId
        emit('update:selectedId', nextId)
      }
      emit('task-click', task.task)
    }

    const setHoveredTask = (task: GanttLayoutTask | null) => {
      if (!props.hoverable) return
      hoveredId.value = task?.id ?? null
      emit('task-hover', task?.task ?? null)
    }

    const getTaskOpacity = (task: GanttLayoutTask) => {
      if (activeId.value === null) return props.activeOpacity
      return activeId.value === task.id ? props.activeOpacity : props.inactiveOpacity
    }

    const pointerScale = (event: PointerEvent): number => {
      const target = event.currentTarget
      const svg =
        target instanceof SVGElement
          ? (target.ownerSVGElement ?? target.closest('svg'))
          : target instanceof Element
            ? target.closest('svg')
            : null
      const clientWidth = svg?.clientWidth ?? 0
      if (!(clientWidth > 0)) return 1
      const viewBoxWidth = svg?.viewBox?.baseVal?.width
      const resolvedViewBox =
        typeof viewBoxWidth === 'number' && viewBoxWidth > 0 ? viewBoxWidth : props.width
      return resolvedViewBox / clientWidth
    }

    const captureBarPointer = (target: EventTarget | null, pointerId: number) => {
      if (!(target instanceof Element) || typeof target.setPointerCapture !== 'function') return
      try {
        target.setPointerCapture(pointerId)
      } catch {
        // happy-dom / detached node
      }
    }

    const releaseBarPointer = (target: Element | null, pointerId: number) => {
      if (!target || typeof target.releasePointerCapture !== 'function') return
      try {
        target.releasePointerCapture(pointerId)
      } catch {
        // already released / happy-dom
      }
    }

    // A session goes stale when dragging is turned off or the source task
    // was replaced, removed, disabled, or had its dates rewritten mid-drag;
    // never let it overwrite current data with the old snapshot.
    const isBarDragStale = (session: GanttBarDragSession): boolean => {
      const currentTask = props.data.find((item) => item.id === session.sourceTask.id)
      return (
        !canDrag.value ||
        !currentTask ||
        currentTask !== session.sourceTask ||
        currentTask.disabled === true ||
        normalizeGanttDate(currentTask.start) !== session.sourceStartMs ||
        normalizeGanttDate(currentTask.end) !== session.sourceEndMs
      )
    }

    const cancelBarDrag = (session: GanttBarDragSession) => {
      dragSession.value = null
      dragPreview.value = null
      detachDocumentPointerListeners()
      releaseBarPointer(session.captureTarget, session.pointerId)
    }

    const moveBarDrag = (event: PointerEvent) => {
      const session = dragSession.value
      if (!session || event.pointerId !== session.pointerId) return
      if (event.type === 'pointermove') {
        if (session.moveEvents.has(event)) return
        session.moveEvents.add(event)
      }
      // Mutations without reactive notification (e.g. an in-place Date
      // rewrite) surface here at the latest instead of committing later.
      if (isBarDragStale(session)) {
        cancelBarDrag(session)
        return
      }
      const rawDelta = (event.clientX - session.startClientX) * session.scale
      const deltaX = clampGanttDragDeltaX(
        rawDelta,
        session.barX,
        session.barWidth,
        session.taskLabelWidth,
        session.layoutWidth,
        direction.value
      )
      session.deltaX = deltaX
      dragPreview.value = { id: session.task.id, deltaX }
    }

    const finishBarDrag = (event: PointerEvent) => {
      const session = dragSession.value
      if (!session || event.pointerId !== session.pointerId) return
      // pointercancel only discards the session; it never commits.
      if (event.type === 'pointercancel') {
        cancelBarDrag(session)
        return
      }
      moveBarDrag(event)
      // The move above cancels the session when it detects staleness.
      if (dragSession.value === null) return
      const deltaX = session.deltaX
      dragSession.value = null
      dragPreview.value = null
      detachDocumentPointerListeners()
      releaseBarPointer(session.captureTarget, session.pointerId)
      suppressClick = true

      if (Math.abs(deltaX) < GANTT_BAR_CLICK_PX) {
        selectTask(session.task)
        return
      }

      if (isBarDragStale(session)) return

      const nextTask = moveGanttTaskByPx(session.sourceTask, deltaX, {
        minMs: session.minMs,
        maxMs: session.maxMs,
        timelineWidth: session.timelineWidth
      })
      if (
        ganttDateValuesEqual(nextTask.start, session.sourceTask.start) &&
        ganttDateValuesEqual(nextTask.end, session.sourceTask.end)
      ) {
        selectTask(session.task)
        return
      }

      const nextData = props.data.map((item) => (item.id === nextTask.id ? nextTask : item))
      emit('task-change', nextTask)
      emit('update:data', nextData)
    }

    const handleDocumentPointerMove = (event: PointerEvent) => {
      moveBarDrag(event)
    }

    const handleDocumentPointerEnd = (event: PointerEvent) => {
      finishBarDrag(event)
    }

    const attachDocumentPointerListeners = () => {
      if (documentPointerListening || !isBrowser()) return
      document.addEventListener('pointermove', handleDocumentPointerMove)
      document.addEventListener('pointerup', handleDocumentPointerEnd)
      document.addEventListener('pointercancel', handleDocumentPointerEnd)
      documentPointerListening = true
    }

    const detachDocumentPointerListeners = () => {
      if (!documentPointerListening || !isBrowser()) return
      document.removeEventListener('pointermove', handleDocumentPointerMove)
      document.removeEventListener('pointerup', handleDocumentPointerEnd)
      document.removeEventListener('pointercancel', handleDocumentPointerEnd)
      documentPointerListening = false
    }

    const startBarDrag = (event: PointerEvent, task: GanttLayoutTask) => {
      if (!canDrag.value || task.task.disabled || dragSession.value) return
      if (event.button !== undefined && event.button !== 0) return
      event.preventDefault()
      const current = layout.value
      const captureTarget = event.currentTarget instanceof Element ? event.currentTarget : null
      dragSession.value = {
        pointerId: event.pointerId,
        startClientX: event.clientX,
        scale: pointerScale(event),
        task,
        sourceTask: task.task,
        // Immutable ms snapshots: an in-place Date mutation of the caller's
        // task object must still invalidate this session.
        sourceStartMs: normalizeGanttDate(task.task.start),
        sourceEndMs: normalizeGanttDate(task.task.end),
        barX: task.x,
        barWidth: task.width,
        taskLabelWidth: props.taskLabelWidth,
        layoutWidth: current.width,
        minMs: current.minMs,
        maxMs: current.maxMs,
        timelineWidth: current.timelineWidth,
        deltaX: 0,
        captureTarget,
        moveEvents: new WeakSet()
      }
      dragPreview.value = { id: task.id, deltaX: 0 }
      captureBarPointer(event.currentTarget, event.pointerId)
      attachDocumentPointerListeners()
    }

    const handleBarClick = (event: MouseEvent, task: GanttLayoutTask) => {
      if (suppressClick) {
        suppressClick = false
        event.preventDefault()
        event.stopPropagation()
        return
      }
      selectTask(task)
    }

    // Cancel the active session as soon as tracked state makes it stale:
    // draggable toggled off, or the source task replaced/removed/disabled/
    // rewritten through reactive data. The getter tracks exactly the inputs
    // of isBarDragStale (identity, disabled, start/end), not layout output,
    // so an in-place disabled=true on a reactive task is caught too.
    watch(
      () => {
        const session = dragSession.value
        return session !== null && isBarDragStale(session)
      },
      (stale) => {
        const session = dragSession.value
        if (stale && session) cancelBarDrag(session)
      }
    )

    onBeforeUnmount(() => {
      detachDocumentPointerListeners()
      dragSession.value = null
      dragPreview.value = null
    })

    return () =>
      h(
        'div',
        {
          ...attrs,
          class: getCartesianChartShellClasses({
            showLegend: false,
            responsive: props.responsive,
            className: classNames(coerceClassValue(attrs.class), props.className)
          })
        },
        [
          h(
            ChartCanvas,
            {
              width: plotWidth.value,
              height: plotHeight.value,
              padding: props.padding,
              responsive: props.responsive,
              title: props.title,
              desc: props.desc,
              'aria-label':
                props.ariaLabel ?? (props.title ? undefined : labels.value.ganttAriaLabel),
              onResolvedSizeChange
            },
            {
              default: () =>
                h('g', { 'data-series-type': 'gantt' }, [
                  h('defs', [
                    h('clipPath', { id: labelClipId }, [
                      h('rect', {
                        x: layout.value.labelX,
                        y: 0,
                        width: layout.value.labelWidth,
                        height: layout.value.height
                      })
                    ])
                  ]),
                  h('g', { 'data-gantt-axis': 'true' }, [
                    h('line', {
                      x1: layout.value.timelineX,
                      x2: layout.value.timelineX + layout.value.timelineWidth,
                      y1: props.timelineHeight - 1,
                      y2: props.timelineHeight - 1,
                      stroke: 'var(--tiger-border)'
                    }),
                    ...layout.value.ticks.map((tick) =>
                      h('g', { key: `${tick.label}-${tick.x}` }, [
                        h('line', {
                          x1: tick.x,
                          x2: tick.x,
                          y1: 0,
                          y2: layout.value.height,
                          stroke: 'var(--tiger-border)'
                        }),
                        h('text', { x: tick.x + 4, y: 16, class: ganttAxisTextClasses }, tick.label)
                      ])
                    )
                  ]),
                  h(
                    'g',
                    { 'data-gantt-rows': 'true' },
                    layout.value.tasks.map((task) =>
                      h('rect', {
                        key: `row-${task.id}`,
                        x: 0,
                        y: props.timelineHeight + task.index * props.rowHeight,
                        width: layout.value.width,
                        height: props.rowHeight,
                        class: task.index % 2 === 0 ? ganttRowClasses : undefined,
                        opacity: task.index % 2 === 0 ? 0.75 : 0
                      })
                    )
                  ),
                  props.showToday && layout.value.todayX !== null
                    ? h('line', {
                        x1: layout.value.todayX,
                        x2: layout.value.todayX,
                        y1: 0,
                        y2: layout.value.height,
                        class: ganttTodayLineClasses,
                        'data-gantt-today': 'true',
                        'aria-label': labels.value.ganttTodayAriaLabel
                      })
                    : undefined,
                  props.showDependencies
                    ? h(
                        'g',
                        { 'data-gantt-dependencies': 'true' },
                        layout.value.dependencies.map((dependency) =>
                          h('path', {
                            key: `${dependency.sourceId}-${dependency.targetId}`,
                            d: dependency.path,
                            class: ganttDependencyClasses
                          })
                        )
                      )
                    : undefined,
                  h(
                    'g',
                    { 'data-gantt-tasks': 'true' },
                    layout.value.tasks.map((task) => {
                      const selected = resolvedSelectedId.value === task.id
                      const interactive =
                        (props.hoverable ||
                          props.selectable ||
                          typeof props.onTaskClick === 'function') &&
                        !task.task.disabled
                      const movable = canDrag.value && !task.task.disabled
                      const grabbing = dragPreview.value?.id === task.id
                      const previewDeltaX = grabbing ? (dragPreview.value?.deltaX ?? 0) : 0
                      return h('g', { key: task.id, opacity: getTaskOpacity(task) }, [
                        h(
                          'text',
                          {
                            x: layout.value.labelX,
                            y: task.y + task.height / 2 + 4,
                            class: ganttLabelClasses,
                            'clip-path': `url(#${labelClipId})`
                          },
                          task.task.label
                        ),
                        h(
                          'g',
                          {
                            class: getGanttTaskClasses(interactive, selected, movable, grabbing),
                            role: interactive ? 'button' : 'group',
                            tabindex: interactive
                              ? chartMarkTabIndex(task.index, resolvedFocusedIndex.value)
                              : undefined,
                            'data-gantt-task-index': task.index,
                            'aria-label': getGanttTaskAriaLabel(task.task, {
                              template: labels.value.ganttTaskAriaLabel,
                              unknownDate: labels.value.ganttUnknownDate
                            }),
                            'data-gantt-task-id': task.id,
                            transform:
                              previewDeltaX !== 0 ? `translate(${previewDeltaX} 0)` : undefined,
                            onMouseenter: () => setHoveredTask(task),
                            onMouseleave: () => setHoveredTask(null),
                            onPointerdown: (event: PointerEvent) => startBarDrag(event, task),
                            onPointermove: (event: PointerEvent) => moveBarDrag(event),
                            onPointerup: (event: PointerEvent) => finishBarDrag(event),
                            onPointercancel: (event: PointerEvent) => finishBarDrag(event),
                            onClick: (event: MouseEvent) => handleBarClick(event, task),
                            onKeydown: (event: KeyboardEvent) => {
                              if (isChartNavigationKey(event.key)) {
                                event.preventDefault()
                                const currentPos = enabledTaskIndexes.value.indexOf(task.index)
                                if (currentPos < 0) return
                                const next =
                                  enabledTaskIndexes.value[
                                    nextChartRovingIndex(
                                      currentPos,
                                      event.key,
                                      enabledTaskIndexes.value.length
                                    )
                                  ]
                                focusedIndex.value = next
                                const node = (
                                  event.currentTarget as SVGElement
                                ).ownerSVGElement?.querySelector(
                                  `[data-gantt-task-index="${next}"]`
                                )
                                if (node instanceof SVGElement) node.focus()
                                return
                              }
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault()
                                selectTask(task)
                              }
                            }
                          },
                          [
                            h('rect', {
                              x: task.x,
                              y: task.y,
                              width: task.width,
                              height: task.height,
                              rx: 4,
                              fill: task.color,
                              stroke: selected ? 'var(--tiger-text)' : undefined,
                              strokeWidth: selected ? 2 : undefined
                            }),
                            props.showProgress && task.progressWidth > 0
                              ? h('rect', {
                                  x: task.x,
                                  y: task.y,
                                  width: task.progressWidth,
                                  height: task.height,
                                  rx: 4,
                                  class: ganttProgressClasses
                                })
                              : undefined
                          ]
                        )
                      ])
                    })
                  )
                ])
            }
          ),
          props.bind
            ? renderGanttBind({
                milestones: (props.bind.tasks ?? [])
                  .filter((task) => isGanttMilestone(task.start, task.end))
                  .map((task) => task.id),
                anchors:
                  props.bind.dependency && props.bind.source && props.bind.target
                    ? ganttDependencyAnchors(
                        props.bind.dependency,
                        props.bind.source,
                        props.bind.target
                      )
                    : undefined,
                windowCount:
                  ganttVisibleWindow(props.bind.tasks ?? [], props.bind.window ?? null).length +
                  ganttRowWindow(
                    0,
                    props.bind.viewportHeight ?? 0,
                    props.bind.tasks?.length ?? 0,
                    props.bind.rowHeight ?? 28
                  ).end
              })
            : null
        ]
      )
  }
})

export default Gantt
