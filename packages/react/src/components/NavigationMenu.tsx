import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
  useMemo,
  useId
} from 'react'
import {
  applyNavigationMenuPanelKey,
  classNames,
  createNavigationMenuHoverSession,
  focusFirstNavigationMenuPanelItem,
  captureActiveElement,
  restoreFocus,
  getNavigationMenuBarItems,
  getNavigationMenuClasses,
  getNavigationMenuListClasses,
  getNavigationMenuItemClasses,
  getNavigationMenuTriggerClasses,
  getNavigationMenuChevronClasses,
  getNavigationMenuContentClasses,
  getNavigationMenuIndicatorStyle,
  measureNavigationIndicator,
  createTypeaheadHighlight,
  markTypeaheadMatch,
  getNavigationMenuLinkClasses,
  getNavigationMenuItemValue,
  getNavigationMenuRovingTabIndex,
  getNavigationMenuTabExitTarget,
  resolveLinkAddress,
  getOpenPanelFromMenubar,
  handleMenubarNavigation,
  isFocusInsideNavigationMenu,
  isNavigationMenuOpen,
  isNavigationMenuTriggerOpenKey,
  isNavigationMenuValueOpen,
  isTypeaheadCharacter,
  navigationMenuValueId,
  sameNavigationMenuValue,
  NAVIGATION_MENU_BAR_ITEM_ATTR,
  NAVIGATION_MENU_CHEVRON_PATH,
  NAVIGATION_MENU_DEFAULT_DELAY_DURATION,
  NAVIGATION_MENU_DEFAULT_OFFSET,
  NAVIGATION_MENU_DEFAULT_SKIP_DELAY_DURATION,
  NAVIGATION_MENU_ENTER_CLASS,
  NAVIGATION_MENU_ITEM_VALUE_ATTR,
  resolveElementDir,
  resolveNavigationMenuOpenValue,
  resolveNavigationMenuTabStopValue,
  shouldKeepNavigationMenuOpen,
  type NavigationMenuValue,
  type NavigationMenuProps as CoreNavigationMenuProps,
  type NavigationMenuItemProps as CoreNavigationMenuItemProps,
  type NavigationMenuTriggerProps as CoreNavigationMenuTriggerProps,
  type NavigationMenuContentProps as CoreNavigationMenuContentProps,
  type NavigationMenuLinkProps as CoreNavigationMenuLinkProps,
  type FloatingPlacement
} from '@expcat/tigercat-core'
import { useAnchoredOverlay } from '../utils/overlay'
import { OverlayPortal } from '../utils/overlay-outlet'
import { composeRefs } from '../utils/overlay-trigger'

export interface NavigationMenuContextValue {
  value: NavigationMenuValue | null
  current: NavigationMenuValue | null | undefined
  viewport: boolean
  tabStopValue: NavigationMenuValue | null
  setTabStopValue: (next: NavigationMenuValue | null) => void
  setValue: (next: NavigationMenuValue | null, options?: { restoreFocus?: boolean }) => void
  scheduleOpen: (itemValue: NavigationMenuValue) => void
  scheduleClose: (itemValue: NavigationMenuValue) => void
  cancelClose: () => void
  closeOnClick: boolean
  openOnHover: boolean
  handleItemClick: () => void
  handleFocusLeave: (event: React.FocusEvent<HTMLElement>) => void
  portal: boolean
  disabled: boolean
  offset: number
  placement: FloatingPlacement
  showArrow: boolean
  rootRef: React.RefObject<HTMLElement | null>
  menubarRef: React.RefObject<HTMLElement | null>
  typeahead: {
    push: (
      character: string,
      labels: readonly string[],
      fromIndex: number,
      disabled?: readonly boolean[]
    ) => { query: string; index: number } | null
  }
  setViewportContent: (owner: string, node: React.ReactNode) => void
  clearViewportContent: (owner: string) => void
}

export interface NavigationMenuItemContextValue {
  value: NavigationMenuValue
  isOpen: boolean
  disabled: boolean
  hasPanel: boolean
  mega: boolean
  triggerRef: React.RefObject<HTMLElement | null>
  contentRef: React.RefObject<HTMLElement | null>
  contentId: string
  open: (focusPanel?: boolean) => void
  close: (options?: { restoreFocus?: boolean }) => void
  scheduleOpen: () => void
  scheduleClose: () => void
  cancelClose: () => void
  showArrow: boolean
}

export interface NavigationMenuContentContextValue {
  inPanel: true
  mega: boolean
}

