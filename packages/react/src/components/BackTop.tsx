import React, { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  classNames,
  createBackTopVisibilityController,
  getBackTopLabels,
  getBackTopOffsetStyle,
  getBackTopPositionClasses,
  getBackTopVisibilityClasses,
  getScrollRootEventTarget,
  mergeTigerLocale,
  resolveScrollRoot,
  scrollToTop,
  backTopIconPath,
  type BackTopProps as CoreBackTopProps,
  type TigerLocale,
  type TigerLocaleBackTop
} from '@expcat/tigercat-core'
import { useTigerConfig } from './tiger-config'

export interface BackTopProps
  extends CoreBackTopProps, Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void
  children?: React.ReactNode
  locale?: Partial<TigerLocale>
  labels?: Partial<TigerLocaleBackTop>
}

const DefaultIcon: React.FC = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={2}
    className="h-5 w-5"
    aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d={backTopIconPath} />
  </svg>
)

export const BackTop = forwardRef<HTMLButtonElement, BackTopProps>(function BackTop(
  {
    visibilityHeight = 400,
    target,
    behavior,
    position = 'auto',
    placement = 'bottom-right',
    offset,
    onClick,
    children,
    className,
    style,
    locale,
    labels,
    'aria-label': ariaLabel,
    ...props
  },
  ref
) {
  const [visible, setVisible] = useState(false)
  const config = useTigerConfig()
  const mergedLocale = useMemo(
    () => mergeTigerLocale(config.locale, locale),
    [config.locale, locale]
  )
  const labelSet = getBackTopLabels(mergedLocale, labels)

  const hostRef = useRef<HTMLButtonElement | null>(null)
  const setHostRef = (node: HTMLButtonElement | null) => {
    hostRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }
  const resolved = resolveScrollRoot(target, { from: hostRef.current })
  const resolvedKey = resolved.isWindow ? (resolved.target ?? 'window') : resolved.target
  const visibilityHeightRef = useRef(visibilityHeight)
  visibilityHeightRef.current = visibilityHeight
  const controllerRef = useRef<ReturnType<typeof createBackTopVisibilityController> | undefined>(
    undefined
  )
  const boundTargetRef = useRef<EventTarget | null>(null)
  const firstVisibilityEffectRef = useRef(true)

  useEffect(() => {
    void resolvedKey
    const root = resolveScrollRoot(target, { from: hostRef.current })
    const eventTarget = getScrollRootEventTarget(root)
    const scrollNode = root.target
    if (!eventTarget || !scrollNode) return undefined
    if (boundTargetRef.current === eventTarget && controllerRef.current) return undefined
    if (boundTargetRef.current && controllerRef.current) {
      boundTargetRef.current.removeEventListener('scroll', controllerRef.current.schedule)
    }
    controllerRef.current?.cancel()

    const visibilityController = createBackTopVisibilityController({
      target: scrollNode as HTMLElement | Window,
      getVisibilityHeight: () => visibilityHeightRef.current,
      onChange: setVisible
    })
    controllerRef.current = visibilityController
    boundTargetRef.current = eventTarget
    eventTarget.addEventListener('scroll', visibilityController.schedule, { passive: true })
    visibilityController.update()
    return undefined
  }, [resolvedKey, target])

  useEffect(() => {
    return () => {
      const controller = controllerRef.current
      if (boundTargetRef.current && controller) {
        boundTargetRef.current.removeEventListener('scroll', controller.schedule)
      }
      controller?.cancel()
      controllerRef.current = undefined
      boundTargetRef.current = null
    }
  }, [])

  useEffect(() => {
    if (firstVisibilityEffectRef.current) {
      firstVisibilityEffectRef.current = false
      return
    }
    controllerRef.current?.update()
  }, [visibilityHeight])

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const root = resolveScrollRoot(target, { from: hostRef.current })
      if (root.target) scrollToTop(root.target as HTMLElement | Window, behavior)
      onClick?.(event)
    },
    [target, behavior, onClick]
  )

  const buttonClasses = useMemo(
    () =>
      classNames(
        getBackTopPositionClasses({ position, placement }),
        getBackTopVisibilityClasses(visible),
        className
      ),
    [position, placement, visible, className]
  )

  const buttonStyle = useMemo(() => {
    const offsetStyle = getBackTopOffsetStyle(position, placement, offset)
    return offsetStyle ? { ...offsetStyle, ...style } : style
  }, [position, placement, offset, style])

  const hasChildren = children != null && children !== false && children !== ''
  const resolvedAriaLabel =
    typeof ariaLabel === 'string' && ariaLabel.trim()
      ? ariaLabel
      : hasChildren
        ? undefined
        : labelSet.ariaLabel

  return (
    <button
      {...props}
      ref={setHostRef}
      type="button"
      className={buttonClasses}
      style={buttonStyle}
      aria-label={resolvedAriaLabel}
      aria-hidden={visible ? undefined : true}
      tabIndex={visible ? 0 : -1}
      onClick={handleClick}>
      {hasChildren ? children : <DefaultIcon />}
    </button>
  )
})

BackTop.displayName = 'BackTop'

export default BackTop
