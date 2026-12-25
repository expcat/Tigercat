import React, { forwardRef, useCallback, useEffect, useMemo, useRef } from 'react'
import {
  classNames,
  createProgrammaticScrollLock,
  createScrollSpyObserver,
  sectionScrollBehavior,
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
  mergeTigerLocale,
  resolveLinkHref,
  resolveScrollSpyContainer,
  resolveScrollSpyOffset,
  shouldActivateScrollSpyClick,
  activateScrollSpyClick,
  type ScrollSpyChangePayload,
  type ScrollSpyItem,
  type ScrollSpyKey,
  type ScrollSpyProps as CoreScrollSpyProps,
  type ProgrammaticScrollLock,
  type ScrollRootInput,
  type TigerLocale
} from '@expcat/tigercat-core'
import { useControlledState } from '../hooks/useControlledState'
import { useTigerConfig } from './tiger-config'

const EMPTY_ITEMS: ScrollSpyItem[] = []

export interface ScrollSpyProps
  extends
    Omit<CoreScrollSpyProps, 'className' | 'style'>,
    Omit<React.HTMLAttributes<HTMLElement>, 'children' | 'defaultValue' | 'onChange' | 'onClick'> {
  getContainer?: ScrollRootInput
  className?: string
  style?: React.CSSProperties
  locale?: Partial<TigerLocale>
  onActiveKeyChange?: (
    activeKey: ScrollSpyKey,
    item: ScrollSpyItem,
    payload: ScrollSpyChangePayload
  ) => void
  onClick?: (item: ScrollSpyItem, event: React.MouseEvent<HTMLElement>) => void
}

