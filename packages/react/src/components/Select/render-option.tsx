import React, { useEffect, useRef, useState } from 'react'
import {
  getSelectOptionClasses,
  selectEmptyStateClasses,
  selectGroupLabelClasses,
  selectListboxClasses,
  getCreateSelectOptionLabel,
  getPickerOptionAria,
  getSelectVirtualRowHeight,
  getSelectVirtualWindow,
  variableSizeStrategy,
  scrollTopForVirtualAlign,
  getSelectRowIndexForOption,
  buildSelectListRows,
  isOptionGroup,
  shouldVirtualizeSelectList,
  type SelectListRow,
  type SelectOption,
  type SelectOptions
} from '@expcat/tigercat-core'
import { SelectCheckIcon } from './icons'
import type { SelectRenderContext } from './types'

function OptionRow({
  ctx,
  row
}: {
  ctx: SelectRenderContext
  row: Extract<SelectListRow, { kind: 'option' }>
}) {
  const option = row.option
  const selected = ctx.isSelected(option)
  const active = row.optionIndex === ctx.activeIndex
  const displayLabel = row.isCreate
    ? getCreateSelectOptionLabel(option, ctx.createOptionLabel)
    : option.label
  const optionAria = getPickerOptionAria({
    selected,
    disabled: !!option.disabled
  })
  const custom = ctx.renderOption?.({
    value: option.value,
    label: displayLabel,
    disabled: option.disabled,
    selected,
    active
  })

  return (
    <div
      id={ctx.getOptionId(row.optionIndex)}
      data-option-index={row.optionIndex}
      data-active={active ? '' : undefined}
      {...optionAria}
      className={getSelectOptionClasses({
        isSelected: selected,
        isDisabled: !!option.disabled,
        isActive: active,
        size: ctx.size
      })}
      onMouseEnter={() => {
        if (!option.disabled) ctx.setActiveIndex(row.optionIndex)
      }}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => ctx.selectOption(option)}>
      {custom ?? (
        <span className="flex items-center justify-between w-full gap-2">
          <span className="min-w-0">
            <span className="block truncate">{displayLabel}</span>
            {option.description ? (
              <span className="block truncate text-xs text-[var(--tiger-text-secondary)]">
                {option.description}
              </span>
            ) : null}
          </span>
          {selected ? <SelectCheckIcon /> : null}
        </span>
      )}
    </div>
  )
}

interface SelectRowGroup {
  id: number
  label: string
}

function buildRowGroups(source: SelectOptions): (SelectRowGroup | undefined)[] {
  const groups: (SelectRowGroup | undefined)[] = []
  let rowIndex = 0
  for (const item of source) {
    if (isOptionGroup(item)) {
      const group = { id: rowIndex, label: item.label }
      groups[rowIndex] = group
      rowIndex += 1
      for (let i = 0; i < item.options.length; i += 1) {
        groups[rowIndex] = group
        rowIndex += 1
      }
    } else {
      rowIndex += 1
    }
  }
  return groups
}

function renderRows(
  ctx: SelectRenderContext,
  rows: SelectListRow[],
  groupAt: readonly (SelectRowGroup | undefined)[],
  offset = 0
) {
  const nodes: React.ReactNode[] = []
  let bucket: {
    key: string
    group: SelectRowGroup
    header: boolean
    children: React.ReactNode[]
  } | null = null
  const flush = () => {
    if (!bucket) return
    nodes.push(
      <div key={bucket.key} role="group" aria-label={bucket.group.label}>
        <div className={bucket.header ? selectGroupLabelClasses : 'sr-only'} aria-hidden="true">
          {bucket.group.label}
        </div>
        {bucket.children}
      </div>
    )
    bucket = null
  }
  rows.forEach((row, localIndex) => {
    if (row.kind === 'group') {
      flush()
      bucket = {
        key: row.key,
        group: groupAt[offset + localIndex] ?? {
          id: offset + localIndex,
          label: row.label
        },
        header: true,
        children: []
      }
      return
    }
    const group = groupAt[offset + localIndex]
    if (bucket && bucket.group !== group) flush()
    if (group && !bucket) {
      bucket = { key: `wrap-${row.key}`, group, header: false, children: [] }
    }
    const option = <OptionRow key={row.key} ctx={ctx} row={row} />
    if (bucket) bucket.children.push(option)
    else nodes.push(option)
  })
  flush()
  return nodes
}

function listMaxStyle(listHeight: number): React.CSSProperties {
  return {
    maxHeight: `min(${listHeight}px, var(--tiger-overlay-available-height, ${listHeight}px))`
  }
}

