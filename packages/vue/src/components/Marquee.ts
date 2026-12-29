import { defineComponent, h, onBeforeUnmount, onMounted, onUpdated, PropType, ref } from 'vue'
import {
  classNames,
  coerceClassValue,
  getMarqueeCloneAttributes,
  getMarqueeContentClasses,
  getMarqueeContentStyle,
  resolveMarqueeAriaLabel,
  getMarqueeRootClasses,
  getMarqueeTrackClasses,
  getMarqueeTrackStyle,
  isMarqueeFocusInside,
  isMarqueePaused,
  mergeStyleValues,
  resolveMarqueeDirection,
  resolveMarqueePauseOnFocus,
  resolveMarqueePauseOnHover,
  resolveMarqueeRegion,
  resolveMarqueeRepeat,
  type MarqueeDirection,
  type MarqueeGap,
  type TigerLocale,
  type TigerLocaleMarquee
} from '@expcat/tigercat-core'
import { createMarqueeCloneSync } from '../../../core/src/internal/marquee-clone-sync'
import {
  createMarqueeScrollFocus,
  type MarqueeScrollFocusController
} from '../../../core/src/internal/marquee-scroll-focus'
import { styleProp } from '../utils/style-prop'
export interface VueMarqueeProps {
  direction?: MarqueeDirection
  duration?: number
  pauseOnHover?: boolean
  pauseOnFocus?: boolean
  paused?: boolean
  gap?: MarqueeGap
  repeat?: number
  edgeFade?: boolean
  ariaLabel?: string
  locale?: Partial<TigerLocale>
  labels?: Partial<TigerLocaleMarquee>
  className?: string
  style?: Record<string, unknown>
}

