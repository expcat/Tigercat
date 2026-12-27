/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  clearActiveListDrag,
  createListReorderController,
  reorderSequence,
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
})
