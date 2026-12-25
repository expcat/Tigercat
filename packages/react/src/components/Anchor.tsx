import React, {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useImperativeHandle
} from 'react'
import {
  classNames,
  anchorNestedListClasses,
  createAnchorObserver,
  sectionScrollBehavior,
  createProgrammaticScrollLock,
  findAnchorLinkElement,
  getAnchorInkActiveClasses,
  getAnchorInkContainerClasses,
  getAnchorInkStyle,
  getAnchorLabels,
  getAnchorLinkClasses,
  getAnchorLinkListClasses,
  getAnchorTargetElement,
  getAnchorWrapperClasses,
  getElementTextDirection,
  mergeTigerLocale,
  replaceAnchorHash,
  resolveActiveAnchorHref,
  resolveAnchorScrollContainer,
  resolveLinkAddress,
  scrollToAnchor,
  shouldHandleAnchorClick,
  sortAnchorHrefsByDocumentOrder,
  type AnchorDirection,
  type AnchorProps as CoreAnchorProps,
  type ProgrammaticScrollLock,
  type TigerLocale,
  type TigerLocaleAnchor
} from '@expcat/tigercat-core'
import { Affix } from './Affix'
import { useTigerConfig } from './tiger-config'

export interface AnchorContextValue {
  activeLink: string
  orientation: AnchorDirection
  registerLink: (href: string, node: Element) => void
  unregisterLink: (href: string, node: Element) => void
  handleLinkClick: (href: string, event: React.MouseEvent, targetAttr?: string) => void
}

const AnchorContext = createContext<AnchorContextValue | null>(null)

export function useAnchorContext(): AnchorContextValue | null {
  return useContext(AnchorContext)
}

export interface AnchorLinkProps extends Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  'href' | 'title'
> {
  href: string
  title?: React.ReactNode
  target?: string
  children?: React.ReactNode
}

export const AnchorLink: React.FC<AnchorLinkProps> = ({
  href,
  title,
  target,
  rel,
  className,
  children,
  onClick,
  ...props
}) => {
  const anchorContext = useAnchorContext()
  const nodeRef = useRef<HTMLAnchorElement>(null)
  const register = anchorContext?.registerLink
  const unregister = anchorContext?.unregisterLink

  const address = resolveLinkAddress({ href, target, rel })
  const safeHref = address.href

  useLayoutEffect(() => {
    const node = nodeRef.current
    if (!safeHref || !node || !register) return undefined
    register(safeHref, node)
    return () => {
      unregister?.(safeHref, node)
    }
  }, [safeHref, register, unregister])

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event)
    if (!anchorContext || !safeHref) return
    anchorContext.handleLinkClick(safeHref, event, address.target)
  }

  const isActive = anchorContext?.activeLink === safeHref
  const linkClasses = classNames(getAnchorLinkClasses(Boolean(isActive), className))
  const nested = title != null && children != null

  const link = (
    <a
      {...props}
      ref={nodeRef}
      href={safeHref}
      target={safeHref ? address.target : undefined}
      rel={safeHref ? address.rel : undefined}
      className={linkClasses}
      data-anchor-href={safeHref}
      aria-current={isActive ? 'location' : undefined}
      onClick={handleClick}>
      {nested ? title : (title ?? children)}
    </a>
  )

  if (!anchorContext) return link

  return (
    <li>
      {link}
      {nested ? <ul className={anchorNestedListClasses}>{children}</ul> : null}
    </li>
  )
}

export interface AnchorProps
  extends
    Omit<CoreAnchorProps, 'style' | 'onClick'>,
    Omit<React.HTMLAttributes<HTMLElement>, keyof CoreAnchorProps | 'onChange'> {
  onClick?: (event: React.MouseEvent, href: string) => void
  onChange?: (activeLink: string) => void
  children?: React.ReactNode
  style?: React.CSSProperties
  locale?: Partial<TigerLocale>
  labels?: Partial<TigerLocaleAnchor>
  'aria-label'?: string
}

export interface AnchorHandle {
  scrollTo: (href: string) => void
}