export const NavigationMenuContext = createContext<NavigationMenuContextValue | null>(null)
export const NavigationMenuItemContext = createContext<NavigationMenuItemContextValue | null>(null)
export const NavigationMenuContentContext = createContext<NavigationMenuContentContextValue | null>(
  null
)

function hasNavigationMenuList(children: React.ReactNode): boolean {
  return React.Children.toArray(children).some((child) => {
    if (!React.isValidElement(child)) return false
    if (child.type === NavigationMenuList) return true
    if (child.type === React.Fragment) {
      return hasNavigationMenuList((child.props as { children?: React.ReactNode }).children)
    }
    return false
  })
}

function childIsContent(child: React.ReactNode): child is React.ReactElement<{ mega?: boolean }> {
  return React.isValidElement(child) && child.type === NavigationMenuContent
}

function findNavigationMenuValueElement(
  list: HTMLElement,
  current: NavigationMenuValue
): HTMLElement | undefined {
  const id = navigationMenuValueId(current)
  return Array.from(
    list.querySelectorAll<HTMLElement>(`[${NAVIGATION_MENU_ITEM_VALUE_ATTR}]`)
  ).find((element) => element.getAttribute(NAVIGATION_MENU_ITEM_VALUE_ATTR) === id)
}

export interface NavigationMenuLinkProps
  extends
    Omit<CoreNavigationMenuLinkProps, 'className' | 'style'>,
    Omit<
      React.AnchorHTMLAttributes<HTMLElement>,
      'href' | 'target' | 'rel' | 'className' | 'style' | 'onClick'
    > {
  className?: string
  style?: React.CSSProperties
  onClick?: (event: React.MouseEvent<HTMLElement>) => void
  children?: React.ReactNode
}

export const NavigationMenuLink = React.forwardRef<HTMLElement, NavigationMenuLinkProps>(
  (
    {
      href,
      target,
      rel,
      disabled = false,
      active = false,
      className,
      style,
      onClick,
      children,
      ...rest
    },
    forwardedRef
  ) => {
    const root = useContext(NavigationMenuContext)
    const item = useContext(NavigationMenuItemContext)
    const content = useContext(NavigationMenuContentContext)
    const inPanel = Boolean(content)
    const isDisabled = disabled || Boolean(item?.disabled) || Boolean(root?.disabled)
    // Mega panels are disclosures: links keep native anchor/button semantics.
    const tabIndex = inPanel
      ? content?.mega
        ? undefined
        : -1
      : getNavigationMenuRovingTabIndex(item?.value ?? '', root?.tabStopValue)

    const handleClick = (event: React.MouseEvent<HTMLElement>) => {
      if (isDisabled) {
        event.preventDefault()
        event.stopPropagation()
        return
      }

      onClick?.(event)
      root?.handleItemClick()
    }

    const keepTriggerFocus = (
      event: React.MouseEvent<HTMLElement> | React.PointerEvent<HTMLElement>
    ) => {
      if (!inPanel || isDisabled) return
      // A portaled panel is outside the menubar document. Chrome moves focus
      // on pointerdown, which fires focusout with a null relatedTarget and
      // closes the menu before click, so the item action never runs.
      event.preventDefault()
    }

    const handleFocus = () => {
      if (inPanel) return
      if (!item?.hasPanel) {
        root?.setValue(null, { restoreFocus: false })
      }
      if (item) root?.setTabStopValue(item.value)
    }

    const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
      if (inPanel || !root?.menubarRef.current) return
      if (isTypeaheadCharacter(event.key, event)) {
        const barItems = getNavigationMenuBarItems(root.menubarRef.current)
        const hit = root.typeahead.push(
          event.key,
          barItems.map((node) => (node.textContent ?? '').trim()),
          Math.max(0, barItems.indexOf(event.currentTarget)),
          barItems.map((node) => node.getAttribute('aria-disabled') === 'true')
        )
        if (hit && hit.index >= 0) {
          event.preventDefault()
          markTypeaheadMatch(barItems, hit.index)
          barItems[hit.index]?.focus()
          const matched = getNavigationMenuItemValue(barItems[hit.index])
          if (matched != null) root.setTabStopValue(matched)
          return
        }
      }
      const next = handleMenubarNavigation(root.menubarRef.current, event.nativeEvent)
      if (!next) return
      const value = getNavigationMenuItemValue(next)
      if (value != null) root.setTabStopValue(value)
    }

    const linkClasses = classNames(
      getNavigationMenuLinkClasses(isDisabled, inPanel, active),
      className
    )
    const address = resolveLinkAddress({ href, target, rel, disabled: isDisabled })
    const shared = {
      ...rest,
      className: linkClasses,
      style,
      role: inPanel && content?.mega ? undefined : ('menuitem' as const),
      tabIndex,
      [NAVIGATION_MENU_BAR_ITEM_ATTR]: inPanel || isDisabled ? undefined : '',
      [NAVIGATION_MENU_ITEM_VALUE_ATTR]: inPanel ? undefined : navigationMenuValueId(item?.value),
      'aria-disabled': isDisabled || undefined,
      'aria-current': active ? ('page' as const) : undefined,
      'data-tiger-navigation-menu-link': '',
      'data-active': active ? 'true' : undefined,
      onClick: handleClick,
      onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
        keepTriggerFocus(event)
        rest.onPointerDown?.(event)
      },
      onMouseDown: (event: React.MouseEvent<HTMLElement>) => {
        keepTriggerFocus(event)
        rest.onMouseDown?.(event)
      },
      onFocus: (event: React.FocusEvent<HTMLElement>) => {
        handleFocus()
        rest.onFocus?.(event)
      },
      onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
        handleKeyDown(event)
        rest.onKeyDown?.(event)
      }
    }

    if (address.href) {
      return (
        <a
          ref={forwardedRef as React.Ref<HTMLAnchorElement>}
          href={address.href}
          target={address.target}
          rel={address.rel}
          {...shared}>
          {children}
        </a>
      )
    }

    if (href) {
      return (
        <span ref={forwardedRef as React.Ref<HTMLSpanElement>} {...shared}>
          {children}
        </span>
      )
    }

    return (
      <button
        ref={forwardedRef as React.Ref<HTMLButtonElement>}
        {...shared}
        type="button"
        disabled={isDisabled}>
        {children}
      </button>
    )
  }
)
NavigationMenuLink.displayName = 'NavigationMenuLink'

