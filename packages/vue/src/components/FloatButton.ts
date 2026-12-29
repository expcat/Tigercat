import {
  defineComponent,
  computed,
  getCurrentInstance,
  h,
  mergeProps,
  ref,
  shallowRef,
  provide,
  inject,
  onMounted,
  onBeforeUnmount,
  watch,
  cloneVNode,
  isVNode,
  useId,
  Comment,
  Fragment,
  Text,
  type PropType,
  type ComputedRef,
  type VNode
} from 'vue'
import {
  classNames,
  coerceClassValue,
  mergeStyleValues,
  floatButtonIconSizeClasses,
  floatButtonPlusIconPath,
  floatButtonGroupExpandClasses,
  getFloatButtonClasses,
  getFloatButtonGroupClasses,
  getFloatButtonLabels,
  getFloatButtonOffsetStyle,
  mergeTigerLocale,
  isBrowser,
  resolveFloatButtonAriaLabel,
  resolveFloatButtonHref,
  resolveFloatButtonShape,
  resolveViewportPortalTarget,
  shouldMergeOverlayTriggerChild,
  type FloatButtonShape,
  type FloatButtonSize,
  type ViewportOffset,
  type ViewportPlacement,
  type TigerLocale
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'
import { Badge } from './Badge'
import { Tooltip } from './Tooltip'
import { renderVueOverlayTeleport, useVueClickOutside, useVueEscapeKey } from '../utils/overlay'
import { isHydrationMount } from '../utils/overlay-outlet'
import { isElementOfAnyRealm } from '../utils/node-realm'

function renderDefaultPlusIcon(size: FloatButtonSize) {
  return h(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      fill: 'none',
      viewBox: '0 0 24 24',
      stroke: 'currentColor',
      'stroke-width': '2',
      class: floatButtonIconSizeClasses[size],
      'aria-hidden': 'true'
    },
    [
      h('path', {
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        d: floatButtonPlusIconPath
      })
    ]
  )
}

function vnodesHaveVisibleText(nodes: VNode[] | undefined): boolean {
  if (!nodes) return false
  for (const node of nodes) {
    if (!node || node.type === Comment) continue
    if (node.type === Text) {
      if (String(node.children ?? '').trim()) return true
      continue
    }
    const ariaHidden = (node.props as { 'aria-hidden'?: unknown } | null)?.['aria-hidden']
    if (node.type === 'svg' || ariaHidden === true || ariaHidden === 'true') continue
    if (typeof node.children === 'string' && node.children.trim()) return true
    if (node.type === Fragment && Array.isArray(node.children)) {
      if (vnodesHaveVisibleText(node.children as VNode[])) return true
      continue
    }
    if (Array.isArray(node.children) && vnodesHaveVisibleText(node.children as VNode[])) {
      return true
    }
  }
  return false
}

const FloatButtonGroupShapeKey = Symbol('FloatButtonGroupShape')
const FloatButtonGroupFlagKey = Symbol('FloatButtonGroupFlag')

export interface VueFloatButtonProps {
  shape?: FloatButtonShape
  size?: FloatButtonSize
  type?: 'primary' | 'default'
  tooltip?: string
  href?: string
  badge?: string | number
  disabled?: boolean
  ariaLabel?: string
  className?: string
  floating?: boolean
  placement?: ViewportPlacement
  offset?: ViewportOffset
  style?: Record<string, string | number>
  locale?: Partial<TigerLocale>
}

export type FloatButtonProps = VueFloatButtonProps

