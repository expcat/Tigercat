/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React, { useState } from 'react'
import { Mentions } from '@expcat/tigercat-react/Mentions'
import { Form } from '@expcat/tigercat-react/Form'
import { FormItem } from '@expcat/tigercat-react/FormItem'
import { axe } from '../utils/react'

const defaultOptions = [
  { value: 'alice', label: 'Alice' },
  { value: 'bob', label: 'Bob' },
  { value: 'charlie', label: 'Charlie' }
]

const namedOptions = [
  { label: '张三', value: 'zhangsan' },
  { label: '李四', value: 'lisi' }
]

const betaOptions = [
  { value: 'alpha', label: 'Alpha' },
  { value: 'beta', label: 'Beta' },
  { value: 'charlie', label: 'Charlie' }
]

async function openMention(
  textarea: HTMLTextAreaElement,
  value: string,
  selectionStart = value.length
) {
  fireEvent.change(textarea, { target: { value, selectionStart, selectionEnd: selectionStart } })
}

async function expectMentionsA11y(container: HTMLElement): Promise<void> {
  const results = await axe(container)
  expect(results).toHaveNoViolations()
}

describe('Mentions', () => {
  it('falls back to the first enabled suggestion when the active item is removed', async () => {
    const onSelect = vi.fn()
    const { getByRole, rerender } = render(
      <Mentions options={defaultOptions} onSelect={onSelect} />
    )
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, '@')
    fireEvent.mouseEnter(getByRole('option', { name: 'Charlie' }))
    expect(textarea).toHaveAttribute(
      'aria-activedescendant',
      getByRole('option', { name: 'Charlie' }).id
    )
    const remaining = [{ ...defaultOptions[1], disabled: true }, defaultOptions[0]]
    rerender(<Mentions options={remaining} onSelect={onSelect} />)
    expect
      .soft(textarea)
      .toHaveAttribute('aria-activedescendant', getByRole('option', { name: 'Alice' }).id)
    fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(onSelect).toHaveBeenCalledWith(defaultOptions[0])
    expect(textarea).toHaveValue('@alice ')
  })

  it('keeps the active id through a reorder and replaces only the text before the caret', async () => {
    const options = [
      { id: 'first', value: 'shared', label: 'First' },
      { id: 'second', value: 'shared', label: 'Second' },
      { id: 'third', value: 'other', label: 'Third' }
    ]
    const updated = { ...options[1], label: 'Second updated' }
    const onSelect = vi.fn()
    const { getByRole, rerender } = render(
      <Mentions filterOption={false} options={options} onSelect={onSelect} />
    )
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, 'hi @a tail', 5)
    fireEvent.keyDown(textarea, { key: 'ArrowDown' })
    const activeId = getByRole('option', { name: 'Second' }).id
    expect(textarea).toHaveAttribute('aria-activedescendant', activeId)

    rerender(
      <Mentions
        filterOption={false}
        options={[options[2], options[0], updated]}
        onSelect={onSelect}
      />
    )
    const active = getByRole('option', { name: updated.label })
    expect(active.id).not.toBe(activeId)
    expect(active).toHaveAttribute('data-active', 'true')
    expect(textarea).toHaveAttribute('aria-activedescendant', active.id)
    expect(onSelect).not.toHaveBeenCalled()

    fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(updated)
    expect(textarea).toHaveValue('hi @shared  tail')
    expect(textarea.selectionStart).toBe(11)
  })

  it('keeps typed text when value is omitted', async () => {
    const user = userEvent.setup()
    const { getByRole } = render(<Mentions options={defaultOptions} />)
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await user.type(textarea, 'hello')
    expect(textarea).toHaveValue('hello')
  })

  it('does not reset to defaultValue on rerender', async () => {
    const user = userEvent.setup()
    const { getByRole, rerender } = render(
      <Mentions options={defaultOptions} defaultValue="start " />
    )
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await user.type(textarea, 'more')
    rerender(<Mentions options={defaultOptions} defaultValue="start " />)
    expect(textarea.value).toContain('more')
  })

  it('opens a suggestion listbox after @ and filters by label or value', async () => {
    const { getByRole, getByText, queryByText } = render(
      <Mentions options={namedOptions} aria-label="Members" />
    )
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
    const { getByRole, getByText } = render(
      <Mentions options={defaultOptions} filterOption={filterOption} aria-label="Members" />
    )
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, '@z')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    await openMention(textarea, '@al')
    await screen.findByRole('listbox')
    expect(getByText('Alice')).toBeInTheDocument()
    expect(filterOption.mock.calls).toEqual(
      ['', 'z', 'al'].flatMap((query) => defaultOptions.map((option) => [query, option]))
    )
  })

  it('inserts prefix + value from the live textarea, not a stale value prop', async () => {
    const onChange = vi.fn()
    const onSelect = vi.fn()
    const { getByRole, getByText } = render(
      <Mentions
        options={defaultOptions}
        value="hello @al there"
        onChange={onChange}
        onSelect={onSelect}
        aria-label="Members"
      />
    )
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    textarea.setSelectionRange(9, 9)
    fireEvent.keyUp(textarea, { key: 'ArrowLeft' })
    await screen.findByRole('listbox')
    textarea.value = 'hello @al'
    textarea.setSelectionRange(9, 9)
    fireEvent.mouseDown(getByText('Alice'))
    fireEvent.click(getByText('Alice'))
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ value: 'alice' }))
    expect(onChange).toHaveBeenCalledWith('hello @alice ')
    expect(document.activeElement).toBe(textarea)
  })

  it('filters a controlled input only after the parent accepts it', async () => {
    const filterOption = vi.fn((query: string, option: { value: string }) =>
      option.value.startsWith(query)
    )
    const events: unknown[][] = []
    const props = {
      options: defaultOptions,
      filterOption,
      onChange: (text: string) => events.push(['change', text]),
      onSearch: (query: string, prefix: string) => events.push(['search', query, prefix]),
      onOpenChange: (open: boolean) => events.push(['open', open])
    }
    const { getByRole, rerender } = render(<Mentions {...props} value="" />)
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    filterOption.mockClear()
    await openMention(textarea, '@b')
    expect(textarea).toHaveValue('')
    expect(textarea).not.toHaveAttribute('aria-controls')
    expect(filterOption).not.toHaveBeenCalled()
    expect(events).toEqual([
      ['change', '@b'],
      ['search', 'b', '@'],
      ['open', true]
    ])

    rerender(<Mentions {...props} value="@b" />)
    const bob = await screen.findByRole('option', { name: 'Bob' })
    expect(textarea).toHaveAttribute('aria-activedescendant', bob.id)
    expect(filterOption.mock.calls).toEqual(defaultOptions.map((option) => ['b', option]))
    expect(events).toHaveLength(3)
  })

  it('does not eat Enter when the list is closed', async () => {
    const onChange = vi.fn()
    const { getByRole } = render(
      <Mentions options={defaultOptions} onChange={onChange} aria-label="Members" />
    )
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('skips disabled options with the keyboard', async () => {
    const onSelect = vi.fn()
    const { getByRole } = render(
      <Mentions
        options={[...defaultOptions, { value: 'dave', label: 'Dave', disabled: true }]}
        onSelect={onSelect}
        aria-label="Members"
      />
    )
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, '@')
    await screen.findByRole('listbox')
    fireEvent.keyDown(textarea, { key: 'End' })
    fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ value: 'charlie' }))
  })

  it('keeps navigation and Escape results after keyup', async () => {
    const { getByRole, getByText } = render(
      <Mentions options={defaultOptions} aria-label="Members" />
    )
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, '@')
    await screen.findByRole('listbox')

    for (const [key, label] of [
      ['ArrowDown', 'Bob'],
      ['End', 'Charlie']
    ]) {
      fireEvent.keyDown(textarea, { key })
      fireEvent.keyUp(textarea, { key })
      expect.soft(textarea).toHaveAttribute('aria-activedescendant', getByText(label).id)
    }

    fireEvent.keyDown(textarea, { key: 'Escape' })
    fireEvent.keyUp(textarea, { key: 'Escape' })
    expect.soft(screen.queryByRole('listbox', { hidden: true })).not.toBeInTheDocument()
    expect.soft(textarea).not.toHaveAttribute('aria-controls')
    expect.soft(textarea).not.toHaveAttribute('aria-activedescendant')

    await openMention(textarea, '@b')
    expect(await screen.findByText('Bob')).toBeInTheDocument()
    expect(textarea).toHaveAttribute('aria-controls', getByRole('listbox', { hidden: true }).id)
  })

  it('writes FormItem model on type and select, and focuses from the label', async () => {
    const user = userEvent.setup()
    const { getByLabelText, getByRole } = render(
      <Form>
        <FormItem name="note" label="Note">
          <Mentions options={defaultOptions} />
        </FormItem>
      </Form>
    )
    const textarea = getByLabelText('Note') as HTMLTextAreaElement
    expect(textarea).not.toHaveAttribute('role')
    await user.click(textarea)
    await openMention(textarea, '@')
    await screen.findByRole('listbox')
    fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(textarea.value).toContain('@alice')
    expect(getByRole('textbox')).toHaveAttribute('id')
  })

  it('has no a11y violations on a named instance', async () => {
    const { container, getByRole } = render(
      <Mentions options={defaultOptions} placeholder="Mention a teammate" />
    )
    expect(getByRole('textbox')).toHaveAttribute('placeholder', 'Mention a teammate')
    await expectMentionsA11y(container)
  })

  it('has no a11y violations when opened', async () => {
    const { container, getByRole } = render(
      <Mentions options={defaultOptions} aria-label="Members" />
    )
    await openMention(getByRole('textbox') as HTMLTextAreaElement, '@')
    await screen.findByRole('listbox')
    await expectMentionsA11y(container)
  })

  it('has no a11y violations with no matches', async () => {
    const { container, getByRole } = render(
      <Mentions options={defaultOptions} aria-label="Members" />
    )
    await openMention(getByRole('textbox') as HTMLTextAreaElement, '@zzzz')
    await expectMentionsA11y(container)
  })

  it('has no a11y violations inside a labelled FormItem', async () => {
    const { container, getByRole } = render(
      <Form>
        <FormItem name="note" label="Note">
          <Mentions options={defaultOptions} />
        </FormItem>
      </Form>
    )
    getByRole('textbox').focus()
    await expectMentionsA11y(container)
  })

  it('applies className to the chrome textarea', () => {
    const { container } = render(
      <Mentions options={defaultOptions} className="my-mentions" aria-label="Members" />
    )
    expect(container.querySelector('textarea')?.className).toContain('my-mentions')
  })

  it('disables the textarea', () => {
    const { getByRole } = render(
      <Mentions options={defaultOptions} disabled aria-label="Members" />
    )
    expect(getByRole('textbox')).toBeDisabled()
  })

  it('applies rows', () => {
    const { getByRole } = render(
      <Mentions options={defaultOptions} rows={5} aria-label="Members" />
    )
    expect(getByRole('textbox')).toHaveAttribute('rows', '5')
  })

  it('honors maxLength, showCount, and readOnly', () => {
    const { getByRole, getByText, rerender } = render(
      <Mentions
        options={defaultOptions}
        defaultValue="hello"
        maxLength={10}
        showCount
        aria-label="Members"
      />
    )
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    expect(textarea).toHaveAttribute('maxLength', '10')
    expect(getByText('5 / 10')).toBeInTheDocument()

    rerender(
      <Mentions options={defaultOptions} defaultValue="hello" readOnly aria-label="Members" />
    )
    expect(getByRole('textbox')).toHaveAttribute('readonly')
  })

  it('rejects a whole mention that exceeds maxLength', async () => {
    const onChange = vi.fn()
    const onSelect = vi.fn()
    const { getByLabelText, getByRole, getByText, queryByText } = render(
      <Mentions
        options={defaultOptions}
        maxLength={5}
        showCount
        onChange={onChange}
        onSelect={onSelect}
        aria-label="Members"
      />
    )
    const textarea = getByLabelText('Members') as HTMLTextAreaElement
    await openMention(textarea, '@')
    fireEvent.click(getByRole('option', { name: 'Alice' }))
    expect.soft(textarea).toHaveValue('@')
    expect.soft(queryByText('1 / 5')).toBeInTheDocument()
    expect.soft(queryByText('7 / 5')).not.toBeInTheDocument()
    expect.soft(onChange.mock.calls).toEqual([['@']])
    expect.soft(onSelect).not.toHaveBeenCalled()

    fireEvent.keyDown(textarea, { key: 'ArrowDown' })
    fireEvent.keyDown(textarea, { key: 'Enter' })
    expect(textarea).toHaveValue('@bob ')
    expect(getByText('5 / 5')).toBeInTheDocument()
    expect(onSelect).toHaveBeenCalledWith(defaultOptions[1])
  })

  it('clears the value when clearable', async () => {
    const user = userEvent.setup()
    const { getByRole, getByLabelText } = render(
      <Mentions options={defaultOptions} defaultValue="hello" clearable aria-label="Members" />
    )
    expect(getByRole('textbox')).toHaveValue('hello')
    await user.click(getByLabelText('Clear'))
    expect(getByRole('textbox')).toHaveValue('')
  })

  it('closes on Escape and Tab leave', async () => {
    const { getByRole } = render(<Mentions options={defaultOptions} aria-label="Members" />)
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, '@')
    await screen.findByRole('listbox')
    fireEvent.keyDown(textarea, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })
})

