import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent, waitFor } from '@testing-library/react'
import React, { useState } from 'react'
import { FileManager } from '@expcat/tigercat-react/FileManager'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import type { FileItem } from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolationsIsolated } from '../utils/react'

const files: FileItem[] = [
  {
    key: 'src',
    name: 'src',
    type: 'folder',
    children: [{ key: 'index', name: 'index.ts', type: 'file', size: 1024 }]
  },
  {
    key: 'readme',
    name: 'README.md',
    type: 'file',
    size: 2048,
    modified: '2024-01-01'
  },
  { key: 'env', name: '.env', type: 'file', size: 64 }
]

describe('FileManager (React)', () => {
  it('renders file list', () => {
    const { getByText } = render(<FileManager files={files} showHidden />)
    expect(getByText('src')).toBeTruthy()
    expect(getByText('README.md')).toBeTruthy()
  })

  it('hides hidden files by default', () => {
    const { queryByText } = render(<FileManager files={files} />)
    expect(queryByText('.env')).toBeNull()
  })

  it('shows hidden files when showHidden', () => {
    const { getByText } = render(<FileManager files={files} showHidden />)
    expect(getByText('.env')).toBeTruthy()
  })

  it('shows breadcrumb', () => {
    const { getByText } = render(<FileManager files={files} />)
    expect(getByText('Root')).toBeTruthy()
  })

  it('shows path segments in breadcrumb', () => {
    const { getByText } = render(<FileManager files={files} currentPath={['src']} />)
    expect(getByText('Root')).toBeTruthy()
    expect(getByText('src')).toBeTruthy()
  })

  it('calls onCurrentPathChange on breadcrumb click', () => {
    const onCurrentPathChange = vi.fn()
    const { getByText } = render(
      <FileManager files={files} currentPath={['src']} onCurrentPathChange={onCurrentPathChange} />
    )
    fireEvent.click(getByText('Root'))
    expect(onCurrentPathChange).toHaveBeenCalledWith([])
  })

  it('calls onCurrentPathChange on folder double-click', () => {
    const onCurrentPathChange = vi.fn()
    const { getByText } = render(
      <FileManager files={files} showHidden onCurrentPathChange={onCurrentPathChange} />
    )
    fireEvent.doubleClick(getByText('src'))
    expect(onCurrentPathChange).toHaveBeenCalledWith(['src'])
  })

  it('calls onSelect on click', () => {
    const onSelect = vi.fn()
    const { getByText } = render(<FileManager files={files} onSelect={onSelect} />)
    fireEvent.click(getByText('README.md'))
    expect(onSelect).toHaveBeenCalledOnce()
  })

  it('selects README.md without selectedKeys (uncontrolled)', () => {
    const { getByText } = render(<FileManager files={files} />)
    fireEvent.click(getByText('README.md'))
    expect(getByText('README.md').closest('[role="option"]')).toHaveAttribute(
      'aria-selected',
      'true'
    )
  })

  it('seeds selection from defaultSelectedKeys', () => {
    const { getByText } = render(<FileManager files={files} defaultSelectedKeys={['readme']} />)
    expect(getByText('README.md').closest('[role="option"]')).toHaveAttribute(
      'aria-selected',
      'true'
    )
  })

  it('keeps explicit selectedKeys=[] controlled empty after click', () => {
    const onSelectedKeysChange = vi.fn()
    const { getByText } = render(
      <FileManager files={files} selectedKeys={[]} onSelectedKeysChange={onSelectedKeysChange} />
    )
    fireEvent.click(getByText('README.md'))
    expect(onSelectedKeysChange).toHaveBeenCalledWith(['readme'])
    expect(getByText('README.md').closest('[role="option"]')).toHaveAttribute(
      'aria-selected',
      'false'
    )
  })

  it('calls onOpen on file double-click', () => {
    const onOpen = vi.fn()
    const { getByText } = render(<FileManager files={files} onOpen={onOpen} />)
    fireEvent.doubleClick(getByText('README.md'))
    expect(onOpen).toHaveBeenCalledOnce()
  })

  it('shows empty text when no files', () => {
    const { getByText } = render(<FileManager files={[]} emptyText="Nothing here" />)
    expect(getByText('Nothing here')).toBeTruthy()
  })

  it('announces the current result count after loading completes', async () => {
    const { getByRole, getByText, container, rerender } = render(<FileManager files={[]} loading />)
    expect(container.querySelector('[role="status"]')).toBeNull()
    expect(getByText('Loading...')).toBeTruthy()
    const status = document.querySelector('[data-tiger-live-region="polite"]')!
    await waitFor(() => expect(status).toHaveTextContent('Loading... 0 items'))
    rerender(<FileManager files={files} loading={false} />)
    expect(getByRole('listbox')).not.toHaveAttribute('aria-disabled')
    await waitFor(() => expect(status).toHaveTextContent(/^2 items$/))
  })

  it('renders search input when searchable', () => {
    const { container } = render(<FileManager files={files} searchable />)
    expect(container.querySelector('input[type="text"]')).toBeTruthy()
  })

  it('filters files by search', () => {
    const { getByText, queryByText, container } = render(
      <FileManager files={files} searchable showHidden />
    )
    const input = container.querySelector('input')!
    fireEvent.change(input, { target: { value: 'README' } })
    expect(getByText('README.md')).toBeTruthy()
    // src folder should be filtered out by name
    expect(queryByText('src')).toBeNull()
  })

  it('names the breadcrumb from locale, not a hardcoded English string', () => {
    const { getByRole } = render(
      <ConfigProvider locale={zhCN}>
        <FileManager files={files} />
      </ConfigProvider>
    )
    expect(getByRole('navigation').getAttribute('aria-label')).toBe(zhCN.fileManager?.pathAriaLabel)
    expect(getByRole('navigation').getAttribute('aria-label')).not.toBe('File path')
  })

  it('has listbox role', () => {
    const { getByRole } = render(<FileManager files={files} />)
    expect(getByRole('listbox')).toBeTruthy()
  })

  it('applies custom className', () => {
    const { container } = render(<FileManager files={files} className="my-fm" />)
    expect(container.firstElementChild?.className).toContain('my-fm')
  })

  it('renders current path files', () => {
    const { getByText, queryByText } = render(<FileManager files={files} currentPath={['src']} />)
    expect(getByText('index.ts')).toBeTruthy()
    expect(queryByText('README.md')).toBeNull()
  })

  it('renders custom icon via renderIcon', () => {
    const { getByText } = render(
      <FileManager
        files={files}
        renderIcon={(item) => <span>{item.type === 'folder' ? 'DIR' : 'FILE'}</span>}
      />
    )
    expect(getByText('DIR')).toBeTruthy()
  })

  // --- Edge cases ---
  it('shows default empty text for empty folder', () => {
    const { getByText } = render(<FileManager files={[]} />)
    expect(getByText('Empty folder')).toBeTruthy()
  })

  it('keeps a caller Empty folder label under zh-CN', () => {
    const { getByText, queryByText } = render(
      <ConfigProvider locale={zhCN}>
        <FileManager files={[]} locale={{ fileManager: { emptyText: 'Empty folder' } }} />
      </ConfigProvider>
    )
    expect(getByText('Empty folder')).toBeTruthy()
    expect(queryByText('暂无数据')).toBeNull()
  })

  it('navigates to invalid path gracefully (empty result)', () => {
    const { getByText } = render(
      <FileManager files={files} currentPath={['nonexistent']} emptyText="Nothing" />
    )
    expect(getByText('Nothing')).toBeTruthy()
  })

  it('does not call onSelect for disabled item', () => {
    const disabledFiles: FileItem[] = [
      { key: 'locked', name: 'locked.txt', type: 'file', disabled: true }
    ]
    const onSelect = vi.fn()
    const { getByText } = render(<FileManager files={disabledFiles} onSelect={onSelect} />)
    fireEvent.click(getByText('locked.txt'))
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('supports multi-select', () => {
    const onSelectedKeysChange = vi.fn()
    const { getByText } = render(
      <FileManager files={files} multiple showHidden onSelectedKeysChange={onSelectedKeysChange} />
    )
    fireEvent.click(getByText('README.md'))
    expect(onSelectedKeysChange).toHaveBeenCalledOnce()
    const keys = onSelectedKeysChange.mock.calls[0][0] as string[]
    expect(keys).toContain('readme')
  })

  it('supports roving keyboard selection and folder open', () => {
    const onSelect = vi.fn()
    const onCurrentPathChange = vi.fn()
    const onSelectedKeysChange = vi.fn()
    const { getAllByRole, getByText } = render(
      <FileManager
        files={files}
        showHidden
        multiple
        draggable
        onSelect={onSelect}
        onCurrentPathChange={onCurrentPathChange}
        onSelectedKeysChange={onSelectedKeysChange}
      />
    )

    let options = getAllByRole('option')
    expect(options[0]).toHaveAttribute('tabindex', '0')
    expect(options[1]).toHaveAttribute('tabindex', '-1')

    fireEvent.keyDown(options[0], { key: 'ArrowDown' })
    options = getAllByRole('option')
    expect(options[0]).toHaveAttribute('tabindex', '-1')
    expect(options[1]).toHaveAttribute('tabindex', '0')

    fireEvent.keyDown(options[1], { key: ' ' })
    expect(onSelectedKeysChange).toHaveBeenCalledWith(['env'])

    const folderOption = getByText('src').closest('[role="option"]') as HTMLElement
    fireEvent.keyDown(folderOption, { key: 'Enter' })
    expect(onSelect).toHaveBeenCalledWith(files[0])
    expect(onCurrentPathChange).toHaveBeenCalledWith(['src'])
  })

  it('deep nested path navigation', () => {
    const deepFiles: FileItem[] = [
      {
        key: 'a',
        name: 'a',
        type: 'folder',
        children: [
          {
            key: 'b',
            name: 'b',
            type: 'folder',
            children: [{ key: 'c', name: 'c.txt', type: 'file' }]
          }
        ]
      }
    ]
    const { getByText } = render(<FileManager files={deepFiles} currentPath={['a', 'b']} />)
    expect(getByText('c.txt')).toBeTruthy()
  })

  it('enters a folder without a parent path handler', () => {
    const { getByText, queryByText } = render(<FileManager files={files} />)
    fireEvent.doubleClick(getByText('src'))
    expect(getByText('index.ts')).toBeTruthy()
    expect(queryByText('README.md')).toBeNull()
  })

  it('clears an uncontrolled search back to the full folder', () => {
    const { getByText, queryByText, getByRole } = render(
      <FileManager files={files} searchable showHidden />
    )
    const input = getByRole('textbox')
    fireEvent.change(input, { target: { value: 'README' } })
    expect(queryByText('src')).toBeNull()
    fireEvent.change(input, { target: { value: '' } })
    expect(getByText('src')).toBeTruthy()
  })

  it('lets a controlled empty search query win over the previous filter', () => {
    function Harness() {
      const [text, setText] = useState('README')
      return (
        <FileManager
          files={files}
          searchable
          showHidden
          searchText={text}
          onSearchTextChange={setText}
        />
      )
    }
    const { getByText, queryByText, getByRole } = render(<Harness />)
    expect(queryByText('src')).toBeNull()
    fireEvent.change(getByRole('textbox'), { target: { value: '' } })
    expect(getByText('src')).toBeTruthy()
  })

  it('opens the second same-name folder by key', () => {
    const dupes: FileItem[] = [
      {
        key: 'src-a',
        name: 'src',
        type: 'folder',
        children: [{ key: 'first', name: 'first.ts', type: 'file' }]
      },
      {
        key: 'src-b',
        name: 'src',
        type: 'folder',
        children: [{ key: 'second', name: 'second.ts', type: 'file' }]
      }
    ]
    const { getAllByText, getByText } = render(<FileManager files={dupes} />)
    fireEvent.doubleClick(getAllByText('src')[1]!)
    expect(getByText('second.ts')).toBeTruthy()
  })

  it('resets roving tabindex after entering a one-item folder', () => {
    const { getAllByRole, getByText } = render(<FileManager files={files} showHidden />)
    const options = getAllByRole('option')
    fireEvent.keyDown(options[options.length - 1]!, { key: 'End' })
    const folder = getByText('src').closest('[role="option"]') as HTMLElement
    fireEvent.keyDown(folder, { key: 'Enter' })
    const next = getAllByRole('option')
    expect(next).toHaveLength(1)
    expect(next[0]).toHaveAttribute('tabindex', '0')
    expect(next[0]).toHaveTextContent('index.ts')
  })

  it('forwards style onto the root', () => {
    const { container } = render(<FileManager files={files} style={{ height: 200 }} />)
    expect(container.firstElementChild).toHaveStyle({ height: '200px' })
  })

  it('uses a min-height floor so a parent or class height can replace 20rem', () => {
    const empty = render(<FileManager />)
    const emptyRoot = empty.container.firstElementChild as HTMLElement
    expect(emptyRoot.style.height).not.toBe('20rem')
    expect(emptyRoot.style.minHeight).toBe('20rem')

    const sized = render(<FileManager files={files} className="h-96" />)
    const sizedRoot = sized.container.firstElementChild as HTMLElement
    expect(sizedRoot.className).toContain('h-96')
    expect(sizedRoot.style.height).not.toBe('20rem')
    expect(sizedRoot.style.minHeight).toBe('')
  })

  it('reorders the current folder on drop and keeps sibling folders', () => {
    const onFilesChange = vi.fn()
    const tree: FileItem[] = [
      {
        key: 'src',
        name: 'src',
        type: 'folder',
        children: [
          { key: 'a', name: 'a.ts', type: 'file' },
          { key: 'b', name: 'b.ts', type: 'file' },
          { key: 'c', name: 'c.ts', type: 'file' }
        ]
      },
      { key: 'readme', name: 'README.md', type: 'file' }
    ]
    const { getByText } = render(
      <FileManager files={tree} currentPath={['src']} draggable onFilesChange={onFilesChange} />
    )
    const source = getByText('c.ts').closest('[role="option"]')!
    const target = getByText('a.ts').closest('[role="option"]')!
    expect(source).not.toHaveAttribute('draggable', 'true')
    expect(source.getAttribute('data-drag-container')).not.toBe('files')
    const original = document.elementFromPoint.bind(document)
    document.elementFromPoint = () => target
    fireEvent.pointerDown(source, { clientX: 0, clientY: 0, button: 0, pointerId: 1 })
    fireEvent.pointerMove(document, { clientX: 24, clientY: 0, pointerId: 1 })
    fireEvent.pointerUp(document, { clientX: 24, clientY: 0, pointerId: 1 })
    document.elementFromPoint = original
    expect(onFilesChange).toHaveBeenCalledOnce()
    const next = onFilesChange.mock.calls[0][0] as FileItem[]
    expect(next[0]?.children?.map((item) => item.name)).toEqual(['c.ts', 'a.ts', 'b.ts'])
    expect(next[1]?.name).toBe('README.md')
  })

  it('binds virtual window items to processedItems indices after filter and sort', async () => {
    const items: FileItem[] = Array.from({ length: 120 }, (_, i) => ({
      key: `src-${i}`,
      name: `${i % 3 === 0 ? 'Misc' : 'Doc'} ${String(i).padStart(3, '0')}`,
      type: 'file',
      size: i
    }))
    const processed = items
      .filter((item) => item.name.toLowerCase().includes('doc'))
      .sort((a, b) => b.name.localeCompare(a.name, undefined, { sensitivity: 'base' }))
    const onReorder = vi.fn()
    const onFilesChange = vi.fn()
    const spy = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
      this: HTMLElement
    ) {
      return this.getAttribute('role') === 'listbox' ? 240 : 0
    })
    try {
      const { container, getAllByRole } = render(
        <FileManager
          files={items}
          searchText="doc"
          sortField="name"
          sortOrder="desc"
          draggable
          onReorder={onReorder}
          onFilesChange={onFilesChange}
          style={{ height: 240 }}
        />
      )
      const host = container.querySelector('[role="listbox"]') as HTMLElement
      host.scrollTop = 600
      fireEvent.scroll(host)
      const opts = getAllByRole('option') as HTMLElement[]
      expect(opts.length).toBeGreaterThan(2)
      expect(opts.length).toBeLessThan(processed.length)
      const start = Number(opts[0].getAttribute('data-option-index'))
      expect(start).toBeGreaterThan(0)
      opts.forEach((opt, localIndex) => {
        const index = start + localIndex
        expect(opt.getAttribute('data-option-index')).toBe(String(index))
        expect(opt.getAttribute('data-drag-index')).toBe(String(index))
        expect(opt.textContent).toContain(processed[index].name)
      })

      fireEvent.focus(opts[0])
      fireEvent.keyDown(opts[0], { key: 'ArrowDown' })
      await waitFor(() => {
        expect((document.activeElement as HTMLElement)?.getAttribute('data-option-index')).toBe(
          String(start + 1)
        )
      })

      const source = opts[2]
      const target = opts[0]
      const fromIndex = Number(source.getAttribute('data-option-index'))
      const toIndex = Number(target.getAttribute('data-option-index'))
      const original = document.elementFromPoint.bind(document)
      document.elementFromPoint = () => target
      fireEvent.pointerDown(source, { clientX: 0, clientY: 0, button: 0, pointerId: 1 })
      fireEvent.pointerMove(document, { clientX: 24, clientY: 0, pointerId: 1 })
      fireEvent.pointerUp(document, { clientX: 24, clientY: 0, pointerId: 1 })
      document.elementFromPoint = original
      expect(onReorder).toHaveBeenCalledOnce()
      const sourceFrom = items.findIndex((item) => item.key === processed[fromIndex].key)
      const sourceTo = items.findIndex((item) => item.key === processed[toIndex].key)
      expect(onReorder.mock.calls[0].slice(1)).toEqual([sourceFrom, sourceTo])
      const [itemsArg] = onReorder.mock.calls[0] as [FileItem[]]
      expect(itemsArg).toHaveLength(items.length)
      expect(itemsArg[sourceTo]?.key).toBe(processed[fromIndex].key)
      const expectedKeys = items.map((item) => item.key)
      const [moved] = expectedKeys.splice(sourceFrom, 1)
      expectedKeys.splice(sourceTo, 0, moved)
      expect(itemsArg.map((item) => item.key)).toEqual(expectedKeys)
      expect((onFilesChange.mock.calls[0][0] as FileItem[]).map((item) => item.key)).toEqual(
        expectedKeys
      )
    } finally {
      spy.mockRestore()
    }
  })

  it.each([
    {
      label: 'filtered+sorted sourceFrom<sourceTo',
      searchText: 'doc',
      sortField: 'name',
      sortOrder: 'asc',
      fromKey: 'k1',
      toKey: 'k5'
    },
    {
      label: 'filtered+sorted sourceFrom>sourceTo',
      searchText: 'doc',
      sortField: 'name',
      sortOrder: 'asc',
      fromKey: 'k5',
      toKey: 'k2'
    },
    {
      label: 'search only',
      searchText: 'doc',
      sortField: 'none',
      sortOrder: 'asc',
      fromKey: 'k1',
      toKey: 'k5'
    },
    {
      label: 'sort only',
      searchText: '',
      sortField: 'name',
      sortOrder: 'asc',
      fromKey: 'k4',
      toKey: 'k1'
    },
    {
      label: 'unfiltered and unsorted matches baseline',
      searchText: '',
      sortField: 'none',
      sortOrder: 'asc',
      fromKey: 'k2',
      toKey: 'k4'
    }
  ] as const)(
    'reports pre-move source indices on reorder: $label',
    ({ searchText, sortField, sortOrder, fromKey, toKey }) => {
      const layer: FileItem[] = [
        { key: 'k0', name: 'notes.md', type: 'file' },
        { key: 'k1', name: 'doc-d.txt', type: 'file' },
        { key: 'k2', name: 'doc-b.txt', type: 'file' },
        { key: 'k3', name: 'readme.md', type: 'file' },
        { key: 'k4', name: 'doc-a.txt', type: 'file' },
        { key: 'k5', name: 'doc-c.txt', type: 'file' }
      ]
      const onReorder = vi.fn()
      const onFilesChange = vi.fn()
      const { getByText } = render(
        <FileManager
          files={layer}
          searchText={searchText}
          sortField={sortField}
          sortOrder={sortOrder}
          draggable
          onReorder={onReorder}
          onFilesChange={onFilesChange}
        />
      )
      const nameOf = (key: string) => layer.find((item) => item.key === key)!.name
      const sourceOpt = getByText(nameOf(fromKey)).closest('[role="option"]') as HTMLElement
      const targetOpt = getByText(nameOf(toKey)).closest('[role="option"]') as HTMLElement
      const original = document.elementFromPoint.bind(document)
      document.elementFromPoint = () => targetOpt
      try {
        fireEvent.pointerDown(sourceOpt, { clientX: 0, clientY: 0, button: 0, pointerId: 1 })
        fireEvent.pointerMove(document, { clientX: 24, clientY: 0, pointerId: 1 })
        fireEvent.pointerUp(document, { clientX: 24, clientY: 0, pointerId: 1 })
      } finally {
        document.elementFromPoint = original
      }

      const sourceFrom = layer.findIndex((item) => item.key === fromKey)
      const sourceTo = layer.findIndex((item) => item.key === toKey)
      const expectedKeys = layer.map((item) => item.key)
      const [movedKey] = expectedKeys.splice(sourceFrom, 1)
      expectedKeys.splice(sourceTo, 0, movedKey)

      expect(onReorder).toHaveBeenCalledOnce()
      const [itemsArg, fromArg, toArg] = onReorder.mock.calls[0] as [FileItem[], number, number]
      expect([fromArg, toArg]).toEqual([sourceFrom, sourceTo])
      expect(itemsArg.map((item) => item.key)).toEqual(expectedKeys)
      expect(itemsArg[sourceTo]?.key).toBe(fromKey)
      const nextTree = onFilesChange.mock.calls[0]?.[0] as FileItem[]
      expect(nextTree.map((item) => item.key)).toEqual(expectedKeys)
    }
  )

  it('uses folder source indices under nested currentPath and ignores disabled or cross-container drops', () => {
    const nested: FileItem[] = [
      { key: 'n3', name: 'doc-c.txt', type: 'file' },
      { key: 'n0', name: 'misc.md', type: 'file' },
      { key: 'n1', name: 'doc-a.txt', type: 'file', disabled: true },
      { key: 'n2', name: 'doc-b.txt', type: 'file' },
      { key: 'n4', name: 'doc-e.txt', type: 'file' }
    ]
    const tree: FileItem[] = [
      {
        key: 'parent',
        name: 'parent',
        type: 'folder',
        children: [
          { key: 'child', name: 'child', type: 'folder', children: nested },
          { key: 'sibling', name: 'sibling', type: 'folder', children: [] }
        ]
      }
    ]
    const onReorder = vi.fn()
    const onFilesChange = vi.fn()
    const { getByText } = render(
      <FileManager
        files={tree}
        currentPath={['parent', 'child']}
        searchText="doc"
        sortField="name"
        sortOrder="asc"
        draggable
        onReorder={onReorder}
        onFilesChange={onFilesChange}
      />
    )
    const option = (name: string) => getByText(name).closest('[role="option"]') as HTMLElement
    const original = document.elementFromPoint.bind(document)
    const dragBetween = (source: HTMLElement, target: HTMLElement | null) => {
      document.elementFromPoint = () => target
      try {
        fireEvent.pointerDown(source, { clientX: 0, clientY: 0, button: 0, pointerId: 1 })
        fireEvent.pointerMove(document, { clientX: 24, clientY: 0, pointerId: 1 })
        fireEvent.pointerUp(document, { clientX: 24, clientY: 0, pointerId: 1 })
      } finally {
        document.elementFromPoint = original
      }
    }

    dragBetween(option('doc-e.txt'), option('doc-b.txt'))
    expect(onReorder).toHaveBeenCalledOnce()
    const [itemsArg, fromArg, toArg] = onReorder.mock.calls[0] as [FileItem[], number, number]
    expect([fromArg, toArg]).toEqual([4, 3])
    expect(itemsArg.map((item) => item.key)).toEqual(['n3', 'n0', 'n1', 'n4', 'n2'])
    expect(itemsArg[toArg]?.key).toBe('n4')
    const next = onFilesChange.mock.calls[0][0] as FileItem[]
    expect(next[0]?.children?.[0]?.children?.map((item) => item.key)).toEqual([
      'n3',
      'n0',
      'n1',
      'n4',
      'n2'
    ])
    expect(next[0]?.children?.[1]?.key).toBe('sibling')

    onReorder.mockClear()
    onFilesChange.mockClear()
    const other = render(
      <FileManager files={[{ key: 'other', name: 'other.txt', type: 'file' }]} draggable />,
      { container: document.body.appendChild(document.createElement('div')) }
    )
    const otherOpt = other.getByText('other.txt').closest('[role="option"]') as HTMLElement
    dragBetween(option('doc-b.txt'), option('doc-a.txt'))
    dragBetween(option('doc-b.txt'), otherOpt)
    other.unmount()
    expect(onReorder).not.toHaveBeenCalled()
    expect(onFilesChange).not.toHaveBeenCalled()
  })

  it('lays out grid items with a public column count', () => {
    const { getByRole } = render(<FileManager files={files} viewMode="grid" gridColumns={2} />)
    expect(getByRole('listbox')).toHaveStyle({ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' })
  })

  it('reads grid row gap once per measurement batch and keeps item rows valid after invalidation', async () => {
    const makeLayer = (prefix: string) =>
      Array.from({ length: 48 }, (_, i) => ({
        key: prefix + i,
        name: 'Item ' + String(i).padStart(3, '0'),
        type: 'file' as const
      }))
    const clientHeightSpy = vi
      .spyOn(HTMLElement.prototype, 'clientHeight', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return this.getAttribute('role') === 'listbox' ? 240 : 0
      })
    const scrollHeightSpy = vi
      .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
      .mockImplementation(function (this: HTMLElement) {
        if (this.getAttribute('role') !== 'listbox') return 0
        const spacer = this.firstElementChild as HTMLElement | null
        return spacer ? parseInt(spacer.style.height, 10) || 0 : 0
      })
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        if (this.getAttribute('role') !== 'option') return new DOMRect(0, 0, 120, 240)
        const index = Number(this.dataset.optionIndex)
        return new DOMRect(0, 0, 120, index >= 20 && index < 24 ? 60 : 72)
      })
    let rowGapReads = 0
    const origGetComputedStyle = globalThis.getComputedStyle.bind(globalThis)
    vi.stubGlobal('getComputedStyle', (el: Element) => {
      const style = origGetComputedStyle(el)
      if (!(el instanceof HTMLElement) || !el.classList.contains('grid')) return style
      return new Proxy(style, {
        get(target, prop) {
          if (prop === 'rowGap') {
            rowGapReads += 1
            return '12px'
          }
          const value = Reflect.get(target, prop, target)
          return typeof value === 'function' ? value.bind(target) : value
        }
      })
    })
    try {
      const { container, rerender } = render(
        <FileManager
          files={makeLayer('a:')}
          viewMode="grid"
          gridColumns={4}
          sortField="none"
          showHidden
        />
      )
      const host = container.querySelector('[role="listbox"]') as HTMLElement
      for (const top of [240, 480, 0, 480]) {
        host.scrollTop = top
        fireEvent.scroll(host)
        await new Promise((resolve) => setTimeout(resolve, 20))
      }
      expect(rowGapReads).toBeGreaterThan(0)
      const spacer = host.firstElementChild as HTMLElement
      const totalHeight = parseInt(spacer.style.height, 10)
      expect(totalHeight).toBe(11 * 84 + 72)

      host.scrollTop = 0
      fireEvent.scroll(host)
      await new Promise((resolve) => setTimeout(resolve, 20))
      rowGapReads = 0
      host.scrollTop = 120
      fireEvent.scroll(host)
      await waitFor(() => {
        expect(rowGapReads).toBeGreaterThan(0)
      })
      expect(rowGapReads).toBe(1)
      expect(parseInt(spacer.style.height, 10)).toBe(totalHeight)

      await rerender(
        <FileManager
          files={makeLayer('b:')}
          viewMode="grid"
          gridColumns={5}
          sortField="none"
          showHidden
        />
      )
      host.scrollTop = 800
      fireEvent.scroll(host)
      await waitFor(() => {
        const first = Number(
          host.querySelector('[data-option-index]')?.getAttribute('data-option-index')
        )
        expect(first % 5).toBe(0)
      })
      const opts = Array.from(host.querySelectorAll<HTMLElement>('[data-option-index]'))
      const start = Number(opts[0].dataset.optionIndex)
      expect(opts.length).toBeGreaterThan(5)
      opts.forEach((node, i) => {
        expect(Number(node.dataset.optionIndex)).toBe(start + i)
        expect(node.textContent).toContain('Item ' + String(start + i).padStart(3, '0'))
      })
    } finally {
      vi.unstubAllGlobals()
      rectSpy.mockRestore()
      scrollHeightSpy.mockRestore()
      clientHeightSpy.mockRestore()
    }
  })

  it('breadcrumb shows all segments for deep path', () => {
    const deepFiles: FileItem[] = [
      {
        key: 'a',
        name: 'a',
        type: 'folder',
        children: [
          {
            key: 'b',
            name: 'b',
            type: 'folder',
            children: [{ key: 'c', name: 'c.txt', type: 'file' }]
          }
        ]
      }
    ]
    const { getByText } = render(<FileManager files={deepFiles} currentPath={['a', 'b']} />)
    expect(getByText('Root')).toBeTruthy()
    expect(getByText('a')).toBeTruthy()
    expect(getByText('b')).toBeTruthy()
  })
  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(<FileManager />)
      await expectNoA11yViolationsIsolated(container)
    })
  })
})