export const FloatButton = defineComponent({
  name: 'TigerFloatButton',
  inheritAttrs: false,
  props: {
    shape: {
      type: String as PropType<FloatButtonShape>,
      default: undefined
    },
    size: {
      type: String as PropType<FloatButtonSize>,
      default: 'md' as FloatButtonSize
    },
    type: {
      type: String as PropType<'primary' | 'default'>,
      default: 'primary'
    },
    tooltip: {
      type: String,
      default: undefined
    },
    href: { type: String, default: undefined },
    badge: { type: [String, Number] as PropType<string | number>, default: undefined },
    disabled: {
      type: Boolean,
      default: false
    },
    ariaLabel: {
      type: String,
      default: undefined
    },
    className: {
      type: String,
      default: undefined
    },
    floating: {
      type: Boolean,
      default: false
    },
    placement: {
      type: String as PropType<ViewportPlacement>,
      default: 'bottom-right' as ViewportPlacement
    },
    offset: {
      type: [Number, String, Object] as PropType<ViewportOffset>,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, string | number>>,
      default: undefined
    },
    locale: {
      type: Object as PropType<Partial<TigerLocale>>,
      default: undefined
    }
  },
  emits: ['click'],
  setup(props, { slots, emit, attrs }) {
    const config = useTigerConfig()
    const groupShape = inject<ComputedRef<FloatButtonShape | undefined> | undefined>(
      FloatButtonGroupShapeKey,
      undefined
    )
    const inGroup = inject(FloatButtonGroupFlagKey, false)
    const resolvedShape = computed<FloatButtonShape>(() =>
      resolveFloatButtonShape(props.shape, groupShape?.value)
    )
    const labels = computed(() =>
      getFloatButtonLabels(mergeTigerLocale(config.value.locale, props.locale))
    )
    const classes = computed(() =>
      getFloatButtonClasses({
        shape: resolvedShape.value,
        size: props.size,
        type: props.type,
        disabled: props.disabled,
        floating: props.floating,
        inGroup,
        placement: props.placement,
        className: classNames(
          props.className,
          coerceClassValue((attrs as Record<string, unknown>).class)
        )
      })
    )

    const handleClick = (e: MouseEvent) => {
      if (!props.disabled) emit('click', e)
    }

    return () => {
      const attrsRecord = attrs as Record<string, unknown>
      const slotContent = slots.default?.()
      const hasSlot = Boolean(slotContent && slotContent.length)
      const content = hasSlot ? slotContent : [renderDefaultPlusIcon(props.size)]
      const ariaLabel = resolveFloatButtonAriaLabel({
        ariaLabel: props.ariaLabel,
        tooltip: props.tooltip,
        hasVisibleText: vnodesHaveVisibleText(hasSlot ? slotContent : undefined),
        localeLabel: labels.value.ariaLabel
      })

      const href = resolveFloatButtonHref(props.href, props.disabled)
      const control = h(
        href ? 'a' : 'button',
        {
          ...attrs,
          class: classes.value,
          href,
          ...styleProp(
            mergeStyleValues(
              getFloatButtonOffsetStyle(props.placement, props.offset, props.floating && !inGroup),
              attrsRecord.style,
              props.style
            )
          ),
          type: href ? undefined : 'button',
          disabled: href ? undefined : props.disabled,
          'aria-label': ariaLabel,
          title: inGroup ? undefined : props.tooltip,
          onClick: handleClick
        },
        content
      )
      const badged =
        props.badge == null
          ? control
          : h(
              Badge,
              {
                content: props.badge,
                type: typeof props.badge === 'number' ? 'number' : 'text',
                standalone: false
              },
              () => [control]
            )
      if (inGroup && props.tooltip) {
        return h(Tooltip, { content: props.tooltip, asChild: true }, () => [badged])
      }
      return badged
    }
  }
})

export interface VueFloatButtonGroupProps {
  shape?: FloatButtonShape
  trigger?: 'click' | 'hover'
  open?: boolean
  defaultOpen?: boolean
  closeOnAction?: boolean
  className?: string
  style?: Record<string, string | number>
  placement?: ViewportPlacement
  offset?: ViewportOffset
  portal?: boolean
}

export type FloatButtonGroupProps = VueFloatButtonGroupProps

