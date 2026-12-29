import {
  computed,
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
  useId,
  watch,
  type PropType,
  type VNode,
  type VNodeChild
} from 'vue'
import {
  classNames,
  coerceClassValue,
  claimSpotlightHotkey,
  findSpotlightShortcutItem,
  getEmptyLabels,
  getInitialPickerActiveIndex,
  getPickerComboboxAria,
  getPickerListboxAria,
  getPickerNavigationIndex,
  getPickerOptionAria,
  getPickerOptionId,
  getSpotlightLabels,
  getSpotlightOptionClasses,
  getSpotlightSearchState,
  normalizeSpotlightText,
  orderSpotlightWithRecent,
  getSpotlightShortcutLabel,
  isSpotlightHotkeyEnabled,
  isSpotlightToggleHotkey,
  releaseSpotlightHotkey,
  resolveSpotlightIconKind,
  mergeStyleValues,
  mergeTigerLocale,
  shouldCloseOnMaskClick,
  spotlightEmptyClasses,
  spotlightGroupClasses,
  spotlightGroupLabelClasses,
  spotlightHeaderClasses,
  spotlightInputClasses,
  spotlightItemDescriptionClasses,
  spotlightListClasses,
  spotlightMaskClasses,
  spotlightPanelClasses,
  spotlightRootClasses,
  spotlightShortcutClasses,
  spotlightTitleClasses,
  type SpotlightItem,
  type SpotlightItemFilter,
  type TigerLocale,
  type IconName,
  OVERLAY_Z_INDEX
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'
import { Icon } from './Icon'
import { useVueEscapeKey, useVueFocusTrap } from '../utils/overlay'
import { renderVueOverlayOutlet } from '../utils/overlay-outlet'

export type VueSpotlightProps = InstanceType<typeof Spotlight>['$props']
export type SpotlightProps = VueSpotlightProps

export const Spotlight = defineComponent({
  name: 'TigerSpotlight',
  inheritAttrs: false,
  props: {
    open: {
      type: Boolean as PropType<boolean | undefined>,
      default: undefined
    },
    defaultOpen: {
      type: Boolean,
      default: false
    },
    query: {
      type: String as PropType<string | undefined>,
      default: undefined
    },
    defaultQuery: {
      type: String,
      default: ''
    },
    items: {
      type: Array as PropType<SpotlightItem[]>,
      default: () => []
    },
    title: {
      type: String,
      default: undefined
    },
    placeholder: {
      type: String,
      default: undefined
    },
    emptyText: {
      type: String,
      default: undefined
    },
    locale: {
      type: Object as PropType<Partial<TigerLocale>>,
      default: undefined
    },
    inputAriaLabel: {
      type: String,
      default: undefined
    },
    listboxLabel: {
      type: String,
      default: undefined
    },
    closeOnSelect: {
      type: Boolean,
      default: true
    },
    mask: {
      type: Boolean,
      default: true
    },
    maskClosable: {
      type: Boolean,
      default: true
    },
    zIndex: {
      type: Number,
      default: OVERLAY_Z_INDEX.modal
    },
    className: {
      type: String,
      default: undefined
    },
    defaultActiveFirstItem: {
      type: Boolean,
      default: true
    },
    filterItem: {
      type: Function as PropType<SpotlightItemFilter>,
      default: undefined
    },
    limit: {
      type: Number,
      default: undefined
    },
    recentIds: { type: Array as PropType<Array<string | number>>, default: undefined },
    hotkey: {
      type: [Boolean, String] as PropType<boolean | string>,
      default: false
    },
    style: {
      type: Object as PropType<Record<string, unknown>>,
      default: undefined
    }
  },
  emits: ['update:open', 'open-change', 'update:query', 'query-change', 'select'],
  setup(props, { emit, attrs, slots, expose }) {
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getSpotlightLabels(mergedLocale.value))
    const emptyLabels = computed(() => getEmptyLabels(mergedLocale.value))
    const resolvedTitle = computed(() =>
      props.title === undefined ? labels.value.title : props.title
    )
    const placeholderText = computed(() => props.placeholder ?? labels.value.placeholder)
    const emptyMessage = computed(() => props.emptyText ?? emptyLabels.value.noResults)

    const uncontrolledOpen = ref(props.defaultOpen)
    const uncontrolledQuery = ref(props.defaultQuery)
    const activeIndex = ref(-1)
    const instanceId = useId()
    const dialogId = `tiger-spotlight-${instanceId}`
    const titleId = `${dialogId}-title`
    const listboxId = `${dialogId}-listbox`
    const overlayHostId = `${dialogId}-overlay-host`
    const rootRef = ref<HTMLElement | null>(null)
    const inputRef = ref<HTMLInputElement | null>(null)

    const resolvedOpen = computed(() => props.open ?? uncontrolledOpen.value)
    const resolvedQuery = computed(() => props.query ?? uncontrolledQuery.value)
    const isEmptyQuery = computed(() => !normalizeSpotlightText(resolvedQuery.value))
    const searchState = computed(() => {
      const items = props.items ?? []
      const searchItems = isEmptyQuery.value
        ? orderSpotlightWithRecent(items, props.recentIds)
        : items
      return getSpotlightSearchState(searchItems, resolvedQuery.value, {
        filterItem: props.filterItem,
        limit: props.limit
      })
    })
    const navigationResults = computed(() =>
      searchState.value.groups.flatMap((group) => group.items)
    )
    const activeResult = computed(() => navigationResults.value[activeIndex.value])
    const activeKey = computed(() => activeResult.value?.item.key)
    const activeOptionId = computed(() => {
      const result = activeResult.value
      return result ? getPickerOptionId(listboxId, result.flatIndex) : undefined
    })

    // Keep the hook stable while the active command and its position stay the same.
    const scrollActiveOption = computed(() => {
      if (
        activeKey.value === undefined ||
        activeIndex.value < 0 ||
        activeOptionId.value === undefined
      ) {
        return undefined
      }
      return (option: VNode, previous?: VNode | null) => {
        if (option.props?.onVnodeUpdated !== previous?.props?.onVnodeUpdated) {
          option.el?.scrollIntoView({ block: 'nearest' })
        }
      }
    })

    const setOpenValue = (nextOpen: boolean) => {
      if (props.open === undefined) uncontrolledOpen.value = nextOpen
      emit('update:open', nextOpen)
      emit('open-change', nextOpen)
    }

    const setQueryValue = (nextQuery: string) => {
      if (props.query === undefined) uncontrolledQuery.value = nextQuery
      emit('update:query', nextQuery)
      emit('query-change', nextQuery)
    }

    const closeSpotlight = () => setOpenValue(false)
    const openSpotlight = () => setOpenValue(true)
    const toggleSpotlight = () => setOpenValue(!resolvedOpen.value)

    expose({
      open: openSpotlight,
      close: closeSpotlight,
      toggle: toggleSpotlight
    })

    const selectItem = (item: SpotlightItem) => {
      if (item.disabled) return
      emit('select', item)
      if (props.closeOnSelect) closeSpotlight()
    }

    const updateActiveIndex = () => {
      activeIndex.value = resolvedOpen.value
        ? getInitialPickerActiveIndex(
            navigationResults.value,
            props.defaultActiveFirstItem,
            (result) => result.item.disabled === true
          )
        : -1
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      switch (event.key) {
        case 'ArrowDown':
        case 'ArrowUp':
        case 'Home':
        case 'End':
          event.preventDefault()
          activeIndex.value = getPickerNavigationIndex(
            navigationResults.value,
            activeIndex.value,
            event.key,
            (result) => result.item.disabled === true,
            { wrap: true }
          )
          break
        case 'Enter': {
          event.preventDefault()
          const result = activeResult.value
          if (result) selectItem(result.item)
          break
        }
        case 'Escape':
          event.preventDefault()
          closeSpotlight()
          break
      }
    }

    const handleMaskClick = (event: MouseEvent) => {
      if (shouldCloseOnMaskClick(event, props.maskClosable)) {
        closeSpotlight()
      }
    }

    useVueFocusTrap({
      enabled: resolvedOpen,
      containerRef: rootRef,
      inert: true,
      autoFocus: true,
      initialFocusRef: inputRef
    })
    let cleanupEscape: (() => void) | undefined

    const hotkeyOwner = {}
    let hotkeyClaimed = false
    let hotkeyMounted = false
    const syncHotkeyClaim = () => {
      if (!hotkeyMounted) return
      if (isSpotlightHotkeyEnabled(props.hotkey)) {
        if (!hotkeyClaimed && claimSpotlightHotkey(hotkeyOwner)) hotkeyClaimed = true
        return
      }
      if (!hotkeyClaimed) return
      releaseSpotlightHotkey(hotkeyOwner)
      hotkeyClaimed = false
    }
    const onDocumentKeyDown = (event: KeyboardEvent) => {
      if (hotkeyClaimed && isSpotlightToggleHotkey(event, props.hotkey)) {
        event.preventDefault()
        toggleSpotlight()
        return
      }
      if (!resolvedOpen.value) return
      const item = findSpotlightShortcutItem(
        event,
        searchState.value.flatResults.map((result) => result.item)
      )
      if (!item) return
      event.preventDefault()
      selectItem(item)
    }

    onMounted(() => {
      cleanupEscape = useVueEscapeKey({
        enabled: resolvedOpen,
        onEscape: closeSpotlight,
        layerRef: rootRef
      })
      hotkeyMounted = true
      syncHotkeyClaim()
      document.addEventListener('keydown', onDocumentKeyDown)
    })

    onBeforeUnmount(() => {
      cleanupEscape?.()
      document.removeEventListener('keydown', onDocumentKeyDown)
      hotkeyMounted = false
      if (hotkeyClaimed) {
        releaseSpotlightHotkey(hotkeyOwner)
        hotkeyClaimed = false
      }
    })

    watch(() => props.hotkey, syncHotkeyClaim)

    // Compare against the displayed order without evaluating search on unrelated updates.
    let renderedResults: typeof navigationResults.value = []
    watch(
      () => ({
        resetInputs: [
          resolvedOpen.value,
          resolvedQuery.value,
          props.items,
          props.filterItem,
          props.limit,
          props.defaultActiveFirstItem
        ],
        recentIds:
          resolvedOpen.value && isEmptyQuery.value ? (props.recentIds?.map(String) ?? []) : []
      }),
      ({ resetInputs, recentIds }, previous) => {
        if (
          !previous ||
          resetInputs.some((value, index) => !Object.is(value, previous.resetInputs[index]))
        ) {
          updateActiveIndex()
          return
        }
        if (
          recentIds.length === previous.recentIds.length &&
          recentIds.every((id, index) => id === previous.recentIds[index])
        ) {
          return
        }

        const results = navigationResults.value
        if (
          results.length !== renderedResults.length ||
          results.some(({ item }, index) => !Object.is(item.key, renderedResults[index]?.item.key))
        ) {
          updateActiveIndex()
        }
      },
      { immediate: true }
    )

    return () => {
      if (!resolvedOpen.value) {
        renderedResults = []
        return null
      }

      const state = searchState.value
      renderedResults = navigationResults.value
      const currentResult = activeResult.value
      const showTitle = Boolean(resolvedTitle.value)

      const renderOption = (result: (typeof navigationResults.value)[number]) => {
        const active = result === currentResult
        const scroll = active ? scrollActiveOption.value : undefined
        const shortcutLabel = getSpotlightShortcutLabel(result.item.shortcut)
        const iconKind = resolveSpotlightIconKind(result.item.icon)
        const iconNode = slots.icon
          ? slots.icon({ item: result.item })
          : iconKind === 'none'
            ? undefined
            : iconKind === 'name'
              ? h(Icon, { name: result.item.icon as IconName })
              : (result.item.icon as VNodeChild | undefined)

        return h(
          'div',
          {
            key: String(result.item.key),
            id: getPickerOptionId(listboxId, result.flatIndex),
            onVnodeMounted: scroll,
            onVnodeUpdated: scroll,
            ...getPickerOptionAria({
              selected: active,
              disabled: result.item.disabled
            }),
            class: getSpotlightOptionClasses(active, result.item.disabled === true),
            onMouseenter: () => {
              if (result.item.disabled) return
              activeIndex.value = navigationResults.value.indexOf(result)
            },
            onMousedown: (event: MouseEvent) => event.preventDefault(),
            onClick: () => selectItem(result.item)
          },
          [
            iconNode != null ? h('span', { class: 'shrink-0' }, iconNode) : null,
            h('span', { class: 'min-w-0 flex-1' }, [
              h('span', { class: 'block truncate text-sm font-medium' }, result.item.label),
              result.item.description
                ? h('span', { class: spotlightItemDescriptionClasses }, result.item.description)
                : null
            ]),
            shortcutLabel ? h('kbd', { class: spotlightShortcutClasses }, shortcutLabel) : null
          ]
        )
      }

      const content = h(
        'div',
        {
          ref: rootRef,
          class: spotlightRootClasses,
          style: { zIndex: props.zIndex },
          'data-tiger-spotlight-root': '',
          'data-tiger-overlay-layer': ''
        },
        [
          props.mask
            ? h('div', {
                class: spotlightMaskClasses,
                'aria-hidden': 'true',
                onClick: handleMaskClick
              })
            : null,
          h(
            'div',
            {
              ...attrs,
              id: dialogId,
              role: 'dialog',
              'aria-modal': 'true',
              'aria-labelledby': showTitle ? titleId : undefined,
              'aria-label': showTitle ? undefined : labels.value.title,
              'aria-owns': overlayHostId,
              tabindex: -1,
              class: classNames(
                spotlightPanelClasses,
                props.className,
                coerceClassValue(attrs.class)
              ),
              ...styleProp(
                mergeStyleValues(
                  props.style,
                  attrs.style as Record<string, unknown> | string | undefined
                )
              )
            },
            [
              h('div', { class: spotlightHeaderClasses }, [
                showTitle
                  ? h('div', { id: titleId, class: spotlightTitleClasses }, resolvedTitle.value)
                  : null,
                h('input', {
                  ref: inputRef,
                  value: resolvedQuery.value,
                  type: 'search',
                  class: spotlightInputClasses,
                  placeholder: placeholderText.value,
                  'aria-label': props.inputAriaLabel ?? placeholderText.value,
                  autocomplete: 'off',
                  ...getPickerComboboxAria({
                    expanded: true,
                    listboxId,
                    activeOptionId: activeOptionId.value,
                    autocomplete: 'list'
                  }),
                  onInput: (event: Event) =>
                    setQueryValue((event.target as HTMLInputElement).value),
                  onKeydown: handleKeyDown
                })
              ]),
              h(
                'div',
                {
                  ...getPickerListboxAria({ id: listboxId, label: props.listboxLabel }),
                  class: spotlightListClasses
                },
                state.groups.flatMap((group, groupIndex) => {
                  const options = group.items.map(renderOption)
                  if (!group.label) return options
                  return [
                    h(
                      'div',
                      {
                        key: group.label ?? `group-${groupIndex}`,
                        class: spotlightGroupClasses,
                        role: 'group',
                        'aria-label': group.label
                      },
                      [
                        h(
                          'div',
                          { class: spotlightGroupLabelClasses, 'aria-hidden': 'true' },
                          group.label
                        ),
                        ...options
                      ]
                    )
                  ]
                })
              ),
              navigationResults.value.length === 0
                ? h(
                    'div',
                    { class: spotlightEmptyClasses, role: 'status', 'aria-live': 'polite' },
                    emptyMessage.value
                  )
                : null
            ]
          ),
          h('div', { id: overlayHostId, class: 'contents', 'data-tiger-overlay-host': '' })
        ]
      )

      return renderVueOverlayOutlet(dialogId, content)
    }
  }
})

export default Spotlight
