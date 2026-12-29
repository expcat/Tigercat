import {
  computed,
  defineComponent,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  PropType,
  ref,
  watch
} from 'vue'
import type { VNode } from 'vue'
import {
  classNames,
  resolveLinkHref,
  coerceClassValue,
  createProgrammaticScrollLock,
  createScrollSpyObserver,
  createScrollSpyPayload,
  flattenScrollSpyItems,
  getInitialScrollSpyActiveKey,
  getScrollSpyItemClasses,
  getScrollSpyItemByKey,
  getScrollSpyKeyString,
  getScrollSpyLabels,
  getScrollSpyListClasses,
  getScrollSpyRootClasses,
  getScrollSpyRootStyle,
  mergeStyleValues,
  mergeTigerLocale,
  resolveScrollSpyContainer,
  resolveScrollSpyOffset,
  sectionScrollBehavior,
  shouldActivateScrollSpyClick,
  activateScrollSpyClick,
  type ScrollRootInput,
  type ScrollSpyChangePayload,
  type ScrollSpyDirection,
  type ScrollSpyItem,
  type ScrollSpyKey,
  type TigerLocale
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'

export const ScrollSpy = defineComponent({
  name: 'TigerScrollSpy',
  inheritAttrs: false,
  props: {
    items: {
      type: Array as PropType<ScrollSpyItem[]>,
      default: () => []
    },
    activeKey: {
      type: [String, Number] as PropType<ScrollSpyKey>,
      default: undefined
    },
    defaultActiveKey: {
      type: [String, Number] as PropType<ScrollSpyKey>,
      default: undefined
    },
    offsetTop: {
      type: Number,
      default: 0
    },
    targetOffset: {
      type: Number,
      default: undefined
    },
    bounds: {
      type: Number,
      default: 5
    },
    orientation: {
      type: String as PropType<ScrollSpyDirection>,
      default: 'vertical'
    },
    sticky: {
      type: Boolean,
      default: false
    },
    ariaLabel: {
      type: String,
      default: undefined
    },
    getContainer: {
      type: [String, Object, Function] as PropType<ScrollRootInput>,
      default: undefined
    },
    className: {
      type: String,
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
  emits: ['update:activeKey', 'change', 'click'],
  setup(props, { attrs, emit }) {
    const config = useTigerConfig()
    const labels = computed(() =>
      getScrollSpyLabels(mergeTigerLocale(config.value.locale, props.locale))
    )
    const offset = computed(() => resolveScrollSpyOffset(props.targetOffset, props.offsetTop))
    const innerActiveKey = ref<ScrollSpyKey | undefined>(
      getInitialScrollSpyActiveKey(props.items, props.activeKey, props.defaultActiveKey)
    )
    const isControlled = computed(() => props.activeKey !== undefined)
    const currentActiveKey = computed(() =>
      isControlled.value ? props.activeKey : innerActiveKey.value
    )
    const activeKeyString = computed(() =>
      currentActiveKey.value === undefined ? '' : getScrollSpyKeyString(currentActiveKey.value)
    )
    const flatItems = computed(() => flattenScrollSpyItems(props.items))
    const depthMap = computed(() => {
      const map = new Map<string, number>()
      for (const flat of flatItems.value) {
        const key = getScrollSpyKeyString(flat.key)
        if (!map.has(key)) map.set(key, flat.depth)
      }
      return map
    })
    const hostRef = ref<HTMLElement | null>(null)
    let stopObserver: (() => void) | null = null
    let boundContainer: Window | Element | null = null
    let boundItems: ScrollSpyItem[] = []
    let boundOffset = 0
    let boundBounds = props.bounds
    const resolveContainer = () =>
      resolveScrollSpyContainer(props.getContainer, hostRef.value, props.items)
    const resolveContainerDoc = () => {
      const container = resolveContainer()
      if (!container) return hostRef.value?.ownerDocument ?? null
      return (container as Window).window === container
        ? (container as Window).document
        : ((container as HTMLElement).ownerDocument ?? null)
    }
    const scrollLock = createProgrammaticScrollLock(() => resolveContainer())

    const emitActive = (item: ScrollSpyItem, source: ScrollSpyChangePayload['source']) => {
      const nextKeyString = getScrollSpyKeyString(item.key)
      if (nextKeyString === activeKeyString.value) return

      const payload = createScrollSpyPayload(item, source)
      if (!isControlled.value) innerActiveKey.value = item.key
      emit('update:activeKey', item.key)
      emit('change', item.key, item, payload)
    }

    const setupObserver = (container = resolveContainer()) => {
      stopObserver?.()
      stopObserver = null
      boundContainer = container
      boundItems = props.items
      boundOffset = offset.value
      boundBounds = props.bounds
      stopObserver = createScrollSpyObserver(props.items, {
        container,
        from: hostRef.value,
        offsetTop: offset.value,
        bounds: props.bounds,
        onChange: (item) => {
          if (scrollLock.isLocked()) return
          emitActive(item, 'scroll')
        }
      })
    }

    const syncObserver = () => {
      const container = resolveContainer()
      if (
        stopObserver &&
        container === boundContainer &&
        boundItems === props.items &&
        boundOffset === offset.value &&
        boundBounds === props.bounds
      ) {
        return
      }
      setupObserver(container)
    }

    const handleClick = (item: ScrollSpyItem, event: MouseEvent) => {
      if (item.disabled) {
        event.preventDefault()
        return
      }
      if (!shouldActivateScrollSpyClick(item, event, resolveContainerDoc())) return

      event.preventDefault()
      emit('click', item, event)
      emitActive(item, 'click')
      scrollLock.lock()
      activateScrollSpyClick(item, resolveContainer(), offset.value)
    }

    onMounted(() => {
      nextTick(syncObserver)
    })

    watch([() => props.items, offset, () => props.bounds], () => nextTick(syncObserver))

    onUpdated(syncObserver)

    watch(
      () => [props.items, props.defaultActiveKey],
      () => {
        if (isControlled.value) return
        const currentItem = getScrollSpyItemByKey(props.items, innerActiveKey.value)
        if (!currentItem || currentItem.disabled) {
          innerActiveKey.value = getInitialScrollSpyActiveKey(
            props.items,
            undefined,
            props.defaultActiveKey
          )
        }
      }
    )

    onBeforeUnmount(() => {
      stopObserver?.()
      stopObserver = null
      boundContainer = null
      scrollLock.dispose()
    })

    const renderItems = (items: ScrollSpyItem[], nested = false): VNode =>
      h(
        'ul',
        { class: getScrollSpyListClasses(props.orientation, nested), role: 'list' },
        items.map((item) => {
          const keyString = getScrollSpyKeyString(item.key)
          const isActive = keyString === activeKeyString.value
          const depth = depthMap.value.get(keyString) ?? 0
          const safeHref = resolveLinkHref(item.href, { disabled: item.disabled })
          const hasHref = Boolean(safeHref)
          const tag = hasHref ? 'a' : 'span'

          return h('li', { key: keyString, 'data-depth': depth }, [
            h(
              tag,
              {
                href: safeHref,
                class: getScrollSpyItemClasses(isActive, item.disabled),
                'aria-current': isActive ? 'location' : undefined,
                'aria-disabled': item.disabled || undefined,
                tabindex: item.disabled ? -1 : undefined,
                'data-key': keyString,
                onClick: hasHref ? (event: MouseEvent) => handleClick(item, event) : undefined
              },
              item.label
            ),
            item.children?.length ? renderItems(item.children, true) : null
          ])
        })
      )

    return () => {
      const attrsRecord = attrs as Record<string, unknown>
      const activeItem = getScrollSpyItemByKey(props.items, currentActiveKey.value)
      return h(
        'nav',
        {
          ...attrs,
          ref: hostRef,
          class: classNames(
            getScrollSpyRootClasses(props.sticky, props.className),
            coerceClassValue(attrsRecord.class)
          ),
          ...styleProp(
            mergeStyleValues(
              getScrollSpyRootStyle(props.sticky, offset.value),
              attrsRecord.style,
              props.style
            )
          ),
          'aria-label': props.ariaLabel ?? labels.value.ariaLabel,
          'data-tiger-section-behavior': sectionScrollBehavior(),
          'data-tiger-section-active': activeItem?.href ?? ''
        },
        renderItems(props.items)
      )
    }
  }
})

export type VueScrollSpyProps = InstanceType<typeof ScrollSpy>['$props']
export type ScrollSpyProps = VueScrollSpyProps

export default ScrollSpy
