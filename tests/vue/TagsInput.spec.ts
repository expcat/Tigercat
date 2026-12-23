/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { TagsInput } from '@expcat/tigercat-vue/TagsInput'
import { expectNoA11yViolationsIsolated } from '../utils'

describe('TagsInput', () => {
  describe('Rendering', () => {
    it('renders existing tags from modelValue', () => {
      const { getByText } = render(TagsInput, { props: { modelValue: ['vue', 'react'] } })
      expect(getByText('vue')).toBeInTheDocument()
      expect(getByText('react')).toBeInTheDocument()
    })
  })

  describe('Adding tags', () => {
    it('adds a tag on Enter and emits update:modelValue + add', async () => {
      const onUpdate = vi.fn()
      const onAdd = vi.fn()
      const { getByRole } = render(TagsInput, {
        props: { 'onUpdate:modelValue': onUpdate, onAdd }
      })
      const input = getByRole('textbox') as HTMLInputElement
      await fireEvent.update(input, 'hello')
      await fireEvent.keyDown(input, { key: 'Enter' })
      expect(onAdd).toHaveBeenCalledWith('hello')
      expect(onUpdate).toHaveBeenCalledWith(['hello'])
    })

    it('splits on a delimiter while typing', async () => {
      const onAdd = vi.fn()
      const { getByRole } = render(TagsInput, { props: { onAdd } })
      const input = getByRole('textbox') as HTMLInputElement
      await fireEvent.update(input, 'a,')
      expect(onAdd).toHaveBeenCalledWith('a')
    })

    it('keeps trailing pending text and caret after pasting complete tags', async () => {
      const onAdd = vi.fn()
      const { getByRole } = render(TagsInput, { props: { onAdd } })
      const input = getByRole('textbox') as HTMLInputElement
      await fireEvent.update(input, 'hello')
      input.setSelectionRange(1, 5)
      const dataTransfer = new DataTransfer()
      dataTransfer.setData('text/plain', 'A,tail')
      await fireEvent.paste(input, { clipboardData: dataTransfer })
      expect(onAdd).toHaveBeenCalledExactlyOnceWith('hA')
      expect(input.value).toBe('tail')
      expect(input.selectionStart).toBe(4)
      expect(input.selectionEnd).toBe(4)
    })

    it('rejects duplicates by default', async () => {
      const onAdd = vi.fn()
      const { getAllByText, getByRole } = render(TagsInput, {
        props: { modelValue: ['dup'], onAdd }
      })
      const input = getByRole('textbox') as HTMLInputElement
      await fireEvent.update(input, 'dup')
      await fireEvent.keyDown(input, { key: 'Enter' })
      expect(getAllByText('dup')).toHaveLength(1)
      expect(onAdd).not.toHaveBeenCalled()
    })

    it('applies beforeAdd transform', async () => {
      const beforeAdd = (tag: string) => tag.toUpperCase()
      const { getByText, getByRole } = render(TagsInput, { props: { beforeAdd } })
      const input = getByRole('textbox') as HTMLInputElement
      await fireEvent.update(input, 'yes')
      await fireEvent.keyDown(input, { key: 'Enter' })
      expect(getByText('YES')).toBeInTheDocument()
    })
  })

  describe('Removing tags', () => {
    it('removes a tag via its close button', async () => {
      const onRemove = vi.fn()
      const { getByLabelText } = render(TagsInput, {
        props: { modelValue: ['solo'], onRemove }
      })
      await fireEvent.click(getByLabelText('Remove solo'))
      expect(onRemove).toHaveBeenCalledWith('solo', 0)
    })

    it('two-stage backspace highlights then removes', async () => {
      const onRemove = vi.fn()
      const { getByRole } = render(TagsInput, {
        props: { modelValue: ['a', 'b'], onRemove }
      })
      const input = getByRole('textbox') as HTMLInputElement
      await fireEvent.keyDown(input, { key: 'Backspace' })
      expect(onRemove).not.toHaveBeenCalled()
      await fireEvent.keyDown(input, { key: 'Backspace' })
      expect(onRemove).toHaveBeenCalledWith('b', 1)
    })
  })

  describe('Accessibility', () => {
    it('owns the list containing the active tag after Backspace', async () => {
      const { getByRole, getAllByRole } = render(TagsInput, {
        props: { defaultValue: ['a', 'b'] },
        attrs: { 'aria-label': 'Tags' }
      })
      const input = getByRole('textbox', { name: 'Tags' })
      await fireEvent.keyDown(input, { key: 'Backspace' })
      const activeTag = document.getElementById(input.getAttribute('aria-activedescendant')!)
      expect(activeTag).toBe(getAllByRole('listitem')[1])
      const list = getByRole('list')
      expect(list.id).not.toBe('')
      expect(input).toHaveAttribute('aria-owns', list.id)
      expect(list).toContainElement(activeTag)
    })

    it.each(['{Enter}', ' '])(
      'clears once with %s after Tab and returns focus to the input',
      async (key) => {
        const user = userEvent.setup()
        const onUpdate = vi.fn()
        const onClear = vi.fn()
        const { getByRole, queryByRole, queryAllByRole } = render(TagsInput, {
          props: {
            defaultValue: ['a', 'b'],
            clearable: true,
            'onUpdate:modelValue': onUpdate,
            onClear
          },
          attrs: { 'aria-label': 'Tags' }
        })
        const input = getByRole('textbox', { name: 'Tags' })
        input.focus()
        await user.tab()
        expect(getByRole('button', { name: 'Clear all tags' })).toHaveFocus()
        await user.keyboard(key)
        expect(onUpdate).toHaveBeenCalledExactlyOnceWith([])
        expect(onClear).toHaveBeenCalledTimes(1)
        expect(queryAllByRole('listitem')).toHaveLength(0)
        expect(queryByRole('button', { name: 'Clear all tags' })).not.toBeInTheDocument()
        expect(input).toHaveFocus()
      }
    )

    it('has no a11y violations', async () => {
      const { container, getByRole } = render(TagsInput, {
        props: { modelValue: ['a'], placeholder: 'Add' },
        attrs: { 'aria-label': 'Tags' }
      })
      await fireEvent.keyDown(getByRole('textbox'), { key: 'Backspace' })
      await expectNoA11yViolationsIsolated(container)
    })
  })
})
