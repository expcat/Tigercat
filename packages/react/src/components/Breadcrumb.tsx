import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  forwardRef
} from 'react'
import { icon20ViewBox } from '@expcat/tigercat-core/icons/picker'
import {
  classNames,
  breadcrumbContainerClasses,
  breadcrumbEllipsisClasses,
  breadcrumbExtraClasses,
  breadcrumbListClasses,
  getBreadcrumbItemClasses,
  getBreadcrumbLinkClasses,
  getBreadcrumbSeparatorClasses,
  getBreadcrumbSlots,
  getBreadcrumbCollapsedItems,
  breadcrumbCollapsedMenuItems,
  getSeparatorKind,
  getSeparatorContent,
  resolveBreadcrumbItemCurrent,
  resolveLinkAddress,
  mergeTigerLocale,
  getBreadcrumbLabels,
  focusMenuItem,
  getOverlayTriggerKeyboardAction,
  handleMenuNavigation,
  type BreadcrumbItemProps as CoreBreadcrumbItemProps,
  type BreadcrumbProps as CoreBreadcrumbProps,
  type BreadcrumbSeparator,
  type TigerLocale,
  type TigerLocaleBreadcrumb
} from '@expcat/tigercat-core'
import { chevronLeftSolidIcon20PathD } from '@expcat/tigercat-core/icons/picker'
import { useTigerConfig } from './tiger-config'

export interface BreadcrumbContextValue {
  separator: BreadcrumbSeparator
}

const BreadcrumbContext = createContext<BreadcrumbContextValue | null>(null)

export function useBreadcrumbContext(): BreadcrumbContextValue | null {
  return useContext(BreadcrumbContext)
}

function renderBreadcrumbItemContent(
  icon: React.ReactNode,
  children: React.ReactNode
): React.ReactNode {
  return icon != null ? (
    <>
      <span className="inline-flex">{icon}</span>
      {children}
    </>
  ) : (
    children
  )
}

function SeparatorMark({ separator }: { separator: BreadcrumbSeparator }) {
  const kind = getSeparatorKind(separator)
  const classes = getBreadcrumbSeparatorClasses()
  if (kind === 'arrow' || kind === 'chevron') {
    return (
      <span className={classes} aria-hidden="true">
        <svg
          className={`h-3.5 w-3.5 ${kind === 'arrow' ? '-scale-x-100 rtl:scale-x-100' : 'rtl:-scale-x-100'}`}
          viewBox={icon20ViewBox}
          fill="currentColor">
          <path fillRule="evenodd" d={chevronLeftSolidIcon20PathD} clipRule="evenodd" />
        </svg>
      </span>
    )
  }
  return (
    <span className={classes} aria-hidden="true">
      {getSeparatorContent(separator)}
    </span>
  )
}

