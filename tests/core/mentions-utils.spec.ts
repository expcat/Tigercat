import { describe, expect, it, vi } from 'vitest'
import {
  defaultMentionFilter,
  extractMentionQuery,
  filterMentionOptions,
  getInitialMentionsActiveIndex,
  getMentionsKeyIntent,
  getPickerNavigationIndex,
  insertMention,
  isMentionSeparator,
  mentionInsertSeparator,
  parseMentions,
  shouldOpenMentions
} from '@expcat/tigercat-core'

const options = [
  { label: '张三', value: 'zhangsan' },
  { label: 'Alice', value: 'alice' },
  { label: 'Bob', value: 'bob', disabled: true }
]

describe('mentions-utils', () => {
  describe('extractMentionQuery', () => {
    it('extracts the query before the cursor', () => {
      expect(extractMentionQuery('hello @ali', 10, '@')).toEqual({
        query: 'ali',
        startPos: 6,
        prefix: '@'
      })
      expect(extractMentionQuery('email@test', 10, '@')).toBeNull()
    })

    it('matches the last of several prefixes', () => {
      expect(extractMentionQuery('hi @a #b', 8, ['@', '#'])).toEqual({
        query: 'b',
        startPos: 6,
        prefix: '#'
      })
    })

    it('prefers longest prefix without sorting or mutating the input array', () => {
      const input = ['@', '@@', '#', '@@@']
      const frozen = Object.freeze(input.slice())
      expect(extractMentionQuery('hi @@@ali', 9, input)).toEqual({
        query: 'ali',
        startPos: 3,
        prefix: '@@@'
      })
      expect(extractMentionQuery('@@x', 3, frozen)?.prefix).toBe('@@')
      expect(parseMentions('@@a @@@b #c', frozen)).toEqual([
        { prefix: '@@', value: 'a', start: 0, end: 3 },
        { prefix: '@@@', value: 'b', start: 4, end: 8 },
        { prefix: '#', value: 'c', start: 9, end: 11 }
      ])
      expect(input).toEqual(['@', '@@', '#', '@@@'])
      expect(frozen).toEqual(['@', '@@', '#', '@@@'])
    })
  })

  describe('filterMentionOptions', () => {
    it('matches label and value with the same rule', () => {
      expect(filterMentionOptions(options, '张').map((item) => item.value)).toEqual(['zhangsan'])
      expect(filterMentionOptions(options, 'zhang').map((item) => item.value)).toEqual(['zhangsan'])
    })

    it('keeps disabled options for empty and non-empty queries', () => {
      expect(filterMentionOptions(options, '').map((item) => item.value)).toEqual([
        'zhangsan',
        'alice',
        'bob'
      ])
      expect(filterMentionOptions(options, 'bo').map((item) => item.value)).toEqual(['bob'])
    })

    it('accepts a custom filter and a pass-through', () => {
      expect(
        filterMentionOptions(options, 'a', (query, option) => option.value.startsWith(query)).map(
          (item) => item.value
        )
      ).toEqual(['alice'])
      const unfiltered = filterMentionOptions(options, 'zzzz', false)
      expect(unfiltered).toEqual(options)
      expect(unfiltered).not.toBe(options)
      const predicate = vi.fn(() => false)
      expect(filterMentionOptions(options, '', predicate)).toEqual([])
      expect(predicate.mock.calls).toEqual(options.map((option) => ['', option]))
      expect(defaultMentionFilter('', options[0])).toBe(true)
    })
  })

  describe('insertMention / parseMentions', () => {
    it('inserts prefix + value + space using the live string', () => {
      expect(
        insertMention({
          text: 'hello @al',
          mentionStart: 6,
          cursor: 9,
          prefix: '@',
          value: 'alice'
        })
      ).toEqual({ value: 'hello @alice ', caret: 13 })
    })

    it('round-trips inserted tokens', () => {
      expect(parseMentions('hello @alice and #frontend ', ['@', '#'])).toEqual([
        { prefix: '@', value: 'alice', start: 6, end: 12 },
        { prefix: '#', value: 'frontend', start: 17, end: 26 }
      ])
    })

    it('uses one separator rule for insert and parse', () => {
      expect(isMentionSeparator(mentionInsertSeparator())).toBe(true)
      const inserted = insertMention({
        text: 'hi @a',
        mentionStart: 3,
        cursor: 5,
        prefix: '@',
        value: 'bob'
      })
      expect(parseMentions(inserted.value, '@')).toEqual([
        { prefix: '@', value: 'bob', start: 3, end: 7 }
      ])
      expect(isMentionSeparator('\n')).toBe(true)
      expect(extractMentionQuery('a@bob', 5, '@')).toBeNull()
    })
  })

  describe('open and keyboard', () => {
    it('opens for a query regardless of the legacy filteredCount and loading options', () => {
      const query = { query: 'z', startPos: 0, prefix: '@' }
      expect(shouldOpenMentions({ query, filteredCount: 0 })).toBe(true)
      expect(shouldOpenMentions({ query, filteredCount: 0, loading: true })).toBe(true)
      expect(shouldOpenMentions({ query, filteredCount: 1 })).toBe(true)
      expect(shouldOpenMentions({ query: null, filteredCount: 3 })).toBe(false)
    })

    it('does not eat keys when the panel is closed', () => {
      expect(getMentionsKeyIntent('Enter', false)).toEqual({ type: 'none' })
      expect(getMentionsKeyIntent('ArrowDown', true)).toEqual({
        type: 'navigate',
        key: 'ArrowDown'
      })
      expect(getMentionsKeyIntent('Enter', true)).toEqual({ type: 'select-active' })
      expect(getMentionsKeyIntent('Escape', true)).toEqual({ type: 'close' })
      expect(getMentionsKeyIntent('Home', true)).toEqual({ type: 'navigate', key: 'Home' })
    })

    it('skips disabled options when navigating', () => {
      expect(getInitialMentionsActiveIndex(options)).toBe(0)
      expect(getPickerNavigationIndex(options, 0, 'ArrowDown')).toBe(1)
      expect(getPickerNavigationIndex(options, 1, 'ArrowDown')).toBe(1)
    })
  })
})
