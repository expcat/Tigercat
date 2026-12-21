import React, {
  createContext,
  useContext,
  useState,
  useMemo,
  useCallback,
  useId,
  useRef,
  useLayoutEffect,
  useEffect,
  ReactElement
} from 'react'
import {
  classNames,
  getTabsContainerClasses,
  getTabItemClasses,
  getTabNavClasses,
  getTabNavListClasses,
  getTabPaneClasses,
  getTabIndicatorClasses,
  getTabIndicatorStyleFromBox,
  getTabContentClasses,
  getTabAddButtonClasses,
  tabCloseButtonClasses,
  getGestureTouchPoint,
  resolveSwipeGesture,
  isKeyActive,
  getNextActiveKey,
  getAdjacentEnabledKey,
  getTabKeyboardDelta,
  getTabSwipeDelta,
  isSwipeBlockedByNestedScroll,
  isHTMLElement,
  measureTabIndicatorBox,
  formatTabKey,
  parseTabKey,
  resolveDisplayedActiveKey,
  resolveTabListOverflow,
  tabActivationSelectsOnArrow,
  isTabPaneType,
  isTabPaneChildProps,
  readTabPaneKey,
  mergeTigerLocale,
  getTabsLabels,
  getLocaleDirection,
  type TabActivation,
  type TabRecord,
  type TigerLocale,
  type TigerLocaleTabs,
  type TabType,
  type TabSize,
  type TabPosition
} from '@expcat/tigercat-core'
import { closeIconPathD, closeIconViewBox } from '@expcat/tigercat-core/icons/common'
import { useTigerConfig } from './tiger-config'
import { Dropdown } from './Dropdown'

export interface TabsContextValue {
  activeKey: string | number | undefined
  type: TabType
  size: TabSize
  tabPosition: TabPosition
  closable: boolean
  destroyInactiveTabPane: boolean
  lazy: boolean
  swipeable: boolean
  activation: TabActivation
  overflowKeys: Array<string | number>
  idBase: string
  labels: Required<TigerLocaleTabs>
  handleTabClick: (key: string | number, options?: { focus?: boolean }) => void
  handleTabClose: (key: string | number, event: React.SyntheticEvent) => void
  focusTab: (key: string | number) => void
}

const TabsContext = createContext<TabsContextValue | null>(null)

export function useTabsContext(): TabsContextValue | null {
  return useContext(TabsContext)
}

export interface TabPaneProps extends React.HTMLAttributes<HTMLDivElement> {
  tabKey: string | number
  label: React.ReactNode
  disabled?: boolean
  closable?: boolean
  icon?: React.ReactNode
  className?: string
  children?: React.ReactNode
  style?: React.CSSProperties
  /** @internal */
  renderMode?: 'tab' | 'pane'
  /** @internal */
  tabId?: string
  /** @internal */
  panelId?: string
}

function isTabPaneElement(child: React.ReactNode): child is ReactElement<TabPaneProps> {
  if (!React.isValidElement<TabPaneProps>(child)) return false
  return (
    isTabPaneType(child.type, TabPane) ||
    isTabPaneChildProps(child.props as unknown as Record<string, unknown>)
  )
}

