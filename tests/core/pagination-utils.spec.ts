import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  createPaginationIdleValidationScheduler,
  formatPageAriaLabel,
  formatPaginationTotal,
  formatBadgeCountLabel,
  getTimePickerLabels,
  getPaginationJumperPage,
  getValidatedPaginationJumperValue,
  resolveTigerLocale,
  getTotalPages,
  getPageRange,
  validateCurrentPage,
  getPageNumbers,
  paginationEllipsisPages,
  normalizePaginationTotal,
  normalizePaginationPageSize
} from '@expcat/tigercat-core'
import { getTimePickerOptionAriaLabel } from '../../packages/core/src/utils/timepicker-utils'
import { defaultTotalText } from '../../packages/core/src/utils/pagination-utils'

describe('pagination-utils', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('normalizes quick jumper values within page bounds', () => {
    expect(getPaginationJumperPage('5', 10)).toBe(5)
    expect(getPaginationJumperPage('99', 10)).toBe(10)
    expect(getPaginationJumperPage('0', 10)).toBe(1)
    expect(getPaginationJumperPage('abc', 10)).toBeNull()
    expect(getValidatedPaginationJumperValue('99', 10)).toBe('10')
    expect(getValidatedPaginationJumperValue('abc', 10)).toBe('')
  })

  it('debounces pagination jumper validation before running the latest callback', () => {
    vi.useFakeTimers()
    const scheduler = createPaginationIdleValidationScheduler({ delay: 100 })
    const first = vi.fn()
    const second = vi.fn()

    scheduler.schedule(first)
    scheduler.schedule(second)

    vi.advanceTimersByTime(99)
    expect(first).not.toHaveBeenCalled()
    expect(second).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('resolves locale loader modules from named exports', async () => {
    const locale = await resolveTigerLocale(() =>
      Promise.resolve({
        zhCN: {
          pagination: {
            jumpToText: '跳至'
          }
        }
      })
    )

    expect(locale?.pagination?.jumpToText).toBe('跳至')
  })

  it('formats pagination variables with Intl numbers and plural category', () => {
    expect(formatPaginationTotal('Total {total} ({plural})', 1, [1, 1], 'en-US')).toBe(
      'Total 1 (one)'
    )
    expect(formatPageAriaLabel('الصفحة {page}', 12, 'ar-SA')).toBe(
      `الصفحة ${new Intl.NumberFormat('ar-SA').format(12)}`
    )
  })

  it('builds Intl formatters only for placeholders the template contains', () => {
    const OriginalNumberFormat = Intl.NumberFormat
    const OriginalPluralRules = Intl.PluralRules
    function buildNumberFormat(...args: ConstructorParameters<typeof Intl.NumberFormat>) {
      return new OriginalNumberFormat(...args)
    }
    function buildPluralRules(...args: ConstructorParameters<typeof Intl.PluralRules>) {
      return new OriginalPluralRules(...args)
    }
    const numberFormat = vi
      .spyOn(Intl, 'NumberFormat')
      .mockImplementation(buildNumberFormat as unknown as typeof Intl.NumberFormat)
    const pluralRules = vi
      .spyOn(Intl, 'PluralRules')
      .mockImplementation(buildPluralRules as unknown as typeof Intl.PluralRules)

    expect(formatPaginationTotal('共 {total} 条', 0, [0, 0], 'zh-CN')).toBe('共 0 条')
    expect(numberFormat).toHaveBeenCalledTimes(1)
    expect(pluralRules).not.toHaveBeenCalled()

    expect(formatBadgeCountLabel('{count} 条通知', 0, 'zh-CN')).toBe('0 条通知')
    expect(numberFormat).toHaveBeenCalledTimes(2)
    expect(pluralRules).not.toHaveBeenCalled()

    expect(formatBadgeCountLabel('{count} notification{plural}', 0, 'en-US')).toBe(
      '0 notifications'
    )
    expect(numberFormat).toHaveBeenCalledTimes(3)
    expect(pluralRules).toHaveBeenCalledTimes(1)

    expect(formatPaginationTotal('{start}–{end} of {total} ({plural})', 0, [0, 0], 'en-US')).toBe(
      '0–0 of 0 (other)'
    )
    expect(numberFormat).toHaveBeenCalledTimes(6)
    expect(pluralRules).toHaveBeenCalledTimes(2)
  })

  it('defaultTotalText uses English Total N items, not Chinese', () => {
    expect(defaultTotalText(240, [1, 20])).toBe('Total 240 items')
    expect(defaultTotalText(240, [1, 20])).not.toBe('共 240 条')
  })

  it('clamps NaN, fractions, and out-of-range pages to finite integers', () => {
    expect(normalizePaginationTotal(-50)).toBe(0)
    expect(normalizePaginationPageSize(NaN)).toBe(10)
    expect(normalizePaginationPageSize(0)).toBe(10)
    expect(getTotalPages(100, 10)).toBe(10)
    expect(getTotalPages(NaN, 10)).toBe(0)
    expect(getTotalPages(100, 0)).toBe(10)
    expect(validateCurrentPage(NaN, 10)).toBe(1)
    expect(validateCurrentPage(1.9, 10)).toBe(1)
    expect(validateCurrentPage(99, 10)).toBe(10)
    expect(validateCurrentPage(Infinity, 10)).toBe(10)
    expect(getPageRange(1, 10, 25)).toEqual([1, 10])
  })

  it('fills a one-page gap instead of inserting ellipsis', () => {
    expect(getPageNumbers(5, 5)).toEqual([1, 2, 3, 4, 5])
    expect(getPageNumbers(1, 1)).toEqual([1])
    expect(getPageNumbers(1, 2)).toEqual([1, 2])
    expect(getPageNumbers(NaN, 10)[0]).toBe(1)
    expect(getPageNumbers(1, 0)).toEqual([])
    expect(getPageNumbers(5, 10, true)).toEqual([1, '...', 4, 5, 6, '...', 10])
  })

  it('keeps ellipsis pages ordered, clamped, and independently allocated', () => {
    const tokens = getPageNumbers(50, 100)
    const first = paginationEllipsisPages(tokens, 1, 100)

    expect(first).toEqual(Array.from({ length: 46 }, (_, index) => index + 2))
    expect(paginationEllipsisPages(tokens, 7, 100)).toEqual(
      Array.from({ length: 47 }, (_, index) => index + 53)
    )
    expect(paginationEllipsisPages([1, '...', 10], 1, 5)).toEqual([2, 3, 4, 5])
    expect(paginationEllipsisPages([1, '...', 10], 1, 0)).toEqual([1])
    expect(paginationEllipsisPages(tokens, 1, 100)).not.toBe(first)
  })

  it('resolves TimePicker labels from locale objects, not language codes', () => {
    expect(getTimePickerLabels('es-ES').selectTime).toBe('Select time')
    expect(
      getTimePickerLabels({ timePicker: { selectTime: 'Seleccionar hora', ok: 'موافق' } }).ok
    ).toBe('موافق')
    expect(getTimePickerOptionAriaLabel(2, 'hour', 'en-US')).toBe('02 Hour')
  })
})