function VirtualSelectRows({
  ctx,
  rows,
  groupAt
}: {
  ctx: SelectRenderContext
  rows: SelectListRow[]
  groupAt: readonly (SelectRowGroup | undefined)[]
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [mounted, setMounted] = useState(false)
  const rafRef = useRef<number | undefined>(undefined)
  const activeRowIndex = getSelectRowIndexForOption(rows, ctx.activeIndex)
  const { startIndex, endIndex, offsetTop, totalHeight } = getSelectVirtualWindow({
    rows,
    scrollTop,
    listHeight: ctx.listHeight,
    size: ctx.size
  })
  const activeHeight =
    activeRowIndex >= 0 ? getSelectVirtualRowHeight(ctx.size, rows[activeRowIndex]?.kind) : 0
  const activeOutside =
    activeRowIndex >= 0 && (activeRowIndex < startIndex || activeRowIndex > endIndex)
  const activeOffset = (() => {
    if (!activeOutside) return 0
    let offset = 0
    for (let i = 0; i < activeRowIndex; i += 1) {
      offset += getSelectVirtualRowHeight(ctx.size, rows[i]?.kind)
    }
    return offset
  })()

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    const el = containerRef.current
    if (!el || ctx.activeIndex < 0) return
    const rowIndex = getSelectRowIndexForOption(rows, ctx.activeIndex)
    if (rowIndex < 0) return
    const strategy = variableSizeStrategy(
      (i) => getSelectVirtualRowHeight(ctx.size, rows[i]?.kind),
      rows.length
    )
    const hasGroup = rows.some((row) => row.kind === 'group')
    let groupHeight = 0
    for (let i = rowIndex - 1; hasGroup && i >= 0; i -= 1) {
      if (rows[i]?.kind === 'group') {
        groupHeight = getSelectVirtualRowHeight(ctx.size, 'group')
        break
      }
    }
    let next = scrollTopForVirtualAlign({
      scrollTop: el.scrollTop,
      viewport: ctx.listHeight,
      offset: strategy.getItemOffset(rowIndex),
      size: strategy.getItemHeight(rowIndex),
      align: 'auto'
    })
    if (hasGroup && ctx.listHeight > 0) {
      const itemEnd = strategy.getItemOffset(rowIndex) + strategy.getItemHeight(rowIndex)
      if (strategy.getItemOffset(rowIndex) < next + groupHeight) {
        next = Math.max(0, strategy.getItemOffset(rowIndex) - groupHeight)
      } else if (itemEnd > next + ctx.listHeight) {
        next = Math.max(0, itemEnd - ctx.listHeight)
      }
    }
    if (next !== el.scrollTop) {
      el.scrollTop = next
      setScrollTop(next)
    }
  }, [activeHeight, ctx.activeIndex, ctx.listHeight, ctx.size, rows])

  useEffect(
    () => () => {
      if (rafRef.current !== undefined) cancelAnimationFrame(rafRef.current)
    },
    []
  )

  const visible = rows.slice(startIndex, endIndex + 1)

  return (
    <div
      ref={containerRef}
      data-tiger-select-virtual=""
      className={selectListboxClasses}
      style={listMaxStyle(ctx.listHeight)}
      {...ctx.listboxAria}
      aria-multiselectable={ctx.multiple ? true : undefined}
      aria-busy={ctx.loading || undefined}
      onScroll={(event) => {
        const top = event.currentTarget.scrollTop
        if (rafRef.current !== undefined) cancelAnimationFrame(rafRef.current)
        rafRef.current = requestAnimationFrame(() => setScrollTop(top))
      }}>
      <div style={{ height: `${totalHeight}px`, position: 'relative' }}>
        <div
          style={
            mounted
              ? { position: 'relative', top: `${offsetTop}px` }
              : { transform: `translateY(${offsetTop}px)` }
          }>
          {renderRows(ctx, visible, groupAt, startIndex)}
        </div>
        {activeOutside ? (
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              transform: `translateY(${activeOffset}px)`
            }}>
            {renderRows(ctx, [rows[activeRowIndex] as SelectListRow], groupAt, activeRowIndex)}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function hasSelectOptionRows(ctx: SelectRenderContext): boolean {
  return buildSelectListRows(ctx.filteredOptions, ctx.creatableOption).some(
    (row) => row.kind === 'option'
  )
}

export function renderSelectPanelBody(ctx: SelectRenderContext): React.ReactNode {
  const rows = buildSelectListRows(ctx.filteredOptions, ctx.creatableOption)
  if (!rows.some((row) => row.kind === 'option')) return null
  const groupAt = buildRowGroups(ctx.filteredOptions)
  if (
    ctx.virtual ||
    shouldVirtualizeSelectList({
      rowCount: rows.length,
      listHeight: ctx.listHeight,
      size: ctx.size,
      rows
    })
  ) {
    return <VirtualSelectRows ctx={ctx} rows={rows} groupAt={groupAt} />
  }
  return (
    <div
      className={selectListboxClasses}
      style={listMaxStyle(ctx.listHeight)}
      {...ctx.listboxAria}
      aria-multiselectable={ctx.multiple ? true : undefined}
      aria-busy={ctx.loading || undefined}>
      {renderRows(ctx, rows, groupAt)}
    </div>
  )
}

export function renderSelectEmpty(ctx: SelectRenderContext): React.ReactNode {
  return (
    <div className={selectEmptyStateClasses}>{ctx.loading ? ctx.loadingText : ctx.emptyText}</div>
  )
}

export type { SelectOption }
