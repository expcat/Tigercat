import {
  defineComponent,
  h,
  ref,
  computed,
  watch,
  onMounted,
  nextTick,
  useId,
  type PropType,
  type VNodeChild
} from 'vue'
import { calendarWeekNumber, classNames, coerceClassValue } from '@expcat/tigercat-core'
import type {
  CalendarDateCellExtra,
  CalendarEvent,
  CalendarMode,
  WeekStartsOn,
  TigerLocale,
  CalendarProps as CoreCalendarProps
} from '@expcat/tigercat-core'
import {
  appendCalendarEventCountLabel,
  calendarDateCellBodyClasses,
  calendarDateCellDotClasses,
  calendarDateCellExtraClasses,
  calendarDateCellTitleClasses,
  calendarHeaderClasses,
  calendarNavButtonClasses,
  calendarTitleClasses,
  calendarWeekdayClasses,
  chunkDaysIntoWeeks,
  chunkMonths,
  followCalendarValue,
  formatCalendarDayLabel,
  formatCalendarDayNumber,
  formatDate,
  getCalendarEventDotStyle,
  formatMonthYear,
  getCalendarContainerClasses,
  getCalendarDateCellClasses,
  getCalendarDayClasses,
  getCalendarDayKeyAction,
  getCalendarLabels,
  getCalendarMonthClasses,
  getCalendarMonthKeyAction,
  getCalendarWeekGridClasses,
  getCalendarWeekNumberClasses,
  getInitialCalendarView,
  getMonthDays,
  getShortDayNames,
  getShortMonthNames,
  getWeekStartsOn,
  isCalendarDateDisabled,
  isCalendarMonthDisabled,
  isSameDay,
  mergeTigerLocale,
  mergeStyleValues,
  moveCalendarDayFocus,
  moveCalendarMonthFocus,
  panelDate,
  resolveCalendarRovingIso,
  resolveCalendarRovingMonth,
  selectCalendarDay,
  selectCalendarMonth,
  shiftCalendarPanel,
  shiftCalendarYear,
  toCalendarDate,
  toIsoDate
} from '@expcat/tigercat-core'
import { createCalendarEventLookup } from '../../../core/src/internal/calendar-events'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'

const calendarEventDateUtils = { formatDate, toCalendarDate }

export interface VueCalendarProps extends Omit<
  CoreCalendarProps,
  'value' | 'onChange' | 'onPanelChange' | 'dateCellRender'
> {
  modelValue?: Date | string | null
}

export type CalendarProps = VueCalendarProps

