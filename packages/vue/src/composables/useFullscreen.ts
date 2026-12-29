import {
  getCurrentInstance,
  onBeforeUnmount,
  onMounted,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter
} from 'vue'
import { isFullscreenSupported, type UseFullscreenOptions } from '@expcat/tigercat-core'
import { createFullscreenObserver } from '../../../core/src/internal/fullscreen-observer'

export type { UseFullscreenOptions }

export interface UseFullscreenReturn {
  isFullscreen: ReturnType<typeof ref<boolean>>
  supported: ReturnType<typeof ref<boolean>>
  enter: () => Promise<void>
  exit: () => Promise<void>
  toggle: () => Promise<void>
}

export function useFullscreen(
  options: MaybeRefOrGetter<UseFullscreenOptions> = {}
): UseFullscreenReturn {
  const getOptions = (): UseFullscreenOptions => toValue(options)
  const supported = ref(true)
  const isFullscreen = ref(false)
  const observer = createFullscreenObserver(
    getOptions,
    (value) => (supported.value = value),
    (value) => (isFullscreen.value = value)
  )

  if (getCurrentInstance()) {
    onMounted(() => {
      watch(observer.read, observer.update, { immediate: true })
    })
    onBeforeUnmount(observer.stop)
  } else if (typeof window !== 'undefined') {
    supported.value = isFullscreenSupported(observer.read().element)
  }

  return {
    isFullscreen,
    supported,
    enter: async () => observer.change('enter', getOptions()),
    exit: async () => observer.change('exit', getOptions()),
    toggle: async () => observer.change('toggle', getOptions())
  }
}
