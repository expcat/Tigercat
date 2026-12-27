import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  getDropIndex,
  createTaskBoardDragController,
  createDefaultDragSnapshot,
  bindTaskBoardColumnId,
  resolveTaskBoardView,
  type TaskBoardDragSnapshot,
  type TaskBoardDragCallbacks,
  type TaskBoardDragController,
  type TaskBoardColumn,
  type TaskBoardCard
} from '@expcat/tigercat-core'
import { installFrameScheduler } from '../utils/frame-scheduler'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeCols(): TaskBoardColumn[] {
  return [
    {
      id: 'todo',
      title: 'To Do',
      cards: [
        { id: 'c1', title: 'Card 1' },
        { id: 'c2', title: 'Card 2' },
        { id: 'c3', title: 'Card 3' }
      ]
    },
    {
      id: 'doing',
      title: 'Doing',
      cards: [{ id: 'c4', title: 'Card 4' }]
    },
    { id: 'done', title: 'Done', cards: [] }
  ]
}

function createMockCallbacks(
  overrides: Partial<TaskBoardDragCallbacks> = {},
  columns: TaskBoardColumn[] = makeCols()
): TaskBoardDragCallbacks & {
  lastSnap: TaskBoardDragSnapshot
  applyCardMoveFn: ReturnType<typeof vi.fn>
  applyColumnMoveFn: ReturnType<typeof vi.fn>
} {
  const applyCardMoveFn = vi.fn()
  const applyColumnMoveFn = vi.fn()
  let lastSnap = createDefaultDragSnapshot()
  const source = columns

  return {
    get lastSnap() {
      return lastSnap
    },
    applyCardMoveFn,
    applyColumnMoveFn,
    onStateChange: (s) => {
      lastSnap = s
      overrides.onStateChange?.(s)
    },
    applyCardMove: overrides.applyCardMove ?? applyCardMoveFn,
    applyColumnMove: overrides.applyColumnMove ?? applyColumnMoveFn,
    getBoardEl: overrides.getBoardEl ?? (() => null),
    getView: overrides.getView ?? (() => resolveTaskBoardView({ columns: source })),
    getSourceColumns: overrides.getSourceColumns ?? (() => source),
    getDir: overrides.getDir ?? (() => 'ltr')
  }
}

function makeDT(json?: string): DataTransfer {
  const map = new Map<string, string>()
  return {
    setData(mime: string, val: string) {
      map.set(mime, val)
    },
    getData(mime: string) {
      return json ?? map.get(mime) ?? ''
    },
    effectAllowed: ''
  } as unknown as DataTransfer
}

function makeRect(left: number, top: number, width: number, height: number): DOMRect {
  return { left, top, width, height, right: left + width, bottom: top + height } as DOMRect
}

function makeTouchEvent(x: number, y: number): TouchEvent {
  return {
    touches: [{ clientX: x, clientY: y }],
    preventDefault: vi.fn()
  } as unknown as TouchEvent
}

