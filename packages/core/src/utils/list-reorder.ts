/**
 * Shared list reorder controller — HTML5 DnD + touch pointer + drop bindings.
 *
 * Each controller owns its drag session. `drop` / `endDrag` finish only that
 * session. A second list can drag at the same time. Cross-container hover
 * updates the source session and is visible to the list currently targeted.
 *
 * Construction has no global side effect: a controller joins the document
 * registry when it is subscribed or starts a session, and leaves it only when
 * disposed. Ending a session also notifies peers, so a list showing that
 * session as an incoming drag releases it on drop, cancel, or dispose.
 */

import type {
  DragBindingEvent,
  DragCallbacks,
  DragConfig,
  DragDropEvent,
  DragItem,
  DragKeyBindingEvent,
  DragMoveResult,
  DragPointerBindingEvent,
  DragReorderResult,
  DragState,
  DocumentDragSession
} from '../types/drag'
import { isBrowser } from './env'
import { isHTMLElement } from './focus-utils'
import {
  createDocumentDragSession,
  createDragState,
  handleDragEnd,
  handleDragOver,
  handleDragStart,
  handleDrop,
  isDragEnabled,
  isValidDragHandle,
  moveItemBetweenContainers,
  reorderItems,
  resolveDragConfig,
  updateDragOffset
} from './drag'

export interface ListReorderControllerOptions {
  getContainerId: () => string
  getConfig: () => DragConfig | undefined
  getCallbacks: () => DragCallbacks
}

export interface ListDragItemBindings {
  draggable: boolean
  'data-drag-id': string | number
  'data-drag-id-type': 'string' | 'number'
  'data-drag-index': number
  'data-drag-container': string
  'data-dragging'?: true
  extraClass?: string
  style?: { transform?: string; touchAction?: 'none' }
  onDragStart: (event: DragBindingEvent) => void
  onDragOver: (event: DragBindingEvent) => void
  onDrop: (event: DragBindingEvent) => void
  onDragEnd: () => void
  onPointerDown: (event: DragPointerBindingEvent) => void
  onKeyDown: (event: DragKeyBindingEvent) => void
}

export interface ListDragZoneBindings {
  onDragOver: (event: DragBindingEvent) => void
  onDrop: (event: DragBindingEvent) => void
}

export interface ListReorderController {
  getState(): DragState
  subscribe(listener: () => void): () => void
  startDrag(item: DragItem, event?: DragBindingEvent): void
  dragOver(item: DragItem | null, event?: DragBindingEvent, containerId?: string): void
  drop(event?: DragBindingEvent): DragDropEvent | null
  endDrag(cancelled?: boolean): void
  reorder<T extends DragItem>(items: readonly T[]): DragReorderResult<T> | null
  moveBetween<T extends DragItem>(
    sourceItems: readonly T[],
    targetItems: readonly T[]
  ): DragMoveResult<T> | null
  getItemBindings(item: DragItem): ListDragItemBindings
  getZoneBindings(): ListDragZoneBindings
  dispose(): void
}

interface ControllerSession {
  state: DragState
  getConfig: () => DragConfig | undefined
  getCallbacks: () => DragCallbacks
  didDrop: boolean
  endedAfterDrop: boolean
  lastDropItem: DragItem | null
}

interface RegisteredController {
  getContainerId: () => string
  allowsCross: () => boolean
  getSession: () => ControllerSession | null
  clearSession: () => void
  applyDragOver: (item: DragItem | null, event?: DragBindingEvent, containerId?: string) => void
  finishDrop: (event?: DragBindingEvent) => DragDropEvent | null
  notify: () => void
}

const registries = new WeakMap<Document, Set<RegisteredController>>()
const activeRecordLists = new WeakMap<Set<RegisteredController>, RegisteredController[]>()

function registryFor(doc: Document): Set<RegisteredController> {
  let set = registries.get(doc)
  if (!set) {
    set = new Set()
    registries.set(doc, set)
  }
  return set
}

function activeRegistry(): Set<RegisteredController> | null {
  if (!isBrowser()) return null
  return registryFor(document)
}

function invalidateActiveRecords(registry: Set<RegisteredController> | null): void {
  if (registry) activeRecordLists.delete(registry)
}

function activeDragRecords(registry: Set<RegisteredController>): RegisteredController[] {
  const cached = activeRecordLists.get(registry)
  if (cached) return cached
  const active: RegisteredController[] = []
  for (const peer of registry) {
    if (peer.getSession()?.state.isDragging) active.push(peer)
  }
  activeRecordLists.set(registry, active)
  return active
}

