import {
  defineComponent,
  computed,
  ref,
  shallowRef,
  provide,
  inject,
  PropType,
  h,
  onBeforeUnmount,
  onMounted,
  nextTick,
  VNode,
  cloneVNode,
  watch,
  watchSyncEffect,
  useId,
  type ComputedRef
} from 'vue'
import {
  callUnknownEventHandler,
  classNames,
  getSecureRel,
  resolveLinkHref,
  coerceClassValue,
  mergeStyleValues,
  getContextMenuContainerClasses,
  getContextMenuTriggerClasses,
  getContextMenuMenuClasses,
  getDropdownSeparatorClasses,
  getContextMenuItemClasses,
  getContextMenuSubTriggerClasses,
  getContextMenuSubChevronClasses,
  createContextMenuVirtualReference,
  getContextMenuOpenPoint,
  getContextMenuSubKeys,
  getContextMenuSubPlacement,
  getOverlayTriggerAria,
  CONTEXT_MENU_ENTER_CLASS,
  CONTEXT_MENU_SUB_HIDE_DELAY_MS,
  CONTEXT_MENU_SUB_CHEVRON_PATH,
  isBrowser,
  isContextMenuKeyboardEvent,
  resolvePopupMenuItemType,
  popupMenuItemHref,
  popupMenuItemCloses,
  popupMenuItemRole,
  popupMenuAccessibleName,
  getPopupMenuItemClasses,
  getPopupMenuShortcutClasses,
  POPUP_MENU_SUBMENU_SURFACE_CLASSES,
  nextPopupMenuCheck,
  getNavLabels,
  type PopupMenuItem,
  type PopupMenuCheckChange,
  handleMenuNavigation,
  focusFirstMenuItem,
  captureActiveElement,
  restoreFocus,
  type ContextMenuPoint,
  type FloatingPlacement
} from '@expcat/tigercat-core'
import { captureContextMenuFocus } from '../../../core/src/internal/context-menu-focus'
import { isPanelWithinClippingBounds } from '../../../core/src/internal/inline-submenu'
import { usePopupMenuTypeahead } from '../utils/use-popup-menu-typeahead'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'

import type {
  ContextMenuProps as CoreContextMenuProps,
  ContextMenuMenuProps as CoreContextMenuMenuProps,
  ContextMenuItemProps as CoreContextMenuItemProps,
  ContextMenuSubProps as CoreContextMenuSubProps
} from '@expcat/tigercat-core'
import { renderVueOverlayTeleport, useVueAnchoredOverlay } from '../utils/overlay'
import { assignOverlayTriggerRef, renderOverlayTrigger } from '../utils/overlay-trigger'

export interface VueContextMenuMenuProps extends CoreContextMenuMenuProps {}

// PURE on each component in this file lets a bundle drop the ones it does not import.
// An imported component is unchanged, because defineComponent returns the options object as is.
export const ContextMenuMenu = /* @__PURE__ */ defineComponent({
  name: 'TigerContextMenuMenu',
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
    const attrsStyle = (attrsRecord as { style?: unknown }).style

    const mergedStyle = computed(() => mergeStyleValues(attrsStyle, props.style))

    return () => {
      const {
        class: attrsClass,
        style: _style,
        ...restAttrs
      } = attrsRecord as {
        class?: unknown
        style?: unknown
      } & Record<string, unknown>

      return h(
        'div',
        {
          ...restAttrs,
          class: classNames(
            getContextMenuMenuClasses(),
            props.className,
            coerceClassValue(attrsClass)
          ),
          role: 'menu',
          ...styleProp(mergedStyle.value)
        },
        slots.default?.()
      )
    }
  }
})

export const ContextMenuContextKey = Symbol('ContextMenuContext')

export interface ContextMenuContext {
  closeOnClick: boolean
  handleItemClick: () => void
  portal: ComputedRef<boolean>
  visible: ComputedRef<boolean>
}

export type VueContextMenuItemProps = CoreContextMenuItemProps

