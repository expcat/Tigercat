import type { TreeFilterFn, TreeNode, TreeNodeKey } from '../types/tree'
import type { VisibleTreeItem } from '../utils/tree-utils'

// Framework bundles use the public Core helpers instead of embedding another tree traversal.
type TreeSearchUtils = Pick<
  typeof import('../utils/tree-utils'),
  'filterTreeNodes' | 'getAutoExpandKeys' | 'getVisibleTreeItems'
>

/** Match once per query. Search reveals ancestors without writing them to expandedKeys. */
export function resolveTreeSelectSearch(
  { filterTreeNodes, getAutoExpandKeys, getVisibleTreeItems }: TreeSearchUtils,
  treeData: TreeNode[],
  searchQuery: string,
  filterFn?: TreeFilterFn
): (expandedKeys: Iterable<TreeNodeKey>) => VisibleTreeItem[] {
  if (!searchQuery) return (expandedKeys) => getVisibleTreeItems(treeData, expandedKeys)

  const matched = filterTreeNodes(treeData, searchQuery, filterFn)
  const autoExpanded = getAutoExpandKeys(treeData, matched)
  return (expandedKeys) =>
    getVisibleTreeItems(treeData, [...expandedKeys, ...autoExpanded], matched)
}
