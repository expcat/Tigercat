/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  clearActiveListDrag,
  createListReorderController,
  reorderSequence,
  type DragDropEvent,
  type DragEndEvent,
  type DragItem,
  type ListReorderController
} from '@expcat/tigercat-core'

function items(): DragItem[] {
  return [
    { id: 'a', index: 0, containerId: 'left' },
    { id: 'b', index: 1, containerId: 'left' },
    { id: 'c', index: 2, containerId: 'left' }
  ]
}

function dataTransfer() {
  return {
    setData: vi.fn(),
    effectAllowed: 'none' as string,
    dropEffect: 'none' as string
  }
}

describe('reorderSequence', () => {
  it('moves an item without requiring DragItem fields', () => {
    expect(reorderSequence(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
  })

  it('returns a copy when indexes are unchanged or out of range', () => {
    const list = ['a', 'b']
    expect(reorderSequence(list, 0, 0)).toEqual(['a', 'b'])
    expect(reorderSequence(list, -1, 0)).toEqual(['a', 'b'])
    expect(list).toEqual(['a', 'b'])
  })
})

describe('createListReorderController', () => {
  beforeEach(() => {
    clearActiveListDrag()
  })

  it('sets dataTransfer payload and effectAllowed on drag start', () => {
    const dt = dataTransfer()
    const controller = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({}),
      getCallbacks: () => ({})
    })
    const event = {
      preventDefault: vi.fn(),
      target: document.createElement('div'),
      dataTransfer: dt
    }
    controller.startDrag(items()[0], event)
    expect(dt.setData).toHaveBeenCalledWith('text/plain', 'a')
    expect(dt.effectAllowed).toBe('move')
    expect(controller.getState().isDragging).toBe(true)
  })

  it('prevents native drag when the handle selector does not match', () => {
    const preventDefault = vi.fn()
    const controller = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({ handleSelector: '.handle' }),
      getCallbacks: () => ({})
    })
    controller.startDrag(items()[0], {
      preventDefault,
      target: document.createElement('div'),
      dataTransfer: dataTransfer()
    })
    expect(preventDefault).toHaveBeenCalled()
    expect(controller.getState().isDragging).toBe(false)
  })

  it('shares targetContainerId across two controllers', () => {
    const left = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({ crossContainer: true }),
      getCallbacks: () => ({})
    })
    const right = createListReorderController({
      getContainerId: () => 'right',
      getConfig: () => ({ crossContainer: true }),
      getCallbacks: () => ({})
    })
    left.startDrag(items()[0])
    right.dragOver({ id: 'x', index: 0, containerId: 'right' })
    expect(left.getState().targetContainerId).toBe('right')
    expect(right.getState().sourceContainerId).toBe('left')
    expect(left.getState().sourceContainerId).not.toBe(left.getState().targetContainerId)
  })

  it('does not emit onDragOver when the target has not changed', () => {
    const onDragOver = vi.fn()
    const controller = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({}),
      getCallbacks: () => ({ onDragOver })
    })
    const list = items()
    controller.startDrag(list[0])
    controller.dragOver(list[2])
    controller.dragOver(list[2])
    expect(onDragOver).toHaveBeenCalledTimes(1)
  })

  it('fires onDragEnd with cancelled false after a successful drop', () => {
    const onDrop = vi.fn()
    const onDragEnd = vi.fn()
    const controller = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({}),
      getCallbacks: () => ({ onDrop, onDragEnd })
    })
    const list = items()
    controller.startDrag(list[0])
    controller.dragOver(list[2])
    const result = controller.drop()
    expect(result?.overItem?.id).toBe('c')
    expect(onDrop).toHaveBeenCalledTimes(1)
    expect(onDragEnd).toHaveBeenCalledWith(expect.objectContaining({ cancelled: false }))
    controller.endDrag()
    expect(onDragEnd).toHaveBeenCalledTimes(1)
  })

  it('marks a dragend without drop as cancelled', () => {
    const onDragEnd = vi.fn()
    const controller = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({}),
      getCallbacks: () => ({ onDragEnd })
    })
    controller.startDrag(items()[0])
    controller.endDrag()
    expect(onDragEnd).toHaveBeenCalledWith(expect.objectContaining({ cancelled: true }))
    expect(controller.getState().isDragging).toBe(false)
  })

  it('returns null from moveBetween when the source index does not exist', () => {
    const controller = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({ crossContainer: true }),
      getCallbacks: () => ({})
    })
    controller.startDrag({ id: 'missing', index: 9, containerId: 'left' })
    controller.dragOver({ id: 'x', index: 0, containerId: 'right' })
    expect(controller.moveBetween(items(), items())).toBeNull()
  })

  it('reorders the current array by dragged and hovered ids', () => {
    const controller = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({}),
      getCallbacks: () => ({})
    })
    const list = items()
    controller.startDrag(list[0])
    controller.dragOver(list[2])
    const current = [
      { id: 'x', index: 0, containerId: 'left' },
      ...list.map((item, index) => ({ ...item, index: index + 1 }))
    ]
    expect(controller.reorder(current)?.items.map((item) => item.id)).toEqual(['x', 'b', 'c', 'a'])
    controller.dispose()
  })

  it('moves between current arrays by dragged and hovered ids', () => {
    const controller = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({ crossContainer: true }),
      getCallbacks: () => ({})
    })
    const list = items()
    controller.startDrag(list[0])
    controller.dragOver({ id: 'x', index: 0, containerId: 'right' })
    const source = [
      { id: 'new', index: 0, containerId: 'left' },
      ...list.map((item, index) => ({ ...item, index: index + 1 }))
    ]
    const target = [
      { id: 'x', index: 0, containerId: 'right' },
      { id: 'y', index: 1, containerId: 'right' }
    ]
    const result = controller.moveBetween(source, target)
    expect(result?.sourceItems.map((item) => item.id)).toEqual(['new', 'b', 'c'])
    expect(result?.targetItems.map((item) => item.id)).toEqual(['a', 'x', 'y'])
    controller.dispose()
  })

  it('does not revive a removed numeric source as a string id', () => {
    const controller = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({}),
      getCallbacks: () => ({})
    })
    controller.startDrag({ id: 0, index: 0, containerId: 'left' })
    controller.dragOver({ id: 'b', index: 1, containerId: 'left' })
    const current = [
      { id: '0', index: 0, containerId: 'left' },
      { id: 'b', index: 1, containerId: 'left' }
    ]
    expect(controller.reorder(current)).toBeNull()
    controller.dispose()
  })

  it.each(['final row', 'outside', 'cancel'])(
    'uses the release hit for pointer reorder (%s)',
    (ending) => {
      const onDrop = vi.fn()
      const onDragEnd = vi.fn()
      const onDragOver = vi.fn()
      const controller = createListReorderController({
        getContainerId: () => 'left',
        getConfig: () => ({ dragThreshold: 0 }),
        getCallbacks: () => ({ onDrop, onDragEnd, onDragOver })
      })
      const [source, middle, last] = items().map(({ id, index }) => {
        const node = document.createElement('li')
        node.dataset.dragId = String(id)
        node.dataset.dragIndex = String(index)
        return node
      })
      const hit = vi
        .spyOn(document, 'elementFromPoint')
        .mockReturnValueOnce(middle)
        .mockReturnValue(ending === 'outside' ? null : last)
      try {
        controller.getItemBindings(items()[0]).onPointerDown({
          pointerType: 'touch',
          button: 0,
          pointerId: 1,
          clientX: 0,
          clientY: 0,
          currentTarget: source,
          target: source,
          preventDefault: vi.fn()
        })
        document.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientY: 20 }))
        document.dispatchEvent(
          new PointerEvent(ending === 'cancel' ? 'pointercancel' : 'pointerup', {
            pointerId: 1,
            clientY: 40
          })
        )
        if (ending === 'final row') {
          expect(onDrop).toHaveBeenCalledOnce()
          expect(onDrop).toHaveBeenCalledWith(
            expect.objectContaining({ fromIndex: 0, toIndex: 2, overItem: items()[2] })
          )
        } else {
          expect(onDrop).not.toHaveBeenCalled()
        }
        expect(onDragOver).toHaveBeenCalledTimes(ending === 'final row' ? 2 : 1)
        expect(onDragEnd.mock.calls).toEqual([
          [{ item: items()[0], cancelled: ending !== 'final row' }]
        ])
        expect(controller.getState().isDragging).toBe(false)
      } finally {
        hit.mockRestore()
        controller.dispose()
      }
    }
  )

  it('does not start a reorder before the pointer passes the threshold', () => {
    const onDragStart = vi.fn()
    const onDrop = vi.fn()
    const controller = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({ dragThreshold: 8 }),
      getCallbacks: () => ({ onDragStart, onDrop })
    })
    const host = document.createElement('div')
    document.body.appendChild(host)
    controller.getItemBindings(items()[0]).onPointerDown({
      pointerType: 'mouse',
      button: 0,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      currentTarget: host,
      target: host,
      preventDefault: vi.fn()
    })
    document.dispatchEvent(
      new PointerEvent('pointermove', { clientX: 2, clientY: 1, pointerId: 1, bubbles: true })
    )
    document.dispatchEvent(
      new PointerEvent('pointerup', { clientX: 2, clientY: 1, pointerId: 1, bubbles: true })
    )
    expect(onDragStart).not.toHaveBeenCalled()
    expect(onDrop).not.toHaveBeenCalled()
    expect(controller.getState().isDragging).toBe(false)
    host.remove()
    controller.dispose()
  })

  it('does not put listitem or deprecated ARIA on item bindings', () => {
    const controller = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({ dragClass: 'is-dragging' }),
      getCallbacks: () => ({})
    })
    const item = items()[0]
    controller.startDrag(item)
    const bindings = controller.getItemBindings(item)
    expect(bindings).not.toHaveProperty('role')
    expect(bindings).not.toHaveProperty('aria-grabbed')
    expect(bindings.extraClass).toBe('is-dragging')
    expect(bindings['data-dragging']).toBe(true)
    expect(controller.getZoneBindings()).not.toHaveProperty('aria-dropeffect')
  })

  it('avoids full-registry scans when cross-container hover switches targets and releases on cancel/unmount', () => {
    const controllers: ListReorderController[] = []
    const nativeIterator = Set.prototype[Symbol.iterator]
    let passSizes: number[] = []
    const countRegistrySets = (value: unknown): boolean =>
      typeof (value as { getSession?: unknown } | null)?.getSession === 'function'
    try {
      for (let i = 0; i < 48; i++) {
        const controller: ListReorderController = createListReorderController({
          getContainerId: () => 'c' + i,
          getConfig: () => ({ crossContainer: true }),
          getCallbacks: () => ({})
        })
        controller.subscribe(() => {
          controller.getState()
        })
        controllers.push(controller)
      }
      controllers[0].startDrag({ id: 'a', index: 0, containerId: 'c0' })
      controllers[1].getItemBindings({ id: 'x', index: 0, containerId: 'c1' }).onDragOver({
        preventDefault: () => {}
      })

      Set.prototype[Symbol.iterator] = function* <T>(this: Set<T>): Generator<T> {
        let counted = false
        let passIndex = -1
        for (const value of { [Symbol.iterator]: () => nativeIterator.call(this) }) {
          if (!counted && countRegistrySets(value)) {
            passSizes.push(0)
            passIndex = passSizes.length - 1
            counted = true
          }
          if (counted) passSizes[passIndex]++
          yield value
        }
      }

      controllers[0].dragOver({ id: 'x', index: 0, containerId: 'c0' }, undefined, 'c0')
      passSizes = []
      for (const target of [1, 0, 1, 0]) {
        controllers[target].dragOver({ id: 'x', index: 0, containerId: 'c' + target })
        expect(passSizes).toHaveLength(1)
        const registrySize = passSizes[0]
        expect(registrySize).toBeGreaterThanOrEqual(48)
        passSizes = []
        for (const controller of controllers) {
          controller.getState()
          controller.getItemBindings({ id: 'y', index: 0, containerId: 'c0' })
        }
        expect(passSizes).toEqual([])
        passSizes = []
        expect(controllers[0].getState().targetContainerId).toBe('c' + target)
      }

      controllers[0].endDrag(true)
      passSizes = []
      controllers[1].dragOver({ id: 'x', index: 0, containerId: 'c1' })
      expect(passSizes).toEqual([])
      expect(controllers[1].getState().isDragging).toBe(false)

      controllers[0].startDrag({ id: 'a', index: 0, containerId: 'c0' })
      controllers[1].dragOver({ id: 'x', index: 0, containerId: 'c1' })
      controllers[0].dispose()
      passSizes = []
      controllers[1].dragOver({ id: 'x', index: 0, containerId: 'c1' })
      expect(passSizes).toEqual([])
      expect(controllers[1].getState().isDragging).toBe(false)
    } finally {
      Set.prototype[Symbol.iterator] = nativeIterator
      for (const controller of controllers) controller.dispose()
    }
  })

  it('reads live target/config and invalidates derived peers on synchronous callback changes', () => {
    let peerCross = true
    const peerA = createListReorderController({
      getContainerId: () => 'a-box',
      getConfig: () => ({ crossContainer: peerCross }),
      getCallbacks: () => ({})
    })
    const peerB = createListReorderController({
      getContainerId: () => 'b-box',
      getConfig: () => ({ crossContainer: true }),
      getCallbacks: () => ({})
    })
    const source = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({ crossContainer: true }),
      getCallbacks: () => ({
        onDragOver: ({ containerId }) => {
          if (containerId === 'third') {
            peerA.endDrag(true)
            peerB.endDrag(true)
            peerB.startDrag({ id: 'b2', index: 0, containerId: 'third' })
            peerB.dragOver({ id: 'b2', index: 1, containerId: 'right' }, undefined, 'right')
          }
        }
      })
    })
    const receiver = createListReorderController({
      getContainerId: () => 'right',
      getConfig: () => ({ crossContainer: true }),
      getCallbacks: () => ({})
    })
    try {
      peerA.subscribe(() => {})
      peerB.subscribe(() => {})
      source.subscribe(() => {})
      peerA.startDrag({ id: 'a1', index: 0, containerId: 'a-box' })
      peerA.dragOver({ id: 'a1', index: 1, containerId: 'right' }, undefined, 'right')
      source.startDrag({ id: 'a', index: 0, containerId: 'left' })
      expect(receiver.getState().draggedItem?.id).toBe('a1')

      receiver.dragOver({ id: 'x', index: 0, containerId: 'right' })
      expect(source.getState().targetContainerId).toBe('left')
      expect(peerA.getState().targetContainerId).toBe('right')

      peerCross = false
      receiver.dragOver({ id: 'x', index: 0, containerId: 'right' })
      expect(source.getState().targetContainerId).toBe('right')
      expect(peerA.getState().targetContainerId).toBe('right')

      source.dragOver({ id: 'x', index: 0, containerId: 'third' }, undefined, 'third')
      expect(source.getState().targetContainerId).toBe('third')
      expect(receiver.getState().draggedItem?.id).toBe('b2')
      expect(receiver.getState().sourceContainerId).toBe('third')

      peerB.dispose()
      expect(receiver.getState().isDragging).toBe(false)
    } finally {
      clearActiveListDrag()
      for (const controller of [source, receiver, peerA, peerB]) controller.dispose()
    }
  })

  it.each(['endDrag', 'clearSession', 'startDrag', 'dispose', 'clearActiveListDrag'] as const)(
    'keeps finishDrop consistent when onDrop synchronously calls %s',
    (action) => {
      const callbacksLog: string[] = []
      let source: ListReorderController | undefined
      const onDragStart = vi.fn(({ item }: { item: DragItem }) => {
        callbacksLog.push('start:' + item.id)
      })
      const onDragEnd = vi.fn(({ item, cancelled }: DragEndEvent) => {
        callbacksLog.push('end:' + item.id + ':' + cancelled)
      })
      const onDrop = vi.fn((event: DragDropEvent) => {
        callbacksLog.push('drop:' + event.item.id)
        if (!source) return
        if (action === 'endDrag') source.endDrag(true)
        else if (action === 'startDrag') {
          source.startDrag({ id: 'next', index: 0, containerId: 'left' })
        } else if (action === 'dispose') source.dispose()
        else clearActiveListDrag()
      })
      source = createListReorderController({
        getContainerId: () => 'left',
        getConfig: () => ({ crossContainer: true }),
        getCallbacks: () => ({ onDragStart, onDrop, onDragEnd })
      })
      const peer = createListReorderController({
        getContainerId: () => 'right',
        getConfig: () => ({ crossContainer: true }),
        getCallbacks: () => ({})
      })
      let selfNotifies = 0
      let peerNotifies = 0
      const unsubSelf = source.subscribe(() => {
        selfNotifies++
        source?.getState()
      })
      const unsubPeer = peer.subscribe(() => {
        peerNotifies++
        peer.getState()
      })

      try {
        // Measure the non-reentrant clearSession contract on the same session layout.
        let clearBaseline: { self: number; peer: number } | null = null
        if (action === 'clearSession' || action === 'clearActiveListDrag') {
          source.startDrag(items()[0])
          selfNotifies = 0
          peerNotifies = 0
          clearActiveListDrag()
          clearBaseline = { self: selfNotifies, peer: peerNotifies }
          callbacksLog.length = 0
          onDragStart.mockClear()
          onDragEnd.mockClear()
          onDrop.mockClear()
        }
        if (action === 'clearActiveListDrag') {
          peer.startDrag({ id: 'peer-item', index: 0, containerId: 'right' })
        }
        source.startDrag(items()[0])
        source.dragOver(items()[2])
        callbacksLog.length = 0
        selfNotifies = 0
        peerNotifies = 0

        const dropResult = (() => {
          try {
            return { value: source!.drop(), threw: null as unknown }
          } catch (error) {
            return { value: null, threw: error }
          }
        })()
        expect(dropResult.threw).toBeNull()
        expect(dropResult.value?.item.id).toBe('a')
        expect(onDrop).toHaveBeenCalledTimes(1)

        if (action === 'endDrag') {
          expect(callbacksLog).toEqual(['drop:a', 'end:a:true'])
          expect(selfNotifies).toBe(1)
          expect(peerNotifies).toBe(1)
          expect(source!.getState().isDragging).toBe(false)
        } else if (action === 'startDrag') {
          expect(callbacksLog).toEqual(['drop:a', 'end:a:true', 'start:next'])
          expect(selfNotifies).toBe(1)
          expect(peerNotifies).toBe(1)
          expect(source!.getState().isDragging).toBe(true)
          expect(source!.getState().draggedItem?.id).toBe('next')
        } else if (action === 'dispose') {
          expect(callbacksLog).toEqual(['drop:a'])
          expect(selfNotifies).toBe(1)
          expect(peerNotifies).toBe(1)
          expect(source!.getState().isDragging).toBe(false)
        } else {
          expect(callbacksLog).toEqual(['drop:a'])
          expect(clearBaseline).not.toBeNull()
          expect(selfNotifies).toBe(clearBaseline!.self)
          expect(peerNotifies).toBe(clearBaseline!.peer)
          expect(source!.getState().isDragging).toBe(false)
          expect(peer.getState().isDragging).toBe(false)
        }
      } finally {
        unsubSelf()
        unsubPeer()
        source?.dispose()
        peer.dispose()
        clearActiveListDrag()
      }
    }
  )

  it('does not write old drop fields into a replacement session and keeps normal drop order', () => {
    const sequence: string[] = []
    let replaceOnDrop = false
    let reenterOnDragEnd = false
    const onDragEnd = vi.fn(({ item, cancelled }: DragEndEvent) => {
      sequence.push('end:' + item.id + ':' + cancelled)
      if (reenterOnDragEnd && !cancelled) {
        source.startDrag({ id: 'after', index: 0, containerId: 'left' })
      }
    })
    const source = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({ crossContainer: true }),
      getCallbacks: () => ({
        onDrop: () => {
          sequence.push('drop')
          if (replaceOnDrop) {
            source.startDrag({ id: 'fresh', index: 0, containerId: 'left' })
          }
        },
        onDragEnd
      })
    })
    let selfNotifies = 0
    let peerNotifies = 0
    const peer = createListReorderController({
      getContainerId: () => 'right',
      getConfig: () => ({ crossContainer: true }),
      getCallbacks: () => ({})
    })
    const unsubSelf = source.subscribe(() => {
      selfNotifies++
      source.getState()
    })
    const unsubPeer = peer.subscribe(() => {
      peerNotifies++
      peer.getState()
    })

    try {
      // Normal non-reentrant drop: exact callback and notification order baseline.
      source.startDrag(items()[0])
      source.dragOver(items()[2])
      sequence.length = 0
      selfNotifies = 0
      peerNotifies = 0
      const normalResult = source.drop()
      source.endDrag()
      expect(normalResult?.item.id).toBe('a')
      expect(sequence).toEqual(['drop', 'end:a:false'])
      expect(selfNotifies).toBe(1)
      expect(peerNotifies).toBe(1)
      expect(source.getState().isDragging).toBe(false)

      // Replacement inside onDrop must survive with clean didDrop/endedAfterDrop fields.
      replaceOnDrop = true
      source.startDrag(items()[1])
      source.dragOver(items()[2])
      sequence.length = 0
      selfNotifies = 0
      peerNotifies = 0
      const replacedResult = source.drop()
      expect(replacedResult?.item.id).toBe('b')
      expect(sequence).toEqual(['drop', 'end:b:true'])
      expect(selfNotifies).toBe(1)
      expect(peerNotifies).toBe(1)
      expect(source.getState().isDragging).toBe(true)
      expect(source.getState().draggedItem?.id).toBe('fresh')

      // A clean new session ends with cancelled=true (didDrop=false, endedAfterDrop=false).
      sequence.length = 0
      source.endDrag()
      expect(sequence).toEqual(['end:fresh:true'])
      expect(source.getState().isDragging).toBe(false)

      // Secondary reentry from onDragEnd itself must not clear the newly started session.
      replaceOnDrop = false
      reenterOnDragEnd = true
      source.startDrag(items()[0])
      source.dragOver(items()[2])
      sequence.length = 0
      expect(() => source.drop()).not.toThrow()
      expect(sequence).toEqual(['drop', 'end:a:false'])
      expect(source.getState().isDragging).toBe(true)
      expect(source.getState().draggedItem?.id).toBe('after')
      expect(source.endDrag()).toBeUndefined()
      expect(source.getState().isDragging).toBe(false)
      expect(() => peer.drop()).not.toThrow()
    } finally {
      unsubSelf()
      unsubPeer()
      source.dispose()
      peer.dispose()
      clearActiveListDrag()
    }
  })

  it('notifies a hovered peer once when onDragEnd starts a replacement session', () => {
    let replaceOnDragEnd = false
    const endEvents: Array<{ id: string | number; cancelled: boolean }> = []
    const source = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({ crossContainer: true }),
      getCallbacks: () => ({
        onDragEnd: (event) => {
          endEvents.push({ id: event.item.id, cancelled: event.cancelled })
          if (replaceOnDragEnd && !event.cancelled) {
            replaceOnDragEnd = false
            source.startDrag({ id: 'next', index: 0, containerId: 'left' })
          }
        }
      })
    })
    const peer = createListReorderController({
      getContainerId: () => 'right',
      getConfig: () => ({ crossContainer: true }),
      getCallbacks: () => ({})
    })
    let lastSeenPeerDragging = false
    const peerNotificationsDuringDrop: boolean[] = []
    let inDrop = false
    const unsubSelf = source.subscribe(() => {})
    const unsubPeer = peer.subscribe(() => {
      const state = peer.getState()
      lastSeenPeerDragging = state.isDragging
      if (inDrop) peerNotificationsDuringDrop.push(state.isDragging)
    })

    try {
      replaceOnDragEnd = true
      source.startDrag({ id: 'a', index: 0, containerId: 'left' })
      source.dragOver({ id: 'c', index: 0, containerId: 'right' }, undefined, 'right')
      expect(peer.getState().isDragging).toBe(true)
      expect(peer.getState().draggedItem?.id).toBe('a')

      let dropError: unknown = null
      let dropValue: DragDropEvent | null = null
      inDrop = true
      try {
        dropValue = source.drop()
      } catch (error) {
        dropError = error
      } finally {
        inDrop = false
      }

      expect(dropError).toBeNull()
      expect(dropValue?.item.id).toBe('a')
      expect(source.getState().isDragging).toBe(true)
      expect(source.getState().draggedItem?.id).toBe('next')
      expect(endEvents).toEqual([{ id: 'a', cancelled: false }])
      expect(peerNotificationsDuringDrop.length).toBeGreaterThanOrEqual(1)
      expect(lastSeenPeerDragging).toBe(false)
      expect(peer.getState().isDragging).toBe(false)

      endEvents.length = 0
      source.endDrag()
      expect(endEvents).toEqual([{ id: 'next', cancelled: true }])
      expect(source.getState().isDragging).toBe(false)
    } finally {
      unsubSelf()
      unsubPeer()
      source.dispose()
      peer.dispose()
      clearActiveListDrag()
    }
  })

  it('keeps a session started in onDragEnd alive on direct endDrag without duplicate cancel', () => {
    const makeItem = (id: string, containerId = 'left'): DragItem => ({ id, index: 0, containerId })
    const runCase = (
      cancelledArg: boolean | undefined,
      freshContainer: string,
      hoverPeer: boolean
    ) => {
      const events: string[] = []
      let source: ListReorderController | undefined
      let once = false
      const onDragEnd = vi.fn(({ item, cancelled }: DragEndEvent) => {
        events.push('end:' + item.id + ':' + cancelled)
        if (!once) {
          once = true
          source?.startDrag(makeItem('fresh', freshContainer))
        }
      })
      source = createListReorderController({
        getContainerId: () => 'left',
        getConfig: () => ({ crossContainer: true }),
        getCallbacks: () => ({
          onDragStart: ({ item }) => events.push('start:' + item.id),
          onDragEnd
        })
      })
      const peer = createListReorderController({
        getContainerId: () => 'right',
        getConfig: () => ({ crossContainer: true }),
        getCallbacks: () => ({})
      })
      let selfNotifies = 0
      let peerNotifies = 0
      const peerSeen: string[] = []
      const unsubSelf = source.subscribe(() => {
        selfNotifies++
      })
      const unsubPeer = peer.subscribe(() => {
        peerNotifies++
        const s = peer.getState()
        peerSeen.push((s.isDragging ? '1' : '0') + ':' + (s.draggedItem?.id ?? '-'))
      })
      try {
        source.startDrag(makeItem('orig'))
        if (hoverPeer) {
          source.dragOver(makeItem('r1', 'right'), undefined, 'right')
          expect(peer.getState().isDragging).toBe(true)
        }
        events.length = 0
        selfNotifies = 0
        peerNotifies = 0
        peerSeen.length = 0

        source.endDrag(cancelledArg)
        const expectedCancelled = cancelledArg ?? true
        expect(events).toEqual(['end:orig:' + expectedCancelled, 'start:fresh'])
        expect(selfNotifies).toBe(1)
        expect(peerNotifies).toBe(1)
        expect(peerSeen).toEqual([freshContainer === 'right' ? '1:fresh' : '0:-'])
        const freshState = source.getState()
        expect(freshState.isDragging).toBe(true)
        expect(freshState.draggedItem?.id).toBe('fresh')
        expect(freshState.targetContainerId).toBe(freshContainer)

        if (freshContainer === 'right') {
          expect(peer.getState().isDragging).toBe(true)
          expect(peer.getState().draggedItem?.id).toBe('fresh')
        } else {
          expect(peer.getState().isDragging).toBe(false)
          expect(peer.getState().draggedItem).toBeNull()
        }

        events.length = 0
        source.endDrag()
        expect(events).toEqual(['end:fresh:true'])
        expect(source.getState().isDragging).toBe(false)
        expect(peer.getState().isDragging).toBe(false)
      } finally {
        unsubSelf()
        unsubPeer()
        source?.dispose()
        peer.dispose()
        clearActiveListDrag()
      }
    }

    runCase(true, 'left', false)
    runCase(undefined, 'left', false)
    runCase(true, 'left', true)
    runCase(undefined, 'left', true)
    runCase(undefined, 'right', true)
  })

  it('keeps onDragEnd endDrag reentry and cleanup combinations finite and self-consistent', () => {
    const unguardedEvents: string[] = []
    let unguardedSource: ListReorderController | undefined
    unguardedSource = createListReorderController({
      getContainerId: () => 'left',
      getConfig: () => ({ crossContainer: true }),
      getCallbacks: () => ({
        onDragEnd: ({ item, cancelled }) => {
          unguardedEvents.push('end:' + item.id + ':' + cancelled)
          unguardedSource?.endDrag()
        }
      })
    })
    try {
      unguardedSource.startDrag({ id: 'orig', index: 0, containerId: 'left' })
      expect(() => unguardedSource?.endDrag()).not.toThrow()
      expect(unguardedEvents).toEqual(['end:orig:true'])
      expect(unguardedSource.getState().isDragging).toBe(false)
    } finally {
      unguardedSource.dispose()
      clearActiveListDrag()
    }
    const cases: Array<{
      name: string
      hook: (self: ListReorderController) => void
      expectedEvents: string[]
      selfNotifies: number
      peerNotifies: number
    }> = [
      {
        name: 'unguarded endDrag',
        hook: (self) => self.endDrag(),
        expectedEvents: ['end:orig:true'],
        selfNotifies: 1,
        peerNotifies: 1
      },
      {
        name: 'unguarded endDrag(true)',
        hook: (self) => self.endDrag(true),
        expectedEvents: ['end:orig:true'],
        selfNotifies: 1,
        peerNotifies: 1
      },
      {
        name: 'once endDrag(false)',
        hook: (self) => {
          self.endDrag(false)
        },
        expectedEvents: ['end:orig:true'],
        selfNotifies: 1,
        peerNotifies: 1
      },
      {
        name: 'startDrag then endDrag(true)',
        hook: (self) => {
          self.startDrag({ id: 'fresh', index: 0, containerId: 'left' })
          self.endDrag(true)
        },
        expectedEvents: ['end:orig:true', 'start:fresh', 'end:fresh:true'],
        selfNotifies: 2,
        peerNotifies: 2
      },
      {
        name: 'clearActiveListDrag',
        hook: () => clearActiveListDrag(),
        expectedEvents: ['end:orig:true'],
        selfNotifies: -1,
        peerNotifies: -1
      },
      {
        name: 'dispose',
        hook: (self) => self.dispose(),
        expectedEvents: ['end:orig:true'],
        selfNotifies: 1,
        peerNotifies: 1
      }
    ]

    for (const entry of cases) {
      const events: string[] = []
      let armed = true
      const source = createListReorderController({
        getContainerId: () => 'left',
        getConfig: () => ({ crossContainer: true }),
        getCallbacks: () => ({
          onDragStart: ({ item }) => events.push('start:' + item.id),
          onDragEnd: ({ item, cancelled }) => {
            events.push('end:' + item.id + ':' + cancelled)
            if (armed) {
              armed = false
              entry.hook(source)
            }
          }
        })
      })
      const peer = createListReorderController({
        getContainerId: () => 'right',
        getConfig: () => ({ crossContainer: true }),
        getCallbacks: () => ({})
      })
      let selfNotifies = 0
      let peerNotifies = 0
      const unsubSelf = source.subscribe(() => {
        selfNotifies++
      })
      const unsubPeer = peer.subscribe(() => {
        peerNotifies++
        peer.getState()
      })
      try {
        if (entry.name === 'clearActiveListDrag') {
          armed = false
          source.startDrag({ id: 'orig', index: 0, containerId: 'left' })
          source.dragOver({ id: 'r1', index: 1, containerId: 'right' }, undefined, 'right')
          selfNotifies = 0
          peerNotifies = 0
          clearActiveListDrag()
          entry.selfNotifies = selfNotifies
          entry.peerNotifies = peerNotifies
          source.endDrag()
        }
        armed = true
        source.startDrag({ id: 'orig', index: 0, containerId: 'left' })
        source.dragOver({ id: 'r1', index: 1, containerId: 'right' }, undefined, 'right')
        events.length = 0
        selfNotifies = 0
        peerNotifies = 0

        expect(() => source.endDrag(), entry.name).not.toThrow()
        expect(events, entry.name).toEqual(entry.expectedEvents)
        expect(source.getState().isDragging, entry.name).toBe(false)
        expect(peer.getState().isDragging, entry.name).toBe(false)
        expect(selfNotifies, entry.name).toBe(entry.selfNotifies)
        expect(peerNotifies, entry.name).toBe(entry.peerNotifies)
      } finally {
        unsubSelf()
        unsubPeer()
        source.dispose()
        peer.dispose()
        clearActiveListDrag()
      }
    }
  })
})
