/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest'
import {
  DEFAULT_HIGHLIGHT_CASE_SENSITIVE,
  DEFAULT_HIGHLIGHT_GLOBAL,
  findHighlightRanges,
  getHighlightMarkClasses,
  getHighlightRootClasses,
  getHighlightSegments,
  highlightMarkClasses,
  highlightRootClasses,
  resolveHighlightText,
  sliceTextByHighlightRanges
} from '@expcat/tigercat-core'
import {
  escapeHighlightKeyword,
  mergeHighlightRanges,
  normalizeHighlightKeywords,
  resolveHighlightCaseSensitive,
  resolveHighlightGlobal
} from '../../packages/core/src/utils/highlight-utils'

describe('highlight-utils', () => {
  describe('escapeHighlightKeyword', () => {
    it('returns the keyword unchanged because matching does not compile a pattern', () => {
      expect(escapeHighlightKeyword('a+b')).toBe('a+b')
      expect(escapeHighlightKeyword('file.txt')).toBe('file.txt')
    })
  })

  describe('normalizeHighlightKeywords', () => {
    it('returns an empty list for missing input', () => {
      expect(normalizeHighlightKeywords()).toEqual([])
      expect(normalizeHighlightKeywords(null)).toEqual([])
    })

    it('wraps a string and drops RegExp', () => {
      expect(normalizeHighlightKeywords('Vue')).toEqual(['Vue'])
      expect(normalizeHighlightKeywords(/Vue/i as unknown as string)).toEqual([])
    })

    it('keeps string array entries and drops RegExp and other values', () => {
      expect(
        normalizeHighlightKeywords([
          'Vue',
          /\\d+/ as unknown as string,
          '',
          1 as unknown as string,
          null as unknown as string
        ])
      ).toEqual(['Vue', ''])
    })
  })

  describe('resolve helpers', () => {
    it('resolves case, global, and source text', () => {
      expect(resolveHighlightCaseSensitive()).toBe(DEFAULT_HIGHLIGHT_CASE_SENSITIVE)
      expect(resolveHighlightCaseSensitive(true)).toBe(true)
      expect(resolveHighlightCaseSensitive(false)).toBe(DEFAULT_HIGHLIGHT_CASE_SENSITIVE)
      expect(resolveHighlightGlobal()).toBe(DEFAULT_HIGHLIGHT_GLOBAL)
      expect(resolveHighlightGlobal(true)).toBe(DEFAULT_HIGHLIGHT_GLOBAL)
      expect(resolveHighlightGlobal(false)).toBe(false)
      expect(resolveHighlightText(undefined, 'slot')).toBe('slot')
      expect(resolveHighlightText('', 'slot')).toBe('')
      expect(resolveHighlightText('prop')).toBe('prop')
    })
  })

  describe('findHighlightRanges', () => {
    it('highlights a case-insensitive string keyword globally', () => {
      expect(findHighlightRanges('Vue then vue', 'Vue')).toEqual([
        { start: 0, end: 3 },
        { start: 9, end: 12 }
      ])
    })

    it('honors caseSensitive for string keywords', () => {
      expect(findHighlightRanges('Vue then vue', 'Vue', { caseSensitive: true })).toEqual([
        { start: 0, end: 3 }
      ])
    })

    it('highlights only the first match of each keyword when global is false', () => {
      expect(findHighlightRanges('foo foo foo', 'foo', { global: false })).toEqual([
        { start: 0, end: 3 }
      ])
      expect(findHighlightRanges('a b a b', ['a', 'b'], { global: false })).toEqual([
        { start: 0, end: 1 },
        { start: 2, end: 3 }
      ])
    })

    it('matches multiple keywords and merges overlapping ranges', () => {
      expect(findHighlightRanges('testing', ['test', 'sting'])).toEqual([{ start: 0, end: 7 }])
    })

    it('maps case-folding length changes back to original text offsets', () => {
      expect(
        getHighlightSegments('İstanbul', 'stan').filter((segment) => segment.highlighted)
      ).toEqual([{ text: 'stan', highlighted: true, start: 1, end: 5 }])
      expect(findHighlightRanges('İXİ', 'x')).toEqual([{ start: 1, end: 2 }])
      expect(getHighlightSegments('😀İX', '😀').filter((segment) => segment.highlighted)).toEqual([
        { text: '😀', highlighted: true, start: 0, end: 2 }
      ])
    })

    it('escapes string keywords so punctuation is literal', () => {
      expect(findHighlightRanges('a+b and aab', 'a+b')).toEqual([{ start: 0, end: 3 }])
    })

    it('does not execute a RegExp keyword', () => {
      const pattern = /#\d+/g
      pattern.lastIndex = 4
      expect(findHighlightRanges('Order #42 and #7', pattern as unknown as string)).toEqual([])
      expect(pattern.lastIndex).toBe(4)
    })

    it('skips empty keywords and empty text', () => {
      expect(findHighlightRanges('', 'a')).toEqual([])
      expect(findHighlightRanges('abc', '')).toEqual([])
      expect(findHighlightRanges('abc', /(?:)/g as unknown as string)).toEqual([])
    })
  })

  describe('mergeHighlightRanges', () => {
    it('merges overlapping and adjacent ranges in start order', () => {
      expect(
        mergeHighlightRanges([
          { start: 2, end: 5 },
          { start: 0, end: 2 },
          { start: 4, end: 6 }
        ])
      ).toEqual([{ start: 0, end: 6 }])
    })
  })

  describe('getHighlightSegments', () => {
    it('splits text into highlighted and plain slices', () => {
      expect(getHighlightSegments('abXcdXef', 'X')).toEqual([
        { text: 'ab', highlighted: false, start: 0, end: 2 },
        { text: 'X', highlighted: true, start: 2, end: 3 },
        { text: 'cd', highlighted: false, start: 3, end: 5 },
        { text: 'X', highlighted: true, start: 5, end: 6 },
        { text: 'ef', highlighted: false, start: 6, end: 8 }
      ])
    })

    it('returns the original text as a single plain segment when nothing matches', () => {
      expect(getHighlightSegments('plain', 'z')).toEqual([
        { text: 'plain', highlighted: false, start: 0, end: 5 }
      ])
    })
  })

  describe('sliceTextByHighlightRanges', () => {
    it('splits a text node that straddles a match', () => {
      expect(sliceTextByHighlightRanges('Learn Vue today', 0, [{ start: 6, end: 9 }])).toEqual([
        { text: 'Learn ', highlighted: false, start: 0 },
        { text: 'Vue', highlighted: true, start: 6 },
        { text: ' today', highlighted: false, start: 9 }
      ])
    })
  })

  describe('class helpers', () => {
    it('applies root and mark classes with extra names', () => {
      expect(getHighlightRootClasses()).toContain(highlightRootClasses)
      expect(getHighlightRootClasses('extra')).toContain('extra')
      expect(getHighlightMarkClasses()).toContain(highlightMarkClasses)
      expect(getHighlightMarkClasses('mark-extra')).toContain('mark-extra')
    })
  })
})
