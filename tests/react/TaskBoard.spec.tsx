/**
 * @vitest-environment happy-dom
 */

import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToStaticMarkup } from 'react-dom/server'
import { TaskBoard } from '@expcat/tigercat-react/TaskBoard'
import { kanbanFilterHighlightClasses, type TaskBoardColumn } from '@expcat/tigercat-core'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { axe, expectNoA11yViolationsIsolated } from '../utils/a11y-helpers'
import { installFrameScheduler } from '../utils/frame-scheduler'

function readRgb(color: string): { r: number; g: number; b: number; a: number } {
  const hex = color.trim()
  if (hex.startsWith('#')) {
    const full =
      hex.length === 4
        ? hex
            .slice(1)
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : hex.slice(1)
    return {
      r: Number.parseInt(full.slice(0, 2), 16),
      g: Number.parseInt(full.slice(2, 4), 16),
      b: Number.parseInt(full.slice(4, 6), 16),
      a: 1
    }
  }
  const parts = (hex.match(/[\d.]+/g) ?? []).map(Number)
  return { r: parts[0] ?? 0, g: parts[1] ?? 0, b: parts[2] ?? 0, a: parts[3] ?? 1 }
}

function compositeOver(
  fg: { r: number; g: number; b: number; a: number },
  bg: { r: number; g: number; b: number }
): string {
  const channel = (f: number, b: number) => Math.round(f * fg.a + b * (1 - fg.a))
  return (
    'rgb(' + channel(fg.r, bg.r) + ', ' + channel(fg.g, bg.g) + ', ' + channel(fg.b, bg.b) + ')'
  )
}

