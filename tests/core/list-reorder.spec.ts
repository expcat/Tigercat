/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  clearActiveListDrag,
  createListReorderController,
  reorderSequence,
  type DragItem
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
})