function resolveLockAxis(config: DragConfig): 'x' | 'y' | undefined {
  if (config.lockAxis) return config.lockAxis
  if (config.axis === 'horizontal') return 'x'
  if (config.axis === 'vertical') return 'y'
  return undefined
}

function ownerDocumentOf(target: EventTarget | null): Document | undefined {
  const doc = (target as Node | null)?.ownerDocument
  if (doc) return doc
  return isBrowser() ? document : undefined
}

function draggingPeers(
  registry: Set<RegisteredController> | null,
  self: RegisteredController
): RegisteredController[] {
  if (!registry) return []
  const peers: RegisteredController[] = []
  for (const peer of activeDragRecords(registry)) {
    if (peer === self) continue
    if (!peer.getSession()?.state.isDragging) continue
    if (!peer.allowsCross()) continue
    peers.push(peer)
  }
  return peers
}

function currentDragIndex<T extends DragItem>(
  items: readonly T[],
  item: DragItem | null,
  fallback: number
): number {
  if (!item) return fallback
  return items.findIndex((candidate) => candidate.id === item.id)
}

function readDragItemId(node: Element, fallback: number): string | number {
  const id = node.getAttribute('data-drag-id') ?? String(fallback)
  if (node.getAttribute('data-drag-id-type') !== 'number') return id
  const numeric = Number(id)
  return Number.isNaN(numeric) ? id : numeric
}

