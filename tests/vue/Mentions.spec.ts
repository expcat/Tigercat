/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { render, fireEvent, screen, waitFor } from '@testing-library/vue'
import { Mentions } from '@expcat/tigercat-vue/Mentions'
import { Form } from '@expcat/tigercat-vue/Form'
import { FormItem } from '@expcat/tigercat-vue/FormItem'
import { axe } from '../utils'

const defaultOptions = [
  { value: 'alice', label: 'Alice' },
  { value: 'bob', label: 'Bob' },
  { value: 'charlie', label: 'Charlie' }
]

const namedOptions = [
  { label: '张三', value: 'zhangsan' },
  { label: '李四', value: 'lisi' }
]

async function openMention(
  textarea: HTMLTextAreaElement,
  value: string,
  selectionStart = value.length
) {
  textarea.value = value
  textarea.setSelectionRange(selectionStart, selectionStart)
  await fireEvent.input(textarea)
}

async function expectMentionsA11y(container: HTMLElement): Promise<void> {
  const results = await axe(container)
  expect(results).toHaveNoViolations()
}

describe('Mentions', () => {
  it('does not render every row below a stale virtual offset when options shrink', async () => {
    const items = Array.from({ length: 1000 }, (_, i) => ({
      value: String(i),
      label: `Option ${i}`,
      disabled: true
    }))
    const { getByRole, queryAllByRole, rerender } = render(Mentions, {
      props: { open: true, options: items }
    })
    await openMention(getByRole('textbox') as HTMLTextAreaElement, '@')
    const list = getByRole('listbox')
    list.scrollTop = 39_000
    await fireEvent.scroll(list)
    expect(getByRole('option', { name: 'Option 975' })).toBeInTheDocument()
    await rerender({ open: false })
    await rerender({ options: items.slice(0, 30) })
    await rerender({ open: true })
    expect(queryAllByRole('option').length).toBeLessThan(30)
    const reopened = getByRole('listbox')
    reopened.scrollTop = 944
    await fireEvent.scroll(reopened)
    expect(getByRole('option', { name: 'Option 29' })).toBeInTheDocument()
  })

  it('falls back to the first enabled suggestion when the active item is removed', async () => {
    const { getByRole, rerender, emitted } = render(Mentions, {
      props: { options: defaultOptions }
    })
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, '@')
    await fireEvent.mouseEnter(getByRole('option', { name: 'Charlie' }))
    expect(textarea).toHaveAttribute(
      'aria-activedescendant',
      getByRole('option', { name: 'Charlie' }).id
    )
    await rerender({ options: [{ ...defaultOptions[1], disabled: true }, defaultOptions[0]] })
    expect
      .soft(textarea)
      .toHaveAttribute('aria-activedescendant', getByRole('option', { name: 'Alice' }).id)
    await fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(emitted().select?.[0]?.[0]).toEqual(defaultOptions[0])
    expect(textarea).toHaveValue('@alice ')
  })

  it('keeps the active id through a reorder and replaces only the text before the caret', async () => {
    const options = [
      { id: 'first', value: 'shared', label: 'First' },
      { id: 'second', value: 'shared', label: 'Second' },
      { id: 'third', value: 'other', label: 'Third' }
    ]
    const updated = { ...options[1], label: 'Second updated' }
    const { getByRole, rerender, emitted } = render(Mentions, {
      props: { filterOption: false, options }
    })
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, 'hi @a tail', 5)
    await fireEvent.keyDown(textarea, { key: 'ArrowDown' })
    const activeId = getByRole('option', { name: 'Second' }).id
    expect(textarea).toHaveAttribute('aria-activedescendant', activeId)

    await rerender({ options: [options[2], options[0], updated] })
    const active = getByRole('option', { name: updated.label })
    expect(active.id).not.toBe(activeId)
    expect(active).toHaveAttribute('data-active', 'true')
    expect(textarea).toHaveAttribute('aria-activedescendant', active.id)
    expect(emitted().select).toBeUndefined()

    await fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(emitted().select).toEqual([[updated]])
    expect(textarea).toHaveValue('hi @shared  tail')
    expect(textarea.selectionStart).toBe(11)
  })

  it('keeps typed text when modelValue is omitted', async () => {
    const { getByRole } = render(Mentions, { props: { options: defaultOptions } })
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await fireEvent.update(textarea, 'hello')
    expect(textarea).toHaveValue('hello')
  })

  it('keeps the controlled value when the parent rejects non-empty input', async () => {
    const { getByRole, emitted, rerender } = render(Mentions, {
      props: { modelValue: 'keep', options: defaultOptions }
    })
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await fireEvent.update(textarea, 'keep-more')
    expect(textarea).toHaveValue('keep')
    expect(emitted()['update:modelValue']).toEqual([['keep-more']])
    await rerender({ modelValue: 'keep-more' })
    expect(textarea).toHaveValue('keep-more')
  })

  it('restores suggestions after the parent rejects a paste', async () => {
    const updates: string[] = []
    const filterOption = vi.fn((query: string, option: { value: string }) =>
      option.value.startsWith(query)
    )
    const Wrapper = defineComponent({
      setup() {
        const modelValue = ref('keep')
        return () =>
          h(Mentions, {
            modelValue: modelValue.value,
            options: defaultOptions,
            filterOption,
            'onUpdate:modelValue': (value: string) => {
              updates.push(value)
              if (value !== 'keep @al') modelValue.value = value
            }
          })
      }
    })
    const { getByRole, queryByRole } = render(Wrapper)
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, 'keep @b')
    expect(textarea).toHaveValue('keep @b')
    const bob = getByRole('option', { name: 'Bob' })
    expect(textarea).toHaveAttribute('aria-activedescendant', bob.id)
    filterOption.mockClear()

    textarea.setRangeText('al', 'keep @'.length, textarea.value.length, 'end')
    await fireEvent(
      textarea,
      new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' })
    )
    expect(textarea).toHaveValue('keep @b')
    expect(queryByRole('option', { name: 'Alice' })).not.toBeInTheDocument()
    expect(textarea).toHaveAttribute('aria-activedescendant', bob.id)
    expect(filterOption).not.toHaveBeenCalled()

    await fireEvent.mouseDown(bob)
    await fireEvent.click(bob)
    expect(updates).toEqual(['keep @b', 'keep @al', 'keep @bob '])
    expect(textarea).toHaveValue('keep @bob ')
  })

  it('does not reset to defaultValue on rerender', async () => {
    const { getByRole, rerender } = render(Mentions, {
      props: { options: defaultOptions, defaultValue: 'start ' }
    })
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await fireEvent.update(textarea, 'start more')
    await rerender({ options: defaultOptions, defaultValue: 'start ' })
    expect(textarea.value).toContain('more')
  })

  it('opens a suggestion listbox after @ and filters by label or value', async () => {
    const { getByRole, getByText, queryByText } = render(Mentions, {
      props: { options: namedOptions, 'aria-label': 'Members' }
    })
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, '@zhang')
    await screen.findByRole('listbox')
    expect(getByText('张三')).toBeInTheDocument()
    expect(queryByText('李四')).not.toBeInTheDocument()
    expect(textarea).toHaveAttribute('aria-controls', getByRole('listbox', { hidden: true }).id)
    expect(textarea).toHaveAttribute('aria-autocomplete', 'list')
  })

  it('recovers after a query with no matches', async () => {
    const filterOption = vi.fn((query: string, option: { value: string }) =>
      option.value.startsWith(query)
    )
    const { getByRole, getByText, rerender } = render(Mentions, {
      props: { options: defaultOptions, filterOption, 'aria-label': 'Members' }
    })
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, '@z')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    await rerender({ loading: true })
    expect(getByText('Loading...')).toBeInTheDocument()
    await rerender({ loading: false })
    await openMention(textarea, '@al')
    await screen.findByRole('listbox')
    expect(getByText('Alice')).toBeInTheDocument()
    expect(filterOption.mock.calls).toEqual(
      ['', 'z', 'al'].flatMap((query) => defaultOptions.map((option) => [query, option]))
    )
  })

  it('inserts prefix + value from the live textarea, not a stale modelValue', async () => {
    const { getByRole, getByText, emitted } = render(Mentions, {
      props: {
        options: defaultOptions,
        modelValue: 'hello @al there',
        'aria-label': 'Members'
      }
    })
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, 'hello @al there', 9)
    await screen.findByRole('listbox')
    textarea.value = 'hello @al'
    textarea.setSelectionRange(9, 9)
    await fireEvent.mouseDown(getByText('Alice'))
    await fireEvent.click(getByText('Alice'))
    expect(emitted()['update:modelValue']?.at(-1)).toEqual(['hello @alice '])
    expect(emitted().select?.[0]?.[0]).toEqual(expect.objectContaining({ value: 'alice' }))
    expect(document.activeElement).toBe(textarea)
  })

  it('does not eat Enter when the list is closed', async () => {
    const { getByRole, emitted } = render(Mentions, {
      props: { options: defaultOptions, 'aria-label': 'Members' }
    })
    await fireEvent.keyDown(getByRole('textbox'), { key: 'Enter' })
    expect(emitted().select).toBeUndefined()
  })

  it('skips disabled options with the keyboard', async () => {
    const { getByRole, emitted } = render(Mentions, {
      props: {
        options: [...defaultOptions, { value: 'dave', label: 'Dave', disabled: true }],
        'aria-label': 'Members'
      }
    })
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, '@')
    await screen.findByRole('listbox')
    await fireEvent.keyDown(textarea, { key: 'End' })
    await fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(emitted().select?.[0]?.[0]).toEqual(expect.objectContaining({ value: 'charlie' }))
  })

  it('keeps navigation and Escape results after keyup', async () => {
    const { getByRole, getByText } = render(Mentions, {
      props: { options: defaultOptions, 'aria-label': 'Members' }
    })
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, '@')
    await screen.findByRole('listbox')

    for (const [key, label] of [
      ['ArrowDown', 'Bob'],
      ['End', 'Charlie']
    ]) {
      await fireEvent.keyDown(textarea, { key })
      await fireEvent.keyUp(textarea, { key })
      expect.soft(textarea).toHaveAttribute('aria-activedescendant', getByText(label).id)
    }

    await fireEvent.keyDown(textarea, { key: 'Escape' })
    await fireEvent.keyUp(textarea, { key: 'Escape' })
    expect.soft(screen.queryByRole('listbox', { hidden: true })).not.toBeInTheDocument()
    expect.soft(textarea).not.toHaveAttribute('aria-controls')
    expect.soft(textarea).not.toHaveAttribute('aria-activedescendant')

    await openMention(textarea, '@b')
    expect(await screen.findByText('Bob')).toBeInTheDocument()
    expect(textarea).toHaveAttribute('aria-controls', getByRole('listbox', { hidden: true }).id)
  })

  it('writes FormItem model on type and select', async () => {
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(Form, () =>
            h(FormItem, { name: 'note', label: 'Note' }, () =>
              h(Mentions, { options: defaultOptions })
            )
          )
      }
    })
    const { getByLabelText } = render(Wrapper)
    const textarea = getByLabelText('Note') as HTMLTextAreaElement
    expect(textarea).not.toHaveAttribute('role')
    await openMention(textarea, '@')
    await screen.findByRole('listbox')
    await fireEvent.keyDown(textarea, { key: 'Enter' })
    await waitFor(() => {
      expect(textarea.value).toContain('@alice')
    })
  })

  it('has no a11y violations on a named instance', async () => {
    const { container, getByRole } = render(Mentions, {
      props: { options: defaultOptions, placeholder: 'Mention a teammate' }
    })
    expect(getByRole('textbox')).toHaveAttribute('placeholder', 'Mention a teammate')
    await expectMentionsA11y(container)
  })

  it('has no a11y violations when opened', async () => {
    const { container, getByRole } = render(Mentions, {
      props: { options: defaultOptions, 'aria-label': 'Members' }
    })
    await openMention(getByRole('textbox') as HTMLTextAreaElement, '@')
    await screen.findByRole('listbox')
    await expectMentionsA11y(container)
  })

  it('has no a11y violations with no matches', async () => {
    const { container, getByRole } = render(Mentions, {
      props: { options: defaultOptions, 'aria-label': 'Members' }
    })
    await openMention(getByRole('textbox') as HTMLTextAreaElement, '@zzzz')
    await expectMentionsA11y(container)
  })

  it('has no a11y violations inside a labelled FormItem', async () => {
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(Form, () =>
            h(FormItem, { name: 'note', label: 'Note' }, () =>
              h(Mentions, { options: defaultOptions })
            )
          )
      }
    })
    const { container, getByRole } = render(Wrapper)
    await fireEvent.focus(getByRole('textbox'))
    await expectMentionsA11y(container)
  })

  it('merges className onto the chrome textarea', () => {
    const { container } = render(Mentions, {
      props: { options: defaultOptions, className: 'my-mentions', 'aria-label': 'Members' }
    })
    expect(container.querySelector('textarea')?.className).toContain('my-mentions')
  })

  it('disables the textarea', () => {
    const { getByRole } = render(Mentions, {
      props: { options: defaultOptions, disabled: true, 'aria-label': 'Members' }
    })
    expect(getByRole('textbox')).toBeDisabled()
  })

  it('applies rows', () => {
    const { getByRole } = render(Mentions, {
      props: { options: defaultOptions, rows: 5, 'aria-label': 'Members' }
    })
    expect(getByRole('textbox')).toHaveAttribute('rows', '5')
  })

  it('auto-resizes the initial multiline value after mounting', async () => {
    const { getByLabelText } = render(Mentions, {
      props: {
        defaultValue: 'one\ntwo\nthree\nfour',
        autoResize: true,
        minRows: 5,
        maxRows: 8,
        'aria-label': 'Members'
      }
    })
    const textarea = getByLabelText('Members') as HTMLTextAreaElement
    await waitFor(() => {
      expect(textarea.style.height).toMatch(/^\d+px$/)
      expect(textarea.style.overflowY).toBe('hidden')
    })
  })

  it('honors maxLength, showCount, and readOnly', async () => {
    const { getByRole, getByText, rerender } = render(Mentions, {
      props: {
        options: defaultOptions,
        defaultValue: 'hello',
        maxLength: 10,
        showCount: true,
        'aria-label': 'Members'
      }
    })
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    expect(textarea).toHaveAttribute('maxlength', '10')
    expect(getByText('5 / 10')).toBeInTheDocument()

    await rerender({
      options: defaultOptions,
      defaultValue: 'hello',
      readOnly: true,
      'aria-label': 'Members'
    })
    expect(getByRole('textbox')).toHaveAttribute('readonly')
  })

  it('rejects a whole mention that exceeds maxLength', async () => {
    const { getByLabelText, getByRole, getByText, queryByText, emitted } = render(Mentions, {
      props: {
        options: defaultOptions,
        maxLength: 5,
        showCount: true,
        'aria-label': 'Members'
      }
    })
    const textarea = getByLabelText('Members') as HTMLTextAreaElement
    await openMention(textarea, '@')
    await fireEvent.click(getByRole('option', { name: 'Alice' }))
    expect.soft(textarea).toHaveValue('@')
    expect.soft(queryByText('1 / 5')).toBeInTheDocument()
    expect.soft(queryByText('7 / 5')).not.toBeInTheDocument()
    expect.soft(emitted()['update:modelValue']).toEqual([['@']])
    expect.soft(emitted().select).toBeUndefined()

    await fireEvent.keyDown(textarea, { key: 'ArrowDown' })
    await fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(textarea).toHaveValue('@bob ')
    expect(getByText('5 / 5')).toBeInTheDocument()
    expect(emitted().select).toEqual([[defaultOptions[1]]])
  })

  it('clears the value when clearable', async () => {
    const { getByRole, getByLabelText } = render(Mentions, {
      props: {
        options: defaultOptions,
        defaultValue: 'hello',
        clearable: true,
        'aria-label': 'Members'
      }
    })
    expect(getByRole('textbox')).toHaveValue('hello')
    await fireEvent.click(getByLabelText('Clear'))
    expect(getByRole('textbox')).toHaveValue('')
  })

  it('closes on Escape', async () => {
    const { getByRole } = render(Mentions, {
      props: { options: defaultOptions, 'aria-label': 'Members' }
    })
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, '@')
    await screen.findByRole('listbox')
    await fireEvent.keyDown(textarea, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })
})
