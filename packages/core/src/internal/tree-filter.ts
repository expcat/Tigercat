import type { TreeNodeKey } from '../types/tree'

/** Undefined means no search. Even with no ancestors, a search must keep the original keys. */
export function resolveTreeFilterExpansion(
  uniqueTreeKeys: typeof import('../utils/tree-utils').uniqueTreeKeys,
  currentExpanded: readonly TreeNodeKey[],
  savedExpanded: readonly TreeNodeKey[] | null | undefined,
  autoExpandKeys: Iterable<TreeNodeKey> | undefined
): [nextExpandedKeys: TreeNodeKey[], savedExpanded: TreeNodeKey[] | null] {
  const snapshot = uniqueTreeKeys(savedExpanded ?? currentExpanded)
  return autoExpandKeys
    ? [uniqueTreeKeys([...currentExpanded, ...autoExpandKeys]), snapshot]
    : [snapshot, null]
}
