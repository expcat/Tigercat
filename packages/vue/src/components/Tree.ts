import {
  defineComponent,
  computed,
  ref,
  h,
  inject,
  ssrContextKey,
  onBeforeUpdate,
  onUnmounted,
  toRaw,
  watch,
  nextTick,
  useId,
  type PropType,
  type VNode,
  type VNodeChild
} from 'vue'
import {
  EMPTY_TREE_DATA,
  applyLoadedChildren,
  applyTreeDrop,
  filterTreeNodes,
  applyTreeKeyboard,
  classNames,
  coerceClassValue,
  checkboxCheckPathD,
  checkboxIconSizeClasses,
  checkboxIconViewBox,
  checkboxIndeterminatePathD,
  createLoadGuard,
  createTreeKeyIdSet,
  decideAfterBranchLoad,
  gateBranchLoad,
  getAutoExpandKeys,
  getCheckboxVisualClasses,
  getHighlightSegments,
  getSpinnerSVG,
  getTreeIndentSlotClasses,
  getTreeIndentSlots,
  getTreeLabels,
  getTreeNodeClasses,
  getTreeNodeExpandIconClasses,
  highlightMarkClasses,
  isTypeaheadCharacter,
  lookupTreeNode,
  mergeLoadedChildren,
  mergeTigerLocale,
  nextCheckedFromTreeRow,
  nextTreeCheckedState,
  nodeHasChildren,
  nextTreeExpandedKeys,
  nextTreeSelectedKeys,
  nextTreeRangeSelection,
  createTypeaheadHighlight,
  normalizeSvgAttrs,
  reconcileUncontrolledExpandedKeys,
  resolveCheckedInput,
  resolveInitialExpandedKeys,
  resolveLocaleText,
  resolveOutwardCheckedKeys,
  parseTreeKeyId,
  resolveTreeDropPosition,
  resolveTreeKeyboardAction,
  resolveTreeSelection,
  alignTreeVirtualScroll,
  createTreeEdgeScroll,
  resolveTreeView,
  sameTreeKey,
  treeBaseClasses,
  treeDropAfterClasses,
  treeDropBeforeClasses,
  treeDropInsideClasses,
  treeEmptyStateClasses,
  treeItemKeyAttr,
  treeKeyId,
  treeLoadingClasses,
  treeNodeIconClasses,
  treeNodeIndentClasses,
  treeNodeLabelClasses,
  treeNodeLabelMatchedClasses,
  treeSearchInputClasses,
  uniqueTreeKeys,
  warnControlledExpandedFilter,
  devWarn,
  type LoadGuardHandle,
  type TigerLocale,
  type TreeCheckStrategy,
  type TreeCheckedState,
  type TreeDropPosition,
  type TreeFilterFn,
  type TreeFilterMode,
  type TreeLoadDataFn,
  type TreeNode,
  type TreeNodeKey,
  type TreeSelectionMode,
  type TreeView,
  type VirtualListHandle,
  type StyleValue
} from '@expcat/tigercat-core'
import { resolveTreeFilterExpansion } from '../../../core/src/internal/tree-filter'
import {
  TREE_INLINE_CONTROL_SELECTOR,
  hasTreeInlineDescendantFocus,
  isTreeRowEventTarget,
  shouldPreventTreeRowMouseDown
} from '../../../core/src/internal/tree-inline-controls'
import { styleProp } from '../utils/style-prop'
import { useDrag } from '../composables/useDrag'
import { VirtualList } from './VirtualList'
import { useTigerConfig } from './tiger-config'
import { isNodeOfAnyRealm } from '../utils/node-realm'

const spinnerSvg = getSpinnerSVG('spinner')
const TREE_ROOT_SELECTOR = '[data-tiger-tree-root]'

function checkedKeysInput(
  value: TreeNodeKey[] | TreeCheckedState | undefined
): TreeNodeKey[] | undefined {
  if (value === undefined) return undefined
  return Array.isArray(value) ? value : value.checked
}

export interface VueTreeProps {
  treeData?: TreeNode[]
  selectionMode?: TreeSelectionMode
  checkable?: boolean
  showIcon?: boolean
  showLine?: boolean
  defaultExpandedKeys?: TreeNodeKey[]
  defaultSelectedKeys?: TreeNodeKey[]
  defaultCheckedKeys?: TreeNodeKey[]
  expandedKeys?: TreeNodeKey[]
  selectedKeys?: TreeNodeKey[]
  checkedKeys?: TreeNodeKey[] | TreeCheckedState
  defaultExpandAll?: boolean
  checkStrictly?: boolean
  checkStrategy?: TreeCheckStrategy
  selectable?: boolean
  multiple?: boolean
  allowDeselect?: boolean
  expandOnClick?: boolean
  loadData?: TreeLoadDataFn
  loadedKeys?: TreeNodeKey[]
  searchValue?: string
  defaultSearchValue?: string
  searchable?: boolean
  filterFn?: TreeFilterFn
  filterMode?: TreeFilterMode
  autoExpandParent?: boolean
  blockNode?: boolean
  emptyText?: string
  ariaLabel?: string
  locale?: Partial<TigerLocale>
  className?: string
  draggable?: boolean
  virtual?: boolean
  height?: number
  itemHeight?: number
}

