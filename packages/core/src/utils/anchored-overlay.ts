import { nearestThemeRoot } from '../themes/manager'
import { classNames } from './class-names'
import { getFocusableElements } from './overlay-utils'

export const OVERLAY_LAYER_ATTRIBUTE = 'data-tiger-overlay-layer'
export const OVERLAY_HOST_ATTRIBUTE = 'data-tiger-overlay-host'
export const CONFIG_ROOT_ATTRIBUTE = 'data-tiger-config-root'

export type AnchoredOverlayLayout = 'anchored' | 'fullscreen-sm' | 'bottom-sheet-sm'

function resolveOwnerDocument(reference: HTMLElement | null): Document | null {
  return reference?.ownerDocument ?? (typeof document === 'undefined' ? null : document)
}

function parentSameOriginWindow(view: Window): Window | null {
  try {
    if (!view.frameElement) return null
    const parent = view.parent
    if (!parent || parent === view) return null
    void parent.document
    return parent
  } catch {
    return null
  }
}

/**
 * Walk same-origin frames to the top window.
 * Demo iframes portal here so popups paint above the host page chrome.
 */
export function resolveTopOverlayDocument(doc: Document): Document {
  // Annotate as Window | null: Document.defaultView is Window & typeof globalThis,
  // while frame parent is Window — assignment must not widen to the intersection.
  let view: Window | null = doc.defaultView
  const seen = new Set<Window>()
  while (view && !seen.has(view)) {
    seen.add(view)
    const parent = parentSameOriginWindow(view)
    if (!parent) break
    view = parent
  }
  return view?.document ?? doc
}

function resolveDocumentOverlayTarget(doc: Document): HTMLElement | null {
  return doc.querySelector<HTMLElement>(`[${CONFIG_ROOT_ATTRIBUTE}]`) ?? doc.body ?? null
}

/**
 * Mount target for viewport-fixed chrome such as FloatButton.Group.
 * Stays on this document's ConfigProvider root or body so fixed insets use
 * this viewport. Anchored popups use {@link resolveAnchoredOverlayTarget},
 * which may leave a same-origin demo iframe so they paint above host chrome.
 */
export function resolveViewportPortalTarget(doc?: Document | null): HTMLElement | null {
  const owner = doc === undefined ? (typeof document === 'undefined' ? null : document) : doc
  if (!owner) return null
  return resolveDocumentOverlayTarget(owner)
}

/**
 * Documents that should hear outside-click and Escape for a layer that may leave its frame.
 * Pointer events do not cross documents, so outside-pointer callers pass `includeFrames`
 * to also hear every same-origin frame under the top document, sibling frames included.
 */
export function collectOverlayListenerDocuments(
  nodes: Array<
    | {
        ownerDocument?: Document | null
        contains?: (node: Node) => boolean
      }
    | null
    | undefined
  > = [],
  options: { includeFrames?: boolean } = {}
): Document[] {
  const docs: Document[] = []
  const seen = new Set<Document>()
  const add = (doc: Document | null | undefined) => {
    if (!doc || seen.has(doc)) return
    seen.add(doc)
    docs.push(doc)
    const top = resolveTopOverlayDocument(doc)
    if (!seen.has(top)) {
      seen.add(top)
      docs.push(top)
    }
  }
  if (typeof document !== 'undefined') add(document)
  for (const node of nodes) add(node?.ownerDocument)
  if (options.includeFrames) {
    // Cross-origin frames report a null contentDocument. The loop also reaches the frame
    // documents added here, so nested same-origin frames are covered. A frame inside one
    // of `nodes` is skipped: a pointer inside it is a pointer inside the layer, even though
    // `contains` cannot see across documents.
    for (let i = 0; i < docs.length; i += 1) {
      for (const frame of docs[i].querySelectorAll('iframe')) {
        if (nodes.some((node) => node?.contains?.(frame))) continue
        add(frame.contentDocument)
      }
    }
  }
  return docs
}

/**
 * Portal target chain: nearest overlay-host → top-document ConfigProvider root → body.
 * A same-origin iframe does not keep the layer in the frame; host sticky chrome would cover it.
 */
