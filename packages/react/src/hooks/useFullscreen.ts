import { useCallback, useEffect, useRef, useState } from 'react'
import type { UseFullscreenOptions } from '@expcat/tigercat-core'
import { createFullscreenObserver } from '../../../core/src/internal/fullscreen-observer'

export type { UseFullscreenOptions }

export interface UseFullscreenReturn {
  isFullscreen: boolean
  supported: boolean
  enter: () => Promise<void>
  exit: () => Promise<void>
  toggle: () => Promise<void>
}

export function useFullscreen(options: UseFullscreenOptions = {}): UseFullscreenReturn {
  const optionsRef = useRef(options)
  optionsRef.current = options
  const [supported, setSupported] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const [observer] = useState(() =>
    createFullscreenObserver(() => optionsRef.current, setSupported, setIsFullscreen)
  )

  // Refs can move to another frame without changing the getter's identity.
  useEffect(() => {
    observer.update(observer.read())
  })
  useEffect(() => observer.stop, [observer])

  const enter = useCallback(() => observer.change('enter'), [observer])
  const exit = useCallback(() => observer.change('exit'), [observer])
  const toggle = useCallback(() => observer.change('toggle'), [observer])

  return { isFullscreen, supported, enter, exit, toggle }
}
