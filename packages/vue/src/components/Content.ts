import { defineComponent, h, PropType, computed, inject } from 'vue'
import {
  classNames,
  coerceClassValue,
  getLayoutContentClasses,
  resolveContentMainId,
  resolveLayoutSectionTag
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { LayoutContextKey } from '../utils/layout-context'

export interface VueContentProps {
  className?: string
  as?: string
  padding?: boolean | string
  style?: Record<string, string | number>
}

export const Content = defineComponent({
  name: 'TigerContent',
  inheritAttrs: false,
  props: {
    className: {
      type: String as PropType<string>,
      default: undefined
    },
    as: {
      type: String as PropType<string>,
      default: undefined
    },
    padding: {
      type: [Boolean, String] as PropType<boolean | string>,
      default: true
    },
    style: {
      type: Object as PropType<Record<string, string | number>>,
      default: undefined
    }
  },
  setup(props, { slots, attrs }) {
    const layout = inject(LayoutContextKey, null)

    const contentClasses = computed(() =>
      classNames(
        getLayoutContentClasses(props.padding),
        props.className,
        coerceClassValue((attrs as Record<string, unknown>).class)
      )
    )

    return () => {
      const tag = resolveLayoutSectionTag({
        kind: 'content',
        nested: Boolean(layout?.nested.value),
        explicit: props.as
      })
      const attrId = (attrs as { id?: string }).id
      const id =
        resolveContentMainId({
          nested: Boolean(layout?.nested.value),
          explicit: props.as,
          id: attrId
        }) ?? attrId
      return h(
        tag,
        {
          ...attrs,
          id,
          class: contentClasses.value,
          ...styleProp(props.style)
        },
        slots.default?.()
      )
    }
  }
})

export default Content
