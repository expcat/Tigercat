/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { ref, nextTick, defineComponent, h } from 'vue'
import { focusFirstInvalidField } from '@expcat/tigercat-core'
import { Radio } from '@expcat/tigercat-vue/Radio'
import { RadioGroup } from '@expcat/tigercat-vue/RadioGroup'
import { Form } from '@expcat/tigercat-vue/Form'
import { FormItem } from '@expcat/tigercat-vue/FormItem'
import { expectNoA11yViolationsIsolated, setThemeVariables, clearThemeVariables } from '../utils'

const getRadio = (container: HTMLElement) =>
  container.querySelector('input[type="radio"]') as HTMLInputElement
const getRadios = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('input[type="radio"]')) as HTMLInputElement[]

const renderGroup = (template: string, setup?: () => Record<string, unknown>) =>
  render({ components: { RadioGroup, Radio }, template, setup })

describe('Radio', () => {
  describe('Rendering', () => {
    it('should render the input, value and label unchecked by default', () => {
      const { container, getByText } = render(Radio, {
        props: { value: 'option1' },
        slots: { default: 'Option 1' }
      })
      const radio = getRadio(container)
      expect(radio).toBeInTheDocument()
      expect(radio).toHaveAttribute('value', 'option1')
      expect(radio.checked).toBe(false)
      expect(getByText('Option 1')).toBeInTheDocument()
    })
    it('should apply custom className to the label', () => {
      const { container } = render(Radio, {
        props: { value: 'option1', className: 'custom-radio' },
        slots: { default: 'Custom' }
      })
      expect(container.querySelector('label')).toHaveClass('custom-radio')
    })

    it('should apply the name attribute', () => {
      const { container } = render(Radio, {
        props: { value: 'option1', name: 'choice' },
        slots: { default: 'Option 1' }
      })
      expect(getRadio(container)).toHaveAttribute('name', 'choice')
    })

    it('should be disabled when disabled', () => {
      const { container } = render(Radio, {
        props: { value: 'option1', disabled: true },
        slots: { default: 'Disabled' }
      })
      expect(getRadio(container)).toBeDisabled()
    })

    it('should not be disabled when disabled is omitted', () => {
      const { container } = render(Radio, {
        props: { value: 'option1' },
        slots: { default: 'Option 1' }
      })
      const radio = getRadio(container)
      expect(radio).not.toBeDisabled()
      radio.focus()
      expect(radio).toHaveFocus()
    })

    it('should prioritize modelValue over defaultValue', () => {
      const { container } = render(Radio, {
        props: { value: 'option1', modelValue: false, defaultValue: true },
        slots: { default: 'Controlled' }
      })
      expect(getRadio(container).checked).toBe(false)
    })
  })

  describe('Events', () => {
    it('should emit change and update:modelValue with the boolean checked state', async () => {
      const onChange = vi.fn()
      const onUpdate = vi.fn()
      const { container } = render(Radio, {
        props: { value: 'option1', onChange, 'onUpdate:modelValue': onUpdate },
        slots: { default: 'Option 1' }
      })
      await fireEvent.click(getRadio(container))
      expect(onChange).toHaveBeenCalledWith(true, expect.any(Event))
      expect(onUpdate).toHaveBeenCalledWith(true)
    })

    it('should not emit events when disabled', async () => {
      const onChange = vi.fn()
      const { container } = render(Radio, {
        props: { value: 'option1', disabled: true, onChange },
        slots: { default: 'Disabled' }
      })
      await fireEvent.click(getRadio(container))
      expect(onChange).not.toHaveBeenCalled()
    })

    it('does not select on Enter', async () => {
      const onChange = vi.fn()
      const { container } = render(Radio, {
        props: { value: 'option1', onChange },
        slots: { default: 'Option' }
      })
      const radio = getRadio(container)
      radio.focus()
      await fireEvent.keyDown(radio, { key: 'Enter' })
      expect(onChange).not.toHaveBeenCalled()
    })
  })

  describe('v-model binding', () => {
    it('should work with v-model', async () => {
      const Wrapper = defineComponent({
        setup() {
          const checked = ref(false)
          return () =>
            h(
              Radio,
              {
                value: 'option1',
                modelValue: checked.value,
                'onUpdate:modelValue': (v: boolean) => {
                  checked.value = v
                }
              },
              { default: () => `Checked: ${checked.value}` }
            )
        }
      })

      const { container, getByText } = render(Wrapper)
      const radio = getRadio(container)
      expect(radio.checked).toBe(false)
      await fireEvent.click(radio)
      await nextTick()
      expect(radio.checked).toBe(true)
      expect(getByText('Checked: true')).toBeInTheDocument()
    })
  })

  describe('RadioGroup', () => {
    it.each(['options', 'children'] as const)(
      'moves the error owner after removing the selected first (%s)',
      async (source) => {
        const options = ref([
          { label: 'A', value: 'a' },
          { label: 'B', value: 'b' }
        ])
        const { container } = render({
          setup: () => () =>
            h(FormItem, { error: 'Choose an option' }, () =>
              source === 'options'
                ? h(RadioGroup, { defaultValue: 'a', options: options.value })
                : h(RadioGroup, { defaultValue: 'a' }, () =>
                    options.value.map((option) =>
                      h(Radio, { key: option.value, value: option.value }, () => option.label)
                    )
                  )
            )
        })
        await nextTick()
        const [first, second] = getRadios(container)
        const errorId = first.getAttribute('aria-describedby')
        expect(first).toHaveAttribute('aria-invalid', 'true')
        expect(second).not.toHaveAttribute('aria-invalid')
        expect(errorId).toBeTruthy()

        options.value = [{ label: 'B', value: 'b' }]
        await nextTick()

        expect(getRadios(container)).toHaveLength(1)
        expect(getRadio(container)).toHaveAttribute('value', 'b')
        expect(getRadio(container)).toHaveAttribute('aria-invalid', 'true')
        expect(getRadio(container)).toHaveAttribute('aria-describedby', errorId)
      }
    )

    it.each(['options', 'children'] as const)(
      'focuses the first enabled error owner (%s)',
      async (source) => {
        const { container } = render({
          setup: () => () =>
            h(FormItem, { error: 'Choose an option' }, () =>
              source === 'options'
                ? h(RadioGroup, {
                    defaultValue: 'a',
                    options: [
                      { label: 'A', value: 'a', disabled: true },
                      { label: 'B', value: 'b' }
                    ]
                  })
                : h(
                    RadioGroup,
                    { defaultValue: 'a', options: [{ label: 'Unused', value: 'unused' }] },
                    () => [
                      h(Radio, { value: 'a', disabled: true }, () => 'A'),
                      h(Radio, { value: 'b' }, () => 'B')
                    ]
                  )
            )
        })
        await nextTick()
        const [first, second] = getRadios(container)

        expect(first).toBeDisabled()
        expect.soft(first).not.toHaveAttribute('aria-invalid')
        expect.soft(second).toHaveAttribute('aria-invalid', 'true')
        expect.soft(second).toHaveAccessibleDescription('Choose an option')
        focusFirstInvalidField(container)
        expect(second).toHaveFocus()
      }
    )

    it('inherits group errors without a FormItem and keeps a single invalid owner', () => {
      const { container } = renderGroup(`
        <div>
          <Radio value="reference" status="error">Error reference</Radio>
          <RadioGroup status="error">
            <Radio value="a">A</Radio>
            <Radio value="b">B</Radio>
            <Radio value="c" status="default">Default</Radio>
          </RadioGroup>
        </div>
      `)
      const [reference, first, second, explicitDefault] = getRadios(container)
      const errorVisual = reference.nextElementSibling?.className

      expect.soft(first).toHaveAttribute('aria-invalid', 'true')
      expect(second).not.toHaveAttribute('aria-invalid')
      expect(explicitDefault).not.toHaveAttribute('aria-invalid')
      expect.soft(first.nextElementSibling?.className).toBe(errorVisual)
      expect.soft(second.nextElementSibling?.className).toBe(errorVisual)
      expect(explicitDefault.nextElementSibling?.className).not.toBe(errorVisual)
    })

    it('should render children inside a radiogroup', () => {
      const { container } = renderGroup(`
        <RadioGroup>
          <Radio value="a">A</Radio>
          <Radio value="b">B</Radio>
        </RadioGroup>
      `)
      expect(container.querySelector('[role="radiogroup"]')).toBeInTheDocument()
      expect(getRadios(container)).toHaveLength(2)
    })

    it('renders options when the default slot is empty', () => {
      const { container, getByText } = render(RadioGroup, {
        props: {
          options: [
            { label: 'Monthly', value: 'monthly' },
            { label: 'Yearly', value: 'yearly', disabled: true }
          ],
          defaultValue: 'monthly'
        }
      })
      const inputs = getRadios(container)
      expect(inputs).toHaveLength(2)
      expect(getByText('Monthly')).toBeInTheDocument()
      expect(inputs[0].checked).toBe(true)
      expect(inputs[1]).toBeDisabled()
    })

    it('ignores options when children are present', () => {
      const { container, getByText, queryByText } = renderGroup(`
        <RadioGroup :options="[{ label: 'From options', value: 'opt' }]">
          <Radio value="slot">From slot</Radio>
        </RadioGroup>
      `)
      expect(getRadios(container)).toHaveLength(1)
      expect(getByText('From slot')).toBeInTheDocument()
      expect(queryByText('From options')).not.toBeInTheDocument()
    })

    it('should select and switch values (uncontrolled)', async () => {
      const { container } = renderGroup(`
        <RadioGroup default-value="a">
          <Radio value="a">A</Radio>
          <Radio value="b">B</Radio>
        </RadioGroup>
      `)
      const inputs = getRadios(container)
      expect(inputs[0].checked).toBe(true)
      await fireEvent.click(inputs[1])
      expect(inputs[0].checked).toBe(false)
      expect(inputs[1].checked).toBe(true)
    })

    it('should work without a default value', async () => {
      const { container } = renderGroup(`
        <RadioGroup>
          <Radio value="a">A</Radio>
          <Radio value="b">B</Radio>
        </RadioGroup>
      `)
      const inputs = getRadios(container)
      expect(inputs[0].checked).toBe(false)
      await fireEvent.click(inputs[0])
      expect(inputs[0].checked).toBe(true)
    })

    it('keeps the last accepted selection when v-model stops controlling the group', async () => {
      const value = ref<string | undefined>('a')
      const onUpdate = vi.fn((next: string) => {
        value.value = next
      })
      const Wrapper = defineComponent({
        setup() {
          return () =>
            h(
              RadioGroup,
              {
                modelValue: value.value,
                'onUpdate:modelValue': onUpdate
              },
              {
                default: () => [
                  h(Radio, { value: 'a' }, () => 'A'),
                  h(Radio, { value: 'b' }, () => 'B')
                ]
              }
            )
        }
      })

      const { container } = render(Wrapper)
      const inputs = getRadios(container)
      expect(inputs[0].checked).toBe(true)
      await fireEvent.click(inputs[1])
      await nextTick()
      expect(inputs[0].checked).toBe(false)
      expect(inputs[1].checked).toBe(true)

      onUpdate.mockImplementation(() => {})
      await fireEvent.click(inputs[0])
      expect(onUpdate).toHaveBeenLastCalledWith('a')
      expect(inputs[1].checked).toBe(true)

      value.value = 'a'
      value.value = undefined
      await nextTick()
      expect(inputs[1].checked).toBe(true)
      expect(onUpdate.mock.calls).toEqual([['b'], ['a']])
    })

    it('should apply an explicit name to all radios', () => {
      const { container } = renderGroup(`
        <RadioGroup name="my-group">
          <Radio value="a">A</Radio>
          <Radio value="b">B</Radio>
        </RadioGroup>
      `)
      getRadios(container).forEach((input) => {
        expect(input).toHaveAttribute('name', 'my-group')
      })
    })

    it('should auto-generate a shared name when not provided', () => {
      const { container } = renderGroup(`
        <RadioGroup>
          <Radio value="a">A</Radio>
          <Radio value="b">B</Radio>
        </RadioGroup>
      `)
      const inputs = getRadios(container)
      const name = inputs[0].getAttribute('name')
      expect(name).toBeTruthy()
      inputs.forEach((input) => expect(input).toHaveAttribute('name', name))
    })
    it('should not allow selection when the group is disabled', async () => {
      const onChange = vi.fn()
      const Wrapper = defineComponent({
        setup() {
          return () =>
            h(
              RadioGroup,
              { disabled: true, onChange },
              {
                default: () => [
                  h(Radio, { value: 'a' }, () => 'A'),
                  h(Radio, { value: 'b' }, () => 'B')
                ]
              }
            )
        }
      })
      const { container } = render(Wrapper)
      const inputs = getRadios(container)
      inputs.forEach((input) => {
        expect(input).toBeDisabled()
      })
      await fireEvent.click(inputs[0])
      expect(onChange).not.toHaveBeenCalled()
    })

    it('should disable native inputs that omit disabled when the group is disabled', () => {
      const { container } = renderGroup(`
        <RadioGroup disabled>
          <Radio value="a">A</Radio>
          <Radio value="b">B</Radio>
        </RadioGroup>
      `)
      const inputs = getRadios(container)
      expect(inputs).toHaveLength(2)
      inputs.forEach((input) => {
        expect(input).toBeDisabled()
        input.focus()
        expect(input).not.toHaveFocus()
      })
    })

    it('should disable only the child that sets disabled inside a non-disabled group', () => {
      const { container } = renderGroup(`
        <RadioGroup>
          <Radio value="a">A</Radio>
          <Radio value="b" disabled>B</Radio>
          <Radio value="c">C</Radio>
        </RadioGroup>
      `)
      const inputs = getRadios(container)
      expect(inputs[0]).not.toBeDisabled()
      expect(inputs[1]).toBeDisabled()
      expect(inputs[2]).not.toBeDisabled()
    })
    it('should emit change and update:modelValue with the selected value', async () => {
      const onChange = vi.fn()
      const onUpdate = vi.fn()
      const { container } = renderGroup(
        `
        <RadioGroup @change="onChange" @update:modelValue="onUpdate">
          <Radio value="a">A</Radio>
          <Radio value="b">B</Radio>
        </RadioGroup>
      `,
        () => ({ onChange, onUpdate })
      )
      await fireEvent.click(getRadios(container)[1])
      expect(onChange).toHaveBeenCalledWith('b')
      expect(onUpdate).toHaveBeenCalledWith('b')
    })

    it('should move and select with arrow keys, skipping disabled radios', async () => {
      const user = userEvent.setup()
      const { container } = renderGroup(`
        <RadioGroup default-value="a">
          <Radio value="a">A</Radio>
          <Radio value="b" disabled>B</Radio>
          <Radio value="c">C</Radio>
        </RadioGroup>
      `)
      const inputs = getRadios(container)
      inputs[0].focus()
      await user.keyboard('{ArrowDown}')
      expect(inputs[2]).toHaveFocus()
      expect(inputs[2].checked).toBe(true)
    })
  })

  describe('Accessibility', () => {
    it('should be focusable', () => {
      const { container } = render(Radio, {
        props: { value: 'option1' },
        slots: { default: 'Radio' }
      })
      const radio = getRadio(container)
      radio.focus()
      expect(radio).toHaveFocus()
    })

    it('should have no violations for a standalone radio', async () => {
      const { container } = render(Radio, {
        props: { value: 'option1' },
        slots: { default: 'Accessible Radio' }
      })
      await expectNoA11yViolationsIsolated(container)
    })

    it('should have no violations for a radio group', async () => {
      const { container } = renderGroup(`
        <RadioGroup default-value="a">
          <Radio value="a">Option A</Radio>
          <Radio value="b">Option B</Radio>
        </RadioGroup>
      `)
      await expectNoA11yViolationsIsolated(container)
    })
  })

  describe('Edge Cases', () => {
    it('should update the controlled checked state on rerender', async () => {
      const { container, rerender } = render(Radio, {
        props: { value: 'option1', modelValue: true },
        slots: { default: 'Option' }
      })
      expect(getRadio(container).checked).toBe(true)
      await rerender({ value: 'option1', modelValue: false })
      expect(getRadio(container).checked).toBe(false)
    })
  })

  it('reads FormItem on RadioGroup when modelValue is omitted', () => {
    const { container } = render({
      components: { Form, FormItem, Radio, RadioGroup },
      template: `<Form :model-value="{ choice: 'b' }">
        <FormItem name="choice" label="Choice">
          <RadioGroup>
            <Radio value="a">A</Radio>
            <Radio value="b">B</Radio>
          </RadioGroup>
        </FormItem>
      </Form>`
    })
    const radios = getRadios(container)
    expect(radios[0]?.checked).toBe(false)
    expect(radios[1]?.checked).toBe(true)
  })
})
