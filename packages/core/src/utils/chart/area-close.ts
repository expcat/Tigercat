/**
 * Area closing shared by the public path builders and the series layouts.
 * Not a public export: callers pass a top edge that `createLinePath` already
 * built, so a filled series serializes its curve once.
 */

/**
 * Close an existing top edge down to the baseline and back to the first x
 */
export function closeAreaPath(
  points: Array<{ x: number; y: number }>,
  baseline: number,
  linePath: string
): string {
  if (!linePath) return ''
  const lastPoint = points[points.length - 1]
  const firstPoint = points[0]
  return `${linePath} L ${lastPoint.x} ${baseline} L ${firstPoint.x} ${baseline} Z`
}
