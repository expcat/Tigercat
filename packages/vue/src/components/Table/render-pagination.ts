import { h, type VNodeChild } from 'vue'
import {
  formatPaginationTotal,
  getBuiltInPaginationContainerClasses,
  getPaginationLabels,
  resolvePaginationDisplayMode,
  type TigerLocale,
  type TigerLocalePagination,
  type PaginationPageSizeOptionItem
} from '@expcat/tigercat-core'
import { Pagination } from '../Pagination'
import type { TableContext, TableInternalProps } from './types'

export interface RenderPaginationOptions {
  locale?: Partial<TigerLocale>
  disableI18n?: boolean
}

export function renderPagination(
  ctx: TableContext,
  props: TableInternalProps,
  view?: RenderPaginationOptions
): VNodeChild {
  const paginationConfig = ctx.paginationConfig.value
  if (props.pagination === false || !ctx.paginationInfo.value || !paginationConfig) {
    return null
  }

  const { totalPages, total } = ctx.paginationInfo.value

  const locale = view?.disableI18n ? undefined : view?.locale
  const labels = getPaginationLabels(locale)
  const localeCode = locale?.locale

  // More than 3 pages: full page-number buttons plus quick jumper;
  // otherwise the simple prev/next indicator (config values override).
  const { simple, showQuickJumper } = resolvePaginationDisplayMode(totalPages, paginationConfig)

  const totalText =
    paginationConfig.totalText ??
    ((value: number, range: [number, number]) =>
      formatPaginationTotal(labels.totalText, value, range, localeCode))

  const pageIndicatorText = paginationConfig.pageIndicatorText

  // When i18n is disabled the Pagination component must not pick up the
  // ConfigProvider locale, so lock every label to the resolved defaults.
  const overrides: Partial<TigerLocalePagination> = view?.disableI18n ? { ...labels } : {}
  if (paginationConfig.prevAriaLabel) overrides.prevPageAriaLabel = paginationConfig.prevAriaLabel
  if (paginationConfig.nextAriaLabel) overrides.nextPageAriaLabel = paginationConfig.nextAriaLabel
  const labelsOverride = Object.keys(overrides).length > 0 ? overrides : undefined

  const pageSizeOptions = (paginationConfig.pageSizeOptions ?? [
    10, 20, 50, 100
  ]) as PaginationPageSizeOptionItem[]
  const pageSizeText = paginationConfig.pageSizeText
  const normalizedPageSizeOptions = pageSizeText
    ? pageSizeOptions.map((option) => {
        if (typeof option === 'number') {
          return { value: option, label: pageSizeText(option) }
        }
        return { value: option.value, label: option.label ?? pageSizeText(option.value) }
      })
    : pageSizeOptions

  return h('div', { class: getBuiltInPaginationContainerClasses() }, [
    h(Pagination, {
      size: props.size ?? 'md',
      align: 'end',
      current: ctx.currentPage.value,
      pageSize: ctx.currentPageSize.value,
      total,
      simple,
      showQuickJumper,
      ellipsisJump: paginationConfig.ellipsisJump,
      showSizeChanger: paginationConfig.showSizeChanger !== false,
      showTotal: paginationConfig.showTotal !== false,
      totalText,
      pageIndicatorText,
      pageSizeOptions: normalizedPageSizeOptions,
      locale,
      labels: labelsOverride,
      onChange: (page: number) => ctx.handlePageChange(page),
      onPageSizeChange: (_page: number, pageSize: number) => ctx.handlePageSizeChange(pageSize)
    })
  ])
}
