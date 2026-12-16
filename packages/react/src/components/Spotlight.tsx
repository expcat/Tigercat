import React, {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState
} from 'react'
import {
  classNames,
  findSpotlightShortcutItem,
  getEmptyLabels,
  getInitialPickerActiveIndex,
  getPickerComboboxAria,
  getPickerListboxAria,
  getPickerNavigationIndex,
  getPickerOptionAria,
  getPickerOptionId,
  claimSpotlightHotkey,
  getSpotlightLabels,
  getSpotlightOptionClasses,
  getSpotlightSearchState,
  normalizeSpotlightText,
  orderSpotlightWithRecent,
  getSpotlightShortcutLabel,
  getIconDefinition,
  isSpotlightHotkeyEnabled,
  isSpotlightToggleHotkey,
  releaseSpotlightHotkey,
  resolveSpotlightIconKind,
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
  OVERLAY_Z_INDEX,
  type SpotlightHandle,
  type SpotlightItem,
  type SpotlightProps as CoreSpotlightProps
} from '@expcat/tigercat-core'
import { useEscapeKey, useFocusTrap } from '../utils/overlay'
import { OverlayPortal } from '../utils/overlay-outlet'
import { useTigerConfig } from './tiger-config'
import { useControlledState } from '../hooks/useControlledState'
import { Icon } from './Icon'

export interface SpotlightProps
  extends
    CoreSpotlightProps,
    Omit<React.HTMLAttributes<HTMLDivElement>, 'children' | 'onSelect' | 'title'> {
  onOpenChange?: (open: boolean) => void
  onQueryChange?: (query: string) => void
  onSelect?: (item: SpotlightItem) => void
  icon?: (item: SpotlightItem) => React.ReactNode
}

const EMPTY_ITEMS: SpotlightItem[] = []

function getRenderableIcon(icon: unknown): React.ReactNode | null {
  const kind = resolveSpotlightIconKind(icon)
  if (kind === 'none') return null
  if (kind === 'name' && typeof icon === 'string') {
    const definition = getIconDefinition(icon)
    return definition ? <Icon icon={definition} /> : null
  }
  return icon as React.ReactNode
}

