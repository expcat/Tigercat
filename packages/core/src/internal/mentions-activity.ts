import type { MentionOption } from '../types/mentions'
import { getInitialMentionsActiveIndex, type MentionQuery } from '../utils/mentions-utils'

export function isSameMentionQuery(current: MentionQuery | null, previous: MentionQuery): boolean {
  return (
    current?.startPos === previous.startPos &&
    current.prefix === previous.prefix &&
    current.query === previous.query
  )
}

export function getRefreshedMentionIndex(
  options: readonly MentionOption[],
  index: number,
  previous?: readonly MentionOption[]
): number {
  const current = options[index]
  const previousOption = previous?.[index]
  if (previousOption) {
    const matches = (option: MentionOption) =>
      previousOption.id == null
        ? option.id == null && option.value === previousOption.value
        : option.id === previousOption.id
    if (current && !current.disabled && matches(current)) return index

    // Ambiguous identities retain the previous positional behavior.
    const first = options.findIndex(matches)
    if (
      !previous?.some((option, i) => i !== index && matches(option)) &&
      !options.some((option, i) => i !== first && matches(option))
    ) {
      return first !== -1 && !options[first].disabled
        ? first
        : getInitialMentionsActiveIndex(options)
    }
  }
  return current && !current.disabled ? index : getInitialMentionsActiveIndex(options)
}

interface MentionPointerActivity {
  reset(): void
  preserveOnRefresh(
    dropdown: () => HTMLElement | null,
    previous: readonly MentionOption[],
    next: readonly MentionOption[]
  ): void
  enter(event: MouseEvent, row: HTMLElement): boolean
  move(event: MouseEvent): boolean
  leave(event: MouseEvent): void
}

export function createMentionPointerActivity(): MentionPointerActivity {
  let point: { x: number; y: number } | undefined
  let refresh:
    | { list: HTMLElement; document: Document; left: number; top: number; scrollTop: number }
    | undefined

  function samePoint(event: MouseEvent): boolean {
    return point?.x === event.clientX && point.y === event.clientY
  }

  function reset(): void {
    point = undefined
    clearRefresh()
  }

  function clearRefresh(): void {
    refresh?.document.removeEventListener('mousemove', resetOnOutsideMove, true)
    refresh = undefined
  }

  function resetOnOutsideMove(event: MouseEvent): void {
    // `mousemove` reflects actual movement, including re-entry between refresh frames.
    if (!refresh?.list.contains(event.target as Node | null)) reset()
  }

  return {
    reset,
    preserveOnRefresh(
      dropdown: () => HTMLElement | null,
      previous: readonly MentionOption[],
      next: readonly MentionOption[]
    ): void {
      const stationary = point
      if (!stationary) return
      const rowsChanged =
        previous.length !== next.length ||
        next.some((option, i) => {
          const old = previous[i]
          return (
            option.id !== old.id ||
            option.value !== old.value ||
            option.label !== old.label ||
            option.disabled !== old.disabled
          )
        })
      if (!rowsChanged) return

      // The browser can hit a different row at unchanged coordinates after the list moves its options.
      queueMicrotask(() => {
        if (point !== stationary) return
        const list = dropdown()?.querySelector<HTMLElement>('[role="listbox"]')
        if (!list) {
          reset()
          return
        }
        const { left, top } = list.getBoundingClientRect()
        clearRefresh()
        const document = list.ownerDocument
        refresh = { list, document, left, top, scrollTop: list.scrollTop }
        // WebKit can omit the old row's leave event when that row moved during the refresh.
        document.addEventListener('mousemove', resetOnOutsideMove, true)
      })
    },
    enter(event: MouseEvent, row: HTMLElement): boolean {
      if (refresh?.list.contains(row) && samePoint(event)) {
        const { list, left, top, scrollTop } = refresh
        const bounds = list.getBoundingClientRect()
        if (left === bounds.left && top === bounds.top && scrollTop === list.scrollTop) return false
      }
      point = { x: event.clientX, y: event.clientY }
      clearRefresh()
      return true
    },
    move(event: MouseEvent): boolean {
      if (samePoint(event)) return false
      point = { x: event.clientX, y: event.clientY }
      const resumeHover = refresh !== undefined
      clearRefresh()
      return resumeHover
    },
    leave(event: MouseEvent): void {
      if (!refresh || !samePoint(event)) reset()
    }
  }
}
