import {
  defineComponent,
  computed,
  getCurrentInstance,
  inject,
  provide,
  reactive,
  ref,
  watch,
  isVNode,
  Comment,
  Fragment,
  PropType,
  h,
  type VNode,
  type VNodeChild,
  type VNodeArrayChildren
} from 'vue'
import { icon20ViewBox } from '@expcat/tigercat-core/icons/picker'
import {
  classNames,
  resolveLinkAddress,
  coerceClassValue,
  mergeStyleValues,
  breadcrumbContainerClasses,
  breadcrumbEllipsisClasses,
  breadcrumbExtraClasses,
  breadcrumbListClasses,
  getBreadcrumbItemClasses,
  getBreadcrumbLinkClasses,
  getBreadcrumbSeparatorClasses,
  getBreadcrumbSlots,
  getBreadcrumbCollapsedItems,
  breadcrumbCollapsedMenuItems,
  getSeparatorKind,
  getSeparatorContent,
  resolveBreadcrumbItemCurrent,
  mergeTigerLocale,
  getBreadcrumbLabels,
  focusMenuItem,
  getOverlayTriggerKeyboardAction,
  handleMenuNavigation,
  type BreadcrumbSeparator,
  type TigerLocale,
  type TigerLocaleBreadcrumb
} from '@expcat/tigercat-core'
import { chevronLeftSolidIcon20PathD } from '@expcat/tigercat-core/icons/picker'
import { flattenElementVNodes } from '../utils/flatten-vnodes'
import { isMouseEventOfAnyRealm } from '../utils/event-realm'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'

export const BreadcrumbContextKey = Symbol('BreadcrumbContext')

export interface BreadcrumbContext {
  separator: BreadcrumbSeparator
}

export function useBreadcrumbContext(): BreadcrumbContext | undefined {
  return inject<BreadcrumbContext>(BreadcrumbContextKey)
}

function renderBreadcrumbItemContent(
  icon: string | VNode | undefined,
  children: VNodeChild
): VNodeArrayChildren {
  const content = Array.isArray(children) ? children : [children]
  return icon ? [h('span', { class: 'inline-flex' }, icon), ...content] : content
}

function hasBreadcrumbItemContent(part: unknown): boolean {
  if (typeof part === 'string' || typeof part === 'number') {
    return String(part).length > 0
  }
  if (!isVNode(part) || part.type === Comment) return false
  if (part.type === Fragment) {
    return Array.isArray(part.children)
      ? part.children.some(hasBreadcrumbItemContent)
      : hasBreadcrumbItemContent(part.children)
  }
  return true
}

export interface VueBreadcrumbProps {
  locale?: Partial<TigerLocale>
  labels?: Partial<TigerLocaleBreadcrumb>
  separator?: BreadcrumbSeparator
  maxItems?: number
  className?: string
  style?: Record<string, unknown>
  extra?: VNodeChild | VNodeChild[]
}

export type BreadcrumbProps = VueBreadcrumbProps

export interface VueBreadcrumbItemProps {
  href?: string
  target?: '_blank' | '_self' | '_parent' | '_top'
  current?: boolean
  separator?: BreadcrumbSeparator
  className?: string
  style?: Record<string, unknown>
  icon?: string | VNode
}

export type BreadcrumbItemProps = VueBreadcrumbItemProps

function renderSeparator(separator: BreadcrumbSeparator) {
  const kind = getSeparatorKind(separator)
  const classes = getBreadcrumbSeparatorClasses()
  if (kind === 'arrow' || kind === 'chevron') {
    return h('span', { class: classes, 'aria-hidden': 'true' }, [
      h(
        'svg',
        {
          class: `h-3.5 w-3.5 ${kind === 'arrow' ? '-scale-x-100 rtl:scale-x-100' : 'rtl:-scale-x-100'}`,
          viewBox: icon20ViewBox,
          fill: 'currentColor'
        },
        h('path', {
          'fill-rule': 'evenodd',
          d: chevronLeftSolidIcon20PathD,
          'clip-rule': 'evenodd'
        })
      )
    ])
  }
  return h('span', { class: classes, 'aria-hidden': 'true' }, getSeparatorContent(separator))
}