export const ScrollSpy = forwardRef<HTMLElement, ScrollSpyProps>(function ScrollSpy(
  {
    items = EMPTY_ITEMS,
    activeKey,
    defaultActiveKey,
    offsetTop = 0,
    targetOffset,
    bounds = 5,
    orientation = 'vertical',
    sticky = false,
    ariaLabel,
    getContainer,
    className,
    style,
    locale,
    onActiveKeyChange,
    onClick,
    ...rest
  },
  ref
) {
  const config = useTigerConfig()
  const labels = getScrollSpyLabels(mergeTigerLocale(config.locale, locale))
  const offset = resolveScrollSpyOffset(targetOffset, offsetTop)
  const [currentActiveKey, setActiveKey] = useControlledState<
    ScrollSpyKey | undefined,
    [ScrollSpyItem, ScrollSpyChangePayload]
  >({
    value: activeKey,
    defaultValue: getInitialScrollSpyActiveKey(items, undefined, defaultActiveKey),
    onChange: (key, item, payload) => {
      if (key !== undefined) onActiveKeyChange?.(key, item, payload)
    },
    postState: (key) => {
      if (activeKey !== undefined) return key
      const item = getScrollSpyItemByKey(items, key)
      if (item && !item.disabled) return key
      return getInitialScrollSpyActiveKey(items, undefined, defaultActiveKey)
    }
  })
  const flatItems = useMemo(() => flattenScrollSpyItems(items), [items])
  const depthMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const flat of flatItems) {
      const key = getScrollSpyKeyString(flat.key)
      if (!map.has(key)) map.set(key, flat.depth)
    }
    return map
  }, [flatItems])
  const activeKeyRef = useRef(currentActiveKey)
  activeKeyRef.current = currentActiveKey

  const hostRef = useRef<HTMLElement | null>(null)
  const setHostRef = (node: HTMLElement | null) => {
    hostRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }
  const getContainerRef = useRef(getContainer)
  getContainerRef.current = getContainer
  const itemsRef = useRef(items)
  itemsRef.current = items
  const resolveContainer = () =>
    resolveScrollSpyContainer(getContainerRef.current, hostRef.current, itemsRef.current)
  const scrollLockRef = useRef<ProgrammaticScrollLock | null>(null)
  const getScrollLock = useCallback((): ProgrammaticScrollLock => {
    if (!scrollLockRef.current) {
      scrollLockRef.current = createProgrammaticScrollLock(() => resolveContainer())
    }
    return scrollLockRef.current
  }, [])

  const emitActive = useCallback(
    (item: ScrollSpyItem, source: ScrollSpyChangePayload['source']) => {
      const nextKeyString = getScrollSpyKeyString(item.key)
      const current = activeKeyRef.current
      if (current !== undefined && nextKeyString === getScrollSpyKeyString(current)) return

      const payload = createScrollSpyPayload(item, source)
      setActiveKey(item.key, item, payload)
    },
    [setActiveKey]
  )

  const observerStopRef = useRef<(() => void) | null>(null)
  const boundObserverRef = useRef<{
    container: Window | Element
    bounds: number
    items: ScrollSpyItem[]
    offset: number
  } | null>(null)

  useEffect(() => {
    const container = resolveContainer()
    const prev = boundObserverRef.current
    if (
      observerStopRef.current &&
      prev &&
      prev.container === container &&
      prev.bounds === bounds &&
      prev.items === items &&
      prev.offset === offset
    ) {
      return
    }
    observerStopRef.current?.()
    boundObserverRef.current = { container, bounds, items, offset }
    observerStopRef.current = createScrollSpyObserver(items, {
      container,
      from: hostRef.current,
      offsetTop: offset,
      bounds,
      onChange: (item) => {
        if (scrollLockRef.current?.isLocked()) return
        emitActive(item, 'scroll')
      }
    })
  })

  useEffect(() => {
    return () => {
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

  const handleClick = useCallback(
    (item: ScrollSpyItem, event: React.MouseEvent<HTMLElement>) => {
      if (item.disabled) {
        event.preventDefault()
        return
      }
      const clickContainer = resolveContainer()
      const clickDoc =
        clickContainer && (clickContainer as Window).window === clickContainer
          ? (clickContainer as Window).document
          : ((clickContainer as HTMLElement | null)?.ownerDocument ?? null)
      if (!shouldActivateScrollSpyClick(item, event.nativeEvent, clickDoc)) return

      event.preventDefault()
      onClick?.(item, event)
      emitActive(item, 'click')
      getScrollLock().lock()
      activateScrollSpyClick(item, resolveContainer(), offset)
    },
    [emitActive, getScrollLock, offset, onClick]
  )

  function renderItems(list: ScrollSpyItem[], nested = false): React.ReactNode {
    return (
      <ul className={getScrollSpyListClasses(orientation, nested)} role="list">
        {list.map((item) => {
          const keyString = getScrollSpyKeyString(item.key)
          const isActive =
            currentActiveKey !== undefined && keyString === getScrollSpyKeyString(currentActiveKey)
          const hasChildren = Boolean(item.children?.length)
          const depth = depthMap.get(keyString) ?? 0
          const safeHref = resolveLinkHref(item.href, { disabled: item.disabled })
          const itemProps = {
            className: getScrollSpyItemClasses(isActive, item.disabled),
            'aria-current': isActive ? ('location' as const) : undefined,
            'aria-disabled': item.disabled || undefined,
            tabIndex: item.disabled ? -1 : undefined,
            'data-key': keyString
          }

          return (
            <li key={keyString} data-depth={depth}>
              {safeHref ? (
                <a {...itemProps} href={safeHref} onClick={(event) => handleClick(item, event)}>
                  {item.label}
                </a>
              ) : (
                <span {...itemProps}>{item.label}</span>
              )}
              {hasChildren ? renderItems(item.children ?? [], true) : null}
            </li>
          )
        })}
      </ul>
    )
  }

  const activeItem = getScrollSpyItemByKey(items, currentActiveKey)
  const sectionBehavior = useMemo(() => {
    void activeItem?.href
    void getContainer
    return sectionScrollBehavior()
  }, [activeItem?.href, getContainer])

  return (
    <nav
      {...rest}
      ref={setHostRef}
      className={classNames(getScrollSpyRootClasses(sticky, className))}
      style={getScrollSpyRootStyle(sticky, offset, style as Record<string, string | number>)}
      aria-label={ariaLabel ?? labels.ariaLabel}
      data-tiger-section-behavior={sectionBehavior}
      data-tiger-section-active={activeItem?.href ?? ''}>
      {renderItems(items)}
    </nav>
  )
})

export default ScrollSpy
