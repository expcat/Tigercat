import type { CalendarEvent } from '../types/calendar'
import type { formatDate, toCalendarDate } from '../utils/date-utils'

export type CalendarEventLookup = (date: Date) => CalendarEvent[]

interface CalendarEventDateUtils {
  formatDate: typeof formatDate
  toCalendarDate: typeof toCalendarDate
}

/**
 * Group events by local day once for a month-grid render. Each lookup returns a
 * fresh array so cells never share a mutable event list. Callers pass public
 * Core helpers so framework bundles keep importing them from Core.
 */
export function createCalendarEventLookup(
  { formatDate: formatDay, toCalendarDate: toDay }: CalendarEventDateUtils,
  events?: CalendarEvent[]
): CalendarEventLookup {
  if (!events || events.length === 0) return () => []

  const buckets = new Map<string, CalendarEvent[]>()
  for (const event of events) {
    const date = toDay(event.date)
    if (!date) continue
    const iso = formatDay(date, 'yyyy-MM-dd')
    const bucket = buckets.get(iso)
    if (bucket) bucket.push(event)
    else buckets.set(iso, [event])
  }

  return (date) => {
    const bucket = buckets.get(formatDay(date, 'yyyy-MM-dd'))
    return bucket ? [...bucket] : []
  }
}
