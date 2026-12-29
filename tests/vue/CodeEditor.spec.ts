/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { render, fireEvent } from '@testing-library/vue'
import { CodeEditor } from '@expcat/tigercat-vue/CodeEditor'
import { Form } from '@expcat/tigercat-vue/Form'
import { FormItem } from '@expcat/tigercat-vue/FormItem'
import { expectNoA11yViolationsIsolated } from '../utils'

function renderCodeEditor(props: Record<string, unknown> = {}) {
  return render(CodeEditor, {
    props: {
      modelValue: 'const x = 1',
      language: 'javascript',
      ...props
    }
  })
}

describe('CodeEditor', () => {
  describe('Rendering', () => {
    it('should render with textarea', () => {
      const { container } = renderCodeEditor()
      const textarea = container.querySelector('textarea')
      expect(textarea).toBeTruthy()
    })

    it('should render with code value', () => {
      const { container } = renderCodeEditor()
      const textarea = container.querySelector('textarea') as HTMLTextAreaElement
      expect(textarea.value).toBe('const x = 1')
    })

    it('should have code editor aria label', () => {
      const { container } = renderCodeEditor()
      const textarea = container.querySelector('[aria-label="Code editor"]')
      expect(textarea).toBeTruthy()
    })

    it('should set data-language attribute', () => {
      const { container } = renderCodeEditor({ language: 'typescript' })
      const root = container.firstElementChild as HTMLElement
      expect(root.getAttribute('data-language')).toBe('typescript')
    })

    it('should set data-theme attribute', () => {
      const { container } = renderCodeEditor({ theme: 'dark' })
      const root = container.firstElementChild as HTMLElement
      expect(root.getAttribute('data-theme')).toBe('dark')
    })
  })

  describe('Line numbers', () => {
    it('should show line numbers by default', () => {
      const { container } = renderCodeEditor({ modelValue: 'a\nb\nc' })
      const lineNumbers = container.querySelector('[aria-hidden="true"]')
      expect(lineNumbers).toBeTruthy()
      expect(lineNumbers?.textContent).toContain('1')
      expect(lineNumbers?.textContent).toContain('3')
    })

    it('should hide line numbers when disabled', () => {
      const { container } = renderCodeEditor({ lineNumbers: false })
      // No aria-hidden gutter
      const gutter = container.querySelector('.select-none')
      expect(gutter).toBeNull()
    })
  })

  describe('Theme', () => {
    it('should apply light theme classes', () => {
      const { container } = renderCodeEditor({ theme: 'light' })
      const root = container.firstElementChild as HTMLElement
      expect(root.className).toContain('--tiger-surface')
    })

    it('should apply dark theme classes', () => {
      const { container } = renderCodeEditor({ theme: 'dark' })
      const root = container.firstElementChild as HTMLElement
      expect(root.getAttribute('data-theme')).toBe('dark')
      expect(root.className).toContain('--tiger-surface')
    })
  })

  describe('Disabled', () => {
    it('should disable textarea', () => {
      const { container } = renderCodeEditor({ disabled: true })
      const textarea = container.querySelector('textarea') as HTMLTextAreaElement
      expect(textarea.disabled).toBe(true)
    })

    it('should apply disabled classes', () => {
      const { container } = renderCodeEditor({ disabled: true })
      const root = container.firstElementChild as HTMLElement
      expect(root.className).toContain('opacity-60')
    })
  })

  describe('ReadOnly', () => {
    it('should set textarea readonly', () => {
      const { container } = renderCodeEditor({ readOnly: true })
      const textarea = container.querySelector('textarea') as HTMLTextAreaElement
      expect(textarea.readOnly).toBe(true)
    })
  })

  describe('Events', () => {
    it('should emit change on input', async () => {
      const { container, emitted } = renderCodeEditor({
        defaultValue: 'hello',
        modelValue: undefined
      })
      const textarea = container.querySelector('textarea')!
      await fireEvent.update(textarea, 'hello world')
      expect(emitted()['update:modelValue'][0]).toEqual(['hello world'])
      expect(emitted().change[0]).toEqual(['hello world'])
    })

    it('does not emit on Tab when readOnly', async () => {
      const { container, emitted } = renderCodeEditor({
        modelValue: undefined,
        defaultValue: 'hello',
        readOnly: true
      })
      const textarea = container.querySelector('textarea')!
      await fireEvent.keyDown(textarea, { key: 'Tab' })
      expect(emitted()['update:modelValue']).toBeUndefined()
    })

    it('runs bind find, bracket match and Replace All on the FormItem field value', async () => {
      const formModel = ref({ snippet: 'foo(bar) + foo(baz)' })
      const onFormUpdate = vi.fn((next: { snippet: string }) => {
        formModel.value = next
      })
      const onUpdateModelValue = vi.fn()
      const onChange = vi.fn()
      const Host = defineComponent({
        setup() {
          return () =>
            h(Form, { modelValue: formModel.value, 'onUpdate:modelValue': onFormUpdate }, () =>
              h(
                FormItem,
                { name: 'snippet', label: 'Snippet', required: true, extra: 'Code hint' },
                () =>
                  h(CodeEditor, {
                    bind: { query: 'foo', replacement: 'bar', caret: 3 },
                    'onUpdate:modelValue': onUpdateModelValue,
                    onChange
                  })
              )
            )
        }
      })
      const { container, getByRole, getByText } = render(Host)
      const textarea = container.querySelector('textarea') as HTMLTextAreaElement
      const matchPositions = () =>
        Array.from(container.querySelectorAll('[data-code-match]')).map((node) =>
          node.getAttribute('data-code-match')
        )
      const bracket = () => container.querySelector('[data-bracket]')?.getAttribute('data-bracket')

      expect(textarea.value).toBe('foo(bar) + foo(baz)')
      const initialMatches = matchPositions()
      const initialBracket = bracket()
      const label = container.querySelector('label') as HTMLLabelElement
      expect(textarea.getAttribute('name')).toBe('snippet')
      expect(textarea.id).toBe(label.getAttribute('for'))
      expect(textarea.getAttribute('aria-labelledby')).toBe(label.id)
      const describedByIds = (textarea.getAttribute('aria-describedby') ?? '').split(' ')
      const extraId = getByText('Code hint').id
      expect(extraId).toBeTruthy()
      expect(describedByIds).toContain(extraId)

      await fireEvent.click(getByRole('button', { name: 'Replace all' }))

      expect(textarea).toHaveValue('bar(bar) + bar(baz)')
      expect(formModel.value.snippet).toBe('bar(bar) + bar(baz)')
      expect(initialMatches).toEqual(['0', '11'])
      expect(initialBracket).toBe('3-7')
      expect(matchPositions()).toEqual([])
      expect(bracket()).toBe('3-7')
      expect(onUpdateModelValue).toHaveBeenCalledTimes(1)
      expect(onUpdateModelValue).toHaveBeenLastCalledWith('bar(bar) + bar(baz)')
      expect(onChange).toHaveBeenCalledTimes(1)
      expect(onChange).toHaveBeenLastCalledWith('bar(bar) + bar(baz)')
      expect(onFormUpdate).toHaveBeenLastCalledWith({ snippet: 'bar(bar) + bar(baz)' })
    })
  })

  describe('Syntax highlighting', () => {
    it('should highlight keywords in JavaScript', () => {
      const { container } = renderCodeEditor({
        modelValue: 'const x = 1',
        language: 'javascript'
      })
      const highlighted = container.querySelector('[aria-hidden="true"] span')
      expect(highlighted).toBeTruthy()
    })

    it('tokenizes html language', () => {
      const { container } = renderCodeEditor({
        modelValue: '<div>',
        language: 'html'
      })
      const highlighted = container.querySelector('[aria-hidden="true"] span')
      expect(highlighted).toBeTruthy()
    })
  })

  describe('Custom className', () => {
    it('should apply custom className', () => {
      const { container } = renderCodeEditor({ className: 'my-editor' })
      const root = container.firstElementChild as HTMLElement
      expect(root.className).toContain('my-editor')
    })
  })

  describe('Placeholder', () => {
    it('should set placeholder on textarea', () => {
      const { container } = renderCodeEditor({
        modelValue: '',
        placeholder: 'Type code...'
      })
      const textarea = container.querySelector('textarea') as HTMLTextAreaElement
      expect(textarea.placeholder).toBe('Type code...')
      expect(textarea.className).toContain('--tiger-text-secondary')
    })
  })

  describe('Overlay', () => {
    it('keeps one scroller so highlight follows textarea overflow', () => {
      const { container } = renderCodeEditor({
        modelValue: Array.from({ length: 20 }, (_, i) => `line ${i}`).join('\n'),
        maxLines: 3
      })
      const textarea = container.querySelector('textarea') as HTMLTextAreaElement
      expect(textarea.className).not.toContain('overflow-auto')
      const scroller = container.querySelector('[data-tiger-code-scroller]') as HTMLElement
      expect(scroller.className).toContain('overflow-auto')
    })

    it('wordWrap uses pre-wrap without stacking pre', () => {
      const { container } = renderCodeEditor({ wordWrap: true, modelValue: 'a'.repeat(80) })
      const textarea = container.querySelector('textarea') as HTMLTextAreaElement
      expect(textarea.className).toContain('whitespace-pre-wrap')
      expect(textarea.className).not.toMatch(/whitespace-pre[^-]/)
    })
  })

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(CodeEditor)
      await expectNoA11yViolationsIsolated(container)
    })

    it('keeps a caller aria-describedby and merges a FormItem id', () => {
      const plain = render(CodeEditor, {
        props: { modelValue: 'const x = 1' },
        attrs: { 'aria-describedby': 'hint' }
      })
      expect(plain.container.querySelector('textarea')?.getAttribute('aria-describedby')).toBe(
        'hint'
      )

      const Host = defineComponent({
        setup() {
          return () =>
            h(FormItem, { extra: 'More detail' }, () =>
              h(CodeEditor, {
                modelValue: 'const x = 1',
                'aria-describedby': 'hint'
              })
            )
        }
      })
      const wrapped = render(Host)
      const describedBy =
        wrapped.container.querySelector('textarea')?.getAttribute('aria-describedby') ?? ''
      const ids = describedBy.split(' ').filter(Boolean)
      expect(ids).toContain('hint')
      expect(ids).toContain(wrapped.getByText('More detail').id)
      expect(ids).toHaveLength(2)
    })
  })
})
