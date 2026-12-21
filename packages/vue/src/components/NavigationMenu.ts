import {
  defineComponent,
  computed,
  ref,
  provide,
  inject,
  PropType,
  h,
  onBeforeUnmount,
  onMounted,
  nextTick,
  watch,
  useId,
  Fragment,
  Teleport,
  isVNode,
  type ComputedRef,
  type Ref,
  type VNode
} from 'vue'
import {
  callUnknownEventHandler,
  applyNavigationMenuPanelKey,
  classNames,
  coerceClassValue,
  mergeStyleValues,
  createNavigationMenuHoverSession,
  getNavigationMenuBarItems,
  getNavigationMenuClasses,
  getNavigationMenuListClasses,
  getNavigationMenuItemClasses,
  getNavigationMenuTriggerClasses,
  getNavigationMenuChevronClasses,
  getNavigationMenuContentClasses,
  getNavigationMenuIndicatorStyle,
  measureNavigationIndicator,
  createTypeaheadHighlight,
  isTypeaheadCharacter,
  markTypeaheadMatch,
  getNavigationMenuLinkClasses,
  getNavigationMenuItemValue,
  getNavigationMenuRovingTabIndex,
  getNavigationMenuTabExitTarget,
  navigationMenuValueId,
  sameNavigationMenuValue,
  NAVIGATION_MENU_ENTER_CLASS,
  NAVIGATION_MENU_CHEVRON_PATH,
  NAVIGATION_MENU_BAR_ITEM_ATTR,
  NAVIGATION_MENU_ITEM_VALUE_ATTR,
  NAVIGATION_MENU_DEFAULT_DELAY_DURATION,
  NAVIGATION_MENU_DEFAULT_SKIP_DELAY_DURATION,
  NAVIGATION_MENU_DEFAULT_OFFSET,
  isNavigationMenuValueOpen,
  isNavigationMenuOpen,
  resolveNavigationMenuOpenValue,
  resolveNavigationMenuTabStopValue,
  resolveElementDir,
  isNavigationMenuTriggerOpenKey,
  handleMenubarNavigation,
  focusFirstNavigationMenuPanelItem,
  captureActiveElement,
  restoreFocus,
  resolveLinkAddress,
  isFocusInsideNavigationMenu,
  getOpenPanelFromMenubar,
  shouldKeepNavigationMenuOpen,
  warnNavigationMenuOpenWithoutValue,
  isHTMLElement,
  type NavigationMenuValue,
  type FloatingPlacement
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'

import type {
  NavigationMenuProps as CoreNavigationMenuProps,
  NavigationMenuItemProps as CoreNavigationMenuItemProps,
  NavigationMenuTriggerProps as CoreNavigationMenuTriggerProps,
  NavigationMenuContentProps as CoreNavigationMenuContentProps,
  NavigationMenuLinkProps as CoreNavigationMenuLinkProps
} from '@expcat/tigercat-core'
import { useVueAnchoredOverlay, renderVueOverlayTeleport } from '../utils/overlay'

function findNavigationMenuValueElement(
  list: HTMLElement,
  current: NavigationMenuValue
): HTMLElement | undefined {
  const id = navigationMenuValueId(current)
  return Array.from(
    list.querySelectorAll<HTMLElement>(`[${NAVIGATION_MENU_ITEM_VALUE_ATTR}]`)
  ).find((element) => element.getAttribute(NAVIGATION_MENU_ITEM_VALUE_ATTR) === id)
}

function indicatorStyle(
  list: HTMLElement | null,
  current: NavigationMenuValue | null | undefined
): Record<string, string> {
  if (!list || current == null) return getNavigationMenuIndicatorStyle(0, 0)
  const trigger = findNavigationMenuValueElement(list, current)
  if (!trigger) return getNavigationMenuIndicatorStyle(0, 0)
  const dir = getComputedStyle(list).direction === 'rtl' ? 'rtl' : 'ltr'
  const measured = measureNavigationIndicator(
    trigger.getBoundingClientRect(),
    list.getBoundingClientRect(),
    dir
  )
  return getNavigationMenuIndicatorStyle(measured.start, measured.size)
}

export const NavigationMenuContextKey = Symbol('NavigationMenuContext')
export const NavigationMenuItemContextKey = Symbol('NavigationMenuItemContext')
export const NavigationMenuContentContextKey = Symbol('NavigationMenuContentContext')

export interface NavigationMenuContext {
  value: ComputedRef<NavigationMenuValue | null>
  current: ComputedRef<NavigationMenuValue | null | undefined>
  viewport: ComputedRef<boolean>
  viewportEl: Ref<HTMLElement | null>
  typeahead: ReturnType<typeof createTypeaheadHighlight>
  tabStopValue: Ref<NavigationMenuValue | null>
  setTabStopValue: (next: NavigationMenuValue | null) => void
  setValue: (next: NavigationMenuValue | null, options?: { restoreFocus?: boolean }) => void
  scheduleOpen: (itemValue: NavigationMenuValue) => void
  scheduleClose: (itemValue: NavigationMenuValue) => void
  cancelClose: () => void
  closeOnClick: boolean
  openOnHover: boolean
  handleItemClick: () => void
  handleFocusLeave: (event: FocusEvent) => void
  portal: ComputedRef<boolean>
  disabled: boolean
  offset: number
  placement: FloatingPlacement
  showArrow: boolean
  rootRef: Ref<HTMLElement | null>
  menubarRef: Ref<HTMLElement | null>
}

export interface NavigationMenuItemContext {
  value: NavigationMenuValue
  isOpen: ComputedRef<boolean>
  disabled: boolean
  hasPanel: Ref<boolean>
  mega: Ref<boolean>
  triggerRef: Ref<HTMLElement | null>
  contentRef: Ref<HTMLElement | null>
  contentId: string
  open: (focusPanel?: boolean) => void
  close: (options?: { restoreFocus?: boolean }) => void
  scheduleOpen: () => void
  scheduleClose: () => void
  cancelClose: () => void
  showArrow: boolean
}

export interface NavigationMenuContentContext {
  inPanel: true
  mega: boolean
}

export function useNavigationMenuContext(): NavigationMenuContext | null {
  return inject(NavigationMenuContextKey, null)
}

function splitClassStyleAttrs(attrs: Record<string, unknown>): {
  restAttrs: Record<string, unknown>
  attrsClass: unknown
  attrsStyle: unknown
} {
  const {
    class: attrsClass,
    style: attrsStyle,
    ...restAttrs
  } = attrs as {
    class?: unknown
    style?: unknown
  } & Record<string, unknown>
  return { restAttrs, attrsClass, attrsStyle }
}

function nodesHaveList(nodes: unknown[]): boolean {
  for (const node of nodes) {
    if (!isVNode(node)) continue
    if (node.type === NavigationMenuList) return true
    if (node.type === Fragment && Array.isArray(node.children)) {
      if (nodesHaveList(node.children as unknown[])) return true
    }
  }
  return false
}

function isNavigationMenuContentNode(node: VNode): boolean {
  return node.type === NavigationMenuContent
}

/** Template shorthand `mega` passes the raw empty-string attr on the vnode. */
function navigationMenuContentNodeIsMega(node: VNode): boolean {
  if (!isNavigationMenuContentNode(node)) return false
  const mega = (node.props as { mega?: boolean | string } | null)?.mega
  return mega === true || mega === ''
}

function commitMenubarKey(root: NavigationMenuContext | null, event: KeyboardEvent): boolean {
  if (!root?.menubarRef.value) return false
  if (isTypeaheadCharacter(event.key, event)) {
    const nodes = getNavigationMenuBarItems(root.menubarRef.value)
    const current = isHTMLElement(event.target) ? event.target : null
    const hit = root.typeahead.push(
      event.key,
      nodes.map((node) => (node.textContent ?? '').trim()),
      current ? Math.max(0, nodes.indexOf(current)) : 0,
      nodes.map((node) => node.getAttribute('aria-disabled') === 'true')
    )
    if (hit && hit.index >= 0) {
      event.preventDefault()
      markTypeaheadMatch(nodes, hit.index)
      nodes[hit.index]?.focus()
      const value = getNavigationMenuItemValue(nodes[hit.index])
      if (value != null) root.setTabStopValue(value)
      return true
    }
  }
  const next = handleMenubarNavigation(root.menubarRef.value, event)
  if (!next) return false
  const value = getNavigationMenuItemValue(next)
  if (value != null) root.setTabStopValue(value)
  return true
}

export type VueNavigationMenuLinkProps = CoreNavigationMenuLinkProps

export const NavigationMenuLink = defineComponent({
  name: 'TigerNavigationMenuLink',
  inheritAttrs: false,
  props: {
    href: {
      type: String,
      default: undefined
    },
    target: {
      type: String,
      default: undefined
    },
    rel: {
      type: String,
      default: undefined
    },
    disabled: {
      type: Boolean,
      default: false
    },
    active: {
      type: Boolean,
      default: false
    },
    className: {
      type: String,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, unknown>>,
      default: undefined
    }
  },
  emits: ['click'],
  setup(props, { slots, emit, attrs }) {
    const attrsRecord = attrs as Record<string, unknown>
    const root = inject<NavigationMenuContext | null>(NavigationMenuContextKey, null)
    const item = inject<NavigationMenuItemContext | null>(NavigationMenuItemContextKey, null)
    const content = inject<NavigationMenuContentContext | null>(
      NavigationMenuContentContextKey,
      null
    )

    const inPanel = Boolean(content)
    const disabled = computed(
      () => props.disabled || Boolean(item?.disabled) || Boolean(root?.disabled)
    )

    const handleClick = (event: MouseEvent) => {
      if (disabled.value) {
        event.preventDefault()
        event.stopPropagation()
        return
      }

      emit('click', event)
      root?.handleItemClick()
    }

    const keepTriggerFocus = (event: Event) => {
      if (!inPanel || disabled.value) return
      // A portaled panel is outside the menubar document. Chrome moves focus
      // on pointerdown, which fires focusout with a null relatedTarget and
      // closes the menu before click, so the item action never runs.
      if (event.cancelable) event.preventDefault()
    }

    const handleFocus = () => {
      if (inPanel) return
      if (!item || !item.hasPanel.value) {
        root?.setValue(null, { restoreFocus: false })
      }
      if (item) root?.setTabStopValue(item.value)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (inPanel) return
      commitMenubarKey(root, event)
    }

    const linkClasses = computed(() =>
      classNames(
        getNavigationMenuLinkClasses(disabled.value, inPanel, props.active),
        props.className,
        coerceClassValue((attrsRecord as { class?: unknown }).class)
      )
    )

    const mergedStyle = computed(() =>
      mergeStyleValues((attrsRecord as { style?: unknown }).style, props.style)
    )

    return () => {
      const { restAttrs } = splitClassStyleAttrs(attrsRecord)
      const isDisabled = disabled.value
      const address = resolveLinkAddress({
        href: props.href,
        target: props.target,
        rel: props.rel,
        disabled: isDisabled
      })
      const isAnchor = Boolean(address.href)
      const inMegaPanel = inPanel && Boolean(content?.mega)
      const tabIndex = inPanel
        ? inMegaPanel
          ? undefined
          : -1
        : getNavigationMenuRovingTabIndex(item?.value ?? '', root?.tabStopValue.value)

      const tag = isAnchor ? 'a' : props.href ? 'span' : 'button'

      return h(
        tag,
        {
          ...restAttrs,
          href: address.href,
          target: isAnchor ? address.target : undefined,
          rel: isAnchor ? address.rel : undefined,
          type: tag === 'button' ? 'button' : undefined,
          class: linkClasses.value,
          ...styleProp(mergedStyle.value),
          role: inMegaPanel ? undefined : 'menuitem',
          tabindex: tabIndex,
          [NAVIGATION_MENU_BAR_ITEM_ATTR]: inPanel || isDisabled ? undefined : '',
          [NAVIGATION_MENU_ITEM_VALUE_ATTR]: inPanel
            ? undefined
            : navigationMenuValueId(item?.value),
          'aria-disabled': isDisabled || undefined,
          'aria-current': props.active ? 'page' : undefined,
          disabled: tag === 'button' ? isDisabled : undefined,
          'data-tiger-navigation-menu-link': '',
          'data-active': props.active ? 'true' : undefined,
          onClick: handleClick,
          onPointerdown: (event: PointerEvent) => {
            keepTriggerFocus(event)
            callUnknownEventHandler(restAttrs.onPointerdown, event)
          },
          onMousedown: (event: MouseEvent) => {
            keepTriggerFocus(event)
            callUnknownEventHandler(restAttrs.onMousedown, event)
          },
          onFocus: (event: FocusEvent) => {
            handleFocus()
            callUnknownEventHandler(restAttrs.onFocus, event)
          },
          onKeydown: (event: KeyboardEvent) => {
            handleKeyDown(event)
            callUnknownEventHandler(restAttrs.onKeydown, event)
          }
        },
        slots.default?.()
      )
    }
  }
})

export interface VueNavigationMenuTriggerProps extends CoreNavigationMenuTriggerProps {}

export const NavigationMenuTrigger = defineComponent({
  name: 'TigerNavigationMenuTrigger',
  inheritAttrs: false,
  props: {
    disabled: {
      type: Boolean,
      default: false
    },
    showArrow: {
      type: Boolean,
      default: undefined
    },
    className: {
      type: String,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, unknown>>,
      default: undefined
    }
  },
  setup(props, { slots, attrs }) {
    const attrsRecord = attrs as Record<string, unknown>
    const root = inject<NavigationMenuContext | null>(NavigationMenuContextKey, null)
    const item = inject<NavigationMenuItemContext | null>(NavigationMenuItemContextKey, null)

    const disabled = computed(
      () => props.disabled || Boolean(item?.disabled) || Boolean(root?.disabled)
    )
    const showArrow = computed(() =>
      props.showArrow !== undefined ? props.showArrow : (item?.showArrow ?? true)
    )

    const handleMouseEnter = () => {
      if (disabled.value || !root?.openOnHover) return
      item?.scheduleOpen()
    }

    const handleMouseLeave = () => {
      if (!root?.openOnHover) return
      item?.scheduleClose()
    }

    const handleClick = (event: MouseEvent) => {
      if (disabled.value) {
        event.preventDefault()
        return
      }
      if (item?.isOpen.value) item.close({ restoreFocus: false })
      else item?.open()
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (disabled.value || !item) return

      if (commitMenubarKey(root, event)) return

      if (isNavigationMenuTriggerOpenKey(event.key) && item.hasPanel.value) {
        event.preventDefault()
        item.open(true)
        return
      }

      if (event.key === 'Escape' && item.isOpen.value) {
        event.preventDefault()
        item.close()
        item.triggerRef.value?.focus()
      }
    }

    const triggerClasses = computed(() =>
      classNames(
        getNavigationMenuTriggerClasses(disabled.value, Boolean(item?.isOpen.value)),
        props.className,
        coerceClassValue((attrsRecord as { class?: unknown }).class)
      )
    )

    const mergedStyle = computed(() =>
      mergeStyleValues((attrsRecord as { style?: unknown }).style, props.style)
    )

    return () => {
      if (!item) return null

      const { restAttrs } = splitClassStyleAttrs(attrsRecord)
      const chevron = showArrow.value
        ? h(
            'svg',
            {
              class: getNavigationMenuChevronClasses(item.isOpen.value),
              viewBox: '0 0 24 24',
              fill: 'none',
              stroke: 'currentColor',
              'stroke-width': '2',
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round',
              'aria-hidden': 'true'
            },
            [h('path', { d: NAVIGATION_MENU_CHEVRON_PATH })]
          )
        : null

      return h(
        'button',
        {
          ...restAttrs,
          ref: item.triggerRef,
          type: 'button',
          class: triggerClasses.value,
          ...styleProp(mergedStyle.value),
          role: 'menuitem',
          tabindex: getNavigationMenuRovingTabIndex(item.value, root?.tabStopValue.value),
          [NAVIGATION_MENU_BAR_ITEM_ATTR]: disabled.value ? undefined : '',
          [NAVIGATION_MENU_ITEM_VALUE_ATTR]: navigationMenuValueId(item.value),
          'aria-haspopup': item.mega.value ? undefined : 'menu',
          'aria-expanded': item.isOpen.value,
          'aria-controls': item.contentId,
          'aria-disabled': disabled.value || undefined,
          disabled: disabled.value,
          'data-state': item.isOpen.value ? 'open' : 'closed',
          'data-tiger-navigation-menu-trigger': '',
          onMouseenter: (event: MouseEvent) => {
            handleMouseEnter()
            callUnknownEventHandler(restAttrs.onMouseenter, event)
          },
          onMouseleave: (event: MouseEvent) => {
            handleMouseLeave()
            callUnknownEventHandler(restAttrs.onMouseleave, event)
          },
          onFocus: (event: FocusEvent) => {
            root?.setTabStopValue(item.value)
            callUnknownEventHandler(restAttrs.onFocus, event)
          },
          onClick: (event: MouseEvent) => {
            handleClick(event)
            callUnknownEventHandler(restAttrs.onClick, event)
          },
          onKeydown: (event: KeyboardEvent) => {
            handleKeyDown(event)
            callUnknownEventHandler(restAttrs.onKeydown, event)
          }
        },
        [slots.default?.(), chevron]
      )
    }
  }
})

export interface VueNavigationMenuContentProps extends CoreNavigationMenuContentProps {}

export const NavigationMenuContent = defineComponent({
  name: 'TigerNavigationMenuContent',
  inheritAttrs: false,
  props: {
    mega: {
      type: Boolean,
      default: false
    },
    className: {
      type: String,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, unknown>>,
      default: undefined
    }
  },
  setup(props, { slots, attrs }) {
    const attrsRecord = attrs as Record<string, unknown>
    const root = inject<NavigationMenuContext | null>(NavigationMenuContextKey, null)
    const item = inject<NavigationMenuItemContext | null>(NavigationMenuItemContextKey, null)

    const panelContext: NavigationMenuContentContext = {
      inPanel: true,
      get mega() {
        return props.mega
      }
    }
    provide(NavigationMenuContentContextKey, panelContext)

    const portalEnabled = computed(() => Boolean(root?.portal.value))
    const overlayEnabled = computed(
      () => Boolean(item) && Boolean(item?.isOpen.value) && !item?.disabled
    )

    const overlay = useVueAnchoredOverlay({
      referenceRef: item?.triggerRef ?? ref(null),
      floatingRef: item?.contentRef ?? ref(null),
      enabled: overlayEnabled,
      placement: () => root?.placement ?? 'bottom-start',
      offset: () => root?.offset ?? NAVIGATION_MENU_DEFAULT_OFFSET,
      portal: portalEnabled,
      dismissOnOutside: true,
      dismissOnEscape: true,
      onDismiss: () => item?.close({ restoreFocus: false })
    })

    const handleMouseEnter = () => {
      item?.cancelClose()
    }

    const handleMouseLeave = () => {
      if (!root?.openOnHover) return
      item?.scheduleClose()
    }

    const handleFocusOut = (event: FocusEvent) => {
      root?.handleFocusLeave(event)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const panel = item?.contentRef.value
      if (!panel || !item || !root) return
      if (!panel.contains(event.target as Node | null)) return

      const dir = resolveElementDir(root.rootRef.value ?? root.menubarRef.value)
      const action = applyNavigationMenuPanelKey({
        event,
        panel,
        dir,
        mode: props.mega ? 'mega' : 'menu'
      })
      if (!action || action === 'menu-nav') return

      event.stopPropagation()

      if (action === 'close-to-trigger') {
        item.close()
        item.triggerRef.value?.focus()
        return
      }

      if (action === 'move-menubar-next' && root.menubarRef.value) {
        item.close({ restoreFocus: false })
        item.triggerRef.value?.focus()
        const next = handleMenubarNavigation(root.menubarRef.value, event)
        const value = getNavigationMenuItemValue(next)
        if (value != null) root.setTabStopValue(value)
        return
      }

      if (action === 'tab-exit' || action === 'shift-tab-exit') {
        const nav = root.rootRef.value
        const target = nav
          ? getNavigationMenuTabExitTarget(nav, panel, action === 'shift-tab-exit')
          : null
        item.close({ restoreFocus: false })
        target?.focus()
      }
    }

    const panelClasses = computed(() =>
      classNames(overlay.floatingClasses.value, NAVIGATION_MENU_ENTER_CLASS)
    )

    const innerClasses = computed(() =>
      classNames(
        getNavigationMenuContentClasses(props.mega),
        props.className,
        coerceClassValue((attrsRecord as { class?: unknown }).class)
      )
    )

    const mergedStyle = computed(() =>
      mergeStyleValues(
        (attrsRecord as { style?: unknown }).style,
        props.mega ? { minWidth: '28rem', ...props.style } : props.style
      )
    )

    return () => {
      if (!item || !root) return null

      const { restAttrs } = splitClassStyleAttrs(attrsRecord)
      const isOpen = item.isOpen.value

      const popup = h(
        'div',
        {
          ref: item.contentRef,
          class: panelClasses.value,
          style: overlay.floatingStyles.value,
          'data-positioned': overlay.positioned.value,
          'data-tiger-navigation-menu-content': '',
          hidden: !isOpen,
          onMouseenter: handleMouseEnter,
          onMouseleave: handleMouseLeave,
          onFocusout: handleFocusOut,
          onKeydown: handleKeyDown
        },
        [
          h(
            'div',
            {
              ...restAttrs,
              id: item.contentId,
              class: innerClasses.value,
              ...styleProp(mergedStyle.value),
              role: props.mega ? undefined : 'menu'
            },
            slots.default?.()
          )
        ]
      )

      if (root.viewport.value && !props.mega) {
        if (!isOpen) return null
        const target = root.viewportEl.value
        if (!target) return null
        return h(Teleport, { to: target }, [
          h(
            'div',
            {
              ...restAttrs,
              id: item.contentId,
              ref: item.contentRef,
              class: innerClasses.value,
              ...styleProp(mergedStyle.value),
              role: 'menu',
              'data-tiger-navigation-menu-content': '',
              onMouseenter: (event: MouseEvent) => {
                handleMouseEnter()
                callUnknownEventHandler(restAttrs.onMouseenter, event)
              },
              onMouseleave: (event: MouseEvent) => {
                handleMouseLeave()
                callUnknownEventHandler(restAttrs.onMouseleave, event)
              },
              onFocusout: (event: FocusEvent) => {
                handleFocusOut(event)
                callUnknownEventHandler(restAttrs.onFocusout, event)
              },
              onKeydown: (event: KeyboardEvent) => {
                handleKeyDown(event)
                callUnknownEventHandler(restAttrs.onKeydown, event)
              }
            },
            slots.default?.()
          )
        ])
      }

      return renderVueOverlayTeleport(popup, overlay.target.value, !portalEnabled.value)
    }
  }
})

export interface VueNavigationMenuItemProps extends CoreNavigationMenuItemProps {}

export const NavigationMenuItem = defineComponent({
  name: 'TigerNavigationMenuItem',
  inheritAttrs: false,
  props: {
    value: {
      type: [String, Number] as PropType<NavigationMenuValue>,
      default: undefined
    },
    disabled: {
      type: Boolean,
      default: false
    },
    className: {
      type: String,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, unknown>>,
      default: undefined
    }
  },
  setup(props, { slots, attrs }) {
    const attrsRecord = attrs as Record<string, unknown>
    const root = inject<NavigationMenuContext | null>(NavigationMenuContextKey, null)

    const autoValue = `tiger-navigation-menu-item-${useId()}`
    const itemValue = computed(() => props.value ?? autoValue)
    const triggerRef = ref<HTMLElement | null>(null)
    const contentRef = ref<HTMLElement | null>(null)
    const hasPanel = ref(false)
    const mega = ref(false)

    const isOpen = computed(
      () =>
        Boolean(root) &&
        !props.disabled &&
        !root?.disabled &&
        isNavigationMenuValueOpen(itemValue.value, root?.value.value)
    )

    const contentId = `${autoValue}-content`

    const open = (focusPanel = false) => {
      if (props.disabled || !root) return
      root.cancelClose()
      root.setValue(itemValue.value)
      root.setTabStopValue(itemValue.value)
      if (!focusPanel) return
      nextTick(() => {
        const panel = contentRef.value ?? document.getElementById(contentId)
        if (panel) focusFirstNavigationMenuPanelItem(panel, mega.value)
      })
    }

    const close = (options?: { restoreFocus?: boolean }) => {
      if (!root) return
      if (isOpen.value) root.setValue(null, options)
    }

    const scheduleOpen = () => {
      if (props.disabled || !root) return
      root.scheduleOpen(itemValue.value)
    }

    const scheduleClose = () => {
      if (!root) return
      root.scheduleClose(itemValue.value)
    }

    const cancelClose = () => {
      root?.cancelClose()
    }

    const itemContext: NavigationMenuItemContext = {
      get value() {
        return itemValue.value
      },
      isOpen,
      get disabled() {
        return props.disabled
      },
      hasPanel,
      mega,
      triggerRef,
      contentRef,
      contentId,
      open,
      close,
      scheduleOpen,
      scheduleClose,
      cancelClose,
      get showArrow() {
        return root?.showArrow ?? true
      }
    }
    provide(NavigationMenuItemContextKey, itemContext)

    const itemClasses = computed(() =>
      classNames(
        getNavigationMenuItemClasses(),
        props.className,
        coerceClassValue((attrsRecord as { class?: unknown }).class)
      )
    )

    const mergedStyle = computed(() =>
      mergeStyleValues((attrsRecord as { style?: unknown }).style, props.style)
    )

    return () => {
      const children = slots.default?.() ?? []
      hasPanel.value = children.some((node: VNode) => node.type === NavigationMenuContent)
      mega.value = children.some((node: VNode) => navigationMenuContentNodeIsMega(node))
      const { restAttrs } = splitClassStyleAttrs(attrsRecord)
      return h(
        'li',
        {
          ...restAttrs,
          class: itemClasses.value,
          ...styleProp(mergedStyle.value),
          role: 'none',
          'data-tiger-navigation-menu-item': '',
          'data-state': isOpen.value ? 'open' : 'closed'
        },
        children
      )
    }
  }
})

export interface VueNavigationMenuListProps {
  className?: string
  style?: Record<string, unknown>
}

export type NavigationMenuListProps = VueNavigationMenuListProps

export const NavigationMenuList = defineComponent({
  name: 'TigerNavigationMenuList',
  inheritAttrs: false,
  props: {
    className: {
      type: String,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, unknown>>,
      default: undefined
    }
  },
  setup(props, { slots, attrs }) {
    const attrsRecord = attrs as Record<string, unknown>
    const root = inject<NavigationMenuContext | null>(NavigationMenuContextKey, null)
    const listRef = ref<HTMLElement | null>(null)
    const indicatorBox = ref<Record<string, string> | undefined>(undefined)
    let resizeObserver: ResizeObserver | null = null

    const syncTabStop = () => {
      if (root) root.menubarRef.value = listRef.value
      if (!listRef.value || !root) return
      const next = resolveNavigationMenuTabStopValue({
        items: getNavigationMenuBarItems(listRef.value),
        tabStopValue: root.tabStopValue.value
      })
      if (next != null && !sameNavigationMenuValue(next, root.tabStopValue.value)) {
        root.setTabStopValue(next)
      }
    }

    const publishIndicator = () => {
      const next = indicatorStyle(listRef.value, root?.current.value)
      const prev = indicatorBox.value
      if (
        prev?.insetInlineStart === next.insetInlineStart &&
        prev?.inlineSize === next.inlineSize
      ) {
        return
      }
      indicatorBox.value = next
    }

    const bindIndicatorGeometry = () => {
      resizeObserver?.disconnect()
      resizeObserver = null
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', publishIndicator)
      }
      const list = listRef.value
      const current = root?.current.value
      if (!list || current == null || typeof window === 'undefined') return
      publishIndicator()
      window.addEventListener('resize', publishIndicator)
      if (typeof ResizeObserver === 'undefined') return
      const trigger = findNavigationMenuValueElement(list, current)
      resizeObserver = new ResizeObserver(() => {
        publishIndicator()
      })
      resizeObserver.observe(list)
      if (trigger) resizeObserver.observe(trigger)
    }

    onMounted(() => {
      syncTabStop()
      bindIndicatorGeometry()
    })
    onBeforeUnmount(() => {
      resizeObserver?.disconnect()
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', publishIndicator)
      }
    })
    watch(
      () => root?.current.value,
      () => {
        bindIndicatorGeometry()
      }
    )

    const listClasses = computed(() =>
      classNames(
        getNavigationMenuListClasses(),
        props.className,
        coerceClassValue((attrsRecord as { class?: unknown }).class)
      )
    )

    const mergedStyle = computed(() =>
      mergeStyleValues((attrsRecord as { style?: unknown }).style, props.style)
    )

    return () => {
      nextTick(syncTabStop)
      const { restAttrs } = splitClassStyleAttrs(attrsRecord)
      return h(
        'ul',
        {
          ...restAttrs,
          ref: listRef,
          class: listClasses.value,
          ...styleProp(mergedStyle.value),
          role: 'menubar',
          'data-tiger-navigation-menu-list': ''
        },
        [
          slots.default?.(),
          root?.current.value != null
            ? h('span', {
                'data-tiger-navigation-indicator': '',
                class: 'absolute bottom-0 h-0.5 bg-[var(--tiger-primary)]',
                style: indicatorBox.value ?? indicatorStyle(listRef.value, root.current.value)
              })
            : null
        ]
      )
    }
  }
})

