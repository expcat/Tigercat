import type { VirtualListSizeStrategy } from '../types/virtual-list'

interface VirtualListMeasure {
  commit(
    strategy: VirtualListSizeStrategy,
    index: number,
    measured: number,
    key: string | number,
    onBeforeWrite?: () => void
  ): boolean
  finishBatch(rows: ReadonlyMap<number, unknown>): void
}

/**
 * Deduplicate measurements that a custom strategy rejects or rounds while
 * allowing a later change to the strategy's stored height to be measured again.
 */
export function createVirtualListMeasure(): VirtualListMeasure {
  let strategy: VirtualListSizeStrategy | undefined
  const attempted = new Map<number, { key: string | number; measured: number; height: number }>()

  function commit(
    nextStrategy: VirtualListSizeStrategy,
    index: number,
    measured: number,
    key: string | number,
    onBeforeWrite?: () => void
  ): boolean {
    if (!nextStrategy.updateItemHeight || measured <= 0) return false
    if (strategy !== nextStrategy) {
      strategy = nextStrategy
      attempted.clear()
    }
    const before = nextStrategy.getItemHeight(index)
    const previous = attempted.get(index)
    if (previous?.key === key && previous.measured === measured && previous.height === before)
      return false
    const entry = { key, measured, height: before }
    attempted.set(index, entry)
    if (measured === before) return false
    onBeforeWrite?.()
    nextStrategy.updateItemHeight(index, measured, key)
    entry.height = nextStrategy.getItemHeight(index)
    return entry.height !== before
  }

  // A custom strategy can change other rows on each write. Compare against
  // the final heights, never an intermediate value from earlier in the loop.
  function finishBatch(rows: ReadonlyMap<number, unknown>): void {
    if (!strategy) return
    for (const [index, entry] of attempted) {
      if (!rows.has(index)) {
        attempted.delete(index)
        continue
      }
      entry.height = strategy.getItemHeight(index)
      if (entry.height === entry.measured) attempted.delete(index)
    }
  }

  return { commit, finishBatch }
}
