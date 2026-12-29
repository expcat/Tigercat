export const CARD_WINDOW_GAP = 12

export interface CardWindowInput {
  cardItemHeight: number | undefined
  virtualHeight: number | undefined
  count: number
  scrollTop: number
  clientHeight: number
  stride: number | null
  uneven: boolean
}

export function resolveCardWindowStride(input: CardWindowInput): number | null {
  const { cardItemHeight, virtualHeight, uneven } = input
  if (
    uneven ||
    typeof cardItemHeight !== 'number' ||
    !Number.isFinite(cardItemHeight) ||
    cardItemHeight <= 0 ||
    typeof virtualHeight !== 'number' ||
    !Number.isFinite(virtualHeight) ||
    virtualHeight <= 0
  ) {
    return null
  }
  return input.stride && input.stride > 0 ? input.stride : cardItemHeight
}

export function resolveCardWindowRange(
  input: CardWindowInput
): { start: number; end: number } | null {
  const stride = resolveCardWindowStride(input)
  if (!stride || input.count <= 0) return null
  const viewportHeight =
    input.clientHeight > 0 ? input.clientHeight : (input.virtualHeight as number)
  const maxScrollTop = Math.max(0, input.count * stride - viewportHeight)
  const scrollTop = Math.min(Math.max(0, input.scrollTop), maxScrollTop)
  const count = Math.floor(input.count)
  const start = Math.max(0, Math.min(count, Math.floor(scrollTop / stride) - 2))
  const end = Math.max(start, Math.min(count, Math.ceil((scrollTop + viewportHeight) / stride) + 2))
  return { start, end }
}

export function measureCardListGeometry(
  container: HTMLElement | null,
  active: boolean
): { stride: number | null; uneven: boolean } {
  if (!container || !active) return { stride: null, uneven: false }
  const items = Array.from(container.querySelectorAll<HTMLElement>('[data-tiger-card-item]'))
  if (items.length < 2) return { stride: null, uneven: false }
  const first = items[0].getBoundingClientRect()
  const last = items[items.length - 1].getBoundingClientRect()
  for (let i = 1; i < items.length - 1; i++) {
    const height = items[i].getBoundingClientRect().height
    if (Math.abs(height - first.height) > 2) return { stride: null, uneven: true }
  }
  if (Math.abs(last.height - first.height) > 2) return { stride: null, uneven: true }
  const stride = (last.top - first.top) / (items.length - 1)
  return { stride: stride > 0 ? stride : null, uneven: false }
}

export function cardWindowSpacers(
  range: { start: number; end: number } | null,
  stride: number | null,
  count: number
): { top: number; bottom: number } {
  if (!range || !stride) return { top: 0, bottom: 0 }
  return {
    top: range.start > 0 ? Math.max(0, range.start * stride - CARD_WINDOW_GAP) : 0,
    bottom: range.end < count ? Math.max(0, (count - range.end) * stride - CARD_WINDOW_GAP) : 0
  }
}
