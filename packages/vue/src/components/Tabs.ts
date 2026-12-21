import {
  defineComponent,
  computed,
  ref,
  provide,
  inject,
  PropType,
  h,
  useId,
  watch,
  onMounted,
  onBeforeUpdate,
  onBeforeUnmount,
  onUpdated,
  type VNode,
  type Component
} from 'vue'
import {
  DROPDOWN_CHEVRON_PATH,
  classNames,
  coerceClassValue,
  mergeStyleValues,
  getDropdownChevronClasses,
  getTabsContainerClasses,
  getTabItemClasses,
  getTabNavClasses,
  getTabNavListClasses,
  getTabPaneClasses,
  getTabIndicatorClasses,
  getTabIndicatorStyleFromBox,
  getTabContentClasses,
  getTabAddButtonClasses,
  tabCloseButtonClasses,
  getGestureTouchPoint,
  resolveSwipeGesture,
  isKeyActive,
  getNextActiveKey,
  getAdjacentEnabledKey,
  getTabKeyboardDelta,
  getTabSwipeDelta,
  isSwipeBlockedByNestedScroll,
  measureTabIndicatorBox,
  captureActiveElement,
  focusElement,
  formatTabKey,
  parseTabKey,
  resolveDisplayedActiveKey,
  resolveTabListOverflow,
  tabActivationSelectsOnArrow,
  isTabPaneType,
  isTabPaneChildProps,
  readTabPaneKey,
  pickTablistNamingAttrs,
  mergeTigerLocale,
  getTabsLabels,
  getLocaleDirection,
  type TabRecord,
  type TabIndicatorStyle,
  type TigerLocale,
  type TigerLocaleTabs,
  type TabType,
  type TabPosition,
  type TabSize
} from '@expcat/tigercat-core'
import { closeIconPathD, closeIconViewBox } from '@expcat/tigercat-core/icons/common'
import { flattenElementVNodes } from '../utils/flatten-vnodes'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'
import { Dropdown } from './Dropdown'
import type { PopupMenuItem } from '@expcat/tigercat-core'

export const TabsContextKey = Symbol('TabsContext')

export interface TabsContext {
  activeKey: string | number | undefined
  type: TabType
  size: TabSize
  tabPosition: TabPosition
  closable: boolean
  destroyInactiveTabPane: boolean
  lazy: boolean
  swipeable: boolean
  activation: 'automatic' | 'manual'
  overflowKeys: Array<string | number>
  idBase: string
  labels: Required<TigerLocaleTabs>
  handleTabClick: (key: string | number) => void
  handleTabClose: (key: string | number, event: Event) => void
}

export function useTabsContext(): TabsContext | undefined {
  return inject<TabsContext>(TabsContextKey)
}

export interface VueTabsProps {
  activeKey?: string | number
  defaultActiveKey?: string | number
  type?: TabType
  tabPosition?: TabPosition
  size?: TabSize
  closable?: boolean
  centered?: boolean
  destroyInactiveTabPane?: boolean
  lazy?: boolean
  swipeable?: boolean
  activation?: 'automatic' | 'manual'
  locale?: Partial<TigerLocale>
  labels?: Partial<TigerLocaleTabs>
  className?: string
  style?: Record<string, string | number>
}

export type TabsProps = VueTabsProps

export interface VueTabPaneProps {
  tabKey: string | number
  label: string
  disabled?: boolean
  closable?: boolean
  icon?: string | VNode
  className?: string
  style?: Record<string, string | number>
}

export type TabPaneProps = VueTabPaneProps

function isTabPaneVNode(child: VNode, tabPane: unknown): boolean {
  return (
    isTabPaneType(child.type, tabPane) ||
    isTabPaneChildProps((child.props ?? {}) as Record<string, unknown>)
  )
}

