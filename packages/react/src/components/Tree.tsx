import { forwardRef } from 'react'
import {
  classNames,
  parseTreeKeyId,
  treeBaseClasses,
  treeEmptyStateClasses,
  treeSearchInputClasses
} from '@expcat/tigercat-core'
import { TREE_INLINE_CONTROL_SELECTOR } from '../../../core/src/internal/tree-inline-controls'
import { VirtualList } from './VirtualList'
import { useTreeState } from './Tree/state'
import { renderTreeRow, renderTreeRows } from './Tree/render-row'
import type { TreeProps } from './Tree/types'

export type { TreeProps } from './Tree/types'

const TREE_ROOT_SELECTOR = '[data-tiger-tree-root]'

export const Tree = forwardRef<HTMLDivElement, TreeProps>(function Tree(props, ref) {
  const ctx = useTreeState(props)
  const {
    treeData: _treeData,
    selectionMode: _selectionMode,
    checkable: _checkable,
    showIcon: _showIcon,
    showLine: _showLine,
    defaultExpandedKeys: _defaultExpandedKeys,
    defaultSelectedKeys: _defaultSelectedKeys,
    defaultCheckedKeys: _defaultCheckedKeys,
    expandedKeys: _expandedKeys,
    selectedKeys: _selectedKeys,
    checkedKeys: _checkedKeys,
    defaultExpandAll: _defaultExpandAll,
    checkStrictly: _checkStrictly,
    checkStrategy: _checkStrategy,
    selectable: _selectable,
    multiple: _multiple,
    allowDeselect: _allowDeselect,
    loadData: _loadData,
    loadedKeys: _loadedKeys,
    searchValue: _searchValue,
    defaultSearchValue: _defaultSearchValue,
    searchable: _searchable,
    filterFn: _filterFn,
    filterMode: _filterMode,
    autoExpandParent: _autoExpandParent,
    expandOnClick: _expandOnClick,
    blockNode: _blockNode,
    emptyText: _emptyText,
    ariaLabel: _ariaLabel,
    onExpandedKeysChange: _onExpandedKeysChange,
    onSelectedKeysChange: _onSelectedKeysChange,
    onCheckedKeysChange: _onCheckedKeysChange,
    onSearch: _onSearch,
    onExpand: _onExpand,
    onSelect: _onSelect,
    onCheck: _onCheck,
    onLoad: _onLoad,
    onLoadedKeysChange: _onLoadedKeysChange,
    onDrop: _onDrop,
    onTreeDataChange: _onTreeDataChange,
    onNodeClick: _onNodeClick,
    onNodeExpand: _onNodeExpand,
    onNodeCollapse: _onNodeCollapse,
    draggable: _draggable,
    virtual: _virtual,
    height: _height,
    itemHeight: _itemHeight,
    locale: _locale,
    className: _className,
    role,
    'aria-labelledby': _labelledBy,
    'aria-label': _htmlAriaLabel,
    ...rest
  } = props

  const search = ctx.searchable ? (
    <input
      type="search"
      className={treeSearchInputClasses}
      placeholder={ctx.searchPlaceholder}
      aria-label={ctx.searchPlaceholder}
      value={ctx.searchQuery}
      onChange={(event) => ctx.setSearchQuery(event.target.value)}
    />
  ) : null

  const empty = ctx.view.rows.length === 0
  const tree = empty ? (
    <div className={treeEmptyStateClasses}>{ctx.emptyText}</div>
  ) : (
    <div
      role={role ?? 'tree'}
      data-tiger-tree-root=""
      aria-label={ctx.ariaLabel}
      aria-labelledby={ctx.labelledBy}
      aria-multiselectable={ctx.multiple || undefined}
      onFocus={ctx.handleTreeFocusIn}
      onBlur={ctx.handleTreeFocusOut}
      onKeyDown={(event) => {
        const target = event.target as HTMLElement
        const rowEl = target.closest('[data-tiger-treeitem-key]')
        const attr = rowEl?.getAttribute('data-tiger-treeitem-key')
        if (attr == null || !rowEl || rowEl.closest(TREE_ROOT_SELECTOR) !== event.currentTarget)
          return
        const control = target.closest(TREE_INLINE_CONTROL_SELECTOR)
        if (
          control &&
          !(control.parentElement === rowEl && control.getAttribute('aria-hidden') === 'true')
        ) {
          return
        }
        ctx.handleKeyDown(event, parseTreeKeyId(attr))
      }}>
      {ctx.virtual ? (
        <VirtualList
          ref={ctx.virtualRef}
          role="none"
          data-tiger-tree-virtual=""
          itemCount={ctx.view.rows.length}
          itemHeight={ctx.itemHeight}
          height={ctx.height}
          getItemKey={(index) => {
            const row = ctx.view.rows[index]
            return row ? row.item.node.key : index
          }}
          renderItem={({ index }) => renderTreeRow(ctx, index, true)}
        />
      ) : (
        renderTreeRows(ctx, false)
      )}
    </div>
  )

  return (
    <div {...rest} ref={ref} className={classNames(treeBaseClasses, empty && 'p-4', ctx.className)}>
      {search}
      {tree}
    </div>
  )
})

export default Tree