export const FloatButtonGroup = defineComponent({
  name: 'TigerFloatButtonGroup',
  inheritAttrs: false,
  props: {
    shape: {
      type: String as PropType<FloatButtonShape>,
      default: 'circle' as FloatButtonShape
    },
    trigger: {
      type: String as PropType<'click' | 'hover'>,
      default: 'click'
    },
    open: {
      type: Boolean as PropType<boolean | undefined>,
      default: undefined
    },
    defaultOpen: {
      type: Boolean,
      default: false
    },
    closeOnAction: {
      type: Boolean,
      default: true
    },
    className: {
      type: String,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, string | number>>,
      default: undefined
    },
    placement: {
      type: String as PropType<ViewportPlacement>,
      default: 'bottom-right' as ViewportPlacement
    },
    offset: {
      type: [Number, String, Object] as PropType<ViewportOffset>,
      default: undefined
    },
    portal: {
      type: Boolean,
      default: true
    }
  },
  emits: ['update:open', 'open-change'],
  setup(props, { slots, emit, attrs }) {
    const instanceId = useId()
    const panelId = `tiger-float-group-${instanceId}`
    const groupRef = ref<HTMLElement | null>(null)
    // The whole group is teleported, so the document it mounts in is read from the component's
    // own root: a Teleport leaves its placeholder at the mount position. Undefined until the
    // group has mounted; a client-side mount then teleports to the module document first and
    // moves once the document is known, a hydration renders in place until then, as the server did.
    const instance = getCurrentInstance()
    const hydrating = isHydrationMount()
    const mounted = ref(false)
    const portalDocument = shallowRef<Document | undefined>(undefined)
    const internalOpen = ref(props.defaultOpen)
    const isOpen = computed(() => props.open ?? internalOpen.value)
    const resolvePortalDocument = () => {
      const root = instance?.proxy?.$el as Node | null | undefined
      // A node without a document falls back to the module document, as before.
      portalDocument.value = root?.ownerDocument ?? undefined
    }

    provide(
      FloatButtonGroupShapeKey,
      computed(() => props.shape)
    )
    provide(FloatButtonGroupFlagKey, true)

    const setOpen = (next: boolean) => {
      if (props.open === undefined) internalOpen.value = next
      emit('update:open', next)
      emit('open-change', next)
    }

    const toggle = () => setOpen(!isOpen.value)
    const close = () => {
      const panel = groupRef.value?.ownerDocument.getElementById(panelId)
      if (panel?.contains(panel.ownerDocument.activeElement)) {
        groupRef.value?.querySelector<HTMLElement>(`[aria-controls="${panelId}"]`)?.focus()
      }
      setOpen(false)
    }

    const groupClasses = computed(() =>
      classNames(
        getFloatButtonGroupClasses({
          placement: props.placement,
          portal: props.portal
        }),
        props.className,
        coerceClassValue((attrs as Record<string, unknown>).class)
      )
    )

    let cleanupOutside: (() => void) | undefined
    let cleanupEscape: (() => void) | undefined

    onMounted(() => {
      if (props.portal) resolvePortalDocument()
      mounted.value = true
      cleanupOutside = useVueClickOutside({
        enabled: isOpen,
        containerRef: groupRef,
        onOutsideClick: () => setOpen(false),
        defer: true
      })
      cleanupEscape = useVueEscapeKey({ enabled: isOpen, onEscape: close, layerRef: groupRef })
    })
    // Runs before the re-render, while an inline group root still sits in the component's document.
    watch(
      () => props.portal,
      (portal) => {
        if (portal) resolvePortalDocument()
      }
    )

    onBeforeUnmount(() => {
      cleanupOutside?.()
      cleanupEscape?.()
    })

    const handleActionClick = (event: MouseEvent) => {
      if (!props.closeOnAction) return
      const target = event.target
      if (!isElementOfAnyRealm(target)) return
      if (target.closest('button, a, [role="button"]')) close()
    }

    return () => {
      const attrsRecord = attrs as Record<string, unknown>
      const triggerAria = {
        'aria-expanded': isOpen.value,
        'aria-controls': isOpen.value ? panelId : undefined,
        'data-state': isOpen.value ? 'open' : 'closed'
      }

      const triggerNodes = slots.trigger?.()
      let trigger: VNode
      const onTriggerClick = (event: Event) => {
        event.stopPropagation()
        if (props.trigger === 'hover') {
          setOpen(true)
          return
        }
        toggle()
      }

      if (triggerNodes && triggerNodes.length === 1 && isVNode(triggerNodes[0])) {
        const single = triggerNodes[0]
        // asChild would merge onto every node. Only native controls and components
        // keep their own element; span, text, and 0 are wrapped in a button.
        if (shouldMergeOverlayTriggerChild(false, single.type)) {
          trigger = cloneVNode(single, {
            ...triggerAria,
            onClick: onTriggerClick
          })
        } else {
          trigger = h(
            'button',
            { type: 'button', ...triggerAria, onClick: onTriggerClick },
            triggerNodes
          )
        }
      } else if (triggerNodes && triggerNodes.length > 0) {
        trigger = h(
          'button',
          { type: 'button', ...triggerAria, onClick: onTriggerClick },
          triggerNodes
        )
      } else {
        trigger = h(FloatButton, { ...triggerAria, onClick: onTriggerClick })
      }

      const actions =
        isOpen.value && slots.default
          ? h(
              'div',
              {
                id: panelId,
                role: 'group',
                class: floatButtonGroupExpandClasses,
                onClick: handleActionClick
              },
              slots.default()
            )
          : null

      const groupRoot = h(
        'div',
        mergeProps(
          {
            ...attrs,
            ref: groupRef,
            class: groupClasses.value,
            ...styleProp(
              mergeStyleValues(
                getFloatButtonOffsetStyle(props.placement, props.offset, true),
                attrsRecord.style,
                props.style
              )
            )
          },
          props.trigger === 'hover'
            ? {
                onMouseenter: () => setOpen(true),
                onMouseleave: () => setOpen(false)
              }
            : {}
        ),
        [trigger, actions]
      )

      // A hydration keeps the server's in-place structure for its first frame, so the server
      // nodes are reused; the group moves into its document once mounted.
      const inPlace = !isBrowser() || (hydrating && !mounted.value)
      return props.portal
        ? renderVueOverlayTeleport(
            groupRoot,
            inPlace ? null : resolveViewportPortalTarget(portalDocument.value)
          )
        : groupRoot
    }
  }
})

export default FloatButton