export const ContextMenuItem = /* @__PURE__ */ defineComponent({
  name: 'TigerContextMenuItem',
  inheritAttrs: false,
  props: {
    disabled: {
      type: Boolean,
      default: false
    },
    divided: {
      type: Boolean,
      default: false
    },
    href: {
      type: String,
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
  emits: ['click'],
  setup(props, { slots, emit, attrs }) {
    const attrsRecord = attrs as Record<string, unknown>
    const attrsStyle = (attrsRecord as { style?: unknown }).style

    const context = inject<ContextMenuContext | null>(ContextMenuContextKey, null)

    const handleClick = (event: MouseEvent) => {
      if (props.disabled) {
        event.preventDefault()
        return
      }

      if (context?.closeOnClick) {
        context.handleItemClick()
      }

      emit('click', event)
    }

    const mergedStyle = computed(() => mergeStyleValues(attrsStyle, props.style))

    return () => {
      const {
        class: attrsClass,
        style: _style,
        ...restAttrs
      } = attrsRecord as {
        class?: unknown
        style?: unknown
      } & Record<string, unknown>

      const safeHref = resolveLinkHref(props.href, { disabled: props.disabled })
      const isLink = Boolean(safeHref)
      const target = restAttrs.target as string | undefined
      const rel = restAttrs.rel as string | undefined
      return h(
        isLink ? 'a' : 'button',
        {
          ...restAttrs,
          ...(isLink
            ? { href: safeHref, rel: getSecureRel(target, rel) }
            : { type: 'button', href: undefined, rel: undefined }),
          class: classNames(
            getContextMenuItemClasses(props.disabled, props.divided),
            props.className,
            coerceClassValue(attrsClass)
          ),
          role: 'menuitem',
          tabindex: -1,
          'aria-disabled': props.disabled || undefined,
          disabled: isLink ? undefined : props.disabled,
          onClick: handleClick,
          ...styleProp(mergedStyle.value)
        },
        slots.default?.()
      )
    }
  }
})

export interface VueContextMenuSubProps extends CoreContextMenuSubProps {}

export const ContextMenuSub = /* @__PURE__ */ defineComponent({
  name: 'TigerContextMenuSub',
  inheritAttrs: false,
  props: {
    itemKey: {
      type: [String, Number] as PropType<string | number>,
      default: undefined
    },
    title: {
      type: String,
      default: ''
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
    const attrsStyle = (attrsRecord as { style?: unknown }).style

    const context = inject<ContextMenuContext | null>(ContextMenuContextKey, null)

    const isHovered = ref(false)
    const isOpenByKeyboard = ref(false)
    const titleRef = ref<HTMLElement | null>(null)
    const popupRef = ref<HTMLElement | null>(null)
    let popupCloseTimer: ReturnType<typeof setTimeout> | null = null

    const isExpanded = computed(() => isHovered.value || isOpenByKeyboard.value)
    const portalEnabled = computed(() => Boolean(context?.portal.value))

    const subMenuId = `tiger-context-menu-sub-${useId()}`

    const overlay = useVueAnchoredOverlay({
      referenceRef: titleRef,
      floatingRef: popupRef,
      enabled: computed(() => Boolean(context) && isExpanded.value && !props.disabled),
      placement: () =>
        getContextMenuSubPlacement(
          titleRef.value?.closest('[dir]')?.getAttribute('dir') ??
            (typeof document === 'undefined'
              ? undefined
              : document.documentElement.getAttribute('dir'))
        ),
      offset: 4,
      portal: portalEnabled,
      dismissOnEscape: true,
      onDismiss: () => {
        isOpenByKeyboard.value = false
        isHovered.value = false
      }
    })

    watch(
      () => context?.visible.value,
      (visible) => {
        if (!visible) {
          isHovered.value = false
          isOpenByKeyboard.value = false
        }
      }
    )

    onBeforeUnmount(() => {
      if (popupCloseTimer) clearTimeout(popupCloseTimer)
    })

    const clearCloseTimer = () => {
      if (popupCloseTimer) {
        clearTimeout(popupCloseTimer)
        popupCloseTimer = null
      }
    }

    const handleMouseEnter = () => {
      if (props.disabled) return
      clearCloseTimer()
      isHovered.value = true
    }

    const handleMouseLeave = () => {
      const close = () => {
        isHovered.value = false
        isOpenByKeyboard.value = false
      }

      if (portalEnabled.value) {
        popupCloseTimer = setTimeout(close, CONTEXT_MENU_SUB_HIDE_DELAY_MS)
        return
      }

      close()
    }

    const focusChildOnOpen = ref(false)

    onBeforeUnmount(() => {
      focusChildOnOpen.value = false
    })

    const panelInBounds = ref(false)
    watch(
      [
        portalEnabled,
        isExpanded,
        () => overlay.positioned.value,
        () => overlay.floatingStyles.value
      ],
      () => {
        const style = overlay.floatingStyles.value
        panelInBounds.value = Boolean(
          !portalEnabled.value &&
          isExpanded.value &&
          overlay.positioned.value &&
          style.visibility === 'hidden' &&
          popupRef.value &&
          isPanelWithinClippingBounds(popupRef.value)
        )
      },
      { flush: 'post', immediate: true }
    )

    const focusOpenChild = () => {
      const popup = popupRef.value
      if (!focusChildOnOpen.value || !popup || !overlay.positioned.value) return
      if (overlay.referenceHidden.value && !panelInBounds.value) return
      if (popup.style.visibility === 'hidden') {
        nextTick(focusOpenChild)
        return
      }
      focusChildOnOpen.value = false
      focusFirstMenuItem(popup)
    }

    watch(
      [() => overlay.positioned.value, () => overlay.referenceHidden.value, panelInBounds],
      () => {
        focusOpenChild()
      },
      { flush: 'post' }
    )

    const focusPopupFirstItem = () => {
      focusChildOnOpen.value = true
      nextTick(focusOpenChild)
    }

    const handleTitleKeyDown = (event: KeyboardEvent) => {
      if (props.disabled) return

      const dir =
        titleRef.value?.closest('[dir]')?.getAttribute('dir') ??
        document.documentElement.getAttribute('dir')
      const { openKey, closeKey } = getContextMenuSubKeys(dir)

      if (event.key === openKey || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        event.stopPropagation()
        isOpenByKeyboard.value = true
        isHovered.value = true
        focusPopupFirstItem()
        return
      }

      if (event.key === closeKey || event.key === 'Escape') {
        if (isExpanded.value) {
          event.preventDefault()
          event.stopPropagation()
          isOpenByKeyboard.value = false
          isHovered.value = false
          titleRef.value?.focus()
        }
      }
    }

    const handleTypeahead = usePopupMenuTypeahead()
    const handlePopupKeyDown = (event: KeyboardEvent) => {
      // Inline declarative submenus previously delegated typeahead to the root.
      if (!portalEnabled.value && handleTypeahead(event)) return
      if (popupRef.value) {
        handleMenuNavigation(popupRef.value, event)
      }
      if (event.defaultPrevented) {
        event.stopPropagation()
      }

      const dir =
        (event.currentTarget as HTMLElement | null)?.closest('[dir]')?.getAttribute('dir') ??
        document.documentElement.getAttribute('dir')
      const { closeKey } = getContextMenuSubKeys(dir)
      if (event.key === closeKey || event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        isOpenByKeyboard.value = false
        isHovered.value = false
        titleRef.value?.focus()
      }
    }

    const handlePopupContextMenu = (event: Event) => {
      event.preventDefault()
    }

    const mergedStyle = computed(() => mergeStyleValues(attrsStyle, props.style))

    const menuPopupStyle = computed(() => {
      const style = overlay.floatingStyles.value
      return !portalEnabled.value && overlay.positioned.value && panelInBounds.value
        ? { ...style, visibility: 'visible' as const }
        : style
    })

    const popupClasses = computed(() =>
      classNames(overlay.floatingClasses.value, CONTEXT_MENU_ENTER_CLASS)
    )

    return () => {
      if (!context) return null

      const {
        class: attrsClass,
        style: _style,
        ...restAttrs
      } = attrsRecord as {
        class?: unknown
        style?: unknown
      } & Record<string, unknown>

      const trigger = h(
        'button',
        {
          ...restAttrs,
          ref: titleRef,
          type: 'button',
          class: classNames(
            getContextMenuSubTriggerClasses(props.disabled),
            props.className,
            coerceClassValue(attrsClass)
          ),
          ...styleProp(mergedStyle.value),
          role: 'menuitem',
          tabindex: -1,
          'aria-haspopup': 'menu',
          'aria-expanded': isExpanded.value,
          'aria-controls': isExpanded.value ? subMenuId : undefined,
          'aria-disabled': props.disabled || undefined,
          'data-state': isExpanded.value ? 'open' : 'closed',
          'data-tiger-context-menu-sub-trigger': '',
          disabled: props.disabled,
          onClick: (event: MouseEvent) => {
            event.preventDefault()
            event.stopPropagation()
            if (!props.disabled) {
              if (isExpanded.value) {
                isOpenByKeyboard.value = false
                isHovered.value = false
              } else {
                isOpenByKeyboard.value = true
                isHovered.value = true
              }
            }
            callUnknownEventHandler(restAttrs.onClick, event)
          },
          onMouseenter: (event: MouseEvent) => {
            handleMouseEnter()
            callUnknownEventHandler(restAttrs.onMouseenter, event)
          },
          onKeydown: (event: KeyboardEvent) => {
            handleTitleKeyDown(event)
            callUnknownEventHandler(restAttrs.onKeydown, event)
          }
        },
        [
          h('span', { class: 'flex-1 text-start' }, props.title),
          h(
            'svg',
            {
              class: getContextMenuSubChevronClasses(),
              viewBox: '0 0 24 24',
              fill: 'none',
              stroke: 'currentColor',
              'stroke-width': '2',
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round',
              'aria-hidden': 'true'
            },
            [h('path', { d: CONTEXT_MENU_SUB_CHEVRON_PATH })]
          )
        ]
      )

      const popup = h(
        'div',
        {
          ref: popupRef,
          class: popupClasses.value,
          style: menuPopupStyle.value,
          'data-positioned': overlay.positioned.value,
          'data-tiger-context-menu-sub': '',
          onMouseenter: handleMouseEnter,
          onMouseleave: handleMouseLeave,
          onKeydown: handlePopupKeyDown,
          onContextmenu: handlePopupContextMenu
        },
        [
          h(
            'div',
            {
              id: subMenuId,
              class: getContextMenuMenuClasses(),
              role: 'menu'
            },
            slots.default?.()
          )
        ]
      )

      return h(
        'div',
        {
          class: portalEnabled.value ? undefined : 'relative',
          onMouseenter: handleMouseEnter,
          onMouseleave: handleMouseLeave,
          role: 'none'
        },
        [
          trigger,
          isExpanded.value
            ? portalEnabled.value
              ? renderVueOverlayTeleport(popup, overlay.target.value)
              : popup
            : null
        ]
      )
    }
  }
})

/**
 * Schema popup branch. Each nesting level owns its open key so opening a
 * nested submenu keeps its ancestors open and closes only its siblings.
 */
const ContextMenuPopupBranch = /* @__PURE__ */ defineComponent({
  name: 'TigerContextMenuPopupBranch',
  props: {
    entries: { type: Array as PropType<PopupMenuItem[]>, required: true },
    onCheck: {
      type: Function as PropType<(change: PopupMenuCheckChange) => void>,
      default: undefined
    },
    onClose: {
      type: Function as PropType<() => void>,
      default: undefined
    }
  },
  setup(props) {
    const tigerConfig = useTigerConfig()
    const openKey = ref<string | number | null>(null)
    const submenuRef = ref<HTMLElement | null>(null)
    const handleTypeahead = usePopupMenuTypeahead({ openKey })

    return (): VNode[] =>
      props.entries.map((item) => {
        const type = resolvePopupMenuItemType(item)
        if (type === 'separator') {
          return h('div', {
            key: item.key,
            role: 'separator',
            class: getDropdownSeparatorClasses()
          })
        }
        if (type === 'submenu') {
          const expanded = openKey.value === item.key && !item.disabled
          const { openKey: openDirection, closeKey } = getContextMenuSubKeys(
            tigerConfig.value.direction ?? tigerConfig.value.locale?.direction
          )
          let trigger: HTMLElement | null = null
          const openSubmenu = (focusChild: boolean) => {
            if (item.disabled) return
            const key = item.key
            openKey.value = key
            if (!focusChild) return

            const focusChildItem = () => {
              const menu = submenuRef.value
              if (openKey.value === key && menu) focusFirstMenuItem(menu)
            }
            if (expanded && submenuRef.value) focusChildItem()
            else nextTick(focusChildItem)
          }
          return h(
            'div',
            {
              key: item.key,
              class: 'relative',
              onMouseenter: () => {
                if (!item.disabled) openKey.value = item.key
              },
              onMouseleave: () => {
                if (openKey.value === item.key) openKey.value = null
              }
            },
            [
              h(
                'button',
                {
                  ref: (el) => {
                    trigger = el as HTMLElement | null
                  },
                  type: 'button',
                  role: 'menuitem',
                  'aria-haspopup': 'menu',
                  'aria-expanded': expanded,
                  'aria-disabled': item.disabled || undefined,
                  class: getPopupMenuItemClasses(Boolean(item.disabled), false),
                  'data-tiger-popup-item': '',
                  disabled: item.disabled,
                  onClick: (event: MouseEvent) => {
                    event.preventDefault()
                    event.stopPropagation()
                    openSubmenu(false)
                  },
                  onKeydown: (event: KeyboardEvent) => {
                    if (event.key !== openDirection) return
                    event.preventDefault()
                    event.stopPropagation()
                    openSubmenu(true)
                  }
                },
                item.label
              ),
              expanded
                ? h(
                    'div',
                    {
                      role: 'menu',
                      ref: submenuRef,
                      'data-tiger-popup-submenu': '',
                      onKeydown: (event: KeyboardEvent) => {
                        if (event.defaultPrevented) return
                        if (event.key === closeKey || event.key === 'Escape') {
                          event.preventDefault()
                          event.stopPropagation()
                          openKey.value = null
                          trigger?.focus()
                          return
                        }
                        if (handleTypeahead(event)) return
                        if (handleMenuNavigation(event.currentTarget as HTMLElement, event)) {
                          event.stopPropagation()
                        }
                      },
                      class: `absolute top-0 start-full z-10 min-w-40 ${POPUP_MENU_SUBMENU_SURFACE_CLASSES} p-1`
                    },
                    [
                      h(ContextMenuPopupBranch, {
                        entries: item.children ?? [],
                        onCheck: props.onCheck,
                        onClose: props.onClose
                      })
                    ]
                  )
                : null
            ]
          )
        }
        const href = popupMenuItemHref(item)
        const danger = type === 'danger'
        return h(
          href ? 'a' : 'button',
          {
            key: item.key,
            type: href ? undefined : 'button',
            href,
            role: popupMenuItemRole(type),
            'aria-checked':
              type === 'checkbox' || type === 'radio' ? Boolean(item.checked) : undefined,
            'aria-label': danger
              ? popupMenuAccessibleName(item, getNavLabels(tigerConfig.value.locale).dangerItem)
              : undefined,
            'aria-disabled': item.disabled || undefined,
            disabled: href ? undefined : item.disabled,
            class: getPopupMenuItemClasses(Boolean(item.disabled), danger),
            'data-tiger-popup-item': '',
            onClick: (event: MouseEvent) => {
              if (item.disabled) {
                event.preventDefault()
                return
              }
              if (type === 'checkbox' || type === 'radio') {
                event.preventDefault()
                const change = nextPopupMenuCheck(props.entries, item.key)
                if (change) props.onCheck?.(change)
                return
              }
              if (popupMenuItemCloses(type)) props.onClose?.()
            }
          },
          [
            item.label,
            item.shortcut
              ? h('span', { class: getPopupMenuShortcutClasses() }, item.shortcut)
              : null,
            danger
              ? h(
                  'span',
                  { class: 'sr-only' },
                  `, ${getNavLabels(tigerConfig.value.locale).dangerItem}`
                )
              : null
          ]
        )
      })
  }
})

export interface VueContextMenuProps extends CoreContextMenuProps {
  items?: PopupMenuItem[]
  /**
   * Menu placement relative to the cursor point
   * @default 'bottom-start'
   */
  placement?: FloatingPlacement
}

export type ContextMenuProps = VueContextMenuProps

export const ContextMenu = /* @__PURE__ */ defineComponent({
  name: 'TigerContextMenu',
  inheritAttrs: false,
  props: {
    disabled: {
      type: Boolean,
      default: false
    },
    open: {
      type: Boolean,
      default: undefined
    },
    defaultOpen: {
      type: Boolean,
      default: false
    },
    closeOnClick: {
      type: Boolean,
      default: true
    },
    portal: {
      type: Boolean,
      default: true
    },
    items: { type: Array as PropType<PopupMenuItem[]>, default: undefined },
    offset: {
      type: Number,
      default: 0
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
    },
    asChild: {
      type: Boolean,
      default: false
    }
  },
  emits: ['update:open', 'open-change', 'check'],
  setup(props, { slots, emit, attrs }) {
    const attrsRecord = attrs as Record<string, unknown>
    const attrsClass = (attrsRecord as { class?: unknown }).class
    const attrsStyle = (attrsRecord as { style?: unknown }).style

    const menuId = `tiger-context-menu-${useId()}`
    const previousActiveElement = ref<HTMLElement | null>(null)
    const internalVisible = ref(props.defaultOpen)
    const currentVisible = computed(() =>
      props.open !== undefined ? props.open : internalVisible.value
    )

    const containerRef = ref<HTMLElement | null>(null)
    const triggerRef = ref<HTMLElement | null>(null)
    const floatingRef = ref<HTMLElement | null>(null)
    const point = ref<ContextMenuPoint>({ x: 0, y: 0 })
    const pointRevision = computed(() => `${point.value.x},${point.value.y}`)
    const positionReferenceRef = shallowRef(createContextMenuVirtualReference(point.value))
    // Bind the point to the trigger's viewport before useVueAnchoredOverlay subscribes.
    watchSyncEffect(() => {
      const doc = triggerRef.value?.ownerDocument ?? containerRef.value?.ownerDocument
      positionReferenceRef.value.setPoint(point.value)
      positionReferenceRef.value.contextElement = doc?.documentElement
    })
    const hasExplicitPoint = ref(false)

    const setVisible = (visible: boolean) => {
      if (props.disabled && visible) return

      if (props.open === undefined) {
        internalVisible.value = visible
      }
      emit('update:open', visible)
      emit('open-change', visible)

      if (!visible) {
        hasExplicitPoint.value = false
        restoreFocus(previousActiveElement.value)
        previousActiveElement.value = null
      }
    }

    const handleVisibleChange = (visible: boolean) => {
      if (!visible || !isBrowser()) return
      previousActiveElement.value = captureContextMenuFocus(captureActiveElement, triggerRef.value)
      if (!hasExplicitPoint.value) {
        point.value = getContextMenuOpenPoint(null, triggerRef.value)
      }
      nextTick(() => {
        requestAnimationFrame(() => {
          if (currentVisible.value && floatingRef.value) {
            focusFirstMenuItem(floatingRef.value)
          }
        })
      })
    }

    // An initially open menu needs the mounted trigger to identify its document.
    onMounted(() => handleVisibleChange(currentVisible.value))
    watch(currentVisible, handleVisibleChange)

    const handleItemClick = () => {
      if (props.closeOnClick) setVisible(false)
    }

    const openAt = (next: ContextMenuPoint) => {
      point.value = next
      hasExplicitPoint.value = true
      setVisible(true)
    }

    const handleContextMenu = (event: MouseEvent) => {
      if (props.disabled) return
      event.preventDefault()
      event.stopPropagation()
      openAt(getContextMenuOpenPoint(event, triggerRef.value))
    }

    const handleTriggerKeyDown = (event: KeyboardEvent) => {
      if (props.disabled || !isContextMenuKeyboardEvent(event)) return
      event.preventDefault()
      openAt(getContextMenuOpenPoint(null, triggerRef.value))
    }

    const handleTypeahead = usePopupMenuTypeahead()

    const handleMenuKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        setVisible(false)
        return
      }
      if (!floatingRef.value) return
      if (handleTypeahead(event)) return
      handleMenuNavigation(floatingRef.value, event)
    }

    const handleMenuContextMenu = (event: Event) => {
      event.preventDefault()
    }

    const portalEnabled = computed(() => props.portal)
    const overlay = useVueAnchoredOverlay({
      referenceRef: triggerRef,
      positionReferenceRef,
      revision: pointRevision,
      floatingRef,
      enabled: currentVisible,
      placement: () => props.placement,
      offset: () => props.offset,
      portal: portalEnabled,
      containerRef,
      dismissOnOutside: true,
      dismissOnEscape: true,
      onDismiss: () => setVisible(false)
    })

    const containerClasses = computed(() =>
      classNames(getContextMenuContainerClasses(), props.className, coerceClassValue(attrsClass))
    )

    const mergedStyle = computed(() => mergeStyleValues(attrsStyle, props.style))
    const triggerClasses = computed(() => getContextMenuTriggerClasses(props.disabled))
    const menuWrapperClasses = computed(() =>
      classNames(overlay.floatingClasses.value, CONTEXT_MENU_ENTER_CLASS)
    )
    const contextMenuContext: ContextMenuContext = {
      get closeOnClick() {
        return props.closeOnClick
      },
      handleItemClick,
      portal: portalEnabled,
      visible: currentVisible
    }
    provide(ContextMenuContextKey, contextMenuContext)

    return () => {
      const defaultSlot = slots.default?.() ?? []
      let triggerNodes: VNode[] = []
      let menuNode: VNode | null = null

      if (props.items && props.items.length > 0 && !menuNode) {
        // Clipping inline submenus scrolls the menu on focus and retriggers hover on close.
        menuNode = h(
          ContextMenuMenu,
          { className: 'has-[[data-tiger-popup-submenu]]:overflow-visible' },
          () =>
            h(ContextMenuPopupBranch, {
              entries: props.items ?? [],
              onCheck: (change: PopupMenuCheckChange) => emit('check', change),
              onClose: handleItemClick
            })
        )
      }

      defaultSlot.forEach((node: VNode) => {
        if (node.type === ContextMenuMenu) {
          menuNode = node
          return
        }
        triggerNodes.push(node)
      })

      const triggerAria = getOverlayTriggerAria({
        kind: 'menu',
        open: currentVisible.value,
        controlsId: menuId,
        disabled: props.disabled
      })

      const trigger = renderOverlayTrigger({
        asChild: props.asChild,
        child: triggerNodes.length === 1 ? triggerNodes[0] : triggerNodes,
        setTriggerRef: (el) => assignOverlayTriggerRef(triggerRef, el),
        className: triggerClasses.value,
        disabled: props.disabled,
        aria: { ...triggerAria, 'data-tiger-context-menu-trigger': '' },
        handlers: {
          onContextmenu: handleContextMenu,
          onKeydown: handleTriggerKeyDown
        }
      })

      const menuWrapper =
        menuNode && currentVisible.value
          ? h(
              'div',
              {
                ref: floatingRef,
                class: menuWrapperClasses.value,
                style: overlay.floatingStyles.value,
                'data-positioned': overlay.positioned.value,
                'data-tiger-context-menu': '',
                onKeydown: handleMenuKeyDown,
                onContextmenu: handleMenuContextMenu
              },
              [cloneVNode(menuNode as VNode, { id: menuId })]
            )
          : null

      const menu = !menuWrapper
        ? null
        : props.portal
          ? renderVueOverlayTeleport(menuWrapper, overlay.target.value)
          : menuWrapper

      const {
        class: _class,
        style: _style,
        ...restAttrs
      } = attrsRecord as {
        class?: unknown
        style?: unknown
      } & Record<string, unknown>

      return h(
        'div',
        {
          ...restAttrs,
          ref: containerRef,
          class: containerClasses.value,
          ...styleProp(mergedStyle.value)
        },
        [trigger, menu]
      )
    }
  }
})

export default ContextMenu
