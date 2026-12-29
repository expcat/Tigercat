/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { focusFirstInvalidField } from '@expcat/tigercat-core'
import { Checkbox } from '@expcat/tigercat-react/Checkbox'
import { CheckboxGroup } from '@expcat/tigercat-react/CheckboxGroup'
import { Form } from '@expcat/tigercat-react/Form'
import { FormItem } from '@expcat/tigercat-react/FormItem'
import {
  expectNoA11yViolationsIsolated,
  setThemeVariables,
  clearThemeVariables
} from '../utils/react'

const getBox = (container: HTMLElement) =>
  container.querySelector('input[type="checkbox"]') as HTMLInputElement
const getBoxes = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('input[type="checkbox"]')) as HTMLInputElement[]

describe('Checkbox', () => {
  describe('Rendering', () => {
    it('renders the input and label, unchecked by default', () => {
      const { container, getByText } = render(<Checkbox value="option1">Check me</Checkbox>)
      const box = getBox(container)
      expect(box).toBeInTheDocument()
      expect(box).toHaveAttribute('value', 'option1')
      expect(box.checked).toBe(false)
      expect(getByText('Check me')).toBeInTheDocument()
    })

    it('applies custom className to the label', () => {
      const { container } = render(<Checkbox className="custom-checkbox">Custom</Checkbox>)
      expect(container.querySelector('label')).toHaveClass('custom-checkbox')
    })
  })

  describe('Disabled state', () => {
    it('is disabled and does not call onChange when clicked', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()
      const { container } = render(
        <Checkbox disabled onChange={handleChange}>
          Disabled
        </Checkbox>
      )
      const box = getBox(container)
      expect(box).toBeDisabled()
      await user.click(box)
      expect(handleChange).not.toHaveBeenCalled()
    })
  })

  describe('Controlled and uncontrolled', () => {
    it('reflects the controlled checked prop and reacts to changes', () => {
      const { container, rerender } = render(<Checkbox checked={false}>Checkbox</Checkbox>)
      expect(getBox(container).checked).toBe(false)
      rerender(<Checkbox checked>Checkbox</Checkbox>)
      expect(getBox(container).checked).toBe(true)
    })
    it('toggles in uncontrolled mode from defaultChecked', async () => {
      const user = userEvent.setup()
      const { container } = render(<Checkbox defaultChecked={false}>Uncontrolled</Checkbox>)
      const box = getBox(container)
      expect(box.checked).toBe(false)
      await user.click(box)
      expect(box.checked).toBe(true)
      await user.click(box)
      expect(box.checked).toBe(false)
    })

    it('calls onChange with the new checked value and the event', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()
      const { container } = render(<Checkbox onChange={handleChange}>Checkbox</Checkbox>)
      await user.click(getBox(container))
      expect(handleChange.mock.calls[0][0]).toBe(true)
      expect(handleChange.mock.calls[0][1]).toBeDefined()
    })
  })

  describe('Indeterminate state', () => {
    it('reflects and toggles the indeterminate prop', async () => {
      const { container, rerender } = render(<Checkbox indeterminate>Indeterminate</Checkbox>)
      await waitFor(() => expect(getBox(container).indeterminate).toBe(true))
      rerender(<Checkbox indeterminate={false}>Indeterminate</Checkbox>)
      await waitFor(() => expect(getBox(container).indeterminate).toBe(false))
    })
  })

  describe('CheckboxGroup', () => {
    it('inherits group errors without a FormItem and keeps a single invalid owner', () => {
      const { container } = render(
        <>
          <Checkbox status="error">Error reference</Checkbox>
          <CheckboxGroup status="error">
            <Checkbox value="a">A</Checkbox>
            <Checkbox value="b">B</Checkbox>
            <Checkbox value="c" status="default">
              Default
            </Checkbox>
          </CheckboxGroup>
        </>
      )
      const [reference, first, second, explicitDefault] = getBoxes(container)
      const errorVisual = reference.nextElementSibling?.className

      expect.soft(first).toHaveAttribute('aria-invalid', 'true')
      expect(second).not.toHaveAttribute('aria-invalid')
      expect(explicitDefault).not.toHaveAttribute('aria-invalid')
      expect.soft(first.nextElementSibling?.className).toBe(errorVisual)
      expect.soft(second.nextElementSibling?.className).toBe(errorVisual)
      expect(explicitDefault.nextElementSibling?.className).not.toBe(errorVisual)
    })

    it('renders children checkboxes', () => {
      const { container } = render(
        <CheckboxGroup>
          <Checkbox value="a">A</Checkbox>
          <Checkbox value="b">B</Checkbox>
        </CheckboxGroup>
      )
      expect(getBoxes(container)).toHaveLength(2)
    })

    it('renders options when children are omitted', () => {
      const { container, getByText } = render(
        <CheckboxGroup
          defaultValue={['email']}
          options={[
            { label: 'Email', value: 'email' },
            { label: 'SMS', value: 'sms', disabled: true }
          ]}
        />
      )
      const inputs = getBoxes(container)
      expect(inputs).toHaveLength(2)
      expect(getByText('Email')).toBeInTheDocument()
      expect(inputs[0].checked).toBe(true)
      expect(inputs[1]).toBeDisabled()
    })

    it('ignores options when children are present', () => {
      const { container, getByText, queryByText } = render(
        <CheckboxGroup options={[{ label: 'From options', value: 'opt' }]}>
          <Checkbox value="slot">From slot</Checkbox>
        </CheckboxGroup>
      )
      expect(getBoxes(container)).toHaveLength(1)
      expect(getByText('From slot')).toBeInTheDocument()
      expect(queryByText('From options')).not.toBeInTheDocument()
    })

    it('selects and deselects items (uncontrolled)', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()
      const { container } = render(
        <CheckboxGroup defaultValue={['apple']} onChange={handleChange}>
          <Checkbox value="apple">Apple</Checkbox>
          <Checkbox value="banana">Banana</Checkbox>
        </CheckboxGroup>
      )
      const inputs = getBoxes(container)
      expect(inputs[0].checked).toBe(true)
      expect(inputs[1].checked).toBe(false)

      await user.click(inputs[1])
      expect(handleChange).toHaveBeenCalledWith(['apple', 'banana'])

      await user.click(inputs[0])
      expect(handleChange).toHaveBeenLastCalledWith(['banana'])
    })
    it('works as a controlled group', async () => {
      const user = userEvent.setup()
      const TestComponent = () => {
        const [value, setValue] = React.useState<(string | number | boolean)[]>(['apple'])
        return (
          <CheckboxGroup value={value} onChange={setValue}>
            <Checkbox value="apple">Apple</Checkbox>
            <Checkbox value="banana">Banana</Checkbox>
          </CheckboxGroup>
        )
      }
      const { container } = render(<TestComponent />)
      const inputs = getBoxes(container)
      expect(inputs[0].checked).toBe(true)
      await user.click(inputs[1])
      expect(inputs[1].checked).toBe(true)
    })
    it('disables all checkboxes and blocks onChange when the group is disabled', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()
      const { container } = render(
        <CheckboxGroup disabled onChange={handleChange}>
          <Checkbox value="a">A</Checkbox>
          <Checkbox value="b">B</Checkbox>
        </CheckboxGroup>
      )
      const inputs = getBoxes(container)
      inputs.forEach((input) => expect(input).toBeDisabled())
      await user.click(inputs[0])
      expect(handleChange).not.toHaveBeenCalled()
    })
    it('calls onChange with the selected values', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()
      const { container } = render(
        <CheckboxGroup onChange={handleChange}>
          <Checkbox value="a">A</Checkbox>
          <Checkbox value="b">B</Checkbox>
        </CheckboxGroup>
      )
      await user.click(getBoxes(container)[0])
      expect(handleChange).toHaveBeenCalledWith(['a'])
    })

    it('supports a select-all / indeterminate pattern', async () => {
      const user = userEvent.setup()
      const TestComponent = () => {
        const [values, setValues] = React.useState<string[]>([])
        const allOptions = ['a', 'b', 'c']
        const isAllChecked = values.length === allOptions.length
        const isIndeterminate = values.length > 0 && values.length < allOptions.length
        const toggleAll = (checked: boolean) => setValues(checked ? [...allOptions] : [])
        return (
          <div>
            <Checkbox checked={isAllChecked} indeterminate={isIndeterminate} onChange={toggleAll}>
              Select All
            </Checkbox>
            <CheckboxGroup value={values} onChange={setValues}>
              {allOptions.map((opt) => (
                <Checkbox key={opt} value={opt}>
                  {opt}
                </Checkbox>
              ))}
            </CheckboxGroup>
          </div>
        )
      }
      const { container } = render(<TestComponent />)
      const inputs = getBoxes(container)
      const selectAll = inputs[0]
      const options = inputs.slice(1)

      await user.click(selectAll)
      expect(selectAll.checked).toBe(true)
      options.forEach((cb) => expect(cb.checked).toBe(true))

      await user.click(options[0])
      await waitFor(() => expect(selectAll.indeterminate).toBe(true))

      await user.click(selectAll)
      expect(selectAll.checked).toBe(true)
      await waitFor(() => expect(selectAll.indeterminate).toBe(false))
    })
  })

  describe('Accessibility', () => {
    it('preserves aria-required="false" in the DOM and SSR output', () => {
      const checkbox = <Checkbox aria-required="false">Optional</Checkbox>
      const { container } = render(checkbox)

      expect.soft(getBox(container)).toHaveAttribute('aria-required', 'false')
      expect.soft(renderToString(checkbox)).toContain('aria-required="false"')
    })

    it('preserves each grouped checkbox description', () => {
      const { container } = render(
        <CheckboxGroup>
          <Checkbox value="a" aria-describedby="help-a">
            A
          </Checkbox>
          <Checkbox value="b" aria-describedby="help-b">
            B
          </Checkbox>
        </CheckboxGroup>
      )

      const boxes = getBoxes(container)
      expect(boxes[0]).toHaveAttribute('aria-describedby', 'help-a')
      expect(boxes[1]).toHaveAttribute('aria-describedby', 'help-b')
    })

    it('is focusable', () => {
      const { container } = render(<Checkbox>Checkbox</Checkbox>)
      const box = getBox(container)
      box.focus()
      expect(box).toHaveFocus()
    })

    it('has no violations for a standalone checkbox', async () => {
      const { container } = render(<Checkbox>Accessible Checkbox</Checkbox>)
      await expectNoA11yViolationsIsolated(container)
    })

    it('has no violations for a checkbox group', async () => {
      const { container } = render(
        <CheckboxGroup>
          <Checkbox value="a">Option A</Checkbox>
          <Checkbox value="b">Option B</Checkbox>
        </CheckboxGroup>
      )
      await expectNoA11yViolationsIsolated(container)
    })
  })

  describe('FormItem', () => {
    it.each(['options', 'children'] as const)(
      'moves the error owner after removing the first (%s)',
      (source) => {
        const field = (options: { label: string; value: string }[]) => (
          <FormItem error="Choose an option">
            {source === 'options' ? (
              <CheckboxGroup options={options} />
            ) : (
              <CheckboxGroup>
                {options.map((option) => (
                  <Checkbox key={option.value} value={option.value}>
                    {option.label}
                  </Checkbox>
                ))}
              </CheckboxGroup>
            )}
          </FormItem>
        )
        const { container, rerender } = render(
          field([
            { label: 'A', value: 'a' },
            { label: 'B', value: 'b' }
          ])
        )
        const [first, second] = getBoxes(container)
        const errorId = first.getAttribute('aria-describedby')
        expect(first).toHaveAttribute('aria-invalid', 'true')
        expect(second).not.toHaveAttribute('aria-invalid')
        expect(errorId).toBeTruthy()

        rerender(field([{ label: 'B', value: 'b' }]))

        expect(getBoxes(container)).toHaveLength(1)
        expect(getBox(container)).toHaveAttribute('value', 'b')
        expect(getBox(container)).toHaveAttribute('aria-invalid', 'true')
        expect(getBox(container)).toHaveAttribute('aria-describedby', errorId)
      }
    )

    it.each(['options', 'children'] as const)(
      'focuses the first enabled error owner (%s)',
      (source) => {
        const { container } = render(
          <FormItem error="Choose an option">
            {source === 'options' ? (
              <CheckboxGroup
                options={[
                  { label: 'A', value: 'a', disabled: true },
                  { label: 'B', value: 'b' }
                ]}
              />
            ) : (
              <CheckboxGroup options={[{ label: 'Unused', value: 'unused' }]}>
                <Checkbox value="a" disabled>
                  A
                </Checkbox>
                <Checkbox value="b">B</Checkbox>
              </CheckboxGroup>
            )}
          </FormItem>
        )
        const [first, second] = getBoxes(container)

        expect(first).toBeDisabled()
        expect(first).not.toHaveAttribute('aria-invalid')
        expect.soft(second).toHaveAttribute('aria-invalid', 'true')
        expect.soft(second).toHaveAccessibleDescription('Choose an option')
        focusFirstInvalidField(container)
        expect(second).toHaveFocus()
      }
    )

    it('assigns distinct default ids to grouped checkboxes in a named FormItem', () => {
      const { container } = render(
        <Form value={{ tags: [] }}>
          <FormItem name="tags" label="Tags">
            <CheckboxGroup>
              <Checkbox value="a">A</Checkbox>
              <Checkbox value="b">B</Checkbox>
            </CheckboxGroup>
          </FormItem>
        </Form>
      )

      const boxes = getBoxes(container)
      expect(boxes[0].id).toBeTruthy()
      expect(boxes[1].id).toBeTruthy()
      expect(boxes[0].id).not.toBe(boxes[1].id)
    })

    it('reads FormItem when checked is omitted', () => {
      const { container } = render(
        <Form value={{ agree: true }}>
          <FormItem name="agree" label="Agree">
            <Checkbox>Agree</Checkbox>
          </FormItem>
        </Form>
      )
      expect(getBox(container).checked).toBe(true)
    })

    it('reads FormItem array values on CheckboxGroup', () => {
      const { container, getByRole, getByText } = render(
        <Form value={{ tags: ['a'] }}>
          <FormItem name="tags" label="Tags">
            <CheckboxGroup>
              <Checkbox value="a">A</Checkbox>
              <Checkbox value="b">B</Checkbox>
            </CheckboxGroup>
          </FormItem>
        </Form>
      )
      const group = getByRole('group', { name: 'Tags' })
      const label = getByText('Tags', { selector: 'label' })
      expect(label).not.toHaveAttribute('for')
      expect(label.id).toBeTruthy()
      expect(group).toHaveAttribute('aria-labelledby', label.id)
      const boxes = getBoxes(container)
      expect(boxes[0]?.checked).toBe(true)
      expect(boxes[1]?.checked).toBe(false)
    })
  })
})
