import {
  computed,
  defineComponent,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  shallowRef,
  useId,
  watch,
  type PropType,
  type VNode
} from 'vue'
import {
  classNames,
  coerceClassValue,
  computeMasonryPositions,
  getMasonryFlowRootStyle,
  getMasonryItemClasses,
  getMasonryItemPositionStyle,
  getMasonryLabels,
  getMasonryPackedRootStyle,
  getMasonryRootClasses,
  hasMeasuredMasonryHeights,
  isResponsiveMap,
  masonryLayoutColumnHeights,
  mergeStyleValues,
  observeElementSize,
  readMasonryItemHeight,
  resolveMasonryColumnCount,
  resolveMasonryGap,
  MASONRY_DEFAULT_COLUMNS,
  MASONRY_DEFAULT_GAP,
  type MasonryInstance,
  type MasonryLayout,
  type MasonryLayoutDetail,
  type MasonryProps as CoreMasonryProps,
  type MasonryResponsiveValue
} from '@expcat/tigercat-core'
import {
  createMasonryItemObserver,
  getMasonryItemElements
} from '../../../core/src/internal/masonry-items'
import { flattenElementVNodes } from '../utils/flatten-vnodes'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'

export interface VueMasonryProps extends CoreMasonryProps {}

export type MasonryProps = VueMasonryProps

function vnodeSignature(vnodes: VNode[]): string {
  return vnodes.map((vnode, index) => `${index}:${String(vnode.key ?? '')}`).join('\u0000')
}

function sameHeights(previous: number[], next: number[]): boolean {
  return (
    previous.length === next.length && previous.every((height, index) => height === next[index])
  )
}

export const Masonry = defineComponent({
  name: 'TigerMasonry',
  inheritAttrs: false,
  props: {
    columns: {
      type: [Number, Object] as PropType<MasonryResponsiveValue>,
      default: MASONRY_DEFAULT_COLUMNS
    },
    gap: {
      type: [Number, Object] as PropType<MasonryResponsiveValue>,
      default: MASONRY_DEFAULT_GAP
    },
    layout: {
      type: String as PropType<MasonryLayout>,
      default: 'source' as MasonryLayout
    },
    balance: {
      type: String as PropType<'shortest'>,
      default: undefined
    },
    className: { type: String, default: undefined },
    itemClassName: { type: String, default: undefined }
  },
  emits: ['layout'],
  setup(props, { slots, emit, attrs, expose }) {
    const config = useTigerConfig()
    const rootRef = ref<HTMLElement | null>(null)
    let alive = true
    const heights = shallowRef<number[]>([])
    const containerWidth = ref(0)
    let childrenSignature = ''
    let stopRoot: (() => void) | null = null
    const itemObserver = createMasonryItemObserver(measure)

    const columnCount = computed(() =>
      resolveMasonryColumnCount(props.columns, containerWidth.value)
    )
    const gapPx = computed(() => resolveMasonryGap(props.gap, containerWidth.value))
    const orderNoteId = useId()
    const shortest = computed(() => props.balance === 'shortest' || props.layout === 'shortest')
    const packed = computed(
      () =>
        shortest.value &&
        hasMeasuredMasonryHeights(heights.value) &&
        containerWidth.value > 0 &&
        heights.value.length === collectChildren().length
    )
    const positions = computed(() =>
      packed.value
        ? computeMasonryPositions(
            heights.value,
            columnCount.value,
            gapPx.value,
            containerWidth.value
          )
        : []
    )

    function collectChildren(): VNode[] {
      return flattenElementVNodes(slots.default?.())
    }

    function emitLayout(nextHeights: number[]): void {
      emit('layout', {
        columnCount: columnCount.value,
        columnHeights: masonryLayoutColumnHeights(
          nextHeights,
          columnCount.value,
          gapPx.value,
          shortest.value ? 'shortest' : 'source'
        )
      } satisfies MasonryLayoutDetail)
    }

    function measure(): void {
      const nextHeights = Array.from(getMasonryItemElements(rootRef.value), readMasonryItemHeight)
      if (!sameHeights(heights.value, nextHeights)) {
        heights.value = nextHeights
      }
      emitLayout(nextHeights)
    }

    function bindRoot(): void {
      stopRoot?.()
      stopRoot = null
      if (!rootRef.value) return
      containerWidth.value = rootRef.value.getBoundingClientRect().width
      stopRoot = observeElementSize(rootRef.value, ({ width }) => {
        containerWidth.value = width
      })
    }

    let measuredSignature = ''
    onMounted(() => {
      measuredSignature = childrenSignature
      bindRoot()
      nextTick(() => {
        if (!alive) return
        measure()
        itemObserver.sync(rootRef.value)
      })
    })
    onUpdated(() => {
      if (measuredSignature !== childrenSignature) {
        measuredSignature = childrenSignature
        measure()
      }
      itemObserver.sync(rootRef.value)
    })
    onBeforeUnmount(() => {
      alive = false
      stopRoot?.()
      itemObserver.disconnect()
    })

    watch([columnCount, gapPx, containerWidth], () =>
      nextTick(() => {
        if (alive) measure()
      })
    )
    watch(
      () => [isResponsiveMap(props.columns), isResponsiveMap(props.gap)],
      () => {
        if (typeof ResizeObserver === 'undefined' && rootRef.value) {
          containerWidth.value = rootRef.value.getBoundingClientRect().width
        }
      }
    )

    expose({
      relayout: measure,
      getColumnCount: () => columnCount.value
    } satisfies MasonryInstance)

    return () => {
      const childNodes = collectChildren()
      const signature = vnodeSignature(childNodes)
      if (childrenSignature !== signature) {
        childrenSignature = signature
        heights.value = []
      }
      const packedNow = packed.value
      const packedHeight = packedNow
        ? Math.max(
            0,
            ...positions.value.map((position, index) => position.top + (heights.value[index] || 0))
          )
        : 0
      const rootStyle = packedNow
        ? getMasonryPackedRootStyle(packedHeight)
        : getMasonryFlowRootStyle(columnCount.value, gapPx.value)
      const labelled = Boolean(attrs['aria-label'] || attrs['aria-labelledby'])
      const visualOrder = shortest.value
        ? h(
            'span',
            { id: orderNoteId, class: 'sr-only' },
            getMasonryLabels(config.value.locale).visualOrderText
          )
        : null
      const describedBy = [attrs['aria-describedby'], visualOrder ? orderNoteId : undefined]
        .filter((value) => typeof value === 'string' && value.length > 0)
        .join(' ')

      return h(
        'div',
        {
          ...attrs,
          ref: rootRef,
          role: labelled ? 'list' : (attrs.role as string | undefined),
          class: classNames(getMasonryRootClasses(props.className), coerceClassValue(attrs.class)),
          ...styleProp(mergeStyleValues(rootStyle, attrs.style)),
          'data-masonry': '',
          'data-masonry-order': shortest.value ? 'visual' : undefined,
          'aria-describedby': describedBy || undefined
        },
        [
          visualOrder,
          ...childNodes.map((child, index) =>
            h(
              'div',
              {
                key: child.key ?? `item-${index}`,
                role: labelled ? 'listitem' : undefined,
                class: getMasonryItemClasses(props.itemClassName),
                ...styleProp(
                  packedNow && positions.value[index]
                    ? getMasonryItemPositionStyle(positions.value[index])
                    : undefined
                ),
                'data-masonry-item': index
              },
              [child]
            )
          )
        ]
      )
    }
  }
})

export default Masonry
