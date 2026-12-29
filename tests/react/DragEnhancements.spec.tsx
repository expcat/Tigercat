/**
 * @vitest-environment happy-dom
 */

import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { List } from '@expcat/tigercat-react/List'
import { Modal } from '@expcat/tigercat-react/Modal'
import { Tree } from '@expcat/tigercat-react/Tree'
import { expectNoA11yViolationsIsolated } from '../utils/react'

const sampleListData = [
  { key: 1, title: 'Item 1' },
  { key: 2, title: 'Item 2' },
  { key: 3, title: 'Item 3' }
]

const sampleTreeData = [
  {
    key: '1',
    label: 'Node 1',
    children: [
      { key: '1-1', label: 'Child 1-1' },
      { key: '1-2', label: 'Child 1-2' }
    ]
  },
  { key: '2', label: 'Node 2' }
]

describe('List - Drag Enhancements', () => {
  it('does not add draggable attribute when draggable is false', () => {
    render(<List dataSource={sampleListData} />)
    const listItems = screen.getAllByRole('listitem')
    expect(listItems[0]).not.toHaveAttribute('draggable')
  })

  it('puts a reorder handle on each row instead of HTML5-dragging the row', () => {
    render(<List dataSource={sampleListData} draggable />)
    const listItems = screen.getAllByRole('listitem')
    expect(listItems[0]).not.toHaveAttribute('draggable')
    expect(screen.getAllByRole('button', { name: 'Reorder' })).toHaveLength(3)
  })

  it('calls onReorder from Alt+Arrow on the handle', () => {
    const onReorder = vi.fn()
    render(<List dataSource={sampleListData} draggable onReorder={onReorder} />)
    fireEvent.keyDown(screen.getAllByRole('button', { name: 'Reorder' })[0], {
      key: 'ArrowDown',
      altKey: true
    })

    expect(onReorder).toHaveBeenCalledTimes(1)
    const [, fromIndex, toIndex] = onReorder.mock.calls[0]
    expect(fromIndex).toBe(0)
    expect(toIndex).toBe(1)
  })

  it('does not call onReorder when Alt+Arrow would leave the list', () => {
    const onReorder = vi.fn()
    render(<List dataSource={sampleListData} draggable onReorder={onReorder} />)
    fireEvent.keyDown(screen.getAllByRole('button', { name: 'Reorder' })[0], {
      key: 'ArrowUp',
      altKey: true
    })

    expect(onReorder).not.toHaveBeenCalled()
  })
})

describe('Tree - Drag Enhancements', () => {
  it('does not add draggable attribute when draggable is false', () => {
    render(<Tree treeData={sampleTreeData} defaultExpandAll />)
    const treeItem = screen.getByText('Node 1').closest('[role="treeitem"]')
    expect(treeItem).not.toHaveAttribute('draggable')
  })

  it('adds draggable attribute when draggable is true', () => {
    render(<Tree treeData={sampleTreeData} defaultExpandAll draggable />)
    const treeItem = screen.getByText('Node 1').closest('[role="treeitem"]')
    expect(treeItem).toHaveAttribute('draggable', 'true')
  })

  it('calls onDrop on drag and drop between nodes', () => {
    const onDrop = vi.fn()
    render(<Tree treeData={sampleTreeData} defaultExpandAll draggable onDrop={onDrop} />)
    const node1 = screen.getByText('Node 1').closest('[role="treeitem"]')!
    const node2 = screen.getByText('Node 2').closest('[role="treeitem"]')!

    fireEvent.dragStart(node1)
    fireEvent.dragOver(node2)
    fireEvent.drop(node2)

    expect(onDrop.mock.calls[0][0]).toMatchObject({ dragKey: '1', dropKey: '2' })
  })

  it('does not call onDrop when dropping on same node', () => {
    const onDrop = vi.fn()
    render(<Tree treeData={sampleTreeData} defaultExpandAll draggable onDrop={onDrop} />)
    const node1 = screen.getByText('Node 1').closest('[role="treeitem"]')!

    fireEvent.dragStart(node1)
    fireEvent.drop(node1)

    expect(onDrop).not.toHaveBeenCalled()
  })

  it('does not make disabled nodes draggable', () => {
    const treeDataWithDisabled = [
      { key: '1', label: 'Normal Node' },
      { key: '2', label: 'Disabled Node', disabled: true }
    ]
    render(<Tree treeData={treeDataWithDisabled} draggable />)
    const disabledItem = screen.getByText('Disabled Node').closest('[role="treeitem"]')
    expect(disabledItem).not.toHaveAttribute('draggable')
  })
})

describe('Modal - Drag Enhancements', () => {
  it('does not add drag cursor when draggable is false', () => {
    render(<Modal open title="Test Modal" />)
    const header = document.querySelector('[data-tiger-modal] h3')?.parentElement
    expect(header).toBeTruthy()
    expect((header as HTMLElement).style.cursor).not.toBe('grab')
  })

  it('adds grab cursor to header when draggable is true', () => {
    render(<Modal open title="Draggable Modal" draggable />)
    const header = document.querySelector('[data-tiger-modal] h3')?.parentElement
    expect(header).toBeTruthy()
    expect((header as HTMLElement).style.cursor).toBe('grab')
  })

  it('applies transform on drag', async () => {
    render(<Modal open title="Draggable Modal" draggable />)
    const header = document.querySelector('[data-tiger-modal] h3')?.parentElement as HTMLElement
    const dialog = screen.getByRole('dialog')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
    dialog.getBoundingClientRect = () =>
      ({
        x: 200,
        y: 100,
        left: 200,
        top: 100,
        right: 600,
        bottom: 400,
        width: 400,
        height: 300,
        toJSON: () => ({})
      }) as DOMRect

    fireEvent.pointerDown(header, { clientX: 100, clientY: 100, button: 0 })
    expect(document.documentElement.style.userSelect).toBe('none')
    fireEvent.pointerMove(document, { clientX: 150, clientY: 120 })
    fireEvent.pointerUp(document, { clientX: 185, clientY: 160 })
    expect(dialog.style.transform).toBe('translate(85px, 60px)')
    expect(document.documentElement.style.userSelect).not.toBe('none')
    expect(dialog).toBeTruthy()
  })

  it('resets position when modal closes and reopens', () => {
    const { rerender } = render(<Modal open title="Draggable Modal" draggable />)
    const header = document.querySelector('[data-tiger-modal] h3')?.parentElement as HTMLElement

    fireEvent.pointerDown(header, { clientX: 100, clientY: 100, button: 0 })
    fireEvent.pointerMove(document, { clientX: 200, clientY: 200 })
    fireEvent.pointerUp(document, { clientX: 200, clientY: 200 })

    // Close and reopen
    rerender(<Modal open={false} title="Draggable Modal" draggable />)
    rerender(<Modal open title="Draggable Modal" draggable />)

    const dialog = screen.getByRole('dialog')
    expect(dialog.style.transform).toBe('')
  })
  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      render(
        <Modal open={true} title="Test Modal">
          <p>content</p>
        </Modal>
      )
      await expectNoA11yViolationsIsolated(document.body)
    })
  })
  describe('Edge Cases', () => {
    it('should handle empty or minimal props without errors', () => {
      const { container } = render(<List dataSource={sampleListData} />)
      expect(container.firstChild).toBeTruthy()
    })
  })
})
