import React, {
  useState,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useId
} from 'react'
import { icon20ViewBox } from '@expcat/tigercat-core/icons/picker'
import {
  classNames,
  getTotalPages,
  getPageRange,
  validateCurrentPage,
  getPageNumbers,
  paginationEllipsisPages,
  clampPaginationJump,
  formatPaginationTotal,
  formatPaginationPageIndicator,
  normalizePaginationTotal,
  normalizePaginationPageSize,
  resolvePageSizeOptions,
  createPaginationIdleValidationScheduler,
  getValidatedPaginationJumperValue,
  getLocaleDirection,
  getQuickJumperPrefixClasses,
  getPaginationContainerClasses,
  getPaginationButtonBaseClasses,
  getPaginationEllipsisClasses,
  getQuickJumperInputClasses,
  getPageSizeSelectorClasses,
  getTotalTextClasses,
  getSizeTextClasses,
  getPaginationLabels,
  getImmediateTigerLocale,
  getPaginationJumperPage,
  isLazyTigerLocale,
  resolveTigerLocale,
  mergeTigerLocale,
  type PaginationProps as CorePaginationProps,
  type TigerLocale,
  type TigerLocaleInput
} from '@expcat/tigercat-core'
import { chevronLeftSolidIcon20PathD } from '@expcat/tigercat-core/icons/picker'
import { useTigerConfig } from './tiger-config'

export interface PaginationProps
  extends Omit<CorePaginationProps, 'style'>, Omit<React.HTMLAttributes<HTMLElement>, 'onChange'> {
  style?: React.CSSProperties

  /** Fired on page navigation or correction of an out-of-range controlled page. */
  onChange?: (current: number, pageSize: number) => void
  /**
   * Fired when the page size changes. `current` is the resulting page after the
   * new size is applied (clamped when the previous page fell out of range).
   * A size change does not additionally fire `onChange`.
   */
  onPageSizeChange?: (current: number, pageSize: number) => void

  /**
   * Locale configuration for i18n support
   */
  locale?: TigerLocaleInput
  itemRender?: (page: number, kind: 'page') => React.ReactNode
}