export interface VueNavigationMenuProps extends CoreNavigationMenuProps {}

export type NavigationMenuProps = VueNavigationMenuProps

export const NavigationMenu = defineComponent({
  name: 'TigerNavigationMenu',
  inheritAttrs: false,
  props: {
    value: {
      type: [String, Number] as PropType<NavigationMenuValue | null>,
      default: undefined
    },
    defaultValue: {
      type: [String, Number] as PropType<NavigationMenuValue | null>,
      default: undefined
    },
    current: {
      type: [String, Number] as PropType<NavigationMenuValue | null>,
      default: undefined
    },
    viewport: { type: Boolean, default: false },
    open: {
      type: Boolean,
      default: undefined
    },
    defaultOpen: {
      type: Boolean,
      default: false
    },
    openOnHover: {
      type: Boolean,
      default: false
    },
    disabled: {
      type: Boolean,
      default: false
    },
    closeOnClick: {
      type: Boolean,
      default: true
    },
    delayDuration: {
      type: Number,
      default: NAVIGATION_MENU_DEFAULT_DELAY_DURATION
    },
    skipDelayDuration: {
      type: Number,
      default: NAVIGATION_MENU_DEFAULT_SKIP_DELAY_DURATION
    },
    showArrow: {
      type: Boolean,
      default: true
    },
    portal: {
      type: Boolean,
      default: true
    },
    offset: {
      type: Number,
      default: NAVIGATION_MENU_DEFAULT_OFFSET
    },
    placement: {
      type: String as PropType<FloatingPlacement>,
      default: 'bottom-start' as FloatingPlacement
    },
    className: {
      type: String,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, unknown>>,
      default: undefined
    }
  },
  emits: ['update:value', 'value-change', 'update:open', 'open-change'],
  setup(props, { slots, emit, attrs }) {
    const attrsRecord = attrs as Record<string, unknown>

    const previousActiveElement = ref<HTMLElement | null>(null)
    const rootRef = ref<HTMLElement | null>(null)
    const menubarRef = ref<HTMLElement | null>(null)
    const tabStopValue = ref<NavigationMenuValue | null>(null)
    const initialValue = props.defaultValue ?? (props.defaultOpen ? (props.value ?? null) : null)
    const internalValue = ref<NavigationMenuValue | null>(
      isNavigationMenuOpen(initialValue) ? (initialValue as NavigationMenuValue) : null
    )

    const currentValue = computed(() =>
      resolveNavigationMenuOpenValue({
        value: props.value,
        internalValue: internalValue.value
      })
    )

    const currentOpen = computed(() => isNavigationMenuOpen(currentValue.value))

    const setValue = (next: NavigationMenuValue | null, options?: { restoreFocus?: boolean }) => {
      if (props.disabled && next != null) return

      hover.clear()

      const resolvedNext = isNavigationMenuOpen(next) ? next : null
      const wasOpen = isNavigationMenuOpen(currentValue.value)
      const willOpen = resolvedNext != null

      if (willOpen && !wasOpen) {
        const active = captureActiveElement()
        if (active && menubarRef.value?.contains(active)) {
          previousActiveElement.value = active
        }
      }

      if (props.value === undefined) {
        internalValue.value = resolvedNext
      }

      emit('update:value', resolvedNext)
      emit('value-change', resolvedNext)
      emit('update:open', willOpen)
      emit('open-change', willOpen)

      if (!willOpen && options?.restoreFocus !== false) {
        restoreFocus(previousActiveElement.value)
        previousActiveElement.value = null
      }
    }

    const hover = createNavigationMenuHoverSession({
      getDelayDuration: () => props.delayDuration,
      getSkipDelayDuration: () => props.skipDelayDuration,
      getValue: () => currentValue.value,
      setValue,
      isDisabled: () => props.disabled,
      shouldStayOpen: () => {
        const panel = getOpenPanelFromMenubar(menubarRef.value)
        return shouldKeepNavigationMenuOpen({
          nav: rootRef.value,
          panel,
          active: panel?.ownerDocument.activeElement ?? null
        })
      }
    })

    const handleItemClick = () => {
      if (props.closeOnClick) setValue(null, { restoreFocus: false })
    }

    let focusLeaveTimer: ReturnType<typeof setTimeout> | null = null
    const clearFocusLeave = () => {
      if (focusLeaveTimer == null) return
      clearTimeout(focusLeaveTimer)
      focusLeaveTimer = null
    }

    const handleFocusLeave = (event: FocusEvent) => {
      if (event.relatedTarget != null) {
        if (isFocusInsideNavigationMenu(rootRef.value, menubarRef.value, event.relatedTarget)) {
          return
        }
        if (!isNavigationMenuOpen(currentValue.value)) return
        clearFocusLeave()
        setValue(null, { restoreFocus: false })
        return
      }
      if (!isNavigationMenuOpen(currentValue.value)) return
      clearFocusLeave()
      focusLeaveTimer = setTimeout(() => {
        focusLeaveTimer = null
        if (isFocusInsideNavigationMenu(rootRef.value, menubarRef.value, null)) return
        if (!isNavigationMenuOpen(currentValue.value)) return
        setValue(null, { restoreFocus: false })
      }, 0)
    }

    onBeforeUnmount(() => {
      hover.clear()
      clearFocusLeave()
    })

    onMounted(() => {
      warnNavigationMenuOpenWithoutValue(
        props.open,
        isNavigationMenuOpen(props.value ?? props.defaultValue ?? internalValue.value)
      )
    })

    const portalEnabled = computed(() => props.portal)
    const viewportEl = ref<HTMLElement | null>(null)
    const typeahead = createTypeaheadHighlight()

    const navigationMenuContext: NavigationMenuContext = {
      value: currentValue,
      current: computed(() => props.current),
      viewport: computed(() => props.viewport),
      viewportEl,
      typeahead,
      tabStopValue,
      setTabStopValue: (next) => {
        tabStopValue.value = next
      },
      setValue,
      scheduleOpen: hover.scheduleOpen,
      scheduleClose: hover.scheduleClose,
      cancelClose: hover.cancelClose,
      get closeOnClick() {
        return props.closeOnClick
      },
      get openOnHover() {
        return props.openOnHover
      },
      handleItemClick,
      handleFocusLeave,
      portal: portalEnabled,
      get disabled() {
        return props.disabled
      },
      get offset() {
        return props.offset
      },
      get placement() {
        return props.placement
      },
      get showArrow() {
        return props.showArrow
      },
      rootRef,
      menubarRef
    }
    provide(NavigationMenuContextKey, navigationMenuContext)

    const containerClasses = computed(() =>
      classNames(
        getNavigationMenuClasses(),
        props.className,
        coerceClassValue((attrsRecord as { class?: unknown }).class)
      )
    )

    const mergedStyle = computed(() =>
      mergeStyleValues((attrsRecord as { style?: unknown }).style, props.style)
    )

    return () => {
      const defaultSlot = slots.default?.() ?? []
      const hasList = nodesHaveList(defaultSlot)
      const children = hasList
        ? defaultSlot
        : [h(NavigationMenuList, null, { default: () => defaultSlot })]

      const { restAttrs } = splitClassStyleAttrs(attrsRecord)

      return h(
        'nav',
        {
          ...restAttrs,
          ref: rootRef,
          class: containerClasses.value,
          ...styleProp(mergedStyle.value),
          'data-tiger-navigation-menu': '',
          'data-tiger-navigation-viewport': props.viewport ? 'true' : undefined,
          'data-state': currentOpen.value ? 'open' : 'closed',
          onFocusout: (event: FocusEvent) => {
            handleFocusLeave(event)
            callUnknownEventHandler(restAttrs.onFocusout, event)
          }
        },
        [
          ...children,
          props.viewport
            ? h('div', {
                ref: viewportEl,
                'data-tiger-navigation-viewport-panel': '',
                hidden: !currentOpen.value
              })
            : null
        ]
      )
    }
  }
})

export default NavigationMenu
