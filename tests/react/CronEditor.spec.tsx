/**
 * @vitest-environment happy-dom
 */

import React from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { CronEditor } from '@expcat/tigercat-react/CronEditor'
import { zhCN } from '../../packages/core/src/utils/i18n/locales/zh-CN'
import { axe, expectNoA11yViolations } from '../utils/react'

describe('CronEditor', () => {
  it('renders an empty unselected editor, not every-minute', () => {
    render(<CronEditor />)

    expect(screen.getByRole('group', { name: 'Cron editor' })).toBeInTheDocument()
    expect(screen.getByLabelText('Cron expression')).toHaveValue('')
    expect(screen.getByLabelText('Minute mode')).toBeDisabled()
    expect(screen.getByLabelText('Minute mode')).toHaveValue('')
  })

  it('uses controlled value', () => {
    render(<CronEditor value="0 12 * * 1" />)

    expect(screen.getByLabelText('Cron expression')).toHaveValue('0 12 * * 1')
    expect(screen.getByLabelText('Hour mode')).toHaveValue('specific')
  })

  it('adds the next run after hydration without overwriting an edit made before hydration', () => {
    const editor = <CronEditor defaultValue="0 9 * * *" name="job" />
    const container = document.createElement('div')
    container.innerHTML = renderToString(editor)
    const summary = container.querySelector('[data-tiger-cron-summary]')
    expect(summary?.textContent).toBe('Runs at minute 0, hour 9, every day, every month.')

    const input = within(container).getByLabelText<HTMLInputElement>('Cron expression')
    input.value = '15 9 * * *'
    document.body.append(container)
    input.focus()

    const onRecoverableError = vi.fn()
    render(editor, { container, hydrate: true, onRecoverableError })

    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(container.querySelector('[data-tiger-cron-summary]')).toBe(summary)
    expect(summary).toHaveTextContent(/^Runs at minute 0, hour 9, every day, every month\. Next /)
    expect(input).toHaveFocus()
    expect(input).toHaveValue('15 9 * * *')
    expect(container.querySelector('input[name="job"]')).toHaveValue('0 9 * * *')
  })

  it('reseeds numeric sticky modes from compatible external token shapes', () => {
    const onChange = vi.fn()
    const onValidate = vi.fn()
    const { container, rerender } = render(
      <CronEditor value="0 2 * * *" name="job" onChange={onChange} onValidate={onValidate} />
    )
    const setExternalValue = (value: string) =>
      rerender(<CronEditor value={value} name="job" onChange={onChange} onValidate={onValidate} />)
    const expectValidExternalValue = (value: string) => {
      expect(screen.getByLabelText('Cron expression')).toHaveValue(value)
      expect(screen.queryByText('Month must use integer values')).not.toBeInTheDocument()
      expect(container.querySelector('input[name="job"]')).toHaveValue(value)
    }

    fireEvent.change(screen.getByLabelText('Month mode'), { target: { value: 'specific' } })
    setExternalValue('0 2 * 1 *')
    setExternalValue('0 2 * * *')
    expectValidExternalValue('0 2 * * *')

    fireEvent.change(screen.getByLabelText('Month mode'), { target: { value: 'range' } })
    setExternalValue('0 2 * 1-12 *')
    setExternalValue('0 2 * * *')
    expectValidExternalValue('0 2 * * *')

    fireEvent.change(screen.getByLabelText('Month mode'), { target: { value: 'specific' } })
    setExternalValue('0 2 * 1 *')
    setExternalValue('0 2 * 1-5 *')
    expectValidExternalValue('0 2 * 1-5 *')

    expect(onChange).not.toHaveBeenCalledWith(null, expect.anything())
    expect(onValidate).not.toHaveBeenCalledWith(expect.objectContaining({ valid: false }))
  })

  it('calls onChange when raw expression changes', () => {
    const onChange = vi.fn()
    render(<CronEditor defaultValue="" onChange={onChange} />)

    fireEvent.change(screen.getByLabelText('Cron expression'), { target: { value: '0 8 * * 1' } })

    expect(onChange).toHaveBeenCalledWith('0 8 * * 1', expect.objectContaining({ valid: true }))
  })

  it('does not write an invalid expression into the form value', () => {
    const onChange = vi.fn()
    const { container } = render(<CronEditor defaultValue="" name="job" onChange={onChange} />)

    fireEvent.change(screen.getByLabelText('Cron expression'), { target: { value: '*/0' } })

    expect(onChange).not.toHaveBeenCalledWith('*/0', expect.anything())
    expect(screen.getByLabelText('Cron expression')).toHaveValue('*/0')
    expect(container.querySelector('input[name="job"]')).toHaveValue('')
    const live = container.querySelector('[aria-live="polite"]')
    expect(live).toBeTruthy()
    expect(live).not.toHaveAttribute('role', 'alert')
  })

  it('shows validation errors for invalid expression', () => {
    render(<CronEditor value="60 * * * *" />)

    expect(screen.getByText('Minute must be between 0 and 59')).toBeInTheDocument()
  })

  it('applies presets', () => {
    const onChange = vi.fn()
    render(<CronEditor defaultValue="" onChange={onChange} />)

    fireEvent.change(screen.getByLabelText('Cron preset'), { target: { value: '0 0 * * *' } })

    expect(onChange).toHaveBeenCalledWith('0 0 * * *', expect.objectContaining({ valid: true }))
  })

  it('uses ConfigProvider locale for fields, presets, aria, and validation', () => {
    render(
      <ConfigProvider locale={zhCN}>
        <CronEditor value="60 * * * *" />
      </ConfigProvider>
    )

    expect(screen.getByRole('group', { name: 'Cron 表达式编辑器' })).toBeInTheDocument()
    expect(screen.getByLabelText('Cron 表达式')).toHaveValue('60 * * * *')
    expect(screen.getByLabelText('分钟模式')).toHaveValue('specific')
    expect(screen.getByLabelText('分钟值')).toHaveValue('60')
    expect(screen.getByLabelText('Cron 预设')).toHaveTextContent('选择预设')
    expect(screen.getByLabelText('Cron 预设')).toHaveTextContent('每天')
    expect(screen.getByText('分钟必须在 0 到 59 之间')).toBeInTheDocument()
  })

  it('updates field mode and step', () => {
    const onChange = vi.fn()
    render(<CronEditor defaultValue="* * * * *" onChange={onChange} />)

    fireEvent.change(screen.getByLabelText('Minute mode'), { target: { value: 'every' } })
    expect(onChange).toHaveBeenLastCalledWith(
      '*/1 * * * *',
      expect.objectContaining({ valid: true })
    )
    fireEvent.change(screen.getByLabelText('Minute step'), { target: { value: '15' } })
    expect(onChange).toHaveBeenLastCalledWith(
      '*/15 * * * *',
      expect.objectContaining({ valid: true })
    )
  })

  it('invalidates a numeric draft on blur and recovers when corrected', () => {
    const onChange = vi.fn()
    const onValidate = vi.fn()
    const { container } = render(
      <CronEditor defaultValue="0 2 * * *" name="job" onChange={onChange} onValidate={onValidate} />
    )
    const input = screen.getByLabelText('Minute value')

    fireEvent.change(input, { target: { value: 'bad' } })
    expect(onValidate).not.toHaveBeenCalled()
    fireEvent.blur(input)

    const invalid = expect.objectContaining({
      valid: false,
      issues: [expect.objectContaining({ field: 'minute' })]
    })
    expect(onValidate).toHaveBeenLastCalledWith(invalid)
    expect(onChange).toHaveBeenLastCalledWith(null, invalid)
    expect(screen.getByText('Minute must use integer values')).toBeInTheDocument()
    expect(container.querySelector('input[name="job"]')).toHaveValue('')

    fireEvent.change(input, { target: { value: '5' } })
    expect(screen.queryByText('Minute must use integer values')).not.toBeInTheDocument()
    expect(onValidate).toHaveBeenLastCalledWith(expect.objectContaining({ valid: true }))
    expect(onChange).toHaveBeenLastCalledWith('5 2 * * *', expect.objectContaining({ valid: true }))
    expect(container.querySelector('input[name="job"]')).toHaveValue('5 2 * * *')

    fireEvent.change(input, { target: { value: '' } })
    expect(screen.getByText('Minute must use integer values')).toBeInTheDocument()
    expect(container.querySelector('input[name="job"]')).toHaveValue('')
    fireEvent.blur(input)
    expect(onChange).toHaveBeenLastCalledWith(null, invalid)
    expect(screen.getByText('Minute must use integer values')).toBeInTheDocument()
  })

  it('keeps an unfinished field draft when another field commits', () => {
    render(<CronEditor defaultValue="*/5 1 * * *" />)

    fireEvent.change(screen.getByLabelText('Minute step'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Hour value'), { target: { value: '2' } })

    expect(screen.getByLabelText('Cron expression')).toHaveValue('*/5 2 * * *')
    expect(screen.getByLabelText('Minute step')).toHaveValue('')
  })

  it('reseeds all fields when the external value changes', () => {
    const { rerender } = render(<CronEditor value="*/5 1 * * *" />)
    expect(screen.getByLabelText('Hour value')).toHaveValue('1')

    rerender(<CronEditor value="*/10 3 * * *" />)

    expect(screen.getByLabelText('Minute step')).toHaveValue('10')
    expect(screen.getByLabelText('Hour value')).toHaveValue('3')
  })

  it('supports range editing', () => {
    const onChange = vi.fn()
    render(<CronEditor defaultValue="* * * * *" onChange={onChange} />)

    fireEvent.change(screen.getByLabelText('Hour mode'), { target: { value: 'range' } })
    fireEvent.change(screen.getByLabelText('Hour range start'), { target: { value: '9' } })
    fireEvent.change(screen.getByLabelText('Hour range end'), { target: { value: '18' } })

    expect(onChange).toHaveBeenLastCalledWith(
      '* 9-18 * * *',
      expect.objectContaining({ valid: true })
    )
  })

  it('disables controls when disabled', () => {
    render(<CronEditor disabled />)

    expect(screen.getByLabelText('Cron expression')).toBeDisabled()
    expect(screen.getByLabelText('Cron preset')).toBeDisabled()
  })

  it('applies size and className', () => {
    const { container } = render(<CronEditor className="job-schedule" size="lg" />)

    expect(container.querySelector('.job-schedule')).toBeInTheDocument()
    expect(screen.getByLabelText('Cron expression').className).toContain('h-10')
  })

  it('has no accessibility violations for an invalid expression', async () => {
    const { container } = render(<CronEditor value="60 * * * *" />)

    await expectNoA11yViolations(container)
  })

  describe('Edge Cases and Boundary', () => {
    it('hides preset select when presets are empty', () => {
      render(<CronEditor presets={[]} />)

      expect(screen.queryByLabelText('Cron preset')).not.toBeInTheDocument()
    })

    it('keeps read-only controls focusable without changing the value', async () => {
      const onChange = vi.fn()
      render(<CronEditor readOnly value="* * * * *" onChange={onChange} />)

      const group = screen.getByRole('group', { name: 'Cron editor' })
      expect(group).not.toHaveAttribute('aria-readonly')
      expect(screen.getByLabelText('Cron expression')).toHaveAttribute('readonly')
      expect(screen.getByLabelText('Cron expression')).not.toBeDisabled()
      expect(screen.getByLabelText('Cron preset')).not.toBeDisabled()
      expect(screen.getByLabelText('Minute mode')).not.toBeDisabled()
      fireEvent.change(screen.getByLabelText('Minute mode'), { target: { value: 'every' } })
      expect(onChange).not.toHaveBeenCalled()
      expect(screen.getByLabelText('Cron expression')).toHaveValue('* * * * *')
      const results = await axe(group, { runOnly: ['aria-allowed-attr'] })
      expect(results.violations).toEqual([])
    })

    it('keeps custom mode when switching from any', () => {
      render(<CronEditor defaultValue="* * * * *" />)

      fireEvent.change(screen.getByLabelText('Minute mode'), { target: { value: 'custom' } })
      expect(screen.getByLabelText('Minute mode')).toHaveValue('custom')
      const custom = screen.getByLabelText('Minute custom value')
      fireEvent.change(custom, { target: { value: '1,15,30' } })
      expect(screen.getByLabelText('Cron expression')).toHaveValue('1,15,30 * * * *')
    })

    it('does not rewrite a 6-field expression when a column changes', () => {
      const onChange = vi.fn()
      render(<CronEditor value="0 0 0 * * *" onChange={onChange} />)

      expect(screen.getByLabelText('Minute mode')).toBeDisabled()
      expect(screen.getByLabelText('Minute mode')).toHaveValue('')
      fireEvent.change(screen.getByLabelText('Minute mode'), { target: { value: 'specific' } })
      expect(onChange).not.toHaveBeenCalled()
      expect(screen.getByLabelText('Cron expression')).toHaveValue('0 0 0 * * *')
    })

    it('reports invalid custom field values', () => {
      render(<CronEditor value="* * * * MON" />)

      expect(
        screen.getByText('Weekday must be *, a number, a range, a step, or a comma list')
      ).toBeInTheDocument()
      expect(screen.getByLabelText('Weekday custom value')).toHaveValue('MON')
    })
  })
})
