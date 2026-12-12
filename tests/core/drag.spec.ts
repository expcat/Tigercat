import { describe, it, expect, vi } from 'vitest'
import {
  createDragState,
  handleDragStart,
  handleDragOver,
  handleDrop,
  handleDragEnd,
  updateDragOffset,
  reorderItems,
  moveItemBetweenContainers,
  isSameContainerDrag,
  isCrossContainerDrag,
  isValidDragHandle,
  isDragEnabled,
  toDragItems,
  getDefaultDragConfig,
  resolveDragConfig,
  createDocumentDragSession
} from '@expcat/tigercat-core'
import type { DragItem, DragState, DragCallbacks, DragConfig } from '@expcat/tigercat-core'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeItems(count: number, containerId = 'list-1'): DragItem[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `item-${i}`,
    index: i,
    containerId,
    data: { label: `Item ${i}` }
  }))
}

// ---------------------------------------------------------------------------
// createDragState
// ---------------------------------------------------------------------------

describe('createDragState', () => {
  it('returns default state with all fields initialized', () => {
    const state = createDragState()
    expect(state.isDragging).toBe(false)
    expect(state.draggedItem).toBeNull()
    expect(state.hoveredItem).toBeNull()
    expect(state.sourceContainerId).toBeNull()
    expect(state.targetContainerId).toBeNull()
    expect(state.sourceIndex).toBe(-1)
    expect(state.targetIndex).toBe(-1)
    expect(state.offsetX).toBe(0)
    expect(state.offsetY).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// handleDragStart
// ---------------------------------------------------------------------------

describe('handleDragStart', () => {
  it('sets isDragging to true and stores item info', () => {
    const state = createDragState()
    const item = makeItems(1)[0]
    handleDragStart(state, item, 'container-a')

    expect(state.isDragging).toBe(true)
    expect(state.draggedItem).toEqual(item)
    expect(state.sourceContainerId).toBe('container-a')
    expect(state.targetContainerId).toBe('container-a')
    expect(state.sourceIndex).toBe(0)
    expect(state.targetIndex).toBe(0)
  })

  it('calls onDragStart callback', () => {
    const state = createDragState()
    const item = makeItems(1)[0]
    const cb: DragCallbacks = {
      onDragStart: vi.fn()
    }
    handleDragStart(state, item, 'c1', cb)

    expect(cb.onDragStart).toHaveBeenCalledOnce()
    expect(cb.onDragStart).toHaveBeenCalledWith({
      item: expect.objectContaining({ id: 'item-0' }),
      containerId: 'c1'
    })
  })

  it('copies item to prevent external mutation', () => {
    const state = createDragState()
    const item = makeItems(1)[0]
    handleDragStart(state, item, 'c1')
    item.index = 999
    expect(state.draggedItem?.index).toBe(0)
  })

  it('resets offsets to zero', () => {
    const state = createDragState()
    state.offsetX = 100
    state.offsetY = 200
    handleDragStart(state, makeItems(1)[0], 'c1')
    expect(state.offsetX).toBe(0)
    expect(state.offsetY).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// handleDragOver
// ---------------------------------------------------------------------------

describe('handleDragOver', () => {
  it('updates target index and hovered item', () => {
    const state = createDragState()
    const items = makeItems(5)
    handleDragStart(state, items[0], 'c1')
    handleDragOver(state, items[3], 'c1')

    expect(state.targetIndex).toBe(3)
    expect(state.hoveredItem?.id).toBe('item-3')
  })

  it('does nothing if not dragging', () => {
    const state = createDragState()
    const items = makeItems(3)
    handleDragOver(state, items[1], 'c1')
    expect(state.targetIndex).toBe(-1)
    expect(state.hoveredItem).toBeNull()
  })

  it('handles null overItem gracefully', () => {
    const state = createDragState()
    handleDragStart(state, makeItems(1)[0], 'c1')
    handleDragOver(state, null, 'c1')
    expect(state.hoveredItem).toBeNull()
  })

  it('updates target container for cross-container drag', () => {
    const state = createDragState()
    handleDragStart(state, makeItems(1)[0], 'c1')
    handleDragOver(state, { id: 'x', index: 2, containerId: 'c2' }, 'c2')
    expect(state.targetContainerId).toBe('c2')
  })

  it('calls onDragOver callback', () => {
    const state = createDragState()
    const cb: DragCallbacks = { onDragOver: vi.fn() }
    handleDragStart(state, makeItems(1)[0], 'c1')
    handleDragOver(state, { id: 'x', index: 2 }, 'c1', cb)
    expect(cb.onDragOver).toHaveBeenCalledOnce()
  })
})

// ---------------------------------------------------------------------------
// handleDrop
// ---------------------------------------------------------------------------

describe('handleDrop', () => {
  it('returns drop event with correct from/to info', () => {
    const state = createDragState()
    const items = makeItems(5)
    handleDragStart(state, items[1], 'c1')
    handleDragOver(state, items[3], 'c1')

    const event = handleDrop(state)
    expect(event).not.toBeNull()
    expect(event?.fromIndex).toBe(1)
    expect(event?.toIndex).toBe(3)
    expect(event?.fromContainerId).toBe('c1')
    expect(event?.toContainerId).toBe('c1')
    expect(event?.item.id).toBe('item-1')
  })

  it('resets state after drop', () => {
    const state = createDragState()
    handleDragStart(state, makeItems(1)[0], 'c1')
    handleDrop(state)
    expect(state.isDragging).toBe(false)
    expect(state.draggedItem).toBeNull()
  })

  it('returns null if not dragging', () => {
    const state = createDragState()
    expect(handleDrop(state)).toBeNull()
  })

  it('calls onDrop callback', () => {
    const state = createDragState()
    const cb: DragCallbacks = { onDrop: vi.fn() }
    handleDragStart(state, makeItems(1)[0], 'c1')
    handleDrop(state, cb)
    expect(cb.onDrop).toHaveBeenCalledOnce()
  })

  it('handles cross-container drop', () => {
    const state = createDragState()
    handleDragStart(state, makeItems(1, 'c1')[0], 'c1')
    handleDragOver(state, { id: 'target', index: 2, containerId: 'c2' }, 'c2')
    const event = handleDrop(state)
    expect(event?.fromContainerId).toBe('c1')
    expect(event?.toContainerId).toBe('c2')
  })
})

// ---------------------------------------------------------------------------
// handleDragEnd
// ---------------------------------------------------------------------------

describe('handleDragEnd', () => {
  it('resets state and fires callback', () => {
    const state = createDragState()
    const cb: DragCallbacks = { onDragEnd: vi.fn() }
    handleDragStart(state, makeItems(1)[0], 'c1')
    handleDragEnd(state, true, cb)

    expect(state.isDragging).toBe(false)
    expect(cb.onDragEnd).toHaveBeenCalledWith({
      item: expect.objectContaining({ id: 'item-0' }),
      cancelled: true
    })
  })

  it('does nothing if not dragging', () => {
    const state = createDragState()
    const cb: DragCallbacks = { onDragEnd: vi.fn() }
    handleDragEnd(state, false, cb)
    expect(cb.onDragEnd).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------
// updateDragOffset
// ---------------------------------------------------------------------------

describe('updateDragOffset', () => {
  it('updates offset values', () => {
    const state = createDragState()
    updateDragOffset(state, 50, 75)
    expect(state.offsetX).toBe(50)
    expect(state.offsetY).toBe(75)
  })
})

// ---------------------------------------------------------------------------
// reorderItems
// ---------------------------------------------------------------------------

describe('reorderItems', () => {
  it('moves item forward in the list', () => {
    const items = makeItems(5)
    const result = reorderItems(items, 1, 3)
    expect(result.items.map((i) => i.id)).toEqual([
      'item-0',
      'item-2',
      'item-3',
      'item-1',
      'item-4'
    ])
  })

  it('moves item backward in the list', () => {
    const items = makeItems(5)
    const result = reorderItems(items, 3, 1)
    expect(result.items.map((i) => i.id)).toEqual([
      'item-0',
      'item-3',
      'item-1',
      'item-2',
      'item-4'
    ])
  })

  it('updates indices correctly after reorder', () => {
    const items = makeItems(3)
    const result = reorderItems(items, 0, 2)
    result.items.forEach((item, i) => {
      expect(item.index).toBe(i)
    })
  })

  it('returns unchanged array when fromIndex === toIndex', () => {
    const items = makeItems(3)
    const result = reorderItems(items, 1, 1)
    expect(result.items.map((i) => i.id)).toEqual(['item-0', 'item-1', 'item-2'])
  })

  it('returns unchanged array for out-of-bounds fromIndex', () => {
    const items = makeItems(3)
    const result = reorderItems(items, -1, 2)
    expect(result.items).toHaveLength(3)
  })

  it('returns unchanged array for out-of-bounds toIndex', () => {
    const items = makeItems(3)
    const result = reorderItems(items, 0, 10)
    expect(result.items).toHaveLength(3)
  })

  it('does not mutate original array', () => {
    const items = makeItems(3)
    const originalIds = items.map((i) => i.id)
    reorderItems(items, 0, 2)
    expect(items.map((i) => i.id)).toEqual(originalIds)
  })

  it('handles single-item array', () => {
    const items = makeItems(1)
    const result = reorderItems(items, 0, 0)
    expect(result.items).toHaveLength(1)
    expect(result.items[0].id).toBe('item-0')
  })

  it('handles empty array', () => {
    const result = reorderItems([], 0, 0)
    expect(result.items).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// moveItemBetweenContainers
// ---------------------------------------------------------------------------

describe('moveItemBetweenContainers', () => {
  it('moves item from source to target', () => {
    const source = makeItems(3, 'src')
    const target = makeItems(2, 'tgt')
    const result = moveItemBetweenContainers(source, target, 1, 0)

    expect(result.sourceItems).toHaveLength(2)
    expect(result.targetItems).toHaveLength(3)
    expect(result.movedItem.id).toBe('item-1')
    expect(result.targetItems[0].id).toBe('item-1')
  })

  it('updates indices in both containers', () => {
    const source = makeItems(3, 'src')
    const target = makeItems(2, 'tgt')
    const result = moveItemBetweenContainers(source, target, 0, 1)

    result.sourceItems.forEach((item, i) => expect(item.index).toBe(i))
    result.targetItems.forEach((item, i) => expect(item.index).toBe(i))
  })

  it('clamps toIndex to target length', () => {
    const source = makeItems(2, 'src')
    const target = makeItems(1, 'tgt')
    const result = moveItemBetweenContainers(source, target, 0, 100)

    expect(result.targetItems).toHaveLength(2)
    expect(result.movedItem.index).toBe(1) // clamped to end
  })

  it('handles move to empty target', () => {
    const source = makeItems(3, 'src')
    const result = moveItemBetweenContainers(source, [], 0, 0)

    expect(result.sourceItems).toHaveLength(2)
    expect(result.targetItems).toHaveLength(1)
    expect(result.targetItems[0].id).toBe('item-0')
  })

  it('returns null when fromIndex is out of range instead of moving the first item', () => {
    const source = makeItems(2)
    const target = makeItems(2)
    expect(moveItemBetweenContainers(source, target, -1, 0)).toBeNull()
    expect(moveItemBetweenContainers(source, target, 9, 0)).toBeNull()
    expect(source).toHaveLength(2)
    expect(target).toHaveLength(2)
  })

  it('does not mutate original arrays', () => {
    const source = makeItems(3)
    const target = makeItems(2)
    const sourceLen = source.length
    const targetLen = target.length
    moveItemBetweenContainers(source, target, 0, 0)
    expect(source).toHaveLength(sourceLen)
    expect(target).toHaveLength(targetLen)
  })
})

// ---------------------------------------------------------------------------
// State Inspection Helpers
// ---------------------------------------------------------------------------

describe('isSameContainerDrag', () => {
  it('returns true when source equals target', () => {
    const state = createDragState()
    handleDragStart(state, makeItems(1)[0], 'c1')
    expect(isSameContainerDrag(state)).toBe(true)
  })
})

describe('isCrossContainerDrag', () => {
  it('returns true when containers differ', () => {
    const state = createDragState()
    handleDragStart(state, makeItems(1)[0], 'c1')
    handleDragOver(state, { id: 'x', index: 0 }, 'c2')
    expect(isCrossContainerDrag(state)).toBe(true)
  })

  it('returns false when not dragging', () => {
    const state = createDragState()
    expect(isCrossContainerDrag(state)).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Config Helpers
// ---------------------------------------------------------------------------

describe('isDragEnabled', () => {
  it('returns true with no config', () => {
    expect(isDragEnabled()).toBe(true)
  })

  it('returns false when disabled is true', () => {
    expect(isDragEnabled({ disabled: true })).toBe(false)
  })
})

describe('isValidDragHandle', () => {
  it('returns true when no handleSelector', () => {
    const el = document.createElement('div')
    expect(isValidDragHandle(el)).toBe(true)
  })

  it('returns true when element matches handleSelector', () => {
    const parent = document.createElement('div')
    const handle = document.createElement('span')
    handle.className = 'drag-handle'
    parent.appendChild(handle)
    expect(isValidDragHandle(handle, { handleSelector: '.drag-handle' })).toBe(true)
  })

  it('returns false when element does not match handleSelector', () => {
    const el = document.createElement('div')
    el.className = 'not-a-handle'
    expect(isValidDragHandle(el, { handleSelector: '.drag-handle' })).toBe(false)
  })
})

describe('getDefaultDragConfig', () => {
  it('returns vertical defaults with a matching Y lock', () => {
    const config = getDefaultDragConfig()
    expect(config.axis).toBe('vertical')
    expect(config.disabled).toBe(false)
    expect(config.lockAxis).toBe('y')
    expect(config.dragThreshold).toBeGreaterThan(0)
    expect(typeof config.dragClass).toBe('string')
    expect(config).not.toHaveProperty('ghostClass')
    expect(config).not.toHaveProperty('scrollSpeed')
  })
})

describe('resolveDragConfig', () => {
  it('merges user config with defaults', () => {
    const config = resolveDragConfig({ axis: 'horizontal', disabled: true })
    expect(config.axis).toBe('horizontal')
    expect(config.disabled).toBe(true)
    expect(config.lockAxis).toBe('x')
  })

  it('does not lock an axis when axis is both', () => {
    const config = resolveDragConfig({ axis: 'both' })
    expect(config.lockAxis).toBeUndefined()
  })

  it('keeps an explicit lockAxis even when axis is both', () => {
    const config = resolveDragConfig({ axis: 'both', lockAxis: 'x' })
    expect(config.lockAxis).toBe('x')
  })

  it('returns defaults when no config provided', () => {
    const config = resolveDragConfig()
    expect(config).toEqual(getDefaultDragConfig())
  })
})

// ---------------------------------------------------------------------------
// Document Pointer Session
// ---------------------------------------------------------------------------

function dispatchPointer(
  type: string,
  init: PointerEventInit & { clientX: number; clientY: number }
): void {
  document.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, ...init }))
}

function captureThrow(run: () => void): unknown {
  try {
    run()
  } catch (error) {
    return error
  }
  return undefined
}

describe('createDocumentDragSession', () => {
  it('emits movement payloads with deltas from the start point', () => {
    const onMove = vi.fn()
    const session = createDocumentDragSession({
      startX: 10,
      startY: 20,
      ownerDocument: document,
      onMove
    })

    dispatchPointer('pointermove', { clientX: 35, clientY: 50 })

    expect(onMove).toHaveBeenCalledWith(
      expect.objectContaining({
        startX: 10,
        startY: 20,
        currentX: 35,
        currentY: 50,
        deltaX: 25,
        deltaY: 30,
        cancelled: false
      })
    )

    session.dispose()
  })

  it('emits end payloads and disposes itself on pointerup', () => {
    const onMove = vi.fn()
    const onEnd = vi.fn()
    createDocumentDragSession({
      startX: 10,
      startY: 20,
      ownerDocument: document,
      onMove,
      onEnd
    })

    dispatchPointer('pointerup', { clientX: 15, clientY: 25 })
    dispatchPointer('pointermove', { clientX: 50, clientY: 50 })

    expect(onEnd).toHaveBeenCalledWith(
      expect.objectContaining({
        currentX: 15,
        currentY: 25,
        deltaX: 5,
        deltaY: 5,
        cancelled: false
      })
    )
    expect(onMove).not.toHaveBeenCalled()
  })

  it('does not emit onMove until the drag threshold is crossed', () => {
    const onMove = vi.fn()
    const session = createDocumentDragSession({
      startX: 0,
      startY: 0,
      ownerDocument: document,
      dragThreshold: 10,
      onMove
    })

    dispatchPointer('pointermove', { clientX: 3, clientY: 4 })
    expect(onMove).not.toHaveBeenCalled()

    dispatchPointer('pointermove', { clientX: 8, clientY: 8 })
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenCalledWith(
      expect.objectContaining({ currentX: 8, currentY: 8, deltaX: 8, deltaY: 8 })
    )

    session.dispose()
  })

  it('locks movement to a single axis', () => {
    const onMove = vi.fn()
    const session = createDocumentDragSession({
      startX: 10,
      startY: 20,
      ownerDocument: document,
      lockAxis: 'x',
      onMove
    })

    dispatchPointer('pointermove', { clientX: 40, clientY: 80 })

    expect(onMove).toHaveBeenCalledWith(
      expect.objectContaining({
        currentX: 40,
        currentY: 20,
        deltaX: 30,
        deltaY: 0
      })
    )

    session.dispose()
  })

  it('disposes on pointercancel and stops further onMove', () => {
    const onMove = vi.fn()
    const onEnd = vi.fn()
    createDocumentDragSession({
      startX: 0,
      startY: 0,
      ownerDocument: document,
      onMove,
      onEnd
    })

    dispatchPointer('pointermove', { clientX: 12, clientY: 4 })
    dispatchPointer('pointercancel', { clientX: 12, clientY: 4 })
    dispatchPointer('pointermove', { clientX: 40, clientY: 40 })

    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ cancelled: true }))
  })

  it('cancels on Escape and restores user-select', () => {
    const onEnd = vi.fn()
    document.documentElement.style.userSelect = 'auto'
    createDocumentDragSession({
      startX: 0,
      startY: 0,
      ownerDocument: document,
      onMove: vi.fn(),
      onEnd
    })
    expect(document.documentElement.style.userSelect).toBe('none')

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))

    expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ cancelled: true }))
    expect(document.documentElement.style.userSelect).toBe('auto')
  })

  it('removes listeners when disposed manually', () => {
    const onMove = vi.fn()
    const onEnd = vi.fn()
    const session = createDocumentDragSession({
      startX: 0,
      startY: 0,
      ownerDocument: document,
      onMove,
      onEnd
    })

    session.dispose()
    dispatchPointer('pointermove', { clientX: 10, clientY: 10 })
    dispatchPointer('pointerup', { clientX: 10, clientY: 10 })

    expect(onMove).not.toHaveBeenCalled()
    expect(onEnd).not.toHaveBeenCalled()
  })

  it('restores user-select only after the last overlapping session ends', () => {
    const root = document.documentElement
    root.style.userSelect = 'text'
    const a = createDocumentDragSession({
      startX: 0,
      startY: 0,
      ownerDocument: document,
      onMove: vi.fn()
    })
    const b = createDocumentDragSession({
      startX: 0,
      startY: 0,
      ownerDocument: document,
      onMove: vi.fn()
    })
    expect(root.style.userSelect).toBe('none')

    a.dispose()
    expect(root.style.userSelect).toBe('none')
    b.dispose()
    expect(root.style.userSelect).toBe('text')

    root.style.userSelect = ''
  })

  it.each<[string, () => Event]>([
    ['pointerup', () => new PointerEvent('pointerup', { bubbles: true, pointerId: 1 })],
    ['pointercancel', () => new PointerEvent('pointercancel', { bubbles: true, pointerId: 1 })],
    ['Escape', () => new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })]
  ])('releases the session when onEnd throws on %s', (_, createEndEvent) => {
    const root = document.documentElement
    const target = document.createElement('div')
    const releasePointerCapture = vi.fn()
    target.setPointerCapture = vi.fn()
    target.releasePointerCapture = releasePointerCapture
    root.style.userSelect = 'text'
    const boom = new Error('onEnd failed')
    const onMove = vi.fn()
    const userSelectAtEnd: string[] = []
    const addEventListener = vi.spyOn(document, 'addEventListener')
    const removeEventListener = vi.spyOn(document, 'removeEventListener')
    const session = createDocumentDragSession({
      startX: 10,
      startY: 20,
      ownerDocument: document,
      pointerTarget: target,
      pointerId: 1,
      onMove,
      onEnd: () => {
        userSelectAtEnd.push(root.style.userSelect)
        throw boom
      }
    })
    const event = createEndEvent()
    const endListener = addEventListener.mock.calls.find(
      ([type]) => type === event.type
    )?.[1] as EventListener

    try {
      // Called directly: a dispatched listener error is reported, not rethrown.
      expect(captureThrow(() => endListener(event))).toBe(boom)
      expect(userSelectAtEnd).toEqual(['none'])
      expect(root.style.userSelect).toBe('text')
      expect(new Set(removeEventListener.mock.calls.map(([type]) => type))).toEqual(
        new Set(['pointermove', 'pointerup', 'pointercancel', 'keydown'])
      )
      dispatchPointer('pointermove', { clientX: 30, clientY: 40 })
      expect(onMove).not.toHaveBeenCalled()
      expect(releasePointerCapture).toHaveBeenCalledTimes(1)
      expect(releasePointerCapture).toHaveBeenCalledWith(1)
    } finally {
      session.dispose()
      vi.restoreAllMocks()
    }
  })

  it('keeps an overlapping session locked when the other ends with a throwing onEnd', () => {
    const root = document.documentElement
    root.style.userSelect = 'text'
    const boom = new Error('onEnd failed')
    const onMoveA = vi.fn()
    const onMoveB = vi.fn()
    const addEventListener = vi.spyOn(document, 'addEventListener')
    const a = createDocumentDragSession({
      startX: 0,
      startY: 0,
      ownerDocument: document,
      pointerId: 1,
      onMove: onMoveA,
      onEnd: () => {
        throw boom
      }
    })
    const b = createDocumentDragSession({
      startX: 0,
      startY: 0,
      ownerDocument: document,
      pointerId: 2,
      onMove: onMoveB
    })
    const endListenerA = addEventListener.mock.calls.find(
      ([type]) => type === 'pointerup'
    )?.[1] as EventListener

    try {
      const endA = () =>
        endListenerA(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }))
      expect(captureThrow(endA)).toBe(boom)
      expect(root.style.userSelect).toBe('none')
      dispatchPointer('pointermove', { clientX: 10, clientY: 10, pointerId: 2 })
      expect(onMoveB).toHaveBeenCalledTimes(1)

      dispatchPointer('pointerup', { clientX: 10, clientY: 10, pointerId: 2 })

      expect(root.style.userSelect).toBe('text')
      dispatchPointer('pointermove', { clientX: 10, clientY: 10 })
      expect(onMoveA).not.toHaveBeenCalled()
    } finally {
      a.dispose()
      b.dispose()
      vi.restoreAllMocks()
    }
  })
})

// ---------------------------------------------------------------------------
// toDragItems
// ---------------------------------------------------------------------------

describe('toDragItems', () => {
  it('creates DragItem array from plain objects', () => {
    const data = [
      { id: 'a', name: 'Alpha' },
      { id: 'b', name: 'Beta' }
    ]
    const items = toDragItems(data)
    expect(items).toHaveLength(2)
    expect(items[0].id).toBe('a')
    expect(items[0].index).toBe(0)
    expect(items[0].data).toEqual({ id: 'a', name: 'Alpha' })
    expect(items[1].id).toBe('b')
    expect(items[1].index).toBe(1)
  })

  it('uses custom id key', () => {
    const data = [{ uid: 'x', val: 1 }]
    const items = toDragItems(data, 'uid')
    expect(items[0].id).toBe('x')
  })

  it('falls back to index when id key is missing', () => {
    const data = [{ name: 'no-id' }]
    const items = toDragItems(data)
    expect(items[0].id).toBe('0')
  })

  it('attaches containerId when provided', () => {
    const data = [{ id: '1' }]
    const items = toDragItems(data, 'id', 'my-list')
    expect(items[0].containerId).toBe('my-list')
  })
})
