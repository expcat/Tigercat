/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/vue'
import { h } from 'vue'
import { FormItem } from '@expcat/tigercat-vue/FormItem'
import { InputNumber } from '@expcat/tigercat-vue/InputNumber'
import { expectNoA11yViolationsIsolated } from '../utils'

describe('InputNumber (Vue)', () => {
  const getInput = (container: Element) => container.querySelector('input') as HTMLInputElement
  const stepButton = (name: string) =>
    document.querySelector(`button[aria-label="${name}"]`) as HTMLButtonElement

  describe('Rendering', () => {
    it('renders a decimal spinbutton by default', () => {
      const { container } = render(InputNumber)
      const input = getInput(container)
      expect(input.getAttribute('role')).toBe('spinbutton')
      expect(input.getAttribute('inputmode')).toBe('decimal')
    })

    it('reflects the initial modelValue', () => {
      const { container } = render(InputNumber, { props: { modelValue: 42 } })
      expect(getInput(container).value).toBe('42')
    })

    it('renders the placeholder', () => {
      const { container } = render(InputNumber, { props: { placeholder: 'Enter number' } })
      expect(getInput(container).getAttribute('placeholder')).toBe('Enter number')
    })

    it('renders disabled and readonly states', () => {
      const { container: disabled } = render(InputNumber, {
        props: { disabled: true, modelValue: 5 }
      })
      expect(getInput(disabled).disabled).toBe(true)
      const { container: readonly } = render(InputNumber, {
        props: { readOnly: true, modelValue: 5 }
      })
      expect(getInput(readonly).readOnly).toBe(true)
    })

    it('shows the step controls by default and hides them when controls=false', async () => {
      const { rerender } = render(InputNumber, { props: { modelValue: 5 } })
      expect(stepButton('Increase')).toBeInTheDocument()
      expect(stepButton('Decrease')).toBeInTheDocument()
      await rerender({ modelValue: 5, controls: false })
      expect(screen.queryByLabelText('Increase')).toBeNull()
    })

    it('allows overriding step control aria labels', () => {
      render(InputNumber, {
        props: {
          modelValue: 5,
          incrementAriaLabel: '增加数值',
          decrementAriaLabel: '减少数值'
        }
      })
      expect(stepButton('增加数值')).toBeInTheDocument()
      expect(stepButton('减少数值')).toBeInTheDocument()
    })

    it('formats the display value with precision and via formatter', () => {
      const { container: withPrecision } = render(InputNumber, {
        props: { modelValue: 3.1, precision: 2 }
      })
      expect(getInput(withPrecision).value).toBe('3.10')
      const formatter = (val: number | undefined) => (val !== undefined ? `$ ${val}` : '')
      const parser = (str: string) => Number(str.replace(/\$\s?/g, ''))
      const { container } = render(InputNumber, {
        props: { modelValue: 1000, formatter, parser }
      })
      expect(getInput(container).value).toBe('$ 1000')
    })
  })

  describe('Stepping', () => {
    it.each([
      ['Increase', 6],
      ['Decrease', 4]
    ])('%s emits the value changed by one', async (label, expected) => {
      const { emitted } = render(InputNumber, { props: { modelValue: 5 } })
      await fireEvent.click(stepButton(label))
      expect(emitted()['update:modelValue'][0]).toEqual([expected])
    })
    it('can step an edit away from a committed bound even if the parent rejects it', async () => {
      const { container, emitted } = render(InputNumber, { props: { modelValue: 50, max: 50 } })
      const input = getInput(container)
      const increase = stepButton('Increase')
      expect(increase).toBeDisabled()
      await fireEvent.focus(input)
      await fireEvent.update(input, '42')
      expect(increase).toBeEnabled()
      await fireEvent.click(increase)
      expect(emitted()['update:modelValue']).toEqual([[43]])
      expect(emitted().change).toEqual([[43]])
      expect(input).toHaveValue('50')
      expect(increase).toBeDisabled()
    })
    it.each([
      [5, '$ 50', undefined, '$ 50'],
      [50, '$ 42', [[43]], '43']
    ])(
      'checks a custom draft at pointerdown with a committed value of %i',
      async (start, draft, changes, display) => {
        const parser = vi.fn((text: string) => Number(text.slice(2)))
        const { container, emitted } = render(InputNumber, {
          props: { defaultValue: start, max: 50, parser }
        })
        const input = getInput(container)
        const increase = stepButton('Increase')
        await fireEvent.focus(input)
        await fireEvent.update(input, draft)
        expect(increase).toBeEnabled()
        expect(parser).not.toHaveBeenCalled()
        await fireEvent.pointerDown(increase)
        await fireEvent.pointerUp(increase)
        await fireEvent.click(increase)
        expect(parser.mock.calls).toEqual([[draft]])
        expect(emitted()['update:modelValue']).toEqual(changes)
        expect(emitted().change).toEqual(changes)
        expect(input).toHaveValue(display)
      }
    )
    it.each([
      ['Decrease', { modelValue: 0, min: 0 }],
      ['Increase', { modelValue: 10, max: 10 }]
    ])('disables the %s button at the boundary', (label, props) => {
      render(InputNumber, { props })
      expect((stepButton(label) as HTMLButtonElement).disabled).toBe(true)
    })

    it('repeats from the edited value and skips the click after release', async () => {
      vi.useFakeTimers()
      try {
        const { container, emitted } = render(InputNumber, { props: { modelValue: 0 } })
        const input = getInput(container)
        await fireEvent.focus(input)
        await fireEvent.update(input, '42')
        const increase = stepButton('Increase')
        await fireEvent.pointerDown(increase)
        expect(emitted()['update:modelValue']).toEqual([[43]])
        vi.advanceTimersByTime(450)
        expect(emitted()['update:modelValue']).toEqual([[43], [44], [45]])
        await fireEvent.pointerUp(increase)
        await fireEvent.click(increase)
        vi.advanceTimersByTime(200)
        expect(emitted()['update:modelValue']).toEqual([[43], [44], [45]])
        expect(emitted().change).toEqual([[43], [44], [45]])
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('Keyboard', () => {
    it.each([
      ['ArrowUp', 43],
      ['ArrowDown', 41]
    ])('%s steps an uncommitted edit once', async (key, expected) => {
      const { container, emitted } = render(InputNumber, { props: { defaultValue: 5 } })
      const input = getInput(container)
      await fireEvent.focus(input)
      await fireEvent.update(input, '42')
      expect(emitted()['update:modelValue']).toBeUndefined()
      await fireEvent.keyDown(input, { key })
      expect(emitted()['update:modelValue']).toEqual([[expected]])
      expect(emitted().change).toEqual([[expected]])
      expect(input).toHaveValue(String(expected))
    })

    it('steps the committed value when the edit is empty or incomplete', async () => {
      const { container, emitted } = render(InputNumber, { props: { modelValue: 5 } })
      const input = getInput(container)
      await fireEvent.focus(input)
      for (const value of ['', '-', '.']) {
        await fireEvent.update(input, value)
        await fireEvent.keyDown(input, { key: 'ArrowUp' })
      }
      expect(emitted()['update:modelValue']).toEqual([[6], [6], [6]])
      expect(emitted().change).toEqual([[6], [6], [6]])
    })

    it('leaves IME candidate navigation and confirmation to the browser', async () => {
      const parser = vi.fn(Number)
      const { container, emitted } = render(InputNumber, { props: { defaultValue: 5, parser } })
      const input = getInput(container)
      await fireEvent.focus(input)
      await fireEvent.update(input, '中')
      await fireEvent.keyDown(input, { key: 'ArrowUp', isComposing: true })
      await fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })
      expect(emitted().keydown).toHaveLength(2)
      expect(parser).not.toHaveBeenCalled()
      expect(emitted().change).toBeUndefined()
      expect(emitted()['update:modelValue']).toBeUndefined()
      expect(input).toHaveValue('中')
      await fireEvent.update(input, '42')
      await fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(emitted().change).toEqual([[43]])
    })

    it('ignores the keyboard when keyboard=false', async () => {
      const { container, emitted } = render(InputNumber, {
        props: { modelValue: 5, keyboard: false }
      })
      await fireEvent.keyDown(getInput(container), { key: 'ArrowUp' })
      expect(emitted()['update:modelValue']).toBeFalsy()
    })
  })

  describe('Committing on blur', () => {
    it('commits the typed value on blur', async () => {
      const { container, emitted } = render(InputNumber, { props: { modelValue: 5 } })
      const input = getInput(container)
      await fireEvent.focus(input)
      await fireEvent.update(input, '42')
      await fireEvent.blur(input)
      expect(emitted()['update:modelValue'][0]).toEqual([42])
    })
  })

  describe('Accessibility', () => {
    it('inherits aria-required from a required FormItem', () => {
      render(FormItem, {
        props: { label: 'Quantity', required: true },
        slots: { default: () => h(InputNumber, { modelValue: 5 }) }
      })

      expect(screen.getByRole('spinbutton', { name: 'Quantity' })).toHaveAttribute(
        'aria-required',
        'true'
      )
    })

    it('preserves explicit aria-required in a required FormItem', () => {
      render(FormItem, {
        props: { label: 'Quantity', required: true },
        slots: { default: () => h(InputNumber, { modelValue: 5, 'aria-required': false }) }
      })

      expect(screen.getByRole('spinbutton', { name: 'Quantity' })).toHaveAttribute(
        'aria-required',
        'false'
      )
    })

    it('exposes aria value bounds only when finite', () => {
      const { container: bounded } = render(InputNumber, {
        props: { modelValue: 5, min: 0, max: 100 }
      })
      const boundedInput = getInput(bounded)
      expect(boundedInput.getAttribute('aria-valuemin')).toBe('0')
      expect(boundedInput.getAttribute('aria-valuemax')).toBe('100')
      expect(boundedInput.getAttribute('aria-valuenow')).toBe('5')

      const { container: infinite } = render(InputNumber, { props: { modelValue: 5 } })
      expect(getInput(infinite).hasAttribute('aria-valuemin')).toBe(false)
    })

    it('emits focus and blur events', async () => {
      const { container, emitted } = render(InputNumber)
      const input = getInput(container)
      await fireEvent.focus(input)
      expect(emitted()['focus']).toBeTruthy()
      await fireEvent.blur(input)
      expect(emitted()['blur']).toBeTruthy()
    })

    it('has no accessibility violations', async () => {
      const { container } = render(InputNumber)
      await expectNoA11yViolationsIsolated(container)
    })

    it('forwards leftover attrs onto the spinbutton, not the wrapper', async () => {
      const { container } = render(InputNumber, {
        attrs: {
          'aria-label': 'Quantity',
          'data-testid': 'qty',
          'data-foo': 'bar',
          class: 'extra-wrap'
        }
      })

      const spinbutton = screen.getByRole('spinbutton', { name: 'Quantity' })
      expect(spinbutton).toHaveAttribute('data-testid', 'qty')
      expect(spinbutton).toHaveAttribute('data-foo', 'bar')
      expect(spinbutton).not.toHaveClass('extra-wrap')

      const wrapper = container.firstElementChild as HTMLElement
      expect(wrapper).not.toHaveAttribute('aria-label')
      expect(wrapper).not.toHaveAttribute('data-testid')
      expect(wrapper).not.toHaveAttribute('data-foo')
      expect(wrapper).toHaveClass('extra-wrap')

      expect(stepButton('Increase')).toBeInTheDocument()
      expect(stepButton('Decrease')).toBeInTheDocument()

      await expectNoA11yViolationsIsolated(container)
    })
  })

  describe('precision and keyboard', () => {
    it('steps 0.1 without writing a binary residue', async () => {
      const { emitted } = render(InputNumber, { props: { modelValue: 0.1, step: 0.1 } })
      await fireEvent.click(stepButton('Increase'))
      expect(emitted()['update:modelValue'][0]).toEqual([0.2])
    })

    it('parses and formats a numeric edit when stepping and blurring', async () => {
      const formatter = (val: number | undefined) => (val !== undefined ? `$ ${val}` : '')
      const parser = vi.fn((text: string) => Number(text.replace(/^\$ /, '')))
      const props = { defaultValue: 1000, step: 1, formatter, parser }
      const { container, emitted, rerender } = render(InputNumber, { props })
      const input = getInput(container)
      expect(input.value).toBe('$ 1000')
      await fireEvent.focus(input)
      expect(input.value).toBe('1000')
      await fireEvent.update(input, '$ 4')
      await fireEvent.update(input, '$ 42')
      await rerender({ ...props, placeholder: 'Quantity' })
      await fireEvent.keyDown(input, { key: 'ArrowLeft' })
      expect(parser).not.toHaveBeenCalled()
      await fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(parser.mock.calls).toEqual([['$ 42']])
      expect(emitted()['update:modelValue']).toEqual([[43]])
      expect(input.value).toBe('43')
      await fireEvent.blur(input)
      expect(parser.mock.calls).toEqual([['$ 42'], ['43']])
      expect(input.value).toBe('$ 43')
      expect(emitted().change).toEqual([[43]])
    })
  })
})
