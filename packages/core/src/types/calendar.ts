/**
 * Calendar mode
 */

import type { TigerLocale } from './locale'

export type CalendarMode = 'month' | 'year'

/** First column of the week. 0 = Sunday … 6 = Saturday. */
export type WeekStartsOn = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** A date-cell event marker. `date` is a Date or ISO `yyyy-MM-dd` string. */
export interface CalendarEvent {
  key?: string | number
  title?: string
  date: Date | string
  color?: string
}

/** Extra payload passed to `dateCellRender` / the Vue `#dateCell` slot. */
export interface CalendarDateCellExtra {
  iso: string
  events: CalendarEvent[]
  inCurrentMonth: boolean
  today: boolean
  selected: boolean
  disabled: boolean
}

/**
 * Shared Calendar props (framework-agnostic single source of truth).
 *
 * React extends this directly (`value` + `onChange`/`onPanelChange` callbacks);
 * Vue binds the selected date with `v-model` (`modelValue`) and the same events
 * as emits, so it reuses everything here except `value`/callbacks.
 *
 * Vue uses the `#dateCell` slot instead of `dateCellRender`.
 */
export interface CalendarProps {
  /** Locale override merged on top of ConfigProvider locale */
  locale?: Partial<TigerLocale>
  /** Currently selected date (controlled). Invalid Date is treated as empty. */
  value?: Date | string | null
  /** Initial selected date when `value` is omitted */
  defaultValue?: Date | string | null
  /**
   * Calendar display mode.
   * @default 'month'
   */
  mode?: CalendarMode
  /**
   * Initial mode when `mode` is omitted.
   * @default 'month'
   */
  defaultMode?: CalendarMode
  /**
   * Whether the calendar is full-screen or card-style
   * @default false
   */
  fullscreen?: boolean
  /**
   * Returns true for disabled dates. Day-view rendering checks only dates in the grid.
   * @remarks Treat this callback as a pure predicate.
   */
  disabledDate?: (date: Date) => boolean
  /**
   * First column of the week. Defaults to the locale week start
   * (en-US Sunday, zh/de Monday, ar-SA Saturday).
   */
  weekStartsOn?: WeekStartsOn
  /**
   * Clock snapshot for today and the initial panel when no date is selected.
   * When omitted or invalid, take a client wall-clock snapshot on mount and on changes to this prop.
   * During SSR and initial hydration, only a valid clock supplies the today marker.
   */
  now?: Date
  /**
   * Range highlight used by DatePicker. Calendar still emits one clicked date.
   */
  rangeValue?: [Date | null, Date | null]
  /**
   * Events shown in month-view date cells. Matched by local calendar day
   * (`yyyy-MM-dd`). Without `dateCellRender` / `#dateCell`, matching days
   * render colored dots.
   */
  events?: CalendarEvent[]
  /**
   * Custom month-view date cell content (React). Receives the cell date and
   * {@link CalendarDateCellExtra}. Vue uses the `#dateCell` slot with the
   * same payload (`{ date, events, extra }`).
   */
  dateCellRender?: (date: Date, extra: CalendarDateCellExtra) => unknown
  /** Called when a date is selected */
  onChange?: (date: Date) => void
  /**
   * Called when the visible panel (month/year) changes.
   * The `mode` argument is the mode that will be drawn next.
   */
  onPanelChange?: (date: Date, mode: CalendarMode) => void
  /** Custom class name */
  className?: string
}
