interface MasonryItemObserver {
  sync: (root: HTMLElement | null) => void
  disconnect: () => void
}

export function getMasonryItemElements(root: HTMLElement | null): Iterable<Element> {
  return root?.querySelectorAll(':scope > [data-masonry-item]') ?? []
}

export function createMasonryItemObserver(onChange: () => void): MasonryItemObserver {
  let observer: ResizeObserver | undefined
  let observedItems = new Set<Element>()
  let listenedMedia = new Set<Element>()

  function removeMediaListeners(media: Element): void {
    media.removeEventListener('load', onChange)
    media.removeEventListener('error', onChange)
  }

  function sync(root: HTMLElement | null): void {
    if (!root) return
    if (typeof ResizeObserver === 'function') {
      const items = new Set(getMasonryItemElements(root))
      if (items.size || observer) {
        observer ??= new ResizeObserver((entries) => {
          if (entries.some(({ target }) => observedItems.has(target))) onChange()
        })
        for (const item of items) {
          if (!observedItems.delete(item)) observer.observe(item)
        }
        for (const item of observedItems) observer.unobserve(item)
        observedItems = items
      }
    }

    const media = new Set(root.querySelectorAll('img, video'))
    for (const element of media) {
      if (!listenedMedia.delete(element)) {
        element.addEventListener('load', onChange)
        element.addEventListener('error', onChange)
      }
    }
    for (const element of listenedMedia) removeMediaListeners(element)
    listenedMedia = media
  }

  function disconnect(): void {
    observer?.disconnect()
    observedItems.clear()
    for (const element of listenedMedia) removeMediaListeners(element)
    listenedMedia.clear()
  }

  return { sync, disconnect }
}