export const TabPane: React.FC<TabPaneProps> = ({
  tabKey,
  label,
  disabled = false,
  closable,
  icon,
  className,
  style,
  children,
  renderMode = 'pane',
  tabId,
  panelId,
  ...rest
}) => {
  const tabsContext = useTabsContext()

  if (!tabsContext) {
    throw new Error('TabPane must be used within a Tabs component')
  }

  const isActive = isKeyActive(tabKey, tabsContext.activeKey)
  const hasBeenActivatedRef = useRef(isActive)
  if (isActive) hasBeenActivatedRef.current = true

  const isClosable =
    closable !== undefined ? closable : tabsContext.closable && tabsContext.type === 'editable-card'

  const tabItemClasses = getTabItemClasses(
    isActive,
    disabled,
    tabsContext.type,
    tabsContext.size,
    tabsContext.tabPosition
  )
  const tabPaneClasses = classNames(getTabPaneClasses(isActive), className)

  const handleClick = () => {
    if (!disabled) tabsContext.handleTabClick(tabKey)
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (disabled) return

    if (isClosable && (event.key === 'Backspace' || event.key === 'Delete')) {
      event.preventDefault()
      tabsContext.handleTabClose(tabKey, event)
      return
    }

    const tabList = (event.currentTarget as HTMLElement).closest('[role="tablist"]')
    const dir =
      isHTMLElement(tabList) && getComputedStyle(tabList).direction === 'rtl' ? 'rtl' : 'ltr'
    const delta = getTabKeyboardDelta(event.key, tabsContext.tabPosition, dir)

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      tabsContext.handleTabClick(tabKey)
      return
    }

    if (delta == null) return
    // Ctrl, Alt and Meta combos are browser or OS shortcuts, not tab navigation.
    if (event.ctrlKey || event.altKey || event.metaKey) return
    event.preventDefault()

    const tabButtons = Array.from(
      tabList?.querySelectorAll<HTMLElement>('[role="tab"]') ?? []
    ).filter((button) => !button.hasAttribute('hidden'))
    const records: TabRecord[] = tabButtons.map((button) => ({
      key: parseTabKey(button.getAttribute('data-tiger-tab-key')) ?? button.id,
      disabled: button.getAttribute('aria-disabled') === 'true'
    }))

    const enabled = records.filter((tab) => !tab.disabled)
    if (enabled.length === 0) return

    const nextKey =
      delta === 'home'
        ? enabled[0].key
        : delta === 'end'
          ? enabled[enabled.length - 1].key
          : getAdjacentEnabledKey(records, tabKey, delta)
    if (nextKey === undefined) return

    if (tabActivationSelectsOnArrow(tabsContext.activation)) {
      tabsContext.handleTabClick(nextKey, { focus: true })
      return
    }
    tabsContext.focusTab(nextKey)
  }

  const handleClose = (event: React.MouseEvent) => {
    event.stopPropagation()
    if (!disabled) tabsContext.handleTabClose(tabKey, event)
  }

  const panelMounted = tabsContext.lazy
    ? hasBeenActivatedRef.current && (isActive || !tabsContext.destroyInactiveTabPane)
    : isActive || !tabsContext.destroyInactiveTabPane

  if (renderMode === 'tab') {
    return (
      <div
        className={tabItemClasses}
        role="tab"
        id={tabId}
        aria-controls={panelMounted ? panelId : undefined}
        aria-selected={isActive}
        aria-disabled={disabled || undefined}
        aria-labelledby={`${tabId}-label`}
        tabIndex={disabled ? -1 : isActive ? 0 : -1}
        hidden={tabsContext.overflowKeys.some((key) => isKeyActive(key, tabKey)) || undefined}
        data-tiger-tabs-id={tabsContext.idBase}
        data-tiger-tab-key={formatTabKey(tabKey)}
        onClick={handleClick}
        onKeyDown={handleKeyDown}>
        {icon != null && <span className="flex items-center">{icon}</span>}
        <span id={`${tabId}-label`}>{label}</span>
        {isClosable && (
          <span className={tabCloseButtonClasses} aria-hidden="true" onClick={handleClose}>
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox={closeIconViewBox}
              aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d={closeIconPathD}
              />
            </svg>
          </span>
        )}
      </div>
    )
  }

  if (!panelMounted) return null

  return (
    <div
      {...rest}
      className={tabPaneClasses}
      style={style}
      role="tabpanel"
      id={panelId}
      aria-labelledby={tabId}
      aria-hidden={!isActive}
      inert={!isActive ? true : undefined}>
      {children}
    </div>
  )
}

TabPane.displayName = 'TabPane'