export interface NavigationMenuTriggerProps
  extends
    Omit<CoreNavigationMenuTriggerProps, 'className' | 'style'>,
    Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'disabled' | 'className' | 'style'> {
  className?: string
  style?: React.CSSProperties
  children?: React.ReactNode
}

export const NavigationMenuTrigger = React.forwardRef<
  HTMLButtonElement,
  NavigationMenuTriggerProps
>(({ disabled = false, showArrow, className, style, children, ...buttonProps }, forwardedRef) => {
  const root = useContext(NavigationMenuContext)
  const item = useContext(NavigationMenuItemContext)
  const isDisabled = disabled || Boolean(item?.disabled) || Boolean(root?.disabled)
  const arrow = showArrow !== undefined ? showArrow : (item?.showArrow ?? true)
  const tabIndex = getNavigationMenuRovingTabIndex(item?.value ?? '', root?.tabStopValue)

  const handleMouseEnter = () => {
    if (isDisabled || !root?.openOnHover) return
    item?.scheduleOpen()
  }

  const handleMouseLeave = () => {
    if (!root?.openOnHover) return
    item?.scheduleClose()
  }

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (isDisabled) {
      event.preventDefault()
      return
    }
    if (item?.isOpen) item.close({ restoreFocus: false })
    else item?.open()
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (isDisabled || !item) return

    if (root?.menubarRef.current) {
      if (isTypeaheadCharacter(event.key, event)) {
        const barItems = getNavigationMenuBarItems(root.menubarRef.current)
        const hit = root.typeahead.push(
          event.key,
          barItems.map((node) => (node.textContent ?? '').trim()),
          Math.max(0, barItems.indexOf(event.currentTarget)),
          barItems.map((node) => node.getAttribute('aria-disabled') === 'true')
        )
        if (hit && hit.index >= 0) {
          event.preventDefault()
          markTypeaheadMatch(barItems, hit.index)
          barItems[hit.index]?.focus()
          const matched = getNavigationMenuItemValue(barItems[hit.index])
          if (matched != null) root.setTabStopValue(matched)
          return
        }
      }
      const next = handleMenubarNavigation(root.menubarRef.current, event.nativeEvent)
      if (next) {
        const value = getNavigationMenuItemValue(next)
        if (value != null) root.setTabStopValue(value)
        return
      }
    }

    if (isNavigationMenuTriggerOpenKey(event.key) && item.hasPanel) {
      event.preventDefault()
      item.open(true)
      return
    }

    if (event.key === 'Escape' && item.isOpen) {
      event.preventDefault()
      item.close()
      item.triggerRef.current?.focus()
    }
  }

  if (!item) return null

  const triggerClasses = classNames(
    getNavigationMenuTriggerClasses(isDisabled, item.isOpen),
    className
  )

  return (
    <button
      {...buttonProps}
      ref={composeRefs(forwardedRef, item.triggerRef as React.Ref<HTMLButtonElement>)}
      type="button"
      className={triggerClasses}
      style={style}
      role="menuitem"
      tabIndex={tabIndex}
      {...{ [NAVIGATION_MENU_BAR_ITEM_ATTR]: isDisabled ? undefined : '' }}
      {...{ [NAVIGATION_MENU_ITEM_VALUE_ATTR]: navigationMenuValueId(item.value) }}
      aria-haspopup={item.mega ? undefined : 'menu'}
      aria-expanded={item.isOpen}
      aria-controls={item.contentId}
      aria-disabled={isDisabled || undefined}
      disabled={isDisabled}
      data-state={item.isOpen ? 'open' : 'closed'}
      data-tiger-navigation-menu-trigger=""
      onMouseEnter={(event) => {
        handleMouseEnter()
        buttonProps.onMouseEnter?.(event)
      }}
      onMouseLeave={(event) => {
        handleMouseLeave()
        buttonProps.onMouseLeave?.(event)
      }}
      onFocus={(event) => {
        root?.setTabStopValue(item.value)
        buttonProps.onFocus?.(event)
      }}
      onClick={(event) => {
        handleClick(event)
        buttonProps.onClick?.(event)
      }}
      onKeyDown={(event) => {
        handleKeyDown(event)
        buttonProps.onKeyDown?.(event)
      }}>
      {children}
      {arrow ? (
        <svg
          className={getNavigationMenuChevronClasses(item.isOpen)}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true">
          <path d={NAVIGATION_MENU_CHEVRON_PATH} />
        </svg>
      ) : null}
    </button>
  )
})
NavigationMenuTrigger.displayName = 'NavigationMenuTrigger'

