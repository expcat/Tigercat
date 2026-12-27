import {
  defineComponent,
  computed,
  ref,
  watch,
  onBeforeUnmount,
  PropType,
  h,
  useId,
  type VNodeChild
} from 'vue'
import { icon20ViewBox } from '@expcat/tigercat-core/icons/picker'
import {
  classNames,
  coerceClassValue,
  mergeStyleValues,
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
  getQuickJumperPrefixClasses,
  getPaginationContainerClasses,
  getPaginationButtonBaseClasses,
  getPaginationEllipsisClasses,
  getQuickJumperInputClasses,
  getPageSizeSelectorClasses,
  getTotalTextClasses,
  getSizeTextClasses,
  getPaginationLabels,
  getLocaleDirection,
  createPaginationIdleValidationScheduler,
  getImmediateTigerLocale,
  getPaginationJumperPage,
  getValidatedPaginationJumperValue,
  isLazyTigerLocale,
  resolveTigerLocale,
  mergeTigerLocale,
  type PaginationSize,
  type PaginationAlign,
  type PaginationPageSizeOptionItem,
  type PaginationIdleValidationScheduler,
  type TigerLocale,
  type TigerLocaleInput,
  type TigerLocalePagination
} from '@expcat/tigercat-core'
import { chevronLeftSolidIcon20PathD } from '@expcat/tigercat-core/icons/picker'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'

export type PaginationProps = VuePaginationProps

export interface VuePaginationProps {
  current?: number
  defaultCurrent?: number
  total?: number
  pageSize?: number
  defaultPageSize?: number
  pageSizeOptions?: PaginationPageSizeOptionItem[]
  showQuickJumper?: boolean
  quickJumperValidation?: {
    delay?: number
    timeout?: number
  }
  showSizeChanger?: boolean
  showTotal?: boolean
  totalText?: (total: number, range: [number, number]) => string
  simple?: boolean
  pageIndicatorText?: (current: number, totalPages: number) => string
  size?: PaginationSize
  align?: PaginationAlign
  disabled?: boolean
  hideOnSinglePage?: boolean
  showLessItems?: boolean
  ellipsisJump?: boolean
  itemRender?: (page: number, kind: string) => VNodeChild
  className?: string
  style?: Record<string, unknown>
  /**
   * Locale configuration for i18n support
   */
  locale?: TigerLocaleInput
  /**
   * Flat custom-text overrides for single-language use (no i18n needed).
   * Takes precedence over `locale` and global ConfigProvider text.
   */
  labels?: Partial<TigerLocalePagination>
}

