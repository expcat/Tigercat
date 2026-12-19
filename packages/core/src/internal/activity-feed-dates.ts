// ActivityFeed date-group zone shared by the React and Vue bindings.
import { resolveCallerTimeZone } from '../utils/caller-clock'

/**
 * Zone passed to groupActivityByDate for the date-group entry. The first
 * render uses a valid explicit zone or UTC so server and client agree on day
 * buckets. After mount an omitted zone follows the browser zone, supplied as
 * documentTimeZone; an invalid explicit zone keeps deterministic UTC buckets.
 * Row clocks are formatted separately and keep their empty-on-invalid rule.
 */
export function activityDateGroupZone(
  timeZone: string | null | undefined,
  documentTimeZone: string | null
): string {
  const explicit = resolveCallerTimeZone(timeZone)
  if (explicit) return explicit
  if (timeZone) return 'UTC'
  return resolveCallerTimeZone(documentTimeZone) ?? 'UTC'
}