export const BreadcrumbItem = defineComponent({
  name: 'TigerBreadcrumbItem',
  inheritAttrs: false,
  props: {
    href: { type: String, default: undefined },
    target: {
      type: String as PropType<'_blank' | '_self' | '_parent' | '_top'>,
      default: undefined
    },
    current: { type: Boolean, default: undefined },
    separator: { type: String as PropType<BreadcrumbSeparator>, default: undefined },
    className: { type: String, default: undefined },
    style: { type: Object as PropType<Record<string, unknown>>, default: undefined },
    icon: { type: [String, Object] as PropType<string | VNode>, default: undefined },
    isLast: { type: Boolean, default: false }
  },
  emits: {
    click: (event: MouseEvent) => isMouseEventOfAnyRealm(event)
  },
  setup(props, { slots, emit, attrs }) {
    const isCurrent = computed(() => resolveBreadcrumbItemCurrent(props.current, props.isLast))
    const instance = getCurrentInstance()

    const handleClick = (event: MouseEvent) => {
      if (!isCurrent.value) emit('click', event)
    }

    return () => {
      const children = slots.default ? slots.default() : []
      const contentElements = renderBreadcrumbItemContent(props.icon, children)
      const linkClasses = getBreadcrumbLinkClasses(isCurrent.value)
      const address = resolveLinkAddress({
        href: props.href,
        target: props.target,
        rel: typeof attrs.rel === 'string' ? attrs.rel : undefined
      })
      let control: VNode
      if (isCurrent.value) {
        control = h('span', { class: linkClasses, 'aria-current': 'page' }, contentElements)
      } else if (address.href) {
        control = h(
          'a',
          {
            class: linkClasses,
            href: address.href,
            target: address.target,
            rel: address.rel,
            onClick: handleClick
          },
          contentElements
        )
      } else if (instance?.vnode.props?.onClick) {
        control = h(
          'button',
          { type: 'button', class: linkClasses, onClick: handleClick },
          contentElements
        )
      } else {
        control = h('span', { class: getBreadcrumbLinkClasses(true) }, contentElements)
      }

      const {
        class: attrClass,
        style: attrStyle,
        onClick: _onClick,
        rel: _rel,
        ...rest
      } = attrs as Record<string, unknown>

      return h(
        'li',
        {
          ...rest,
          class: classNames(getBreadcrumbItemClasses(props.className), coerceClassValue(attrClass)),
          ...styleProp(mergeStyleValues(attrStyle, props.style))
        },
        [control]
      )
    }
  }
})