export interface TabsProps {
  activeKey?: string | number
  defaultActiveKey?: string | number
  type?: TabType
  tabPosition?: TabPosition
  size?: TabSize
  closable?: boolean
  centered?: boolean
  destroyInactiveTabPane?: boolean
  lazy?: boolean
  swipeable?: boolean
  activation?: TabActivation
  className?: string
  id?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  onChange?: (key: string | number) => void
  onTabClick?: (key: string | number) => void
  onEdit?: (info: { targetKey?: string | number; action: 'add' | 'remove' }) => void
  children?: React.ReactNode
  style?: React.CSSProperties
  locale?: Partial<TigerLocale>
  labels?: Partial<TigerLocaleTabs>
}

export const Tabs: React.FC<TabsProps> = ({
  activeKey: controlledActiveKey,
  defaultActiveKey,
  type = 'line',
  tabPosition = 'top',
  size = 'md',
  closable = false,
  centered = false,
  destroyInactiveTabPane = false,
  lazy = false,
  swipeable = false,
  activation = 'automatic',
  className,
  id,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
  style,
  locale,
  labels: labelsOverride,
  onChange,
  onTabClick,
  onEdit,
  children
}) => {
  const config = useTigerConfig()
  const reactId = useId()
  const idBase = useMemo(() => `tiger-tabs-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`, [reactId])
  const mergedLocale = useMemo(
    () => mergeTigerLocale(config.locale, locale),
    [config.locale, locale]
  )
  const labels = useMemo(
    () => getTabsLabels(mergedLocale, labelsOverride),
    [mergedLocale, labelsOverride]
  )
  const dir = getLocaleDirection(mergedLocale)

  const [internalActiveKey, setInternalActiveKey] = useState<string | number | undefined>(
    defaultActiveKey
  )
  const swipeStartRef = useRef<ReturnType<typeof getGestureTouchPoint> | null>(null)
  const tabListRef = useRef<HTMLDivElement>(null)
  const indicatorRef = useRef<HTMLDivElement>(null)
  const tabSizeCache = useRef(new Map<string, { inline: number; block: number }>())
  const [overflowKeys, setOverflowKeys] = useState<Array<string | number>>([])

  const containerClasses = classNames(getTabsContainerClasses(tabPosition), className)
  const tabNavClasses = getTabNavClasses(tabPosition, type)
  const tabNavListClasses = getTabNavListClasses(tabPosition, centered, type)

  const { tabItems, tabPanes, tabRecords, recordByKey } = useMemo(() => {
    const items: ReactElement[] = []
    const panes: ReactElement[] = []
    const records: TabRecord[] = []
    const recordByKey = new Map<string, TabRecord>()

    React.Children.forEach(children, (child) => {
      if (!isTabPaneElement(child)) return
      const key = readTabPaneKey(child.props as unknown as Record<string, unknown>)
      if (key === undefined) return
      const record: TabRecord = {
        key,
        disabled: Boolean(child.props.disabled),
        closable:
          child.props.closable !== undefined
            ? child.props.closable
            : closable && type === 'editable-card',
        label: typeof child.props.label === 'string' ? child.props.label : undefined
      }
      records.push(record)
      recordByKey.set(formatTabKey(key), record)
      const tabId = `${idBase}-tab-${formatTabKey(key)}`
      const panelId = `${idBase}-panel-${formatTabKey(key)}`
      items.push(
        React.cloneElement(child, {
          key: `tab-${formatTabKey(key)}`,
          renderMode: 'tab',
          tabId,
          panelId
        })
      )
      panes.push(
        React.cloneElement(child, {
          key: `pane-${formatTabKey(key)}`,
          renderMode: 'pane',
          tabId,
          panelId
        })
      )
    })

    return { tabItems: items, tabPanes: panes, tabRecords: records, recordByKey }
  }, [children, idBase, closable, type])

  const requestedKey = controlledActiveKey !== undefined ? controlledActiveKey : internalActiveKey
  const activeKey = resolveDisplayedActiveKey(requestedKey, tabRecords, {
    controlled: controlledActiveKey !== undefined
  })

  const updateIndicator = useCallback(() => {
    const ink = indicatorRef.current
    const list = tabListRef.current
    if (!ink) return
    if (!list || type !== 'line') {
      ink.style.opacity = '0'
      return
    }
    const tab = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
    const computedDir = getComputedStyle(list).direction === 'rtl' ? 'rtl' : 'ltr'
    const box = measureTabIndicatorBox(list, tab, tabPosition, computedDir)
    const style = getTabIndicatorStyleFromBox(box, tabPosition)
    ink.style.width = style.width ?? ''
    ink.style.height = style.height ?? ''
    ink.style.insetInlineStart = style.insetInlineStart ?? ''
    ink.style.insetBlockStart = style.insetBlockStart ?? ''
    ink.style.opacity = style.opacity
  }, [tabPosition, type])

  useLayoutEffect(() => {
    updateIndicator()
  }, [updateIndicator, activeKey, tabRecords])

  const measureOverflow = useCallback(() => {
    const list = tabListRef.current
    if (!list) return
    const buttons = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'))
    const keys = buttons.map(
      (button) => button.getAttribute('data-tiger-tab-key') ?? formatTabKey(button.id)
    )
    const inlineSizes: number[] = []
    const blockSizes: number[] = []
    buttons.forEach((button, index) => {
      const rect = button.getBoundingClientRect()
      const cacheKey = keys[index]
      if (rect.width > 0 && rect.height > 0) {
        tabSizeCache.current.set(cacheKey, { inline: rect.width, block: rect.height })
      }
      const cached = tabSizeCache.current.get(cacheKey)
      inlineSizes.push(cached?.inline ?? rect.width)
      blockSizes.push(cached?.block ?? rect.height)
    })
    const vertical = tabPosition === 'left' || tabPosition === 'right'
    const listStyle = getComputedStyle(list)
    const gapRaw = vertical ? listStyle.rowGap : listStyle.columnGap
    const gapValue = Number.parseFloat(gapRaw)
    const portWidth = list.clientWidth
    const portHeight = list.clientHeight
    let candidateWidth = portWidth
    let candidateHeight = portHeight
    const nav = list.parentElement
    let more = nav?.querySelector<HTMLElement>('[data-tiger-tabs-more]') ?? null
    while (more && more.parentElement !== nav) more = more.parentElement
    if (more && nav) {
      const navStyle = getComputedStyle(nav)
      const navGap = Number.parseFloat(vertical ? navStyle.rowGap : navStyle.columnGap)
      const spacing = Number.isFinite(navGap) ? navGap : 0
      let permanentSize = 0
      let permanentCount = 0
      Array.from(nav.children).forEach((child) => {
        if (child === list || child === more || child.classList.contains('sr-only')) return
        const style = getComputedStyle(child)
        if (
          style.display === 'none' ||
          style.position === 'absolute' ||
          style.position === 'fixed'
        ) {
          return
        }
        const rect = child.getBoundingClientRect()
        permanentSize += vertical ? rect.height : rect.width
        permanentCount += 1
      })
      if (vertical) {
        candidateHeight = Math.max(0, nav.clientHeight - permanentSize - permanentCount * spacing)
      } else {
        candidateWidth = Math.max(0, nav.clientWidth - permanentSize - permanentCount * spacing)
      }
    }
    const measurement = {
      position: tabPosition,
      keys,
      inlineSizes,
      blockSizes,
      clientWidth: candidateWidth,
      clientHeight: candidateHeight,
      activeKey: activeKey === undefined ? undefined : formatTabKey(activeKey),
      gap: Number.isFinite(gapValue) ? gapValue : 0
    }
    let split = resolveTabListOverflow(measurement)
    // More sits outside the port. Only the all-fit check uses its restored capacity.
    if (more && split.overflow.length > 0) {
      split = resolveTabListOverflow({
        ...measurement,
        clientWidth: portWidth,
        clientHeight: portHeight
      })
    }
    const overflow = split.overflow.map((key) => parseTabKey(key) ?? key)
    setOverflowKeys((previous) => {
      if (
        previous.length === split.overflow.length &&
        previous.every((key, index) => formatTabKey(key) === split.overflow[index])
      ) {
        return previous
      }
      return overflow
    })
  }, [activeKey, tabPosition])

  useLayoutEffect(() => {
    measureOverflow()
  }, [measureOverflow, tabItems])

  useEffect(() => {
    const list = tabListRef.current
    if (!list || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      updateIndicator()
      measureOverflow()
    })
    observer.observe(list)
    if (list.parentElement) observer.observe(list.parentElement)
    Array.from(list.querySelectorAll('[role="tab"]')).forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [measureOverflow, updateIndicator, tabItems])

  const pendingFocusKey = useRef<string | number | null>(null)
  const focusTab = useCallback(
    (key: string | number) => {
      const id = `${idBase}-tab-${formatTabKey(key)}`
      tabListRef.current?.querySelector<HTMLElement>(`#${CSS.escape(id)}`)?.focus()
    },
    [idBase]
  )

  const handleTabClick = useCallback(
    (key: string | number, options?: { focus?: boolean }) => {
      onTabClick?.(key)
      if (options?.focus) pendingFocusKey.current = key
      if (isKeyActive(key, activeKey)) return
      if (controlledActiveKey === undefined) setInternalActiveKey(key)
      onChange?.(key)
    },
    [activeKey, controlledActiveKey, onChange, onTabClick]
  )

  useLayoutEffect(() => {
    const pending = pendingFocusKey.current
    if (pending == null || !isKeyActive(pending, activeKey)) {
      if (pending != null && !isKeyActive(pending, activeKey)) pendingFocusKey.current = null
      return
    }
    const list = tabListRef.current
    const id = `${idBase}-tab-${formatTabKey(pending)}`
    const tab = list?.querySelector<HTMLElement>(`#${CSS.escape(id)}`)
    if (tab?.hidden) return
    pendingFocusKey.current = null
    if (!tab) return
    const doc = tab.ownerDocument
    if (doc.activeElement !== doc.body && !list?.parentElement?.contains(doc.activeElement)) {
      return
    }
    tab.focus()
  }, [activeKey, idBase, overflowKeys])

  const handleTabClose = useCallback(
    (key: string | number, event: React.SyntheticEvent) => {
      event.stopPropagation()
      if (isKeyActive(key, activeKey)) {
        const next = getNextActiveKey(key, activeKey, tabRecords)
        if (next !== undefined) {
          pendingFocusKey.current = next
          if (controlledActiveKey === undefined) setInternalActiveKey(next)
          onChange?.(next)
        }
      }
      onEdit?.({ targetKey: key, action: 'remove' })
    },
    [onEdit, onChange, controlledActiveKey, activeKey, tabRecords]
  )

  const handleTabAdd = useCallback(() => {
    onEdit?.({ targetKey: undefined, action: 'add' })
  }, [onEdit])

  const handleContentTouchStart = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      if (!swipeable || event.touches.length !== 1) return
      if (tabPosition === 'left' || tabPosition === 'right') {
        swipeStartRef.current = getGestureTouchPoint(event.touches, event.timeStamp)
        return
      }
      swipeStartRef.current = getGestureTouchPoint(event.touches, event.timeStamp)
    },
    [swipeable, tabPosition]
  )

  const handleContentTouchEnd = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      if (!swipeable || !swipeStartRef.current || event.changedTouches.length !== 1) return
      const axis = tabPosition === 'left' || tabPosition === 'right' ? 'y' : 'x'
      if (isSwipeBlockedByNestedScroll(event.target, event.currentTarget, axis)) {
        swipeStartRef.current = null
        return
      }
      const endPoint = getGestureTouchPoint(event.changedTouches, event.timeStamp)
      const swipe = resolveSwipeGesture(swipeStartRef.current, endPoint, {
        minDistance: 48,
        maxCrossAxisRatio: 0.75
      })
      swipeStartRef.current = null
      if (!swipe) return
      const computedDir =
        tabListRef.current && getComputedStyle(tabListRef.current).direction === 'rtl' ? 'rtl' : dir
      const delta = getTabSwipeDelta(swipe.direction, tabPosition, computedDir)
      if (delta == null) return
      const nextKey = getAdjacentEnabledKey(tabRecords, activeKey, delta)
      if (nextKey !== undefined) handleTabClick(nextKey)
    },
    [activeKey, dir, handleTabClick, swipeable, tabPosition, tabRecords]
  )

  const contextValue = useMemo<TabsContextValue>(
    () => ({
      activeKey,
      type,
      size,
      tabPosition,
      closable,
      destroyInactiveTabPane,
      lazy,
      swipeable,
      activation,
      overflowKeys,
      focusTab,
      idBase,
      labels,
      handleTabClick,
      handleTabClose
    }),
    [
      activeKey,
      type,
      size,
      tabPosition,
      closable,
      destroyInactiveTabPane,
      lazy,
      swipeable,
      activation,
      overflowKeys,
      focusTab,
      idBase,
      labels,
      handleTabClick,
      handleTabClose
    ]
  )

  const tabNavContent = (
    <div className={tabNavClasses}>
      <div
        ref={tabListRef}
        className={tabNavListClasses}
        role="tablist"
        dir={dir}
        id={id}
        aria-label={ariaLabel ?? (ariaLabelledby ? undefined : labels.tablistAriaLabel)}
        aria-labelledby={ariaLabelledby}
        aria-orientation={
          tabPosition === 'left' || tabPosition === 'right' ? 'vertical' : 'horizontal'
        }>
        {type === 'line' && (
          <div
            ref={indicatorRef}
            data-tiger-tabs-indicator="true"
            aria-hidden="true"
            className={getTabIndicatorClasses(type, tabPosition)}
          />
        )}
        {tabItems}
      </div>
      {overflowKeys.length > 0 ? (
        <Dropdown
          items={overflowKeys.map((key) => {
            const tab = recordByKey.get(formatTabKey(key))
            return { key, label: tab?.label ?? String(key), disabled: tab?.disabled }
          })}
          onItemSelect={(item) => handleTabClick(item.key, { focus: true })}>
          <button type="button" data-tiger-tabs-more="">
            {labels.moreTabs}
          </button>
        </Dropdown>
      ) : null}
      {tabRecords
        .filter((tab) => tab.closable && !tab.disabled)
        .map((tab) => {
          const closeLabel = labels.closeTabAriaLabel.replace(
            '{label}',
            String(tab.label ?? tab.key)
          )
          return (
            <button
              key={`close-${formatTabKey(tab.key)}`}
              type="button"
              className="sr-only"
              tabIndex={-1}
              aria-label={closeLabel}
              onClick={(event) => handleTabClose(tab.key, event)}>
              {closeLabel}
            </button>
          )
        })}
      {type === 'editable-card' && (
        <button
          type="button"
          className={getTabAddButtonClasses(tabPosition)}
          onClick={handleTabAdd}
          aria-label={labels.addTabAriaLabel}>
          +
        </button>
      )}
    </div>
  )

  const tabContent = (
    <div
      className={getTabContentClasses(tabPosition)}
      onTouchStart={handleContentTouchStart}
      onTouchEnd={handleContentTouchEnd}
      onTouchCancel={() => {
        swipeStartRef.current = null
      }}>
      {tabPanes}
    </div>
  )

  return (
    <TabsContext.Provider value={contextValue}>
      <div className={containerClasses} style={style}>
        {tabPosition === 'bottom' ? (
          <>
            {tabContent}
            {tabNavContent}
          </>
        ) : (
          <>
            {tabNavContent}
            {tabContent}
          </>
        )}
      </div>
    </TabsContext.Provider>
  )
}