export const Anchor = forwardRef<AnchorHandle, AnchorProps>(function Anchor(
  {
    affix = true,
    bounds = 5,
    offsetTop = 0,
    showInkInFixed = true,
    targetOffset,
    getCurrentAnchor,
    getContainer,
    orientation = 'vertical',
    className,
    style,
    onClick,
    onChange,
    children,
    locale,
    labels,
    'aria-label': ariaLabel,
    ...rest
  },
  ref
) {
  const [activeLink, setActiveLink] = useState('')
  const activeLinkRef = useRef('')
  const [linkEntries, setLinkEntries] = useState<Array<{ href: string; node: Element }>>([])
  const anchorRef = useRef<HTMLElement | null>(null)
  const inkRef = useRef<HTMLDivElement>(null)
  const getContainerRef = useRef(getContainer)
  getContainerRef.current = getContainer
  const getCurrentAnchorRef = useRef(getCurrentAnchor)
  getCurrentAnchorRef.current = getCurrentAnchor
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const resolveContainer = () =>
    resolveAnchorScrollContainer(getContainerRef.current, anchorRef.current)
  const scrollLockRef = useRef<ProgrammaticScrollLock | null>(null)
  const getScrollLock = useCallback((): ProgrammaticScrollLock => {
    if (!scrollLockRef.current) {
      scrollLockRef.current = createProgrammaticScrollLock(() => resolveContainer())
    }
    return scrollLockRef.current
  }, [])

  const config = useTigerConfig()
  const mergedLocale = useMemo(
    () => mergeTigerLocale(config.locale, locale),
    [config.locale, locale]
  )
  const labelSet = getAnchorLabels(mergedLocale, labels)
  const navLabel = ariaLabel ?? labelSet.ariaLabel

  const scrollOffset = targetOffset ?? offsetTop
  const links = useMemo(() => sortAnchorHrefsByDocumentOrder(linkEntries), [linkEntries])

  const registerLink = useCallback((href: string, node: Element) => {
    setLinkEntries((prev) => {
      if (prev.some((entry) => entry.node === node)) {
        return prev.map((entry) => (entry.node === node ? { href, node } : entry))
      }
      return [...prev, { href, node }]
    })
  }, [])

  const unregisterLink = useCallback((href: string, node: Element) => {
    setLinkEntries((prev) => prev.filter((entry) => entry.node !== node || entry.href !== href))
  }, [])

  const applyActive = useCallback((href: string) => {
    const finalHref = resolveActiveAnchorHref(href, getCurrentAnchorRef.current)
    if (finalHref !== activeLinkRef.current) {
      activeLinkRef.current = finalHref
      setActiveLink(finalHref)
      onChangeRef.current?.(finalHref)
    }
    return finalHref
  }, [])

  const scrollTo = useCallback(
    (href: string) => {
      const container = resolveContainer()
      scrollToAnchor(href, container, scrollOffset)
    },
    [scrollOffset]
  )

  const handleLinkClick = useCallback(
    (href: string, event: React.MouseEvent, targetAttr?: string) => {
      const container = resolveContainer()
      const doc =
        container && (container as Window).window === container
          ? (container as Window).document
          : ((container as HTMLElement | null)?.ownerDocument ?? null)
      const hasTargetElement = Boolean(getAnchorTargetElement(href, doc))
      const canHandle = shouldHandleAnchorClick(event.nativeEvent, {
        target: targetAttr,
        hasTargetElement
      })
      onClick?.(event, href)
      if (event.defaultPrevented) {
        // Caller owns navigation (e.g. switches tabs); still reflect the click
        // intent so the highlight can follow once external state settles.
        applyActive(href)
        return
      }
      if (!canHandle) return
      event.preventDefault()
      const finalHref = applyActive(href)
      getScrollLock().lock()
      scrollTo(finalHref)
      replaceAnchorHash(finalHref, doc)
    },
    [applyActive, getScrollLock, onClick, scrollTo]
  )

  // Re-resolve the highlight when the consumer's getCurrentAnchor changes
  // identity (e.g. an external tab switch), so consumers do not have to
  // remount the anchor to sync aria-current.
  useEffect(() => {
    if (!getCurrentAnchor) return
    applyActive(activeLinkRef.current)
  }, [getCurrentAnchor, applyActive])

  const observerStopRef = useRef<(() => void) | null>(null)
  const boundObserverRef = useRef<{
    target: Window | Element
    bounds: number
    links: string[]
    scrollOffset: number
  } | null>(null)
  const observerUnmountedRef = useRef(false)
  const initialObserverPendingRef = useRef(true)
  const syncObserverRef = useRef<() => void>(() => {})

  syncObserverRef.current = () => {
    initialObserverPendingRef.current = false
    const container = resolveContainer()
    const isWin = Boolean(container && (container as Window).window === container)
    const target = isWin ? (container as Window) : (container as Element)
    const prev = boundObserverRef.current
    const sameLinks =
      prev !== null &&
      prev.links.length === links.length &&
      prev.links.every((href, index) => href === links[index])
    if (
      observerStopRef.current &&
      prev &&
      prev.target === target &&
      prev.bounds === bounds &&
      sameLinks &&
      prev.scrollOffset === scrollOffset
    ) {
      return
    }
    observerStopRef.current?.()
    const rootWindow = isWin
      ? (target as Window)
      : ((target as Element).ownerDocument?.defaultView ?? null)
    const root = isWin ? null : (target as Element)
    boundObserverRef.current = { target, bounds, links, scrollOffset }
    observerStopRef.current = createAnchorObserver(links, {
      offsetTop: scrollOffset,
      bounds,
      root,
      rootWindow,
      onChange: (newActiveLink) => {
        if (scrollLockRef.current?.isLocked()) return
        applyActive(newActiveLink)
      }
    })
  }

  useEffect(() => {
    if (initialObserverPendingRef.current) {
      queueMicrotask(() => {
        if (!observerUnmountedRef.current && initialObserverPendingRef.current) {
          syncObserverRef.current()
        }
      })
      return
    }
    syncObserverRef.current()
  })

  useEffect(() => {
    observerUnmountedRef.current = false
    return () => {
      observerUnmountedRef.current = true
      observerStopRef.current?.()
      observerStopRef.current = null
      boundObserverRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      scrollLockRef.current?.dispose()
      scrollLockRef.current = null
    }
  }, [])

  useLayoutEffect(() => {
    const ink = inkRef.current
    const root = anchorRef.current
    if (!ink || !root || !activeLink) return
    const activeLinkElement = findAnchorLinkElement(root, activeLink)
    if (!activeLinkElement) return
    const next = getAnchorInkStyle(
      orientation,
      activeLinkElement.getBoundingClientRect(),
      root.getBoundingClientRect(),
      getElementTextDirection(root)
    )
    ink.style.top = next.top
    ink.style.height = next.height
    ink.style.insetInlineStart = next.insetInlineStart
    ink.style.width = next.width
  }, [activeLink, orientation, links, showInkInFixed])

  const wrapperClasses = classNames(getAnchorWrapperClasses(className))
  const showInk = !affix || showInkInFixed

  useImperativeHandle(ref, () => ({ scrollTo }), [scrollTo])

  const setNavRef = (node: HTMLElement | null) => {
    anchorRef.current = node
  }

  const contextValue = useMemo<AnchorContextValue>(
    () => ({
      activeLink,
      orientation,
      registerLink,
      unregisterLink,
      handleLinkClick
    }),
    [activeLink, orientation, registerLink, unregisterLink, handleLinkClick]
  )

  const sectionBehavior = useMemo(() => {
    void activeLink
    return sectionScrollBehavior()
  }, [activeLink])

  const nav = (
    <nav
      {...rest}
      ref={setNavRef}
      className={wrapperClasses}
      style={style}
      aria-label={navLabel}
      data-tiger-section-behavior={sectionBehavior}
      data-tiger-section-active={activeLink}>
      {showInk && (
        <div className={getAnchorInkContainerClasses(orientation)}>
          <div ref={inkRef} className={getAnchorInkActiveClasses(orientation)} />
        </div>
      )}
      <ul className={getAnchorLinkListClasses(orientation)}>{children}</ul>
    </nav>
  )

  return (
    <AnchorContext.Provider value={contextValue}>
      {affix ? <Affix offsetTop={offsetTop}>{nav}</Affix> : nav}
    </AnchorContext.Provider>
  )
})

Anchor.displayName = 'Anchor'

export default Anchor
