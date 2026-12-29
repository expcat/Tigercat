import {
  defineComponent,
  h,
  ref,
  computed,
  provide,
  inject,
  onMounted,
  onBeforeUnmount,
  onUpdated,
  watch,
  nextTick,
  PropType,
  reactive
} from 'vue'
import {
  classNames,
  coerceClassValue,
  mergeStyleValues,
  mergeTigerLocale,
  getAnchorLabels,
  getAnchorWrapperClasses,
  getElementTextDirection,
  getAnchorInkContainerClasses,
  getAnchorInkActiveClasses,
  getAnchorLinkClasses,
  getAnchorLinkListClasses,
  anchorNestedListClasses,
  createAnchorObserver,
  createProgrammaticScrollLock,
  findAnchorLinkElement,
  getAnchorInkStyle,
  getAnchorTargetElement,
  replaceAnchorHash,
  resolveActiveAnchorHref,
  resolveAnchorScrollContainer,
  resolveLinkAddress,
  resolveScrollRoot,
  scrollToAnchor,
  shouldHandleAnchorClick,
  sortAnchorHrefsByDocumentOrder,
  type AnchorDirection,
  type ScrollRootInput,
  type TigerLocale,
  type TigerLocaleAnchor
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { Affix } from './Affix'
import { useTigerConfig } from './tiger-config'

export const AnchorContextKey = Symbol('AnchorContext')

export interface AnchorContext {
  activeLink: string
  orientation: AnchorDirection
  registerLink: (href: string, node: Element) => void
  unregisterLink: (href: string, node: Element) => void
  handleLinkClick: (href: string, event: Event, targetAttr?: string) => void
  scrollTo: (href: string) => void
}

export interface VueAnchorProps {
  affix?: boolean
  bounds?: number
  offsetTop?: number
  showInkInFixed?: boolean
  targetOffset?: number
  getCurrentAnchor?: (activeLink: string) => string
  getContainer?: ScrollRootInput
  orientation?: AnchorDirection
  className?: string
  style?: Record<string, unknown>
  locale?: Partial<TigerLocale>
  labels?: Partial<TigerLocaleAnchor>
}

export type AnchorProps = VueAnchorProps

export interface VueAnchorLinkProps {
  href: string
  title?: string
  target?: string
  className?: string
}

export type AnchorLinkProps = VueAnchorLinkProps

export const AnchorLink = defineComponent({
  name: 'TigerAnchorLink',
  inheritAttrs: false,
  props: {
    href: {
      type: String,
      required: true
    },
    title: {
      type: String,
      default: undefined
    },
    target: {
      type: String,
      default: undefined
    },
    className: {
      type: String,
      default: undefined
    }
  },
  setup(props, { slots, attrs }) {
    const anchorContext = inject<AnchorContext | null>(AnchorContextKey, null)
    const linkRef = ref<HTMLElement | null>(null)
    const address = computed(() =>
      resolveLinkAddress({
        href: props.href,
        target: props.target,
        rel: typeof attrs.rel === 'string' ? attrs.rel : undefined
      })
    )

    const register = () => {
      const safeHref = address.value.href
      if (safeHref && linkRef.value) anchorContext?.registerLink(safeHref, linkRef.value)
    }

    onMounted(() => {
      register()
    })

    watch(
      () => address.value.href,
      (_next, prev) => {
        if (linkRef.value && prev) anchorContext?.unregisterLink(prev, linkRef.value)
        register()
      }
    )

    onBeforeUnmount(() => {
      const safeHref = address.value.href
      if (safeHref && linkRef.value) anchorContext?.unregisterLink(safeHref, linkRef.value)
    })

    const handleClick = (event: Event) => {
      const userClick = (attrs as { onClick?: (event: Event) => void }).onClick
      userClick?.(event)
      if (!anchorContext || !address.value.href) return
      anchorContext.handleLinkClick(address.value.href, event, address.value.target)
    }

    const linkClasses = computed(() => {
      const isActive = anchorContext?.activeLink === address.value.href
      return classNames(
        getAnchorLinkClasses(Boolean(isActive), props.className),
        coerceClassValue(attrs.class)
      )
    })

    return () => {
      const slotContent = slots.default?.()
      const nested = props.title != null && Boolean(slotContent?.length)
      const safeHref = address.value.href
      const isActive = anchorContext?.activeLink === safeHref
      const link = h(
        'a',
        {
          ...attrs,
          ref: linkRef,
          href: safeHref,
          target: safeHref ? address.value.target : undefined,
          rel: safeHref ? address.value.rel : undefined,
          class: linkClasses.value,
          'data-anchor-href': safeHref,
          'aria-current': isActive ? 'location' : undefined,
          onClick: handleClick
        },
        nested ? props.title : (slotContent ?? props.title)
      )

      if (!anchorContext) return link

      return h('li', [
        link,
        nested ? h('ul', { class: anchorNestedListClasses }, slotContent) : null
      ])
    }
  }
})

export const Anchor = defineComponent({
  name: 'TigerAnchor',
  inheritAttrs: false,
  props: {
    affix: {
      type: Boolean,
      default: true
    },
    bounds: {
      type: Number,
      default: 5
    },
    offsetTop: {
      type: Number,
      default: 0
    },
    showInkInFixed: {
      type: Boolean,
      default: true
    },
    targetOffset: {
      type: Number,
      default: undefined
    },
    getCurrentAnchor: {
      type: Function as PropType<(activeLink: string) => string>,
      default: undefined
    },
    getContainer: {
      type: [String, Object, Function] as PropType<ScrollRootInput>,
      default: undefined
    },
    orientation: {
      type: String as PropType<AnchorDirection>,
      default: 'vertical'
    },
    className: {
      type: String,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, unknown>>,
      default: undefined
    },
    locale: {
      type: Object as PropType<Partial<TigerLocale>>,
      default: undefined
    },
    labels: {
      type: Object as PropType<Partial<TigerLocaleAnchor>>,
      default: undefined
    }
  },
  emits: ['click', 'change'],
  setup(props, { slots, emit, attrs, expose }) {
    const activeLink = ref('')
    const linkEntries = ref<Array<{ href: string; node: Element }>>([])
    const anchorRef = ref<HTMLElement | null>(null)
    const inkRef = ref<HTMLElement | null>(null)
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labelSet = computed(() => getAnchorLabels(mergedLocale.value, props.labels))

    const resolveContainer = () => resolveAnchorScrollContainer(props.getContainer, anchorRef.value)
    const resolveContainerDoc = () => {
      const container = resolveContainer()
      if (!container) return anchorRef.value?.ownerDocument ?? null
      return (container as Window).window === container
        ? (container as Window).document
        : ((container as HTMLElement).ownerDocument ?? null)
    }
    const scrollLock = createProgrammaticScrollLock(() => resolveContainer())
    const scrollOffset = computed(() => props.targetOffset ?? props.offsetTop)
    const links = computed(() => sortAnchorHrefsByDocumentOrder(linkEntries.value))

    const registerLink = (href: string, node: Element) => {
      const existing = linkEntries.value.find((entry) => entry.node === node)
      if (existing) {
        existing.href = href
        linkEntries.value = [...linkEntries.value]
        return
      }
      linkEntries.value = [...linkEntries.value, { href, node }]
    }

    const unregisterLink = (href: string, node: Element) => {
      linkEntries.value = linkEntries.value.filter(
        (entry) => entry.node !== node || entry.href !== href
      )
    }

    const applyActive = (href: string): string => {
      const finalHref = resolveActiveAnchorHref(href, props.getCurrentAnchor)
      if (finalHref !== activeLink.value) {
        activeLink.value = finalHref
        emit('change', finalHref)
      }
      return finalHref
    }

    let stopObserver: (() => void) | null = null
    let boundRoot: Window | Element | null = null
    let boundLinks: string[] | null = null
    let boundOffset: number | null = null
    let boundBounds: number | null = null
    let unmounted = false

    const setupObserver = (
      resolved = resolveScrollRoot(props.getContainer, { from: anchorRef.value })
    ) => {
      stopObserver?.()
      stopObserver = null
      const target = resolved.target ?? window
      const rootWindow = resolved.isWindow
        ? (target as Window)
        : ((target as Element).ownerDocument?.defaultView ??
          anchorRef.value?.ownerDocument?.defaultView ??
          null)
      const root = resolved.isWindow ? null : (target as Element)
      boundRoot = target
      boundLinks = [...links.value]
      boundOffset = scrollOffset.value
      boundBounds = props.bounds
      stopObserver = createAnchorObserver(links.value, {
        offsetTop: scrollOffset.value,
        bounds: props.bounds,
        root,
        rootWindow,
        onChange: (newActiveLink) => {
          if (scrollLock.isLocked()) return
          applyActive(newActiveLink)
        }
      })
    }

    const syncObserver = () => {
      if (unmounted) return
      const next = resolveScrollRoot(props.getContainer, { from: anchorRef.value })
      const target = next.target ?? window
      const sameLinks =
        boundLinks !== null &&
        boundLinks.length === links.value.length &&
        boundLinks.every((href, index) => href === links.value[index])
      if (
        stopObserver &&
        boundRoot !== null &&
        boundRoot === target &&
        sameLinks &&
        boundOffset === scrollOffset.value &&
        boundBounds === props.bounds
      ) {
        return
      }
      setupObserver(next)
    }

    const scrollTo = (href: string) => {
      scrollToAnchor(href, resolveContainer(), scrollOffset.value)
    }

    const handleLinkClick = (href: string, event: Event, targetAttr?: string) => {
      const doc = resolveContainerDoc()
      const hasTargetElement = Boolean(getAnchorTargetElement(href, doc))
      const canHandle = shouldHandleAnchorClick(event as MouseEvent, {
        target: targetAttr,
        hasTargetElement
      })
      emit('click', event, href)
      if (event.defaultPrevented) {
        // Caller owns navigation (e.g. switches tabs); still reflect the click
        // intent so the highlight can follow once external state settles.
        applyActive(href)
        return
      }
      if (!canHandle) return
      event.preventDefault()
      const finalHref = applyActive(href)
      scrollLock.lock()
      scrollTo(finalHref)
      replaceAnchorHash(finalHref, doc)
    }

    const updateInkPosition = () => {
      if (!inkRef.value || !anchorRef.value || !activeLink.value) return
      const activeLinkElement = findAnchorLinkElement(anchorRef.value, activeLink.value)
      if (!activeLinkElement) return
      const next = getAnchorInkStyle(
        props.orientation,
        activeLinkElement.getBoundingClientRect(),
        anchorRef.value.getBoundingClientRect(),
        getElementTextDirection(anchorRef.value)
      )
      inkRef.value.style.top = next.top
      inkRef.value.style.height = next.height
      inkRef.value.style.insetInlineStart = next.insetInlineStart
      inkRef.value.style.width = next.width
    }

    watch(activeLink, () => {
      nextTick(updateInkPosition)
    })
    watch(() => props.orientation, updateInkPosition)
    watch([links, scrollOffset, () => props.bounds], () => {
      nextTick(syncObserver)
    })
    watch(
      () => props.getCurrentAnchor?.(activeLink.value),
      (href) => {
        if (href !== undefined) applyActive(activeLink.value)
      },
      { immediate: true }
    )

    onMounted(() => {
      nextTick(() => {
        syncObserver()
        updateInkPosition()
      })
    })

    onUpdated(() => {
      syncObserver()
      updateInkPosition()
    })

    onBeforeUnmount(() => {
      unmounted = true
      stopObserver?.()
      stopObserver = null
      boundRoot = null
      boundLinks = null
      scrollLock.dispose()
    })

    const wrapperClasses = computed(() =>
      classNames(getAnchorWrapperClasses(props.className), coerceClassValue(attrs.class))
    )
    const showInk = computed(() => !props.affix || props.showInkInFixed)

    const contextValue = reactive<AnchorContext>({
      activeLink: activeLink.value,
      orientation: props.orientation,
      registerLink,
      unregisterLink,
      handleLinkClick,
      scrollTo
    })

    watch([activeLink, () => props.orientation], ([newActive, newDir]) => {
      contextValue.activeLink = newActive
      contextValue.orientation = newDir
    })

    provide(AnchorContextKey, contextValue)

    expose({
      scrollTo
    })

    return () => {
      const attrsRecord = attrs as Record<string, unknown>
      const navLabel =
        (typeof attrsRecord['aria-label'] === 'string' && attrsRecord['aria-label']) ||
        labelSet.value.ariaLabel

      const inkIndicator = showInk.value
        ? [
            h('div', { class: getAnchorInkContainerClasses(props.orientation) }, [
              h('div', {
                ref: inkRef,
                class: getAnchorInkActiveClasses(props.orientation)
              })
            ])
          ]
        : []

      const nav = h(
        'nav',
        {
          ...attrs,
          ref: anchorRef,
          class: wrapperClasses.value,
          ...styleProp(mergeStyleValues(attrs.style, props.style)),
          'aria-label': navLabel
        },
        [
          ...inkIndicator,
          h('ul', { class: getAnchorLinkListClasses(props.orientation) }, slots.default?.())
        ]
      )

      if (props.affix) {
        return h(Affix, { offsetTop: props.offsetTop }, { default: () => nav })
      }
      return nav
    }
  }
})

export default Anchor