export function createListReorderController(
  options: ListReorderControllerOptions
): ListReorderController {
  let session: ControllerSession | null = null
  let endingSession: ControllerSession | null = null
  let pointerSession: DocumentDragSession | null = null
  let disposed = false
  const listeners = new Set<() => void>()
  const registry = activeRegistry()

  const configOf = () => resolveDragConfig(options.getConfig())
  const callbacksOf = () => options.getCallbacks()
  const containerOf = () => options.getContainerId()

  const emit = () => {
    for (const listener of listeners) listener()
  }

  const clearSession = () => {
    session = null
    invalidateActiveRecords(registry)
    emit()
    notifyPeers()
  }

  const notifyPeers = (): void => {
    if (!registry) return
    for (const peer of registry) {
      if (peer !== record) peer.notify()
    }
  }

  const visibleState = (): DragState => {
    if (session) return { ...session.state }
    if (!registry) return createDragState()
    const containerId = containerOf()
    for (const peer of activeDragRecords(registry)) {
      if (peer === record) continue
      const peerSession = peer.getSession()
      if (!peerSession?.state.isDragging) continue
      if (peerSession.state.targetContainerId === containerId) {
        return { ...peerSession.state }
      }
    }
    return createDragState()
  }

  const applyDragOver = (item: DragItem | null, event?: DragBindingEvent, containerId?: string) => {
    if (!session) return
    const config = resolveDragConfig(session.getConfig())
    const nextContainerId = item?.containerId ?? containerId ?? containerOf()
    if (!config.crossContainer && nextContainerId !== session.state.sourceContainerId) {
      return
    }
    if (event) {
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
    }
    const activeSession = session
    const previousTarget = activeSession.state.targetContainerId
    handleDragOver(activeSession.state, item, nextContainerId, activeSession.getCallbacks())
    emit()
    // A peer showing this session as its incoming drag must re-read the state
    // when the hover moves to another container. The onDragOver callback may
    // have ended or replaced this session; those paths already notify peers.
    if (session === activeSession && activeSession.state.targetContainerId !== previousTarget) {
      notifyPeers()
    }
  }

  const finishDrop = (event?: DragBindingEvent): DragDropEvent | null => {
    if (event) event.preventDefault()
    const activeSession = session
    if (!activeSession?.state.isDragging) return null
    const callbacks = activeSession.getCallbacks()
    const result = handleDrop(activeSession.state, callbacks)
    activeSession.didDrop = result != null
    activeSession.lastDropItem = result?.item ?? null
    // Reentrant endDrag, clearSession, startDrag, dispose, or clearActiveListDrag
    // inside onDrop already ran their own cleanup and notifications.
    if (session !== activeSession || disposed) return result
    if (result) {
      activeSession.endedAfterDrop = true
      callbacks.onDragEnd?.({ item: result.item, cancelled: false })
      if (session !== activeSession || disposed) {
        // onDragEnd may have started a new session after handleDrop already reset
        // activeSession.state.isDragging to false, so startDrag skipped notifyPeers.
        if (!disposed && session) notifyPeers()
        return result
      }
      session = null
      invalidateActiveRecords(registry)
    }
    emit()
    if (result) notifyPeers()
    return result
  }

  const record: RegisteredController = {
    getContainerId: containerOf,
    allowsCross: () => Boolean(configOf().crossContainer),
    getSession: () => session,
    clearSession,
    applyDragOver,
    finishDrop,
    notify: emit
  }

  const getState = (): DragState => visibleState()

  const subscribe = (listener: () => void): (() => void) => {
    if (disposed) return () => {}
    listeners.add(listener)
    registry?.add(record)
    return () => {
      listeners.delete(listener)
    }
  }

  const startDrag = (item: DragItem, event?: DragBindingEvent): void => {
    if (disposed) return
    const config = configOf()
    if (!isDragEnabled(config)) {
      event?.preventDefault()
      return
    }
    if (event) {
      const target = event.target as Element | null
      if (target && !isValidDragHandle(target, config)) {
        event.preventDefault()
        return
      }
      if (event.dataTransfer) {
        event.dataTransfer.setData('text/plain', String(item.id))
        event.dataTransfer.effectAllowed = 'move'
      }
    }

    const hadLiveSession = Boolean(session?.state.isDragging)
    if (session?.state.isDragging && session !== endingSession) {
      handleDragEnd(session.state, true, session.getCallbacks())
    }
    invalidateActiveRecords(registry)

    const state = createDragState()
    const sourceContainerId = item.containerId ?? containerOf()
    handleDragStart(state, item, sourceContainerId, callbacksOf())
    session = {
      state,
      getConfig: options.getConfig,
      getCallbacks: options.getCallbacks,
      didDrop: false,
      endedAfterDrop: false,
      lastDropItem: null
    }
    registry?.add(record)
    invalidateActiveRecords(registry)
    emit()
    // Peers may still show the session this one replaced.
    if (hadLiveSession) notifyPeers()
  }

  const dragOver = (
    item: DragItem | null,
    event?: DragBindingEvent,
    containerId?: string
  ): void => {
    if (session?.state.isDragging) {
      applyDragOver(item, event, containerId)
      return
    }
    if (!configOf().crossContainer) return
    const peers = draggingPeers(registry, record)
    if (peers.length !== 1) return
    peers[0].applyDragOver(item, event, containerId ?? containerOf())
    emit()
  }

  const drop = (event?: DragBindingEvent): DragDropEvent | null => {
    if (session?.state.isDragging) return finishDrop(event)
    if (!configOf().crossContainer) {
      if (event) event.preventDefault()
      return null
    }
    const peers = draggingPeers(registry, record).filter((peer) => {
      const peerSession = peer.getSession()
      return peerSession?.state.targetContainerId === containerOf()
    })
    if (peers.length !== 1) {
      if (event) event.preventDefault()
      return null
    }
    return peers[0].finishDrop(event)
  }

  const endDrag = (cancelled?: boolean): void => {
    const activeSession = session
    if (!activeSession || activeSession === endingSession) return
    if (activeSession.endedAfterDrop || !activeSession.state.isDragging) {
      session = null
      invalidateActiveRecords(registry)
      emit()
      notifyPeers()
      return
    }
    const isCancelled = cancelled ?? !activeSession.didDrop
    endingSession = activeSession
    try {
      handleDragEnd(activeSession.state, isCancelled, activeSession.getCallbacks())
    } finally {
      endingSession = null
    }
    // onDragEnd may have started a new session (startDrag already emitted and
    // notified peers), cleared the session, or disposed this controller.
    if (disposed || session !== activeSession) return
    session = null
    invalidateActiveRecords(registry)
    emit()
    notifyPeers()
  }

  const hitTestDrag = (
    doc: Document | undefined,
    pointerSource: Element | null,
    x: number,
    y: number
  ): (DragItem & { containerId: string }) | undefined => {
    if (!doc || typeof doc.elementFromPoint !== 'function') return
    // The dragged item follows the pointer as a translate preview, so the top
    // hit is usually the source itself. Walk the stack past the real source
    // host (DOM identity, not the id-matched `data-dragging` marker) to the
    // candidate below.
    const stack =
      typeof doc.elementsFromPoint === 'function'
        ? doc.elementsFromPoint(x, y)
        : [doc.elementFromPoint(x, y)]
    for (const el of stack) {
      const node = el?.closest('[data-drag-index]')
      if (!isHTMLElement(node)) continue
      if (pointerSource && (node === pointerSource || pointerSource.contains(node))) continue
      const index = Number(node.getAttribute('data-drag-index'))
      if (!Number.isInteger(index) || index < 0) return
      const id = readDragItemId(node, index)
      const containerId = node.getAttribute('data-drag-container') ?? containerOf()
      return { id, index, containerId }
    }
  }

  const startPointerReorder = (item: DragItem, event: DragPointerBindingEvent): void => {
    if (event.button !== 0) return
    const host = event.currentTarget as Element | null
    if (event.pointerType === 'mouse' && isHTMLElement(host) && host.draggable) {
      return
    }
    const config = configOf()
    if (!isDragEnabled(config)) return
    const hit = event.target as Element | null
    if (!isValidDragHandle(hit, config)) return
    const doc = ownerDocumentOf(event.currentTarget)
    pointerSession?.dispose()
    // List binds pointerdown on an inner handle button while the translate
    // preview lives on the ancestor `[data-drag-index]` item — exclude that
    // item element, not the handle. Pointer capture still targets `host`.
    const pointerSource = host?.closest('[data-drag-index]') ?? host
    let active: ControllerSession | null = null
    const threshold = config.dragThreshold
    if (threshold <= 0) {
      event.preventDefault()
      startDrag(item)
      active = session
    }
    pointerSession = createDocumentDragSession({
      startX: event.clientX,
      startY: event.clientY,
      ownerDocument: doc,
      pointerId: event.pointerId,
      pointerTarget: host,
      dragThreshold: threshold,
      activateOnThreshold: threshold > 0,
      lockAxis: resolveLockAxis(config),
      onMove: ({ currentX, currentY, deltaX, deltaY }) => {
        if (!active) {
          startDrag(item)
          active = session
        }
        if (!active || session !== active) return
        updateDragOffset(active.state, deltaX, deltaY)
        emit()
        const target = hitTestDrag(doc, pointerSource, currentX, currentY)
        if (target && session === active) dragOver(target)
      },
      onEnd: ({ cancelled, currentX, currentY, deltaX, deltaY }) => {
        pointerSession = null
        if (!active || session !== active) return
        const target = cancelled ? undefined : hitTestDrag(doc, pointerSource, currentX, currentY)
        const config = configOf()
        if (
          !target ||
          config.disabled ||
          (!config.crossContainer && target.containerId !== active.state.sourceContainerId)
        ) {
          endDrag(true)
          return
        }
        updateDragOffset(active.state, deltaX, deltaY)
        // Resolve the release target before drop, keeping the translated source out of the hit stack.
        // A final onDragOver may itself cancel or replace this session.
        handleDragOver(active.state, target, target.containerId, active.getCallbacks())
        if (session === active) finishDrop()
      }
    })
  }

  const onItemKeyDown = (item: DragItem, event: DragKeyBindingEvent): void => {
    if (!session?.state.isDragging) {
      if (event.key !== ' ' && event.key !== 'Enter') return
      if (!isDragEnabled(configOf())) return
      event.preventDefault()
      event.stopPropagation()
      startDrag(item)
      return
    }
    if (session.state.draggedItem?.id !== item.id) return
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      event.stopPropagation()
      drop()
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      endDrag(true)
      return
    }
    const axis = resolveDragConfig(session.getConfig()).axis
    let delta = 0
    if (event.key === 'ArrowUp') delta = axis === 'horizontal' ? 0 : -1
    else if (event.key === 'ArrowDown') delta = axis === 'horizontal' ? 0 : 1
    else if (event.key === 'ArrowLeft') delta = axis === 'vertical' ? 0 : -1
    else if (event.key === 'ArrowRight') delta = axis === 'vertical' ? 0 : 1
    if (delta === 0) return
    event.preventDefault()
    const next = Math.max(0, session.state.targetIndex + delta)
    const containerId = session.state.targetContainerId ?? containerOf()
    const doc = isBrowser() ? document : undefined
    const selector = `[data-drag-container="${containerId}"][data-drag-index="${next}"]`
    const node = doc?.querySelector(selector)
    if (isHTMLElement(node)) {
      const id = readDragItemId(node, next)
      dragOver({ id, index: next, containerId })
      return
    }
    dragOver(
      { id: session.state.draggedItem?.id ?? next, index: next, containerId },
      undefined,
      containerId
    )
  }

  const getItemBindings = (item: DragItem): ListDragItemBindings => {
    const config = configOf()
    const state = getState()
    // `state` may be a peer session shown here as the incoming drag: only the
    // source container owns the dragged item, so a same-id item in the target
    // list must not inherit the marker or the translate preview.
    const isThis =
      state.isDragging &&
      state.draggedItem?.id === item.id &&
      state.sourceContainerId === (item.containerId ?? containerOf())
    const preview =
      isThis && (state.offsetX !== 0 || state.offsetY !== 0)
        ? { transform: `translate(${state.offsetX}px, ${state.offsetY}px)` }
        : undefined
    return {
      draggable: !config.disabled,
      'data-drag-id': item.id,
      'data-drag-id-type': typeof item.id === 'number' ? 'number' : 'string',
      'data-drag-index': item.index,
      'data-drag-container': item.containerId ?? containerOf(),
      'data-dragging': isThis || undefined,
      extraClass: isThis ? config.dragClass : undefined,
      style: config.disabled ? preview : { ...preview, touchAction: 'none' },
      onDragStart: (event) => startDrag(item, event),
      onDragOver: (event) => dragOver(item, event),
      onDrop: (event) => {
        drop(event)
      },
      onDragEnd: () => endDrag(),
      onPointerDown: (event) => startPointerReorder(item, event),
      onKeyDown: (event) => onItemKeyDown(item, event)
    }
  }

  const getZoneBindings = (): ListDragZoneBindings => ({
    onDragOver: (event) => {
      const target = event.target as Element | null
      if (target?.closest?.('[data-drag-index]')) return
      dragOver(null, event, containerOf())
    },
    onDrop: (event) => {
      drop(event)
    }
  })

  return {
    getState,
    subscribe,
    startDrag,
    dragOver,
    drop,
    endDrag,
    reorder: <T extends DragItem>(items: readonly T[]): DragReorderResult<T> | null => {
      const state = getState()
      if (!state.isDragging) return null
      const fromIndex = currentDragIndex(items, state.draggedItem, state.sourceIndex)
      const toIndex = currentDragIndex(items, state.hoveredItem, state.targetIndex)
      if (fromIndex < 0 || toIndex < 0) return null
      return reorderItems(items, fromIndex, toIndex)
    },
    moveBetween: <T extends DragItem>(
      sourceItems: readonly T[],
      targetItems: readonly T[]
    ): DragMoveResult<T> | null => {
      const state = getState()
      if (!state.isDragging) return null
      const fromIndex = currentDragIndex(sourceItems, state.draggedItem, state.sourceIndex)
      const toIndex = currentDragIndex(targetItems, state.hoveredItem, state.targetIndex)
      if (fromIndex < 0 || toIndex < 0) return null
      return moveItemBetweenContainers(sourceItems, targetItems, fromIndex, toIndex)
    },
    getItemBindings,
    getZoneBindings,
    dispose: () => {
      if (disposed) return
      disposed = true
      pointerSession?.dispose()
      pointerSession = null
      registry?.delete(record)
      if (session) {
        session = null
        invalidateActiveRecords(registry)
        emit()
        notifyPeers()
      }
      listeners.clear()
    }
  }
}