function makeBoardWithColumns() {
  const board = document.createElement('div')
  board.setAttribute('data-tiger-task-board', '')
  const todo = document.createElement('div')
  const doing = document.createElement('div')
  todo.setAttribute('data-tiger-taskboard-column', '')
  todo.setAttribute('data-tiger-taskboard-column-id', 'todo')
  doing.setAttribute('data-tiger-taskboard-column', '')
  doing.setAttribute('data-tiger-taskboard-column-id', 'doing')
  vi.spyOn(todo, 'getBoundingClientRect').mockReturnValue(makeRect(0, 0, 100, 200))
  vi.spyOn(doing, 'getBoundingClientRect').mockReturnValue(makeRect(100, 0, 100, 200))

  for (let index = 0; index < 2; index++) {
    const card = document.createElement('div')
    card.setAttribute('data-tiger-taskboard-card', '')
    vi.spyOn(card, 'getBoundingClientRect').mockReturnValue(makeRect(0, index * 40, 100, 40))
    doing.appendChild(card)
  }

  board.append(todo, doing)
  return { board, todo, doing }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('createTaskBoardDragController', () => {
  let cbs: ReturnType<typeof createMockCallbacks>
  let ctrl: TaskBoardDragController
  const cols = makeCols()
  const col0 = cols[0]
  const card0 = col0.cards[0]

  beforeEach(() => {
    cbs = createMockCallbacks()
    ctrl = createTaskBoardDragController(cbs)
  })

  it('returns default snapshot', () => {
    const snap = ctrl.getSnapshot()
    expect(snap.drag).toBeNull()
    expect(snap.dropTargetColumnId).toBeNull()
    expect(snap.dropIndex).toBe(-1)
    expect(snap.kbDrag).toBeNull()
  })

  // ---- HTML5 DnD: cards ----

  describe('card DnD', () => {
    it('cardDragStart sets drag state', () => {
      const dt = makeDT()
      ctrl.cardDragStart(dt, card0, col0)

      expect(cbs.lastSnap.drag).toEqual({
        type: 'card',
        id: 'c1',
        fromColumnId: 'todo',
        fromIndex: 0
      })
    })

    it('cardDragStart does nothing when draggable is false', () => {
      ctrl.setOptions({ draggable: false })
      const dt = makeDT()
      ctrl.cardDragStart(dt, card0, col0)
      expect(cbs.lastSnap.drag).toBeNull()
    })

    it('cardDrop calls applyCardMove', () => {
      const dt1 = makeDT()
      ctrl.cardDragStart(dt1, card0, col0)

      // Simulate drop on 'doing' column
      const dropDT = makeDT(
        JSON.stringify({
          type: 'card',
          cardId: 'c1',
          columnId: 'todo',
          index: 0,
          boardId: ctrl.getBoardId()
        })
      )
      ctrl.cardDrop(dropDT, cols[1])

      expect(cbs.applyCardMoveFn).toHaveBeenCalledWith('c1', 'todo', 'doing', 1)
    })

    it('cardDragOver updates drop target and insertion index', () => {
      const body = document.createElement('div')
      const first = document.createElement('div')
      const second = document.createElement('div')
      first.setAttribute('data-tiger-taskboard-card', '')
      second.setAttribute('data-tiger-taskboard-card', '')
      vi.spyOn(first, 'getBoundingClientRect').mockReturnValue(makeRect(0, 0, 100, 40))
      vi.spyOn(second, 'getBoundingClientRect').mockReturnValue(makeRect(0, 40, 100, 40))
      body.append(first, second)

      ctrl.cardDragStart(makeDT(), card0, col0)
      ctrl.cardDragOver(10, body, cols[1])

      expect(cbs.lastSnap.dropTargetColumnId).toBe('doing')
      expect(cbs.lastSnap.dropIndex).toBe(0)
    })

    it('cardDragOver ignores non-card drags', () => {
      ctrl.columnDragStart(makeDT(), col0, 0)
      ctrl.cardDragOver(10, document.createElement('div'), cols[1])

      expect(cbs.lastSnap.dropTargetColumnId).toBeNull()
      expect(cbs.lastSnap.dropIndex).toBe(-1)
    })

    it('cardDrop ignores invalid and non-card data', () => {
      ctrl.cardDrop(makeDT('not-json'), cols[1])
      ctrl.cardDrop(makeDT(JSON.stringify({ type: 'column', columnId: 'todo', index: 0 })), cols[1])

      expect(cbs.applyCardMoveFn).not.toHaveBeenCalled()
    })

    it('dragEnd resets state', () => {
      ctrl.cardDragStart(makeDT(), card0, col0)
      expect(cbs.lastSnap.drag).not.toBeNull()
      ctrl.dragEnd()
      expect(cbs.lastSnap.drag).toBeNull()
    })

    it('dragLeave clears drop target when related is outside', () => {
      ctrl.cardDragStart(makeDT(), card0, col0)
      // Simulate entering a column
      const snap = ctrl.getSnapshot()
      // Manually set drop target by calling cardDragOver would require DOM, skip
      // Instead test that dragLeave works with card type
      const parent = document.createElement('div')
      const child = document.createElement('div')
      parent.appendChild(child)
      ctrl.dragLeave(parent, null) // related is null = left entirely
      expect(cbs.lastSnap.dropTargetColumnId).toBeNull()
    })

    it('dragLeave does nothing for column drag type', () => {
      ctrl.columnDragStart(makeDT(), col0, 0)
      ctrl.dragLeave(document.createElement('div'), null)
      // Should not reset — dragLeave only affects card drag
      expect(cbs.lastSnap.drag?.type).toBe('column')
    })
  })

  // ---- HTML5 DnD: columns ----

  describe('column DnD', () => {
    it('columnDragStart sets drag state', () => {
      ctrl.columnDragStart(makeDT(), col0, 0)
      expect(cbs.lastSnap.drag).toEqual({
        type: 'column',
        id: 'todo',
        fromIndex: 0
      })
    })

    it('columnDragStart does nothing when columnDraggable is false', () => {
      ctrl.setOptions({ columnDraggable: false })
      ctrl.columnDragStart(makeDT(), col0, 0)
      expect(cbs.lastSnap.drag).toBeNull()
    })

    it('columnDragOver is a no-op (no state change)', () => {
      ctrl.columnDragStart(makeDT(), col0, 0)
      const before = ctrl.getSnapshot()
      ctrl.columnDragOver()
      expect(ctrl.getSnapshot()).toBe(before)
    })

    it('columnDrop maps a visible insertion point back to source indices', () => {
      const { board } = makeBoardWithColumns()
      const columns = makeCols()
      cbs = createMockCallbacks(
        {
          getBoardEl: () => board,
          getView: () => resolveTaskBoardView({ columns, hiddenColumns: ['done'] })
        },
        columns
      )
      ctrl = createTaskBoardDragController(cbs)

      ctrl.columnDrop(
        makeDT(
          JSON.stringify({
            type: 'column',
            columnId: 'todo',
            index: 0,
            boardId: ctrl.getBoardId()
          })
        ),
        175
      )

      expect(cbs.applyColumnMoveFn).toHaveBeenCalledWith(0, 1)
    })

    it('columnDrop uses source id when the first column is hidden', () => {
      const { board } = makeBoardWithColumns()
      const columns = makeCols()
      cbs = createMockCallbacks(
        {
          getBoardEl: () => board,
          getView: () => resolveTaskBoardView({ columns, hiddenColumns: ['todo'] }),
          getSourceColumns: () => columns
        },
        columns
      )
      ctrl = createTaskBoardDragController(cbs)

      ctrl.columnDrop(
        makeDT(
          JSON.stringify({
            type: 'column',
            columnId: 'doing',
            index: 1,
            boardId: ctrl.getBoardId()
          })
        ),
        175
      )

      expect(cbs.applyColumnMoveFn).toHaveBeenCalledWith(1, 2)
    })

    it('columnDrop ignores invalid data and missing board columns', () => {
      ctrl.columnDrop(makeDT('not-json'), 100)
      ctrl.columnDrop(makeDT(JSON.stringify({ type: 'card', cardId: 'c1' })), 100)
      ctrl.columnDrop(makeDT(JSON.stringify({ type: 'column', columnId: 'todo', index: 0 })), 100)

      expect(cbs.applyColumnMoveFn).not.toHaveBeenCalled()
    })
  })

  // ---- Keyboard ----

  describe('keyboard drag', () => {
    it('Enter grabs a card', () => {
      const handled = ctrl.cardKeyDown('Enter', card0, col0)
      expect(handled).toBe(true)
      expect(cbs.lastSnap.kbDrag).toEqual({
        type: 'card',
        id: 'c1',
        fromColumnId: 'todo',
        fromIndex: 0
      })
    })

    it('Space grabs a card', () => {
      expect(ctrl.cardKeyDown(' ', card0, col0)).toBe(true)
      expect(cbs.lastSnap.kbDrag?.id).toBe('c1')
    })

    it('Enter on a different card drops the grabbed card', () => {
      ctrl.cardKeyDown('Enter', card0, col0) // grab c1
      ctrl.cardKeyDown('Enter', cols[1].cards[0], cols[1]) // drop on c4 in 'doing'

      expect(cbs.applyCardMoveFn).toHaveBeenCalledWith('c1', 'todo', 'doing', 0)
      expect(cbs.lastSnap.kbDrag).toBeNull()
    })

    it('Escape cancels keyboard grab', () => {
      ctrl.cardKeyDown('Enter', card0, col0)
      expect(cbs.lastSnap.kbDrag).not.toBeNull()

      const handled = ctrl.cardKeyDown('Escape', card0, col0)
      expect(handled).toBe(true)
      expect(cbs.lastSnap.kbDrag).toBeNull()
    })

    it('Escape returns false when nothing is grabbed', () => {
      expect(ctrl.cardKeyDown('Escape', card0, col0)).toBe(false)
    })

    it('ArrowDown after grab moves the drop indicator, including into an empty column', () => {
      ctrl.cardKeyDown('Enter', cols[1].cards[0], cols[1])
      expect(ctrl.cardKeyDown('ArrowDown', cols[1].cards[0], cols[1])).toBe(true)
      expect(ctrl.cardKeyDown('ArrowDown', cols[1].cards[0], cols[1])).toBe(true)
      expect(cbs.lastSnap.dropTargetColumnId).toBe('done')
      expect(cbs.lastSnap.dropIndex).toBe(0)
    })

    it('Enter on an empty column body drops the grabbed card', () => {
      ctrl.cardKeyDown('Enter', card0, col0)
      expect(ctrl.columnBodyKeyDown('Enter', cols[2])).toBe(true)
      expect(cbs.applyCardMoveFn).toHaveBeenCalledWith('c1', 'todo', 'done', 0)
    })

    it('ignores a second drop while beforeCardMove is pending', async () => {
      let release: (value: void) => void = () => undefined
      const pending = new Promise<void>((resolve) => {
        release = resolve
      })
      const applyCardMove = vi.fn(() => pending)
      cbs = createMockCallbacks({ applyCardMove })
      ctrl = createTaskBoardDragController(cbs)
      ctrl.cardKeyDown('Enter', card0, col0)
      ctrl.columnBodyKeyDown('Enter', cols[2])
      ctrl.columnBodyKeyDown('Enter', cols[1])
      expect(applyCardMove).toHaveBeenCalledTimes(1)
      release()
      await pending
    })

    it('keyboard does nothing when draggable is false', () => {
      ctrl.setOptions({ draggable: false })
      expect(ctrl.cardKeyDown('Enter', card0, col0)).toBe(false)
    })
  })

  // ---- Touch (state-only, no real DOM) ----

  describe('touch card drag', () => {
    it('cardTouchStart does nothing without init', () => {
      // touch tracker not created until init()
      const evt = {
        touches: [{ clientX: 0, clientY: 0 }],
        preventDefault: vi.fn()
      } as unknown as TouchEvent
      ctrl.cardTouchStart(evt, document.createElement('div'), card0, col0)
      expect(cbs.lastSnap.drag).toBeNull()
    })

    it('cardTouchEnd does nothing without active drag', () => {
      // Should not throw
      ctrl.cardTouchEnd()
      expect(cbs.lastSnap.drag).toBeNull()
    })

    it('moves a touched card to the detected column', () => {
      const frames = installFrameScheduler()
      const { board, doing } = makeBoardWithColumns()
      bindTaskBoardColumnId(doing, 'doing')
      const elementFromPoint = vi.spyOn(document, 'elementFromPoint').mockReturnValue(doing)
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 1, configurable: true })
      cbs = createMockCallbacks({ getBoardEl: () => board })
      ctrl = createTaskBoardDragController(cbs)
      ctrl.init()

      ctrl.cardTouchStart(makeTouchEvent(10, 10), document.createElement('div'), card0, col0)
      ctrl.cardTouchMove(makeTouchEvent(150, 70))
      frames.flush()
      ctrl.cardTouchEnd()

      expect(cbs.applyCardMoveFn).toHaveBeenCalledWith('c1', 'todo', 'doing', 1)

      elementFromPoint.mockRestore()
      vi.unstubAllGlobals()
    })
  })

  // ---- Touch drop ownership (D061): only this board's own columns accept a card ----

  describe('touch drop ownership', () => {
    const originalMaxTouchPoints = Object.getOwnPropertyDescriptor(navigator, 'maxTouchPoints')
    let cleanup: (() => void)[] = []

    afterEach(() => {
      cleanup.forEach((fn) => fn())
      cleanup = []
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
      document.body.innerHTML = ''
      if (originalMaxTouchPoints) {
        Object.defineProperty(navigator, 'maxTouchPoints', originalMaxTouchPoints)
      }
    })

    function setupOwnBoard() {
      const frames = installFrameScheduler()
      const { board, todo, doing } = makeBoardWithColumns()
      bindTaskBoardColumnId(todo, 'todo')
      bindTaskBoardColumnId(doing, 'doing')
      document.body.appendChild(board)
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 1, configurable: true })
      const callbacks = createMockCallbacks({ getBoardEl: () => board })
      const controller = createTaskBoardDragController(callbacks)
      controller.init()
      cleanup.push(() => controller.dispose())
      return { frames, board, todo, doing, callbacks, controller }
    }

    function boardColumn(parent: HTMLElement, id: string): HTMLElement {
      const root = document.createElement('div')
      root.setAttribute('data-tiger-task-board', '')
      const col = document.createElement('div')
      col.setAttribute('data-tiger-taskboard-column', '')
      bindTaskBoardColumnId(col, id)
      root.appendChild(col)
      parent.appendChild(root)
      return col
    }

    it('touch drop on a same-id column of another board commits nothing, returning home commits once', () => {
      const { frames, doing, callbacks, controller } = setupOwnBoard()
      const foreign = boardColumn(document.body, 'doing')
      const elementFromPoint = vi.spyOn(document, 'elementFromPoint').mockReturnValue(foreign)

      controller.cardTouchStart(makeTouchEvent(10, 10), document.createElement('div'), card0, col0)
      controller.cardTouchMove(makeTouchEvent(150, 70))
      frames.flush()
      expect(callbacks.lastSnap.dropTargetColumnId).toBeNull()
      controller.cardTouchEnd()
      expect(callbacks.applyCardMoveFn).not.toHaveBeenCalled()
      expect(callbacks.lastSnap.drag).toBeNull()

      elementFromPoint.mockReturnValue(doing)
      controller.cardTouchStart(makeTouchEvent(10, 10), document.createElement('div'), card0, col0)
      controller.cardTouchMove(makeTouchEvent(150, 70))
      frames.flush()
      controller.cardTouchEnd()
      expect(callbacks.applyCardMoveFn).toHaveBeenCalledTimes(1)
      expect(callbacks.applyCardMoveFn).toHaveBeenCalledWith('c1', 'todo', 'doing', 1)
    })

    it('nested board columns and blank points clear the held drop target', () => {
      const { frames, board, doing, callbacks, controller } = setupOwnBoard()
      const nested = boardColumn(board, 'doing')
      const elementFromPoint = vi.spyOn(document, 'elementFromPoint').mockReturnValue(nested)

      controller.cardTouchStart(makeTouchEvent(10, 10), document.createElement('div'), card0, col0)
      controller.cardTouchMove(makeTouchEvent(150, 70))
      frames.flush()
      expect(callbacks.lastSnap.dropTargetColumnId).toBeNull()
      controller.cardTouchEnd()
      expect(callbacks.applyCardMoveFn).not.toHaveBeenCalled()

      // An own-column hit sets the target; a later blank point must clear it
      // before release instead of keeping the stale target.
      elementFromPoint.mockReturnValue(doing)
      controller.cardTouchStart(makeTouchEvent(10, 10), document.createElement('div'), card0, col0)
      controller.cardTouchMove(makeTouchEvent(150, 70))
      frames.flush()
      expect(callbacks.lastSnap.dropTargetColumnId).toBe('doing')
      elementFromPoint.mockReturnValue(null)
      controller.cardTouchMove(makeTouchEvent(300, 70))
      frames.flush()
      expect(callbacks.lastSnap.dropTargetColumnId).toBeNull()
      controller.cardTouchEnd()
      expect(callbacks.applyCardMoveFn).not.toHaveBeenCalled()
    })
  })

  describe('touch column drag', () => {
    it('moves a touched column by final x position', () => {
      const { board } = makeBoardWithColumns()
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 1, configurable: true })
      const columns = makeCols()
      cbs = createMockCallbacks(
        {
          getBoardEl: () => board,
          getView: () => resolveTaskBoardView({ columns, hiddenColumns: ['done'] })
        },
        columns
      )
      ctrl = createTaskBoardDragController(cbs)
      ctrl.init()

      ctrl.columnTouchStart(makeTouchEvent(10, 10), document.createElement('div'), col0)
      ctrl.columnTouchMove(makeTouchEvent(175, 10))
      ctrl.columnTouchEnd()

      expect(cbs.applyColumnMoveFn).toHaveBeenCalledWith(0, 1)
    })

    it('resets a touched column when the board has no columns', () => {
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 1, configurable: true })
      cbs = createMockCallbacks({ getBoardEl: () => null })
      ctrl = createTaskBoardDragController(cbs)
      ctrl.init()

      ctrl.columnTouchStart(makeTouchEvent(10, 10), document.createElement('div'), col0, 0)
      ctrl.columnTouchEnd()

      expect(cbs.applyColumnMoveFn).not.toHaveBeenCalled()
      expect(cbs.lastSnap.drag).toBeNull()
    })
  })

  // ---- Touch cancel and scroll guards (board-level listeners) ----

  describe('touch cancel and scroll guards', () => {
    const originalMaxTouchPoints = Object.getOwnPropertyDescriptor(navigator, 'maxTouchPoints')
    let cleanup: (() => void)[] = []

    afterEach(() => {
      cleanup.forEach((fn) => fn())
      cleanup = []
      vi.unstubAllGlobals()
      if (originalMaxTouchPoints) {
        Object.defineProperty(navigator, 'maxTouchPoints', originalMaxTouchPoints)
      }
    })

    function setupTouchBoard(overrides: Partial<TaskBoardDragCallbacks> = {}) {
      const frames = installFrameScheduler()
      const { board, todo, doing } = makeBoardWithColumns()
      bindTaskBoardColumnId(todo, 'todo')
      bindTaskBoardColumnId(doing, 'doing')
      document.body.appendChild(board)
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 1, configurable: true })
      const callbacks = createMockCallbacks({ getBoardEl: () => board, ...overrides })
      const controller = createTaskBoardDragController(callbacks)
      controller.init()
      cleanup.push(() => {
        controller.dispose()
        board.remove()
      })
      return { frames, board, todo, doing, callbacks, controller }
    }

    function dispatchBoardTouch(target: HTMLElement, type: string, x = 0, y = 0): TouchEvent {
      const point = { clientX: x, clientY: y } as unknown as Touch
      const event = new TouchEvent(type, {
        bubbles: true,
        cancelable: true,
        touches: type === 'touchstart' || type === 'touchmove' ? [point] : [],
        changedTouches: [point]
      })
      target.dispatchEvent(event)
      return event
    }

    it('touchcancel ends the gesture without a proposal and the next drag commits its own card', () => {
      const { frames, todo, doing, callbacks, controller } = setupTouchBoard()
      const elementFromPoint = vi.spyOn(document, 'elementFromPoint').mockReturnValue(todo)
      cleanup.push(() => elementFromPoint.mockRestore())

      const firstCard = document.createElement('div')
      todo.appendChild(firstCard)
      controller.cardTouchStart(makeTouchEvent(10, 10), firstCard, card0, col0)
      controller.cardTouchMove(makeTouchEvent(150, 70))
      expect(callbacks.lastSnap.drag?.id).toBe('c1')

      dispatchBoardTouch(firstCard, 'touchcancel')
      expect(callbacks.applyCardMoveFn).not.toHaveBeenCalled()
      expect(callbacks.lastSnap.drag).toBeNull()
      expect(callbacks.lastSnap.dropTargetColumnId).toBeNull()

      const secondCard = document.createElement('div')
      doing.appendChild(secondCard)
      controller.cardTouchStart(makeTouchEvent(150, 70), secondCard, cols[1].cards[0], cols[1])
      controller.cardTouchMove(makeTouchEvent(60, 30))
      frames.flush()
      controller.cardTouchEnd()

      expect(callbacks.applyCardMoveFn).toHaveBeenCalledTimes(1)
      expect(callbacks.applyCardMoveFn).toHaveBeenCalledWith('c4', 'doing', 'todo', 0)
    })

    it('touchcancel on a column gesture commits nothing and the next column drag commits itself', () => {
      const { board, callbacks, controller } = setupTouchBoard()
      const header = document.createElement('div')
      board.appendChild(header)

      controller.columnTouchStart(makeTouchEvent(10, 10), header, col0)
      controller.columnTouchMove(makeTouchEvent(175, 10))
      expect(callbacks.lastSnap.drag?.type).toBe('column')

      dispatchBoardTouch(header, 'touchcancel')
      expect(callbacks.applyColumnMoveFn).not.toHaveBeenCalled()
      expect(callbacks.lastSnap.drag).toBeNull()

      controller.columnTouchStart(makeTouchEvent(175, 10), header, cols[1])
      controller.columnTouchMove(makeTouchEvent(10, 10))
      controller.columnTouchEnd()

      expect(callbacks.applyColumnMoveFn).toHaveBeenCalledTimes(1)
      expect(callbacks.applyColumnMoveFn).toHaveBeenCalledWith(1, 0)
    })

    it('intercepts board touchmove only while the tracker is active and engaged', () => {
      const { doing, callbacks, controller } = setupTouchBoard()
      expect(dispatchBoardTouch(doing, 'touchmove', 50, 50).defaultPrevented).toBe(false)

      const cardEl = document.createElement('div')
      doing.appendChild(cardEl)
      controller.cardTouchStart(makeTouchEvent(50, 50), cardEl, cols[1].cards[0], cols[1])
      controller.cardTouchMove(makeTouchEvent(52, 52))
      expect(dispatchBoardTouch(doing, 'touchmove', 52, 52).defaultPrevented).toBe(false)

      controller.cardTouchMove(makeTouchEvent(150, 70))
      expect(dispatchBoardTouch(doing, 'touchmove', 150, 70).defaultPrevented).toBe(true)

      controller.cardTouchEnd()
      expect(dispatchBoardTouch(doing, 'touchmove', 150, 90).defaultPrevented).toBe(false)

      controller.cardTouchStart(makeTouchEvent(50, 50), cardEl, cols[1].cards[0], cols[1])
      controller.cardTouchMove(makeTouchEvent(150, 70))
      dispatchBoardTouch(cardEl, 'touchcancel')
      expect(dispatchBoardTouch(doing, 'touchmove', 150, 90).defaultPrevented).toBe(false)
      expect(callbacks.applyCardMoveFn).not.toHaveBeenCalled()
    })

    it('touchcancel revokes the pending touch frame', () => {
      const { frames, doing, callbacks, controller } = setupTouchBoard()
      const cardEl = document.createElement('div')
      doing.appendChild(cardEl)
      controller.cardTouchStart(makeTouchEvent(10, 10), cardEl, card0, col0)
      controller.cardTouchMove(makeTouchEvent(150, 70))
      expect(frames.pendingCount()).toBe(1)

      dispatchBoardTouch(cardEl, 'touchcancel')
      expect(frames.pendingCount()).toBe(0)
      frames.flush()
      expect(callbacks.lastSnap.dropTargetColumnId).toBeNull()
    })

    it('dispose unbinds the touchcancel and touchmove guards', () => {
      let emissions = 0
      const { board, doing, controller } = setupTouchBoard({
        onStateChange: () => {
          emissions += 1
        }
      })
      const cardEl = document.createElement('div')
      doing.appendChild(cardEl)
      controller.cardTouchStart(makeTouchEvent(10, 10), cardEl, card0, col0)
      controller.cardTouchMove(makeTouchEvent(150, 70))
      controller.dispose()
      const settled = emissions

      expect(() => dispatchBoardTouch(cardEl, 'touchcancel')).not.toThrow()
      expect(dispatchBoardTouch(doing, 'touchmove', 150, 90).defaultPrevented).toBe(false)
      expect(emissions).toBe(settled)
      expect(board.isConnected).toBe(true)
    })

    it('Escape cancels an engaged touch gesture without a proposal', () => {
      const { doing, callbacks, controller } = setupTouchBoard()
      const cardEl = document.createElement('div')
      doing.appendChild(cardEl)
      controller.cardTouchStart(makeTouchEvent(10, 10), cardEl, card0, col0)
      controller.cardTouchMove(makeTouchEvent(150, 70))
      expect(callbacks.lastSnap.drag?.id).toBe('c1')

      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      document.dispatchEvent(event)

      expect(event.defaultPrevented).toBe(true)
      expect(callbacks.lastSnap.drag).toBeNull()
      expect(callbacks.applyCardMoveFn).not.toHaveBeenCalled()
    })

    it('a touchcancel after touchend leaves a pending async commit untouched', async () => {
      let release: () => void = () => undefined
      const gate = new Promise<void>((resolve) => {
        release = resolve
      })
      const applyCardMove = vi.fn(() => gate)
      const { frames, todo, doing, callbacks, controller } = setupTouchBoard({ applyCardMove })
      const elementFromPoint = vi.spyOn(document, 'elementFromPoint').mockReturnValue(todo)
      cleanup.push(() => elementFromPoint.mockRestore())

      const cardEl = document.createElement('div')
      doing.appendChild(cardEl)
      controller.cardTouchStart(makeTouchEvent(150, 70), cardEl, cols[1].cards[0], cols[1])
      controller.cardTouchMove(makeTouchEvent(60, 30))
      frames.flush()
      controller.cardTouchEnd()
      expect(applyCardMove).toHaveBeenCalledTimes(1)

      dispatchBoardTouch(cardEl, 'touchcancel')
      expect(callbacks.lastSnap.drag).not.toBeNull()

      release()
      await gate
      expect(callbacks.lastSnap.drag).toBeNull()
    })
  })

  // ---- setOptions ----

  describe('setOptions', () => {
    it('updates draggable option', () => {
      ctrl.setOptions({ draggable: false })
      ctrl.cardDragStart(makeDT(), card0, col0)
      expect(cbs.lastSnap.drag).toBeNull()

      ctrl.setOptions({ draggable: true })
      ctrl.cardDragStart(makeDT(), card0, col0)
      expect(cbs.lastSnap.drag).not.toBeNull()
    })

    it('updates columnDraggable option', () => {
      ctrl.setOptions({ columnDraggable: false })
      ctrl.columnDragStart(makeDT(), col0, 0)
      expect(cbs.lastSnap.drag).toBeNull()
    })
  })

  // ---- Lifecycle ----

  describe('lifecycle', () => {
    it('init and dispose do not throw', () => {
      expect(() => ctrl.init()).not.toThrow()
      expect(() => ctrl.dispose()).not.toThrow()
    })
  })

  describe('on-demand card rect reads during dragover', () => {
    const originalMaxTouchPoints = Object.getOwnPropertyDescriptor(navigator, 'maxTouchPoints')

    afterEach(() => {
      vi.restoreAllMocks()
      vi.unstubAllGlobals()
      if (originalMaxTouchPoints) {
        Object.defineProperty(navigator, 'maxTouchPoints', originalMaxTouchPoints)
      }
    })

    function makeTallColumn(count: number) {
      const container = document.createElement('div')
      const cards: HTMLElement[] = []
      const rects: DOMRect[] = []
      const readOrder: number[] = []
      let top = 0
      for (let i = 0; i < count; i++) {
        if (i % 7 === 0) {
          const indicator = document.createElement('div')
          container.appendChild(indicator)
        }
        const el = document.createElement('div')
        el.setAttribute('data-tiger-taskboard-card', '')
        const inner = document.createElement('button')
        el.appendChild(inner)
        const height = [24, 42, 60, 30][i % 4]
        const rect = makeRect(0, top, 200, height)
        top += height
        rects.push(rect)
        const index = i
        vi.spyOn(el, 'getBoundingClientRect').mockImplementation(() => {
          readOrder.push(index)
          return rect
        })
        cards.push(el)
        container.appendChild(el)
      }
      return { container, cards, rects, readOrder }
    }

    it('HTML5 cardDragOver reads rects in DOM order only until getDropIndex matches', () => {
      const { container, rects, readOrder } = makeTallColumn(1000)
      ctrl.cardDragStart(makeDT(), card0, col0)

      const firstMid = rects[0].top + rects[0].height / 2
      const equalMidY = rects[10].top + rects[10].height / 2
      const expectedMiddle = getDropIndex(rects[500].top + 1, rects)
      const cases = [
        { y: firstMid - 1, reads: 1 },
        { y: equalMidY, reads: getDropIndex(equalMidY, rects) + 1 },
        { y: rects[500].top + 1, reads: expectedMiddle + 1 },
        { y: rects[999].top + rects[999].height, reads: 1000 }
      ]

      for (const { y, reads } of cases) {
        readOrder.length = 0
        ctrl.cardDragOver(y, container, cols[1])
        expect(cbs.lastSnap.dropIndex).toBe(getDropIndex(y, rects))
        expect(readOrder).toEqual(Array.from({ length: reads }, (_, i) => i))
      }

      const empty = document.createElement('div')
      ctrl.cardDragOver(50, empty, cols[1])
      expect(cbs.lastSnap.dropIndex).toBe(0)
    })

    it('touch RAF dragover reads target column card rects on demand', () => {
      const frames = installFrameScheduler()
      const board = document.createElement('div')
      board.setAttribute('data-tiger-task-board', '')
      const todo = document.createElement('div')
      todo.setAttribute('data-tiger-taskboard-column', '')
      bindTaskBoardColumnId(todo, 'todo')
      const { container: doing, readOrder } = makeTallColumn(1000)
      doing.setAttribute('data-tiger-taskboard-column', '')
      bindTaskBoardColumnId(doing, 'doing')
      board.append(todo, doing)
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 1, configurable: true })

      const rects = Array.from(doing.querySelectorAll('[data-tiger-taskboard-card]')).map((el) =>
        (el as HTMLElement).getBoundingClientRect()
      )
      readOrder.length = 0
      cbs = createMockCallbacks({ getBoardEl: () => board })
      ctrl = createTaskBoardDragController(cbs)
      ctrl.init()
      vi.spyOn(document, 'elementFromPoint').mockReturnValue(doing.querySelector('button'))

      try {
        ctrl.cardTouchStart(makeTouchEvent(10, 10), document.createElement('div'), card0, col0)
        const y = rects[500].top + rects[500].height / 2
        ctrl.cardTouchMove(makeTouchEvent(50, y))
        frames.flush()

        expect(cbs.lastSnap.dropTargetColumnId).toBe('doing')
        expect(cbs.lastSnap.dropIndex).toBe(getDropIndex(y, rects))
        expect(readOrder).toEqual(Array.from({ length: getDropIndex(y, rects) + 1 }, (_, i) => i))
      } finally {
        ctrl.dispose()
      }
    })
  })
})
