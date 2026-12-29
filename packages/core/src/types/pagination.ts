/**
 * Pagination component types and interfaces
 */

import type { ComponentSize } from './base'
import type { TigerLocaleInput, TigerLocalePagination } from './locale'

/**
 * Pagination size. Same tokens as {@link ComponentSize}.
 */
export type PaginationSize = ComponentSize

/**
 * Pagination alignment. `left`/`right` are aliases of logical `start`/`end`.
 */
export type PaginationAlign = 'start' | 'center' | 'end' | 'left' | 'right'

/**
 * Page size option type
 */
export interface PaginationPageSizeOption {
  value: number
  label?: string
}

export type PaginationPageSizeOptionItem = number | PaginationPageSizeOption

/**
 * Quick jumper validation scheduling strategy.
 */
export interface PaginationQuickJumperValidationOptions {
  /**
   * Debounce delay before validation is scheduled during idle time.
   * @default 120
   */
  delay?: number

  /**
   * Maximum time to wait for requestIdleCallback before running validation.
   * @default 250
   */
  timeout?: number
}

/**
 * Base pagination props interface
 */
export interface PaginationProps {
  /**
   * Current page number (1-indexed)
   * @default 1
   */
  current?: number

  /**
   * Default current page (for uncontrolled mode)
   * @default 1
   */
  defaultCurrent?: number

  /**
   * Total number of items
   * @default 0
   */
  total?: number

  /**
   * Number of items per page
   * @default 10
   */
  pageSize?: number

  /**
   * Default page size (for uncontrolled mode)
   * @default 10
   */
  defaultPageSize?: number

  /**
   * Available page size options
   * @default [10, 20, 50, 100]
   */
  pageSizeOptions?: PaginationPageSizeOptionItem[]

  /**
   * Whether to show quick jumper (input for page number)
   * @default false
   */
  showQuickJumper?: boolean

  /**
   * Clamp on Enter or blur. Pass {} to also clamp after a pause without changing pages.
   * @default undefined
   */
  quickJumperValidation?: PaginationQuickJumperValidationOptions

  /**
   * Whether to show page size selector
   * @default false
   */
  showSizeChanger?: boolean

  /**
   * Whether to show total count
   * @default true
   */
  showTotal?: boolean

  /**
   * Custom total text renderer
   * @param total - Total number of items
   * @param range - Current page range [start, end]
   * @returns Custom text to display
   */
  totalText?: (total: number, range: [number, number]) => string

  /**
   * Simple mode - only show prev/next buttons
   * @default false
   */
  simple?: boolean

  /**
   * Custom text renderer for the simple-mode page indicator.
   * Defaults to the locale `pageIndicatorText` template.
   * @param current - Current page number
   * @param totalPages - Total number of pages
   */
  pageIndicatorText?: (current: number, totalPages: number) => string

  /**
   * Size of pagination
   * @default 'md'
   */
  size?: PaginationSize

  /**
   * Alignment of pagination
   * @default 'center'
   */
  align?: PaginationAlign

  /**
   * Whether pagination is disabled
   * @default false
   */
  disabled?: boolean

  /**
   * Whether to hide pagination on single page
   * @default false
   */
  hideOnSinglePage?: boolean

  /**
   * Whether to show fewer page buttons around current page
   * @default false
   */
  showLessItems?: boolean
  /**
   * Ellipsis opens a page jump. The value is clamped with the quick jumper.
   * @default false
   */
  ellipsisJump?: boolean

  /**
   * Additional CSS classes
   */
  className?: string

  /**
   * Custom styles
   */
  style?: Record<string, string | number>

  /**
   * Locale configuration. Accepts a sync locale, promise, or lazy loader.
   */
  locale?: TigerLocaleInput

  /**
   * Flat custom-text overrides for single-language use (no i18n needed).
   * Takes precedence over `locale` and global ConfigProvider text.
   */
  labels?: Partial<TigerLocalePagination>
}