export const Breadcrumb = defineComponent({
  name: 'TigerBreadcrumb',
  inheritAttrs: false,
  props: {
    separator: {
      type: String as PropType<BreadcrumbSeparator>,
      default: '/' as BreadcrumbSeparator
    },
    maxItems: { type: Number, default: undefined },
    className: { type: String, default: undefined },
    style: { type: Object as PropType<Record<string, unknown>>, default: undefined },
    extra: {
      type: null as unknown as PropType<VNodeChild | VNodeChild[]>,
      default: undefined
    },
    locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined },
    labels: { type: Object as PropType<Partial<TigerLocaleBreadcrumb>>, default: undefined }
  },
  setup(props, { slots, attrs }) {
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getBreadcrumbLabels(mergedLocale.value, props.labels))
    const expanded = ref(false)
    const itemSignature = ref('')
    const triggerRef = ref<HTMLButtonElement | null>(null)
    const menuRef = ref<HTMLDivElement | null>(null)
    let focusEdge: 'first' | 'last' = 'first'
    let tabbingOut = false

    watch(
      expanded,
      (open) => {
        if (open && menuRef.value) focusMenuItem(menuRef.value, focusEdge)
      },
      { flush: 'post' }
    )

    const closeMenu = () => {
      expanded.value = false
      triggerRef.value?.focus()
    }

    const handleTriggerKeyDown = (event: KeyboardEvent) => {
      const action = getOverlayTriggerKeyboardAction(event, {
        kind: 'menu',
        open: expanded.value
      })
      if (!action) return
      event.preventDefault()
      event.stopPropagation()
      if (action === 'close') {
        closeMenu()
        return
      }
      focusEdge = action === 'open-last' ? 'last' : 'first'
      if (expanded.value && menuRef.value) focusMenuItem(menuRef.value, focusEdge)
      else expanded.value = true
    }

    const handleMenuKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        tabbingOut = true
      } else if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeMenu()
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        const item = (event.target as HTMLElement).closest<HTMLElement>('[role="menuitem"]')
        item?.click()
      } else if (menuRef.value && handleMenuNavigation(menuRef.value, event)) {
        event.stopPropagation()
      }
    }

    const ellipsisAttrs = {
      key: '__tiger-breadcrumb-ellipsis',
      class: getBreadcrumbItemClasses(),
      onFocusout: (event: FocusEvent) => {
        if (
          tabbingOut ||
          !(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)
        ) {
          expanded.value = false
          tabbingOut = false
        }
      }
    }

    const extraContent = computed(() => {
      const slotValue = slots.extra?.()
      if (slotValue && slotValue.length > 0) return slotValue
      if (props.extra != null) return props.extra
      return null
    })

    const breadcrumbContext = reactive<BreadcrumbContext>({
      separator: props.separator
    })
    watch(
      () => props.separator,
      (separator) => {
        breadcrumbContext.separator = separator
      }
    )
    provide(BreadcrumbContextKey, breadcrumbContext)

    watch(
      () => [itemSignature.value, props.maxItems] as const,
      () => {
        expanded.value = false
      }
    )

    return () => {
      const items = flattenElementVNodes(slots.default?.() as VNode[] | undefined)
      itemSignature.value = items.map((item) => String(item.key ?? '')).join('|')
      const slotsList = getBreadcrumbSlots(items.length, props.maxItems, false)
      const nodes: VNodeChild[] = []

      slotsList.forEach((slot, index) => {
        let childSeparator: BreadcrumbSeparator | undefined
        if (slot.type === 'ellipsis') {
          const collapsed = expanded.value
            ? getBreadcrumbCollapsedItems(items.length, props.maxItems ?? items.length).collapsed
            : []
          const collapsedContent: (VNodeArrayChildren | undefined)[] = []
          const menuEntries = breadcrumbCollapsedMenuItems(
            collapsed.map((itemIndex) => {
              const child = items[itemIndex]
              const propsRecord = (child?.props ?? {}) as Record<string, unknown>
              const href = typeof propsRecord.href === 'string' ? propsRecord.href : undefined
              const rawChildren = child?.children
              const slotFn =
                typeof rawChildren === 'function'
                  ? rawChildren
                  : rawChildren &&
                      typeof rawChildren === 'object' &&
                      'default' in rawChildren &&
                      typeof (rawChildren as { default?: unknown }).default === 'function'
                    ? (rawChildren as { default: () => unknown }).default
                    : null
              const rendered = slotFn ? slotFn() : rawChildren
              const hasContent = Array.isArray(rendered)
                ? rendered.some(hasBreadcrumbItemContent)
                : hasBreadcrumbItemContent(rendered)
              collapsedContent.push(
                hasContent || Boolean(propsRecord.icon)
                  ? renderBreadcrumbItemContent(
                      propsRecord.icon as string | VNode | undefined,
                      rendered as VNodeChild
                    )
                  : undefined
              )
              return {
                key: itemIndex,
                label: String(propsRecord.label ?? href ?? itemIndex),
                href
              }
            })
          )
          nodes.push(
            h('li', ellipsisAttrs, [
              h(
                'button',
                {
                  type: 'button',
                  ref: triggerRef,
                  class: breadcrumbEllipsisClasses,
                  'aria-label': labels.value.expandAriaLabel,
                  'aria-expanded': expanded.value,
                  'aria-haspopup': 'menu',
                  onKeydown: handleTriggerKeyDown,
                  onClick: () => {
                    focusEdge = 'first'
                    expanded.value = !expanded.value
                  }
                },
                '...'
              ),
              expanded.value
                ? h(
                    'div',
                    {
                      ref: menuRef,
                      role: 'menu',
                      'data-tiger-breadcrumb-menu': '',
                      onKeydown: handleMenuKeyDown,
                      onClick: closeMenu
                    },
                    menuEntries.map((entry, index) => {
                      const childProps = items[Number(entry.key)]?.props
                      const address = resolveLinkAddress({
                        href: entry.href,
                        target: childProps?.target,
                        rel: childProps?.rel
                      })
                      return h(
                        'a',
                        {
                          role: 'menuitem',
                          tabindex: -1,
                          ...address,
                          'aria-current': childProps?.current === true ? 'page' : undefined,
                          onClick: childProps?.current ? undefined : childProps?.onClick,
                          key: entry.key
                        },
                        collapsedContent[index] ?? entry.label
                      )
                    })
                  )
                : null
            ])
          )
        } else {
          const child = items[slot.index]
          const isLast = slot.index === items.length - 1
          const childProps = (child.props ?? {}) as Record<string, unknown>
          childSeparator = childProps.separator as BreadcrumbSeparator | undefined
          const childType =
            typeof child.type === 'string' || typeof child.type === 'object' ? child.type : 'li'
          nodes.push(
            h(
              childType as string,
              {
                ...childProps,
                key: child.key ?? slot.index,
                isLast
              },
              child.children as VNode[] | undefined
            )
          )
        }
        if (index !== slotsList.length - 1) {
          nodes.push(
            h(
              'li',
              { key: `sep-${index}`, class: getBreadcrumbItemClasses(), 'aria-hidden': 'true' },
              [renderSeparator(childSeparator ?? props.separator)]
            )
          )
        }
      })

      const attrsRecord = attrs as Record<string, unknown>
      const ariaLabel = (attrsRecord['aria-label'] as string | undefined) ?? labels.value.ariaLabel
      const hasExtra = extraContent.value != null
      const rootClass = classNames(
        breadcrumbContainerClasses,
        hasExtra && 'w-full',
        props.className,
        coerceClassValue(attrsRecord.class)
      )
      const nav = h(
        'nav',
        {
          ...(hasExtra ? {} : attrs),
          'aria-label': ariaLabel,
          class: hasExtra ? undefined : rootClass,
          ...(hasExtra ? undefined : styleProp(mergeStyleValues(attrsRecord.style, props.style)))
        },
        [
          h(
            'ol',
            {
              class: hasExtra ? breadcrumbListClasses : classNames(breadcrumbListClasses, 'w-full')
            },
            nodes
          )
        ]
      )

      if (!hasExtra) return nav
      return h(
        'div',
        {
          ...attrs,
          class: rootClass,
          ...styleProp(mergeStyleValues(attrsRecord.style, props.style))
        },
        [nav, h('div', { class: breadcrumbExtraClasses }, extraContent.value ?? undefined)]
      )
    }
  }
})
