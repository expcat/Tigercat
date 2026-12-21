import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useId
} from 'react'
import {
  classNames,
  createSubmenuHeightTransitionController,
  DROPDOWN_ENTER_CLASS,
  focusFirstChildItem,
  getMenuButtons,
  getMenuItemIndent,
  getMenuListRole,
  getMenuNavigationKeys,
  getMenuPopupPlacement,
  menuKeyId,
  nextMenuRovingKey,
  parseMenuKeyId,
  getSubMenuTitleClasses,
  hasSelectedMenuDescendant,
  isKeyOpen,
  isMenuRoving,
  isSubmenuPopup,
  MENU_POPUP_HOVER_CLOSE_MS,
  sameMenuKey,
  shouldIndentMenuItem,
  submenuContentInlineClasses,
  submenuContentPopupClasses,
  submenuContentVerticalClasses,
  submenuHeightTransitionClasses,
  type MenuKey,
  type SubmenuHeightTransitionController
} from '@expcat/tigercat-core'
import { useAnchoredOverlay } from '../../utils/overlay'
import { OverlayPortal } from '../../utils/overlay-outlet'
import {
  MenuContext,
  SubMenuScopeContext,
  useMenuContext,
  useSubMenuScope,
  warnMissingMenuContext
} from './context'
import { ExpandIcon } from './icons'
import {
  collectReactMenuKeys,
  getReactMenuPlainText,
  mapMenuChildren,
  renderCollapsedLabel,
  renderMenuIcon
} from './render'
import type { SubMenuProps } from './types'

