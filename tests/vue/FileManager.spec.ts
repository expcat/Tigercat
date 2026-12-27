import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent, waitFor } from '@testing-library/vue'
import { defineComponent, h, nextTick, ref } from 'vue'
import { FileManager } from '@expcat/tigercat-vue/FileManager'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import type { FileItem } from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolationsIsolated } from '../utils'
import { MockResizeObserver } from '../utils/mock-observers'

const files: FileItem[] = [
  {
    key: 'src',
    name: 'src',
    type: 'folder',
    children: [{ key: 'index', name: 'index.ts', type: 'file', size: 1024 }]
  },
  { key: 'readme', name: 'README.md', type: 'file', size: 2048, modified: '2024-01-01' },
  { key: 'env', name: '.env', type: 'file', size: 64 }
]

describe('FileManager (Vue)', () => {
  it('renders file list', () => {
    const { getByText } = render(FileManager, {
      props: { files, showHidden: true }
    })
    expect(getByText('src')).toBeTruthy()
    expect(getByText('README.md')).toBeTruthy()
  })

  it('hides hidden files by default', () => {
    const { queryByText } = render(FileManager, {
      props: { files }
    })
    expect(queryByText('.env')).toBeNull()
  })

  it('shows hidden files when showHidden', () => {
    const { getByText } = render(FileManager, {
      props: { files, showHidden: true }
    })
    expect(getByText('.env')).toBeTruthy()
  })

  it('shows breadcrumb with Root', () => {
    const { getByText } = render(FileManager, {
      props: { files }
    })
    expect(getByText('Root')).toBeTruthy()
  })

  it('shows breadcrumb path segments', () => {
    const { getByText } = render(FileManager, {
      props: { files, currentPath: ['src'] }
    })
    expect(getByText('Root')).toBeTruthy()
    expect(getByText('src')).toBeTruthy()
  })

  it('navigates into folder on breadcrumb click', async () => {
    const wrapper = render(FileManager, {
      props: { files, currentPath: ['src'] }
    })
    await fireEvent.click(wrapper.getByText('Root'))
    expect(wrapper.emitted('update:currentPath')?.[0]).toEqual([[]])
  })

  it('navigates into folder on double-click', async () => {
    const wrapper = render(FileManager, {
      props: { files, showHidden: true }
    })
    await fireEvent.dblClick(wrapper.getByText('src'))
    expect(wrapper.emitted('update:currentPath')?.[0]).toEqual([['src']])
  })

  it('emits select on click', async () => {
    const wrapper = render(FileManager, {
      props: { files }
    })
    await fireEvent.click(wrapper.getByText('README.md'))
    expect(wrapper.emitted('select')?.[0]).toBeTruthy()
  })

  it('selects README.md without selectedKeys (uncontrolled)', async () => {
    const wrapper = render(FileManager, {
      props: { files }
    })
    await fireEvent.click(wrapper.getByText('README.md'))
    expect(wrapper.getByText('README.md').closest('[role="option"]')).toHaveAttribute(
      'aria-selected',
      'true'
    )
    expect(wrapper.emitted('update:selectedKeys')?.[0]?.[0]).toEqual(['readme'])
  })

  it('seeds selection from defaultSelectedKeys', () => {
    const { getByText } = render(FileManager, {
      props: { files, defaultSelectedKeys: ['readme'] }
    })
    expect(getByText('README.md').closest('[role="option"]')).toHaveAttribute(
      'aria-selected',
      'true'
    )
  })

  it('keeps explicit selectedKeys=[] controlled empty after click', async () => {
    const wrapper = render(FileManager, {
      props: { files, selectedKeys: [] }
    })
    await fireEvent.click(wrapper.getByText('README.md'))
    expect(wrapper.emitted('update:selectedKeys')?.[0]?.[0]).toEqual(['readme'])
    expect(wrapper.getByText('README.md').closest('[role="option"]')).toHaveAttribute(
      'aria-selected',
      'false'
    )
  })

  it('shows empty text when folder is empty', () => {
    const { getByText } = render(FileManager, {
      props: { files: [], emptyText: 'Nothing here' }
    })
    expect(getByText('Nothing here')).toBeTruthy()
  })

  it('observes content inserted after an empty state and cleans it up', async () => {
    MockResizeObserver.reset()
    vi.stubGlobal('ResizeObserver', MockResizeObserver)
    try {
      const { getByRole, rerender } = render(FileManager, { props: { files: [] } })
      expect(MockResizeObserver.instances).toHaveLength(0)
      await rerender({ files })
      const content = getByRole('listbox')
      await waitFor(() => expect(MockResizeObserver.instances).toHaveLength(1))
      const observer = MockResizeObserver.instances[0]!
      expect(observer.observe).toHaveBeenCalledWith(content)
      await rerender({ files: [] })
      expect(observer.disconnect).toHaveBeenCalledTimes(1)
    } finally {
      vi.unstubAllGlobals()
      MockResizeObserver.reset()
    }
  })

  it('announces the current result count after loading completes', async () => {
    const { getByRole, getByText, container, rerender } = render(FileManager, {
      props: { files: [], loading: true }
    })
    expect(container.querySelector('[role="status"]')).toBeNull()
    expect(getByText('Loading...')).toBeTruthy()
    const status = document.querySelector('[data-tiger-live-region="polite"]')!
    await waitFor(() => expect(status).toHaveTextContent('Loading... 0 items'))
    await rerender({ files, loading: false })
    expect(getByRole('listbox')).not.toHaveAttribute('aria-disabled')
    await waitFor(() => expect(status).toHaveTextContent(/^2 items$/))
  })

  it('renders search input when searchable', () => {
    const { container } = render(FileManager, {
      props: { files, searchable: true }
    })
    expect(container.querySelector('input[type="text"]')).toBeTruthy()
  })

  it('filters files by search', async () => {
    const wrapper = render(FileManager, {
      props: { files, searchable: true, showHidden: true }
    })
    const input = wrapper.container.querySelector('input')!
    await fireEvent.update(input, 'README')
    expect(wrapper.queryByText('src')).toBeNull()
    expect(wrapper.getByText('README.md')).toBeTruthy()
  })

  it('names the breadcrumb from locale, not a hardcoded English string', () => {
    const { getByRole } = render({
      setup: () => () => h(ConfigProvider, { locale: zhCN }, () => h(FileManager, { files }))
    })
    expect(getByRole('navigation').getAttribute('aria-label')).toBe(zhCN.fileManager?.pathAriaLabel)
    expect(getByRole('navigation').getAttribute('aria-label')).not.toBe('File path')
  })

  it('has listbox role on content area', () => {
    const { getByRole } = render(FileManager, {
      props: { files }
    })
    expect(getByRole('listbox')).toBeTruthy()
  })

  it('applies custom className', () => {
    const { container } = render(FileManager, {
      props: { files, className: 'my-fm' }
    })
    expect(container.firstElementChild?.className).toContain('my-fm')
  })

  it('shows current path files', () => {
    const { getByText, queryByText } = render(FileManager, {
      props: { files, currentPath: ['src'] }
    })
    expect(getByText('index.ts')).toBeTruthy()
    expect(queryByText('README.md')).toBeNull()
  })

  // --- Edge cases ---
  it('shows default empty text for empty folder', () => {
    const { getByText } = render(FileManager, {
      props: { files: [] }
    })
    expect(getByText('Empty folder')).toBeTruthy()
  })

  it('keeps a caller Empty folder label under zh-CN', () => {
    const { getByText, queryByText } = render(
      defineComponent({
        setup() {
          return () =>
            h(ConfigProvider, { locale: zhCN }, () =>
              h(FileManager, {
                files: [],
                locale: { fileManager: { emptyText: 'Empty folder' } }
              })
            )
        }
      })
    )
    expect(getByText('Empty folder')).toBeTruthy()
    expect(queryByText('暂无数据')).toBeNull()
  })

  it('navigates to invalid path gracefully (empty result)', () => {
    const { getByText } = render(FileManager, {
      props: { files, currentPath: ['nonexistent'], emptyText: 'Nothing' }
    })
    expect(getByText('Nothing')).toBeTruthy()
  })

  it('does not emit select for disabled item', async () => {
    const disabledFiles: FileItem[] = [
      { key: 'locked', name: 'locked.txt', type: 'file', disabled: true }
    ]
    const wrapper = render(FileManager, {
      props: { files: disabledFiles }
    })
    await fireEvent.click(wrapper.getByText('locked.txt'))
    expect(wrapper.emitted('select')).toBeUndefined()
  })

  it('supports multi-select', async () => {
    const wrapper = render(FileManager, {
      props: { files, multiple: true, showHidden: true }
    })
    await fireEvent.click(wrapper.getByText('README.md'))
    const firstEmit = wrapper.emitted('update:selectedKeys')?.[0]?.[0] as string[]
    expect(firstEmit).toContain('readme')
  })

  it('supports roving keyboard selection and folder open', async () => {
    const wrapper = render(FileManager, {
      props: { files, showHidden: true, multiple: true, draggable: true }
    })

    let options = wrapper.getAllByRole('option')
    expect(options[0]).toHaveAttribute('tabindex', '0')
    expect(options[1]).toHaveAttribute('tabindex', '-1')

    await fireEvent.keyDown(options[0], { key: 'ArrowDown' })
    options = wrapper.getAllByRole('option')
    expect(options[0]).toHaveAttribute('tabindex', '-1')
    expect(options[1]).toHaveAttribute('tabindex', '0')

    await fireEvent.keyDown(options[1], { key: ' ' })
    expect(wrapper.emitted('update:selectedKeys')?.[0]?.[0]).toEqual(['env'])

    const folderOption = wrapper.getByText('src').closest('[role="option"]') as HTMLElement
    await fireEvent.keyDown(folderOption, { key: 'Enter' })
    expect(wrapper.emitted('select')?.[1]?.[0]).toEqual(files[0])
    expect(wrapper.emitted('update:currentPath')?.[0]).toEqual([['src']])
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
    const { getByText } = render(FileManager, {
      props: { files: deepFiles, currentPath: ['a', 'b'] }
    })
    expect(getByText('c.txt')).toBeTruthy()
  })

  it('enters numeric key folders from controlled currentPath with mixed segments', () => {
    const numericTree: FileItem[] = [
      {
        key: 'dir',
        name: 'dir',
        type: 'folder',
        children: [
          {
            key: 2,
            name: 'two-number',
            type: 'folder',
            children: [{ key: 'num-file', name: 'numeric-key.txt', type: 'file' }]
          },
          {
            key: '2',
            name: 'two-string',
            type: 'folder',
            children: [{ key: 'str-file', name: 'string-key.txt', type: 'file' }]
          }
        ]
      }
    ]
    const { getByText, queryByText } = render(FileManager, {
      props: { files: numericTree, currentPath: ['dir', 2] }
    })
    expect(getByText('numeric-key.txt')).toBeTruthy()
    expect(queryByText('string-key.txt')).toBeNull()
  })

  it('enters numeric key folders from defaultCurrentPath and navigates from there', async () => {
    const numericTree: FileItem[] = [
      {
        key: 2,
        name: 'two-number',
        type: 'folder',
        children: [{ key: 'num-file', name: 'default-numeric.txt', type: 'file' }]
      },
      {
        key: '2',
        name: 'two-string',
        type: 'folder',
        children: [{ key: 'str-file', name: 'default-string.txt', type: 'file' }]
      }
    ]
    const { getByText, queryByText } = render(FileManager, {
      props: { files: numericTree, defaultCurrentPath: [2] }
    })
    expect(getByText('default-numeric.txt')).toBeTruthy()
    expect(queryByText('default-string.txt')).toBeNull()

    await fireEvent.click(getByText('Root'))
    expect(getByText('two-number')).toBeTruthy()
    expect(getByText('two-string')).toBeTruthy()
  })

  it('enters a folder without a parent path handler', async () => {
    const { getByText, queryByText } = render(FileManager, { props: { files } })
    await fireEvent.dblClick(getByText('src'))
    expect(getByText('index.ts')).toBeTruthy()
    expect(queryByText('README.md')).toBeNull()
  })

  it('clears an uncontrolled search back to the full folder', async () => {
    const { getByText, queryByText, getByRole } = render(FileManager, {
      props: { files, searchable: true, showHidden: true }
    })
    const input = getByRole('textbox')
    await fireEvent.update(input, 'README')
    expect(queryByText('src')).toBeNull()
    await fireEvent.update(input, '')
    expect(getByText('src')).toBeTruthy()
  })

  it('lets a controlled empty search query win over the previous filter', async () => {
    const Harness = defineComponent({
      setup() {
        const text = ref('README')
        return () =>
          h(FileManager, {
            files,
            searchable: true,
            showHidden: true,
            searchText: text.value,
            'onUpdate:searchText': (value: string) => {
              text.value = value
            }
          })
      }
    })
    const { getByText, queryByText, getByRole } = render(Harness)
    expect(queryByText('src')).toBeNull()
    await fireEvent.update(getByRole('textbox'), '')
    expect(getByText('src')).toBeTruthy()
  })

  it('opens the second same-name folder by key', async () => {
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
    const { getAllByText, getByText } = render(FileManager, { props: { files: dupes } })
    await fireEvent.dblClick(getAllByText('src')[1]!)
    expect(getByText('second.ts')).toBeTruthy()
  })

  it('resets roving tabindex after entering a one-item folder', async () => {
    const { getAllByRole, getByText } = render(FileManager, {
      props: { files, showHidden: true }
    })
    const options = getAllByRole('option')
    await fireEvent.keyDown(options[options.length - 1]!, { key: 'End' })
    const folder = getByText('src').closest('[role="option"]') as HTMLElement
    await fireEvent.keyDown(folder, { key: 'Enter' })
    const next = getAllByRole('option')
    expect(next).toHaveLength(1)
    expect(next[0]).toHaveAttribute('tabindex', '0')
    expect(next[0]).toHaveTextContent('index.ts')
  })

  it('forwards style onto the root', () => {
    const { container } = render(FileManager, {
      props: { files },
      attrs: { style: { height: '200px' } }
    })
    expect(container.firstElementChild).toHaveStyle({ height: '200px' })
  })

  it('uses a min-height floor so a parent or class height can replace 20rem', () => {
    const empty = render(FileManager, { props: {} })
    const emptyRoot = empty.container.firstElementChild as HTMLElement
    expect(emptyRoot.style.height).not.toBe('20rem')
    expect(emptyRoot.style.minHeight).toBe('20rem')

    const sized = render(FileManager, {
      props: { files },
      attrs: { class: 'h-96' }
    })
    const sizedRoot = sized.container.firstElementChild as HTMLElement
    expect(sizedRoot.className).toContain('h-96')
    expect(sizedRoot.style.height).not.toBe('20rem')
    expect(sizedRoot.style.minHeight).toBe('')
  })

  it('reorders the current folder on drop and keeps sibling folders', async () => {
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
    const wrapper = render(FileManager, {
      props: { files: tree, currentPath: ['src'], draggable: true }
    })
    const source = wrapper.getByText('c.ts').closest('[role="option"]')!
    const target = wrapper.getByText('a.ts').closest('[role="option"]')!
    expect(source).not.toHaveAttribute('draggable', 'true')
    expect(source.getAttribute('data-drag-container')).not.toBe('files')
    const original = document.elementFromPoint.bind(document)
    document.elementFromPoint = () => target
    await fireEvent.pointerDown(source, { clientX: 0, clientY: 0, button: 0, pointerId: 1 })
    await fireEvent.pointerMove(document, { clientX: 24, clientY: 0, pointerId: 1 })
    await fireEvent.pointerUp(document, { clientX: 24, clientY: 0, pointerId: 1 })
    document.elementFromPoint = original
    const next = wrapper.emitted('update:files')?.[0]?.[0] as FileItem[]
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
    const spy = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
      this: HTMLElement
    ) {
      return this.getAttribute('role') === 'listbox' ? 240 : 0
    })
    try {
      const wrapper = render(FileManager, {
        props: {
          files: items,
          searchText: 'doc',
          sortField: 'name',
          sortOrder: 'desc',
          draggable: true,
          style: 'height: 240px'
        }
      })
      await nextTick()
      const container = wrapper.container
      const host = container.querySelector('[role="listbox"]') as HTMLElement
      host.scrollTop = 600
      await fireEvent.scroll(host)
      const opts = Array.from(container.querySelectorAll('[role="option"]')) as HTMLElement[]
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

      await fireEvent.focus(opts[0])
      await fireEvent.keyDown(opts[0], { key: 'ArrowDown' })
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
      await fireEvent.pointerDown(source, { clientX: 0, clientY: 0, button: 0, pointerId: 1 })
      await fireEvent.pointerMove(document, { clientX: 24, clientY: 0, pointerId: 1 })
      await fireEvent.pointerUp(document, { clientX: 24, clientY: 0, pointerId: 1 })
      document.elementFromPoint = original
      const reorderEvents = wrapper.emitted('reorder')!
      expect(reorderEvents).toHaveLength(1)
      const sourceFrom = items.findIndex((item) => item.key === processed[fromIndex].key)
      const sourceTo = items.findIndex((item) => item.key === processed[toIndex].key)
      expect(reorderEvents[0].slice(1)).toEqual([sourceFrom, sourceTo])
      const itemsArg = reorderEvents[0][0] as FileItem[]
      expect(itemsArg).toHaveLength(items.length)
      expect(itemsArg[sourceTo]?.key).toBe(processed[fromIndex].key)
      const expectedKeys = items.map((item) => item.key)
      const [moved] = expectedKeys.splice(sourceFrom, 1)
      expectedKeys.splice(sourceTo, 0, moved)
      expect(itemsArg.map((item) => item.key)).toEqual(expectedKeys)
      expect(
        (wrapper.emitted('update:files')![0][0] as FileItem[]).map((item) => item.key)
      ).toEqual(expectedKeys)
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
    async ({ searchText, sortField, sortOrder, fromKey, toKey }) => {
      const layer: FileItem[] = [
        { key: 'k0', name: 'notes.md', type: 'file' },
        { key: 'k1', name: 'doc-d.txt', type: 'file' },
        { key: 'k2', name: 'doc-b.txt', type: 'file' },
        { key: 'k3', name: 'readme.md', type: 'file' },
        { key: 'k4', name: 'doc-a.txt', type: 'file' },
        { key: 'k5', name: 'doc-c.txt', type: 'file' }
      ]
      const wrapper = render(FileManager, {
        props: { files: layer, searchText, sortField, sortOrder, draggable: true }
      })
      const nameOf = (key: string) => layer.find((item) => item.key === key)!.name
      const sourceOpt = wrapper.getByText(nameOf(fromKey)).closest('[role="option"]') as HTMLElement
      const targetOpt = wrapper.getByText(nameOf(toKey)).closest('[role="option"]') as HTMLElement
      const original = document.elementFromPoint.bind(document)
      document.elementFromPoint = () => targetOpt
      try {
        await fireEvent.pointerDown(sourceOpt, { clientX: 0, clientY: 0, button: 0, pointerId: 1 })
        await fireEvent.pointerMove(document, { clientX: 24, clientY: 0, pointerId: 1 })
        await fireEvent.pointerUp(document, { clientX: 24, clientY: 0, pointerId: 1 })
      } finally {
        document.elementFromPoint = original
      }

      const sourceFrom = layer.findIndex((item) => item.key === fromKey)
      const sourceTo = layer.findIndex((item) => item.key === toKey)
      const expectedKeys = layer.map((item) => item.key)
      const [movedKey] = expectedKeys.splice(sourceFrom, 1)
      expectedKeys.splice(sourceTo, 0, movedKey)

      const events = wrapper.emitted('reorder')!
      expect(events).toHaveLength(1)
      const itemsArg = events[0][0] as FileItem[]
      expect(events[0].slice(1)).toEqual([sourceFrom, sourceTo])
      expect(itemsArg.map((item) => item.key)).toEqual(expectedKeys)
      expect(itemsArg[sourceTo]?.key).toBe(fromKey)
      const nextTree = wrapper.emitted('update:files')?.[0]?.[0] as FileItem[]
      expect(nextTree.map((item) => item.key)).toEqual(expectedKeys)
    }
  )

  it('uses folder source indices under nested currentPath and ignores disabled or cross-container drops', async () => {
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
    const wrapper = render(FileManager, {
      props: {
        files: tree,
        currentPath: ['parent', 'child'],
        searchText: 'doc',
        sortField: 'name',
        sortOrder: 'asc',
        draggable: true
      }
    })
    const option = (name: string) =>
      wrapper.getByText(name).closest('[role="option"]') as HTMLElement
    const original = document.elementFromPoint.bind(document)
    const dragBetween = async (source: HTMLElement, target: HTMLElement | null) => {
      document.elementFromPoint = () => target
      try {
        await fireEvent.pointerDown(source, { clientX: 0, clientY: 0, button: 0, pointerId: 1 })
        await fireEvent.pointerMove(document, { clientX: 24, clientY: 0, pointerId: 1 })
        await fireEvent.pointerUp(document, { clientX: 24, clientY: 0, pointerId: 1 })
      } finally {
        document.elementFromPoint = original
      }
    }

    await dragBetween(option('doc-e.txt'), option('doc-b.txt'))
    const events = wrapper.emitted('reorder')!
    expect(events).toHaveLength(1)
    const itemsArg = events[0][0] as FileItem[]
    expect(events[0].slice(1)).toEqual([4, 3])
    expect(itemsArg.map((item) => item.key)).toEqual(['n3', 'n0', 'n1', 'n4', 'n2'])
    expect(itemsArg[3]?.key).toBe('n4')
    const next = wrapper.emitted('update:files')?.[0]?.[0] as FileItem[]
    expect(next[0]?.children?.[0]?.children?.map((item) => item.key)).toEqual([
      'n3',
      'n0',
      'n1',
      'n4',
      'n2'
    ])
    expect(next[0]?.children?.[1]?.key).toBe('sibling')

    const other = render(FileManager, {
      props: { files: [{ key: 'other', name: 'other.txt', type: 'file' }], draggable: true }
    })
    const otherOpt = other.getByText('other.txt').closest('[role="option"]') as HTMLElement
    await dragBetween(option('doc-b.txt'), option('doc-a.txt'))
    await dragBetween(option('doc-b.txt'), otherOpt)
    other.unmount()
    expect(wrapper.emitted('reorder')).toHaveLength(1)
    expect(wrapper.emitted('update:files')).toHaveLength(1)
  })

  it('lays out grid items with a public column count', () => {
    const { getByRole } = render(FileManager, {
      props: { files, viewMode: 'grid', gridColumns: 2 }
    })
    expect(getByRole('listbox')).toHaveStyle({ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' })
  })

  it('reads grid row gap once per measurement batch and keeps item rows valid after invalidation', async () => {
    const makeLayer = (prefix: string): FileItem[] =>
      Array.from({ length: 48 }, (_, i) => ({
        key: prefix + i,
        name: 'Item ' + String(i).padStart(3, '0'),
        type: 'file'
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
      const wrapper = render(FileManager, {
        props: {
          files: makeLayer('a:'),
          viewMode: 'grid',
          gridColumns: 4,
          sortField: 'none',
          showHidden: true
        }
      })
      await nextTick()
      const host = wrapper.container.querySelector('[role="listbox"]') as HTMLElement
      for (const top of [240, 480, 0, 480]) {
        host.scrollTop = top
        await fireEvent.scroll(host)
        await nextTick()
        await new Promise((resolve) => setTimeout(resolve, 20))
        await nextTick()
      }
      expect(rowGapReads).toBeGreaterThan(0)
      const spacer = host.firstElementChild as HTMLElement
      const totalHeight = parseInt(spacer.style.height, 10)
      expect(totalHeight).toBe(11 * 84 + 72)
      host.scrollTop = 0
      await fireEvent.scroll(host)
      await nextTick()
      await new Promise((resolve) => setTimeout(resolve, 20))
      await nextTick()
      rowGapReads = 0
      host.scrollTop = 120
      await fireEvent.scroll(host)
      await nextTick()
      expect(rowGapReads).toBe(1)
      expect(parseInt(spacer.style.height, 10)).toBe(totalHeight)

      await wrapper.rerender({
        files: makeLayer('b:'),
        viewMode: 'grid',
        gridColumns: 5,
        sortField: 'none',
        showHidden: true
      })
      await nextTick()
      host.scrollTop = 240
      await fireEvent.scroll(host)
      await nextTick()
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
    const { getByText } = render(FileManager, {
      props: { files: deepFiles, currentPath: ['a', 'b'] }
    })
    expect(getByText('Root')).toBeTruthy()
    expect(getByText('a')).toBeTruthy()
    expect(getByText('b')).toBeTruthy()
  })
  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(FileManager)
      await expectNoA11yViolationsIsolated(container)
    })
  })
})
