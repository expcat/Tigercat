import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import {
  EMPTY_TREE_DATA,
  EMPTY_TREE_KEYS,
  applyTreeDrop,
  applyTreeKeyboard,
  createTreeKeyIdSet,
  decideAfterBranchLoad,
  createLoadGuard,
  filterTreeNodes,
  formatTreeSelectNodeLabel,
  gateBranchLoad,
  getAutoExpandKeys,
  getTreeLabels,
  isTypeaheadCharacter,
  lookupTreeNode,
  mergeLoadedChildren,
  mergeTigerLocale,
  nextTreeCheckedState,
  nextTreeExpandedKeys,
  nextTreeRangeSelection,
  nextTreeSelectedKeys,
  nodeHasChildren,
  parseTreeKeyId,
  createTypeaheadHighlight,
  reconcileUncontrolledExpandedKeys,
  resolveCheckedInput,
  resolveInitialExpandedKeys,
  resolveLocaleText,
  resolveOutwardCheckedKeys,
  resolveTreeDropPosition,
  resolveTreeKeyboardAction,
  resolveTreeSelection,
  alignTreeVirtualScroll,
  createTreeEdgeScroll,
  resolveTreeView,
  sameTreeKey,
  treeKeyId,
  uniqueTreeKeys,
  warnControlledExpandedFilter,
  devWarn,
  type LoadGuardHandle,
  type TreeCheckedState,
  type TreeDropPosition,
  type TreeNode,
  type TreeNodeKey,
  type VirtualListHandle
} from '@expcat/tigercat-core'
import { resolveTreeFilterExpansion } from '../../../../core/src/internal/tree-filter'
import {
  hasTreeInlineDescendantFocus,
  isTreeRowEventTarget
} from '../../../../core/src/internal/tree-inline-controls'
import { useTigerConfig } from '../tiger-config'
import { useDrag } from '../../hooks/useDrag'
import { isNodeOfAnyRealm } from '../../utils/node-realm'
import type { TreeContext, TreeProps } from './types'

function checkedKeysInput(
  value: TreeNodeKey[] | TreeCheckedState | undefined
): TreeNodeKey[] | undefined {
  if (value === undefined) return undefined
  return Array.isArray(value) ? value : value.checked
}

function sameKeyList(a: readonly TreeNodeKey[], b: readonly TreeNodeKey[]): boolean {
  if (a.length !== b.length) return false
  const ids = createTreeKeyIdSet(a)
  return b.every((key) => ids.has(treeKeyId(key)))
}

