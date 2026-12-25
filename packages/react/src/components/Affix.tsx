import React, {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  useMemo
} from 'react'
import {
  classNames,
  createAffixController,
  getAffixSentinelStyle,
  isSameScrollRoot,
  resolveScrollRoot,
  type AffixProps as CoreAffixProps,
  type AffixState,
  type ResolvedScrollRoot,
  AFFIX_UNPINNED_STATE
} from '@expcat/tigercat-core'

export interface AffixProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'>, CoreAffixProps {
  children?: React.ReactNode
  onChange?: (affixed: boolean) => void
}

export interface AffixHandle {
  getElement: () => HTMLElement | null
}

export const Affix = forwardRef<AffixHandle, AffixProps>(function Affix(
  {
    offsetTop = 0,
    offsetBottom,
    target,
    zIndex = 10,
    className,
    style,
    children,
    onChange,
    ...props
  },
  ref
) {
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const placeholderRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<AffixState>({ ...AFFIX_UNPINNED_STATE })
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const targetRef = useRef(target)
  targetRef.current = target
  const offsetTopRef = useRef(offsetTop)
  offsetTopRef.current = offsetTop
  const offsetBottomRef = useRef(offsetBottom)
  offsetBottomRef.current = offsetBottom
  const zIndexRef = useRef(zIndex)
  zIndexRef.current = zIndex
  const offsetsRef = useRef({ offsetTop, offsetBottom })

  const controllerRef = useRef<ReturnType<typeof createAffixController> | null>(null)
  const boundRootRef = useRef<ResolvedScrollRoot | null>(null)
  if (controllerRef.current === null) {
    controllerRef.current = createAffixController({
      getSentinel: () => sentinelRef.current,
      getPlaceholder: () => placeholderRef.current,
      getContent: () => wrapperRef.current,
      getTarget: () => targetRef.current,
      getOffsetTop: () => offsetTopRef.current,
      getOffsetBottom: () => offsetBottomRef.current,
      getZIndex: () => zIndexRef.current,
      onState: setState,
      onChange: (affixed) => onChangeRef.current?.(affixed)
    })
  }

  // Compare the live root after every commit: render-time refs do not reflect the
  // host `from` root, and stable getters can return a new root without key changes.
  useLayoutEffect(() => {
    const controller = controllerRef.current
    const prevOffsets = offsetsRef.current
    const offsetsChanged =
      prevOffsets.offsetTop !== offsetTop || prevOffsets.offsetBottom !== offsetBottom
    offsetsRef.current = { offsetTop, offsetBottom }
    if (offsetsChanged) {
      controller?.bind()
      boundRootRef.current = resolveScrollRoot(targetRef.current, {
        from: wrapperRef.current ?? sentinelRef.current
      })
      return
    }
    const next = resolveScrollRoot(targetRef.current, {
      from: wrapperRef.current ?? sentinelRef.current
    })
    if (boundRootRef.current && isSameScrollRoot(boundRootRef.current, next)) return
    controller?.bind()
    boundRootRef.current = next
  })

  useLayoutEffect(() => {
    return () => {
      controllerRef.current?.unbind()
      boundRootRef.current = null
    }
  }, [])

  useLayoutEffect(() => {
    controllerRef.current?.updateStyle()
  }, [zIndex])

  useLayoutEffect(() => {
    controllerRef.current?.observeFlow()
  })

  useImperativeHandle(ref, () => ({
    getElement: () => wrapperRef.current
  }))

  const setContentRef = (node: HTMLDivElement | null) => {
    wrapperRef.current = node
  }

  const wrapperClasses = useMemo(() => classNames(className), [className])
  const wrapperStyle = useMemo(
    () =>
      (state.affixed ? { ...style, ...(state.style as React.CSSProperties) } : style) as
        React.CSSProperties | undefined,
    [state.affixed, state.style, style]
  )

  const sentinel = <div ref={sentinelRef} aria-hidden="true" style={getAffixSentinelStyle()} />

  const content = (
    <div ref={setContentRef} className={wrapperClasses} style={wrapperStyle} {...props}>
      {children}
    </div>
  )

  const placeholder = state.affixed ? (
    <div
      ref={placeholderRef}
      aria-hidden="true"
      style={{
        width: state.placeholder.width,
        height: state.placeholder.height
      }}
    />
  ) : null

  if (offsetBottom !== undefined) {
    return (
      <div style={{ display: 'contents' }}>
        {placeholder}
        {content}
        {sentinel}
      </div>
    )
  }

  return (
    <div style={{ display: 'contents' }}>
      {sentinel}
      {placeholder}
      {content}
    </div>
  )
})

Affix.displayName = 'Affix'