export const Spotlight = forwardRef<SpotlightHandle, SpotlightProps>(function Spotlight(
  {
    open,
    defaultOpen = false,
    query,
    defaultQuery = '',
    items = EMPTY_ITEMS,
    title,
    placeholder,
    emptyText,
    locale,
    inputAriaLabel,
    listboxLabel,
    closeOnSelect = true,
    mask = true,
    maskClosable = true,
    zIndex = OVERLAY_Z_INDEX.modal,
    className,
    defaultActiveFirstItem = true,
    filterItem,
    limit,
    recentIds,
    hotkey = false,
    onOpenChange,
    onQueryChange,
    onSelect,
    icon,
    style,
    ...rest
  },
  ref
) {
  const config = useTigerConfig()
  const mergedLocale = useMemo(
    () => mergeTigerLocale(config.locale, locale),
    [config.locale, locale]
  )
  const labels = getSpotlightLabels(mergedLocale)
  const emptyLabels = getEmptyLabels(mergedLocale)
  const resolvedTitle = title === undefined ? labels.title : title
  const placeholderText = placeholder ?? labels.placeholder
  const emptyMessage = emptyText ?? emptyLabels.noResults

  const [resolvedOpen, setOpenValue] = useControlledState<boolean>({
    value: open,
    defaultValue: defaultOpen ?? false,
    onChange: onOpenChange
  })
  const [resolvedQuery, setQueryValue] = useControlledState<string>({
    value: query,
    defaultValue: defaultQuery ?? '',
    onChange: onQueryChange
  })
  const reactId = useId()
  const dialogId = `tiger-spotlight-${reactId}`
  const titleId = `${dialogId}-title`
  const listboxId = `${dialogId}-listbox`
  const overlayHostId = `${dialogId}-overlay-host`

  const rootRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)

  const isEmptyQuery = !normalizeSpotlightText(resolvedQuery)
  const searchRecentIds = isEmptyQuery ? recentIds : undefined
  const searchState = useMemo(() => {
    const searchItems = isEmptyQuery ? orderSpotlightWithRecent(items, searchRecentIds) : items
    return getSpotlightSearchState(searchItems, resolvedQuery, { filterItem, limit })
  }, [items, isEmptyQuery, searchRecentIds, resolvedQuery, filterItem, limit])
  const navigationResults = useMemo(
    () => searchState.groups.flatMap((group) => group.items),
    [searchState]
  )
  const [activeIndex, setActiveIndex] = useState(() =>
    getInitialPickerActiveIndex(
      navigationResults,
      resolvedOpen && defaultActiveFirstItem,
      (result) => result.item.disabled === true
    )
  )
  const [activeInputs, setActiveInputs] = useState({
    open: resolvedOpen,
    searchState,
    defaultActiveFirstItem
  })
  if (
    activeInputs.open !== resolvedOpen ||
    activeInputs.searchState !== searchState ||
    activeInputs.defaultActiveFirstItem !== defaultActiveFirstItem
  ) {
    setActiveInputs({ open: resolvedOpen, searchState, defaultActiveFirstItem })
    setActiveIndex(
      getInitialPickerActiveIndex(
        navigationResults,
        resolvedOpen && defaultActiveFirstItem,
        (result) => result.item.disabled === true
      )
    )
  }
  const activeResult = navigationResults[activeIndex]
  const activeKey = activeResult?.item.key
  const activeOptionId = activeResult
    ? getPickerOptionId(listboxId, activeResult.flatIndex)
    : undefined

  const closeSpotlight = useCallback(() => {
    setOpenValue(false)
  }, [setOpenValue])

  const openSpotlight = useCallback(() => {
    setOpenValue(true)
  }, [setOpenValue])

  const toggleSpotlight = useCallback(() => {
    setOpenValue((current) => !current)
  }, [setOpenValue])

  useImperativeHandle(
    ref,
    () => ({
      open: openSpotlight,
      close: closeSpotlight,
      toggle: toggleSpotlight
    }),
    [closeSpotlight, openSpotlight, toggleSpotlight]
  )

  useEscapeKey({ enabled: resolvedOpen, onEscape: closeSpotlight, layerRef: rootRef })
  useFocusTrap({
    enabled: resolvedOpen,
    containerRef: rootRef,
    inert: true,
    autoFocus: true,
    initialFocusRef: inputRef
  })

  const hotkeyOwnerRef = useRef<object>({})
  useEffect(() => {
    if (!isSpotlightHotkeyEnabled(hotkey)) return
    const owner = hotkeyOwnerRef.current
    if (!claimSpotlightHotkey(owner)) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isSpotlightToggleHotkey(event, hotkey)) return
      event.preventDefault()
      toggleSpotlight()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      releaseSpotlightHotkey(owner)
    }
  }, [hotkey, toggleSpotlight])

  // The ref handles outlet mounts and changes to the active command or its position.
  const scrollActiveOption = useMemo(() => {
    if (activeKey === undefined || activeIndex < 0 || activeOptionId === undefined) return undefined
    return (option: HTMLDivElement | null) => option?.scrollIntoView({ block: 'nearest' })
  }, [activeKey, activeIndex, activeOptionId])

  const selectItem = useCallback(
    (item: SpotlightItem) => {
      if (item.disabled) return
      onSelect?.(item)
      if (closeOnSelect) closeSpotlight()
    },
    [closeOnSelect, closeSpotlight, onSelect]
  )

  useEffect(() => {
    if (!resolvedOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      const item = findSpotlightShortcutItem(
        event,
        searchState.flatResults.map((result) => result.item)
      )
      if (!item) return
      event.preventDefault()
      selectItem(item)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [resolvedOpen, searchState.flatResults, selectItem])

  const handleMaskClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (shouldCloseOnMaskClick(event, maskClosable)) {
        closeSpotlight()
      }
    },
    [closeSpotlight, maskClosable]
  )

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
      case 'Home':
      case 'End':
        event.preventDefault()
        setActiveIndex((current) =>
          getPickerNavigationIndex(
            navigationResults,
            current,
            event.key,
            (result) => result.item.disabled === true,
            { wrap: true }
          )
        )
        break
      case 'Enter': {
        event.preventDefault()
        if (activeResult) selectItem(activeResult.item)
        break
      }
      case 'Escape':
        event.preventDefault()
        closeSpotlight()
        break
    }
  }

  if (!resolvedOpen) return null

  const showTitle = Boolean(resolvedTitle)

  const renderOption = (result: (typeof navigationResults)[number]) => {
    const active = result === activeResult
    const shortcutLabel = getSpotlightShortcutLabel(result.item.shortcut)
    const iconNode = icon?.(result.item) ?? getRenderableIcon(result.item.icon)

    return (
      <div
        key={String(result.item.key)}
        ref={active ? scrollActiveOption : undefined}
        id={getPickerOptionId(listboxId, result.flatIndex)}
        {...getPickerOptionAria({ selected: active, disabled: result.item.disabled })}
        className={getSpotlightOptionClasses(active, result.item.disabled === true)}
        onMouseEnter={() => {
          if (result.item.disabled) return
          setActiveIndex(navigationResults.indexOf(result))
        }}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => selectItem(result.item)}>
        {iconNode && <span className="shrink-0">{iconNode}</span>}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{result.item.label}</span>
          {result.item.description && (
            <span className={spotlightItemDescriptionClasses}>{result.item.description}</span>
          )}
        </span>
        {shortcutLabel && <kbd className={spotlightShortcutClasses}>{shortcutLabel}</kbd>}
      </div>
    )
  }

  const content = (
    <div
      ref={rootRef}
      className={spotlightRootClasses}
      style={{ zIndex }}
      data-tiger-spotlight-root=""
      data-tiger-overlay-layer="">
      {mask && (
        <div className={spotlightMaskClasses} aria-hidden="true" onClick={handleMaskClick} />
      )}
      <div
        {...rest}
        id={dialogId}
        role="dialog"
        aria-modal="true"
        aria-labelledby={showTitle ? titleId : undefined}
        aria-label={showTitle ? undefined : labels.title}
        aria-owns={overlayHostId}
        tabIndex={-1}
        className={classNames(spotlightPanelClasses, className)}
        style={style}>
        <div className={spotlightHeaderClasses}>
          {showTitle && (
            <div id={titleId} className={spotlightTitleClasses}>
              {resolvedTitle}
            </div>
          )}
          <input
            ref={inputRef}
            value={resolvedQuery}
            type="search"
            className={spotlightInputClasses}
            placeholder={placeholderText}
            aria-label={inputAriaLabel ?? placeholderText}
            autoComplete="off"
            {...getPickerComboboxAria({
              expanded: true,
              listboxId,
              activeOptionId,
              autocomplete: 'list'
            })}
            onChange={(event) => setQueryValue((event.target as HTMLInputElement).value)}
            onKeyDown={handleKeyDown}
          />
        </div>

        <div
          ref={listRef}
          {...getPickerListboxAria({ id: listboxId, label: listboxLabel })}
          className={spotlightListClasses}>
          {searchState.groups.map((group, groupIndex) =>
            group.label ? (
              <div
                key={group.label}
                className={spotlightGroupClasses}
                role="group"
                aria-label={group.label}>
                <div className={spotlightGroupLabelClasses} aria-hidden="true">
                  {group.label}
                </div>
                {group.items.map(renderOption)}
              </div>
            ) : (
              <React.Fragment key={group.label ?? `group-${groupIndex}`}>
                {group.items.map(renderOption)}
              </React.Fragment>
            )
          )}
        </div>
        {navigationResults.length === 0 ? (
          <div className={spotlightEmptyClasses} role="status" aria-live="polite">
            {emptyMessage}
          </div>
        ) : null}
      </div>
      <div id={overlayHostId} className="contents" data-tiger-overlay-host="" />
    </div>
  )

  return <OverlayPortal>{content}</OverlayPortal>
})

export default Spotlight