interface DragContainerItems {
  getItems: () => readonly DragItem[]
  commit: (items: DragItem[]) => void
}

const dragContainerItems = new Map<string, DragContainerItems>()

/** Remember one list so a cross-container drop can rewrite both arrays. */
export function bindDragContainerItems(
  containerId: string,
  source: DragContainerItems
): () => void {
  dragContainerItems.set(containerId, source)
  return () => {
    if (dragContainerItems.get(containerId) === source) dragContainerItems.delete(containerId)
  }
}

/**
 * Apply a cross-container drop to both registered lists.
 * Returns false when either side is missing or the move is inside one list.
 */
export function commitCrossContainerDrop(event: DragDropEvent): boolean {
  if (!event.fromContainerId || event.fromContainerId === event.toContainerId) return false
  const source = dragContainerItems.get(event.fromContainerId)
  const target = dragContainerItems.get(event.toContainerId)
  if (!source || !target) return false
  const sourceItems = source.getItems()
  const targetItems = target.getItems()
  const fromIndex = currentDragIndex(sourceItems, event.item, event.fromIndex)
  const toIndex = currentDragIndex(targetItems, event.overItem, event.toIndex)
  if (fromIndex < 0 || toIndex < 0) return false
  const result = moveItemBetweenContainers(sourceItems, targetItems, fromIndex, toIndex)
  if (!result) return false
  source.commit(result.sourceItems)
  target.commit(result.targetItems)
  return true
}

/** End every live session in this document. Tests use this between cases. */
export function clearActiveListDrag(): void {
  const registry = activeRegistry()
  if (!registry) return
  for (const controller of registry) {
    controller.clearSession()
  }
}