export const Marquee = defineComponent({
  name: 'TigerMarquee',
  inheritAttrs: false,
  props: {
    /**
     * Scroll direction. `left`/`right` are logical (inline-start/end).
     * Vertical height is the first copy unless the root height is set.
     * @default 'left'
     */
    direction: {
      type: String as PropType<MarqueeDirection>,
      default: 'left'
    },
    /**
     * Time for one full loop, in milliseconds
     * @default 20000
     */
    duration: {
      type: Number,
      default: undefined
    },
    /**
     * Pause looping while hovered. Does not control focus-within pause.
     * @default true
     */
    pauseOnHover: {
      type: Boolean,
      default: true
    },
    /**
     * Pause looping while focus is inside the region.
     * Independent of pauseOnHover; default stays on so turning off hover
     * does not remove the keyboard pause.
     * @default true
     */
    pauseOnFocus: {
      type: Boolean,
      default: true
    },
    /**
     * Controlled pause. When set, hover/focus no longer derive the flag.
     */
    paused: {
      type: Boolean,
      default: undefined
    },
    /**
     * Gap between items and between duplicated copies.
     * A number is pixels; a string is a CSS length.
     * @default 16
     */
    gap: {
      type: [Number, String] as PropType<MarqueeGap>,
      default: undefined
    },
    /**
     * How many copies of the content to render for a seamless loop.
     * Omitted or non-finite → 2. Values below 2 (including 0) show one
     * static copy. Extra copies do not grow a vertical viewport.
     * @default 2
     */
    repeat: {
      type: Number,
      default: undefined
    },
    edgeFade: {
      type: Boolean,
      default: false
    },
    /**
     * Accessible name for the region. Omitted or blank: not a landmark.
     */
    ariaLabel: {
      type: String,
      default: undefined
    },
    locale: {
      type: Object as PropType<Partial<TigerLocale>>,
      default: undefined
    },
    labels: {
      type: Object as PropType<Partial<TigerLocaleMarquee>>,
      default: undefined
    },
    /**
     * Additional CSS classes
     */
    className: {
      type: String,
      default: undefined
    },
    /**
     * Inline styles
     */
    style: {
      type: Object as PropType<Record<string, unknown>>,
      default: undefined
    }
  },
  setup(props, { slots, attrs }) {
    const rootRef = ref<HTMLElement | null>(null)
    const trackRef = ref<HTMLElement | null>(null)
    let cloneSync: ReturnType<typeof createMarqueeCloneSync> | undefined
    let scrollFocus: MarqueeScrollFocusController | undefined
    const hasUserTabIndex = (): boolean =>
      (attrs as Record<string, unknown>).tabindex !== undefined ||
      (attrs as Record<string, unknown>).tabIndex !== undefined
    onMounted(() => {
      cloneSync = createMarqueeCloneSync(trackRef.value)
      cloneSync.syncOnCommit(resolveMarqueeRepeat(props.repeat))
      scrollFocus = createMarqueeScrollFocus({
        root: () => rootRef.value,
        track: () => trackRef.value,
        canAutoTab: () => !hasUserTabIndex()
      })
      scrollFocus.sync()
    })
    onUpdated(() => {
      cloneSync?.syncOnCommit(resolveMarqueeRepeat(props.repeat))
      scrollFocus?.sync()
    })
    onBeforeUnmount(() => {
      cloneSync?.stop()
      cloneSync = undefined
      scrollFocus?.stop()
      scrollFocus = undefined
    })

    const hovered = ref(false)
    const focused = ref(false)

    function callAttrHandler(handler: unknown, event: Event): void {
      if (typeof handler === 'function') {
        const listener = handler as (event: Event) => void
        listener(event)
      }
    }

    return () => {
      const attrsRecord = attrs as Record<string, unknown>
      const direction = resolveMarqueeDirection(props.direction)
      const pauseOnHover = resolveMarqueePauseOnHover(props.pauseOnHover)
      const pauseOnFocus = resolveMarqueePauseOnFocus(props.pauseOnFocus)
      const copies = resolveMarqueeRepeat(props.repeat)
      const paused = isMarqueePaused({
        paused: props.paused,
        pauseOnHover,
        pauseOnFocus,
        hovered: hovered.value,
        focused: focused.value
      })
      const attrAriaLabel =
        typeof attrsRecord['aria-label'] === 'string' ? attrsRecord['aria-label'] : undefined
      const attrLabelledBy =
        typeof attrsRecord['aria-labelledby'] === 'string'
          ? attrsRecord['aria-labelledby']
          : undefined
      const dedicatedAria =
        attrAriaLabel ?? props.ariaLabel ?? resolveMarqueeAriaLabel(props.labels?.ariaLabel)
      const region = resolveMarqueeRegion({
        ariaLabel: dedicatedAria,
        labelledBy: attrLabelledBy
      })

      const contentCopies = [
        h(
          'div',
          {
            class: getMarqueeContentClasses({ direction }),
            'data-marquee-content': ''
          },
          slots.default?.()
        ),
        ...Array.from({ length: Math.max(0, copies - 1) }, (_, index) =>
          h('div', {
            class: getMarqueeContentClasses({ direction, clone: true }),
            style: getMarqueeContentStyle({ clone: true, index: index + 1 }),
            'data-marquee-content': '',
            ...getMarqueeCloneAttributes()
          })
        )
      ]

      return h(
        'div',
        {
          ...attrs,
          ref: rootRef,
          class: classNames(
            getMarqueeRootClasses({
              direction,
              pauseOnHover,
              pauseOnFocus,
              paused: props.paused,
              repeat: copies,
              edgeFade: props.edgeFade,
              className: props.className
            }),
            coerceClassValue(attrsRecord.class)
          ),
          ...styleProp(mergeStyleValues(attrsRecord.style, props.style)),
          role: region.role,
          'aria-label': region.ariaLabel,
          'data-marquee': '',
          'data-marquee-direction': direction,
          'data-marquee-paused': paused ? 'true' : 'false',
          'data-marquee-pause-on-hover': pauseOnHover ? 'true' : 'false',
          'data-marquee-pause-on-focus': pauseOnFocus ? 'true' : 'false',
          onMouseenter: (event: MouseEvent) => {
            hovered.value = true
            callAttrHandler(attrsRecord.onMouseenter, event)
          },
          onMouseleave: (event: MouseEvent) => {
            hovered.value = false
            callAttrHandler(attrsRecord.onMouseleave, event)
          },
          onFocusin: (event: FocusEvent) => {
            focused.value = true
            callAttrHandler(attrsRecord.onFocusin, event)
          },
          onFocusout: (event: FocusEvent) => {
            if (!isMarqueeFocusInside(event.currentTarget, event.relatedTarget)) {
              focused.value = false
            }
            callAttrHandler(attrsRecord.onFocusout, event)
          }
        },
        [
          h(
            'div',
            {
              ref: trackRef,
              class: getMarqueeTrackClasses(direction),
              style: getMarqueeTrackStyle({
                duration: props.duration,
                gap: props.gap,
                repeat: copies
              }),
              'data-marquee-track': ''
            },
            contentCopies
          )
        ]
      )
    }
  }
})

export default Marquee