export interface NavigationMenuContentProps
  extends
    Omit<CoreNavigationMenuContentProps, 'style'>,
    Omit<React.HTMLAttributes<HTMLDivElement>, 'style'> {
  style?: React.CSSProperties
  children?: React.ReactNode
}

export const NavigationMenuContent: React.FC<NavigationMenuContentProps> = ({
  mega = false,
  className,
  style,
  children,
  ...divProps
}) => {
  const root = useContext(NavigationMenuContext)
  const item = useContext(NavigationMenuItemContext)
  const triggerRef = useRef<HTMLElement | null>(null)
  const floatingRef = useRef<HTMLDivElement | null>(null)

  const referenceRef = item?.triggerRef ?? triggerRef
  const contentRef = item?.contentRef ?? floatingRef
  const isOpen = Boolean(item?.isOpen)
  const portalEnabled = Boolean(root?.portal)

  const overlay = useAnchoredOverlay({
    referenceRef,
    floatingRef: contentRef,
    enabled: Boolean(item) && isOpen && !item?.disabled,
    placement: root?.placement ?? 'bottom-start',
    offset: root?.offset ?? NAVIGATION_MENU_DEFAULT_OFFSET,
    portal: portalEnabled,
    dismissOnOutside: true,
    dismissOnEscape: true,
    onDismiss: () => item?.close({ restoreFocus: false })
  })

  const handleMouseEnter = useCallback(() => {
    item?.cancelClose()
  }, [item])

  const handleMouseLeave = useCallback(() => {
    if (!root?.openOnHover) return
    item?.scheduleClose()
  }, [root?.openOnHover, item])

  const handleFocusOut = useCallback(
    (event: React.FocusEvent<HTMLDivElement>) => {
      root?.handleFocusLeave(event)
    },
    [root]
  )

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const panel = contentRef.current ?? event.currentTarget
      if (!panel || !item || !root) return
      const dir = resolveElementDir(root.rootRef.current ?? root.menubarRef.current)
      const action = applyNavigationMenuPanelKey({
        event: event.nativeEvent,
        panel,
        dir,
        mode: mega ? 'mega' : 'menu'
      })
      if (!action || action === 'menu-nav') return

      event.stopPropagation()

      if (action === 'close-to-trigger') {
        item.close()
        item.triggerRef.current?.focus()
        return
      }

      if (action === 'move-menubar-next' && root.menubarRef.current) {
        item.close({ restoreFocus: false })
        item.triggerRef.current?.focus()
        const next = handleMenubarNavigation(root.menubarRef.current, event.nativeEvent)
        const value = getNavigationMenuItemValue(next)
        if (value != null) root.setTabStopValue(value)
        return
      }

      if (action === 'tab-exit' || action === 'shift-tab-exit') {
        const nav = root.rootRef.current
        const target = nav
          ? getNavigationMenuTabExitTarget(nav, panel, action === 'shift-tab-exit')
          : null
        item.close({ restoreFocus: false })
        target?.focus()
      }
    },
    [contentRef, item, mega, root]
  )

  const panelChildren = useMemo(
    () => (
      <NavigationMenuContext.Provider value={root}>
        <NavigationMenuItemContext.Provider value={item}>
          <NavigationMenuContentContext.Provider value={{ inPanel: true, mega }}>
            {children}
          </NavigationMenuContentContext.Provider>
        </NavigationMenuItemContext.Provider>
      </NavigationMenuContext.Provider>
    ),
    [children, item, mega, root]
  )

  useLayoutEffect(() => {
    if (!root?.viewport || mega || !item || !isOpen) return
    const owner = String(item.value)
    root.setViewportContent(
      owner,
      <div
        {...divProps}
        id={item.contentId}
        ref={contentRef as React.RefObject<HTMLDivElement>}
        className={classNames(getNavigationMenuContentClasses(mega), className)}
        style={style}
        role="menu"
        data-tiger-navigation-menu-content=""
        onMouseEnter={(event) => {
          handleMouseEnter()
          divProps.onMouseEnter?.(event)
        }}
        onMouseLeave={(event) => {
          handleMouseLeave()
          divProps.onMouseLeave?.(event)
        }}
        onBlur={(event) => {
          handleFocusOut(event)
          divProps.onBlur?.(event)
        }}
        onKeyDown={(event) => {
          handleKeyDown(event)
          if (event.nativeEvent.defaultPrevented && !event.defaultPrevented) {
            event.preventDefault()
          }
          divProps.onKeyDown?.(event)
        }}>
        {panelChildren}
      </div>
    )
    return () => root.clearViewportContent(owner)
  }, [
    root,
    mega,
    item,
    isOpen,
    panelChildren,
    divProps,
    className,
    style,
    contentRef,
    handleFocusOut,
    handleKeyDown,
    handleMouseEnter,
    handleMouseLeave
  ])

  if (!item || !root) return null
  if (root.viewport && !mega) return null

  const popup = (
    <div
      ref={contentRef as React.RefObject<HTMLDivElement>}
      className={classNames(overlay.floatingClasses, NAVIGATION_MENU_ENTER_CLASS)}
      style={overlay.floatingStyles}
      data-positioned={overlay.positioned}
      data-tiger-navigation-menu-content=""
      hidden={isOpen ? undefined : true}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onBlur={handleFocusOut}
      onKeyDown={handleKeyDown}>
      <div
        {...divProps}
        id={item.contentId}
        className={classNames(getNavigationMenuContentClasses(mega), className)}
        style={mega ? { minWidth: '28rem', ...style } : style}
        role={mega ? undefined : 'menu'}>
        {panelChildren}
      </div>
    </div>
  )

  return portalEnabled ? <OverlayPortal target={overlay.target}>{popup}</OverlayPortal> : popup
}

