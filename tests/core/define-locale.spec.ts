import { describe, it, expect } from 'vitest'
import { defineLocale, type TigerLocale } from '@expcat/tigercat-core'
import { enUS } from '@expcat/tigercat-core/locales/en-US'

describe('defineLocale()', () => {
  it('returns the enUS baseline as-is when called without overrides', () => {
    const locale = defineLocale({}, enUS)
    expect(locale.common?.okText).toBe(enUS.common?.okText)
    expect(locale.pagination?.totalText).toBe(enUS.pagination?.totalText)
    expect(locale.table?.searchButtonText).toBe(enUS.table?.searchButtonText)
    expect(locale.taskBoard?.boardAriaLabel).toBe(enUS.taskBoard?.boardAriaLabel)
  })

  it('does not mutate the source enUS preset', () => {
    const before = JSON.stringify(enUS)
    defineLocale({ common: { okText: 'OK!' }, pagination: { totalText: '{total}' } }, enUS)
    expect(JSON.stringify(enUS)).toBe(before)
  })

  it('deep-merges existing sections and keeps unknown sections and array replacements', () => {
    const overrides = {
      common: { okText: 'はい' },
      drawer: { closeAriaLabel: '閉じる' },
      table: { searchButtonText: '探す' },
      pagination: { totalText: '{total} 件' },
      customSection: { label: 'Custom section', items: ['first', 'second'] }
    } as Partial<TigerLocale>
    const locale = defineLocale(overrides, enUS)
    // Overridden fields take the new value
    expect(locale.common?.okText).toBe('はい')
    expect(locale.drawer?.closeAriaLabel).toBe('閉じる')
    expect(locale.pagination?.totalText).toBe('{total} 件')
    expect(locale.table?.searchButtonText).toBe('探す')
    // Unspecified siblings still inherit from enUS
    expect(locale.common?.cancelText).toBe(enUS.common?.cancelText)
    expect(locale.drawer?.resizeAriaLabel).toBe(enUS.drawer?.resizeAriaLabel)
    expect(locale.drawer?.dialogAriaLabel).toBe(enUS.drawer?.dialogAriaLabel)
    expect(locale.pagination?.itemsPerPageText).toBe(enUS.pagination?.itemsPerPageText)
    expect(locale.table?.emptyText).toBe(enUS.table?.emptyText)
    // Untouched sections are preserved from enUS
    expect(locale.modal?.closeAriaLabel).toBe(enUS.modal?.closeAriaLabel)
    expect(locale.formWizard?.finishText).toBe(enUS.formWizard?.finishText)
    // A genuinely absent section key is kept verbatim on the result
    expect('customSection' in enUS).toBe(false)
    expect(locale).toHaveProperty('customSection', {
      label: 'Custom section',
      items: ['first', 'second']
    })

    const reoverridden = defineLocale(
      { customSection: { items: ['only'] } } as Partial<TigerLocale>,
      locale
    )
    expect(reoverridden).toHaveProperty('customSection.items', ['only'])
  })

  it('skips undefined leaves so consumers can build overrides incrementally', () => {
    const locale = defineLocale(
      {
        common: { okText: undefined, cancelText: 'キャンセル' }
      },
      enUS
    )
    expect(locale.common?.okText).toBe(enUS.common?.okText)
    expect(locale.common?.cancelText).toBe('キャンセル')
  })

  it('preserves explicit null as a reset signal', () => {
    const locale = defineLocale(
      {
        // @ts-expect-error — null is explicitly testing the override semantic
        common: { okText: null }
      },
      enUS
    )
    expect(locale.common?.okText).toBeNull()
  })

  it('returns a fresh object on every call (no shared references)', () => {
    const a = defineLocale({ common: { okText: 'A' } }, enUS)
    const b = defineLocale({ common: { okText: 'B' } }, enUS)
    expect(a).not.toBe(b)
    expect(a.common).not.toBe(b.common)
    expect(a.common?.okText).toBe('A')
    expect(b.common?.okText).toBe('B')
  })
})