export const SubMenu: React.FC<SubMenuProps> = ({
  itemKey,
  title = '',
  icon,
  disabled = false,
  className,
  style,
  level = 0,
  children,
  collapsed: collapsedOverride,
  ...rest
}) => {
  const menuContext = useMenuContext()
  const parentScope = useSubMenuScope()

  if (!menuContext) {
    warnMissingMenuContext('SubMenu')
  }

  const titleRef = useRef<HTMLButtonElement | null>(null)
  const popupRef = useRef<HTMLUListElement | null>(null)
  const submenuContentRef = useRef<HTMLDivElement | null>(null)
  const heightTransitionRef = useRef<SubmenuHeightTransitionController | null>(null)
  const popupCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const titleId = useId()
  const listId = useId()

  const effectiveCollapsed = collapsedOverride ?? (menuContext ? menuContext.collapsed : false)
  const isPopup = Boolean(menuContext && isSubmenuPopup(menuContext.mode, effectiveCollapsed))
  const isOpen = Boolean(menuContext && isKeyOpen(itemKey, menuContext.openKeys))
  const isExpanded = isOpen
  const popupPortal = Boolean(isPopup && menuContext?.popupPortal)
  const overlay = useAnchoredOverlay({
    referenceRef: titleRef,
    floatingRef: popupRef,
    enabled: isPopup && isExpanded,
    placement: getMenuPopupPlacement(menuContext?.mode ?? 'vertical', level, menuContext?.dir),
    offset: popupPortal ? 4 : 0,
    portal: popupPortal,
    dismissOnEscape: true,
    dismissOnOutside: true,
    onDismiss: () => {
      menuContext?.handleOpenChange(itemKey, false)
    }
  })

  const isInlineOrVertical = Boolean(menuContext && !isPopup)
  const [hasRenderedInline, setHasRenderedInline] = useState(() =>
    isInlineOrVertical ? isExpanded : false
  )

  useEffect(() => {
    if (!isInlineOrVertical || !isExpanded || hasRenderedInline) return
    setHasRenderedInline(true)
  }, [hasRenderedInline, isExpanded, isInlineOrVertical])

  useEffect(() => {
    return () => {
      heightTransitionRef.current?.dispose()
      heightTransitionRef.current = null
      if (popupCloseTimerRef.current) clearTimeout(popupCloseTimerRef.current)
    }
  }, [])

  useLayoutEffect(() => {
    if (!isInlineOrVertical || !hasRenderedInline || !submenuContentRef.current) {
      heightTransitionRef.current?.dispose()
      heightTransitionRef.current = null
      return
    }

    if (!heightTransitionRef.current) {
      heightTransitionRef.current = createSubmenuHeightTransitionController(
        submenuContentRef.current,
        { expanded: isExpanded }
      )
      return
    }

    heightTransitionRef.current.update(isExpanded)
  }, [hasRenderedInline, isExpanded, isInlineOrVertical])

  const descendantKeys = useMemo(() => collectReactMenuKeys(children), [children])
  const childSelected = Boolean(
    menuContext && hasSelectedMenuDescendant(menuContext.selectedKeys, descendantKeys)
  )

  const titleClasses = useMemo(() => {
    if (!menuContext) return ''
    return classNames(
      getSubMenuTitleClasses(menuContext.theme, disabled, {
        collapsed: effectiveCollapsed,
        childSelected
      }),
      className
    )
  }, [menuContext, disabled, className, effectiveCollapsed, childSelected])

  const contentClasses = useMemo(() => {
    if (!menuContext) return ''
    if (isPopup) return submenuContentPopupClasses
    if (menuContext.mode === 'inline') return submenuContentInlineClasses
    return submenuContentVerticalClasses
  }, [menuContext, isPopup])

  const clearCloseTimer = () => {
    if (popupCloseTimerRef.current) {
      clearTimeout(popupCloseTimerRef.current)
      popupCloseTimerRef.current = null
    }
  }

  const handleTitleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      if (!menuContext || disabled) return
      if (isInlineOrVertical) setHasRenderedInline(true)
      const pointerType = 'pointerType' in event.nativeEvent ? event.nativeEvent.pointerType : ''
      if (isPopup && isExpanded && pointerType === 'mouse') return
      menuContext.handleOpenChange(itemKey)
    },
    [disabled, menuContext, itemKey, isInlineOrVertical, isPopup, isExpanded]
  )

  const handlePointerEnter = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType !== 'mouse' || !menuContext || disabled || !isPopup) return
      clearCloseTimer()
      menuContext.handleOpenChange(itemKey, true)
    },
    [menuContext, disabled, isPopup, itemKey]
  )

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType !== 'mouse' || !menuContext || !isPopup) return
      clearCloseTimer()
      popupCloseTimerRef.current = setTimeout(() => {
        menuContext.handleOpenChange(itemKey, false)
      }, MENU_POPUP_HOVER_CLOSE_MS)
    },
    [menuContext, isPopup, itemKey]
  )

  useLayoutEffect(() => {
    if (!isPopup || !isExpanded) return
    const list = popupRef.current
    if (!list) return
    const first = getMenuButtons(list)[0]
    const raw = first?.getAttribute('data-tiger-menuitem-key')
    if (!raw) return
    setLayerStop(parseMenuKeyId(raw))
  }, [isExpanded, isPopup])

  const focusFirstChild = useCallback(
    (titleEl: HTMLButtonElement) => {
      const run = () => focusFirstChildItem(titleEl, isPopup ? popupRef.current : null)
      if (isPopup) {
        requestAnimationFrame(run)
        return
      }
      requestAnimationFrame(run)
    },
    [isPopup]
  )

  const handleTitleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (!menuContext || disabled) return

      const current = event.currentTarget
      const rootMenu = current.closest('[data-tiger-menu-root="true"]') as HTMLElement | null
      const isRoot = Boolean(rootMenu && current.closest('[data-tiger-menu-list]') === rootMenu)
      const { nextKey, prevKey, openKey, closeKey } = getMenuNavigationKeys(
        menuContext.mode,
        isRoot,
        menuContext.dir
      )

      const setLayerStop = parentScope?.setTabStopKey ?? menuContext.setTabStopKey
      const move = (delta: 1 | -1 | 'start' | 'end') => {
        const list = current.closest<HTMLElement>('ul[data-tiger-menu-list]')
        if (!list) return
        const buttons = getMenuButtons(list)
        const keys = buttons
          .map((button) => button.getAttribute('data-tiger-menuitem-key'))
          .filter((value): value is string => Boolean(value))
          .map(parseMenuKeyId)
        const next = nextMenuRovingKey({ itemKeys: keys, current: itemKey, delta })
        if (next == null) return
        setLayerStop(next)
        const id = menuKeyId(next)
        requestAnimationFrame(() => {
          buttons.find((button) => button.getAttribute('data-tiger-menuitem-key') === id)?.focus()
        })
      }

      if (event.key === nextKey) {
        event.preventDefault()
        move(1)
        return
      }

      if (event.key === prevKey) {
        event.preventDefault()
        move(-1)
        return
      }

      if (event.key === 'Home') {
        event.preventDefault()
        move('start')
        return
      }

      if (event.key === 'End') {
        event.preventDefault()
        move('end')
        return
      }

      if (event.key === 'Escape' || event.key === closeKey) {
        if (isExpanded) {
          event.preventDefault()
          menuContext.handleOpenChange(itemKey, false)
          return
        }
        if (parentScope) {
          event.preventDefault()
          parentScope.close()
          parentScope.titleRef.current?.focus()
        }
        return
      }

      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        if (!isExpanded) {
          setHasRenderedInline(true)
          menuContext.handleOpenChange(itemKey, true)
        }
        focusFirstChild(current)
        return
      }

      if (event.key === openKey || (isPopup && event.key === 'ArrowDown')) {
        event.preventDefault()
        if (!isExpanded) {
          setHasRenderedInline(true)
          menuContext.handleOpenChange(itemKey, true)
        }
        focusFirstChild(current)
      }
    },
    [menuContext, disabled, isExpanded, isPopup, itemKey, parentScope, focusFirstChild]
  )

  const indentStyle =
    !menuContext || !shouldIndentMenuItem(menuContext.mode, level)
      ? {}
      : getMenuItemIndent(level, menuContext.inlineIndent)

  const closeSelf = useCallback(() => {
    menuContext?.handleOpenChange(itemKey, false)
  }, [menuContext, itemKey])

  const [layerStop, setLayerStop] = useState<MenuKey | undefined>(undefined)
  const scopeValue = useMemo(
    () => ({
      itemKey,
      popup: isPopup,
      titleRef,
      close: closeSelf,
      tabStopKey: layerStop,
      setTabStopKey: setLayerStop
    }),
    [itemKey, isPopup, closeSelf, layerStop]
  )

  if (!menuContext) return null

  const inPopup = Boolean(parentScope?.popup)
  const roving = isMenuRoving(menuContext.mode, { popup: inPopup, isRoot: !parentScope })
  const ownTabStop = parentScope?.tabStopKey ?? menuContext.tabStopKey
  const isTabStop = !disabled && roving && ownTabStop != null && sameMenuKey(itemKey, ownTabStop)
  const titleRole = 'menuitem' as const
  const listRole = getMenuListRole(menuContext.mode, { popup: isPopup })
  const label = title || getReactMenuPlainText(children)

  const renderTitle = () => {
    if (effectiveCollapsed) {
      return (
        <>
          {renderMenuIcon(icon, true)}
          {renderCollapsedLabel(label, icon)}
        </>
      )
    }
    return (
      <>
        {renderMenuIcon(icon, false)}
        <span className="flex-1">{title}</span>
        <ExpandIcon expanded={isExpanded} popup={isPopup} />
      </>
    )
  }

  const nestedContext = isPopup
    ? {
        ...menuContext,
        collapsed: false
      }
    : menuContext

  const enhancedChildren = (
    <MenuContext.Provider value={nestedContext}>
      <SubMenuScopeContext.Provider value={scopeValue}>
        {mapMenuChildren(children, {
          level: level + 1,
          collapsed: isPopup ? false : undefined
        })}
      </SubMenuScopeContext.Provider>
    </MenuContext.Provider>
  )

  const renderContent = () => {
    if (isPopup) {
      const popup = (
        <ul
          ref={popupRef}
          id={listId}
          className={classNames(contentClasses, overlay.floatingClasses, DROPDOWN_ENTER_CLASS)}
          style={overlay.floatingStyles}
          data-positioned={overlay.positioned}
          role={listRole}
          aria-labelledby={titleId}
          aria-hidden={isExpanded ? undefined : 'true'}
          data-tiger-menu-list=""
          data-tiger-submenu-popup=""
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}>
          {enhancedChildren}
        </ul>
      )

      if (!isExpanded) return null
      return popupPortal ? <OverlayPortal target={overlay.target}>{popup}</OverlayPortal> : popup
    }

    if (!hasRenderedInline) return null

    const isHidden = !isExpanded

    return (
      <div
        ref={submenuContentRef}
        className={submenuHeightTransitionClasses}
        aria-hidden={isHidden ? 'true' : undefined}
        data-tiger-menu-hidden={isHidden ? 'true' : undefined}
        data-tiger-submenu-motion="height"
        role="group">
        <ul
          id={listId}
          className={contentClasses}
          role={listRole}
          aria-labelledby={titleId}
          data-tiger-menu-list="">
          {enhancedChildren}
        </ul>
      </div>
    )
  }

  return (
    <li
      className={isPopup && !popupPortal ? 'relative' : ''}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      role="none"
      data-tiger-submenu=""
      data-child-selected={childSelected ? 'true' : undefined}>
      <button
        {...rest}
        ref={titleRef}
        id={titleId}
        type="button"
        className={titleClasses}
        style={{ ...indentStyle, ...style }}
        onClick={(event) => {
          handleTitleClick(event)
          rest.onClick?.(event)
        }}
        onKeyDown={(event) => {
          handleTitleKeyDown(event)
          rest.onKeyDown?.(event)
        }}
        role={titleRole}
        data-tiger-menuitem="true"
        data-tiger-menuitem-key={menuKeyId(itemKey)}
        data-tiger-submenu-title=""
        aria-expanded={isExpanded ? 'true' : 'false'}
        aria-haspopup={isPopup ? 'menu' : undefined}
        aria-controls={listId}
        aria-disabled={disabled ? true : undefined}
        data-state={isExpanded ? 'open' : 'closed'}
        disabled={disabled}
        tabIndex={disabled ? -1 : roving ? (isTabStop ? 0 : -1) : 0}>
        {renderTitle()}
      </button>
      {renderContent()}
    </li>
  )
}

SubMenu.displayName = 'SubMenu'