export interface NavigationMenuItemProps
  extends
    Omit<CoreNavigationMenuItemProps, 'className' | 'style'>,
    Omit<React.LiHTMLAttributes<HTMLLIElement>, keyof CoreNavigationMenuItemProps> {
  className?: string
  style?: React.CSSProperties
  children?: React.ReactNode
}

export const NavigationMenuItem: React.FC<NavigationMenuItemProps> = ({
  value: valueProp,
  disabled = false,
  className,
  style,
  children,
  ...rest
}) => {
  const root = useContext(NavigationMenuContext)
  const reactId = useId()
  const autoValue = useMemo(() => `tiger-navigation-menu-item-${reactId}`, [reactId])
  const itemValue = valueProp ?? autoValue
  const triggerRef = useRef<HTMLElement | null>(null)
  const contentRef = useRef<HTMLElement | null>(null)
  const contentNodes = React.Children.toArray(children).filter(childIsContent)
  const hasPanel = contentNodes.length > 0
  const mega = contentNodes.some((child) => Boolean(child.props.mega))

  const isOpen = Boolean(
    root && !disabled && !root.disabled && isNavigationMenuValueOpen(itemValue, root.value)
  )
  const committedPanelRef = useRef({ isOpen, mega })
  useLayoutEffect(() => {
    committedPanelRef.current = { isOpen, mega }
  }, [isOpen, mega])

  const contentId = `${autoValue}-content`

  const open = useCallback(
    (focusPanel = false) => {
      if (disabled || !root) return
      root.cancelClose()
      root.setValue(itemValue)
      root.setTabStopValue(itemValue)
      if (!focusPanel) return
      queueMicrotask(() => {
        const committed = committedPanelRef.current
        if (!committed.isOpen) return
        const panel = contentRef.current ?? document.getElementById(contentId)
        if (panel) focusFirstNavigationMenuPanelItem(panel, committed.mega)
      })
    },
    [contentId, disabled, itemValue, root]
  )

  const close = useCallback(
    (options?: { restoreFocus?: boolean }) => {
      if (!root) return
      if (isOpen) root.setValue(null, options)
    },
    [isOpen, root]
  )

  const scheduleOpen = useCallback(() => {
    if (disabled || !root) return
    root.scheduleOpen(itemValue)
  }, [disabled, itemValue, root])

  const scheduleClose = useCallback(() => {
    root?.scheduleClose(itemValue)
  }, [itemValue, root])

  const cancelClose = useCallback(() => {
    root?.cancelClose()
  }, [root])

  const itemContext = useMemo<NavigationMenuItemContextValue>(
    () => ({
      value: itemValue,
      isOpen,
      disabled,
      hasPanel,
      mega,
      triggerRef,
      contentRef,
      contentId,
      open,
      close,
      scheduleOpen,
      scheduleClose,
      cancelClose,
      showArrow: root?.showArrow ?? true
    }),
    [
      cancelClose,
      close,
      contentId,
      disabled,
      hasPanel,
      isOpen,
      itemValue,
      mega,
      open,
      root?.showArrow,
      scheduleClose,
      scheduleOpen
    ]
  )

  return (
    <NavigationMenuItemContext.Provider value={itemContext}>
      <li
        {...rest}
        className={classNames(getNavigationMenuItemClasses(), className)}
        style={style}
        role="none"
        data-tiger-navigation-menu-item=""
        data-state={isOpen ? 'open' : 'closed'}>
        {children}
      </li>
    </NavigationMenuItemContext.Provider>
  )
}

