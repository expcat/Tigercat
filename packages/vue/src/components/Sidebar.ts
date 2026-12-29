import { defineComponent, h, PropType, computed, provide, ref, watch } from 'vue'
import {
  classNames,
  coerceClassValue,
  getFeedbackLayoutLabels,
  getLayoutSidebarClasses,
  getSidebarAriaLabel,
  getSidebarStyle,
  isSidebarFullyHidden,
  mergeStyleValues,
  resolveSidebarAriaProps,
  type LayoutSiderSide,
  type SidebarLandmark
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'
import { SidebarContextKey } from '../utils/layout-context'

export interface VueSidebarProps {
  className?: string
  width?: string
  collapsedWidth?: string
  collapsed?: boolean
  collapsible?: boolean
  side?: LayoutSiderSide
  landmark?: SidebarLandmark
  style?: Record<string, string | number>
}

export const Sidebar = defineComponent({
  name: 'TigerSidebar',
  inheritAttrs: false,
  props: {
    className: {
      type: String as PropType<string>,
      default: undefined
    },
    width: {
      type: String as PropType<string>,
      default: undefined
    },
    collapsedWidth: {
      type: String as PropType<string>,
      default: '64px'
    },
    collapsed: {
      type: Boolean as PropType<boolean>,
      default: undefined
    },
    collapsible: {
      type: Boolean as PropType<boolean>,
      default: false
    },
    side: {
      type: String as PropType<LayoutSiderSide>,
      default: 'start'
    },
    landmark: {
      type: String as PropType<SidebarLandmark>,
      default: 'default'
    },
    style: {
      type: Object as PropType<Record<string, string | number>>,
      default: undefined
    }
  },
  emits: ['update:collapsed'],
  setup(props, { slots, attrs, emit }) {
    const config = useTigerConfig()
    const fallbackName = computed(() => getSidebarAriaLabel(config.value.locale))

    // An explicit boolean is controlled: the trigger only emits `update:collapsed`.
    // Omitting `collapsed` is uncontrolled: the trigger toggles a local state that
    // starts expanded. Same split as the React Sidebar.
    const localCollapsed = ref(false)
    const collapsed = computed(() =>
      props.collapsed !== undefined ? props.collapsed : localCollapsed.value
    )
    // Dropping `collapsed` after controlling it keeps the last controlled value
    // instead of snapping back to the initial expanded state.
    watch(
      () => props.collapsed,
      (value, previous) => {
        if (value === undefined && previous !== undefined) localCollapsed.value = previous
      }
    )

    provide(SidebarContextKey, { collapsed })

    const fullyHidden = computed(() => isSidebarFullyHidden(collapsed.value, props.collapsedWidth))

    const sidebarClasses = computed(() =>
      classNames(
        getLayoutSidebarClasses({
          collapsed: collapsed.value,
          side: props.side,
          widthProvided: props.width !== undefined
        }),
        props.className,
        coerceClassValue((attrs as Record<string, unknown>).class)
      )
    )

    const sidebarStyle = computed(() =>
      getSidebarStyle(collapsed.value, props.width, props.collapsedWidth)
    )

    return () => {
      const restAttrs = { ...attrs } as Record<string, unknown>
      const ariaLabel = restAttrs['aria-label']
      const ariaLabelledby = restAttrs['aria-labelledby']
      delete restAttrs['aria-label']
      delete restAttrs['aria-labelledby']
      const aria =
        props.landmark === 'plain'
          ? {}
          : resolveSidebarAriaProps({
              ariaLabel,
              ariaLabelledby,
              fallback: props.landmark === 'default' ? fallbackName.value : ''
            })

      const aside = h(
        props.landmark === 'plain' ? 'div' : 'aside',
        {
          ...restAttrs,
          class: sidebarClasses.value,
          ...styleProp(mergeStyleValues(props.style, sidebarStyle.value)),
          ...(fullyHidden.value ? { inert: true, tabindex: -1, 'aria-hidden': true } : {}),
          ...aria
        },
        slots.default?.()
      )
      if (!props.collapsible) return aside
      const triggerLabel = collapsed.value
        ? getFeedbackLayoutLabels(config.value.locale).sidebarExpand
        : getFeedbackLayoutLabels(config.value.locale).sidebarCollapse
      return h('div', { 'data-tiger-sidebar-shell': '', 'data-side': props.side }, [
        aside,
        h(
          'button',
          {
            type: 'button',
            'data-tiger-sidebar-trigger': '',
            'aria-expanded': collapsed.value ? 'false' : 'true',
            'aria-label': triggerLabel,
            onClick: () => {
              const next = !collapsed.value
              if (props.collapsed === undefined) localCollapsed.value = next
              emit('update:collapsed', next)
            }
          },
          h('span', { 'aria-hidden': 'true' }, '☰')
        )
      ])
    }
  }
})

export default Sidebar