export const TabPane = defineComponent({
  name: 'TigerTabPane',
  inheritAttrs: false,
  props: {
    tabKey: {
      type: [String, Number] as PropType<string | number>,
      required: true
    },
    label: {
      type: String,
      required: true
    },
    disabled: {
      type: Boolean,
      default: false
    },
    closable: {
      type: Boolean,
      default: undefined
    },
    icon: {
      type: [String, Object] as PropType<string | VNode>,
      default: undefined
    },
    className: {
      type: String,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, string | number>>,
      default: undefined
    },
    renderMode: {
      type: String as PropType<'tab' | 'pane'>,
      default: 'pane'
    },
    tabId: {
      type: String,
      default: undefined
    },
    panelId: {
      type: String,
      default: undefined
    },
    tabIndex: {
      type: Number,
      default: undefined
    }
  },
  setup(props, { slots, attrs }) {
    const tabsContext = inject<TabsContext>(TabsContextKey)

    if (!tabsContext) {
      throw new Error('TabPane must be used within a Tabs component')
    }

    const isActive = computed(() => isKeyActive(props.tabKey, tabsContext.activeKey))
    const hasBeenActivated = ref(isActive.value)
    watch(isActive, (val) => {
      if (val) hasBeenActivated.value = true
    })

    const isClosable = computed(() =>
      props.closable !== undefined
        ? props.closable
        : tabsContext.closable && tabsContext.type === 'editable-card'
    )

    const panelMounted = computed(() =>
      tabsContext.lazy
        ? hasBeenActivated.value && (isActive.value || !tabsContext.destroyInactiveTabPane)
        : isActive.value || !tabsContext.destroyInactiveTabPane
    )

    const handleClick = () => {
      if (!props.disabled) tabsContext.handleTabClick(props.tabKey)
    }

    const handleClose = (event: Event) => {
      event.stopPropagation()
      if (!props.disabled) tabsContext.handleTabClose(props.tabKey, event)
    }

    const handleKeydown = (event: KeyboardEvent) => {
      if (props.disabled) return

      if (isClosable.value && (event.key === 'Backspace' || event.key === 'Delete')) {
        event.preventDefault()
        tabsContext.handleTabClose(props.tabKey, event)
        return
      }

      const tabList = (event.currentTarget as HTMLElement | null)?.closest('[role="tablist"]')
      const dir =
        tabList instanceof HTMLElement && getComputedStyle(tabList).direction === 'rtl'
          ? 'rtl'
          : 'ltr'
      const delta = getTabKeyboardDelta(event.key, tabsContext.tabPosition, dir)

      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        tabsContext.handleTabClick(props.tabKey)
        return
      }

      if (delta == null) return
      // Ctrl, Alt and Meta combos are browser or OS shortcuts, not tab navigation.
      if (event.ctrlKey || event.altKey || event.metaKey) return
      event.preventDefault()

      const tabButtons = Array.from(
        tabList?.querySelectorAll<HTMLElement>('[role="tab"]') ?? []
      ).filter((button) => !button.hasAttribute('hidden'))
      const records: TabRecord[] = tabButtons.map((button) => ({
        key: parseTabKey(button.getAttribute('data-tiger-tab-key')) ?? button.id,
        disabled: button.getAttribute('aria-disabled') === 'true'
      }))
      const enabled = records.filter((tab) => !tab.disabled)
      if (enabled.length === 0) return

      const nextKey =
        delta === 'home'
          ? enabled[0].key
          : delta === 'end'
            ? enabled[enabled.length - 1].key
            : getAdjacentEnabledKey(records, props.tabKey, delta)
      if (nextKey === undefined) return

      const nextButton = tabButtons.find((button) =>
        isKeyActive(parseTabKey(button.getAttribute('data-tiger-tab-key')) ?? button.id, nextKey)
      )
      nextButton?.focus()
      if (tabActivationSelectsOnArrow(tabsContext.activation)) tabsContext.handleTabClick(nextKey)
    }

    return () => {
      if (props.renderMode === 'tab') {
        const labelSlot = slots.label?.()
        const visibleLabel = labelSlot ?? props.label
        const usesLabelSlot = labelSlot != null
        return h(
          'button',
          {
            type: 'button',
            class: getTabItemClasses(
              isActive.value,
              props.disabled,
              tabsContext.type,
              tabsContext.size,
              tabsContext.tabPosition
            ),
            role: 'tab',
            id: props.tabId,
            'aria-controls': panelMounted.value ? props.panelId : undefined,
            'aria-selected': isActive.value,
            'aria-disabled': props.disabled || undefined,
            'aria-label': usesLabelSlot ? undefined : props.label,
            tabindex: props.disabled
              ? -1
              : typeof props.tabIndex === 'number'
                ? props.tabIndex
                : isActive.value
                  ? 0
                  : -1,
            'data-tiger-tabs-id': tabsContext.idBase,
            hidden:
              tabsContext.overflowKeys.some((key) => isKeyActive(key, props.tabKey)) || undefined,
            'data-tiger-tab-key': formatTabKey(props.tabKey),
            onClick: handleClick,
            onKeydown: handleKeydown
          },
          [
            props.icon && h('span', { class: 'flex items-center' }, props.icon),
            h('span', usesLabelSlot ? undefined : { 'aria-hidden': 'true' }, visibleLabel),
            isClosable.value &&
              h(
                'span',
                {
                  class: tabCloseButtonClasses,
                  'aria-hidden': 'true',
                  onClick: handleClose
                },
                h(
                  'svg',
                  {
                    class: 'w-4 h-4',
                    fill: 'none',
                    stroke: 'currentColor',
                    viewBox: closeIconViewBox,
                    'aria-hidden': 'true'
                  },
                  h('path', {
                    'stroke-linecap': 'round',
                    'stroke-linejoin': 'round',
                    'stroke-width': '2',
                    d: closeIconPathD
                  })
                )
              )
          ]
        )
      }

      if (!panelMounted.value) return null

      return h(
        'div',
        {
          ...attrs,
          class: classNames(
            getTabPaneClasses(isActive.value),
            props.className,
            coerceClassValue(attrs.class)
          ),
          ...styleProp(mergeStyleValues(attrs.style, props.style)),
          role: 'tabpanel',
          id: props.panelId,
          'aria-labelledby': props.tabId,
          'aria-hidden': !isActive.value,
          inert: isActive.value ? undefined : true
        },
        slots.default?.()
      )
    }
  }
})