export const Pagination: React.FC<PaginationProps> = ({
  current: controlledCurrent,
  defaultCurrent = 1,
  total = 0,
  pageSize: controlledPageSize,
  defaultPageSize = 10,
  pageSizeOptions = [10, 20, 50, 100],
  showQuickJumper = false,
  showSizeChanger = false,
  showTotal = true,
  totalText,
  simple = false,
  pageIndicatorText,
  size = 'md',
  align = 'center',
  disabled = false,
  hideOnSinglePage = false,
  showLessItems = false,
  ellipsisJump = false,
  itemRender,
  quickJumperValidation,
  className,
  style,
  onChange,
  onPageSizeChange,
  locale,
  labels: labelsOverride,
  ...props
}) => {
  const { 'aria-label': ariaLabelProp, 'aria-labelledby': ariaLabelledbyProp, ...navProps } = props
  const jumperId = useId()
  const config = useTigerConfig()

  const immediateLocale = useMemo(() => getImmediateTigerLocale(locale), [locale])
  const [loadedLocale, setLoadedLocale] = useState<Partial<TigerLocale> | undefined>(
    immediateLocale
  )

  useEffect(() => {
    let active = true
    setLoadedLocale(immediateLocale)

    if (isLazyTigerLocale(locale)) {
      resolveTigerLocale(locale)
        .then((nextLocale) => {
          if (active) setLoadedLocale(nextLocale)
        })
        .catch(() => {
          if (active) setLoadedLocale(immediateLocale)
        })
    }

    return () => {
      active = false
    }
  }, [locale, immediateLocale])

  const resolvedLocale = isLazyTigerLocale(locale) ? loadedLocale : immediateLocale

  // Merge global ConfigProvider locale with the component-level locale
  const mergedLocale = useMemo(
    () => mergeTigerLocale(config.locale, resolvedLocale),
    [config.locale, resolvedLocale]
  )

  // Get resolved locale labels (labelsOverride has highest precedence)
  const labels = useMemo(
    () => getPaginationLabels(mergedLocale, labelsOverride),
    [mergedLocale, labelsOverride]
  )
  const localeCode = mergedLocale?.locale
  const direction = getLocaleDirection(mergedLocale)

  // Internal state for uncontrolled mode
  const [internalCurrent, setInternalCurrent] = useState<number>(defaultCurrent)
  const [internalPageSize, setInternalPageSize] = useState<number>(defaultPageSize)
  const reportedSize = useRef<{
    current: number
    page: number
    size: number
    pages: number
  } | null>(null)
  const [quickJumperValue, setQuickJumperValue] = useState<string>('')
  const quickJumperSchedulerRef = useRef<ReturnType<
    typeof createPaginationIdleValidationScheduler
  > | null>(null)
  const focusIntent = useRef<'prev' | 'next' | 'page' | null>(null)
  const prevRef = useRef<HTMLButtonElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const currentRef = useRef<HTMLButtonElement>(null)

  const currentPage = controlledCurrent !== undefined ? controlledCurrent : internalCurrent
  const rawPageSize = controlledPageSize !== undefined ? controlledPageSize : internalPageSize
  const currentPageSize = normalizePaginationPageSize(rawPageSize)
  const itemTotal = normalizePaginationTotal(total)

  const totalPages = getTotalPages(itemTotal, currentPageSize)
  const validatedCurrentPage = validateCurrentPage(currentPage, totalPages)
  const pageRange = getPageRange(validatedCurrentPage, currentPageSize, itemTotal)

  const handlePageChange = useCallback(
    (page: number, source: 'prev' | 'next' | 'page' = 'page') => {
      if (disabled) return
      const next = validateCurrentPage(page, totalPages)
      focusIntent.current = source
      if (next === validatedCurrentPage) return

      if (controlledCurrent === undefined) {
        setInternalCurrent(next)
      }

      if (next !== controlledCurrent) onChange?.(next, currentPageSize)
    },
    [disabled, validatedCurrentPage, totalPages, controlledCurrent, onChange, currentPageSize]
  )

  useEffect(() => {
    // A parent may recreate onChange while leaving the size correction unacknowledged.
    const reported = reportedSize.current
    if (
      reported &&
      reported.current === controlledCurrent &&
      reported.size === currentPageSize &&
      reported.pages === totalPages &&
      reported.page === validatedCurrentPage
    ) {
      return
    }
    reportedSize.current = null
    if (controlledCurrent === undefined || !Number.isFinite(controlledCurrent)) return
    if (validatedCurrentPage !== controlledCurrent)
      onChange?.(validatedCurrentPage, currentPageSize)
  }, [controlledCurrent, currentPageSize, onChange, totalPages, validatedCurrentPage])

  useEffect(() => {
    if (!quickJumperValidation) {
      quickJumperSchedulerRef.current?.cancel()
      quickJumperSchedulerRef.current = null
      return
    }

    const scheduler = createPaginationIdleValidationScheduler(quickJumperValidation)
    quickJumperSchedulerRef.current = scheduler
    return () => {
      scheduler.cancel()
      if (quickJumperSchedulerRef.current === scheduler) quickJumperSchedulerRef.current = null
    }
  }, [quickJumperValidation])

  useLayoutEffect(() => {
    const intent = focusIntent.current
    if (!intent) return
    focusIntent.current = null
    const target =
      intent === 'prev' ? prevRef.current : intent === 'next' ? nextRef.current : currentRef.current
    target?.focus()
  })

  // Handle page size change
  const handlePageSizeChange = useCallback(
    (newPageSize: number) => {
      if (disabled) return

      const newTotalPages = getTotalPages(itemTotal, newPageSize)
      const newPage = validateCurrentPage(validatedCurrentPage, newTotalPages)

      // Update internal state if uncontrolled
      if (controlledPageSize === undefined) {
        reportedSize.current =
          controlledCurrent !== undefined && controlledCurrent !== newPage
            ? { current: controlledCurrent, page: newPage, size: newPageSize, pages: newTotalPages }
            : null
        setInternalPageSize(newPageSize)
      }
      if (controlledCurrent === undefined && newPage !== validatedCurrentPage) {
        setInternalCurrent(newPage)
      }

      onPageSizeChange?.(newPage, newPageSize)
    },
    [
      disabled,
      itemTotal,
      validatedCurrentPage,
      controlledPageSize,
      controlledCurrent,
      onPageSizeChange
    ]
  )

  // Handle quick jumper submit
  const handleQuickJumperSubmit = useCallback(() => {
    quickJumperSchedulerRef.current?.cancel()
    const page = getPaginationJumperPage(quickJumperValue, totalPages)
    if (page !== null) {
      handlePageChange(page)
    }
    setQuickJumperValue('')
  }, [quickJumperValue, totalPages, handlePageChange])

  const handleQuickJumperChange = useCallback(
    (value: string) => {
      setQuickJumperValue(value)
      quickJumperSchedulerRef.current?.schedule(() => {
        setQuickJumperValue(getValidatedPaginationJumperValue(value, totalPages))
      })
    },
    [totalPages]
  )

  // Handle quick jumper keypress
  const handleQuickJumperKeyPress = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
        handleQuickJumperSubmit()
      }
    },
    [handleQuickJumperSubmit]
  )

  const normalizedPageSizeOptions = useMemo(() => {
    return resolvePageSizeOptions(pageSizeOptions, currentPageSize, labels.itemsPerPageText)
  }, [pageSizeOptions, currentPageSize, labels.itemsPerPageText])

  // Container classes
  const containerClasses = getPaginationContainerClasses(align, className)

  const prevDisabled = validatedCurrentPage <= 1 || disabled
  const nextDisabled = validatedCurrentPage >= totalPages || disabled

  const elements: React.ReactNode[] = []

  // Total text
  if (showTotal) {
    const totalTextFn =
      totalText ||
      ((value: number, range: [number, number]) =>
        formatPaginationTotal(labels.totalText, value, range, localeCode))
    elements.push(
      <span key="total" className={getTotalTextClasses(size)}>
        {totalTextFn(itemTotal, pageRange)}
      </span>
    )
  }

  // Previous button
  elements.push(
    <button
      key="prev"
      ref={prevRef}
      type="button"
      className={getPaginationButtonBaseClasses(size)}
      disabled={prevDisabled}
      onClick={() => handlePageChange(validatedCurrentPage - 1, 'prev')}
      aria-label={labels.prevPageAriaLabel}>
      <svg
        className="h-4 w-4 rtl:-scale-x-100"
        viewBox={icon20ViewBox}
        fill="currentColor"
        aria-hidden="true">
        <path fillRule="evenodd" d={chevronLeftSolidIcon20PathD} clipRule="evenodd" />
      </svg>
    </button>
  )

  if (simple) {
    const indicatorText = pageIndicatorText
      ? pageIndicatorText(validatedCurrentPage, totalPages)
      : formatPaginationPageIndicator(
          labels.pageIndicatorText,
          validatedCurrentPage,
          totalPages,
          localeCode
        )
    elements.push(
      <span
        key="current"
        className={classNames('mx-2 whitespace-nowrap', getSizeTextClasses(size))}>
        {indicatorText}
      </span>
    )
  } else {
    getPageNumbers(validatedCurrentPage, totalPages, showLessItems).forEach(
      (pageNum, index, tokens) => {
        if (pageNum === '...') {
          const hidden = ellipsisJump
            ? paginationEllipsisPages(tokens, index, totalPages).join(',')
            : ''
          elements.push(
            ellipsisJump ? (
              <span key={`ellipsis-${index}`} className="inline-flex items-center">
                <button
                  type="button"
                  className={getPaginationEllipsisClasses(size)}
                  aria-label={labels.jumpToPageAriaLabel}
                  onClick={(event) => {
                    const input = event.currentTarget.parentElement?.querySelector('input')
                    input?.focus()
                  }}
                  disabled={disabled}>
                  ...
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={labels.jumpToPageAriaLabel}
                  className="w-12"
                  disabled={disabled}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return
                    const inputEl = event.currentTarget
                    const next = clampPaginationJump(inputEl.value, totalPages)
                    if (next == null || disabled) return
                    handlePageChange(next)
                    inputEl.value = ''
                  }}
                />
                <span className="sr-only">{hidden}</span>
              </span>
            ) : (
              <span
                key={`ellipsis-${index}`}
                className={getPaginationEllipsisClasses(size)}
                aria-hidden="true">
                ...
              </span>
            )
          )
        } else {
          const isActive = pageNum === validatedCurrentPage
          elements.push(
            <button
              key={`page-${pageNum}`}
              type="button"
              className={getPaginationButtonBaseClasses(size, isActive)}
              disabled={disabled}
              ref={isActive ? currentRef : undefined}
              onClick={() => handlePageChange(pageNum, 'page')}
              aria-current={isActive ? 'page' : undefined}
              aria-label={labels.pageAriaLabel.replace('{page}', String(pageNum))}>
              {itemRender ? itemRender(pageNum, 'page') : String(pageNum)}
            </button>
          )
        }
      }
    )
  }

  // Next button
  elements.push(
    <button
      key="next"
      ref={nextRef}
      type="button"
      className={getPaginationButtonBaseClasses(size)}
      disabled={nextDisabled}
      onClick={() => handlePageChange(validatedCurrentPage + 1, 'next')}
      aria-label={labels.nextPageAriaLabel}>
      <svg
        className="h-4 w-4 -scale-x-100 rtl:scale-x-100"
        viewBox={icon20ViewBox}
        fill="currentColor"
        aria-hidden="true">
        <path fillRule="evenodd" d={chevronLeftSolidIcon20PathD} clipRule="evenodd" />
      </svg>
    </button>
  )

  // Page size selector
  if (showSizeChanger) {
    elements.push(
      <select
        key="size-changer"
        className={getPageSizeSelectorClasses(size)}
        disabled={disabled}
        value={currentPageSize}
        onChange={(e) => handlePageSizeChange(parseInt(e.target.value, 10))}
        aria-label={labels.pageSizeAriaLabel}>
        {normalizedPageSizeOptions.map((sizeOption) => (
          <option key={sizeOption.value} value={sizeOption.value}>
            {sizeOption.label}
          </option>
        ))}
      </select>
    )
  }

  // Quick jumper
  if (showQuickJumper) {
    const sizeText = getSizeTextClasses(size)
    elements.push(
      <label key="jumper-label" htmlFor={jumperId} className={getQuickJumperPrefixClasses(size)}>
        {labels.jumpToText}
      </label>
    )
    elements.push(
      <input
        key="jumper-input"
        id={jumperId}
        type="text"
        inputMode="numeric"
        className={classNames(getQuickJumperInputClasses(size), 'mx-2')}
        disabled={disabled}
        value={quickJumperValue}
        onChange={(e) => handleQuickJumperChange(e.target.value)}
        onKeyDown={handleQuickJumperKeyPress}
        onBlur={handleQuickJumperSubmit}
      />
    )
    elements.push(
      <span key="jumper-label-end" className={sizeText}>
        {labels.pageText}
      </span>
    )
  }

  // Check if should hide on single page (after all hooks to satisfy rules-of-hooks)
  if (hideOnSinglePage && totalPages <= 1) {
    return null
  }

  return (
    <nav
      className={containerClasses}
      {...navProps}
      dir={direction}
      aria-label={ariaLabelProp ?? (ariaLabelledbyProp ? undefined : labels.paginationAriaLabel)}
      aria-labelledby={ariaLabelledbyProp}
      style={style}>
      {!simple ? (
        <span className="sr-only" aria-live="polite">
          {formatPaginationPageIndicator(
            labels.pageIndicatorText,
            validatedCurrentPage,
            totalPages,
            localeCode
          )}
        </span>
      ) : null}
      {elements}
    </nav>
  )
}

export default Pagination
