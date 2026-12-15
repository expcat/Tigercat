import {
  Comment,
  Fragment,
  defineComponent,
  computed,
  h,
  isVNode,
  PropType,
  type VNodeChild
} from 'vue'
import {
  classNames,
  coerceClassValue,
  mergeStyleValues,
  getSpaceClasses,
  getSpaceGapStyle,
  getSpaceStyle,
  type SpaceProps,
  type SpaceSize
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'

function flattenSpaceChildren(nodes: readonly unknown[]): VNodeChild[] {
  const out: VNodeChild[] = []
  for (const node of nodes) {
    if (Array.isArray(node)) {
      out.push(...flattenSpaceChildren(node))
      continue
    }
    if (node == null || node === true || node === false) continue
    if (isVNode(node) && (node.type === Comment || node.type === Fragment)) {
      if (node.type === Fragment && Array.isArray(node.children)) {
        out.push(...flattenSpaceChildren(node.children))
      }
      continue
    }
    out.push(node as VNodeChild)
  }
  return out
}

export interface VueSpaceProps extends SpaceProps {
  split?: boolean
  className?: string
  style?: Record<string, string | number>
}

export const Space = defineComponent({
  name: 'TigerSpace',
  inheritAttrs: false,
  props: {
    orientation: {
      type: String as PropType<SpaceProps['orientation']>,
      default: 'horizontal'
    },
    size: {
      type: [String, Number] as PropType<SpaceSize>,
      default: 'md' as SpaceSize
    },
    align: {
      type: String as PropType<SpaceProps['align']>,
      default: 'start'
    },
    wrap: {
      type: Boolean,
      default: false
    },
    verticalSize: {
      type: Number,
      default: undefined
    },
    split: {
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
    }
  },
  setup(props, { slots, attrs }) {
    const classes = computed(() => getSpaceClasses(props))
    const gapStyle = computed(() => {
      if (props.verticalSize != null) {
        // Named sizes own the column gap via class; only the vertical gap is
        // written inline. Coercing the name to 0 would wipe the class gap.
        return getSpaceGapStyle(props.size, props.verticalSize)
      }
      return getSpaceStyle(props.size)
    })

    return () => {
      const attrsRecord = attrs as Record<string, unknown>
      const kids = slots.default?.() ?? []
      const flat = flattenSpaceChildren(kids)
      const content =
        props.split && flat.length > 1
          ? flat.flatMap((node, index) =>
              index === 0
                ? [node]
                : [
                    h(
                      'span',
                      { 'data-tiger-space-split': '', 'aria-hidden': 'true' },
                      slots.split ? slots.split() : '|'
                    ),
                    node
                  ]
            )
          : kids
      return h(
        'div',
        {
          ...attrs,
          class: classNames(classes.value, props.className, coerceClassValue(attrsRecord.class)),
          ...styleProp(mergeStyleValues(gapStyle.value, attrsRecord.style, props.style)),
          'data-tiger-space': ''
        },
        content
      )
    }
  }
})

export default Space
