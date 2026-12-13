/**
 * @vitest-environment happy-dom
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDocumentConfigHandle, readDocumentOwnerLocale } from '@expcat/tigercat-core'
import { trackThemeStyleWrites } from '../utils/theme-helpers'

function resetDocument(): void {
  document.documentElement.removeAttribute('dir')
  document.documentElement.removeAttribute('data-tiger-dir')
  document.documentElement.removeAttribute('lang')
  document.documentElement.removeAttribute('data-tiger-theme')
  document.documentElement.removeAttribute('data-tiger-color-scheme')
  document.documentElement.removeAttribute('data-tiger-theme-scope')
  document.documentElement.classList.remove('dark')
  document.querySelectorAll('style[data-tiger-theme-style]').forEach((node) => node.remove())
}

describe('document config ownership', () => {
  beforeEach(() => {
    resetDocument()
  })

  afterEach(() => {
    resetDocument()
  })

  it('restores theme and dir when the last owner disposes', () => {
    document.documentElement.setAttribute('dir', 'ltr')
    const writes = trackThemeStyleWrites()

    const handle = createDocumentConfigHandle()
    handle.apply({ theme: 'minimal', direction: 'rtl' })

    expect(handle.themeScope.getCurrentTheme()).toBe('minimal')
    expect(document.documentElement.getAttribute('dir')).toBe('rtl')
    expect(writes()).toEqual([document.documentElement.getAttribute('data-tiger-theme-scope')])

    handle.dispose()

    expect(document.documentElement.getAttribute('data-tiger-theme')).toBeNull()
    expect(document.documentElement.getAttribute('dir')).toBe('ltr')
    expect(writes()).toEqual([])
  })

  it.each([null, 'modern'])(
    'resets a removed theme to the baseline or default (%s)',
    (baseline) => {
      const root = document.documentElement
      if (baseline) root.setAttribute('data-tiger-theme', baseline)
      const handle = createDocumentConfigHandle()
      try {
        handle.apply({ theme: 'vibrant' })
        expect(root.getAttribute('data-tiger-theme')).toBe('vibrant')

        handle.apply({})

        expect(root.getAttribute('data-tiger-theme')).toBe(baseline ?? 'default')
        expect(handle.themeScope.getCurrentTheme()).toBe(baseline ?? 'default')
      } finally {
        handle.dispose()
      }
      expect(root.getAttribute('data-tiger-theme')).toBe(baseline)
    }
  )

  it('keeps each owner locale and reads the current owner', () => {
    const first = createDocumentConfigHandle()
    first.setLocale({ common: { okText: '第一' } })
    const second = createDocumentConfigHandle()
    second.setLocale({ common: { okText: '第二' } })

    expect(readDocumentOwnerLocale()?.common?.okText).toBe('第二')

    second.dispose()
    expect(readDocumentOwnerLocale()?.common?.okText).toBe('第一')

    first.dispose()
    expect(readDocumentOwnerLocale()).toBeUndefined()
  })

  it('re-applies the remaining sibling instead of restoring the baseline', () => {
    const writes = trackThemeStyleWrites()
    const first = createDocumentConfigHandle()
    first.apply({ direction: 'rtl', theme: 'vibrant' })
    const firstScopeId = document.documentElement.getAttribute('data-tiger-theme-scope')
    const second = createDocumentConfigHandle()
    second.apply({ direction: 'ltr', theme: 'minimal' })
    const secondScopeId = document.documentElement.getAttribute('data-tiger-theme-scope')

    expect(document.documentElement.getAttribute('dir')).toBe('ltr')
    expect(second.themeScope.getCurrentTheme()).toBe('minimal')
    expect(writes()).toEqual([firstScopeId, secondScopeId])

    second.dispose()

    expect(document.documentElement.getAttribute('dir')).toBe('rtl')
    expect(first.themeScope.getCurrentTheme()).toBe('vibrant')
    expect(writes()).toEqual([firstScopeId])

    first.dispose()

    expect(document.documentElement.getAttribute('dir')).toBeNull()
    expect(writes()).toEqual([])
  })

  it('does not write dir when the owner never set a direction', () => {
    document.documentElement.setAttribute('dir', 'rtl')
    const handle = createDocumentConfigHandle()
    handle.apply({ theme: 'vibrant' })

    expect(document.documentElement.getAttribute('dir')).toBe('rtl')

    handle.dispose()

    expect(document.documentElement.getAttribute('dir')).toBe('rtl')
  })

  describe('colorScheme auto', () => {
    let originalMatchMedia: typeof window.matchMedia
    let mediaListeners: Array<(e: MediaQueryListEvent) => void>
    let currentMatches: boolean

    beforeEach(() => {
      mediaListeners = []
      currentMatches = true
      originalMatchMedia = window.matchMedia
      window.matchMedia = ((query: string) =>
        ({
          matches: currentMatches,
          media: query,
          onchange: null,
          addEventListener: (_: string, listener: (e: MediaQueryListEvent) => void) => {
            mediaListeners.push(listener)
          },
          removeEventListener: (_: string, listener: (e: MediaQueryListEvent) => void) => {
            mediaListeners = mediaListeners.filter((item) => item !== listener)
          },
          addListener: () => {},
          removeListener: () => {},
          dispatchEvent: () => true
        }) as unknown as MediaQueryList) as typeof window.matchMedia
    })

    afterEach(() => {
      window.matchMedia = originalMatchMedia
    })

    it('auto does not stamp .dark and dispose restores the previous class', () => {
      const handle = createDocumentConfigHandle()
      const writes = trackThemeStyleWrites()
      handle.apply({ colorScheme: 'auto' })

      expect(document.documentElement.classList.contains('dark')).toBe(false)
      expect(handle.themeScope.getColorScheme()).toBe('auto')
      expect(writes()).toEqual([document.documentElement.getAttribute('data-tiger-theme-scope')])

      handle.dispose()
      expect(document.documentElement.classList.contains('dark')).toBe(false)
      expect(writes()).toEqual([])
      expect(mediaListeners).toEqual([])
    })
  })
})