export const Pagination = defineComponent({
  name: 'TigerPagination',
  inheritAttrs: false,
  props: {
    /**
     * Current page number (1-indexed)
     * @default 1
     */
    current: {
      type: Number,
      default: undefined
    },
    /**
     * Default current page (for uncontrolled mode)
     * @default 1
     */
    defaultCurrent: {
      type: Number,
      default: 1
    },
    /**
     * Total number of items
     * @default 0
     */
    total: {
      type: Number,
      default: 0
    },
    /**
     * Number of items per page
     * @default 10
     */
    pageSize: {
      type: Number,
      default: undefined
    },
    /**
     * Default page size (for uncontrolled mode)
     * @default 10
     */
    defaultPageSize: {
      type: Number,
      default: 10
    },
    /**
     * Available page size options
     * @default [10, 20, 50, 100]
     */
    pageSizeOptions: {
      type: Array as PropType<PaginationPageSizeOptionItem[]>,
      default: () => [10, 20, 50, 100]
    },
    /**
     * Whether to show quick jumper (input for page number)
     * @default false
     */
    showQuickJumper: {
      type: Boolean,
      default: false
    },
    /**
     * Whether to show page size selector
     * @default false
     */
    showSizeChanger: {
      type: Boolean,
      default: false
    },
    /**
     * Whether to show total count
     * @default true
     */
    showTotal: {
      type: Boolean,
      default: true
    },
    /**
     * Custom total text renderer
     */
    totalText: {
      type: Function as PropType<(total: number, range: [number, number]) => string>,
      default: undefined
    },
    /**
     * Simple mode - only show prev/next buttons
     * @default false
     */
    simple: {
      type: Boolean,
      default: false
    },
    /**
     * Custom text renderer for the simple-mode page indicator.
     * Defaults to `{current} / {totalPages}` when not provided.
     */
    pageIndicatorText: {
      type: Function as PropType<(current: number, totalPages: number) => string>,
      default: undefined
    },
    /**
     * Size of pagination
     * @default 'md'
     */
    size: {
      type: String as PropType<PaginationSize>,
      default: 'md' as PaginationSize
    },
    /**
     * Alignment of pagination
     * @default 'center'
     */
    align: {
      type: String as PropType<PaginationAlign>,
      default: 'center' as PaginationAlign
    },
    /**
     * Whether pagination is disabled
     * @default false
     */
    disabled: {
      type: Boolean,
      default: false
    },
    /**
     * Whether to hide pagination on single page
     * @default false
     */
    hideOnSinglePage: {
      type: Boolean,
      default: false
    },
    /**
     * Whether to show less items (affects page number range)
     * @default false
     */
    ellipsisJump: { type: Boolean, default: false },
    itemRender: {
      type: Function as PropType<(page: number, kind: string) => VNodeChild>,
      default: undefined
    },
    showLessItems: {
      type: Boolean,
      default: false
    },
    /**
     * Additional CSS classes
     */
    className: {
      type: String,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, unknown>>,
      default: undefined
    },
    /**
     * Locale configuration for i18n support
     */
    locale: {
      type: [Object, Function] as PropType<TigerLocaleInput>,
      default: undefined
    },
    /**
     * Flat custom-text overrides for single-language use (no i18n needed).
     */
    labels: {
      type: Object as PropType<Partial<TigerLocalePagination>>,
      default: undefined
    },
    quickJumperValidation: {
      type: Object as PropType<{
        delay?: number
        timeout?: number
      }>,
      default: undefined
    }
  },
  // `change` reports navigation and independent corrections of a controlled page.
  // `page-size-change` already carries the resulting page for a size selection.
  emits: ['update:current', 'update:pageSize', 'change', 'page-size-change'],
  setup(props, { emit, attrs }) {
    const attrsRecord = attrs as Record<string, unknown>
    const attrsClass = (attrsRecord as { class?: unknown }).class
    const attrsStyle = (attrsRecord as { style?: unknown }).style

    const config = useTigerConfig()

    const resolvedLocale = ref<Partial<TigerLocale> | undefined>(
      getImmediateTigerLocale(props.locale)
    )
    let localeResolveId = 0
    let disposed = false

    watch(
      () => props.locale,
      (locale) => {
        const resolveId = ++localeResolveId
        const immediateLocale = getImmediateTigerLocale(locale)
        resolvedLocale.value = immediateLocale

        if (!isLazyTigerLocale(locale)) return

        resolveTigerLocale(locale)
          .then((nextLocale) => {
            if (!disposed && resolveId === localeResolveId) {
              resolvedLocale.value = nextLocale
            }
          })
          .catch(() => {
            if (!disposed && resolveId === localeResolveId) {
              resolvedLocale.value = immediateLocale
            }
          })
      },
      { immediate: true }
    )

    // Merge global ConfigProvider locale with the component-level locale
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, resolvedLocale.value))

    // Get resolved locale labels (props.labels has highest precedence)
    const labels = computed(() => getPaginationLabels(mergedLocale.value, props.labels))
    const localeCode = computed(() => mergedLocale.value?.locale)
    const isRtl = computed(() => getLocaleDirection(mergedLocale.value) === 'rtl')
    const jumperId = `tiger-pagination-jumper-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

    // Internal state for uncontrolled mode
    const internalCurrent = ref<number>(props.defaultCurrent)
    const internalPageSize = ref<number>(props.defaultPageSize)
    let reportedSize: { current: number; page: number; size: number; pages: number } | undefined

    // Quick jumper input value
    const quickJumperValue = ref<string>('')
    let quickJumperScheduler: PaginationIdleValidationScheduler | undefined

    watch(
      () => props.quickJumperValidation,
      (options) => {
        quickJumperScheduler?.cancel()
        quickJumperScheduler = options
          ? createPaginationIdleValidationScheduler(options)
          : undefined
      },
      { immediate: true }
    )

    onBeforeUnmount(() => {
      disposed = true
      quickJumperScheduler?.cancel()
    })

    // Computed current page (controlled or uncontrolled)
    const currentPage = computed(() => {
      return props.current !== undefined ? props.current : internalCurrent.value
    })

    const currentPageSize = computed(() =>
      normalizePaginationPageSize(
        props.pageSize !== undefined ? props.pageSize : internalPageSize.value
      )
    )

    const itemTotal = computed(() => normalizePaginationTotal(props.total))

    const totalPages = computed(() => getTotalPages(itemTotal.value, currentPageSize.value))

    const validatedCurrentPage = computed(() =>
      validateCurrentPage(currentPage.value, totalPages.value)
    )

    const pageRange = computed(() =>
      getPageRange(validatedCurrentPage.value, currentPageSize.value, itemTotal.value)
    )

    watch(
      () => [props.current, totalPages.value, currentPageSize.value] as const,
      () => {
        const reported = reportedSize
        reportedSize = undefined
        const current = props.current
        if (current === undefined || !Number.isFinite(current)) return
        const next = validatedCurrentPage.value
        // Keep v-model in sync even if the size listener already accepted the page.
        const alreadyReported =
          reported &&
          reported.size === currentPageSize.value &&
          reported.pages === totalPages.value &&
          reported.page === next &&
          (reported.current === current || current === next)
        if (next === current && !alreadyReported) return
        emit('update:current', next)
        if (!alreadyReported) emit('change', next, currentPageSize.value)
      },
      { immediate: true }
    )

    // Check if should hide on single page
    const shouldHide = computed(() => {
      return props.hideOnSinglePage && totalPages.value <= 1
    })

    // Handle page change
    const handlePageChange = (page: number) => {
      if (props.disabled) return
      const next = validateCurrentPage(page, totalPages.value)
      if (next === validatedCurrentPage.value) return

      if (props.current === undefined) {
        internalCurrent.value = next
      }

      emit('update:current', next)
      emit('change', next, currentPageSize.value)
    }

    // Handle page size change
    const handlePageSizeChange = (newPageSize: number) => {
      if (props.disabled) return

      const newTotalPages = getTotalPages(itemTotal.value, newPageSize)
      const newPage = validateCurrentPage(validatedCurrentPage.value, newTotalPages)

      // Update internal state if uncontrolled
      if (props.pageSize === undefined) {
        reportedSize =
          props.current !== undefined &&
          props.current !== newPage &&
          newPageSize !== currentPageSize.value
            ? { current: props.current, page: newPage, size: newPageSize, pages: newTotalPages }
            : undefined
        internalPageSize.value = newPageSize
      }
      if (props.current === undefined && newPage !== validatedCurrentPage.value) {
        internalCurrent.value = newPage
      }

      // Emit events
      emit('update:pageSize', newPageSize)
      emit('page-size-change', newPage, newPageSize)

      // When the displayed page hasn't followed the selection, request it directly.
      if (newPage !== validatedCurrentPage.value) {
        reportedSize = undefined
        emit('update:current', newPage)
      }
    }

    // Handle quick jumper submit
    const handleQuickJumperSubmit = () => {
      quickJumperScheduler?.cancel()
      const page = getPaginationJumperPage(quickJumperValue.value, totalPages.value)
      if (page !== null) {
        handlePageChange(page)
      }
      quickJumperValue.value = ''
    }

    const handleQuickJumperInput = (value: string) => {
      quickJumperValue.value = value
      quickJumperScheduler?.schedule(() => {
        quickJumperValue.value = getValidatedPaginationJumperValue(value, totalPages.value)
      })
    }

    // Handle quick jumper keypress
    const handleQuickJumperKeypress = (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        handleQuickJumperSubmit()
      }
    }

    // Container classes
    const containerClasses = computed(() => {
      return classNames(
        getPaginationContainerClasses(props.align),
        props.className,
        coerceClassValue(attrsClass)
      )
    })

    const mergedStyle = computed(() => mergeStyleValues(attrsStyle, props.style))

    const normalizedPageSizeOptions = computed(() =>
      resolvePageSizeOptions(
        props.pageSizeOptions || [],
        currentPageSize.value,
        labels.value.itemsPerPageText
      )
    )

    return () => {
      if (shouldHide.value) {
        return null
      }

      const elements: VNodeChild[] = []
      const size = props.size
      const page = validatedCurrentPage.value
      const pages = totalPages.value
      const prevDisabled = page <= 1 || props.disabled
      const nextDisabled = page >= pages || props.disabled

      if (!props.simple) {
        elements.push(
          h(
            'span',
            { class: 'sr-only', 'aria-live': 'polite' },
            formatPaginationPageIndicator(
              labels.value.pageIndicatorText,
              page,
              pages,
              localeCode.value
            )
          )
        )
      }

      // Total text
      if (props.showTotal) {
        const totalTextFn =
          props.totalText ||
          ((value: number, range: [number, number]) =>
            formatPaginationTotal(labels.value.totalText, value, range, localeCode.value))
        elements.push(
          h(
            'span',
            { class: getTotalTextClasses(size) },
            totalTextFn(itemTotal.value, pageRange.value)
          )
        )
      }

      // Previous button
      elements.push(
        h(
          'button',
          {
            type: 'button',
            class: getPaginationButtonBaseClasses(size),
            disabled: prevDisabled,
            onClick: () => handlePageChange(page - 1),
            'aria-label': labels.value.prevPageAriaLabel
          },
          h(
            'svg',
            {
              class: 'h-4 w-4 rtl:-scale-x-100',
              viewBox: icon20ViewBox,
              fill: 'currentColor',
              'aria-hidden': 'true'
            },
            h('path', {
              'fill-rule': 'evenodd',
              d: chevronLeftSolidIcon20PathD,
              'clip-rule': 'evenodd'
            })
          )
        )
      )

      if (props.simple) {
        const indicatorText = props.pageIndicatorText
          ? props.pageIndicatorText(page, pages)
          : formatPaginationPageIndicator(
              labels.value.pageIndicatorText,
              page,
              pages,
              localeCode.value
            )
        elements.push(
          h(
            'span',
            { class: classNames('mx-2 whitespace-nowrap', getSizeTextClasses(size)) },
            indicatorText
          )
        )
      } else {
        getPageNumbers(page, pages, props.showLessItems).forEach((pageNum, tokenIndex, tokens) => {
          if (pageNum === '...') {
            const hidden = props.ellipsisJump
              ? paginationEllipsisPages(tokens, tokenIndex, pages).join(',')
              : ''
            elements.push(
              props.ellipsisJump
                ? h('span', { class: 'inline-flex items-center' }, [
                    h(
                      'button',
                      {
                        type: 'button',
                        class: getPaginationEllipsisClasses(size),
                        'aria-label': labels.value.jumpToPageAriaLabel,
                        disabled: props.disabled,
                        onClick: (event: MouseEvent) => {
                          const input = (
                            event.currentTarget as HTMLElement
                          ).parentElement?.querySelector('input')
                          input?.focus()
                        }
                      },
                      '...'
                    ),
                    h('input', {
                      type: 'text',
                      inputmode: 'numeric',
                      class: 'w-12',
                      'aria-label': labels.value.jumpToPageAriaLabel,
                      disabled: props.disabled,
                      onKeydown: (event: KeyboardEvent) => {
                        if (event.key !== 'Enter') return
                        const inputEl = event.currentTarget as HTMLInputElement
                        const next = clampPaginationJump(inputEl.value, pages)
                        if (next == null || props.disabled) return
                        handlePageChange(next)
                        inputEl.value = ''
                      }
                    }),
                    h('span', { class: 'sr-only' }, hidden)
                  ])
                : h(
                    'span',
                    { class: getPaginationEllipsisClasses(size), 'aria-hidden': 'true' },
                    '...'
                  )
            )
          } else {
            const isActive = pageNum === page
            elements.push(
              h(
                'button',
                {
                  type: 'button',
                  class: getPaginationButtonBaseClasses(size, isActive),
                  disabled: props.disabled,
                  onClick: () => handlePageChange(pageNum),
                  'aria-current': isActive ? 'page' : undefined,
                  'aria-label': labels.value.pageAriaLabel.replace('{page}', String(pageNum))
                },
                props.itemRender?.(pageNum, 'page') ?? String(pageNum)
              )
            )
          }
        })
      }

      // Next button
      elements.push(
        h(
          'button',
          {
            type: 'button',
            class: getPaginationButtonBaseClasses(size),
            disabled: nextDisabled,
            onClick: () => handlePageChange(page + 1),
            'aria-label': labels.value.nextPageAriaLabel
          },
          h(
            'svg',
            {
              class: 'h-4 w-4 -scale-x-100 rtl:scale-x-100',
              viewBox: icon20ViewBox,
              fill: 'currentColor',
              'aria-hidden': 'true'
            },
            h('path', {
              'fill-rule': 'evenodd',
              d: chevronLeftSolidIcon20PathD,
              'clip-rule': 'evenodd'
            })
          )
        )
      )

      // Page size selector
      if (props.showSizeChanger) {
        elements.push(
          h(
            'select',
            {
              class: getPageSizeSelectorClasses(size),
              disabled: props.disabled,
              value: currentPageSize.value,
              onChange: (e: Event) => {
                handlePageSizeChange(parseInt((e.target as HTMLSelectElement).value, 10))
              },
              'aria-label': labels.value.pageSizeAriaLabel
            },
            normalizedPageSizeOptions.value.map((sizeOption) =>
              h('option', { value: sizeOption.value, key: sizeOption.value }, sizeOption.label)
            )
          )
        )
      }

      // Quick jumper
      if (props.showQuickJumper) {
        const sizeText = getSizeTextClasses(size)
        elements.push(
          h(
            'label',
            { class: getQuickJumperPrefixClasses(size), for: jumperId },
            labels.value.jumpToText
          )
        )
        elements.push(
          h('input', {
            id: jumperId,
            type: 'text',
            inputmode: 'numeric',
            class: classNames(getQuickJumperInputClasses(size), 'mx-2'),
            disabled: props.disabled,
            value: quickJumperValue.value,
            onInput: (e: Event) => {
              handleQuickJumperInput((e.target as HTMLInputElement).value)
            },
            onKeydown: handleQuickJumperKeypress,
            onBlur: handleQuickJumperSubmit
          })
        )
        elements.push(h('span', { class: sizeText }, labels.value.pageText))
      }

      const {
        class: _class,
        style: _style,
        'aria-label': ariaLabelAttr,
        ...restAttrs
      } = attrsRecord as {
        class?: unknown
        style?: unknown
        'aria-label'?: unknown
      } & Record<string, unknown>

      return h(
        'nav',
        {
          ...restAttrs,
          class: containerClasses.value,
          ...styleProp(mergedStyle.value),
          dir: isRtl.value ? 'rtl' : 'ltr',
          'aria-label':
            typeof ariaLabelAttr === 'string' ? ariaLabelAttr : labels.value.paginationAriaLabel
        },
        elements
      )
    }
  }
})

export default Pagination
