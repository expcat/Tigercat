/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest'
import {
  buildActivityGroups,
  groupActivityByDate,
  toActivityTimelineItems,
  type ActivityItem
} from '@expcat/tigercat-core'
import { activityDateGroupZone } from '../../packages/core/src/internal/activity-feed-dates'

const items: ActivityItem[] = [
  { id: 1, title: 'One' },
  { id: 0, title: 'Zero' },
  { id: 2, title: 'Two' }
]

describe('activity-feed-utils groups', () => {
  it('does not fall back to items when groups is an empty array', () => {
    expect(buildActivityGroups(items, [])).toEqual([])
  })

  it('uses explicit groups including a group with missing items', () => {
    const result = buildActivityGroups(items, [{ key: 'day', title: 'Today' } as never])
    expect(result).toEqual([{ key: 'day', title: 'Today', items: [] }])
  })

  it('buckets empty groupBy keys with the locale other title, not a CJK literal', () => {
    const result = buildActivityGroups(items, undefined, () => '', undefined, 'Other')
    expect(result).toHaveLength(1)
    expect(result[0]?.title).toBe('Other')
    expect(result[0]?.title).not.toBe('其他')
  })

  it('keeps id 0 as the timeline key', () => {
    expect(toActivityTimelineItems([{ id: 0, title: 'Zero' }])[0]?.key).toBe(0)
  })

  it('groups a UTC evening timestamp on 2024-05-02 and keeps the item', () => {
    const items = [{ time: '2024-05-02T20:00:00.000Z', title: 'Evening' }]
    expect(groupActivityByDate(items, 'UTC')).toEqual([{ title: '2024-05-02', items }])
    expect(groupActivityByDate(items, 'Asia/Shanghai')[0]?.title).toBe('2024-05-03')
  })
})

describe('activityDateGroupZone', () => {
  it('keeps a valid explicit zone before and after mount', () => {
    expect(activityDateGroupZone('Asia/Shanghai', null)).toBe('Asia/Shanghai')
    expect(activityDateGroupZone('UTC', 'America/New_York')).toBe('UTC')
  })

  it('buckets an omitted zone by UTC on the first render', () => {
    expect(activityDateGroupZone(undefined, null)).toBe('UTC')
    expect(activityDateGroupZone(null, null)).toBe('UTC')
    expect(activityDateGroupZone('', null)).toBe('UTC')
  })

  it('follows the browser zone after mount only for an omitted zone', () => {
    expect(activityDateGroupZone(undefined, 'America/New_York')).toBe('America/New_York')
    expect(activityDateGroupZone('Mars/Olympus', 'America/New_York')).toBe('UTC')
    expect(activityDateGroupZone('Mars/Olympus', null)).toBe('UTC')
  })

  it('falls back to UTC when the resolved browser zone is invalid', () => {
    expect(activityDateGroupZone(undefined, 'Mars/Olympus')).toBe('UTC')
  })
})
