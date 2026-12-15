import { defineComponent, h, Text, type PropType, type VNode } from 'vue'
import {
  classNames,
  coerceClassValue,
  mergeStyleValues,
  getDividerClasses,
  getDividerLineClasses,
  getDividerStyle,
  hasDividerLabel,
  type DividerOrientation,
  type DividerLineStyle,
  type DividerSpacing
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { flattenSlotVNodes } from '../utils/flatten-vnodes'

/** Drop comments and fragments, then let hasDividerLabel judge text. */
function dividerLabelContent(nodes: VNode[] | undefined): unknown {
  return flattenSlotVNodes(nodes).map((node) => (node.type === Text ? node.children : true))
}

export interface VueDividerProps {
  orientation?: DividerOrientation
  lineStyle?: DividerLineStyle
  spacing?: DividerSpacing
  color?: string
  thickness?: string
  className?: string
  style?: Record<string, string | number>
}

export const Divider = defineComponent({
  name: 'TigerDivider',
  inheritAttrs: false,
  props: {
    orientation: {
      type: String as PropType<DividerOrientation>,
      default: 'horizontal'
    },
    lineStyle: {
      type: String as PropType<DividerLineStyle>,
      default: 'solid'
    },
    spacing: {
      type: String as PropType<DividerSpacing>,
      default: 'md'
    },
    color: String,
    thickness: String,
    className: {
      type: String,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, string | number>>,
      default: undefined
    }
  },
  setup(props, { attrs, slots }) {
    return () => {
      const attrsRecord = attrs as Record<string, unknown>
      const children = slots.default?.()
      const labeled = hasDividerLabel(dividerLabelContent(children))
      const lineStyleObj = getDividerStyle(
        props.orientation,
        props.color,
        props.thickness,
        props.lineStyle
      )
      const classes = classNames(
        getDividerClasses(props.orientation, props.lineStyle, props.spacing, labeled),
        props.className,
        coerceClassValue(attrsRecord.class)
      )
      const lineClass = getDividerLineClasses(props.orientation, props.lineStyle, true)

      return h(
        'div',
        {
          ...attrs,
          class: classes,
          ...styleProp(
            labeled
              ? mergeStyleValues(attrsRecord.style, props.style)
              : mergeStyleValues(lineStyleObj, attrsRecord.style, props.style)
          ),
          role: labeled ? 'separator' : undefined,
          'aria-orientation': labeled ? props.orientation : undefined,
          'aria-hidden': labeled ? undefined : 'true',
          'data-tiger-divider': ''
        },
        labeled
          ? [
              h('span', { 'aria-hidden': 'true', class: lineClass, ...styleProp(lineStyleObj) }),
              h('span', children),
              h('span', { 'aria-hidden': 'true', class: lineClass, ...styleProp(lineStyleObj) })
            ]
          : undefined
      )
    }
  }
})

export default Divider
