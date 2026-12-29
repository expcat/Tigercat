import React, { useCallback } from 'react'
import {
  classNames,
  getSecureRel,
  resolveLinkHref,
  getMenuButtons,
  getMenuItemClasses,
  getMenuItemIndent,
  getMenuNavigationKeys,
  isKeySelected,
  isMenuRoving,
  isTypeaheadCharacter,
  menuKeyId,
  markTypeaheadMatch,
  menuCollapsedTooltip,
  nextMenuRovingKey,
  normalizeMenuItemBadge,
  parseMenuKeyId,
  sameMenuKey,
  shouldIndentMenuItem
} from '@expcat/tigercat-core'
import { Badge } from '../Badge'
import { Tooltip } from '../Tooltip'
import { useMenuContext, useSubMenuScope, warnMissingMenuContext } from './context'
import { getReactMenuPlainText, renderCollapsedLabel, renderMenuIcon } from './render'
import type { MenuItemProps } from './types'

export const MenuItem: React.FC<MenuItemProps> = ({
  itemKey,
  disabled = false,
  icon,
  href,
  className,
  style,
  onClick,
  onKeyDown,
  children,
  level = 0,
  collapsed: collapsedOverride,
  badge,
  shortcut,
  ...rest
}) => {
  const menuContext = useMenuContext()
  const submenuScope = useSubMenuScope()

  if (!menuContext) {
    warnMissingMenuContext('MenuItem')
  }

  const isSelected = !!menuContext && isKeySelected(itemKey, menuContext.selectedKeys)
  const effectiveCollapsed = collapsedOverride ?? (menuContext ? menuContext.collapsed : false)
  const inPopup = Boolean(submenuScope?.popup)
  const usesMenuRole = Boolean(menuContext)
  const roving = Boolean(
    menuContext && isMenuRoving(menuContext.mode, { popup: inPopup, isRoot: !submenuScope })
  )
  const layerStop = submenuScope?.tabStopKey ?? menuContext?.tabStopKey
  const setLayerStop = submenuScope?.setTabStopKey ?? menuContext?.setTabStopKey
  const isTabStop = !disabled && (!roving || (layerStop != null && sameMenuKey(itemKey, layerStop)))

  const itemClasses = classNames(
    menuContext
      ? getMenuItemClasses(isSelected, disabled, menuContext.theme, effectiveCollapsed)
      : 'flex items-center px-4 py-2 cursor-pointer transition-colors duration-200',
    className
  )

  const indentStyle: React.CSSProperties =
    menuContext && shouldIndentMenuItem(menuContext.mode, level)
      ? getMenuItemIndent(level, menuContext.inlineIndent)
      : {}

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      onClick?.(event)
      if (event.defaultPrevented || disabled || !menuContext) return
      menuContext.handleSelect(itemKey)
    },
    [disabled, menuContext, itemKey, onClick]
  )

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      onKeyDown?.(event)
      if (event.defaultPrevented || disabled || !menuContext) return
      const current = event.currentTarget
      const typeaheadList = current.closest<HTMLElement>('ul[data-tiger-menu-list]')
      if (typeaheadList && isTypeaheadCharacter(event.key, event)) {
        const nodes = getMenuButtons(typeaheadList)
        const hit = menuContext.typeahead.push(
          event.key,
          nodes.map((node) => (node.textContent ?? '').trim()),
          Math.max(0, nodes.indexOf(current))
        )
        if (hit && hit.index >= 0) {
          event.preventDefault()
          markTypeaheadMatch(nodes, hit.index)
          const next = nodes[hit.index]
          const key = next?.getAttribute('data-tiger-menuitem-key')
          if (key != null) setLayerStop?.(parseMenuKeyId(key))
          next?.focus()
          return
        }
      }
      const currentTarget = current
      const rootMenu = current.closest('[data-tiger-menu-root="true"]') as HTMLElement | null
      const isRoot = Boolean(rootMenu && current.closest('[data-tiger-menu-list]') === rootMenu)
      const { nextKey, prevKey, closeKey } = getMenuNavigationKeys(
        menuContext.mode,
        isRoot,
        menuContext.dir
      )

      const move = (delta: 1 | -1 | 'start' | 'end') => {
        const list = currentTarget.closest<HTMLElement>('ul[data-tiger-menu-list]')
        if (!list || !setLayerStop) return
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

      if ((event.key === 'Escape' || event.key === closeKey) && submenuScope) {
        event.preventDefault()
        submenuScope.close()
        submenuScope.titleRef.current?.focus()
      }
    },
    [disabled, itemKey, menuContext, onKeyDown, setLayerStop, submenuScope]
  )

  const label = getReactMenuPlainText(children)
  const badgeModel = normalizeMenuItemBadge(badge)
  const labelContent = (
    <>
      {renderMenuIcon(icon, effectiveCollapsed)}
      {effectiveCollapsed ? (
        renderCollapsedLabel(label, icon)
      ) : (
        <span className="min-w-0 flex-1">{children}</span>
      )}
    </>
  )
  const badgeContent = badgeModel ? (
    <Badge
      className={effectiveCollapsed ? undefined : 'ms-2 shrink-0'}
      content={badgeModel.content}
      type={badgeModel.type}
      variant={typeof badge === 'object' ? badge.variant : undefined}
      size={effectiveCollapsed ? 'sm' : 'md'}
    />
  ) : null
  const content = (
    <>
      {effectiveCollapsed && badgeContent ? (
        <span className="inline-flex flex-col items-center gap-1">
          {labelContent}
          {badgeContent}
        </span>
      ) : (
        labelContent
      )}
      {!effectiveCollapsed ? badgeContent : null}
      {!effectiveCollapsed && shortcut ? (
        <span
          data-tiger-menu-shortcut=""
          className="ms-auto text-xs text-[var(--tiger-text-secondary)]">
          {shortcut}
        </span>
      ) : null}
    </>
  )
  const collapsedTip = menuCollapsedTooltip(effectiveCollapsed, label)

  const { target, rel, ...itemRest } = rest as React.AnchorHTMLAttributes<HTMLAnchorElement>
  const safeHref = resolveLinkHref(href, { disabled })
  const shared = {
    className: itemClasses,
    style: { ...style, ...indentStyle },
    'data-tiger-menuitem': 'true' as const,
    'data-tiger-menuitem-key': menuKeyId(itemKey),
    'data-tiger-selected': isSelected ? 'true' : 'false',
    'aria-disabled': disabled ? true : undefined,
    tabIndex: disabled ? -1 : roving ? (isTabStop ? 0 : -1) : 0,
    onClick: handleClick,
    onKeyDown: handleKeyDown,
    ...itemRest
  }

  const role = usesMenuRole ? ('menuitem' as const) : undefined
  const wrapperRole = usesMenuRole ? ('none' as const) : undefined

  const control = safeHref ? (
    <a
      {...shared}
      href={safeHref}
      target={target}
      rel={getSecureRel(target, rel)}
      role={role}
      aria-current={isSelected ? 'page' : undefined}
      aria-disabled={disabled ? true : undefined}>
      {content}
    </a>
  ) : (
    <button
      {...(shared as unknown as React.ButtonHTMLAttributes<HTMLButtonElement>)}
      type="button"
      role={role}
      disabled={disabled}>
      {content}
    </button>
  )

  return (
    <li role={wrapperRole}>
      {collapsedTip ? (
        <Tooltip asChild className="w-full" content={collapsedTip} trigger="hover">
          {control}
        </Tooltip>
      ) : (
        control
      )}
    </li>
  )
}

MenuItem.displayName = 'MenuItem'
