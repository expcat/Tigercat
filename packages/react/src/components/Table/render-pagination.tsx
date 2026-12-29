import React from 'react'
import {
  formatPaginationTotal,
  getBuiltInPaginationContainerClasses,
  getPaginationLabels,
  resolvePaginationDisplayMode,
  type TigerLocale,
  type TigerLocalePagination,
  type PaginationConfig,
  type PaginationPageSizeOptionItem
} from '@expcat/tigercat-core'
import { Pagination } from '../Pagination'
import type { TableContext } from './types'

export interface RenderPaginationViewProps {
  pagination: PaginationConfig | false | undefined
  locale?: Partial<TigerLocale>
  disableI18n?: boolean
  size?: 'sm' | 'md' | 'lg'
}

export function renderPagination(
  ctx: TableContext,
  view: RenderPaginationViewProps
): React.ReactNode {
  const { pagination } = view
  const paginationConfig = ctx.paginationConfig
  if (pagination === false || !ctx.paginationInfo || !paginationConfig) {
    return null
  }

  const { totalPages, total } = ctx.paginationInfo
  const locale = view.disableI18n ? undefined : view.locale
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
  const overrides: Partial<TigerLocalePagination> = view.disableI18n ? { ...labels } : {}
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

  return (
    <div className={getBuiltInPaginationContainerClasses()}>
      <Pagination
        size={view.size ?? 'md'}
        align="end"
        current={ctx.currentPage}
        pageSize={ctx.currentPageSize}
        total={total}
        simple={simple}
        showQuickJumper={showQuickJumper}
        ellipsisJump={paginationConfig.ellipsisJump}
        showSizeChanger={paginationConfig.showSizeChanger !== false}
        showTotal={paginationConfig.showTotal !== false}
        totalText={totalText}
        pageIndicatorText={pageIndicatorText}
        pageSizeOptions={normalizedPageSizeOptions}
        locale={locale}
        labels={labelsOverride}
        onChange={(page) => ctx.handlePageChange(page)}
        onPageSizeChange={(_page, pageSize) => ctx.handlePageSizeChange(pageSize)}
      />
    </div>
  )
}