export function resolveAnchoredOverlayTarget(reference: HTMLElement | null): HTMLElement | null {
  const ownerDocument = resolveOwnerDocument(reference)
  if (!ownerDocument) return null

  const overlayHost = reference
    ?.closest(`[${OVERLAY_LAYER_ATTRIBUTE}]`)
    ?.querySelector<HTMLElement>(`:scope > [${OVERLAY_HOST_ATTRIBUTE}]`)
  if (overlayHost) return overlayHost

  const topDocument = resolveTopOverlayDocument(ownerDocument)
  if (topDocument !== ownerDocument) {
    return resolveDocumentOverlayTarget(topDocument)
  }

  const themeRoot = reference ? nearestThemeRoot(reference) : null
  if (
    themeRoot &&
    themeRoot !== ownerDocument.documentElement &&
    themeRoot !== ownerDocument.body
  ) {
    return themeRoot
  }

  const configRoot =
    reference?.closest<HTMLElement>(`[${CONFIG_ROOT_ATTRIBUTE}]`) ??
    ownerDocument.querySelector<HTMLElement>(`[${CONFIG_ROOT_ATTRIBUTE}]`)
  if (configRoot) return configRoot

  return ownerDocument.body
}

/** Copy dir/lang onto a portaled layer so start/end placement matches the trigger. */
export function getOverlayDirLang(target: HTMLElement | null): { dir?: string; lang?: string } {
  if (!target) return {}
  const root = target.ownerDocument.documentElement
  const dirSource = target.closest('[dir]') ?? (root.getAttribute('dir') ? root : null)
  const langSource = target.closest('[lang]') ?? (root.getAttribute('lang') ? root : null)
  const dir = dirSource?.getAttribute('dir') ?? undefined
  const lang = langSource?.getAttribute('lang') ?? undefined
  return {
    ...(dir ? { dir } : {}),
    ...(lang ? { lang } : {})
  }
}

/** Resolve Tab focus relative to the anchor in its active layer or owner document. */
export function getAnchoredOverlayTabTarget(
  reference: HTMLElement | null,
  floating: HTMLElement | null,
  shiftKey = false
): HTMLElement | null {
  if (!reference || !floating) return null

  const layer = reference.closest<HTMLElement>(`[${OVERLAY_LAYER_ATTRIBUTE}]`)

  const floatingFocusables = getFocusableElements(floating)
  const activeElement = floating.ownerDocument.activeElement
  const activeIndex = floatingFocusables.findIndex((element) => element === activeElement)
  if (activeIndex >= 0) {
    const boundaryIndex = shiftKey ? 0 : floatingFocusables.length - 1
    if (activeIndex !== boundaryIndex) return null
  }

  const focusables = getFocusableElements(layer ?? reference.ownerDocument.body).filter(
    (element) => !floating.contains(element)
  )
  if (focusables.length === 0) return null

  const referenceIndex = focusables.findIndex(
    (element) => element === reference || reference.contains(element)
  )
  if (referenceIndex < 0) {
    return layer ? (shiftKey ? focusables[focusables.length - 1] : focusables[0]) : null
  }
  if (!layer) return focusables[referenceIndex + (shiftKey ? -1 : 1)] ?? null

  const nextIndex = shiftKey
    ? (referenceIndex - 1 + focusables.length) % focusables.length
    : (referenceIndex + 1) % focusables.length
  return focusables[nextIndex]
}

export function getAnchoredOverlayLayoutClasses(
  layout: AnchoredOverlayLayout = 'anchored',
  matchReferenceWidth = false
): string {
  // Unpositioned layers must not steal the opening click (AutoComplete flash-close).
  // Once placed, opt back into hit-testing: Modal/Drawer roots are pointer-events-none
  // and overlay-host is display:contents, so clicks would otherwise fall through.
  const positioned =
    'absolute left-[var(--tiger-overlay-x)] top-[var(--tiger-overlay-y)] max-w-[var(--tiger-overlay-available-width)]! max-h-[var(--tiger-overlay-available-height)]! invisible pointer-events-none data-[positioned=true]:visible data-[positioned=true]:pointer-events-auto'

  return classNames(
    positioned,
    matchReferenceWidth &&
      (layout === 'anchored'
        ? 'w-[var(--tiger-overlay-reference-width)]'
        : 'sm:w-[var(--tiger-overlay-reference-width)]'),
    layout === 'fullscreen-sm' &&
      'max-sm:data-[positioned=true]:visible max-sm:fixed max-sm:inset-0 max-sm:left-0 max-sm:top-0 max-sm:w-full max-sm:max-w-none! max-sm:max-h-none!',
    layout === 'bottom-sheet-sm' &&
      'max-sm:data-[positioned=true]:visible max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:w-full max-sm:max-w-full! max-sm:max-h-dvh!'
  )
}
