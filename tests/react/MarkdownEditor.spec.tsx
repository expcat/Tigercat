/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { act, render, fireEvent } from '@testing-library/react'
import React, { Suspense, startTransition, useState } from 'react'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { MarkdownEditor } from '@expcat/tigercat-react/MarkdownEditor'
import { zhCN } from '../../packages/core/src/utils/i18n/locales/zh-CN'
import { expectNoA11yViolationsIsolated } from '../utils/react'

function renderEditor(props: Record<string, unknown> = {}) {
  return render(<MarkdownEditor value="# Hello" {...props} />)
}

describe('MarkdownEditor', () => {
  describe('Rendering', () => {
    it('renders textarea and preview by default', () => {
      const { container } = renderEditor()
      expect(container.querySelector('textarea')).toBeTruthy()
      expect(container.querySelector('[aria-label="Markdown preview"]')).toBeTruthy()
    })

    it('renders toolbar buttons', () => {
      const { container } = renderEditor()
      expect(
        container.querySelectorAll('[aria-label="Markdown formatting"] button').length
      ).toBeGreaterThan(0)
    })

    it('renders custom toolbar', () => {
      const { container } = renderEditor({ toolbar: [{ name: 'bold', label: 'Bold' }] })
      expect(container.querySelectorAll('[aria-label="Markdown formatting"] button')).toHaveLength(
        1
      )
    })

    it('hides formatting toolbar when toolbar is false', () => {
      const { container } = renderEditor({ toolbar: false })
      expect(container.querySelector('[aria-label="Markdown formatting"]')).toBeNull()
    })
  })

  describe('Modes', () => {
    it('sets data-mode attribute', () => {
      const { container } = renderEditor({ mode: 'preview' })
      expect(container.firstElementChild?.getAttribute('data-mode')).toBe('preview')
    })

    it('renders only preview in preview mode', () => {
      const { container } = renderEditor({ mode: 'preview' })
      expect(container.querySelector('textarea')).toBeNull()
      expect(container.querySelector('[aria-label="Markdown preview"]')).toBeTruthy()
    })

    it('renders only textarea in edit mode', () => {
      const { container } = renderEditor({ mode: 'edit' })
      expect(container.querySelector('textarea')).toBeTruthy()
      expect(container.querySelector('[aria-label="Markdown preview"]')).toBeNull()
    })

    it('calls onModeChange when mode button is clicked', () => {
      const onModeChange = vi.fn()
      const { getByRole } = renderEditor({ defaultMode: 'edit', onModeChange })
      fireEvent.click(getByRole('button', { name: 'Preview' }))
      expect(onModeChange).toHaveBeenCalledWith('preview')
    })
  })

  describe('Preview', () => {
    it('renders markdown as html', () => {
      const { container } = renderEditor({ value: '## Title\n\n**Bold**' })
      const preview = container.querySelector('[aria-label="Markdown preview"]') as HTMLElement
      expect(preview.innerHTML).toContain('<h2>Title</h2>')
      expect(preview.innerHTML).toContain('<strong>Bold</strong>')
    })

    it('uses custom renderer', () => {
      const { container } = renderEditor({ renderer: { render: () => '<p>custom</p>' } })
      expect(container.querySelector('[aria-label="Markdown preview"]')?.innerHTML).toContain(
        'custom'
      )
    })

    it('shows placeholder in empty preview', () => {
      const { container } = renderEditor({ value: '', placeholder: 'Write markdown...' })
      expect(container.querySelector('[aria-label="Markdown preview"]')?.textContent).toBe(
        'Write markdown...'
      )
    })

    it('escapes html in empty-preview placeholder', () => {
      const payload = '<img src=x onerror="alert(1)">'
      const { container } = renderEditor({ value: '', placeholder: payload })
      const preview = container.querySelector('[aria-label="Markdown preview"]') as HTMLElement
      expect(preview.querySelector('img')).toBeNull()
      expect(preview.innerHTML).not.toContain('<img')
      expect(preview.textContent).toBe(payload)
    })
  })

  describe('Events', () => {
    it('calls onChange on textarea input', () => {
      const onChange = vi.fn()
      const { container } = renderEditor({ value: undefined, defaultValue: 'hello', onChange })
      const textarea = container.querySelector('textarea')!
      fireEvent.change(textarea, { target: { value: 'hello world' } })
      expect(onChange).toHaveBeenCalledWith('hello world')
    })

    it('applies toolbar action to selection', () => {
      const onChange = vi.fn()
      const { container, getByRole } = renderEditor({
        value: undefined,
        defaultValue: 'hello',
        onChange
      })
      const textarea = container.querySelector('textarea') as HTMLTextAreaElement
      textarea.selectionStart = 0
      textarea.selectionEnd = 5
      fireEvent.click(getByRole('button', { name: 'Bold (Ctrl+B)' }))
      expect(onChange).toHaveBeenCalledWith('**hello**')
    })

    it('handles keyboard shortcuts', () => {
      const onChange = vi.fn()
      const { container } = renderEditor({ value: undefined, defaultValue: 'hello', onChange })
      const textarea = container.querySelector('textarea') as HTMLTextAreaElement
      textarea.selectionStart = 0
      textarea.selectionEnd = 5
      fireEvent.keyDown(textarea, { key: 'b', ctrlKey: true })
      expect(onChange).toHaveBeenCalledWith('**hello**')
    })

    it('matches Cmd+B as bold', () => {
      const onChange = vi.fn()
      const { container } = renderEditor({ value: undefined, defaultValue: 'hello', onChange })
      const textarea = container.querySelector('textarea') as HTMLTextAreaElement
      textarea.selectionStart = 0
      textarea.selectionEnd = 5
      fireEvent.keyDown(textarea, { key: 'b', metaKey: true })
      expect(onChange).toHaveBeenCalledWith('**hello**')
    })

    it('inserts spaces for tab', () => {
      const onChange = vi.fn()
      const { container } = renderEditor({ value: undefined, defaultValue: 'a', onChange })
      const textarea = container.querySelector('textarea') as HTMLTextAreaElement
      textarea.selectionStart = 1
      textarea.selectionEnd = 1
      fireEvent.keyDown(textarea, { key: 'Tab' })
      expect(onChange).toHaveBeenCalledWith('a  ')
    })

    it('does not emit on Tab when readOnly', () => {
      const onChange = vi.fn()
      const { container } = renderEditor({
        value: undefined,
        defaultValue: 'hello',
        readOnly: true,
        onChange
      })
      const textarea = container.querySelector('textarea')!
      fireEvent.keyDown(textarea, { key: 'Tab' })
      expect(onChange).not.toHaveBeenCalled()
    })

    it('hides formatting toolbar in preview mode', () => {
      const onChange = vi.fn()
      const { queryByRole } = renderEditor({
        mode: 'preview',
        onChange
      })
      expect(queryByRole('button', { name: 'Bold (Ctrl+B)' })).toBeNull()
      expect(onChange).not.toHaveBeenCalled()
    })
  })

  describe('States', () => {
    it('applies height', () => {
      const { container } = renderEditor({ height: 420 })
      expect((container.firstElementChild as HTMLElement).style.height).toBe('420px')
    })

    it('disables textarea and formatting buttons', () => {
      const { container } = renderEditor({ disabled: true })
      expect((container.querySelector('textarea') as HTMLTextAreaElement).disabled).toBe(true)
      expect(
        (container.querySelector('[aria-label="Markdown formatting"] button') as HTMLButtonElement)
          .disabled
      ).toBe(true)
    })

    it('sets textarea readonly', () => {
      const { container } = renderEditor({ readOnly: true })
      expect((container.querySelector('textarea') as HTMLTextAreaElement).readOnly).toBe(true)
    })

    it('applies custom className', () => {
      const { container } = renderEditor({ className: 'custom-editor' })
      expect(container.firstElementChild?.className).toContain('custom-editor')
    })
  })

  describe('Edge Cases and Boundary', () => {
    it('handles empty uncontrolled content without renderer output', () => {
      const { container } = renderEditor({ value: undefined, defaultValue: '', placeholder: '' })

      expect((container.querySelector('textarea') as HTMLTextAreaElement).value).toBe('')
      expect(container.querySelector('[aria-label="Markdown preview"]')?.textContent).toBe('')
    })
  })

  describe('narrow split and input', () => {
    async function withNarrowViewport<T>(run: () => Promise<T>): Promise<T> {
      const previous = globalThis.matchMedia
      const stub = (query: string) =>
        ({
          matches: query.includes('767px'),
          media: query,
          onchange: null,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          addListener: () => undefined,
          removeListener: () => undefined,
          dispatchEvent: () => false
        }) as MediaQueryList
      globalThis.matchMedia = stub
      try {
        return await run()
      } finally {
        globalThis.matchMedia = previous
      }
    }

    it('switches edit and preview panes when the mode switch is off', async () => {
      await withNarrowViewport(async () => {
        const { getByRole, container } = renderEditor({
          mode: 'split',
          showModeSwitch: false,
          toolbar: false,
          value: '# Hello'
        })
        expect(getByRole('button', { name: 'Edit' })).toBeTruthy()
        expect(getByRole('button', { name: 'Preview' })).toBeTruthy()
        expect(container.querySelector('textarea')).toBeTruthy()
        fireEvent.click(getByRole('button', { name: 'Preview' }))
        expect(container.querySelector('[aria-label="Markdown preview"]')).toBeTruthy()
        expect(container.querySelector('textarea')).toBeNull()
      })
    })

    it('skips rendering while preview is hidden and shows latest sanitized html on reopen', async () => {
      vi.useFakeTimers()
      try {
        await withNarrowViewport(async () => {
          const renderMarkdown = vi.fn((md: string) => `<p>${md}</p><script>evil()</script>`)
          const { container, rerender, getByRole } = render(
            <MarkdownEditor
              value="# Initial"
              mode="edit"
              showModeSwitch={false}
              renderer={{ render: renderMarkdown }}
            />
          )
          expect(renderMarkdown).not.toHaveBeenCalled()
          expect(container.querySelector('[aria-label="Markdown preview"]')).toBeNull()

          rerender(
            <MarkdownEditor
              value="# Draft <img src=x onerror=alert(1)>"
              mode="edit"
              showModeSwitch={false}
              renderer={{ render: renderMarkdown }}
            />
          )
          act(() => {
            vi.advanceTimersByTime(500)
          })
          expect(renderMarkdown).not.toHaveBeenCalled()

          rerender(
            <MarkdownEditor
              value="# Draft <img src=x onerror=alert(1)>"
              mode="split"
              showModeSwitch={false}
              renderer={{ render: renderMarkdown }}
            />
          )
          act(() => {
            vi.advanceTimersByTime(500)
          })
          expect(renderMarkdown).not.toHaveBeenCalled()

          fireEvent.click(getByRole('button', { name: 'Preview' }))
          const preview = container.querySelector('[aria-label="Markdown preview"]') as HTMLElement
          expect(renderMarkdown).toHaveBeenCalledTimes(1)
          expect(renderMarkdown).toHaveBeenLastCalledWith('# Draft <img src=x onerror=alert(1)>')
          expect(preview.innerHTML).toContain('<p># Draft ')
          expect(preview.querySelector('script')).toBeNull()
          expect(preview.innerHTML).not.toContain('onerror')

          rerender(
            <MarkdownEditor value="# First" mode="preview" renderer={{ render: renderMarkdown }} />
          )
          renderMarkdown.mockClear()
          rerender(
            <MarkdownEditor value="# Second" mode="preview" renderer={{ render: renderMarkdown }} />
          )
          act(() => {
            vi.advanceTimersByTime(199)
          })
          expect(renderMarkdown).not.toHaveBeenCalled()
          act(() => {
            vi.advanceTimersByTime(1)
          })
          expect(renderMarkdown).toHaveBeenCalledTimes(1)
          expect(preview.innerHTML).toContain('# Second')

          rerender(
            <MarkdownEditor
              value="# Pending"
              mode="preview"
              renderer={{ render: renderMarkdown }}
            />
          )
          rerender(
            <MarkdownEditor value="# Pending" mode="edit" renderer={{ render: renderMarkdown }} />
          )
          act(() => {
            vi.advanceTimersByTime(500)
          })
          expect(renderMarkdown).toHaveBeenCalledTimes(1)
        })
      } finally {
        vi.useRealTimers()
      }
    })

    it('renders latest sanitized html immediately when a transition restoring preview is interrupted', async () => {
      const never = new Promise<never>(() => {})
      const getPreview = (root: HTMLElement) =>
        root.querySelector('[aria-label="Markdown preview"]') as HTMLElement | null

      for (const initialMode of ['edit', 'preview'] as const) {
        let setSuspend!: (value: boolean) => void
        let setMode!: (next: 'edit' | 'preview') => void
        let setValue!: (next: string) => void
        const renderMarkdown = vi.fn(
          (md: string) =>
            '<p>' + md + '</p><script>window.__xss=1</script><img src="x" onerror="window.__xss=1">'
        )

        function Sibling() {
          const [suspend, setLocalSuspend] = useState(false)
          setSuspend = setLocalSuspend
          if (suspend) throw never
          return null
        }

        function App() {
          const [mode, setLocalMode] = useState<'edit' | 'preview'>(initialMode)
          const [value, setLocalValue] = useState('V1')
          setMode = setLocalMode
          setValue = setLocalValue
          return (
            <>
              <MarkdownEditor
                value={value}
                mode={mode}
                showModeSwitch={false}
                renderer={{ render: renderMarkdown }}
              />
              <Suspense fallback={<div>fallback</div>}>
                <Sibling />
              </Suspense>
            </>
          )
        }

        const { container, unmount } = render(<App />)
        if (initialMode === 'preview') {
          expect(getPreview(container)?.innerHTML).toContain('<p>V1</p>')
          await act(async () => {
            setMode('edit')
          })
        }
        renderMarkdown.mockClear()

        await act(async () => {
          setValue('V2 hidden edit')
        })
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 300))
        })
        expect(getPreview(container)).toBeNull()
        expect(renderMarkdown).not.toHaveBeenCalled()

        renderMarkdown.mockClear()
        await act(async () => {
          startTransition(() => {
            setSuspend(true)
            setMode('preview')
          })
          await new Promise((resolve) => setTimeout(resolve, 20))
        })
        expect(getPreview(container)).toBeNull()
        expect(renderMarkdown.mock.calls.every(([md]) => md === 'V2 hidden edit')).toBe(true)

        await act(async () => {
          setSuspend(false)
        })
        const immediate = getPreview(container)
        expect(immediate).not.toBeNull()
        expect(immediate!.innerHTML).toContain('<p>V2 hidden edit</p>')
        expect(immediate!.querySelector('script')).toBeNull()
        expect(immediate!.innerHTML).not.toContain('onerror')
        expect(immediate!.innerHTML).not.toContain('window.__xss=1')
        const callsAtRetry = renderMarkdown.mock.calls.length

        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 300))
        })
        const after300 = getPreview(container)
        expect(after300?.innerHTML).toBe(immediate!.innerHTML)
        expect(renderMarkdown).toHaveBeenCalledTimes(callsAtRetry)

        unmount()
      }
    })

    it('focuses its own textarea from the outline button', () => {
      const { container, getByRole } = render(
        <div>
          <textarea id="other" defaultValue="abcdef" />
          <MarkdownEditor value="# Hello" bind={{}} />
        </div>
      )
      const other = container.querySelector('#other') as HTMLTextAreaElement
      other.setSelectionRange(3, 3)
      fireEvent.click(getByRole('button', { name: 'Hello' }))
      const editor = container.querySelectorAll('textarea')[1] as HTMLTextAreaElement
      expect(document.activeElement).toBe(editor)
      expect(other.selectionStart).toBe(3)
      expect(other.selectionEnd).toBe(3)
    })

    it('does not apply format hotkeys during composition', () => {
      const onChange = vi.fn()
      const { getByRole } = renderEditor({ value: 'hello', onChange })
      const textarea = getByRole('textbox') as HTMLTextAreaElement
      textarea.setSelectionRange(0, 5)
      fireEvent.compositionStart(textarea)
      fireEvent.keyDown(textarea, { key: 'b', ctrlKey: true })
      expect(onChange).not.toHaveBeenCalled()
    })
  })

  describe('Accessibility', () => {
    it('labels editor and preview regions', () => {
      const { container } = renderEditor()
      expect(container.querySelector('[aria-label="Markdown editor"]')).toBeTruthy()
      expect(container.querySelector('[aria-label="Markdown preview"]')).toBeTruthy()
    })

    it('uses ConfigProvider locale for editor labels', () => {
      const { container, getByRole } = render(
        <ConfigProvider locale={zhCN}>
          <MarkdownEditor value="# 你好" />
        </ConfigProvider>
      )

      expect(container.querySelector('[aria-label="Markdown 编辑器"]')).toBeTruthy()
      expect(container.querySelector('[aria-label="Markdown 预览"]')).toBeTruthy()
      expect(container.querySelector('[aria-label="Markdown 格式工具栏"] button')).toBeTruthy()
      expect(getByRole('button', { name: '加粗 (Ctrl+B)' })).toBeTruthy()
      expect(getByRole('button', { name: '斜体 (Ctrl+I)' })).toBeTruthy()
      fireEvent.click(getByRole('button', { name: '预览' }))
      expect(container.querySelector('[data-mode="preview"]')).toBeTruthy()
    })

    it('has no accessibility violations', async () => {
      const { container } = render(<MarkdownEditor />)
      await expectNoA11yViolationsIsolated(container)
    })
  })
})