function createMoreTrigger(label: string, open: boolean): VNode {
  return h('button', { type: 'button', 'data-tiger-tabs-more': '' }, [
    label,
    h(
      'svg',
      {
        class: getDropdownChevronClasses(open),
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '2',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'aria-hidden': 'true'
      },
      [h('path', { d: DROPDOWN_CHEVRON_PATH })]
    )
  ])
}

export const Tabs = defineComponent({
  name: 'TigerTabs',
  inheritAttrs: false,
  props: {
    activeKey: {
      type: [String, Number] as PropType<string | number>,
      default: undefined
    },
    defaultActiveKey: {
      type: [String, Number] as PropType<string | number>,
      default: undefined
    },
    type: {
      type: String as PropType<TabType>,
      default: 'line' as TabType
    },
    tabPosition: {
      type: String as PropType<TabPosition>,
      default: 'top' as TabPosition
    },
    size: {
      type: String as PropType<TabSize>,
      default: 'md' as TabSize
    },
    activation: {
      type: String as PropType<'automatic' | 'manual'>,
      default: 'automatic'
    },
    closable: {
      type: Boolean,
      default: false
    },
    centered: {
      type: Boolean,
      default: false
    },
    destroyInactiveTabPane: {
      type: Boolean,
      default: false
    },
    lazy: {
      type: Boolean,
      default: false
    },
    swipeable: {
      type: Boolean,
      default: false
    },
    className: {
      type: String,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, string | number>>,
      default: undefined
    },
    locale: {
      type: Object as PropType<Partial<TigerLocale>>,
      default: undefined
    },
    labels: {
      type: Object as PropType<Partial<TigerLocaleTabs>>,
      default: undefined
    }
  },
  emits: ['update:activeKey', 'change', 'edit', 'tab-click'],
  setup(props, { slots, emit, attrs }) {
    const config = useTigerConfig()
    const idBase = `tiger-tabs-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getTabsLabels(mergedLocale.value, props.labels))
    const dir = computed(() => getLocaleDirection(mergedLocale.value))

    const internalActiveKey = ref<string | number | undefined>(props.defaultActiveKey)
    const pendingFocusKey = ref<string | number | null>(null)
    const swipeStart = ref<ReturnType<typeof getGestureTouchPoint> | null>(null)
    const tabListEl = ref<HTMLElement | null>(null)
    const tabContentEl = ref<HTMLElement | null>(null)
    const overflowKeys = ref<Array<string | number>>([])
    const tabSizeCache = new Map<string, { inline: number; block: number }>()
    const indicatorBox = ref<TabIndicatorStyle>({ opacity: '0' })
    let lastTabRecords: TabRecord[] = []
    let resizeObserver: ResizeObserver | null = null
    let observedTabNodes: HTMLElement[] = []
    let focusedPaneElement: HTMLElement | null = null

    onBeforeUpdate(() => {
      const content = tabContentEl.value
      const active = captureActiveElement(content?.ownerDocument)
      focusedPaneElement = active && content?.contains(active) ? active : null
    })

    const currentActiveKey = computed(() =>
      props.activeKey !== undefined ? props.activeKey : internalActiveKey.value
    )

    const handleTabClick = (key: string | number) => {
      emit('tab-click', key)
      if (isKeyActive(key, currentActiveKey.value)) return
      if (props.activeKey === undefined) internalActiveKey.value = key
      emit('update:activeKey', key)
      emit('change', key)
    }

    const handleTabClose = (key: string | number, event: Event) => {
      event.stopPropagation()
      if (isKeyActive(key, currentActiveKey.value)) {
        const next = getNextActiveKey(key, currentActiveKey.value, lastTabRecords)
        if (next !== undefined) {
          pendingFocusKey.value = next
          if (props.activeKey === undefined) internalActiveKey.value = next
          emit('update:activeKey', next)
          emit('change', next)
        }
      }
      emit('edit', { targetKey: key, action: 'remove' })
    }

    const focusPendingTab = () => {
      const pending = pendingFocusKey.value
      if (pending == null) return
      if (!isKeyActive(pending, currentActiveKey.value)) {
        pendingFocusKey.value = null
        return
      }
      const list = tabListEl.value
      const tabId = `${idBase}-tab-${formatTabKey(pending)}`
      const tab = list?.querySelector<HTMLElement>(`#${CSS.escape(tabId)}`)
      if (tab?.hidden) return
      pendingFocusKey.value = null
      if (!tab) return
      const doc = tab.ownerDocument
      if (doc.activeElement !== doc.body && !list?.parentElement?.contains(doc.activeElement)) {
        return
      }
      tab.focus()
    }

    const measureOverflow = () => {
      const list = tabListEl.value
      if (!list) return
      const buttons = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'))
      const keys = buttons.map(
        (button) => button.getAttribute('data-tiger-tab-key') ?? formatTabKey(button.id)
      )
      const inlineSizes: number[] = []
      const blockSizes: number[] = []
      buttons.forEach((button, index) => {
        const rect = button.getBoundingClientRect()
        const cacheKey = keys[index]
        if (rect.width > 0 && rect.height > 0) {
          tabSizeCache.set(cacheKey, { inline: rect.width, block: rect.height })
        }
        const cached = tabSizeCache.get(cacheKey)
        inlineSizes.push(cached?.inline ?? rect.width)
        blockSizes.push(cached?.block ?? rect.height)
      })
      const vertical = props.tabPosition === 'left' || props.tabPosition === 'right'
      const listStyle = getComputedStyle(list)
      const gapRaw = vertical ? listStyle.rowGap : listStyle.columnGap
      const gapValue = Number.parseFloat(gapRaw)
      const displayedKey = resolveDisplayedActiveKey(currentActiveKey.value, lastTabRecords)
      const portWidth = list.clientWidth
      const portHeight = list.clientHeight
      let candidateWidth = portWidth
      let candidateHeight = portHeight
      const nav = list.parentElement
      let more = nav?.querySelector<HTMLElement>('[data-tiger-tabs-more]') ?? null
      while (more && more.parentElement !== nav) more = more.parentElement
      if (more && nav) {
        const navStyle = getComputedStyle(nav)
        const navGap = Number.parseFloat(vertical ? navStyle.rowGap : navStyle.columnGap)
        const spacing = Number.isFinite(navGap) ? navGap : 0
        let permanentSize = 0
        let permanentCount = 0
        Array.from(nav.children).forEach((child) => {
          if (child === list || child === more || child.classList.contains('sr-only')) return
          const style = getComputedStyle(child)
          if (
            style.display === 'none' ||
            style.position === 'absolute' ||
            style.position === 'fixed'
          ) {
            return
          }
          const rect = child.getBoundingClientRect()
          permanentSize += vertical ? rect.height : rect.width
          permanentCount += 1
        })
        if (vertical) {
          candidateHeight = Math.max(0, nav.clientHeight - permanentSize - permanentCount * spacing)
        } else {
          candidateWidth = Math.max(0, nav.clientWidth - permanentSize - permanentCount * spacing)
        }
      }
      const measurement = {
        position: props.tabPosition,
        keys,
        inlineSizes,
        blockSizes,
        clientWidth: candidateWidth,
        clientHeight: candidateHeight,
        activeKey: displayedKey === undefined ? undefined : formatTabKey(displayedKey),
        gap: Number.isFinite(gapValue) ? gapValue : 0
      }
      let split = resolveTabListOverflow(measurement)
      // More sits outside the port. Only the all-fit check uses its restored capacity.
      if (more && split.overflow.length > 0) {
        split = resolveTabListOverflow({
          ...measurement,
          clientWidth: portWidth,
          clientHeight: portHeight
        })
      }
      const overflow = split.overflow.map((key) => parseTabKey(key) ?? key)
      const same =
        overflowKeys.value.length === split.overflow.length &&
        overflowKeys.value.every((key, index) => formatTabKey(key) === split.overflow[index])
      if (!same) overflowKeys.value = overflow
    }

    const updateIndicator = () => {
      const list = tabListEl.value
      if (!list || props.type !== 'line') {
        indicatorBox.value = { opacity: '0' }
        return
      }
      const tab = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
      const computedDir = getComputedStyle(list).direction === 'rtl' ? 'rtl' : dir.value
      indicatorBox.value = getTabIndicatorStyleFromBox(
        measureTabIndicatorBox(list, tab, props.tabPosition, computedDir),
        props.tabPosition
      )
    }

    const syncObservedTabs = (list: HTMLElement): boolean => {
      const nextNodes = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'))
      const changed =
        nextNodes.length !== observedTabNodes.length ||
        nextNodes.some((node, index) => node !== observedTabNodes[index])
      if (!changed) return false

      if (resizeObserver) {
        const previousNodes = new Set(observedTabNodes)
        const nextNodeSet = new Set(nextNodes)
        observedTabNodes.forEach((node) => {
          if (!nextNodeSet.has(node)) resizeObserver?.unobserve(node)
        })
        nextNodes.forEach((node) => {
          if (!previousNodes.has(node)) resizeObserver?.observe(node)
        })
      }
      observedTabNodes = nextNodes
      return true
    }

    const bindIndicatorObserver = () => {
      resizeObserver?.disconnect()
      resizeObserver = null
      observedTabNodes = []
      const list = tabListEl.value
      if (!list) return
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          updateIndicator()
          measureOverflow()
        })
        resizeObserver.observe(list)
        if (list.parentElement) resizeObserver.observe(list.parentElement)
        syncObservedTabs(list)
      }
      updateIndicator()
      measureOverflow()
    }

    onUpdated(() => {
      const list = tabListEl.value
      if (!list) return
      const nodesChanged = syncObservedTabs(list)
      if (nodesChanged || !resizeObserver) measureOverflow()
    })
    onUpdated(focusPendingTab)
    onUpdated(() => {
      const previous = focusedPaneElement
      focusedPaneElement = null
      const content = tabContentEl.value
      const doc = content?.ownerDocument
      if (
        !previous ||
        !content ||
        !doc ||
        doc.activeElement !== doc.body ||
        !content.contains(previous) ||
        previous.closest('[role="tabpanel"]')?.getAttribute('aria-hidden') !== 'false'
      ) {
        return
      }
      focusElement(previous)
    })

    onMounted(bindIndicatorObserver)
    onBeforeUnmount(() => resizeObserver?.disconnect())
    watch(
      () => [currentActiveKey.value, props.tabPosition, props.type, dir.value],
      () => {
        bindIndicatorObserver()
      },
      { flush: 'post' }
    )

    const handleContentTouchStart = (event: TouchEvent) => {
      if (!props.swipeable || event.touches.length !== 1) return
      swipeStart.value = getGestureTouchPoint(event.touches, event.timeStamp)
    }

    const handleContentTouchEnd = (event: TouchEvent) => {
      if (!props.swipeable || !swipeStart.value || event.changedTouches.length !== 1) return
      const axis = props.tabPosition === 'left' || props.tabPosition === 'right' ? 'y' : 'x'
      if (isSwipeBlockedByNestedScroll(event.target, event.currentTarget, axis)) {
        swipeStart.value = null
        return
      }
      const endPoint = getGestureTouchPoint(event.changedTouches, event.timeStamp)
      const swipe = resolveSwipeGesture(swipeStart.value, endPoint, {
        minDistance: 48,
        maxCrossAxisRatio: 0.75
      })
      swipeStart.value = null
      if (!swipe) return
      const computedDir =
        tabListEl.value && getComputedStyle(tabListEl.value).direction === 'rtl' ? 'rtl' : dir.value
      const delta = getTabSwipeDelta(swipe.direction, props.tabPosition, computedDir)
      if (delta == null) return
      const nextKey = getAdjacentEnabledKey(lastTabRecords, currentActiveKey.value, delta)
      if (nextKey !== undefined) handleTabClick(nextKey)
    }

    provide<TabsContext>(TabsContextKey, {
      get activeKey() {
        return resolveDisplayedActiveKey(currentActiveKey.value, lastTabRecords)
      },
      get type() {
        return props.type
      },
      get size() {
        return props.size
      },
      get tabPosition() {
        return props.tabPosition
      },
      get closable() {
        return props.closable
      },
      get destroyInactiveTabPane() {
        return props.destroyInactiveTabPane
      },
      get lazy() {
        return props.lazy
      },
      get swipeable() {
        return props.swipeable
      },
      get activation() {
        return props.activation
      },
      get overflowKeys() {
        return overflowKeys.value
      },
      idBase,
      get labels() {
        return labels.value
      },
      handleTabClick,
      handleTabClose
    })

    return () => {
      const children = flattenElementVNodes(slots.default?.() as VNode[] | undefined)
      const validChildren: Array<{
        type: string | Component
        props: Record<string, unknown>
        children: unknown
        key: string | number
      }> = []
      const tabRecords: TabRecord[] = []

      for (const child of children) {
        if (!isTabPaneVNode(child, TabPane)) continue
        const childProps = (child.props ?? {}) as Record<string, unknown>
        const key = readTabPaneKey(childProps)
        if (key === undefined) continue
        const paneClosable =
          childProps.closable === true || childProps.closable === ''
            ? true
            : childProps.closable === false
              ? false
              : props.closable && props.type === 'editable-card'
        tabRecords.push({
          key,
          disabled: childProps.disabled === true || childProps.disabled === '',
          closable: paneClosable,
          label: typeof childProps.label === 'string' ? childProps.label : undefined
        })
        const paneType =
          typeof child.type === 'string' || typeof child.type === 'object'
            ? (child.type as string | Component)
            : 'div'
        validChildren.push({
          type: paneType,
          props: childProps,
          children: child.children,
          key
        })
      }

      lastTabRecords = tabRecords
      const displayedKey = resolveDisplayedActiveKey(currentActiveKey.value, tabRecords)
      const tabItems: VNode[] = []
      const tabPanes: VNode[] = []

      for (const child of validChildren) {
        const tabId = `${idBase}-tab-${formatTabKey(child.key)}`
        const panelId = `${idBase}-panel-${formatTabKey(child.key)}`
        tabItems.push(
          h(
            child.type,
            {
              ...child.props,
              key: `tab-${formatTabKey(child.key)}`,
              renderMode: 'tab',
              tabId,
              panelId,
              tabIndex: isKeyActive(child.key, displayedKey) ? 0 : -1
            },
            child.children as VNode[] | undefined
          )
        )
        tabPanes.push(
          h(
            child.type,
            {
              ...child.props,
              key: `pane-${formatTabKey(child.key)}`,
              renderMode: 'pane',
              tabId,
              panelId
            },
            child.children as VNode[] | undefined
          )
        )
      }

      const naming = pickTablistNamingAttrs(attrs as Record<string, unknown>)
      const tabNavContent = h('div', { class: getTabNavClasses(props.tabPosition, props.type) }, [
        h(
          'div',
          {
            ref: (el) => {
              tabListEl.value = el as HTMLElement | null
            },
            class: getTabNavListClasses(props.tabPosition, props.centered, props.type),
            role: 'tablist',
            dir: dir.value,
            'aria-label':
              naming['aria-label'] ??
              (naming['aria-labelledby'] ? undefined : labels.value.tablistAriaLabel),
            'aria-labelledby': naming['aria-labelledby'],
            id: naming.id,
            'aria-orientation':
              props.tabPosition === 'left' || props.tabPosition === 'right'
                ? 'vertical'
                : 'horizontal'
          },
          [
            props.type === 'line'
              ? h('div', {
                  'data-tiger-tabs-indicator': 'true',
                  'aria-hidden': 'true',
                  class: getTabIndicatorClasses(props.type, props.tabPosition),
                  style: indicatorBox.value
                })
              : null,
            ...tabItems
          ]
        ),
        overflowKeys.value.length > 0
          ? h(
              Dropdown,
              {
                items: overflowKeys.value.map((key) => {
                  const tab = tabRecords.find((record) => isKeyActive(record.key, key))
                  return { key, label: tab?.label ?? String(key), disabled: tab?.disabled }
                }),
                showArrow: false,
                onSelect: (item: PopupMenuItem) => {
                  pendingFocusKey.value = item.key
                  handleTabClick(item.key)
                }
              },
              {
                trigger: ({ open }: { open: boolean }) =>
                  createMoreTrigger(labels.value.moreTabs, open)
              }
            )
          : null,
        ...tabRecords
          .filter((tab) => tab.closable && !tab.disabled)
          .map((tab) =>
            h(
              'button',
              {
                key: `close-${formatTabKey(tab.key)}`,
                type: 'button',
                class: 'sr-only',
                tabindex: -1,
                'aria-label': labels.value.closeTabAriaLabel.replace(
                  '{label}',
                  String(tab.label ?? tab.key)
                ),
                onClick: (event: Event) => handleTabClose(tab.key, event)
              },
              labels.value.closeTabAriaLabel.replace('{label}', String(tab.label ?? tab.key))
            )
          ),
        props.type === 'editable-card'
          ? h(
              'button',
              {
                type: 'button',
                class: getTabAddButtonClasses(props.tabPosition),
                onClick: () => emit('edit', { targetKey: undefined, action: 'add' }),
                'aria-label': labels.value.addTabAriaLabel
              },
              '+'
            )
          : null
      ])

      const tabContent = h(
        'div',
        {
          ref: (el) => {
            tabContentEl.value = el as HTMLElement | null
          },
          class: getTabContentClasses(props.tabPosition),
          onTouchstart: handleContentTouchStart,
          onTouchend: handleContentTouchEnd,
          onTouchcancel: () => {
            swipeStart.value = null
          }
        },
        tabPanes
      )

      return h(
        'div',
        {
          class: classNames(
            getTabsContainerClasses(props.tabPosition),
            props.className,
            coerceClassValue((attrs as { class?: unknown }).class)
          ),
          ...styleProp(mergeStyleValues((attrs as { style?: unknown }).style, props.style))
        },
        props.tabPosition === 'bottom' ? [tabContent, tabNavContent] : [tabNavContent, tabContent]
      )
    }
  }
})

export default Tabs