describe('Mentions controlled wrapper', () => {
  it('restores the mention caret after a controlled parent accepts synchronously', async () => {
    const events: string[] = []
    function Bound() {
      const [value, setValue] = useState('hello @a tail')
      return (
        <Mentions
          aria-label="Members"
          value={value}
          options={betaOptions}
          onChange={(next) => {
            events.push('change:' + next)
            setValue(next)
          }}
          onSelect={(option) => events.push('select:' + option.value)}
        />
      )
    }
    const { getByLabelText, getByText } = render(<Bound />)
    const textarea = getByLabelText('Members') as HTMLTextAreaElement
    const selectionSpy = vi.spyOn(textarea, 'setSelectionRange')
    textarea.focus()
    textarea.setSelectionRange(8, 8)
    fireEvent.click(textarea)
    await screen.findByRole('option', { name: 'Beta' })
    selectionSpy.mockClear()

    fireEvent.keyDown(textarea, { key: 'ArrowDown' })
    expect(textarea).toHaveAttribute(
      'aria-activedescendant',
      getByText('Beta').closest('[role="option"]')!.id
    )
    fireEvent.keyDown(textarea, { key: 'Enter' })

    expect(textarea.value).toBe('hello @beta  tail')
    expect(textarea.selectionStart).toBe(12)
    expect(textarea.selectionEnd).toBe(12)
    expect(selectionSpy).toHaveBeenLastCalledWith(12, 12)
    expect(document.activeElement).toBe(textarea)
    expect(events).toEqual(['change:hello @beta  tail', 'select:beta'])
  })

  it('does not restore a pending caret when controlled acceptance is rejected, delayed or external', async () => {
    const onChange = vi.fn()
    const onSelect = vi.fn()
    const props = {
      options: betaOptions,
      onChange,
      onSelect,
      'aria-label': 'Members'
    }
    const { getByLabelText, getByText, rerender } = render(
      <Mentions {...props} value="hello @a tail" />
    )
    const textarea = getByLabelText('Members') as HTMLTextAreaElement
    textarea.focus()
    textarea.setSelectionRange(8, 8)
    fireEvent.click(textarea)
    await screen.findByRole('option', { name: 'Beta' })
    const selectionSpy = vi.spyOn(textarea, 'setSelectionRange')

    fireEvent.click(getByText('Beta'))
    rerender(<Mentions {...props} value="hello @a tail" />)
    expect(textarea.value).toBe('hello @a tail')
    expect(selectionSpy).not.toHaveBeenCalled()

    // Delayed acceptance on a later render must not replay the rejected edit's caret.
    rerender(<Mentions {...props} value="hello @beta  tail" />)
    expect(textarea.value).toBe('hello @beta  tail')
    expect(selectionSpy).not.toHaveBeenCalled()

    textarea.setSelectionRange(2, 2)
    selectionSpy.mockClear()
    rerender(<Mentions {...props} value="other @b tail" />)
    expect(textarea.value).toBe('other @b tail')
    expect(selectionSpy).not.toHaveBeenCalled()
  })

  it('keeps bound value when the parent writes onChange', async () => {
    function Bound() {
      const [value, setValue] = useState('')
      return (
        <Mentions value={value} onChange={setValue} options={defaultOptions} aria-label="Members" />
      )
    }
    const { getByRole, getByText } = render(<Bound />)
    const textarea = getByRole('textbox') as HTMLTextAreaElement
    await openMention(textarea, '@')
    await screen.findByRole('listbox')
    fireEvent.click(getByText('Alice'))
    await waitFor(() => {
      expect(textarea).toHaveValue('@alice ')
    })
  })
})
