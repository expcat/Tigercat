import React, { forwardRef, useCallback, useLayoutEffect, useRef, useState } from 'react'
import {
  getMarqueeCloneAttributes,
  getMarqueeContentClasses,
  getMarqueeContentStyle,
  getMarqueeRootClasses,
  getMarqueeTrackClasses,
  getMarqueeTrackStyle,
  isMarqueeFocusInside,
  isMarqueePaused,
  resolveMarqueeAriaLabel,
  resolveMarqueeDirection,
  resolveMarqueePauseOnFocus,
  resolveMarqueePauseOnHover,
  resolveMarqueeRegion,
  resolveMarqueeRepeat,
  type MarqueeProps as CoreMarqueeProps
} from '@expcat/tigercat-core'
import { createMarqueeCloneSync } from '../../../core/src/internal/marquee-clone-sync'
import {
  createMarqueeScrollFocus,
  type MarqueeScrollFocusController
} from '../../../core/src/internal/marquee-scroll-focus'

export interface MarqueeProps
  extends
    Omit<CoreMarqueeProps, 'style'>,
    Omit<React.ComponentPropsWithoutRef<'div'>, keyof CoreMarqueeProps> {
  children?: React.ReactNode
  style?: React.CSSProperties
}

export const Marquee = forwardRef<HTMLDivElement, MarqueeProps>(
  (
    {
      direction,
      duration,
      pauseOnHover,
      pauseOnFocus,
      paused: pausedProp,
      gap,
      repeat,
      edgeFade = false,
      ariaLabel,
      locale: _locale,
      labels: labelsOverride,
      className,
      style,
      children,
      onMouseEnter,
      onMouseLeave,
      onFocus,
      onBlur,
      ...rest
    },
    ref
  ) => {
    const trackRef = useRef<HTMLDivElement>(null)
    const rootRef = useRef<HTMLDivElement | null>(null)
    const cloneSyncRef = useRef<ReturnType<typeof createMarqueeCloneSync> | null>(null)
    const scrollFocusRef = useRef<MarqueeScrollFocusController | null>(null)
    const [hovered, setHovered] = useState(false)
    const [focused, setFocused] = useState(false)
    const resolvedDirection = resolveMarqueeDirection(direction)
    const resolvedPauseOnHover = resolveMarqueePauseOnHover(pauseOnHover)
    const resolvedPauseOnFocus = resolveMarqueePauseOnFocus(pauseOnFocus)
    const copies = resolveMarqueeRepeat(repeat)
    const paused = isMarqueePaused({
      paused: pausedProp,
      pauseOnHover: resolvedPauseOnHover,
      pauseOnFocus: resolvedPauseOnFocus,
      hovered,
      focused
    })
    const { 'aria-label': ariaLabelAttr, 'aria-labelledby': ariaLabelledByAttr, ...domProps } = rest
    const userTabIndex =
      domProps.tabIndex !== undefined
        ? domProps.tabIndex
        : (domProps as Record<string, unknown>).tabindex
    const userTabIndexRef = useRef(userTabIndex)
    userTabIndexRef.current = userTabIndex
    const labelledBy = typeof ariaLabelledByAttr === 'string' ? ariaLabelledByAttr : undefined
    const dedicatedAria =
      (typeof ariaLabelAttr === 'string' ? ariaLabelAttr : undefined) ??
      ariaLabel ??
      resolveMarqueeAriaLabel(labelsOverride?.ariaLabel)
    const region = resolveMarqueeRegion({
      ariaLabel: dedicatedAria,
      labelledBy
    })
    useLayoutEffect(() => {
      const controller = createMarqueeCloneSync(trackRef.current)
      cloneSyncRef.current = controller
      return () => {
        controller.stop()
        if (cloneSyncRef.current === controller) cloneSyncRef.current = null
      }
    }, [])

    useLayoutEffect(() => {
      cloneSyncRef.current?.syncOnCommit(copies)
    })

    useLayoutEffect(() => {
      const controller = createMarqueeScrollFocus({
        root: () => rootRef.current,
        track: () => trackRef.current,
        canAutoTab: () => userTabIndexRef.current === undefined
      })
      scrollFocusRef.current = controller
      controller.sync()
      return () => {
        controller.stop()
        if (scrollFocusRef.current === controller) scrollFocusRef.current = null
      }
    }, [])

    useLayoutEffect(() => {
      scrollFocusRef.current?.sync()
    })

    const setRootRef = useCallback(
      (node: HTMLDivElement | null) => {
        rootRef.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) ref.current = node
      },
      [ref]
    )

    const handleMouseEnter = useCallback(
      (event: React.MouseEvent<HTMLDivElement>) => {
        setHovered(true)
        onMouseEnter?.(event)
      },
      [onMouseEnter]
    )

    const handleMouseLeave = useCallback(
      (event: React.MouseEvent<HTMLDivElement>) => {
        setHovered(false)
        onMouseLeave?.(event)
      },
      [onMouseLeave]
    )

    const handleFocus = useCallback(
      (event: React.FocusEvent<HTMLDivElement>) => {
        setFocused(true)
        onFocus?.(event)
      },
      [onFocus]
    )

    const handleBlur = useCallback(
      (event: React.FocusEvent<HTMLDivElement>) => {
        if (!isMarqueeFocusInside(event.currentTarget, event.relatedTarget)) {
          setFocused(false)
        }
        onBlur?.(event)
      },
      [onBlur]
    )

    return (
      <div
        {...domProps}
        ref={setRootRef}
        role={region.role}
        aria-label={region.ariaLabel}
        aria-labelledby={typeof ariaLabelledByAttr === 'string' ? ariaLabelledByAttr : undefined}
        data-marquee=""
        data-marquee-direction={resolvedDirection}
        data-marquee-paused={paused ? 'true' : 'false'}
        data-marquee-pause-on-hover={resolvedPauseOnHover ? 'true' : 'false'}
        data-marquee-pause-on-focus={resolvedPauseOnFocus ? 'true' : 'false'}
        className={getMarqueeRootClasses({
          direction: resolvedDirection,
          pauseOnHover: resolvedPauseOnHover,
          pauseOnFocus: resolvedPauseOnFocus,
          paused: pausedProp,
          repeat: copies,
          edgeFade,
          className
        })}
        style={style}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onFocus={handleFocus}
        onBlur={handleBlur}>
        <div
          ref={trackRef}
          data-marquee-track=""
          className={getMarqueeTrackClasses(resolvedDirection)}
          style={getMarqueeTrackStyle({ duration, gap, repeat: copies })}>
          <div
            className={getMarqueeContentClasses({ direction: resolvedDirection })}
            data-marquee-content="">
            {children}
          </div>
          {copies > 1
            ? Array.from({ length: copies - 1 }, (_, index) => (
                <div
                  key={`clone-${index + 1}`}
                  className={getMarqueeContentClasses({
                    direction: resolvedDirection,
                    clone: true
                  })}
                  data-marquee-content=""
                  style={getMarqueeContentStyle({ clone: true, index: index + 1 })}
                  {...getMarqueeCloneAttributes()}
                />
              ))
            : null}
        </div>
      </div>
    )
  }
)
Marquee.displayName = 'Marquee'

export default Marquee