export interface NavigationMenuListProps extends Omit<
  React.HTMLAttributes<HTMLUListElement>,
  'style'
> {
  className?: string
  style?: React.CSSProperties
  children?: React.ReactNode
}

export const NavigationMenuList: React.FC<NavigationMenuListProps> = ({
  className,
  style,
  children,
  ...ulProps
}) => {
  const root = useContext(NavigationMenuContext)
  const listRef = useRef<HTMLUListElement | null>(null)
  const [indicatorStyle, setIndicatorStyle] = useState<React.CSSProperties | undefined>(undefined)

  const setListRef = useCallback(
    (node: HTMLUListElement | null) => {
      listRef.current = node
      if (root) {
        ;(root.menubarRef as React.MutableRefObject<HTMLElement | null>).current = node
      }
    },
    [root]
  )

  useLayoutEffect(() => {
    const list = listRef.current
    const current = root?.current
    if (!list || current == null) {
      setIndicatorStyle(undefined)
      return
    }
    const measure = () => {
      const currentList = listRef.current
      if (!currentList) {
        setIndicatorStyle(undefined)
        return
      }
      const trigger = findNavigationMenuValueElement(currentList, current)
      if (!trigger) {
        setIndicatorStyle(undefined)
        return
      }
      const dir = getComputedStyle(currentList).direction === 'rtl' ? 'rtl' : 'ltr'
      const measured = measureNavigationIndicator(
        trigger.getBoundingClientRect(),
        currentList.getBoundingClientRect(),
        dir
      )
      const nextStyle = getNavigationMenuIndicatorStyle(measured.start, measured.size)
      setIndicatorStyle((prev) => {
        if (
          prev?.insetInlineStart === nextStyle.insetInlineStart &&
          prev?.inlineSize === nextStyle.inlineSize
        ) {
          return prev
        }
        return {
          insetInlineStart: nextStyle.insetInlineStart,
          inlineSize: nextStyle.inlineSize
        }
      })
    }

    measure()
    const trigger = findNavigationMenuValueElement(list, current)
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            measure()
          })
    observer?.observe(list)
    if (trigger) observer?.observe(trigger)
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [root, children])

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list || !root) return
    const next = resolveNavigationMenuTabStopValue({
      items: getNavigationMenuBarItems(list),
      tabStopValue: root.tabStopValue
    })
    if (next != null && !sameNavigationMenuValue(next, root.tabStopValue)) {
      root.setTabStopValue(next)
    }
  })

  return (
    <ul
      {...ulProps}
      ref={setListRef}
      className={classNames(getNavigationMenuListClasses(), className)}
      style={style}
      role="menubar"
      data-tiger-navigation-menu-list="">
      {root?.current != null ? (
        <span
          data-tiger-navigation-indicator=""
          aria-hidden="true"
          className="absolute bottom-0 h-0.5 bg-[var(--tiger-primary)]"
          style={indicatorStyle}
        />
      ) : null}
      {children}
    </ul>
  )
}