export function useTreeState(props: TreeProps): TreeContext & {
  virtualRef: React.RefObject<VirtualListHandle | null>
} {
  const {
    treeData: treeDataProp,
    selectionMode,
    checkable = false,
    showIcon = true,
    showLine = false,
    defaultExpandedKeys,
    defaultSelectedKeys,
    defaultCheckedKeys,
    expandedKeys: controlledExpandedKeys,
    selectedKeys: controlledSelectedKeys,
    checkedKeys: controlledCheckedKeys,
    defaultExpandAll = false,
    checkStrictly = false,
    checkStrategy = 'all',
    selectable,
    multiple,
    allowDeselect = false,
    loadData,
    loadedKeys: controlledLoadedKeys,
    searchValue,
    defaultSearchValue,
    searchable = false,
    filterFn,
    filterMode,
    autoExpandParent = true,
    expandOnClick = false,
    blockNode = false,
    emptyText,
    ariaLabel,
    'aria-label': htmlAriaLabel,
    onExpandedKeysChange,
    onSelectedKeysChange,
    onCheckedKeysChange,
    onSearch,
    onExpand,
    onSelect,
    onCheck,
    onLoad,
    onLoadedKeysChange,
    onDrop,
    onTreeDataChange,
    onNodeClick,
    onNodeExpand,
    onNodeCollapse,
    className,
    draggable = false,
    virtual = false,
    height = 400,
    itemHeight = 32,
    locale,
    'aria-labelledby': labelledBy
  } = props

  const treeData = treeDataProp ?? EMPTY_TREE_DATA
  const config = useTigerConfig()
  const mergedLocale = useMemo(
    () => mergeTigerLocale(config.locale, locale),
    [config.locale, locale]
  )
  const labels = useMemo(() => getTreeLabels(mergedLocale), [mergedLocale])
  const dir = config.direction === 'rtl' ? 'rtl' : 'ltr'
  const selection = resolveTreeSelection({ selectionMode, selectable, multiple })
  const edgeScroll = useRef(createTreeEdgeScroll())
  const hasLoadData = typeof loadData === 'function'

  const itemRefs = useRef(new Map<string, HTMLElement>())
  const virtualRef = useRef<VirtualListHandle | null>(null)
  const dropPosRef = useRef<TreeDropPosition>('inside')
  const savedExpandRef = useRef<TreeNodeKey[] | null>(null)
  const loadGuardRef = useRef(createLoadGuard())
  const inFlightLoadIdsRef = useRef(new Set<string>())
  const appliedChildrenRef = useRef(new Map<string, TreeNode[]>())
  const selectionAnchorRef = useRef<TreeNodeKey | null>(null)
  const typeaheadRef = useRef(createTypeaheadHighlight())
  const reactId = useId()
  const dragContainerId = `tiger-tree-${reactId}`
  const [dropIndicator, setDropIndicator] = useState<{
    key: TreeNodeKey
    position: TreeDropPosition
  } | null>(null)

  const [loadedMap, setLoadedMap] = useState(() => new Map<string, TreeNode[]>())
  const [dropTree, setDropTree] = useState<TreeNode[] | undefined>(undefined)
  const [dropTreeFrom, setDropTreeFrom] = useState<TreeNode[] | undefined>(undefined)
  const treeDataRef = useRef(treeData)
  const lastEmittedTreeRef = useRef<TreeNode[] | undefined>(undefined)
  if (dropTreeFrom !== undefined && dropTreeFrom !== treeData && dropTree !== undefined) {
    setDropTree(undefined)
    setDropTreeFrom(undefined)
  }
  const sourceTree = dropTree ?? treeData
  const derivedTree = useMemo(
    () => mergeLoadedChildren(sourceTree, loadedMap),
    [sourceTree, loadedMap]
  )

  const [userHasToggled, setUserHasToggled] = useState(false)
  const [internalExpanded, setInternalExpanded] = useState<TreeNodeKey[]>(
    () =>
      resolveInitialExpandedKeys({
        treeData: derivedTree,
        expandedKeys: controlledExpandedKeys,
        defaultExpandedKeys,
        defaultExpandAll
      }).keys
  )
  const [internalSelected, setInternalSelected] = useState<TreeNodeKey[]>(
    () => controlledSelectedKeys ?? defaultSelectedKeys ?? EMPTY_TREE_KEYS
  )
  const [internalChecked, setInternalChecked] = useState(() =>
    resolveCheckedInput(
      derivedTree,
      checkedKeysInput(controlledCheckedKeys),
      defaultCheckedKeys,
      checkStrictly
    )
  )
  const [loadingIds, setLoadingIds] = useState(() => new Set<string>())
  const [activeKey, setActiveKey] = useState<TreeNodeKey | undefined>(undefined)
  const [internalSearch, setInternalSearch] = useState(defaultSearchValue ?? '')
  const focusInsideTreeRef = useRef(false)
  const lastAlignedKeyRef = useRef<TreeNodeKey | undefined>(undefined)

  if (treeDataRef.current !== treeData) {
    treeDataRef.current = treeData
    // A tree identical to our own emit is the controlled echo of it, not a
    // replacement; only a genuinely new source invalidates loads and cache.
    if (treeData !== lastEmittedTreeRef.current) {
      setLoadedMap(new Map())
      appliedChildrenRef.current = new Map()
      setLoadingIds(new Set())
      loadGuardRef.current.invalidate()
      inFlightLoadIdsRef.current.clear()
    }
  }
  useEffect(
    () => () => {
      loadGuardRef.current.invalidate()
      inFlightLoadIdsRef.current.clear()
    },
    []
  )

  useEffect(() => {
    if (controlledExpandedKeys !== undefined) return
    setInternalExpanded((current) =>
      reconcileUncontrolledExpandedKeys({
        current,
        treeData: derivedTree,
        defaultExpandAll,
        userHasToggled
      })
    )
  }, [derivedTree, defaultExpandAll, userHasToggled, controlledExpandedKeys])

  const computedExpanded =
    controlledExpandedKeys !== undefined ? controlledExpandedKeys : internalExpanded
  const computedSelected =
    controlledSelectedKeys !== undefined ? controlledSelectedKeys : internalSelected
  const computedChecked =
    controlledCheckedKeys !== undefined
      ? resolveCheckedInput(
          derivedTree,
          checkedKeysInput(controlledCheckedKeys),
          undefined,
          checkStrictly
        )
      : internalChecked

  const searchQuery = searchValue !== undefined ? searchValue : internalSearch

  const matchedKeys = useMemo(
    () =>
      searchQuery ? filterTreeNodes(derivedTree, searchQuery, filterFn, filterMode) : undefined,
    [derivedTree, searchQuery, filterFn, filterMode]
  )

  // Only the client commits expansion. Keep an empty search distinct from a search with no parents.
  const autoExpandKeys = useMemo(
    () =>
      matchedKeys &&
      (autoExpandParent && typeof document !== 'undefined'
        ? getAutoExpandKeys(derivedTree, matchedKeys)
        : EMPTY_TREE_KEYS),
    [derivedTree, matchedKeys, autoExpandParent]
  )

  useEffect(() => {
    const [nextExpandedKeys, savedExpanded] = resolveTreeFilterExpansion(
      uniqueTreeKeys,
      computedExpanded,
      savedExpandRef.current,
      autoExpandKeys
    )
    savedExpandRef.current = savedExpanded
    if (sameKeyList(computedExpanded, nextExpandedKeys)) return
    if (controlledExpandedKeys === undefined) {
      setInternalExpanded(nextExpandedKeys)
    }
    onExpandedKeysChange?.(nextExpandedKeys)
    if (controlledExpandedKeys !== undefined) warnControlledExpandedFilter(true)
  }, [
    derivedTree,
    searchQuery,
    filterFn,
    filterMode,
    autoExpandParent,
    autoExpandKeys,
    computedExpanded,
    controlledExpandedKeys,
    onExpandedKeysChange
  ])

  const view = useMemo(
    () =>
      resolveTreeView({
        treeData: derivedTree,
        expandedKeys: computedExpanded,
        selectedKeys: computedSelected,
        checkedState: computedChecked,
        matchedKeys,
        loadingKeys: Array.from(loadingIds, parseTreeKeyId),
        checkable,
        selectable: selection.selectable,
        hasLoadData
      }),
    [
      derivedTree,
      computedExpanded,
      computedSelected,
      computedChecked,
      matchedKeys,
      loadingIds,
      checkable,
      selection.selectable,
      hasLoadData
    ]
  )

  const loadedIds = useMemo(() => {
    const ids = new Set(loadedMap.keys())
    if (controlledLoadedKeys) {
      for (const key of controlledLoadedKeys) ids.add(treeKeyId(key))
    }
    return ids
  }, [loadedMap, controlledLoadedKeys])

  const commitExpanded = useCallback(
    (next: TreeNodeKey[], node: TreeNode, expanded: boolean) => {
      setUserHasToggled(true)
      if (controlledExpandedKeys === undefined) setInternalExpanded(next)
      onExpandedKeysChange?.(next)
      onExpand?.(next, { expanded, node })
      if (expanded) onNodeExpand?.(node, node.key)
      else onNodeCollapse?.(node, node.key)
    },
    [controlledExpandedKeys, onExpandedKeysChange, onExpand, onNodeExpand, onNodeCollapse]
  )

  const selectedNowRef = useRef(computedSelected)
  selectedNowRef.current = computedSelected

  // A load settles long after the render that started it, and several loads
  // can settle in the same tick. The latest-ref closure always reads the
  // current tree, callbacks, and selection; the applied-children snapshot and
  // selectedNowRef advance inside each completion so they never wait for a
  // render that has not happened yet.
  const completeLoadRef = useRef<
    (
      node: TreeNode,
      children: TreeNode[],
      load: LoadGuardHandle,
      intent: 'select' | 'expand'
    ) => void
  >(() => {})
  completeLoadRef.current = (node, children, load, intent) => {
    const id = treeKeyId(node.key)
    if (!loadGuardRef.current.isCurrent(load)) return
    const applied = new Map(appliedChildrenRef.current)
    applied.set(id, children)
    appliedChildrenRef.current = applied
    setLoadedMap(applied)
    setLoadingIds((prev) => {
      const nextSet = new Set(prev)
      nextSet.delete(id)
      return nextSet
    })
    const nextTree = mergeLoadedChildren(sourceTree, applied)
    onLoad?.(node, children)
    onLoadedKeysChange?.(
      uniqueTreeKeys([
        ...(controlledLoadedKeys ?? []),
        ...Array.from(applied.keys(), parseTreeKeyId)
      ])
    )
    lastEmittedTreeRef.current = nextTree
    onTreeDataChange?.(nextTree)
    const decision = decideAfterBranchLoad({
      childCount: children.length,
      intent,
      commitLoadedBranch: intent === 'select'
    })
    if (decision.commit && selection.selectable) {
      const next = nextTreeSelectedKeys({
        current: selectedNowRef.current,
        key: node.key,
        multiple: selection.multiple,
        allowDeselect
      })
      if (controlledSelectedKeys === undefined) {
        setInternalSelected(next)
        selectedNowRef.current = next
      }
      onSelectedKeysChange?.(next)
      onSelect?.(next, {
        selected: next.some((key) => sameTreeKey(key, node.key)),
        selectedNodes: next
          .map((key) => lookupTreeNode(view.index, key))
          .filter((item): item is TreeNode => Boolean(item)),
        node
      })
    }
  }

  const requestLoad = useCallback(
    (node: TreeNode, intent: 'select' | 'expand') => {
      if (!loadData || node.disabled) return
      const id = treeKeyId(node.key)
      if (inFlightLoadIdsRef.current.has(id)) return
      const load = loadGuardRef.current.begin(id)
      inFlightLoadIdsRef.current.add(id)
      const expanded = computedExpanded.some((key) => sameTreeKey(key, node.key))
      if (!expanded) {
        commitExpanded(nextTreeExpandedKeys(computedExpanded, node.key, true), node, true)
      }
      setLoadingIds((prev) => new Set(prev).add(id))
      loadData(node)
        .then((children) => {
          if (loadGuardRef.current.isCurrent(load)) inFlightLoadIdsRef.current.delete(id)
          completeLoadRef.current(node, children, load, intent)
        })
        .catch(() => {
          if (!loadGuardRef.current.isCurrent(load)) return
          inFlightLoadIdsRef.current.delete(id)
          setLoadingIds((prev) => {
            const nextSet = new Set(prev)
            nextSet.delete(id)
            return nextSet
          })
          devWarn('Tree.loadData', 'Tree loadData rejected; the node is not mutated.')
        })
    },
    [loadData, computedExpanded, commitExpanded]
  )

  const handleExpand = useCallback(
    (nodeKey: TreeNodeKey) => {
      const node = lookupTreeNode(view.index, nodeKey)
      if (!node || node.disabled) return
      const expanded = computedExpanded.some((key) => sameTreeKey(key, nodeKey))
      if (!expanded) {
        const gate = gateBranchLoad({
          disabled: node.disabled,
          isLeaf: node.isLeaf,
          hasChildren: nodeHasChildren(node),
          hasLoadData,
          loaded: loadedIds.has(treeKeyId(node.key)),
          loading:
            inFlightLoadIdsRef.current.has(treeKeyId(node.key)) ||
            loadingIds.has(treeKeyId(node.key))
        })
        if (gate === 'reject') return
        if (gate === 'load') {
          requestLoad(node, 'expand')
          return
        }
      }
      const next = nextTreeExpandedKeys(computedExpanded, node.key, !expanded)
      commitExpanded(next, node, !expanded)
    },
    [view.index, computedExpanded, hasLoadData, loadedIds, loadingIds, requestLoad, commitExpanded]
  )

  const handleSelect = useCallback(
    (nodeKey: TreeNodeKey, shiftKey = false) => {
      const node = lookupTreeNode(view.index, nodeKey)
      if (!node || node.disabled || !selection.selectable) return
      const range =
        shiftKey && selection.multiple
          ? nextTreeRangeSelection({
              visibleKeys: view.visibleItems.map((item) => item.key),
              disabledKeys: view.visibleItems
                .filter((item) => lookupTreeNode(view.index, item.key)?.disabled)
                .map((item) => item.key),
              anchor: selectionAnchorRef.current ?? node.key,
              key: node.key
            })
          : null
      const next = range
        ? range.keys
        : nextTreeSelectedKeys({
            current: computedSelected,
            key: node.key,
            multiple: selection.multiple,
            allowDeselect
          })
      selectionAnchorRef.current = range ? range.anchor : node.key
      if (controlledSelectedKeys === undefined) setInternalSelected(next)
      onSelectedKeysChange?.(next)
      onSelect?.(next, {
        selected: next.some((key) => sameTreeKey(key, node.key)),
        selectedNodes: next
          .map((key) => lookupTreeNode(view.index, key))
          .filter((item): item is TreeNode => Boolean(item)),
        node
      })
    },
    [
      view.index,
      view.visibleItems,
      selection.selectable,
      selection.multiple,
      computedSelected,
      allowDeselect,
      controlledSelectedKeys,
      onSelectedKeysChange,
      onSelect
    ]
  )

  const handleCheck = useCallback(
    (nodeKey: TreeNodeKey, checked: boolean) => {
      const node = lookupTreeNode(view.index, nodeKey)
      if (!node || node.disabled) return
      const nextState = nextTreeCheckedState(
        derivedTree,
        node.key,
        checked,
        computedChecked.checked,
        checkStrictly
      )
      if (controlledCheckedKeys === undefined) setInternalChecked(nextState)
      const returnKeys = resolveOutwardCheckedKeys(
        nextState,
        derivedTree,
        checkStrategy,
        checkStrictly
      )
      onCheckedKeysChange?.(returnKeys)
      onCheck?.(returnKeys, {
        checked,
        checkedNodes: returnKeys
          .map((key) => lookupTreeNode(view.index, key))
          .filter((item): item is TreeNode => Boolean(item)),
        node,
        halfChecked: nextState.halfChecked
      })
    },
    [
      view.index,
      derivedTree,
      computedChecked.checked,
      checkStrictly,
      checkStrategy,
      controlledCheckedKeys,
      onCheckedKeysChange,
      onCheck
    ]
  )

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent, nodeKey: TreeNodeKey) => {
      if (isTypeaheadCharacter(event.key, event)) {
        const labels = view.visibleItems.map((item) => {
          const entry = lookupTreeNode(view.index, item.key)
          return typeof entry?.label === 'string' || typeof entry?.label === 'number'
            ? String(entry.label)
            : ''
        })
        const from = view.visibleItems.findIndex((item) => sameTreeKey(item.key, nodeKey))
        const hit = typeaheadRef.current.push(
          event.key,
          labels,
          Math.max(0, from),
          view.visibleItems.map((item) => Boolean(lookupTreeNode(view.index, item.key)?.disabled))
        )
        if (hit && hit.index >= 0) {
          event.preventDefault()
          event.stopPropagation()
          setActiveKey(view.visibleItems[hit.index].key)
          return
        }
      }
      const action = resolveTreeKeyboardAction({
        key: event.key,
        nodeKey,
        view,
        expandedKeys: computedExpanded,
        activeKey,
        checkable,
        selectable: selection.selectable,
        hasLoadData,
        dir
      })
      const patch = applyTreeKeyboard(action)
      if (!patch.preventDefault) return
      event.preventDefault()
      event.stopPropagation()
      if (patch.activeKey !== undefined) {
        setActiveKey(patch.activeKey)
        const index = view.visibleItems.findIndex((item) => sameTreeKey(item.key, patch.activeKey))
        if (virtual) {
          alignTreeVirtualScroll(virtualRef.current?.getScrollElement(), index, itemHeight, height)
        }
        const id = treeKeyId(patch.activeKey)
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const target = itemRefs.current.get(id)
            if (!hasTreeInlineDescendantFocus(target)) target?.focus()
          })
        })
      }
      if (patch.expandKey !== undefined) handleExpand(patch.expandKey)
      if (patch.selectKey !== undefined) {
        const node = lookupTreeNode(view.index, patch.selectKey)
        const gate = node
          ? gateBranchLoad({
              disabled: node.disabled,
              isLeaf: node.isLeaf,
              hasChildren: nodeHasChildren(node),
              hasLoadData,
              loaded: loadedIds.has(treeKeyId(node.key)),
              loading:
                inFlightLoadIdsRef.current.has(treeKeyId(node.key)) ||
                loadingIds.has(treeKeyId(node.key))
            })
          : 'ready'
        if (gate === 'reject') return
        if (node && gate === 'load') requestLoad(node, 'select')
        else handleSelect(patch.selectKey)
      }
      if (patch.checkKey !== undefined && patch.checkChecked !== undefined) {
        handleCheck(patch.checkKey, patch.checkChecked)
      }
    },
    [
      view,
      computedExpanded,
      activeKey,
      checkable,
      selection.selectable,
      hasLoadData,
      dir,
      handleExpand,
      handleSelect,
      handleCheck,
      virtual,
      itemHeight,
      height,
      loadedIds,
      loadingIds,
      requestLoad
    ]
  )

  const drag = useDrag({
    containerId: dragContainerId,
    onDrop: (event) => {
      const dropKey = event.overItem?.id
      if (dropKey == null || sameTreeKey(dropKey, event.item.id)) return
      const dropNode = lookupTreeNode(view.index, dropKey)
      const canInside = dropNode ? dropNode.isLeaf !== true : false
      const position = dropPosRef.current ?? (canInside ? 'inside' : 'after')
      const nextTree = applyTreeDrop({
        treeData: derivedTree,
        dragKey: event.item.id,
        dropKey,
        position
      })
      if (!nextTree) return
      if (treeDataProp === undefined || dropTree !== undefined) {
        setDropTree(nextTree)
        setDropTreeFrom(treeData)
      }
      onTreeDataChange?.(nextTree)
      onDrop?.({
        dragKey: event.item.id,
        dropKey,
        dropPosition: position,
        treeData: nextTree
      })
      setDropIndicator(null)
    }
  })

  useLayoutEffect(() => {
    if (activeKey === undefined) return
    const index = view.visibleItems.findIndex((item) => sameTreeKey(item.key, activeKey))
    if (index < 0) return
    if (virtual) {
      alignTreeVirtualScroll(virtualRef.current?.getScrollElement(), index, itemHeight, height)
    }
    const activeKeyChanged = !sameTreeKey(lastAlignedKeyRef.current, activeKey)
    lastAlignedKeyRef.current = activeKey
    if (!activeKeyChanged && !focusInsideTreeRef.current) return
    const focus = () => {
      const target = itemRefs.current.get(treeKeyId(activeKey))
      if (!hasTreeInlineDescendantFocus(target)) target?.focus()
    }
    focus()
    const frame = requestAnimationFrame(focus)
    return () => cancelAnimationFrame(frame)
  }, [activeKey, view.visibleItems, virtual, itemHeight, height])

  const handleTreeFocusIn = useCallback(() => {
    focusInsideTreeRef.current = true
  }, [])

  const handleTreeFocusOut = useCallback((event: React.FocusEvent<HTMLElement>) => {
    const next = event.relatedTarget
    // A blur caused by removing the focused row (window re-render, element
    // swap) is transient; the tree still logically owns focus, keep the latch.
    // An explicit blur() on a connected row means the user left the tree.
    const target = event.target
    if (isNodeOfAnyRealm(target) && !target.isConnected) return
    if (isNodeOfAnyRealm(next) && event.currentTarget.contains(next)) return
    focusInsideTreeRef.current = false
  }, [])

  const setSearchQuery = useCallback(
    (value: string) => {
      if (searchValue === undefined) setInternalSearch(value)
      onSearch?.(value)
    },
    [searchValue, onSearch]
  )

  return {
    treeData: derivedTree,
    className,
    ariaLabel: labelledBy
      ? undefined
      : resolveLocaleText(labels.ariaLabel, ariaLabel, htmlAriaLabel, labels.ariaLabel),
    labelledBy: typeof labelledBy === 'string' ? labelledBy : undefined,
    emptyText: resolveLocaleText(
      mergedLocale?.empty?.noData ?? mergedLocale?.common?.emptyText ?? 'No data',
      emptyText,
      mergedLocale?.empty?.noData,
      mergedLocale?.common?.emptyText
    ),
    showIcon,
    showLine,
    blockNode,
    checkable,
    selectable: selection.selectable,
    multiple: selection.multiple,
    draggable,
    searchable,
    virtual,
    height,
    itemHeight,
    searchQuery,
    setSearchQuery,
    searchPlaceholder: resolveLocaleText(
      'Search',
      mergedLocale?.common?.searchPlaceholder,
      mergedLocale?.select?.searchPlaceholder
    ),
    directoryText: labels.directoryText,
    selectNodeLabel: (label) => formatTreeSelectNodeLabel(labels.selectNode, label),
    loadingText: resolveLocaleText(
      'Loading...',
      mergedLocale?.common?.loadingText,
      mergedLocale?.select?.loadingText
    ),
    dragContainerId,
    view,
    loadingIds,
    activeKey,
    dropKey: dropIndicator?.key,
    dropPosition: dropIndicator?.position,
    itemRefs,
    virtualRef,
    dir,
    setActiveKey,
    handleExpand,
    handleSelect,
    handleCheck,
    handleKeyDown,
    handleTreeFocusIn,
    handleTreeFocusOut,
    handleNodeClick: (node, event) => {
      if (node.disabled || !isTreeRowEventTarget(event)) return
      setActiveKey(node.key)
      onNodeClick?.(node, event)
      const gate = gateBranchLoad({
        disabled: node.disabled,
        isLeaf: node.isLeaf,
        hasChildren: nodeHasChildren(node),
        hasLoadData,
        loaded: loadedIds.has(treeKeyId(node.key)),
        loading:
          inFlightLoadIdsRef.current.has(treeKeyId(node.key)) || loadingIds.has(treeKeyId(node.key))
      })
      if (gate === 'reject') return
      if (gate === 'load') {
        requestLoad(node, 'select')
        return
      }
      const expandable = !node.isLeaf && (nodeHasChildren(node) || Boolean(node.children?.length))
      if (expandOnClick && expandable) handleExpand(node.key)
      if (selection.selectable) handleSelect(node.key, event.shiftKey)
    },
    startTreeDrag: (nodeKey, event) => {
      const target = event.target as Element | null
      if (target?.closest('button, input, label, [data-tiger-tree-check]')) {
        event.preventDefault()
        return
      }
      const index = view.visibleItems.findIndex((item) => sameTreeKey(item.key, nodeKey))
      drag.startDrag(
        { id: nodeKey, index: Math.max(0, index), containerId: dragContainerId },
        event
      )
    },
    overTreeDrag: (nodeKey, event) => {
      event.preventDefault()
      const index = view.visibleItems.findIndex((item) => sameTreeKey(item.key, nodeKey))
      drag.dragOver({ id: nodeKey, index: Math.max(0, index), containerId: dragContainerId }, event)
      const node = lookupTreeNode(view.index, nodeKey)
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
      const position = resolveTreeDropPosition(
        event.clientY,
        rect.top,
        rect.height,
        node ? node.isLeaf !== true : false
      )
      dropPosRef.current = position
      setDropIndicator({ key: nodeKey, position })
      if (virtual) {
        const scroller = virtualRef.current?.getScrollElement()
        if (scroller) {
          const box = scroller.getBoundingClientRect()
          const edge = 24
          if (event.clientY < box.top + edge) edgeScroll.current.nudge(scroller, -16)
          else if (event.clientY > box.bottom - edge) edgeScroll.current.nudge(scroller, 16)
        }
      }
    },
    dropTreeDrag: (event) => {
      drag.drop(event)
      setDropIndicator(null)
    },
    endTreeDrag: () => {
      drag.endDrag()
      setDropIndicator(null)
    }
  }
}