export interface BreadcrumbItemProps
  extends
    Omit<CoreBreadcrumbItemProps, 'style' | 'icon'>,
    Omit<React.LiHTMLAttributes<HTMLLIElement>, 'onClick' | 'children'> {
  onClick?: (event: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => void
  style?: React.CSSProperties
  children?: React.ReactNode
  icon?: React.ReactNode
  /** @internal */
  isLast?: boolean
  /** @internal */
  trailing?: React.ReactNode
}

export const BreadcrumbItem = forwardRef<HTMLLIElement, BreadcrumbItemProps>(
  (
    {
      href,
      target,
      rel,
      current,
      separator: _separator,
      className,
      style,
      onClick,
      children,
      icon,
      isLast = false,
      trailing,
      ...props
    },
    ref
  ) => {
    const isCurrent = resolveBreadcrumbItemCurrent(current, isLast)
    const itemClasses = getBreadcrumbItemClasses(className)
    const linkClasses = getBreadcrumbLinkClasses(isCurrent)

    const handleClick = useCallback(
      (event: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => {
        if (isCurrent) return
        onClick?.(event)
      },
      [isCurrent, onClick]
    )

    const address = resolveLinkAddress({ href, target, rel })
    const contentElements = renderBreadcrumbItemContent(icon, children)

    let control: React.ReactNode
    if (isCurrent) {
      control = (
        <span className={linkClasses} aria-current="page">
          {contentElements}
        </span>
      )
    } else if (address.href) {
      control = (
        <a
          className={linkClasses}
          href={address.href}
          target={address.target}
          rel={address.rel}
          onClick={handleClick}>
          {contentElements}
        </a>
      )
    } else if (onClick) {
      control = (
        <button type="button" className={linkClasses} onClick={handleClick}>
          {contentElements}
        </button>
      )
    } else {
      control = <span className={getBreadcrumbLinkClasses(true)}>{contentElements}</span>
    }

    return (
      <li ref={ref} className={itemClasses} style={style} {...props}>
        {control}
        {trailing}
      </li>
    )
  }
)
BreadcrumbItem.displayName = 'BreadcrumbItem'

export interface BreadcrumbProps
  extends
    Omit<CoreBreadcrumbProps, 'style' | 'extra'>,
    Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  extra?: React.ReactNode
  children?: React.ReactNode
  locale?: Partial<TigerLocale>
  labels?: Partial<TigerLocaleBreadcrumb>
}

export const Breadcrumb = forwardRef<HTMLElement, BreadcrumbProps>(
  (
    {
      separator = '/',
      maxItems,
      className,
      style,
      extra,
      children,
      locale,
      labels: labelsOverride,
      ...props
    },
    ref
  ) => {
    const { 'aria-label': ariaLabelProp, ...rest } = props
    const config = useTigerConfig()
    const mergedLocale = useMemo(
      () => mergeTigerLocale(config.locale, locale),
      [config.locale, locale]
    )
    const labels = useMemo(
      () => getBreadcrumbLabels(mergedLocale, labelsOverride),
      [mergedLocale, labelsOverride]
    )
    const items = useMemo(() => React.Children.toArray(children), [children])
    const itemSignature = items
      .map((item) => (React.isValidElement(item) ? String(item.key ?? '') : ''))
      .join('|')
    const [expanded, setExpanded] = useState(false)
    const triggerRef = useRef<HTMLButtonElement>(null)
    const menuRef = useRef<HTMLDivElement>(null)
    const focusEdgeRef = useRef<'first' | 'last'>('first')
    const tabbingOutRef = useRef(false)

    useEffect(() => {
      if (expanded && menuRef.current) focusMenuItem(menuRef.current, focusEdgeRef.current)
    }, [expanded])

    const closeMenu = () => {
      setExpanded(false)
      triggerRef.current?.focus()
    }

    const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
      const action = getOverlayTriggerKeyboardAction(event.nativeEvent, {
        kind: 'menu',
        open: expanded
      })
      if (!action) return
      event.preventDefault()
      event.stopPropagation()
      if (action === 'close') {
        closeMenu()
        return
      }
      focusEdgeRef.current = action === 'open-last' ? 'last' : 'first'
      if (expanded && menuRef.current) focusMenuItem(menuRef.current, focusEdgeRef.current)
      else setExpanded(true)
    }

    const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Tab') {
        tabbingOutRef.current = true
      } else if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeMenu()
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        const item = (event.target as HTMLElement).closest<HTMLElement>('[role="menuitem"]')
        item?.click()
      } else if (menuRef.current && handleMenuNavigation(menuRef.current, event.nativeEvent)) {
        event.stopPropagation()
      }
    }

    useEffect(() => {
      setExpanded(false)
    }, [itemSignature, maxItems])

    const hasExtra = extra != null
    const containerClasses = classNames(breadcrumbContainerClasses, hasExtra && 'w-full', className)
    const contextValue = useMemo<BreadcrumbContextValue>(() => ({ separator }), [separator])
    const slots = getBreadcrumbSlots(items.length, maxItems, false)

    const rendered = slots.map((slot, index) => {
      const nodes: React.ReactNode[] = []
      if (slot.type === 'ellipsis') {
        const collapsed = expanded
          ? getBreadcrumbCollapsedItems(items.length, maxItems ?? items.length).collapsed
          : []
        const collapsedContent: React.ReactNode[] = []
        const menuEntries = breadcrumbCollapsedMenuItems(
          collapsed.map((itemIndex) => {
            const child = items[itemIndex]
            const childProps = React.isValidElement<BreadcrumbItemProps>(child)
              ? child.props
              : undefined
            const href = typeof childProps?.href === 'string' ? childProps.href : undefined
            const children = childProps?.children
            const hasContent =
              childProps?.icon != null ||
              React.Children.toArray(children).some((part) => part !== '')
            collapsedContent.push(
              hasContent ? renderBreadcrumbItemContent(childProps?.icon, children) : undefined
            )
            return { key: itemIndex, label: href || String(itemIndex), href }
          })
        )
        nodes.push(
          <li
            key="__tiger-breadcrumb-ellipsis"
            className={getBreadcrumbItemClasses()}
            onBlur={(event) => {
              if (tabbingOutRef.current || !event.currentTarget.contains(event.relatedTarget)) {
                setExpanded(false)
                tabbingOutRef.current = false
              }
            }}>
            <button
              ref={triggerRef}
              type="button"
              className={breadcrumbEllipsisClasses}
              aria-label={labels.expandAriaLabel}
              aria-expanded={expanded}
              aria-haspopup="menu"
              onKeyDown={handleTriggerKeyDown}
              onClick={() => {
                focusEdgeRef.current = 'first'
                setExpanded((open) => !open)
              }}>
              ...
            </button>
            {expanded ? (
              <div
                ref={menuRef}
                role="menu"
                data-tiger-breadcrumb-menu=""
                onKeyDown={handleMenuKeyDown}
                onClick={closeMenu}>
                {menuEntries.map((entry, index) => {
                  const child = items[Number(entry.key)]
                  const childProps = React.isValidElement<BreadcrumbItemProps>(child)
                    ? child.props
                    : undefined
                  const address = resolveLinkAddress({
                    href: entry.href,
                    target: childProps?.target,
                    rel: childProps?.rel
                  })
                  return (
                    <a
                      key={entry.key}
                      role="menuitem"
                      tabIndex={-1}
                      {...address}
                      aria-current={childProps?.current === true ? 'page' : undefined}
                      onClick={childProps?.current ? undefined : childProps?.onClick}>
                      {collapsedContent[index] ?? entry.label}
                    </a>
                  )
                })}
              </div>
            ) : null}
            {index !== slots.length - 1 ? <SeparatorMark separator={separator} /> : null}
          </li>
        )
      } else {
        const child = items[slot.index]
        const isLast = slot.index === items.length - 1
        const childSeparator = React.isValidElement(child)
          ? (child.props as { separator?: BreadcrumbSeparator }).separator
          : undefined
        const trailing =
          index !== slots.length - 1 ? (
            <SeparatorMark separator={childSeparator ?? separator} />
          ) : null
        nodes.push(
          React.isValidElement(child)
            ? React.cloneElement(child as React.ReactElement<BreadcrumbItemProps>, {
                key: child.key ?? slot.index,
                isLast,
                trailing
              })
            : child
        )
      }
      return nodes
    })

    const nav = (
      <nav
        ref={ref}
        className={hasExtra ? undefined : containerClasses}
        aria-label={ariaLabelProp ?? labels.ariaLabel}
        style={hasExtra ? undefined : style}
        {...rest}>
        <ol
          className={
            hasExtra ? breadcrumbListClasses : classNames(breadcrumbListClasses, 'w-full')
          }>
          {rendered}
        </ol>
      </nav>
    )

    if (!hasExtra) {
      return <BreadcrumbContext.Provider value={contextValue}>{nav}</BreadcrumbContext.Provider>
    }

    return (
      <BreadcrumbContext.Provider value={contextValue}>
        <div className={containerClasses} style={style}>
          {nav}
          <div className={breadcrumbExtraClasses}>{extra}</div>
        </div>
      </BreadcrumbContext.Provider>
    )
  }
)
Breadcrumb.displayName = 'Breadcrumb'
