import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { FormItem } from '@expcat/tigercat-react/FormItem'
import { InputNumber } from '@expcat/tigercat-react/InputNumber'
import { expectNoA11yViolationsIsolated } from '../utils/react'

describe('InputNumber (React)', () => {
  const getInput = (container: HTMLElement) => container.querySelector('input') as HTMLInputElement
  const stepButton = (name: string) =>
    document.querySelector(`button[aria-label="${name}"]`) as HTMLButtonElement

  describe('Rendering', () => {
    it('renders a decimal spinbutton by default', () => {
      const { container } = render(<InputNumber />)
      const input = getInput(container)
      expect(input.getAttribute('role')).toBe('spinbutton')
      expect(input.getAttribute('inputmode')).toBe('decimal')
    })

    it('reflects a controlled value and an uncontrolled defaultValue', () => {
      const { container: controlled } = render(<InputNumber value={42} />)
      expect(getInput(controlled).value).toBe('42')
      const { container: uncontrolled } = render(<InputNumber defaultValue={10} />)
      expect(getInput(uncontrolled).value).toBe('10')
    })

    it('renders the placeholder', () => {
      const { container } = render(<InputNumber placeholder="Enter number" />)
      expect(getInput(container).getAttribute('placeholder')).toBe('Enter number')
    })

    it('renders disabled and readonly states', () => {
      const { container: disabled } = render(<InputNumber disabled value={5} />)
      expect(getInput(disabled).disabled).toBe(true)
      const { container: readonly } = render(<InputNumber readOnly value={5} />)
      expect(getInput(readonly).readOnly).toBe(true)
    })

    it('shows the step controls by default and hides them when controls=false', () => {
      const { rerender } = render(<InputNumber value={5} />)
      expect(stepButton('Increase')).toBeInTheDocument()
      expect(stepButton('Decrease')).toBeInTheDocument()
      rerender(<InputNumber value={5} controls={false} />)
      expect(screen.queryByLabelText('Increase')).toBeNull()
    })

    it('allows overriding step control aria labels', () => {
      render(<InputNumber value={5} incrementAriaLabel="增加数值" decrementAriaLabel="减少数值" />)
      expect(stepButton('增加数值')).toBeInTheDocument()
      expect(stepButton('减少数值')).toBeInTheDocument()
    })

    it('formats the display value with precision and via formatter', () => {
      const { container: withPrecision } = render(<InputNumber value={3.1} precision={2} />)
      expect(getInput(withPrecision).value).toBe('3.10')
      const formatter = (val: number | undefined) => (val !== undefined ? `$ ${val}` : '')
      const parser = (str: string) => Number(str.replace(/\$\s?/g, ''))
      const { container } = render(
        <InputNumber value={1000} formatter={formatter} parser={parser} />
      )
      expect(getInput(container).value).toBe('$ 1000')
    })
  })

  describe('Stepping', () => {
    it.each([
      ['Increase', 6],
      ['Decrease', 4]
    ])('%s changes the value by one', async (label, expected) => {
      const onChange = vi.fn()
      render(<InputNumber defaultValue={5} onChange={onChange} />)
      await userEvent.click(stepButton(label))
      expect(onChange).toHaveBeenCalledWith(expected)
    })
    it('can step an edit away from a committed bound even if the parent rejects it', async () => {
      const onChange = vi.fn()
      const { container } = render(<InputNumber value={50} max={50} onChange={onChange} />)
      const input = getInput(container)
      const increase = stepButton('Increase')
      expect(increase).toBeDisabled()
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: '42' } })
      expect(increase).toBeEnabled()
      await userEvent.click(increase)
      expect(onChange.mock.calls).toEqual([[43]])
      expect(input).toHaveValue('50')
      expect(increase).toBeDisabled()
    })
    it.each([
      [5, '$ 50', [], '$ 50'],
      [50, '$ 42', [[43]], '43']
    ])(
      'checks a custom draft at pointerdown with a committed value of %i',
      (start, draft, changes, display) => {
        const parser = vi.fn((text: string) => Number(text.slice(2)))
        const onChange = vi.fn()
        const { container } = render(
          <InputNumber defaultValue={start} max={50} parser={parser} onChange={onChange} />
        )
        const input = getInput(container)
        const increase = stepButton('Increase')
        fireEvent.focus(input)
        fireEvent.change(input, { target: { value: draft } })
        expect(increase).toBeEnabled()
        expect(parser).not.toHaveBeenCalled()
        fireEvent.pointerDown(increase)
        fireEvent.pointerUp(increase)
        fireEvent.click(increase)
        expect(parser.mock.calls).toEqual([[draft]])
        expect(onChange.mock.calls).toEqual(changes)
        expect(input).toHaveValue(display)
      }
    )
    it('repeats from the edited value and skips the click after release', () => {
      vi.useFakeTimers()
      try {
        const onChange = vi.fn()
        const { container } = render(<InputNumber defaultValue={0} onChange={onChange} />)
        const input = getInput(container)
        fireEvent.focus(input)
        fireEvent.change(input, { target: { value: '42' } })
        const increase = stepButton('Increase')
        fireEvent.pointerDown(increase)
        expect(onChange.mock.calls).toEqual([[43]])
        act(() => vi.advanceTimersByTime(450))
        expect(onChange.mock.calls).toEqual([[43], [44], [45]])
        fireEvent.pointerUp(increase)
        fireEvent.click(increase)
        act(() => vi.advanceTimersByTime(200))
        expect(onChange.mock.calls).toEqual([[43], [44], [45]])
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('Keyboard', () => {
    it.each([
      ['ArrowUp', 43],
      ['ArrowDown', 41]
    ])('%s steps an uncommitted edit once', (key, expected) => {
      const onChange = vi.fn()
      const { container } = render(<InputNumber defaultValue={5} onChange={onChange} />)
      const input = getInput(container)
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: '42' } })
      expect(onChange).not.toHaveBeenCalled()
      fireEvent.keyDown(input, { key })
      expect(onChange.mock.calls).toEqual([[expected]])
      expect(input).toHaveValue(String(expected))
    })

    it('steps the committed value when the edit is empty or incomplete', () => {
      const onChange = vi.fn()
      const { container } = render(<InputNumber value={5} onChange={onChange} />)
      const input = getInput(container)
      fireEvent.focus(input)
      for (const value of ['', '-', '.']) {
        fireEvent.change(input, { target: { value } })
        fireEvent.keyDown(input, { key: 'ArrowUp' })
      }
      expect(onChange.mock.calls).toEqual([[6], [6], [6]])
    })

    it('leaves IME candidate navigation and confirmation to the browser', () => {
      const parser = vi.fn(Number)
      const onChange = vi.fn()
      const onKeyDown = vi.fn()
      const { container } = render(
        <InputNumber defaultValue={5} parser={parser} onChange={onChange} onKeyDown={onKeyDown} />
      )
      const input = getInput(container)
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: '中' } })
      expect(fireEvent.keyDown(input, { key: 'ArrowUp', isComposing: true })).toBe(true)
      fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })
      expect(onKeyDown).toHaveBeenCalledTimes(2)
      expect(parser).not.toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()
      expect(input).toHaveValue('中')
      fireEvent.change(input, { target: { value: '42' } })
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(onChange.mock.calls).toEqual([[43]])
    })

    it('ignores the keyboard when keyboard=false', () => {
      const onChange = vi.fn()
      const { container } = render(
        <InputNumber defaultValue={5} keyboard={false} onChange={onChange} />
      )
      fireEvent.keyDown(getInput(container), { key: 'ArrowUp' })
      expect(onChange).not.toHaveBeenCalled()
    })
  })

  describe('Committing on blur', () => {
    it('commits the typed value on blur', async () => {
      const onChange = vi.fn()
      const { container } = render(<InputNumber defaultValue={5} onChange={onChange} />)
      const input = getInput(container)
      await userEvent.clear(input)
      await userEvent.type(input, '42')
      fireEvent.blur(input)
      expect(onChange).toHaveBeenCalledWith(42)
    })
  })

  describe('Accessibility', () => {
    it('inherits aria-required from a required FormItem', () => {
      render(
        <FormItem label="Quantity" required>
          <InputNumber value={5} />
        </FormItem>
      )

      expect(screen.getByRole('spinbutton', { name: 'Quantity' })).toHaveAttribute(
        'aria-required',
        'true'
      )
    })

    it('preserves explicit aria-required in a required FormItem', () => {
      render(
        <FormItem label="Quantity" required>
          <InputNumber value={5} aria-required={false} />
        </FormItem>
      )

      expect(screen.getByRole('spinbutton', { name: 'Quantity' })).toHaveAttribute(
        'aria-required',
        'false'
      )
    })

    it('exposes aria value bounds only when finite', () => {
      const { container: bounded } = render(<InputNumber value={5} min={0} max={100} />)
      const boundedInput = getInput(bounded)
      expect(boundedInput.getAttribute('aria-valuemin')).toBe('0')
      expect(boundedInput.getAttribute('aria-valuemax')).toBe('100')
      expect(boundedInput.getAttribute('aria-valuenow')).toBe('5')

      const { container: infinite } = render(<InputNumber value={5} />)
      expect(getInput(infinite).hasAttribute('aria-valuemin')).toBe(false)
    })

    it('calls onFocus and onBlur', () => {
      const onFocus = vi.fn()
      const onBlur = vi.fn()
      const { container } = render(<InputNumber onFocus={onFocus} onBlur={onBlur} />)
      const input = getInput(container)
      fireEvent.focus(input)
      expect(onFocus).toHaveBeenCalled()
      fireEvent.blur(input)
      expect(onBlur).toHaveBeenCalled()
    })

    it('has no accessibility violations', async () => {
      const { container } = render(<InputNumber />)
      await expectNoA11yViolationsIsolated(container)
    })

    it('forwards leftover attrs onto the spinbutton, not the wrapper', async () => {
      const { container } = render(
        <InputNumber
          aria-label="Quantity"
          data-testid="qty"
          data-foo="bar"
          className="extra-wrap"
        />
      )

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

  describe('precision, keyboard, ref', () => {
    it('steps 0.1 without writing a binary residue', async () => {
      const onChange = vi.fn()
      render(<InputNumber defaultValue={0.1} step={0.1} onChange={onChange} />)
      await userEvent.click(stepButton('Increase'))
      expect(onChange).toHaveBeenCalledWith(0.2)
    })

    it('parses and formats a numeric edit when stepping and blurring', () => {
      const onChange = vi.fn()
      const formatter = (val: number | undefined) => (val !== undefined ? `$ ${val}` : '')
      const parser = vi.fn((text: string) => Number(text.replace(/^\$ /, '')))
      const props = { defaultValue: 1000, step: 1, formatter, parser, onChange }
      const { container, rerender } = render(<InputNumber {...props} />)
      const input = getInput(container)
      expect(input.value).toBe('$ 1000')
      fireEvent.focus(input)
      expect(input.value).toBe('1000')
      fireEvent.change(input, { target: { value: '$ 4' } })
      fireEvent.change(input, { target: { value: '$ 42' } })
      rerender(<InputNumber {...props} placeholder="Quantity" />)
      fireEvent.keyDown(input, { key: 'ArrowLeft' })
      expect(parser).not.toHaveBeenCalled()
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(parser.mock.calls).toEqual([['$ 42']])
      expect(onChange.mock.calls).toEqual([[43]])
      expect(input.value).toBe('43')
      fireEvent.blur(input)
      expect(parser.mock.calls).toEqual([['$ 42'], ['43']])
      expect(input.value).toBe('$ 43')
      expect(onChange.mock.calls).toEqual([[43]])
    })

    it('moves Home/End to min/max', () => {
      const onChange = vi.fn()
      const { container } = render(
        <InputNumber defaultValue={4} min={0} max={10} onChange={onChange} />
      )
      const input = getInput(container)
      fireEvent.keyDown(input, { key: 'End' })
      expect(onChange).toHaveBeenCalledWith(10)
      fireEvent.keyDown(input, { key: 'Home' })
      expect(onChange).toHaveBeenCalledWith(0)
    })

    it('forwards a ref to the native input', () => {
      const ref = React.createRef<HTMLInputElement>()
      render(<InputNumber ref={ref} aria-label="qty" />)
      expect(ref.current).toBeInstanceOf(HTMLInputElement)
      ref.current?.focus()
      expect(ref.current).toHaveFocus()
    })
  })
})
