export interface MarqueeCloneSyncController {
  syncOnCommit: (copies: number) => void
  stop: () => void
}

function findSource(track: HTMLElement): Element | undefined {
  return Array.from(track.children).find(
    (child) =>
      child.hasAttribute('data-marquee-content') && !child.hasAttribute('data-marquee-clone')
  )
}

function copyDirectClones(track: HTMLElement): void {
  const source = findSource(track)
  if (!source) return
  Array.from(track.children).forEach((clone) => {
    if (clone.hasAttribute('data-marquee-clone')) {
      const copy = source.cloneNode(true) as Element
      copy.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'))
      clone.replaceChildren(...Array.from(copy.childNodes))
    }
  })
}

/**
 * Package-internal Marquee sync controller. Connects one observer to the
 * source on creation and reuses it across commits. The first `syncOnCommit`
 * call copies clones; later calls copy only when the copy count changes or
 * when MutationObserver is unavailable.
 */
export function createMarqueeCloneSync(
  track: HTMLElement | null | undefined
): MarqueeCloneSyncController {
  let lastCopies: number | undefined
  let observer: MutationObserver | undefined
  let observedSource: Element | null = null
  let stopped = false

  const connectSource = (source: Element | undefined): void => {
    if (!observer || !source) return
    if (observedSource) observer.disconnect()
    observer.observe(source, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true
    })
    observedSource = source
  }

  if (track) {
    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(() => {
        if (!stopped) copyDirectClones(track)
      })
      connectSource(findSource(track))
    }
  }

  return {
    syncOnCommit(copies: number): void {
      if (!track || stopped) return
      if (!observer) {
        copyDirectClones(track)
        lastCopies = copies
        return
      }
      const source = findSource(track)
      if (source !== observedSource) {
        connectSource(source)
        copyDirectClones(track)
        lastCopies = copies
      } else if (copies !== lastCopies) {
        copyDirectClones(track)
        lastCopies = copies
      }
    },
    stop(): void {
      stopped = true
      observer?.disconnect()
      observer = undefined
      observedSource = null
    }
  }
}