export type TreeProps = VueTreeProps

function sameKeyList(a: readonly TreeNodeKey[], b: readonly TreeNodeKey[]): boolean {
  if (a.length !== b.length) return false
  const ids = createTreeKeyIdSet(a)
  return b.every((key) => ids.has(treeKeyId(key)))
}

function renderNodeIcon(icon: unknown): VNodeChild {
  if (icon == null || typeof icon === 'boolean') return undefined
  if (typeof icon === 'string' || typeof icon === 'number') return icon
  return icon as VNodeChild
}

export const Tree = defineComponent({
  name: 'TigerTree',
  inheritAttrs: false,
  props: {
    treeData: { type: Array as PropType<TreeNode[]>, default: undefined },
    selectionMode: { type: String as PropType<TreeSelectionMode> },
    checkable: { type: Boolean, default: false },
    showIcon: { type: Boolean, default: true },
    showLine: { type: Boolean, default: false },
    defaultExpandedKeys: { type: Array as PropType<TreeNodeKey[]> },
    defaultSelectedKeys: { type: Array as PropType<TreeNodeKey[]> },
    defaultCheckedKeys: { type: Array as PropType<TreeNodeKey[]> },
    expandedKeys: { type: Array as PropType<TreeNodeKey[]> },
    selectedKeys: { type: Array as PropType<TreeNodeKey[]> },
    checkedKeys: { type: [Array, Object] as PropType<TreeNodeKey[] | TreeCheckedState> },
    defaultExpandAll: { type: Boolean, default: false },
    checkStrictly: { type: Boolean, default: false },
    checkStrategy: { type: String as PropType<TreeCheckStrategy>, default: 'all' },
    selectable: { type: Boolean, default: undefined },
    multiple: { type: Boolean, default: false },
    allowDeselect: { type: Boolean, default: false },
    expandOnClick: { type: Boolean, default: false },
    loadData: { type: Function as PropType<TreeLoadDataFn> },
    loadedKeys: { type: Array as PropType<TreeNodeKey[]> },
    searchValue: { type: String, default: undefined },
    defaultSearchValue: { type: String, default: undefined },
    searchable: { type: Boolean, default: false },
    filterFn: { type: Function as PropType<TreeFilterFn> },
    filterMode: { type: String as PropType<TreeFilterMode> },
    autoExpandParent: { type: Boolean, default: true },
    blockNode: { type: Boolean, default: false },
    emptyText: { type: String, default: undefined },
    ariaLabel: { type: String, default: undefined },
    locale: { type: Object as PropType<Partial<TigerLocale>> },
    className: { type: String, default: undefined },
    draggable: { type: Boolean, default: false },
    virtual: { type: Boolean, default: false },
    height: { type: Number, default: 400 },
    itemHeight: { type: Number, default: 32 }
  },
  emits: [
    'expand',
    'select',
    'check',
    'search',
    'load',
    'drop',
    'node-click',
    'node-expand',
    'node-collapse',
    'update:expandedKeys',
    'update:selectedKeys',
    'update:checkedKeys',
    'update:searchValue',
    'update:treeData',
    'update:loadedKeys'
  ],
  setup(props, { emit, attrs }) {
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getTreeLabels(mergedLocale.value))
    const dir = computed(() => (config.value.direction === 'rtl' ? 'rtl' : 'ltr'))
    const selection = computed(() =>
      resolveTreeSelection({
        selectionMode: props.selectionMode,
        selectable: props.selectable,
        multiple: props.multiple
      })
    )
    const hasLoadData = computed(() => typeof props.loadData === 'function')
    const treeDataProp = computed(() => props.treeData ?? EMPTY_TREE_DATA)

    const loadedMap = ref(new Map<string, TreeNode[]>())
    const dropTree = ref<TreeNode[] | undefined>(undefined)
    const dropTreeFrom = ref<TreeNode[] | undefined>(undefined)
    const userHasToggled = ref(false)
    const internalExpanded = ref<TreeNodeKey[]>(
      resolveInitialExpandedKeys({
        treeData: treeDataProp.value,
        expandedKeys: props.expandedKeys,
        defaultExpandedKeys: props.defaultExpandedKeys,
        defaultExpandAll: props.defaultExpandAll
      }).keys
    )
    const internalSelected = ref<TreeNodeKey[]>(
      props.selectedKeys ?? props.defaultSelectedKeys ?? []
    )
    const internalChecked = ref(
      resolveCheckedInput(
        treeDataProp.value,
        checkedKeysInput(props.checkedKeys),
        props.defaultCheckedKeys,
        props.checkStrictly
      )
    )
    const loadingIds = ref(new Set<string>())
    const activeKey = ref<TreeNodeKey | undefined>(undefined)
    const internalSearch = ref(props.defaultSearchValue ?? '')
    const savedExpanded = ref<TreeNodeKey[] | null>(null)
    const loadGuard = createLoadGuard()
    let lastEmittedTree: TreeNode[] | undefined
    const dragContainerId = `tiger-tree-${useId()}`
    const dropIndicator = ref<{ key: TreeNodeKey; position: TreeDropPosition } | null>(null)
    const dropPos = ref<TreeDropPosition>('inside')
    const itemRefs = new Map<string, HTMLElement>()
    const virtualRef = ref<VirtualListHandle | null>(null)
    const edgeScroll = createTreeEdgeScroll()
    let focusInsideTree = false
    let lastAlignedKey: TreeNodeKey | undefined = undefined
    const treeRootRef = ref<HTMLElement | null>(null)
    // Focus ownership snapshot taken before each render: a window update can
    // remove the focused row, which fires focusout while the element is still
    // connected and is indistinguishable from an explicit blur() at that
    // moment. The pre-render ownership is the fact that decides whether a
    // geometry-driven loss should be restored.
    let focusBeforeUpdate = false
    onBeforeUpdate(() => {
      focusBeforeUpdate = treeRootRef.value?.contains(document.activeElement) ?? false
    })

    watch(
      () => props.treeData,
      (next) => {
        if (dropTreeFrom.value !== undefined && dropTreeFrom.value !== next) {
          dropTree.value = undefined
          dropTreeFrom.value = undefined
        }
        // A tree identical to our own emit is the controlled echo of it, not a
        // replacement; only a genuinely new source invalidates loads and cache.
        // A normal parent ref rewraps the emitted array in a proxy; compare
        // raw identities so both shallow and deep storage count as an echo.
        if (toRaw(next) === toRaw(lastEmittedTree)) return
        loadedMap.value = new Map()
        loadingIds.value = new Set()
        loadGuard.invalidate()
      }
    )
    onUnmounted(() => loadGuard.invalidate())

    const derivedTree = computed(() =>
      mergeLoadedChildren(dropTree.value ?? treeDataProp.value, loadedMap.value)
    )

    watch(derivedTree, (tree) => {
      if (props.expandedKeys !== undefined) return
      const next = reconcileUncontrolledExpandedKeys({
        current: internalExpanded.value,
        treeData: tree,
        defaultExpandAll: props.defaultExpandAll,
        userHasToggled: userHasToggled.value
      })
      if (!sameKeyList(internalExpanded.value, next)) internalExpanded.value = next
    })

    const computedExpanded = computed(() => props.expandedKeys ?? internalExpanded.value)
    const computedSelected = computed(() => props.selectedKeys ?? internalSelected.value)
    const computedChecked = computed(() =>
      props.checkedKeys !== undefined
        ? resolveCheckedInput(
            derivedTree.value,
            checkedKeysInput(props.checkedKeys),
            undefined,
            props.checkStrictly
          )
        : internalChecked.value
    )
    const searchQuery = computed(() =>
      props.searchValue !== undefined ? props.searchValue : internalSearch.value
    )

    const matchNodes = () =>
      searchQuery.value
        ? filterTreeNodes(derivedTree.value, searchQuery.value, props.filterFn, props.filterMode)
        : undefined
    // SSR can re-evaluate a computed after the immediate watch writes expanded keys.
    const matchedKeys = inject(ssrContextKey, null) ? { value: matchNodes() } : computed(matchNodes)

    watch(
      [searchQuery, derivedTree, () => props.filterFn, () => props.filterMode],
      () => {
        const matches = matchedKeys.value
        const [nextExpandedKeys, snapshot] = resolveTreeFilterExpansion(
          uniqueTreeKeys,
          computedExpanded.value,
          savedExpanded.value,
          matches && (props.autoExpandParent ? getAutoExpandKeys(derivedTree.value, matches) : [])
        )
        savedExpanded.value = snapshot
        if (sameKeyList(computedExpanded.value, nextExpandedKeys)) return
        if (props.expandedKeys === undefined) internalExpanded.value = nextExpandedKeys
        emit('update:expandedKeys', nextExpandedKeys)
        if (props.expandedKeys !== undefined) warnControlledExpandedFilter(true)
      },
      { immediate: true }
    )

    const view = computed<TreeView>(() =>
      resolveTreeView({
        treeData: derivedTree.value,
        expandedKeys: computedExpanded.value,
        selectedKeys: computedSelected.value,
        checkedState: computedChecked.value,
        matchedKeys: matchedKeys.value,
        loadingKeys: Array.from(loadingIds.value, parseTreeKeyId),
        checkable: props.checkable,
        selectable: selection.value.selectable,
        hasLoadData: hasLoadData.value
      })
    )

    const loadedIds = computed(() => {
      const ids = new Set(loadedMap.value.keys())
      for (const key of props.loadedKeys ?? []) ids.add(treeKeyId(key))
      return ids
    })

    function commitExpanded(next: TreeNodeKey[], node: TreeNode, expanded: boolean): void {
      userHasToggled.value = true
      if (props.expandedKeys === undefined) internalExpanded.value = next
      emit('update:expandedKeys', next)
      emit('expand', next, { expanded, node })
      if (expanded) emit('node-expand', node, node.key)
      else emit('node-collapse', node, node.key)
    }

    function loadGate(node: TreeNode) {
      const id = treeKeyId(node.key)
      return gateBranchLoad({
        disabled: node.disabled,
        isLeaf: node.isLeaf,
        hasChildren: nodeHasChildren(node),
        hasLoadData: hasLoadData.value,
        loaded: loadedIds.value.has(id),
        loading: loadingIds.value.has(id)
      })
    }

    function finishLoaded(
      node: TreeNode,
      children: TreeNode[],
      load: LoadGuardHandle,
      intent: 'select' | 'expand'
    ): void {
      const id = treeKeyId(node.key)
      if (!loadGuard.isCurrent(load)) return
      const nextMap = new Map(loadedMap.value)
      nextMap.set(id, children)
      loadedMap.value = nextMap
      const nextSet = new Set(loadingIds.value)
      nextSet.delete(id)
      loadingIds.value = nextSet
      const nextTree = applyLoadedChildren(derivedTree.value, node.key, children)
      emit('load', node, children)
      emit(
        'update:loadedKeys',
        uniqueTreeKeys([...(props.loadedKeys ?? []), ...Array.from(nextMap.keys(), parseTreeKeyId)])
      )
      lastEmittedTree = nextTree
      emit('update:treeData', nextTree)
      const decision = decideAfterBranchLoad({
        childCount: children.length,
        intent,
        commitLoadedBranch: intent === 'select'
      })
      if (decision.commit) handleSelect(node.key)
    }

    function requestLoad(node: TreeNode, intent: 'select' | 'expand'): void {
      if (!props.loadData || node.disabled) return
      const id = treeKeyId(node.key)
      const load = loadGuard.begin(id)
      const expanded = computedExpanded.value.some((key) => sameTreeKey(key, node.key))
      if (!expanded) {
        commitExpanded(nextTreeExpandedKeys(computedExpanded.value, node.key, true), node, true)
      }
      loadingIds.value = new Set(loadingIds.value).add(id)
      props
        .loadData(node)
        .then((children) => finishLoaded(node, children, load, intent))
        .catch(() => {
          if (!loadGuard.isCurrent(load)) return
          const nextSet = new Set(loadingIds.value)
          nextSet.delete(id)
          loadingIds.value = nextSet
          devWarn('Tree.loadData', 'Tree loadData rejected; the node is not mutated.')
        })
    }

    function handleExpand(nodeKey: TreeNodeKey): void {
      const node = lookupTreeNode(view.value.index, nodeKey)
      if (!node || node.disabled) return
      const expanded = computedExpanded.value.some((key) => sameTreeKey(key, nodeKey))
      if (!expanded) {
        const gate = loadGate(node)
        if (gate === 'reject') return
        if (gate === 'load') {
          requestLoad(node, 'expand')
          return
        }
      }
      const next = nextTreeExpandedKeys(computedExpanded.value, node.key, !expanded)
      commitExpanded(next, node, !expanded)
    }

    const selectionAnchor = ref<TreeNodeKey | undefined>(undefined)

    function handleSelect(nodeKey: TreeNodeKey, shiftKey = false): void {
      const node = lookupTreeNode(view.value.index, nodeKey)
      if (!node || node.disabled || !selection.value.selectable) return
      if (shiftKey && selection.value.multiple) {
        const range = nextTreeRangeSelection({
          visibleKeys: view.value.visibleItems.map((item) => item.key),
          disabledKeys: view.value.visibleItems
            .filter((item) => item.node.disabled)
            .map((item) => item.key),
          anchor: selectionAnchor.value,
          key: node.key
        })
        selectionAnchor.value = range.anchor
        if (props.selectedKeys === undefined) internalSelected.value = range.keys
        emit('update:selectedKeys', range.keys)
        emit('select', range.keys, {
          selected: true,
          selectedNodes: range.keys
            .map((key) => lookupTreeNode(view.value.index, key))
            .filter((item): item is TreeNode => Boolean(item)),
          node
        })
        return
      }
      selectionAnchor.value = node.key
      const next = nextTreeSelectedKeys({
        current: computedSelected.value,
        key: node.key,
        multiple: selection.value.multiple,
        allowDeselect: props.allowDeselect
      })
      if (props.selectedKeys === undefined) internalSelected.value = next
      emit('update:selectedKeys', next)
      emit('select', next, {
        selected: next.some((key) => sameTreeKey(key, node.key)),
        selectedNodes: next
          .map((key) => lookupTreeNode(view.value.index, key))
          .filter((item): item is TreeNode => Boolean(item)),
        node
      })
    }

    function handleCheck(nodeKey: TreeNodeKey, checked: boolean): void {
      const node = lookupTreeNode(view.value.index, nodeKey)
      if (!node || node.disabled) return
      const nextState = nextTreeCheckedState(
        derivedTree.value,
        node.key,
        checked,
        computedChecked.value.checked,
        props.checkStrictly
      )
      if (props.checkedKeys === undefined) internalChecked.value = nextState
      const returnKeys = resolveOutwardCheckedKeys(
        nextState,
        derivedTree.value,
        props.checkStrategy,
        props.checkStrictly
      )
      emit('update:checkedKeys', returnKeys)
      emit('check', returnKeys, {
        checked,
        checkedNodes: returnKeys
          .map((key) => lookupTreeNode(view.value.index, key))
          .filter((item): item is TreeNode => Boolean(item)),
        node,
        halfChecked: nextState.halfChecked
      })
    }

    const typeahead = createTypeaheadHighlight()

    function handleKeyDown(event: KeyboardEvent, nodeKey: TreeNodeKey): void {
      if (isTypeaheadCharacter(event.key, event)) {
        const labels = view.value.visibleItems.map((item) => item.node.label)
        const from = view.value.visibleItems.findIndex((item) => sameTreeKey(item.key, nodeKey))
        const highlight = typeahead.push(
          event.key,
          labels,
          from,
          view.value.visibleItems.map((item) => Boolean(item.node.disabled))
        )
        if (highlight && highlight.index >= 0) {
          event.preventDefault()
          const row = view.value.visibleItems[highlight.index]
          if (row) activeKey.value = row.key
          return
        }
      }
      const action = resolveTreeKeyboardAction({
        key: event.key,
        nodeKey,
        view: view.value,
        expandedKeys: computedExpanded.value,
        activeKey: activeKey.value,
        checkable: props.checkable,
        selectable: selection.value.selectable,
        hasLoadData: hasLoadData.value,
        dir: dir.value
      })
      const patch = applyTreeKeyboard(action)
      if (!patch.preventDefault) return
      event.preventDefault()
      event.stopPropagation()
      if (patch.activeKey !== undefined) {
        activeKey.value = patch.activeKey
        const index = view.value.visibleItems.findIndex((item) =>
          sameTreeKey(item.key, patch.activeKey)
        )
        if (props.virtual) {
          alignTreeVirtualScroll(
            virtualRef.value?.getScrollElement(),
            index,
            props.itemHeight,
            props.height
          )
        }
        const id = treeKeyId(patch.activeKey)
        void nextTick(() => itemRefs.get(id)?.focus())
      }
      if (patch.expandKey !== undefined) handleExpand(patch.expandKey)
      if (patch.selectKey !== undefined) {
        const node = lookupTreeNode(view.value.index, patch.selectKey)
        const gate = node ? loadGate(node) : 'ready'
        if (gate === 'reject') return
        if (node && gate === 'load') requestLoad(node, 'select')
        else handleSelect(patch.selectKey)
      }
      if (patch.checkKey !== undefined && patch.checkChecked !== undefined) {
        handleCheck(patch.checkKey, patch.checkChecked)
      }
    }

    const drag = useDrag({
      containerId: dragContainerId,
      onDrop: (event) => {
        const dropKey = event.overItem?.id
        if (dropKey == null || sameTreeKey(dropKey, event.item.id)) return
        const nextTree = applyTreeDrop({
          treeData: derivedTree.value,
          dragKey: event.item.id,
          dropKey,
          position: dropPos.value
        })
        if (!nextTree) return
        if (props.treeData === undefined || dropTree.value !== undefined) {
          dropTree.value = nextTree
          dropTreeFrom.value = treeDataProp.value
        }
        emit('update:treeData', nextTree)
        emit('drop', {
          dragKey: event.item.id,
          dropKey,
          dropPosition: dropPos.value,
          treeData: nextTree
        })
        dropIndicator.value = null
      }
    })

    watch(
      [
        activeKey,
        () => props.itemHeight,
        () => props.height,
        () => props.virtual,
        () => view.value.visibleItems
      ],
      async () => {
        const key = activeKey.value
        if (key === undefined) return
        const index = view.value.visibleItems.findIndex((item) => sameTreeKey(item.key, key))
        if (index < 0) return
        if (props.virtual) {
          alignTreeVirtualScroll(
            virtualRef.value?.getScrollElement(),
            index,
            props.itemHeight,
            props.height
          )
        }
        const activeKeyChanged = !sameTreeKey(lastAlignedKey, key)
        lastAlignedKey = key
        if (!activeKeyChanged && !focusInsideTree && !focusBeforeUpdate) return
        await nextTick()
        const rowEl = itemRefs.get(treeKeyId(key))
        if (!hasTreeInlineDescendantFocus(rowEl)) rowEl?.focus()
      },
      { flush: 'post' }
    )

    function setSearchQuery(value: string): void {
      if (props.searchValue === undefined) {
        internalSearch.value = value
      }
      emit('update:searchValue', value)
      emit('search', value)
    }

    function renderLabel(
      label: string,
      query: string,
      matched: boolean
    ): string | (string | VNode)[] {
      if (!query || !matched) return label
      const segments = getHighlightSegments(label, query, { global: true, caseSensitive: false })
      if (segments.length === 0) return label
      return segments.map((segment, index) =>
        segment.highlighted
          ? h('mark', { key: index, class: highlightMarkClasses }, segment.text)
          : segment.text
      )
    }

    function renderRow(rowIndex: number, fillHeight: boolean): VNodeChild {
      const row = view.value.rows[rowIndex]
      if (!row) return null
      const node = row.item.node
      const isFocusable =
        !row.disabled && sameTreeKey(node.key, activeKey.value ?? view.value.defaultActiveKey)
      const indent = getTreeIndentSlots(row.item, props.showLine)
      const dropping =
        props.draggable &&
        dropIndicator.value !== null &&
        sameTreeKey(dropIndicator.value.key, node.key)
      const dropPosition = dropIndicator.value?.position

      return h(
        'div',
        {
          key: treeKeyId(node.key),
          class: classNames(
            getTreeNodeClasses(row.selected, row.disabled, props.blockNode || fillHeight, {
              active: isFocusable,
              interactive: selection.value.selectable || row.expandable || props.checkable
            }),
            fillHeight && 'h-full min-h-0 overflow-hidden',
            dropping && dropPosition === 'before' && treeDropBeforeClasses,
            dropping && dropPosition === 'after' && treeDropAfterClasses,
            dropping && dropPosition === 'inside' && treeDropInsideClasses
          ),
          ref: (el: unknown) => {
            const id = treeKeyId(node.key)
            const nodeEl = el as HTMLElement | null
            if (nodeEl) itemRefs.set(id, nodeEl)
            else itemRefs.delete(id)
          },
          role: 'treeitem',
          'data-tiger-treeitem-key': treeItemKeyAttr(node.key),
          'aria-level': row.item.level,
          'aria-setsize': row.setsize,
          'aria-posinset': row.posinset,
          'aria-disabled': row.disabled || undefined,
          'aria-selected': selection.value.selectable ? row.selected : undefined,
          'aria-expanded':
            node.isLeaf === true
              ? undefined
              : row.expandable || row.expanded
                ? row.expanded
                : undefined,
          'aria-busy': row.loading || undefined,
          'aria-checked': props.checkable ? (row.halfChecked ? 'mixed' : row.checked) : undefined,
          tabindex: isFocusable ? 0 : -1,
          draggable: props.draggable && !row.disabled ? true : undefined,
          onDragstart:
            props.draggable && !row.disabled
              ? (event: DragEvent) => {
                  event.stopPropagation()
                  const target = event.target as Element | null
                  if (target?.closest('button, input, label, [data-tiger-tree-check]')) {
                    event.preventDefault()
                    return
                  }
                  const index = view.value.visibleItems.findIndex((item) =>
                    sameTreeKey(item.key, node.key)
                  )
                  drag.startDrag(
                    { id: node.key, index: Math.max(0, index), containerId: dragContainerId },
                    event
                  )
                }
              : undefined,
          onDragover: props.draggable
            ? (event: DragEvent) => {
                event.stopPropagation()
                event.preventDefault()
                const index = view.value.visibleItems.findIndex((item) =>
                  sameTreeKey(item.key, node.key)
                )
                drag.dragOver(
                  { id: node.key, index: Math.max(0, index), containerId: dragContainerId },
                  event
                )
                const el = event.currentTarget as HTMLElement
                const rect = el.getBoundingClientRect()
                const position = resolveTreeDropPosition(
                  event.clientY,
                  rect.top,
                  rect.height,
                  node.isLeaf !== true
                )
                dropPos.value = position
                dropIndicator.value = { key: node.key, position }
                if (props.virtual) {
                  const scroller = virtualRef.value?.getScrollElement()
                  if (scroller) {
                    const box = scroller.getBoundingClientRect()
                    if (event.clientY < box.top + 24) edgeScroll.nudge(scroller, -16)
                    else if (event.clientY > box.bottom - 24) edgeScroll.nudge(scroller, 16)
                  }
                }
              }
            : undefined,
          onDrop: props.draggable
            ? (event: DragEvent) => {
                event.stopPropagation()
                drag.drop(event)
                dropIndicator.value = null
              }
            : undefined,
          onDragend: props.draggable
            ? () => {
                drag.endDrag()
                dropIndicator.value = null
              }
            : undefined,
          onFocus: (event: FocusEvent) => {
            if (!row.disabled && isTreeRowEventTarget(event)) activeKey.value = node.key
          },
          onMousedown: (event: MouseEvent) => {
            if (!row.disabled && shouldPreventTreeRowMouseDown(event)) event.preventDefault()
          },
          onClick: (event: MouseEvent) => {
            if (row.disabled || !isTreeRowEventTarget(event)) return
            activeKey.value = node.key
            emit('node-click', node, event)
            const gate = loadGate(node)
            if (gate === 'reject') return
            if (gate === 'load') {
              requestLoad(node, 'select')
              return
            }
            if (props.expandOnClick && row.expandable) handleExpand(node.key)
            if (selection.value.selectable) handleSelect(node.key, event.shiftKey)
          }
        },
        [
          indent.map((slot) =>
            h('span', { key: slot.key, class: getTreeIndentSlotClasses(slot), 'aria-hidden': true })
          ),
          row.expandable
            ? h(
                'button',
                {
                  type: 'button',
                  tabindex: -1,
                  'aria-hidden': 'true',
                  class: 'inline-flex items-center justify-center w-6 h-6 shrink-0',
                  onClick: (event: MouseEvent) => {
                    event.stopPropagation()
                    if (!row.disabled) {
                      activeKey.value = node.key
                      handleExpand(node.key)
                    }
                  }
                },
                [
                  h(
                    'svg',
                    {
                      class: getTreeNodeExpandIconClasses(row.expanded),
                      width: '16',
                      height: '16',
                      viewBox: '0 0 16 16',
                      fill: 'currentColor',
                      'aria-hidden': 'true',
                      focusable: 'false'
                    },
                    [h('path', { d: 'M6 4l4 4-4 4V4z' })]
                  )
                ]
              )
            : h('span', { class: treeNodeIndentClasses, 'aria-hidden': true }),
          props.checkable
            ? h(
                'span',
                {
                  'data-tiger-tree-check': '',
                  'data-checked': row.halfChecked ? 'mixed' : row.checked ? 'true' : 'false',
                  'aria-hidden': 'true',
                  class: classNames(
                    getCheckboxVisualClasses({
                      size: 'sm',
                      checked: row.checked,
                      indeterminate: row.halfChecked,
                      disabled: row.disabled
                    }),
                    'me-2 shrink-0'
                  ),
                  onClick: (event: MouseEvent) => {
                    event.stopPropagation()
                    if (row.disabled) return
                    handleCheck(node.key, nextCheckedFromTreeRow(row.checked, row.halfChecked))
                  }
                },
                row.checked || row.halfChecked
                  ? [
                      h(
                        'svg',
                        {
                          class: checkboxIconSizeClasses.sm,
                          viewBox: checkboxIconViewBox,
                          fill: 'none',
                          stroke: 'currentColor',
                          'stroke-width': '2',
                          'stroke-linecap': 'round',
                          'stroke-linejoin': 'round',
                          'aria-hidden': 'true',
                          focusable: 'false'
                        },
                        [
                          h('path', {
                            d: row.halfChecked ? checkboxIndeterminatePathD : checkboxCheckPathD
                          })
                        ]
                      )
                    ]
                  : []
              )
            : null,
          props.showIcon && (node.icon != null || node.directory)
            ? h(
                'span',
                {
                  class: treeNodeIconClasses,
                  'data-tiger-tree-directory': node.directory ? '' : undefined
                },
                renderNodeIcon(node.icon) ?? (node.directory ? '▸' : undefined)
              )
            : null,
          h(
            'span',
            {
              class: classNames(
                treeNodeLabelClasses,
                row.matched && searchQuery.value ? treeNodeLabelMatchedClasses : undefined
              )
            },
            renderLabel(node.label, searchQuery.value, row.matched)
          ),
          row.loading
            ? h('span', { class: 'inline-flex items-center' }, [
                h(
                  'svg',
                  {
                    class: treeLoadingClasses,
                    xmlns: 'http://www.w3.org/2000/svg',
                    fill: 'none',
                    viewBox: spinnerSvg.viewBox,
                    'aria-hidden': 'true',
                    focusable: 'false'
                  },
                  spinnerSvg.elements.map((el) => h(el.type, normalizeSvgAttrs(el.attrs)))
                ),
                h(
                  'span',
                  { class: 'sr-only' },
                  resolveLocaleText(
                    'Loading...',
                    mergedLocale.value?.common?.loadingText,
                    mergedLocale.value?.select?.loadingText
                  )
                )
              ])
            : null
        ]
      )
    }

    return () => {
      const {
        class: attrClass,
        style: attrStyle,
        'aria-label': _ariaLabel,
        'aria-labelledby': _labelledBy,
        role,
        ...restAttrs
      } = attrs as Record<string, unknown>
      const labelledBy =
        typeof attrs['aria-labelledby'] === 'string' ? attrs['aria-labelledby'] : undefined
      const name = labelledBy
        ? undefined
        : resolveLocaleText(labels.value.ariaLabel, props.ariaLabel, labels.value.ariaLabel)
      const emptyText = resolveLocaleText(
        mergedLocale.value?.empty?.noData ?? mergedLocale.value?.common?.emptyText ?? 'No data',
        props.emptyText,
        mergedLocale.value?.empty?.noData,
        mergedLocale.value?.common?.emptyText
      )
      const empty = view.value.rows.length === 0
      const search = props.searchable
        ? h('input', {
            type: 'search',
            class: treeSearchInputClasses,
            placeholder: resolveLocaleText('Search', mergedLocale.value?.common?.searchPlaceholder),
            'aria-label': resolveLocaleText(
              'Search',
              mergedLocale.value?.common?.searchPlaceholder
            ),
            value: searchQuery.value,
            onInput: (event: Event) => setSearchQuery((event.target as HTMLInputElement).value)
          })
        : null
      const treeBody = empty
        ? h('div', { class: treeEmptyStateClasses }, emptyText)
        : h(
            'div',
            {
              role: (typeof role === 'string' && role) || 'tree',
              'data-tiger-tree-root': '',
              ref: treeRootRef,
              'aria-label': name,
              'aria-labelledby': labelledBy,
              'aria-multiselectable': selection.value.multiple || undefined,
              onFocusin: () => {
                focusInsideTree = true
              },
              onFocusout: (event: FocusEvent) => {
                const next = event.relatedTarget
                if (isNodeOfAnyRealm(next) && (event.currentTarget as HTMLElement).contains(next)) {
                  return
                }
                focusInsideTree = false
              },
              onKeydown: (event: KeyboardEvent) => {
                const target = event.target as HTMLElement
                if (typeof target?.closest !== 'function') return
                const rowEl = target.closest('[data-tiger-treeitem-key]')
                const attr = rowEl?.getAttribute('data-tiger-treeitem-key')
                if (
                  attr == null ||
                  !rowEl ||
                  rowEl.closest(TREE_ROOT_SELECTOR) !== event.currentTarget
                ) {
                  return
                }
                const control = target.closest(TREE_INLINE_CONTROL_SELECTOR)
                if (
                  control &&
                  !(
                    control.parentElement === rowEl &&
                    control.getAttribute('aria-hidden') === 'true'
                  )
                ) {
                  return
                }
                handleKeyDown(event, parseTreeKeyId(attr))
              }
            },
            props.virtual
              ? [
                  h(
                    VirtualList,
                    {
                      ref: virtualRef,
                      role: 'none',
                      'data-tiger-tree-virtual': '',
                      itemCount: view.value.rows.length,
                      itemHeight: props.itemHeight,
                      height: props.height,
                      getItemKey: (index: number) => view.value.rows[index]?.item.node.key ?? index
                    },
                    {
                      default: ({ index }: { index: number }) => renderRow(index, true)
                    }
                  )
                ]
              : view.value.rows.map((_, index) => renderRow(index, false))
          )

      return h(
        'div',
        {
          ...restAttrs,
          class: classNames(
            treeBaseClasses,
            empty && 'p-4',
            props.className,
            coerceClassValue(attrClass)
          ),
          ...styleProp(attrStyle as StyleValue | undefined)
        },
        [search, treeBody]
      )
    }
  }
})

export default Tree