export const Calendar = defineComponent({
  name: 'TigerCalendar',
  inheritAttrs: false,
  props: {
    modelValue: {
      type: [Date, String, null] as PropType<Date | string | null>,
      default: undefined
    },
    defaultValue: {
      type: [Date, String, null] as PropType<Date | string | null>,
      default: undefined
    },
    mode: { type: String as PropType<CalendarMode>, default: undefined },
    defaultMode: { type: String as PropType<CalendarMode>, default: 'month' },
    fullscreen: { type: Boolean, default: false },
    disabledDate: { type: Function as PropType<(date: Date) => boolean>, default: undefined },
    weekStartsOn: { type: Number as PropType<WeekStartsOn>, default: undefined },
    now: { type: Date as PropType<Date>, default: undefined },
    rangeValue: {
      type: Array as unknown as PropType<[Date | null, Date | null]>,
      default: undefined
    },
    locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined },
    className: { type: String, default: undefined },
    events: { type: Array as PropType<CalendarEvent[]>, default: undefined }
  },
  emits: ['update:modelValue', 'update:mode', 'change', 'panel-change'],
  setup(props, { emit, attrs, expose, slots }) {
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const localeCode = computed(() => mergedLocale.value?.locale)
    const dir = computed(() => (config.value.direction === 'rtl' ? 'rtl' : 'ltr'))
    const viewLive = ref('')
    const viewLiveReady = ref(false)
    const labels = computed(() => getCalendarLabels(mergedLocale.value))
    const weekStartsOn = computed(() => props.weekStartsOn ?? getWeekStartsOn(localeCode.value))
    const weekdayNames = computed(() => getShortDayNames(localeCode.value, weekStartsOn.value))
    const monthNames = computed(() => getShortMonthNames(localeCode.value))

    const wallClock = ref<Date | null>(null)
    onMounted(() => {
      watch(
        () => props.now,
        (now) => {
          if (!now || Number.isNaN(now.getTime())) wallClock.value = new Date()
        },
        { immediate: true }
      )
    })
    const today = computed(() => {
      const source = props.now && !Number.isNaN(props.now.getTime()) ? props.now : wallClock.value
      return source && !Number.isNaN(source.getTime()) ? source : null
    })

    const innerSelected = ref<Date | null>(toCalendarDate(props.defaultValue) ?? null)
    const selected = computed(() =>
      props.modelValue !== undefined ? toCalendarDate(props.modelValue) : innerSelected.value
    )

    const innerMode = ref<CalendarMode>(props.defaultMode ?? 'month')
    const mode = computed(() => props.mode ?? innerMode.value)

    const view = ref(getInitialCalendarView(selected.value, today.value))
    const followedYmd = ref(selected.value ? toIsoDate(selected.value) : null)

    watch(today, (clock) => {
      if (view.value || !clock) return
      const next = getInitialCalendarView(selected.value, clock)
      if (next) view.value = next
    })

    watch(
      () => (selected.value ? toIsoDate(selected.value) : null),
      (ymd) => {
        const next = view.value
          ? followCalendarValue(view.value, selected.value, followedYmd.value)
          : getInitialCalendarView(selected.value, today.value)
        followedYmd.value = ymd
        if (next) view.value = next
      }
    )

    const days = computed(() =>
      view.value ? getMonthDays(view.value.viewYear, view.value.viewMonth, weekStartsOn.value) : []
    )
    const weeks = computed(() => chunkDaysIntoWeeks(days.value))
    const monthRows = computed(() => chunkMonths(monthNames.value))
    const titleText = computed(() => {
      if (!view.value) return ''
      return mode.value === 'month'
        ? formatMonthYear(view.value.viewYear, view.value.viewMonth, localeCode.value)
        : `${view.value.viewYear}`
    })
    watch([titleText, mode], () => {
      if (!viewLiveReady.value) {
        viewLiveReady.value = true
        return
      }
      viewLive.value = titleText.value
    })

    function emitPanel(nextView: { viewYear: number; viewMonth: number }, nextMode: CalendarMode) {
      emit('panel-change', panelDate(nextView), nextMode)
    }

    function navigate(nextView: { viewYear: number; viewMonth: number }) {
      view.value = nextView
      emitPanel(nextView, mode.value)
    }

    function commitSelected(date: Date) {
      if (props.modelValue === undefined) innerSelected.value = date
      emit('update:modelValue', date)
      emit('change', date)
    }

    function selectDay(date: Date) {
      const result = selectCalendarDay(date, props.disabledDate)
      if (!result) return
      const next = toCalendarDate(result.iso)
      if (!next) return
      view.value = { viewYear: result.viewYear, viewMonth: result.viewMonth }
      commitSelected(next)
    }

    function selectMonth(monthIdx: number) {
      const panel = view.value
      if (!panel) return
      const result = selectCalendarMonth(panel.viewYear, monthIdx, props.disabledDate)
      if (!result) return
      view.value = { viewYear: panel.viewYear, viewMonth: monthIdx }
      if (props.mode === undefined) innerMode.value = 'month'
      emit('update:mode', 'month')
      commitSelected(result.date)
      emit('panel-change', result.date, 'month')
    }

    function toggleMode() {
      if (!view.value) return
      const next: CalendarMode = mode.value === 'month' ? 'year' : 'month'
      if (props.mode === undefined) innerMode.value = next
      emit('update:mode', next)
      emitPanel(view.value, next)
    }

    const dayGridEl = ref<HTMLElement | null>(null)
    const monthGridEl = ref<HTMLElement | null>(null)
    const rootEl = ref<HTMLElement | null>(null)
    const activeIso = ref<string | null>(null)
    const activeMonthIdx = ref<number | null>(null)
    const titleId = useId()

    function handleDayGridKeyDown(event: KeyboardEvent) {
      if (!view.value) return
      const action = getCalendarDayKeyAction(event.key, dir.value, event.altKey)
      if (action.kind === 'none') return
      event.preventDefault()
      const roving = resolveCalendarRovingIso({
        days: days.value,
        selected: selected.value,
        today: today.value,
        view: view.value,
        disabledDate: props.disabledDate,
        activeIso: activeIso.value
      })
      const currentIso = (event.target as HTMLElement).getAttribute('data-date') ?? roving
      if (!currentIso) return
      const result = moveCalendarDayFocus({
        currentIso,
        kind: action.kind,
        delta: action.delta,
        weekStartsOn: weekStartsOn.value,
        disabledDate: props.disabledDate
      })
      if (!result) return
      activeIso.value = result.iso
      if (result.viewYear !== view.value.viewYear || result.viewMonth !== view.value.viewMonth) {
        navigate({ viewYear: result.viewYear, viewMonth: result.viewMonth })
        nextTick(() => {
          dayGridEl.value
            ?.querySelector<HTMLButtonElement>(`button[data-date="${result.iso}"]`)
            ?.focus()
        })
        return
      }
      dayGridEl.value
        ?.querySelector<HTMLButtonElement>(`button[data-date="${result.iso}"]`)
        ?.focus()
    }

    function handleMonthKeyDown(event: KeyboardEvent, idx: number) {
      if (!view.value) return
      const action = getCalendarMonthKeyAction(event.key, dir.value)
      if (action.kind === 'none') return
      event.preventDefault()
      const next = moveCalendarMonthFocus({
        current: idx,
        kind: action.kind,
        delta: action.delta,
        viewYear: view.value.viewYear,
        disabledDate: props.disabledDate
      })
      if (next == null) return
      activeMonthIdx.value = next
      monthGridEl.value
        ?.querySelectorAll<HTMLButtonElement>('button[role="gridcell"]')
        [next]?.focus()
    }

    expose({
      focus: () => {
        if (!view.value) return
        const iso = resolveCalendarRovingIso({
          days: days.value,
          selected: selected.value,
          today: today.value,
          view: view.value,
          disabledDate: props.disabledDate,
          activeIso: activeIso.value
        })
        const el = iso
          ? dayGridEl.value?.querySelector<HTMLButtonElement>(`button[data-date="${iso}"]`)
          : null
        ;(el ?? rootEl.value)?.focus?.()
      }
    })

    return () => {
      const panel = view.value
      if (!panel) {
        return h('div', {
          class: classNames(getCalendarContainerClasses(!!props.fullscreen), props.className),
          'data-tiger-calendar': '',
          'aria-label': labels.value.switchToMonth
        })
      }
      const attrRecord = attrs as Record<string, unknown>
      const containerClass = classNames(
        getCalendarContainerClasses(!!props.fullscreen),
        props.className,
        coerceClassValue(attrRecord.class)
      )
      const title =
        mode.value === 'month'
          ? formatMonthYear(panel.viewYear, panel.viewMonth, localeCode.value)
          : `${panel.viewYear}`
      const prevLabel =
        mode.value === 'month' ? labels.value.previousMonth : labels.value.previousYear
      const nextLabel = mode.value === 'month' ? labels.value.nextMonth : labels.value.nextYear
      const prevChar = dir.value === 'rtl' ? '\u203A' : '\u2039'
      const nextChar = dir.value === 'rtl' ? '\u2039' : '\u203A'
      const rovingDayIso = resolveCalendarRovingIso({
        days: days.value,
        selected: selected.value,
        today: today.value,
        view: panel,
        disabledDate: props.disabledDate,
        activeIso: activeIso.value
      })
      const rangeStart = props.rangeValue?.[0] ?? null
      const rangeEnd = props.rangeValue?.[1] ?? null

      const header = h('div', { class: calendarHeaderClasses }, [
        h(
          'button',
          {
            type: 'button',
            class: calendarNavButtonClasses,
            'aria-label': prevLabel,
            onClick: () =>
              navigate(
                mode.value === 'month'
                  ? shiftCalendarPanel(panel, -1)
                  : shiftCalendarYear(panel, -1)
              )
          },
          prevChar
        ),
        h(
          'button',
          {
            type: 'button',
            id: titleId,
            class: calendarTitleClasses,
            'aria-label':
              mode.value === 'month'
                ? `${title}, ${labels.value.switchToYear}`
                : `${title}, ${labels.value.switchToMonth}`,
            onClick: toggleMode
          },
          title
        ),
        h(
          'button',
          {
            type: 'button',
            class: calendarNavButtonClasses,
            'aria-label': nextLabel,
            onClick: () =>
              navigate(
                mode.value === 'month' ? shiftCalendarPanel(panel, 1) : shiftCalendarYear(panel, 1)
              )
          },
          nextChar
        )
      ])

      let body: ReturnType<typeof h>
      if (mode.value === 'year') {
        const rovingMonthIdx = resolveCalendarRovingMonth({
          viewMonth: panel.viewMonth,
          viewYear: panel.viewYear,
          disabledDate: props.disabledDate,
          activeMonthIdx: activeMonthIdx.value
        })
        body = h(
          'div',
          {
            class: 'grid grid-cols-1 gap-2',
            role: 'grid',
            'aria-colcount': 3,
            'aria-labelledby': titleId,
            ref: monthGridEl
          },
          monthRows.value.map((row, ri) =>
            h(
              'div',
              { key: ri, class: 'grid grid-cols-3 gap-2', role: 'row' },
              row.map((name, ci) => {
                const i = ri * 3 + ci
                const isDisabled = isCalendarMonthDisabled(panel.viewYear, i, props.disabledDate)
                return h(
                  'button',
                  {
                    key: i,
                    type: 'button',
                    role: 'gridcell',
                    'aria-selected': panel.viewMonth === i,
                    disabled: isDisabled,
                    tabindex: rovingMonthIdx === i && !isDisabled ? 0 : -1,
                    class: getCalendarMonthClasses({
                      isSelected: panel.viewMonth === i,
                      isDisabled,
                      isActive: activeMonthIdx.value === i
                    }),
                    onClick: () => selectMonth(i),
                    onFocus: () => (activeMonthIdx.value = i),
                    onKeydown: (event: KeyboardEvent) => handleMonthKeyDown(event, i)
                  },
                  name
                )
              })
            )
          )
        )
      } else {
        const getDayEvents = createCalendarEventLookup(calendarEventDateUtils, props.events)
        const weekGridClass = getCalendarWeekGridClasses(!!props.fullscreen)
        const weekNumberClass = getCalendarWeekNumberClasses(!!props.fullscreen)
        const weekdayRow = h('div', { class: weekGridClass, role: 'row' }, [
          h('div', { class: weekNumberClass, role: 'columnheader' }, labels.value.weekNumberText),
          ...weekdayNames.value.map((wd) =>
            h('div', { key: wd, class: calendarWeekdayClasses, role: 'columnheader' }, wd)
          )
        ])
        const weekRows = weeks.value.map((week, wi) =>
          h('div', { key: wi, class: weekGridClass, role: 'row' }, [
            h(
              'div',
              { class: weekNumberClass, role: 'rowheader', 'data-week-number': '' },
              String(calendarWeekNumber(week[0], weekStartsOn.value))
            ),
            ...week.map((date) => {
              const iso = toIsoDate(date)
              const isCurrentMonth = date.getMonth() === panel.viewMonth
              const isSelected = selected.value ? isSameDay(date, selected.value) : false
              const isRangeStart = rangeStart ? isSameDay(date, rangeStart) : false
              const isRangeEnd = rangeEnd ? isSameDay(date, rangeEnd) : false
              const isInRange = Boolean(
                rangeStart &&
                rangeEnd &&
                date >= rangeStart &&
                date <= rangeEnd &&
                !isRangeStart &&
                !isRangeEnd
              )
              const isTodayDate = today.value ? isSameDay(date, today.value) : false
              const isDisabled = isCalendarDateDisabled(date, props.disabledDate)
              const extra: CalendarDateCellExtra = {
                iso,
                events: getDayEvents(date),
                inCurrentMonth: isCurrentMonth,
                today: isTodayDate,
                selected: isSelected,
                disabled: isDisabled
              }
              const customCell = slots.dateCell?.({ date, events: extra.events, extra })
              const hasExtra = Boolean(customCell) || extra.events.length > 0
              const eventTitles = extra.events.map((event) => event.title).filter(Boolean)
              const dayLabel = appendCalendarEventCountLabel(
                formatCalendarDayLabel(date, localeCode.value),
                extra.events.length,
                labels.value.eventCountText
              )
              const defaultDots =
                !customCell && extra.events.length > 0
                  ? h(
                      'span',
                      { class: calendarDateCellExtraClasses, 'aria-hidden': 'true' },
                      extra.events.map((event, index) =>
                        h('span', {
                          key: event.key ?? `${extra.iso}-${index}`,
                          class: calendarDateCellDotClasses,
                          style: getCalendarEventDotStyle(event.color)
                        })
                      )
                    )
                  : null
              const cellBody =
                customCell || eventTitles.length
                  ? h('div', { class: calendarDateCellBodyClasses }, [
                      customCell
                        ? h('div', { class: 'w-full min-w-0 truncate' }, [customCell as VNodeChild])
                        : null,
                      eventTitles.length
                        ? h(
                            'ul',
                            { class: 'm-0 w-full min-w-0 list-none p-0' },
                            extra.events.map((event, index) =>
                              event.title
                                ? h(
                                    'li',
                                    {
                                      key: event.key ?? `${extra.iso}-title-${index}`,
                                      class: calendarDateCellTitleClasses
                                    },
                                    event.title
                                  )
                                : null
                            )
                          )
                        : null
                    ])
                  : null
              return h('div', { key: iso, class: getCalendarDateCellClasses(!!props.fullscreen) }, [
                h(
                  'button',
                  {
                    type: 'button',
                    role: 'gridcell',
                    'data-date': iso,
                    'aria-label': eventTitles.length
                      ? `${dayLabel}. ${eventTitles.join(', ')}`
                      : dayLabel,
                    'aria-selected': isSelected || isRangeStart || isRangeEnd,
                    'aria-current': isTodayDate ? 'date' : undefined,
                    disabled: isDisabled,
                    tabindex: rovingDayIso === iso && !isDisabled ? 0 : -1,
                    class: getCalendarDayClasses({
                      isSelected,
                      isToday: isTodayDate,
                      isCurrentMonth,
                      isDisabled,
                      isActive: activeIso.value === iso,
                      isInRange,
                      isRangeStart,
                      isRangeEnd,
                      hasExtra
                    }),
                    onClick: () => selectDay(date),
                    onFocus: () => (activeIso.value = iso)
                  },
                  [formatCalendarDayNumber(date, localeCode.value), defaultDots]
                ),
                cellBody
              ])
            })
          ])
        )
        body = h(
          'div',
          {
            role: 'grid',
            'aria-rowcount': 7,
            'aria-colcount': 8,
            'aria-labelledby': titleId,
            ref: dayGridEl,
            onKeydown: handleDayGridKeyDown
          },
          [weekdayRow, ...weekRows]
        )
      }

      const { class: _class, style: attrStyle, ...restAttrs } = attrRecord
      return h(
        'div',
        {
          ...restAttrs,
          ref: rootEl,
          class: containerClass,
          ...styleProp(mergeStyleValues(attrStyle)),
          'data-tiger': 'calendar'
        },
        [h('div', { 'aria-live': 'polite', class: 'sr-only' }, viewLive.value), header, body]
      )
    }
  }
})

export default Calendar