export interface NavigationMenuProps
  extends
    Omit<CoreNavigationMenuProps, 'style'>,
    Omit<React.HTMLAttributes<HTMLElement>, 'style' | 'defaultValue' | 'color'> {
  style?: React.CSSProperties
  placement?: FloatingPlacement
  onValueChange?: (value: NavigationMenuValue | null) => void
  onOpenChange?: (open: boolean) => void
  children?: React.ReactNode
}

export const NavigationMenu: React.FC<NavigationMenuProps> = ({
  value: controlledValue,
  defaultValue,
  openOnHover = false,
  disabled = false,
  closeOnClick = true,
  delayDuration = NAVIGATION_MENU_DEFAULT_DELAY_DURATION,
  skipDelayDuration = NAVIGATION_MENU_DEFAULT_SKIP_DELAY_DURATION,
  showArrow = true,
  portal = true,
  offset = NAVIGATION_MENU_DEFAULT_OFFSET,
  placement = 'bottom-start',
  current = null,
  viewport = false,
  className,
  style,
  onValueChange,
  onOpenChange,
  children,
  ...navProps
}) => {
  const initialValue = defaultValue ?? null
  const [internalValue, setInternalValue] = useState<NavigationMenuValue | null>(
    isNavigationMenuOpen(initialValue) ? (initialValue as NavigationMenuValue) : null
  )
  const [tabStopValue, setTabStopValue] = useState<NavigationMenuValue | null>(null)
  const rootRef = useRef<HTMLElement | null>(null)
  const menubarRef = useRef<HTMLElement | null>(null)
  const previousActiveElementRef = useRef<HTMLElement | null>(null)

  const currentValue = resolveNavigationMenuOpenValue({
    value: controlledValue,
    internalValue
  })
  const currentValueRef = useRef(currentValue)
  currentValueRef.current = currentValue
  const currentOpen = isNavigationMenuOpen(currentValue)
  const delayDurationRef = useRef(delayDuration)
  delayDurationRef.current = delayDuration
  const skipDelayDurationRef = useRef(skipDelayDuration)
  skipDelayDurationRef.current = skipDelayDuration
  const disabledRef = useRef(disabled)
  disabledRef.current = disabled
  const setValueRef = useRef<
    (next: NavigationMenuValue | null, options?: { restoreFocus?: boolean }) => void
  >(() => undefined)
  const hoverRef = useRef<ReturnType<typeof createNavigationMenuHoverSession> | null>(null)
  if (!hoverRef.current) {
    hoverRef.current = createNavigationMenuHoverSession({
      getDelayDuration: () => delayDurationRef.current,
      getSkipDelayDuration: () => skipDelayDurationRef.current,
      getValue: () => currentValueRef.current,
      setValue: (next) => setValueRef.current(next),
      isDisabled: () => disabledRef.current,
      shouldStayOpen: () =>
        shouldKeepNavigationMenuOpen({
          nav: rootRef.current,
          panel: getOpenPanelFromMenubar(menubarRef.current),
          active: document.activeElement
        })
    })
  }

  const setValue = useCallback(
    (next: NavigationMenuValue | null, options?: { restoreFocus?: boolean }) => {
      if (disabled && next != null) return

      hoverRef.current?.clear()

      const resolvedNext = isNavigationMenuOpen(next) ? next : null
      const wasOpen = isNavigationMenuOpen(currentValueRef.current)
      const willOpen = resolvedNext != null

      if (willOpen && !wasOpen) {
        const active = captureActiveElement()
        if (active && menubarRef.current?.contains(active)) {
          previousActiveElementRef.current = active
        }
      }

      currentValueRef.current = resolvedNext

      if (controlledValue === undefined) {
        setInternalValue(resolvedNext)
      }

      onValueChange?.(resolvedNext)
      onOpenChange?.(willOpen)

      if (!willOpen && options?.restoreFocus !== false) {
        restoreFocus(previousActiveElementRef.current)
        previousActiveElementRef.current = null
      }
    },
    [controlledValue, disabled, onOpenChange, onValueChange]
  )
  setValueRef.current = setValue

  const focusLeaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      hoverRef.current?.clear()
      if (focusLeaveTimerRef.current != null) {
        clearTimeout(focusLeaveTimerRef.current)
        focusLeaveTimerRef.current = null
      }
    },
    []
  )

  const handleItemClick = useCallback(() => {
    if (closeOnClick) setValue(null, { restoreFocus: false })
  }, [closeOnClick, setValue])

  const handleFocusLeave = useCallback(
    (event: React.FocusEvent<HTMLElement>) => {
      const close = () => setValue(null, { restoreFocus: false })
      if (event.relatedTarget != null) {
        if (isFocusInsideNavigationMenu(rootRef.current, menubarRef.current, event.relatedTarget)) {
          return
        }
        if (!isNavigationMenuOpen(currentValueRef.current)) return
        if (focusLeaveTimerRef.current != null) {
          clearTimeout(focusLeaveTimerRef.current)
          focusLeaveTimerRef.current = null
        }
        close()
        return
      }
      if (!isNavigationMenuOpen(currentValueRef.current)) return
      if (focusLeaveTimerRef.current != null) clearTimeout(focusLeaveTimerRef.current)
      focusLeaveTimerRef.current = setTimeout(() => {
        focusLeaveTimerRef.current = null
        if (isFocusInsideNavigationMenu(rootRef.current, menubarRef.current, null)) return
        if (!isNavigationMenuOpen(currentValueRef.current)) return
        close()
      }, 0)
    },
    [setValue]
  )

  const [viewportNode, setViewportNode] = useState<React.ReactNode>(null)
  const viewportOwnerRef = useRef<string | null>(null)
  const typeaheadRef = useRef(createTypeaheadHighlight())
  const setViewportContent = useCallback((owner: string, node: React.ReactNode) => {
    viewportOwnerRef.current = owner
    setViewportNode(node)
  }, [])
  const clearViewportContent = useCallback((owner: string) => {
    if (viewportOwnerRef.current !== owner) return
    viewportOwnerRef.current = null
    setViewportNode(null)
  }, [])

  const contextValue = useMemo<NavigationMenuContextValue>(
    () => ({
      value: currentValue,
      current,
      viewport,
      tabStopValue,
      setTabStopValue,
      setValue,
      scheduleOpen: (itemValue) => hoverRef.current?.scheduleOpen(itemValue),
      scheduleClose: (itemValue) => hoverRef.current?.scheduleClose(itemValue),
      cancelClose: () => hoverRef.current?.cancelClose(),
      closeOnClick,
      openOnHover,
      handleItemClick,
      handleFocusLeave,
      portal,
      disabled,
      offset,
      placement,
      showArrow,
      rootRef,
      menubarRef,
      typeahead: typeaheadRef.current,
      setViewportContent,
      clearViewportContent
    }),
    [
      clearViewportContent,
      closeOnClick,
      current,
      currentValue,
      disabled,
      handleFocusLeave,
      handleItemClick,
      offset,
      openOnHover,
      placement,
      portal,
      setValue,
      setViewportContent,
      showArrow,
      tabStopValue,
      viewport
    ]
  )

  const hasList = hasNavigationMenuList(children)

  return (
    <NavigationMenuContext.Provider value={contextValue}>
      <nav
        {...navProps}
        ref={rootRef}
        className={classNames(getNavigationMenuClasses(), className)}
        style={style}
        data-tiger-navigation-menu=""
        data-tiger-navigation-viewport={viewport ? 'true' : undefined}
        data-state={currentOpen ? 'open' : 'closed'}
        onBlur={(event) => {
          navProps.onBlur?.(event)
          handleFocusLeave(event)
        }}>
        {hasList ? children : <NavigationMenuList>{children}</NavigationMenuList>}
        {viewport ? (
          <div data-tiger-navigation-viewport-panel="" hidden={currentValue == null}>
            {viewportNode}
          </div>
        ) : null}
      </nav>
    </NavigationMenuContext.Provider>
  )
}
