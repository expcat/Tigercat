/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/vue'
import { h, nextTick } from 'vue'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { MarkdownEditor } from '@expcat/tigercat-vue/MarkdownEditor'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolationsIsolated } from '../utils'

function renderEditor(props: Record<string, unknown> = {}) {
  return render(MarkdownEditor, {
    props: {
      modelValue: '# Hello',
      ...props
    }
  })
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

    it('emits mode updates when mode button is clicked', async () => {
      const { getByRole, emitted } = renderEditor({ defaultMode: 'edit', modelValue: undefined })
      await fireEvent.click(getByRole('button', { name: 'Preview' }))
      expect(emitted()['update:mode'][0]).toEqual(['preview'])
      expect(emitted()['mode-change'][0]).toEqual(['preview'])
    })

    it('restores edited content when returning from preview', async () => {
      const { getByRole, queryByRole } = renderEditor({ modelValue: undefined })
      await fireEvent.update(getByRole('textbox'), '# Edited content')
      await fireEvent.click(getByRole('button', { name: 'Preview' }))
      expect(queryByRole('textbox')).toBeNull()
      await fireEvent.click(getByRole('button', { name: 'Edit', exact: true }))
      expect((getByRole('textbox') as HTMLTextAreaElement).value).toBe('# Edited content')
    })
  })

  describe('Preview', () => {
    it('renders markdown as html', () => {
      const { container } = renderEditor({ modelValue: '## Title\n\n**Bold**' })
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
      const { container } = renderEditor({ modelValue: '', placeholder: 'Write markdown...' })
      expect(container.querySelector('[aria-label="Markdown preview"]')?.textContent).toBe(
        'Write markdown...'
      )
    })

    it('escapes html in empty-preview placeholder', () => {
      const payload = '<img src=x onerror="alert(1)">'
      const { container } = renderEditor({ modelValue: '', placeholder: payload })
      const preview = container.querySelector('[aria-label="Markdown preview"]') as HTMLElement
      expect(preview.querySelector('img')).toBeNull()
      expect(preview.innerHTML).not.toContain('<img')
      expect(preview.textContent).toBe(payload)
    })
  })

  describe('Events', () => {
    it('emits update:modelValue and change on input', async () => {
      const { container, emitted } = renderEditor({ modelValue: undefined, defaultValue: 'hello' })
      const textarea = container.querySelector('textarea')!
      await fireEvent.update(textarea, 'hello world')
      expect(emitted()['update:modelValue'][0]).toEqual(['hello world'])
      expect(emitted()['change'][0]).toEqual(['hello world'])
    })

    it('applies toolbar action to selection', async () => {
      const { container, getByRole, emitted } = renderEditor({
        modelValue: undefined,
        defaultValue: 'hello'
      })
      const textarea = container.querySelector('textarea') as HTMLTextAreaElement
      textarea.selectionStart = 0
      textarea.selectionEnd = 5
      await fireEvent.click(getByRole('button', { name: 'Bold (Ctrl+B)' }))
      expect(emitted()['update:modelValue'][0]).toEqual(['**hello**'])
    })

    it('handles keyboard shortcuts', async () => {
      const { container, emitted } = renderEditor({ modelValue: undefined, defaultValue: 'hello' })
      const textarea = container.querySelector('textarea') as HTMLTextAreaElement
      textarea.selectionStart = 0
      textarea.selectionEnd = 5
      await fireEvent.keyDown(textarea, { key: 'b', ctrlKey: true })
      expect(emitted()['update:modelValue'][0]).toEqual(['**hello**'])
    })

    it('inserts spaces for tab', async () => {
      const { container, emitted } = renderEditor({ modelValue: undefined, defaultValue: 'a' })
      const textarea = container.querySelector('textarea') as HTMLTextAreaElement
      textarea.selectionStart = 1
      textarea.selectionEnd = 1
      await fireEvent.keyDown(textarea, { key: 'Tab' })
      expect(emitted()['update:modelValue'][0]).toEqual(['a  '])
    })

    it('does not emit on Tab when readOnly', async () => {
      const { container, emitted } = renderEditor({
        modelValue: undefined,
        defaultValue: 'hello',
        readOnly: true
      })
      const textarea = container.querySelector('textarea')!
      await fireEvent.keyDown(textarea, { key: 'Tab' })
      expect(emitted()['update:modelValue']).toBeUndefined()
    })

    it('does not apply formatting in preview mode', async () => {
      const { queryByRole, emitted } = renderEditor({
        modelValue: undefined,
        defaultValue: 'hello',
        mode: 'preview'
      })
      expect(queryByRole('button', { name: 'Bold (Ctrl+B)' })).toBeNull()
      expect(emitted()['update:modelValue']).toBeUndefined()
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
      const { container } = renderEditor({
        modelValue: undefined,
        defaultValue: '',
        placeholder: ''
      })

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
          modelValue: '# Hello'
        })
        await nextTick()
        expect(getByRole('button', { name: 'Edit' })).toBeTruthy()
        expect(getByRole('button', { name: 'Preview' })).toBeTruthy()
        expect(container.querySelector('textarea')).toBeTruthy()
        await fireEvent.click(getByRole('button', { name: 'Preview' }))
        expect(container.querySelector('[aria-label="Markdown preview"]')).toBeTruthy()
        expect(container.querySelector('textarea')).toBeNull()
      })
    })

    it('skips rendering while preview is hidden and shows latest sanitized html on reopen', async () => {
      vi.useFakeTimers()
      try {
        await withNarrowViewport(async () => {
          const render = vi.fn((md: string) => `<p>${md}</p><script>evil()</script>`)
          const { container, rerender, getByRole } = renderEditor({
            mode: 'edit',
            showModeSwitch: false,
            renderer: { render }
          })
          await nextTick()
          expect(render).not.toHaveBeenCalled()
          expect(container.querySelector('[aria-label="Markdown preview"]')).toBeNull()

          await rerender({ modelValue: '# Draft <img src=x onerror=alert(1)>', mode: 'edit' })
          await vi.advanceTimersByTimeAsync(500)
          expect(render).not.toHaveBeenCalled()

          await rerender({ mode: 'split' })
          await nextTick()
          await vi.advanceTimersByTimeAsync(500)
          expect(render).not.toHaveBeenCalled()

          await fireEvent.click(getByRole('button', { name: 'Preview' }))
          await vi.advanceTimersByTimeAsync(200)
          const preview = container.querySelector('[aria-label="Markdown preview"]') as HTMLElement
          expect(render).toHaveBeenCalledTimes(1)
          expect(render).toHaveBeenLastCalledWith('# Draft <img src=x onerror=alert(1)>')
          expect(preview.innerHTML).toContain('<p># Draft ')
          expect(preview.querySelector('script')).toBeNull()
          expect(preview.innerHTML).not.toContain('onerror')

          await rerender({ mode: 'preview', modelValue: '# First' })
          await nextTick()
          render.mockClear()
          const secondRender = rerender({ modelValue: '# Second' })
          await vi.advanceTimersByTimeAsync(199)
          await secondRender
          expect(render).not.toHaveBeenCalled()
          await vi.advanceTimersByTimeAsync(1)
          await nextTick()
          expect(render).toHaveBeenCalledTimes(1)
          expect(preview.innerHTML).toContain('# Second')

          await rerender({ modelValue: '# Pending' })
          await rerender({ mode: 'edit' })
          await vi.advanceTimersByTimeAsync(500)
          expect(render).toHaveBeenCalledTimes(1)
        })
      } finally {
        vi.useRealTimers()
      }
    })

    it('focuses its own textarea from the outline button', async () => {
      const { container, getByRole } = render({
        components: { MarkdownEditor },
        template:
          '<div><textarea id="other">abcdef</textarea><MarkdownEditor :model-value="value" :bind="bind" /></div>',
        setup: () => ({ value: '# Hello', bind: {} })
      })
      const other = container.querySelector('#other') as HTMLTextAreaElement
      other.setSelectionRange(3, 3)
      await fireEvent.click(getByRole('button', { name: 'Hello' }))
      const editor = container.querySelectorAll('textarea')[1] as HTMLTextAreaElement
      expect(document.activeElement).toBe(editor)
      expect(other.selectionStart).toBe(3)
      expect(other.selectionEnd).toBe(3)
    })

    it('does not apply format hotkeys during composition', async () => {
      const { getByRole, emitted } = renderEditor({ modelValue: 'hello' })
      const textarea = getByRole('textbox') as HTMLTextAreaElement
      textarea.setSelectionRange(0, 5)
      await fireEvent.compositionStart(textarea)
      await fireEvent.keyDown(textarea, { key: 'b', ctrlKey: true })
      expect(emitted()['update:modelValue']).toBeUndefined()
      expect(emitted().change).toBeUndefined()
    })
  })

  describe('Accessibility', () => {
    it('labels editor and preview regions', () => {
      const { container } = renderEditor()
      expect(container.querySelector('[aria-label="Markdown editor"]')).toBeTruthy()
      expect(container.querySelector('[aria-label="Markdown preview"]')).toBeTruthy()
    })

    it('uses ConfigProvider locale for editor labels', async () => {
      const { container, getByRole } = render({
        render() {
          return h(ConfigProvider, { locale: zhCN }, () =>
            h(MarkdownEditor, { modelValue: '# 你好' })
          )
        }
      })

      expect(container.querySelector('[aria-label="Markdown 编辑器"]')).toBeTruthy()
      expect(container.querySelector('[aria-label="Markdown 预览"]')).toBeTruthy()
      expect(container.querySelector('[aria-label="Markdown 格式工具栏"] button')).toBeTruthy()
      expect(getByRole('button', { name: '加粗 (Ctrl+B)' })).toBeTruthy()
      expect(getByRole('button', { name: '斜体 (Ctrl+I)' })).toBeTruthy()
      await fireEvent.click(getByRole('button', { name: '预览' }))
      expect(container.querySelector('[data-mode="preview"]')).toBeTruthy()
    })

    it('has no accessibility violations', async () => {
      const { container } = render(MarkdownEditor)
      await expectNoA11yViolationsIsolated(container)
    })
  })
})