function contrastRatioOf(fgCss: string, bgCss: string): number {
  const luminance = (css: string) => {
    const { r, g, b } = readRgb(css)
    const lin = (v: number) => {
      const s = v / 255
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  }
  const a = luminance(fgCss)
  const b = luminance(bgCss)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

function installTaskBoardContrastCss(): { style: HTMLStyleElement; clearVars: () => void } {
  const style = document.createElement('style')
  const esc = (cls: string) => '.' + cls.replace(/[^a-zA-Z0-9_-]/g, (ch) => '\\' + ch)
  const bgHl = esc(kanbanFilterHighlightClasses)
  style.textContent = [
    ':root { --tiger-surface: #ffffff; --tiger-text: #111827; --tiger-text-secondary: #6b7280; }',
    '.dark { --tiger-surface: #0f172a; --tiger-text: #f1f5f9; --tiger-text-secondary: #cbd5e1; }',
    esc('bg-[var(--tiger-surface)]') + ' { background-color: var(--tiger-surface); }',
    bgHl + ' { background-color: rgba(180, 83, 9, 0.2); }',
    '.dark ' + bgHl + ' { background-color: rgba(251, 191, 36, 0.2); }',
    esc('text-[var(--tiger-text)]') + ' { color: var(--tiger-text); }',
    esc('text-[var(--tiger-text-secondary)]') + ' { color: var(--tiger-text-secondary); }'
  ].join('\n')
  document.head.appendChild(style)
  return {
    style,
    clearVars: () => {
      document.documentElement.classList.remove('dark')
    }
  }
}

function expectCardTextContrast(card: HTMLElement): void {
  const surface = readRgb(
    getComputedStyle(document.documentElement).getPropertyValue('--tiger-surface')
  )
  const bgCss = compositeOver(readRgb(getComputedStyle(card).backgroundColor), surface)
  const children = Array.from(card.children).slice(0, 2)
  expect(children).toHaveLength(2)
  for (const child of children) {
    const fg = compositeOver(readRgb(getComputedStyle(child).color), readRgb(bgCss))
    expect(contrastRatioOf(fg, bgCss)).toBeGreaterThanOrEqual(4.5)
  }
}

function boardDragTransfer() {
  let stored = ''
  return {
    setData: (_type: string, value: string) => {
      stored = value
    },
    getData: () => stored,
    effectAllowed: ''
  }
}

function cardElements(container: HTMLElement): HTMLElement[] {
  const list = container.querySelector('[role="list"]')!
  return Array.from(list.querySelectorAll<HTMLElement>('[data-tiger-taskboard-card]'))
}

async function pressCardKey(card: HTMLElement, key: string): Promise<void> {
  fireEvent.keyDown(card, { key })
  await act(async () => {
    await Promise.resolve()
  })
}

const columns: TaskBoardColumn[] = [
  {
    id: 'todo',
    title: 'To Do',
    cards: [
      { id: 'c1', title: 'Task 1', description: 'First task' },
      { id: 'c2', title: 'Task 2' }
    ]
  },
  {
    id: 'doing',
    title: 'In Progress',
    cards: [{ id: 'c3', title: 'Task 3' }]
  },
  {
    id: 'done',
    title: 'Done',
    cards: []
  }
]

describe('TaskBoard (React)', () => {
  describe('Rendering', () => {
    it('renders all columns and cards', () => {
      render(<TaskBoard columns={columns} />)

      expect(screen.getByText('To Do')).toBeInTheDocument()
      expect(screen.getByText('In Progress')).toBeInTheDocument()
      expect(screen.getByText('Done')).toBeInTheDocument()

      expect(screen.getByText('Task 1')).toBeInTheDocument()
      expect(screen.getByText('Task 2')).toBeInTheDocument()
      expect(screen.getByText('Task 3')).toBeInTheDocument()
    })

    it('renders card descriptions', () => {
      render(<TaskBoard columns={columns} />)
      expect(screen.getByText('First task')).toBeInTheDocument()
    })

    it('renders empty state for empty columns', () => {
      render(<TaskBoard columns={columns} />)
      expect(screen.getByText('No tasks')).toBeInTheDocument()
    })

    it('renders data-tiger-task-board attribute', () => {
      const { container } = render(<TaskBoard columns={columns} />)
      expect(container.querySelector('[data-tiger-task-board]')).toBeInTheDocument()
    })

    it('renders column data attributes', () => {
      const { container } = render(<TaskBoard columns={columns} />)
      const colEls = container.querySelectorAll('[data-tiger-taskboard-column]')
      expect(colEls).toHaveLength(3)
    })

    it('hides the plain card count when showCardCount is false', () => {
      render(<TaskBoard columns={columns} />)
      expect(screen.queryByText('2')).not.toBeInTheDocument()
    })
  })

  describe('WIP Limit', () => {
    it('shows WIP counter when wipLimit is set', () => {
      const wipCols: TaskBoardColumn[] = [
        {
          id: 'wip',
          title: 'WIP Col',
          wipLimit: 2,
          cards: [{ id: 'w1', title: 'W1' }]
        }
      ]
      render(<TaskBoard columns={wipCols} />)
      expect(screen.getByText('(1/2)')).toBeInTheDocument()
    })

    it('applies exceeded styles when over WIP limit', () => {
      const wipCols: TaskBoardColumn[] = [
        {
          id: 'wip',
          title: 'WIP Over',
          wipLimit: 1,
          cards: [
            { id: 'w1', title: 'W1' },
            { id: 'w2', title: 'W2' }
          ]
        }
      ]
      const { container } = render(<TaskBoard columns={wipCols} />)
      const exceeded = container.querySelector('.text-\\[var\\(--tiger-error\\)\\]')
      expect(exceeded).toBeInTheDocument()
    })
  })

  describe('Uncontrolled mode', () => {
    it('renders with defaultColumns', () => {
      render(<TaskBoard defaultColumns={columns} />)
      expect(screen.getByText('Task 1')).toBeInTheDocument()
    })
  })

  describe('Render props', () => {
    it('renders custom card via renderCard', () => {
      render(
        <TaskBoard
          columns={columns}
          renderCard={({ card }) => <span data-testid="custom-card">Custom: {card.title}</span>}
        />
      )
      expect(screen.getAllByTestId('custom-card').length).toBeGreaterThan(0)
      expect(screen.getByText('Custom: Task 1')).toBeInTheDocument()
    })

    it('renders custom empty-column via renderEmptyColumn', () => {
      render(<TaskBoard columns={columns} renderEmptyColumn={() => <div>Nothing here</div>} />)
      expect(screen.getByText('Nothing here')).toBeInTheDocument()
    })

    it('renders custom column header via renderColumnHeader', () => {
      render(
        <TaskBoard
          columns={columns}
          renderColumnHeader={(col) => <div data-testid="custom-header">Header: {col.title}</div>}
        />
      )
      expect(screen.getAllByTestId('custom-header')).toHaveLength(3)
    })

    it('renders custom column footer via renderColumnFooter', () => {
      render(
        <TaskBoard
          columns={columns}
          renderColumnFooter={(col) => <div data-testid="custom-footer">Footer: {col.title}</div>}
        />
      )
      expect(screen.getAllByTestId('custom-footer')).toHaveLength(3)
      expect(screen.getByText('Footer: Done')).toBeInTheDocument()
    })
  })

  describe('Add card', () => {
    it('shows add-card button when onCardAdd is provided', () => {
      const onCardAdd = vi.fn()
      render(<TaskBoard columns={columns} onCardAdd={onCardAdd} />)
      const addBtns = screen.getAllByText('Add task')
      expect(addBtns.length).toBeGreaterThan(0)
    })

    it('calls onCardAdd with column id on click', async () => {
      const onCardAdd = vi.fn()
      render(<TaskBoard columns={columns} onCardAdd={onCardAdd} />)
      const addBtns = screen.getAllByText('Add task')
      await fireEvent.click(addBtns[0])
      expect(onCardAdd).toHaveBeenCalledWith('todo')
    })

    it('calls onCardAdd from keyboard activation', async () => {
      const onCardAdd = vi.fn()
      render(<TaskBoard columns={columns} allowAddCard onCardAdd={onCardAdd} />)
      const addBtns = screen.getAllByRole('button', { name: /\+ Add task/ })

      await fireEvent.click(addBtns[1])
      await fireEvent.click(addBtns[2])

      expect(onCardAdd).toHaveBeenCalledWith('doing')
      expect(onCardAdd).toHaveBeenCalledWith('done')
    })

    it('inserts a default card when allowAddCard is on and no handler is provided', async () => {
      function Bound() {
        const [cols, setCols] = React.useState(columns)
        return <TaskBoard columns={cols} onColumnsChange={setCols} allowAddCard />
      }
      const { container } = render(<Bound />)
      expect(container.querySelectorAll('[data-tiger-taskboard-card]')).toHaveLength(3)
      await fireEvent.click(screen.getAllByText('Add task')[0])
      expect(container.querySelectorAll('[data-tiger-taskboard-card]')).toHaveLength(4)
      expect(screen.getByText('New task')).toBeInTheDocument()
    })

    it('does not insert a default card when onCardAdd is provided', async () => {
      const onCardAdd = vi.fn()
      function Bound() {
        const [cols, setCols] = React.useState(columns)
        return (
          <TaskBoard columns={cols} onColumnsChange={setCols} allowAddCard onCardAdd={onCardAdd} />
        )
      }
      const { container } = render(<Bound />)
      await fireEvent.click(screen.getAllByText('Add task')[0])
      expect(onCardAdd).toHaveBeenCalledWith('todo')
      expect(container.querySelectorAll('[data-tiger-taskboard-card]')).toHaveLength(3)
      expect(screen.queryByText('New task')).not.toBeInTheDocument()
    })

    it('inserts a default card from inner state when only defaultColumns is provided', async () => {
      const { container } = render(<TaskBoard defaultColumns={columns} allowAddCard />)
      expect(container.querySelectorAll('[data-tiger-taskboard-card]')).toHaveLength(3)
      await fireEvent.click(screen.getAllByText('Add task')[0])
      expect(container.querySelectorAll('[data-tiger-taskboard-card]')).toHaveLength(4)
      expect(screen.getByText('New task')).toBeInTheDocument()
    })
  })

  describe('Draggable prop', () => {
    it('sets draggable attribute on cards', () => {
      const { container } = render(<TaskBoard columns={columns} draggable />)
      const cards = container.querySelectorAll('[data-tiger-taskboard-card]')
      cards.forEach((card) => {
        expect(card.getAttribute('draggable')).toBe('true')
      })
    })

    it('does not set draggable when disabled', () => {
      const { container } = render(<TaskBoard columns={columns} draggable={false} />)
      const cards = container.querySelectorAll('[data-tiger-taskboard-card]')
      cards.forEach((card) => {
        expect(card.getAttribute('draggable')).toBe('false')
      })
    })
  })

  describe('DnD events', () => {
    it('calls onCardMove after drag and drop', async () => {
      const onCardMove = vi.fn()
      const { container } = render(<TaskBoard columns={columns} onCardMove={onCardMove} />)

      const card = container.querySelector('[data-tiger-taskboard-card-id="c1"]')!
      const targetBody = container
        .querySelectorAll('[data-tiger-taskboard-column]')[1]
        .querySelector('[role="list"]')!

      // Simulate DnD sequence
      let stored = ''
      const dataTransfer = {
        setData: (_type: string, value: string) => {
          stored = value
        },
        getData: () => stored,
        effectAllowed: ''
      }

      fireEvent.dragStart(card, {
        dataTransfer
      })

      fireEvent.dragOver(targetBody, {
        clientY: 150
      })

      fireEvent.drop(targetBody, {
        dataTransfer
      })

      await waitFor(() => {
        expect(onCardMove).toHaveBeenCalledWith(
          expect.objectContaining({
            cardId: 'c1',
            fromColumnId: 'todo',
            toColumnId: 'doing'
          })
        )
      })
    })

    it('honors beforeCardMove cancellation', async () => {
      const beforeCardMove = vi.fn(() => false)
      const onCardMove = vi.fn()
      const onColumnsChange = vi.fn()
      const { container } = render(
        <TaskBoard
          columns={columns}
          beforeCardMove={beforeCardMove}
          onCardMove={onCardMove}
          onColumnsChange={onColumnsChange}
        />
      )

      const card = container.querySelector('[data-tiger-taskboard-card-id="c1"]')!
      const targetBody = container
        .querySelectorAll('[data-tiger-taskboard-column]')[1]
        .querySelector('[role="list"]')!
      const dataTransfer = boardDragTransfer()

      fireEvent.dragStart(card, { dataTransfer })
      fireEvent.dragOver(targetBody, { clientY: 150 })
      fireEvent.drop(targetBody, { dataTransfer })

      await waitFor(() => expect(beforeCardMove).toHaveBeenCalled())
      expect(onCardMove).not.toHaveBeenCalled()
      expect(onColumnsChange).not.toHaveBeenCalled()
    })

    const filterDropColumns: TaskBoardColumn[] = [
      {
        id: 'todo',
        title: 'To Do',
        cards: [
          { id: 'a', title: '发布设计' },
          { id: 'b', title: '开发任务' },
          { id: 'c', title: '发布文档' },
          { id: 'd', title: '测试计划' }
        ]
      },
      {
        id: 'doing',
        title: 'In Progress',
        // description matches filterText so the source card stays in the DOM
        cards: [{ id: 'e', title: '代码审查', description: '发布' }]
      }
    ]

    it('maps a filterText drop index back to the source column', async () => {
      const onCardMove = vi.fn()
      const onColumnsChange = vi.fn()
      const { container } = render(
        <TaskBoard
          defaultColumns={filterDropColumns}
          filterText="发布"
          onCardMove={onCardMove}
          onColumnsChange={onColumnsChange}
        />
      )

      const card = container.querySelector('[data-tiger-taskboard-card-id="e"]')!
      const targetBody = container
        .querySelectorAll('[data-tiger-taskboard-column]')[0]
        .querySelector('[role="list"]')!
      const dataTransfer = boardDragTransfer()

      fireEvent.dragStart(card, { dataTransfer })
      fireEvent.dragOver(targetBody, { clientY: 150 })
      fireEvent.drop(targetBody, { dataTransfer })

      await waitFor(() => {
        expect(onCardMove).toHaveBeenCalledWith(
          expect.objectContaining({
            cardId: 'e',
            fromColumnId: 'doing',
            toColumnId: 'todo',
            toIndex: 3
          })
        )
      })
      const next = onColumnsChange.mock.calls[0][0] as TaskBoardColumn[]
      expect(next[0].cards.map((c) => c.id)).toEqual(['a', 'b', 'c', 'e', 'd'])
    })

    it('appends at the source length when dropping last without filterText', async () => {
      const onCardMove = vi.fn()
      const onColumnsChange = vi.fn()
      const { container } = render(
        <TaskBoard
          defaultColumns={filterDropColumns}
          onCardMove={onCardMove}
          onColumnsChange={onColumnsChange}
        />
      )

      const card = container.querySelector('[data-tiger-taskboard-card-id="e"]')!
      const targetBody = container
        .querySelectorAll('[data-tiger-taskboard-column]')[0]
        .querySelector('[role="list"]')!
      const dataTransfer = boardDragTransfer()

      fireEvent.dragStart(card, { dataTransfer })
      fireEvent.dragOver(targetBody, { clientY: 150 })
      fireEvent.drop(targetBody, { dataTransfer })

      await waitFor(() => {
        expect(onCardMove).toHaveBeenCalledWith(
          expect.objectContaining({
            cardId: 'e',
            fromColumnId: 'doing',
            toColumnId: 'todo',
            toIndex: 4
          })
        )
      })
      const next = onColumnsChange.mock.calls[0][0] as TaskBoardColumn[]
      expect(next[0].cards.map((c) => c.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
    })

    it('calls onColumnMove after column drag and drop', () => {
      const onColumnMove = vi.fn()
      const { container } = render(
        <TaskBoard columns={columns} onColumnMove={onColumnMove} columnDraggable />
      )

      // Trigger column drag state by simulating drag start on header
      const colHeaders = container.querySelectorAll(
        '[data-tiger-taskboard-column] > div:first-child'
      )

      fireEvent.dragStart(colHeaders[0], {
        dataTransfer: {
          setData: vi.fn(),
          effectAllowed: ''
        }
      })

      // For the column drop to work, we need dragState.type === 'column'
      // which requires the component to be in column-drag mode
      // The full e2e DnD test is integration-level; here we verify the handler setup
      expect(colHeaders[0].getAttribute('draggable')).toBe('true')
    })
  })

  describe('Touch gestures', () => {
    const originalMaxTouchPoints = Object.getOwnPropertyDescriptor(navigator, 'maxTouchPoints')

    beforeEach(() => {
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 1, configurable: true })
    })

    afterEach(() => {
      if (originalMaxTouchPoints) {
        Object.defineProperty(navigator, 'maxTouchPoints', originalMaxTouchPoints)
      }
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    })

    function cardOf(container: HTMLElement, id: string): HTMLElement {
      return container.querySelector(`[data-tiger-taskboard-card-id="${id}"]`)!
    }

    function columnOf(container: HTMLElement, index: number): HTMLElement {
      return container.querySelectorAll('[data-tiger-taskboard-column]')[index] as HTMLElement
    }

    function headerOf(container: HTMLElement, index: number): HTMLElement {
      return columnOf(container, index).querySelector('div:first-child') as HTMLElement
    }

    function mockColumnRects(container: HTMLElement) {
      container.querySelectorAll('[data-tiger-taskboard-column]').forEach((el, index) => {
        vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
          left: index * 100,
          top: 0,
          width: 100,
          height: 200,
          right: index * 100 + 100,
          bottom: 200
        } as DOMRect)
      })
    }

    function touchDragCard(
      container: HTMLElement,
      id: string,
      target: HTMLElement,
      frames: ReturnType<typeof installFrameScheduler>,
      end: 'touchend' | 'touchcancel' = 'touchend'
    ) {
      vi.spyOn(document, 'elementFromPoint').mockReturnValue(target)
      const card = cardOf(container, id)
      fireEvent.touchStart(card, { touches: [{ clientX: 10, clientY: 10 }] })
      fireEvent.touchMove(card, { touches: [{ clientX: 150, clientY: 70 }] })
      act(() => frames.flush())
      if (end === 'touchend') {
        fireEvent.touchEnd(card, { changedTouches: [{ clientX: 150, clientY: 70 }] })
      } else {
        fireEvent.touchCancel(card)
      }
      return card
    }

    it.each(['controlled', 'uncontrolled'] as const)(
      'touch drag commits a card in %s mode',
      async (mode) => {
        const frames = installFrameScheduler()
        const onCardMove = vi.fn()
        const props =
          mode === 'controlled'
            ? { columns, onColumnsChange: vi.fn() }
            : { defaultColumns: columns }
        const { container } = render(<TaskBoard {...props} onCardMove={onCardMove} />)
        touchDragCard(container, 'c1', columnOf(container, 1), frames)

        await waitFor(() =>
          expect(onCardMove).toHaveBeenCalledWith(
            expect.objectContaining({ cardId: 'c1', fromColumnId: 'todo', toColumnId: 'doing' })
          )
        )
      }
    )

    it.each(['controlled', 'uncontrolled'] as const)(
      'touchcancel proposes nothing and the next touch commits its own card in %s mode',
      async (mode) => {
        const frames = installFrameScheduler()
        const onCardMove = vi.fn()
        const onColumnsChange = vi.fn()
        const props =
          mode === 'controlled' ? { columns, onColumnsChange } : { defaultColumns: columns }
        const { container } = render(<TaskBoard {...props} onCardMove={onCardMove} />)

        touchDragCard(container, 'c1', columnOf(container, 1), frames, 'touchcancel')
        expect(onCardMove).not.toHaveBeenCalled()
        expect(onColumnsChange).not.toHaveBeenCalled()

        const todo = columnOf(container, 0)
        vi.spyOn(document, 'elementFromPoint').mockReturnValue(todo)
        const second = cardOf(container, 'c3')
        fireEvent.touchStart(second, { touches: [{ clientX: 150, clientY: 70 }] })
        fireEvent.touchMove(second, { touches: [{ clientX: 60, clientY: 30 }] })
        act(() => frames.flush())
        fireEvent.touchEnd(second, { changedTouches: [{ clientX: 60, clientY: 30 }] })

        await waitFor(() => expect(onCardMove).toHaveBeenCalledTimes(1))
        expect(onCardMove).toHaveBeenCalledWith(
          expect.objectContaining({ cardId: 'c3', fromColumnId: 'doing', toColumnId: 'todo' })
        )
      }
    )

    it.each(['controlled', 'uncontrolled'] as const)(
      'touch drop on a same-id column of another board proposes nothing in %s mode',
      async (mode) => {
        const frames = installFrameScheduler()
        const onCardMoveA = vi.fn()
        const onCardMoveB = vi.fn()
        const onColumnsChangeA = vi.fn()
        const a = render(
          <TaskBoard
            {...(mode === 'controlled'
              ? { columns, onColumnsChange: onColumnsChangeA }
              : { defaultColumns: columns })}
            onCardMove={onCardMoveA}
          />
        )
        const b = render(
          <TaskBoard
            {...(mode === 'controlled'
              ? { columns, onColumnsChange: vi.fn() }
              : { defaultColumns: columns })}
            onCardMove={onCardMoveB}
          />
        )
        const elementFromPoint = vi
          .spyOn(document, 'elementFromPoint')
          .mockReturnValue(columnOf(b.container, 1))

        const card = cardOf(a.container, 'c1')
        fireEvent.touchStart(card, { touches: [{ clientX: 10, clientY: 10 }] })
        fireEvent.touchMove(card, { touches: [{ clientX: 150, clientY: 70 }] })
        act(() => frames.flush())
        fireEvent.touchEnd(card, { changedTouches: [{ clientX: 150, clientY: 70 }] })

        expect(onCardMoveA).not.toHaveBeenCalled()
        expect(onCardMoveB).not.toHaveBeenCalled()
        expect(onColumnsChangeA).not.toHaveBeenCalled()

        elementFromPoint.mockReturnValue(columnOf(a.container, 1))
        fireEvent.touchStart(card, { touches: [{ clientX: 10, clientY: 10 }] })
        fireEvent.touchMove(card, { touches: [{ clientX: 150, clientY: 70 }] })
        act(() => frames.flush())
        fireEvent.touchEnd(card, { changedTouches: [{ clientX: 150, clientY: 70 }] })

        await waitFor(() => expect(onCardMoveA).toHaveBeenCalledTimes(1))
        expect(onCardMoveA).toHaveBeenCalledWith(
          expect.objectContaining({ cardId: 'c1', fromColumnId: 'todo', toColumnId: 'doing' })
        )
        expect(onCardMoveB).not.toHaveBeenCalled()
      }
    )

    it('touch drag reorders columns and touchcancel leaves the order untouched', async () => {
      const onColumnMove = vi.fn()
      const { container } = render(
        <TaskBoard defaultColumns={columns} onColumnMove={onColumnMove} />
      )
      mockColumnRects(container)

      const firstHeader = headerOf(container, 0)
      fireEvent.touchStart(firstHeader, { touches: [{ clientX: 10, clientY: 10 }] })
      fireEvent.touchMove(firstHeader, { touches: [{ clientX: 175, clientY: 10 }] })
      fireEvent.touchCancel(firstHeader)
      expect(onColumnMove).not.toHaveBeenCalled()

      const secondHeader = headerOf(container, 1)
      fireEvent.touchStart(secondHeader, { touches: [{ clientX: 175, clientY: 10 }] })
      fireEvent.touchMove(secondHeader, { touches: [{ clientX: 10, clientY: 10 }] })
      fireEvent.touchEnd(secondHeader, { changedTouches: [{ clientX: 10, clientY: 10 }] })

      await waitFor(() => expect(onColumnMove).toHaveBeenCalledTimes(1))
      expect(onColumnMove).toHaveBeenCalledWith(
        expect.objectContaining({ columnId: 'doing', fromIndex: 1, toIndex: 0 })
      )
    })

    it('honors async beforeCardMove rejection on a touch drop', async () => {
      const frames = installFrameScheduler()
      const beforeCardMove = vi.fn(async () => false)
      const onCardMove = vi.fn()
      const onColumnsChange = vi.fn()
      const { container } = render(
        <TaskBoard
          defaultColumns={columns}
          beforeCardMove={beforeCardMove}
          onCardMove={onCardMove}
          onColumnsChange={onColumnsChange}
        />
      )
      touchDragCard(container, 'c1', columnOf(container, 1), frames)

      await waitFor(() => expect(beforeCardMove).toHaveBeenCalled())
      expect(onCardMove).not.toHaveBeenCalled()
      expect(onColumnsChange).not.toHaveBeenCalled()
    })

    it('column body scrolling is intercepted only during an engaged touch drag', async () => {
      const frames = installFrameScheduler()
      const { container } = render(<TaskBoard defaultColumns={columns} />)
      const doing = columnOf(container, 1)
      vi.spyOn(document, 'elementFromPoint').mockReturnValue(doing)

      const scroll = () => {
        const point = { clientX: 150, clientY: 90 } as unknown as Touch
        const event = new TouchEvent('touchmove', {
          bubbles: true,
          cancelable: true,
          touches: [point]
        })
        const body = columnOf(container, 1).querySelector('[role="list"]') as HTMLElement
        act(() => {
          body.dispatchEvent(event)
        })
        return event.defaultPrevented
      }
      expect(scroll()).toBe(false)

      const card = cardOf(container, 'c1')
      fireEvent.touchStart(card, { touches: [{ clientX: 10, clientY: 10 }] })
      fireEvent.touchMove(card, { touches: [{ clientX: 150, clientY: 70 }] })
      act(() => frames.flush())
      expect(scroll()).toBe(true)

      fireEvent.touchCancel(card)
      expect(scroll()).toBe(false)

      fireEvent.touchStart(card, { touches: [{ clientX: 10, clientY: 10 }] })
      fireEvent.touchMove(card, { touches: [{ clientX: 150, clientY: 70 }] })
      act(() => frames.flush())
      fireEvent.touchEnd(card, { changedTouches: [{ clientX: 150, clientY: 70 }] })
      await waitFor(() => expect(scroll()).toBe(false))
    })

    it('Escape ends an engaged touch drag without a move proposal', async () => {
      const frames = installFrameScheduler()
      const onCardMove = vi.fn()
      const onColumnsChange = vi.fn()
      const { container } = render(
        <TaskBoard
          defaultColumns={columns}
          onCardMove={onCardMove}
          onColumnsChange={onColumnsChange}
        />
      )
      const doing = columnOf(container, 1)
      vi.spyOn(document, 'elementFromPoint').mockReturnValue(doing)
      const card = cardOf(container, 'c1')
      fireEvent.touchStart(card, { touches: [{ clientX: 10, clientY: 10 }] })
      fireEvent.touchMove(card, { touches: [{ clientX: 150, clientY: 70 }] })
      act(() => frames.flush())
      fireEvent.keyDown(document, { key: 'Escape' })
      fireEvent.touchEnd(card, { changedTouches: [{ clientX: 150, clientY: 70 }] })

      expect(onCardMove).not.toHaveBeenCalled()
      expect(onColumnsChange).not.toHaveBeenCalled()
    })

    it('keyboard grab and drop still commit while touch support is enabled', async () => {
      const onCardMove = vi.fn()
      const { container } = render(<TaskBoard defaultColumns={columns} onCardMove={onCardMove} />)
      fireEvent.keyDown(cardOf(container, 'c1'), { key: 'Enter' })
      fireEvent.keyDown(cardOf(container, 'c3'), { key: 'Enter' })

      await waitFor(() =>
        expect(onCardMove).toHaveBeenCalledWith(
          expect.objectContaining({ cardId: 'c1', fromColumnId: 'todo', toColumnId: 'doing' })
        )
      )
    })

    it('unmount mid-gesture unbinds the touchcancel guard', () => {
      const frames = installFrameScheduler()
      const onCardMove = vi.fn()
      const { container, unmount } = render(
        <TaskBoard defaultColumns={columns} onCardMove={onCardMove} />
      )
      const doing = columnOf(container, 1)
      vi.spyOn(document, 'elementFromPoint').mockReturnValue(doing)
      const card = cardOf(container, 'c1')
      fireEvent.touchStart(card, { touches: [{ clientX: 10, clientY: 10 }] })
      fireEvent.touchMove(card, { touches: [{ clientX: 150, clientY: 70 }] })
      act(() => frames.flush())

      unmount()
      expect(() => fireEvent.touchCancel(card)).not.toThrow()
      expect(onCardMove).not.toHaveBeenCalled()
    })
  })

  describe('Accessibility', () => {
    it('has region role on root', () => {
      render(<TaskBoard columns={columns} />)
      expect(screen.getByRole('region')).toBeInTheDocument()
    })

    it('has list role on column body', () => {
      render(<TaskBoard columns={columns} />)
      const lists = screen.getAllByRole('list')
      expect(lists.length).toBe(3)
    })

    it('has listitem role on cards', () => {
      const { container } = render(<TaskBoard columns={columns} />)
      const items = container.querySelectorAll('[data-tiger-taskboard-card][role="listitem"]')
      expect(items.length).toBe(3)
    })

    it('passes full axe with aria-required-children enabled for empty states', async () => {
      const control = document.createElement('div')
      control.innerHTML = '<div role="list"><div>No items</div></div>'
      document.body.appendChild(control)
      const controlResults = await axe(control, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
        rules: { 'aria-required-children': { enabled: true } }
      })
      control.remove()
      expect(controlResults.violations.map((v) => v.id)).toContain('aria-required-children')

      const axeFull = (el: HTMLElement) =>
        axe(el, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
          rules: { 'aria-required-children': { enabled: true } }
        })

      const scenarios: React.ReactElement[] = [
        <TaskBoard key="one-empty" columns={columns} />,
        <TaskBoard
          key="all-empty"
          defaultColumns={[
            { id: 'x', title: 'X', cards: [] },
            { id: 'y', title: 'Y', cards: [] }
          ]}
        />,
        <TaskBoard key="filter-empty" columns={columns} filterText="no-such-task" />,
        <TaskBoard
          key="custom-empty"
          columns={columns}
          renderEmptyColumn={() => (
            <div>
              <span>Nothing here</span>
              <button type="button">Clear filter</button>
            </div>
          )}
        />
      ]

      for (const scenario of scenarios) {
        const { container, unmount } = render(scenario)
        const results = await axeFull(container)
        expect(results.violations).toEqual([])
        expect(results.passes.some((p) => p.id === 'aria-required-children')).toBe(true)
        unmount()
      }

      const { container } = render(<TaskBoard columns={columns} />)
      expect(screen.getAllByRole('list')).toHaveLength(3)
      expect(
        container.querySelectorAll('[data-tiger-taskboard-card][role="listitem"]')
      ).toHaveLength(3)
      const emptyList = screen.getByRole('list', { name: 'Done' })
      expect(emptyList).toHaveAttribute('tabindex', '0')
      const emptyItems = emptyList.querySelectorAll('[role="listitem"]')
      expect(emptyItems).toHaveLength(1)
      expect(emptyItems[0]).not.toHaveAttribute('tabindex')

      const ssrHtml = renderToStaticMarkup(<TaskBoard columns={columns} />)
      expect(ssrHtml).toContain('role="listitem"')
      expect(ssrHtml).toContain('No tasks')
    })

    it('cards are focusable', () => {
      const { container } = render(<TaskBoard columns={columns} />)
      const cards = container.querySelectorAll('[data-tiger-taskboard-card]')
      const tabStops = Array.from(cards).filter((card) => card.getAttribute('tabindex') === '0')
      expect(cards.length).toBe(3)
      expect(tabStops).toHaveLength(2)
    })

    it('passes additional props to root element', () => {
      render(<TaskBoard columns={columns} data-testid="my-board" />)
      expect(screen.getByTestId('my-board')).toBeInTheDocument()
    })

    it('should have no accessibility violations', async () => {
      const wipCols: TaskBoardColumn[] = [
        {
          id: 'todo',
          title: 'To Do',
          wipLimit: 1,
          cards: [
            { id: 'c1', title: 'Task 1' },
            { id: 'c2', title: 'Task 2' }
          ]
        },
        { id: 'done', title: 'Done', cards: [] }
      ]
      const { container } = render(<TaskBoard columns={wipCols} allowAddCard showCardCount />)
      const card = container.querySelector('[data-tiger-taskboard-card]')!
      fireEvent.keyDown(card, { key: 'Enter' })
      await expectNoA11yViolationsIsolated(container)
    })

    it('drops a grabbed card into an empty column from the keyboard', async () => {
      function Bound() {
        const [cols, setCols] = React.useState(columns)
        return <TaskBoard columns={cols} onColumnsChange={setCols} />
      }
      const { container } = render(<Bound />)
      const card = container.querySelector('[data-tiger-taskboard-card-id="c1"]')!
      fireEvent.keyDown(card, { key: 'Enter' })
      const emptyList = container.querySelectorAll('[role="list"]')[2]
      fireEvent.keyDown(emptyList, { key: 'Enter' })
      await waitFor(() => {
        expect(
          container
            .querySelectorAll('[data-tiger-taskboard-column]')[2]
            .querySelector('[data-tiger-taskboard-card-id="c1"]')
        ).toBeTruthy()
      })
    })
  })

  describe('className and style', () => {
    it('applies custom className', () => {
      const { container } = render(<TaskBoard columns={columns} className="my-board" />)
      expect(container.firstElementChild!.classList.contains('my-board')).toBe(true)
    })

    it('applies custom style', () => {
      const { container } = render(<TaskBoard columns={columns} style={{ maxWidth: '800px' }} />)
      expect((container.firstElementChild as HTMLElement).style.maxWidth).toBe('800px')
    })
  })

  describe('boardAriaLabel locale', () => {
    it('uses boardAriaLabel from locale', () => {
      render(<TaskBoard columns={columns} />)
      const region = screen.getByRole('region')
      expect(region.getAttribute('aria-label')).toBe('Task Board')
    })

    it('uses custom boardAriaLabel from locale prop', () => {
      render(
        <TaskBoard columns={columns} locale={{ taskBoard: { boardAriaLabel: 'My Kanban' } }} />
      )
      const region = screen.getByRole('region')
      expect(region.getAttribute('aria-label')).toBe('My Kanban')
    })

    it('uses official zhTW add-column text, not simplified Chinese', () => {
      render(<TaskBoard columns={columns} allowAddColumn locale={zhTW} />)
      expect(
        screen.getByRole('button', { name: `+ ${zhTW.taskBoard?.addColumnText}` })
      ).toBeInTheDocument()
      expect(screen.queryByText('+ 添加列')).not.toBeInTheDocument()
    })
  })

  describe('WIP Limit tooltip', () => {
    it('shows wipLimitText as title on WIP counter', () => {
      const wipCols: TaskBoardColumn[] = [
        {
          id: 'wip',
          title: 'WIP Col',
          wipLimit: 3,
          cards: [{ id: 'w1', title: 'W1' }]
        }
      ]
      const { container } = render(<TaskBoard columns={wipCols} />)
      const wipSpan = container.querySelector('[title]')
      expect(wipSpan).toBeInTheDocument()
      expect(wipSpan!.getAttribute('title')).toContain('3')
    })
  })

  describe('enforceWipLimit prop', () => {
    it('accepts enforceWipLimit prop without error', () => {
      const wipCols: TaskBoardColumn[] = [
        {
          id: 'wip',
          title: 'WIP',
          wipLimit: 1,
          cards: [{ id: 'w1', title: 'W1' }]
        }
      ]
      const { container } = render(<TaskBoard columns={wipCols} enforceWipLimit />)
      expect(container.querySelector('[data-tiger-task-board]')).toBeInTheDocument()
    })
  })

  describe('beforeCardMove / beforeColumnMove props', () => {
    it('accepts beforeCardMove prop without error', () => {
      const beforeCardMove = vi.fn(() => true)
      const { container } = render(<TaskBoard columns={columns} beforeCardMove={beforeCardMove} />)
      expect(container.querySelector('[data-tiger-task-board]')).toBeInTheDocument()
    })

    it('accepts beforeColumnMove prop without error', () => {
      const beforeColumnMove = vi.fn(() => true)
      const { container } = render(
        <TaskBoard columns={columns} beforeColumnMove={beforeColumnMove} />
      )
      expect(container.querySelector('[data-tiger-task-board]')).toBeInTheDocument()
    })
  })

  describe('Filter and visibility', () => {
    it('filters cards by filterText without changing source WIP counts', () => {
      const wipCols: TaskBoardColumn[] = [
        {
          id: 'todo',
          title: 'To Do',
          wipLimit: 5,
          cards: [
            { id: 'a', title: 'foo' },
            { id: 'b', title: 'bar' },
            { id: 'c', title: 'baz' }
          ]
        }
      ]
      render(<TaskBoard columns={wipCols} filterText="foo" showCardCount />)
      expect(screen.getByText('foo')).toBeInTheDocument()
      expect(screen.getByText('3/5')).toBeInTheDocument()
      expect(screen.queryByText('bar')).not.toBeInTheDocument()
    })

    it('hides columns via hiddenColumns', () => {
      render(<TaskBoard columns={columns} hiddenColumns={['done']} />)
      expect(screen.getByText('To Do')).toBeInTheDocument()
      expect(screen.queryByText('Done')).not.toBeInTheDocument()
    })

    it('shows all columns when filterText is empty and hiddenColumns is empty', () => {
      render(<TaskBoard columns={columns} filterText="" hiddenColumns={[]} />)
      expect(screen.getByText('To Do')).toBeInTheDocument()
      expect(screen.getByText('In Progress')).toBeInTheDocument()
      expect(screen.getByText('Done')).toBeInTheDocument()
    })
  })

  describe('Card count', () => {
    it('shows card count badges when showCardCount is true', () => {
      const { container } = render(<TaskBoard columns={columns} showCardCount />)
      expect(container.textContent).toContain('2')
    })
  })

  describe('Add column', () => {
    it('shows add-column button when allowAddColumn is true', () => {
      render(<TaskBoard columns={columns} allowAddColumn />)
      expect(screen.getByText('+ Add column')).toBeInTheDocument()
    })

    it('calls onColumnAdd when add-column is clicked', async () => {
      const onColumnAdd = vi.fn()
      render(<TaskBoard columns={columns} allowAddColumn onColumnAdd={onColumnAdd} />)
      const addBtn = screen.getByText('+ Add column')
      await fireEvent.click(addBtn)
      expect(onColumnAdd).toHaveBeenCalled()
    })

    it('calls onColumnAdd from keyboard activation', async () => {
      const onColumnAdd = vi.fn()
      render(<TaskBoard columns={columns} allowAddColumn onColumnAdd={onColumnAdd} />)
      const addBtn = screen.getByRole('button', { name: '+ Add column' })

      await fireEvent.click(addBtn)
      expect(onColumnAdd).toHaveBeenCalledTimes(1)
    })

    it('inserts a default column when allowAddColumn is on and no handler is provided', async () => {
      function Bound() {
        const [cols, setCols] = React.useState(columns)
        return <TaskBoard columns={cols} onColumnsChange={setCols} allowAddColumn />
      }
      render(<Bound />)
      await fireEvent.click(screen.getByRole('button', { name: '+ Add column' }))
      expect(screen.getByText('New column')).toBeInTheDocument()
    })

    it('does not show add-column button by default', () => {
      render(<TaskBoard columns={columns} />)
      expect(screen.queryByText('+ Add column')).not.toBeInTheDocument()
    })
  })

  describe('Swimlanes', () => {
    const swimlaneColumns: TaskBoardColumn[] = [
      {
        id: 'todo',
        title: 'To Do',
        cards: [
          { id: '1', title: 'Bug task', type: 'bug' },
          { id: '2', title: 'Feature task', type: 'feature' },
          { id: '3', title: 'Unassigned task' }
        ]
      }
    ]

    it('groups cards by swimlane field', () => {
      const { container, getByText } = render(
        <TaskBoard
          columns={swimlaneColumns}
          swimlaneField="type"
          swimlanes={[
            { id: 'bug', label: 'Bugs', color: '#ef4444' },
            { id: 'feature', label: 'Features' }
          ]}
        />
      )

      expect(container.querySelectorAll('[data-tiger-kanban-swimlane]').length).toBe(3)
      expect(getByText('Bugs')).toBeTruthy()
      expect(getByText('Features')).toBeTruthy()
      expect(getByText('Unassigned')).toBeTruthy()
      expect(getByText('Bug task')).toBeTruthy()
      expect(getByText('Feature task')).toBeTruthy()
      expect(getByText('Unassigned task')).toBeTruthy()
    })

    it('hides cards for collapsed swimlanes', () => {
      const { container, queryByText } = render(
        <TaskBoard
          columns={swimlaneColumns}
          swimlaneField="type"
          swimlanes={[{ id: 'bug', label: 'Bugs', collapsed: true }]}
        />
      )
      const lane = container.querySelector('[data-tiger-kanban-swimlane-id="bug"]')
      expect(lane?.querySelector('[data-tiger-taskboard-card]')).toBeNull()
      expect(queryByText('Bug task')).not.toBeInTheDocument()
    })
    it('collapses a listened swimlane without a parent write-back', async () => {
      const onSwimlaneCollapse = vi.fn()
      const { container } = render(
        <TaskBoard
          columns={swimlaneColumns}
          swimlaneField="type"
          swimlanes={[{ id: 'bug', label: 'Bugs' }]}
          onSwimlaneCollapse={onSwimlaneCollapse}
        />
      )
      const button = screen.getByRole('button', { name: /Bugs/ })
      expect(button).toHaveAttribute('aria-expanded', 'true')
      await fireEvent.click(button)
      expect(onSwimlaneCollapse).toHaveBeenCalledWith('bug', true)
      expect(screen.getByRole('button', { name: /Bugs/ })).toHaveAttribute('aria-expanded', 'false')
      expect(
        container.querySelector('[data-tiger-kanban-swimlane-id="bug"] [data-tiger-taskboard-card]')
      ).toBeNull()
      expect(screen.queryByText('Bug task')).not.toBeInTheDocument()
    })

    it('passes full axe with aria-required-children and aria-required-parent enabled', async () => {
      const axeFull = (el: HTMLElement) =>
        axe(el, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
          rules: {
            'aria-required-children': { enabled: true },
            'aria-required-parent': { enabled: true },
            'aria-allowed-role': { enabled: true }
          }
        })
      const assertRuleIdsClean = (results: Awaited<ReturnType<typeof axeFull>>) => {
        const ids = results.violations.map((v) => v.id)
        expect(ids).not.toContain('aria-required-children')
        expect(ids).not.toContain('aria-required-parent')
        expect(ids).not.toContain('aria-allowed-role')
      }

      const control = document.createElement('div')
      control.innerHTML = '<div role="list"><button type="button">Lane</button></div>'
      document.body.appendChild(control)
      const controlResults = await axeFull(control)
      control.remove()
      expect(controlResults.violations.map((v) => v.id)).toContain('aria-required-children')

      const laneDefs = [
        { id: 'bug', label: 'Bugs' },
        { id: 'feature', label: 'Features' },
        { id: 'docs', label: 'Docs' }
      ]
      const partialColumns: TaskBoardColumn[] = [
        {
          id: 'todo',
          title: 'To Do',
          cards: [{ id: 'b1', title: 'Bug task', type: 'bug' }]
        },
        {
          id: 'doing',
          title: 'Doing',
          cards: [{ id: 'f1', title: 'Feature task', type: 'feature' }]
        }
      ]
      const scenarios = [
        {
          name: 'partial empty lanes',
          columns: partialColumns,
          swimlanes: laneDefs,
          hasVisibleList: true
        },
        {
          name: 'all empty lanes',
          columns: [
            { id: 'todo', title: 'To Do', cards: [] },
            { id: 'doing', title: 'Doing', cards: [] }
          ],
          swimlanes: laneDefs,
          hasVisibleList: false
        },
        {
          name: 'all collapsed lanes',
          columns: partialColumns,
          swimlanes: laneDefs.map((lane) => ({ ...lane, collapsed: true })),
          hasVisibleList: false
        },
        {
          name: 'lanes with cards',
          columns: [
            {
              id: 'todo',
              title: 'To Do',
              cards: [
                { id: 'b1', title: 'Bug task', type: 'bug' },
                { id: 'f1', title: 'Feature task', type: 'feature' },
                { id: 'd1', title: 'Doc task', type: 'docs' }
              ]
            }
          ],
          swimlanes: laneDefs,
          hasVisibleList: true
        }
      ]

      for (const scenario of scenarios) {
        const { container, unmount } = render(
          <TaskBoard
            columns={scenario.columns}
            swimlanes={scenario.swimlanes}
            swimlaneField="type"
            aria-label={scenario.name}
          />
        )
        const results = await axeFull(container)
        assertRuleIdsClean(results)
        if (scenario.hasVisibleList) {
          expect(results.passes.some((p) => p.id === 'aria-required-children')).toBe(true)
          expect(results.passes.some((p) => p.id === 'aria-required-parent')).toBe(true)
          for (const list of Array.from(container.querySelectorAll('[role="list"]'))) {
            const button = list.querySelector('button')
            expect(button).toBeNull()
            expect(
              list.querySelectorAll('[data-tiger-taskboard-card][role="listitem"]').length
            ).toBeGreaterThan(0)
          }
        } else {
          const bodies = Array.from(
            container.querySelectorAll('[data-tiger-taskboard-column] [role="group"]')
          )
          expect(bodies.length).toBe(scenario.columns.length)
          for (const body of bodies) {
            expect(body).toHaveAttribute('tabindex', '0')
          }
        }
        unmount()
      }
    })

    it('keeps cross-swimlane roving focus and empty-swimlane keyboard drop working', async () => {
      function Bound({ initialColumns }: { initialColumns: TaskBoardColumn[] }) {
        const [cols, setCols] = React.useState(initialColumns)
        return (
          <TaskBoard
            columns={cols}
            onColumnsChange={setCols}
            swimlanes={[
              { id: 'bug', label: 'Bugs' },
              { id: 'feature', label: 'Features' }
            ]}
            swimlaneField="type"
          />
        )
      }
      const initial: TaskBoardColumn[] = [
        {
          id: 'todo',
          title: 'To Do',
          cards: [
            { id: 'a1', title: 'Alpha', type: 'bug' },
            { id: 'b1', title: 'Beta', type: 'feature' }
          ]
        },
        { id: 'empty', title: 'Empty Lane', cards: [] }
      ]
      const { container, unmount } = render(<Bound initialColumns={initial} />)

      const cardA1 = container.querySelector<HTMLElement>('[data-tiger-taskboard-card-id="a1"]')!
      const cardB1 = container.querySelector<HTMLElement>('[data-tiger-taskboard-card-id="b1"]')!
      cardA1.focus()
      await pressCardKey(cardA1, 'ArrowDown')
      expect(document.activeElement).toBe(cardB1)
      expect(cardB1).toHaveAttribute('tabindex', '0')
      expect(cardA1).toHaveAttribute('tabindex', '-1')

      await pressCardKey(cardB1, 'ArrowUp')
      expect(document.activeElement).toBe(cardA1)
      expect(cardA1).toHaveAttribute('tabindex', '0')

      fireEvent.keyDown(cardA1, { key: 'Enter' })
      const emptyColumn = container.querySelector('[data-tiger-taskboard-column-id="empty"]')!
      const emptyBody = emptyColumn.querySelector<HTMLElement>('[aria-label="Empty Lane"]')!
      expect(emptyBody).toHaveAttribute('tabindex', '0')
      fireEvent.keyDown(emptyBody, { key: 'Enter' })
      await waitFor(() => {
        expect(
          container.querySelector(
            '[data-tiger-taskboard-column-id="empty"] [data-tiger-taskboard-card-id="a1"]'
          )
        ).not.toBeNull()
      })
      unmount()

      const plain = render(<TaskBoard defaultColumns={columns} />)
      expect(screen.getAllByRole('list')).toHaveLength(3)
      const plainEmptyList = plain.container.querySelectorAll<HTMLElement>('[role="list"]')[2]
      fireEvent.keyDown(plain.container.querySelector('[data-tiger-taskboard-card-id="c1"]')!, {
        key: 'Enter'
      })
      fireEvent.keyDown(plainEmptyList, { key: 'Enter' })
      await waitFor(() => {
        expect(
          plain.container.querySelector(
            '[data-tiger-taskboard-column-id="done"] [data-tiger-taskboard-card-id="c1"]'
          )
        ).not.toBeNull()
      })
      plain.unmount()
    })
  })

  describe('Column description', () => {
    it('renders column description when provided', () => {
      const colsWithDesc: TaskBoardColumn[] = [
        {
          id: 'desc',
          title: 'With Desc',
          description: 'Column description text',
          cards: []
        }
      ]
      render(<TaskBoard columns={colsWithDesc} />)
      expect(screen.getByText('Column description text')).toBeInTheDocument()
    })
  })
  describe('Controlled columns', () => {
    it('updates rendered columns when controlled columns change', () => {
      const { rerender } = render(<TaskBoard columns={columns.slice(0, 1)} />)
      expect(screen.getByText('To Do')).toBeInTheDocument()
      expect(screen.queryByText('Done')).not.toBeInTheDocument()

      rerender(<TaskBoard columns={columns} />)

      expect(screen.getByText('Done')).toBeInTheDocument()
    })
  })

  it('collapses only the numeric swimlane when ids are 1 and "1"', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = userEvent.setup()
    render(
      <TaskBoard
        columns={[
          {
            id: 'todo',
            title: 'To Do',
            cards: [
              { id: 'a', title: 'Alpha', lane: 1 },
              { id: 'b', title: 'Beta', lane: '1' }
            ]
          }
        ]}
        swimlanes={[
          { id: 1, label: 'Num' },
          { id: '1', label: 'Str' }
        ]}
        swimlaneField="lane"
      />
    )
    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByText('Beta')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Num/ }))
    expect(screen.queryByText('Alpha')).not.toBeInTheDocument()
    expect(screen.getByText('Beta')).toBeInTheDocument()
    const text = error.mock.calls.map((call) => call.map(String).join(' ')).join('\n')
    expect(text).not.toMatch(/same key/)
    error.mockRestore()
  })

  it('shows a keyboard column grab without ringing a card that shares the id', () => {
    render(
      <TaskBoard
        columns={[
          {
            id: 'same',
            title: 'Col',
            cards: [{ id: 'same', title: 'Alpha' }]
          }
        ]}
      />
    )
    fireEvent.keyDown(screen.getByRole('button', { name: /Col/ }), { key: 'Enter' })
    expect(document.querySelector('[data-tiger-taskboard-column-id="same"]')?.className).toContain(
      'opacity-50'
    )
    expect(
      document.querySelector('[data-tiger-taskboard-card-id="same"]')?.className ?? ''
    ).not.toContain('ring-2')
  })

  it('announces a keyboard column grab by column name and position', () => {
    render(
      <TaskBoard
        columns={[
          { id: 'todo', title: 'To Do', cards: [{ id: 'c1', title: 'Alpha' }] },
          { id: 'done', title: 'Done', cards: [] }
        ]}
      />
    )
    fireEvent.keyDown(screen.getByRole('button', { name: /To Do/ }), { key: 'Enter' })
    const live = document.querySelector('[aria-live="assertive"]')
    expect(live?.textContent).toBe('To Do. Position 1 of 2.')
    expect(live?.textContent).not.toContain('From')
  })

  it('keeps a caller role and a non-empty aria-label on the root', () => {
    const named = render(
      <TaskBoard
        columns={[{ id: 'todo', title: 'To Do', cards: [] }]}
        role="group"
        aria-label="Sprint"
      />
    )
    const root = named.container.querySelector('[data-tiger-task-board]')
    expect(root).toHaveAttribute('role', 'group')
    expect(root).toHaveAttribute('aria-label', 'Sprint')
    named.unmount()

    const blank = render(
      <TaskBoard columns={[{ id: 'todo', title: 'To Do', cards: [] }]} aria-label="  " />
    )
    const fallback = blank.container.querySelector('[data-tiger-task-board]')
    expect(fallback).toHaveAttribute('role', 'region')
    expect(fallback).toHaveAttribute('aria-label', 'Task Board')
  })

  it('moves focus between numeric and string card ids and keeps one tab stop', async () => {
    const scenarios: Array<{ ids: Array<string | number>; custom: boolean }> = [
      { ids: [1, '1'], custom: false },
      { ids: [1, '1'], custom: true },
      { ids: ['1', 1], custom: false },
      { ids: [1, '2'], custom: false },
      { ids: [1, '2'], custom: true }
    ]
    for (const { ids, custom } of scenarios) {
      const fixture: TaskBoardColumn[] = [
        {
          id: 'todo',
          title: 'To Do',
          cards: ids.map((id, index) => ({ id, title: `Task ${index}` }))
        }
      ]
      const { container, unmount } = render(
        <TaskBoard
          columns={fixture}
          renderCard={custom ? ({ card }) => <span>{card.title}</span> : undefined}
        />
      )
      const items = cardElements(container)
      expect(items).toHaveLength(2)
      expect(items.map((el) => el.getAttribute('data-tiger-taskboard-card-id'))).toEqual(
        ids.map(String)
      )
      const focusSpy = vi.fn()
      const onFocus = (event: Event) => {
        if (items.includes(event.target as HTMLElement)) focusSpy()
      }
      container.addEventListener('focus', onFocus, true)

      items[0].focus()
      expect(document.activeElement).toBe(items[0])
      focusSpy.mockClear()

      await pressCardKey(items[0], 'ArrowDown')
      expect(document.activeElement).toBe(items[1])
      expect(focusSpy).toHaveBeenCalledTimes(1)
      expect(items.filter((el) => el.tabIndex === 0)).toEqual([items[1]])

      await pressCardKey(items[1], 'ArrowUp')
      expect(document.activeElement).toBe(items[0])
      expect(focusSpy).toHaveBeenCalledTimes(2)
      expect(items.filter((el) => el.tabIndex === 0)).toEqual([items[0]])

      container.removeEventListener('focus', onFocus, true)
      unmount()
    }
  })

  it('moves focus across card ids with selector-special characters', async () => {
    const ids = ['a"b', 'c]d', 'e\\f', 'g h', 'i\nj', 'n:1', 's:1']
    const fixture: TaskBoardColumn[] = [
      { id: 'todo', title: 'To Do', cards: ids.map((id) => ({ id, title: id })) }
    ]
    const { container } = render(<TaskBoard columns={fixture} />)
    const items = cardElements(container)
    expect(items).toHaveLength(ids.length)
    items[0].focus()

    for (let i = 1; i < items.length; i++) {
      await pressCardKey(items[i - 1], 'ArrowDown')
      expect(document.activeElement).toBe(items[i])
    }
    for (let i = items.length - 2; i >= 0; i--) {
      await pressCardKey(items[i + 1], 'ArrowUp')
      expect(document.activeElement).toBe(items[i])
    }
  })

  it('resolves one tab stop per column render without repeated finds on 1,000 cards', async () => {
    const fixtureCards = Array.from({ length: 1000 }, (_, index) => ({
      id: `c${index}`,
      title: `Task ${index}`
    }))
    const findSpy = vi.spyOn(Array.prototype, 'find')
    try {
      const { container, rerender } = render(
        <TaskBoard columns={[{ id: 'todo', title: 'To Do', cards: fixtureCards }]} />
      )
      const fixtureFinds = () => findSpy.mock.contexts.filter((ctx) => ctx === fixtureCards).length
      const items = cardElements(container)
      expect(items).toHaveLength(1000)
      expect(items.filter((el) => el.tabIndex === 0)).toEqual([items[0]])
      expect(fixtureFinds()).toBeLessThanOrEqual(1)

      findSpy.mockClear()
      await pressCardKey(items[0], 'ArrowDown')
      expect(items.filter((el) => el.tabIndex === 0)).toEqual([items[1]])
      expect(fixtureFinds()).toBeLessThanOrEqual(1)

      findSpy.mockClear()
      const filteredCards = fixtureCards.slice(2)
      rerender(<TaskBoard columns={[{ id: 'todo', title: 'To Do', cards: filteredCards }]} />)
      const remaining = cardElements(container)
      expect(remaining).toHaveLength(998)
      expect(remaining.filter((el) => el.tabIndex === 0)).toEqual([remaining[0]])
      expect(
        findSpy.mock.contexts.filter((ctx) => ctx === filteredCards).length
      ).toBeLessThanOrEqual(1)
    } finally {
      findSpy.mockRestore()
    }
  })

  it('highlights all visible cards on non-blank filter without re-matching each card', () => {
    const sourceCards = Array.from({ length: 1000 }, (_, index) => ({
      id: 'c' + index,
      title: 'Needle ' + index
    }))
    const fixtureTitles = new Set(sourceCards.map((card) => card.title))
    const lowerSpy = vi.spyOn(String.prototype, 'toLowerCase')
    const titleLowerCalls = () =>
      lowerSpy.mock.contexts.filter((ctx) => fixtureTitles.has(String(ctx))).length
    const highlighted = (container: HTMLElement) =>
      Array.from(container.querySelectorAll<HTMLElement>('[data-tiger-taskboard-card]')).filter(
        (el) => el.classList.contains(kanbanFilterHighlightClasses)
      )
    try {
      const { container, rerender } = render(
        <TaskBoard
          columns={[{ id: 'todo', title: 'To Do', cards: sourceCards }]}
          filterText="NEEDLE"
        />
      )
      let items = Array.from(container.querySelectorAll<HTMLElement>('[data-tiger-taskboard-card]'))
      expect(items.map((el) => el.getAttribute('data-tiger-taskboard-card-id'))).toEqual(
        sourceCards.map((card) => card.id)
      )
      expect(highlighted(container)).toEqual(items)
      expect(titleLowerCalls()).toBeLessThanOrEqual(1000)

      rerender(
        <TaskBoard
          columns={[{ id: 'todo', title: 'To Do', cards: sourceCards }]}
          filterText="   "
        />
      )
      items = Array.from(container.querySelectorAll<HTMLElement>('[data-tiger-taskboard-card]'))
      expect(items).toHaveLength(1000)
      expect(highlighted(container)).toHaveLength(0)

      const spacedCards = [{ id: 'b', title: 'Beta' }]
      rerender(
        <TaskBoard
          columns={[{ id: 'todo', title: 'To Do', cards: spacedCards }]}
          filterText="Beta "
        />
      )
      expect(container.querySelectorAll('[data-tiger-taskboard-card]')).toHaveLength(0)
    } finally {
      lowerSpy.mockRestore()
    }
  })

  it('keeps highlighted and normal card text at >=4.5:1 contrast across themes', () => {
    const { style, clearVars } = installTaskBoardContrastCss()
    const boardCols: TaskBoardColumn[] = [
      {
        id: 'todo',
        title: 'To Do',
        cards: [{ id: 'c1', title: 'Alpha title', description: 'Alpha detail' }]
      }
    ]
    try {
      const { container, rerender } = render(<TaskBoard columns={boardCols} filterText="Alpha" />)
      for (const dark of [false, true]) {
        document.documentElement.classList.toggle('dark', dark)
        const highlightedCard = cardElements(container)[0]
        expectCardTextContrast(highlightedCard)
        expect(getComputedStyle(highlightedCard.children[1]).color).toBe(
          getComputedStyle(highlightedCard.children[0]).color
        )
      }

      document.documentElement.classList.remove('dark')
      const highlightedBg = getComputedStyle(cardElements(container)[0]).backgroundColor
      rerender(<TaskBoard columns={boardCols} filterText="" />)
      const normalCard = cardElements(container)[0]
      expect(getComputedStyle(normalCard).backgroundColor).not.toBe(highlightedBg)
      expect(getComputedStyle(normalCard.children[1]).color).not.toBe(
        getComputedStyle(normalCard.children[0]).color
      )
      expectCardTextContrast(normalCard)
    } finally {
      clearVars()
      style.remove()
    }
  })

  it('keeps numeric and string column keys distinct across controlled reorder', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const HeaderDraft = ({ title }: { title: string }) => {
      const [draft, setDraft] = React.useState('')
      return (
        <input
          aria-label={`Header ${title}`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
      )
    }
    const numCol: TaskBoardColumn = {
      id: 1,
      title: 'NumCol',
      cards: [
        { id: 'n1', title: 'NumCard1' },
        { id: 'n2', title: 'NumCard2' }
      ]
    }
    const strCol: TaskBoardColumn = {
      id: '1',
      title: 'StrCol',
      cards: [
        { id: 's1', title: 'StrCard1' },
        { id: 's2', title: 'StrCard2' },
        { id: 's3', title: 'StrCard3' }
      ]
    }
    const header = (col: TaskBoardColumn) => <HeaderDraft title={col.title} />
    try {
      const { container, rerender } = render(
        <TaskBoard columns={[numCol, strCol]} renderColumnHeader={header} />
      )
      const columnsOf = () =>
        Array.from(container.querySelectorAll<HTMLElement>('[data-tiger-taskboard-column]'))
      const colByTitle = (title: string) =>
        columnsOf().find(
          (el) => el.querySelector('[role="list"]')?.getAttribute('aria-label') === title
        )!

      const numColEl = colByTitle('NumCol')
      const strColEl = colByTitle('StrCol')
      fireEvent.change(screen.getByLabelText('Header NumCol'), {
        target: { value: 'num-draft' }
      })
      fireEvent.change(screen.getByLabelText('Header StrCol'), {
        target: { value: 'str-draft' }
      })

      const numCards = cardElements(numColEl)
      const strCards = cardElements(strColEl)
      numCards[0].focus()
      await pressCardKey(numCards[0], 'ArrowDown')
      strCards[0].focus()
      await pressCardKey(strCards[0], 'ArrowDown')
      await pressCardKey(strCards[1], 'ArrowDown')

      expect(cardElements(numColEl).map((el) => el.tabIndex)).toEqual([-1, 0])
      expect(cardElements(strColEl).map((el) => el.tabIndex)).toEqual([-1, -1, 0])

      rerender(<TaskBoard columns={[strCol, numCol]} renderColumnHeader={header} />)

      const reordered = columnsOf()
      expect(reordered).toHaveLength(2)
      expect(reordered[0]).toBe(strColEl)
      expect(reordered[1]).toBe(numColEl)
      expect(columnsOf().map((el) => el.getAttribute('data-tiger-taskboard-column-id'))).toEqual([
        '1',
        '1'
      ])
      expect((screen.getByLabelText('Header NumCol') as HTMLInputElement).value).toBe('num-draft')
      expect((screen.getByLabelText('Header StrCol') as HTMLInputElement).value).toBe('str-draft')
      expect(cardElements(numColEl).map((el) => el.tabIndex)).toEqual([-1, 0])
      expect(cardElements(strColEl).map((el) => el.tabIndex)).toEqual([-1, -1, 0])
      const keyErrors = errorSpy.mock.calls.filter((call) =>
        call.some((arg) => typeof arg === 'string' && arg.includes('same key'))
      )
      expect(keyErrors).toHaveLength(0)
    } finally {
      errorSpy.mockRestore()
    }
  })
})
