import { defineComponent, computed, h, PropType } from 'vue'
import {
  classNames,
  coerceClassValue,
  mergeStyleValues,
  getBadgeVariantClasses,
  badgeBaseClasses,
  badgeSizeClasses,
  dotSizeClasses,
  badgeTypeClasses,
  badgeWrapperClasses,
  badgePositionClasses,
  formatBadgeCountLabel,
  getStatusLabels,
  mergeTigerLocale,
  resolveBadgeContent,
  resolveBadgePosition,
  warnStandaloneBadgeChildren,
  type BadgeProps,
  type BadgeVariant,
  type BadgeSize,
  type BadgeType,
  type BadgePosition,
  type TigerLocale
} from '@expcat/tigercat-core'
import { useTigerConfig } from './tiger-config'
import { styleProp } from '../utils/style-prop'

export interface VueBadgeProps extends BadgeProps {
  style?: Record<string, string | number>
}

export const Badge = defineComponent({
  name: 'TigerBadge',
  inheritAttrs: false,
  props: {
    locale: {
      type: Object as PropType<Partial<TigerLocale>>,
      default: undefined
    },
    variant: {
      type: String as PropType<BadgeVariant>,
      default: 'danger'
    },
    size: {
      type: String as PropType<BadgeSize>,
      default: 'md'
    },
    type: {
      type: String as PropType<BadgeType>,
      default: 'number'
    },
    content: {
      type: [Number, String] as PropType<number | string>,
      default: undefined
    },
    max: {
      type: Number,
      default: 99
    },
    showZero: {
      type: Boolean,
      default: undefined
    },
    position: {
      type: String as PropType<BadgePosition>,
      default: 'top-end'
    },
    standalone: {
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
    }
  },
  setup(props, { slots, attrs }) {
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const statusLabels = computed(() => getStatusLabels(mergedLocale.value))
    const resolved = computed(() =>
      resolveBadgeContent({
        type: props.type,
        content: props.content,
        max: props.max,
        showZero: props.showZero ?? props.standalone
      })
    )
    const isDot = computed(() => resolved.value.kind === 'dot')
    const isHidden = computed(() => resolved.value.kind === 'hidden')

    const badgeClasses = computed(() =>
      classNames(
        badgeBaseClasses,
        getBadgeVariantClasses(props.variant),
        isDot.value ? dotSizeClasses[props.size] : badgeSizeClasses[props.size],
        badgeTypeClasses[props.type],
        !props.standalone && badgePositionClasses[resolveBadgePosition(props.position)]
      )
    )

    return () => {
      const defaultSlot = slots.default?.() ?? []
      warnStandaloneBadgeChildren(defaultSlot.length > 0, props.standalone)

      const attrsRecord = attrs as Record<string, unknown>
      const ariaLabel = attrsRecord['aria-label'] as string | undefined
      const ariaLabelledby = attrsRecord['aria-labelledby'] as string | undefined
      const ariaHidden = attrsRecord['aria-hidden'] as boolean | string | undefined
      const userNamed = Boolean(ariaLabel || ariaLabelledby)
      const hideFromAT =
        ariaHidden == null
          ? !props.standalone || (isDot.value && !userNamed)
          : ariaHidden === true || ariaHidden === 'true'

      const {
        class: attrsClass,
        style: attrsStyle,
        'aria-label': _ariaLabel,
        'aria-labelledby': _ariaLabelledby,
        'aria-hidden': _ariaHidden,
        ...restAttrs
      } = attrsRecord

      const mergedStyle = mergeStyleValues(attrsStyle, props.style)
      const resolvedStyleProp = styleProp(mergedStyle)

      const badgeElement = isHidden.value
        ? null
        : h(
            'span',
            {
              ...(props.standalone ? restAttrs : undefined),
              class: classNames(
                badgeClasses.value,
                props.standalone && props.className,
                props.standalone && coerceClassValue(attrsClass)
              ),
              ...(props.standalone ? resolvedStyleProp : undefined),
              'aria-hidden': hideFromAT ? true : ariaHidden,
              'aria-label': hideFromAT
                ? undefined
                : ariaLabel ||
                  (isDot.value && !ariaLabelledby ? statusLabels.value.badgeLabel : undefined),
              'aria-labelledby': hideFromAT ? undefined : ariaLabelledby
            },
            resolved.value.kind === 'text' ? resolved.value.value : undefined
          )

      if (props.standalone) {
        return badgeElement
      }

      return h(
        'span',
        {
          ...restAttrs,
          class: classNames(badgeWrapperClasses, props.className, coerceClassValue(attrsClass)),
          ...resolvedStyleProp
        },
        [
          ...defaultSlot,
          badgeElement,
          isHidden.value
            ? null
            : h(
                'span',
                { class: 'sr-only' },
                isDot.value
                  ? statusLabels.value.badgeLabel
                  : typeof props.content === 'number'
                    ? formatBadgeCountLabel(
                        statusLabels.value.badgeCountLabel,
                        props.content,
                        mergedLocale.value?.locale
                      )
                    : resolved.value.kind === 'text'
                      ? resolved.value.value
                      : statusLabels.value.badgeLabel
              )
        ]
      )
    }
  }
})

export default Badge
