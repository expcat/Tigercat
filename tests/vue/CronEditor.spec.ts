/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/vue'
import { createSSRApp, h, nextTick } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { CronEditor } from '@expcat/tigercat-vue/CronEditor'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { axe, expectNoA11yViolations, renderWithProps } from '../utils'

describe('CronEditor', () => {
  it('renders an empty unselected editor, not every-minute', () => {
    renderWithProps(CronEditor, {})

    expect(screen.getByRole('group', { name: 'Cron editor' })).toBeInTheDocument()
    expect(screen.getByLabelText('Cron expression')).toHaveValue('')
    expect(screen.getByLabelText('Minute mode')).toBeDisabled()
    expect(screen.getByLabelText('Minute mode')).toHaveValue('')
  })

  it('uses modelValue', () => {
    renderWithProps(CronEditor, { modelValue: '0 12 * * 1' })

    expect(screen.getByLabelText('Cron expression')).toHaveValue('0 12 * * 1')
    expect(screen.getByLabelText('Hour mode')).toHaveValue('specific')
  })

  it('adds the next run after hydration while preserving the focused editor and form value', async () => {
    const app = createSSRApp(CronEditor, { defaultValue: '0 9 * * *', name: 'job' })
    const warnHandler = vi.fn()
    app.config.warnHandler = warnHandler
    const container = document.createElement('div')
    container.innerHTML = await renderToString(app)
    const summary = container.querySelector('[data-tiger-cron-summary]')
    const ruleSummary = 'Runs at minute 0, hour 9, every day, every month.'
    expect(summary?.textContent).toBe(ruleSummary)

    const input = within(container).getByLabelText('Cron expression')
    document.body.append(container)
    input.focus()
    app.mount(container)
    try {
      expect(summary?.textContent).toBe(ruleSummary)
      await nextTick()

      expect(warnHandler).not.toHaveBeenCalled()
      expect(container.querySelector('[data-tiger-cron-summary]')).toBe(summary)
      expect(summary?.textContent).toContain(`${ruleSummary} Next `)
      expect(input).toHaveFocus()
      expect(input).toHaveValue('0 9 * * *')
      expect(container.querySelector('input[name="job"]')).toHaveValue('0 9 * * *')
    } finally {
      app.unmount()
      container.remove()
    }
  })

  it('reseeds numeric sticky modes from compatible external token shapes', async () => {
    const onUpdate = vi.fn()
    const onValidate = vi.fn()
    const props = { name: 'job', 'onUpdate:modelValue': onUpdate, onValidate }
    const { container, rerender } = render(CronEditor, {
      props: { ...props, modelValue: '0 2 * * *' }
    })
    const setExternalValue = (modelValue: string) => rerender({ ...props, modelValue })
    const expectValidExternalValue = (value: string) => {
      expect(screen.getByLabelText('Cron expression')).toHaveValue(value)
      expect(screen.queryByText('Month must use integer values')).not.toBeInTheDocument()
      expect(container.querySelector('input[name="job"]')).toHaveValue(value)
    }

    await fireEvent.update(screen.getByLabelText('Month mode'), 'specific')
    await setExternalValue('0 2 * 1 *')
    await setExternalValue('0 2 * * *')
    expectValidExternalValue('0 2 * * *')

    await fireEvent.update(screen.getByLabelText('Month mode'), 'range')
    await setExternalValue('0 2 * 1-12 *')
    await setExternalValue('0 2 * * *')
    expectValidExternalValue('0 2 * * *')

    await fireEvent.update(screen.getByLabelText('Month mode'), 'specific')
    await setExternalValue('0 2 * 1 *')
    await setExternalValue('0 2 * 1-5 *')
    expectValidExternalValue('0 2 * 1-5 *')

    expect(onUpdate).not.toHaveBeenCalledWith(null)
    expect(onValidate).not.toHaveBeenCalledWith(expect.objectContaining({ valid: false }))
  })

  it('keeps the controlled expression when the parent rejects a preset', async () => {
    const onUpdate = vi.fn()
    const { container } = render(CronEditor, {
      props: { modelValue: '0 9 * * 1-5', name: 'job', 'onUpdate:modelValue': onUpdate }
    })
    await fireEvent.change(screen.getByLabelText('Cron preset'), {
      target: { value: '0 0 * * *' }
    })
    expect(onUpdate).toHaveBeenCalledWith('0 0 * * *')
    expect(screen.getByLabelText('Cron expression')).toHaveValue('0 9 * * 1-5')
    expect(screen.getByLabelText('Cron preset')).toHaveValue('')
    expect(container.querySelector('input[name="job"]')).toHaveValue('0 9 * * 1-5')
  })

  it('emits update:modelValue when raw expression changes', async () => {
    const onUpdate = vi.fn()
    render(CronEditor, {
      props: { defaultValue: '', 'onUpdate:modelValue': onUpdate }
    })

    await fireEvent.update(screen.getByLabelText('Cron expression'), '0 8 * * 1')

    expect(onUpdate).toHaveBeenCalledWith('0 8 * * 1')
  })

  it('keeps invalid text out of the form value', async () => {
    const onUpdate = vi.fn()
    const { container } = render(CronEditor, {
      props: { defaultValue: '', name: 'job', 'onUpdate:modelValue': onUpdate }
    })

    await fireEvent.update(screen.getByLabelText('Cron expression'), '*/0')

    expect(onUpdate).not.toHaveBeenCalledWith('*/0')
    expect(screen.getByLabelText('Cron expression')).toHaveValue('*/0')
    expect(container.querySelector('input[name="job"]')).toHaveValue('')
    const live = container.querySelector('[aria-live="polite"]')
    expect(live).toBeTruthy()
    expect(live).not.toHaveAttribute('role', 'alert')
  })

  it('shows validation errors for invalid expression', () => {
    renderWithProps(CronEditor, { modelValue: '60 * * * *' })

    expect(screen.getByText('Minute must be between 0 and 59')).toBeInTheDocument()
  })

  it('applies presets', async () => {
    const onUpdate = vi.fn()
    render(CronEditor, { props: { 'onUpdate:modelValue': onUpdate } })

    await fireEvent.update(screen.getByLabelText('Cron preset'), '0 0 * * *')

    expect(onUpdate).toHaveBeenCalledWith('0 0 * * *')
  })

  it('uses ConfigProvider locale for fields, presets, aria, and validation', () => {
    render({
      render() {
        return h(ConfigProvider, { locale: zhCN }, () =>
          h(CronEditor, { modelValue: '60 * * * *' })
        )
      }
    })

    expect(screen.getByRole('group', { name: 'Cron 表达式编辑器' })).toBeInTheDocument()
    expect(screen.getByLabelText('Cron 表达式')).toHaveValue('60 * * * *')
    expect(screen.getByLabelText('分钟模式')).toHaveValue('specific')
    expect(screen.getByLabelText('分钟值')).toHaveValue('60')
    expect(screen.getByLabelText('Cron 预设')).toHaveTextContent('选择预设')
    expect(screen.getByLabelText('Cron 预设')).toHaveTextContent('每天')
    expect(screen.getByText('分钟必须在 0 到 59 之间')).toBeInTheDocument()
  })

  it('updates field mode and step', async () => {
    const onUpdate = vi.fn()
    render(CronEditor, { props: { defaultValue: '* * * * *', 'onUpdate:modelValue': onUpdate } })

    await fireEvent.update(screen.getByLabelText('Minute mode'), 'every')
    expect(onUpdate).toHaveBeenLastCalledWith('*/1 * * * *')
    await fireEvent.update(screen.getByLabelText('Minute step'), '15')
    expect(onUpdate).toHaveBeenLastCalledWith('*/15 * * * *')
  })

  it('invalidates a numeric draft on blur and recovers when corrected', async () => {
    const onUpdate = vi.fn()
    const onValidate = vi.fn()
    const { container } = render(CronEditor, {
      props: {
        defaultValue: '0 2 * * *',
        name: 'job',
        'onUpdate:modelValue': onUpdate,
        onValidate
      }
    })
    const input = screen.getByLabelText('Minute value')

    await fireEvent.update(input, 'bad')
    expect(onValidate).not.toHaveBeenCalled()
    await fireEvent.blur(input)

    const invalid = expect.objectContaining({
      valid: false,
      issues: [expect.objectContaining({ field: 'minute' })]
    })
    expect(onValidate).toHaveBeenLastCalledWith(invalid)
    expect(onUpdate).toHaveBeenLastCalledWith(null)
    expect(screen.getByText('Minute must use integer values')).toBeInTheDocument()
    expect(container.querySelector('input[name="job"]')).toHaveValue('')

    await fireEvent.update(input, '5')
    expect(screen.queryByText('Minute must use integer values')).not.toBeInTheDocument()
    expect(onValidate).toHaveBeenLastCalledWith(expect.objectContaining({ valid: true }))
    expect(onUpdate).toHaveBeenLastCalledWith('5 2 * * *')
    expect(container.querySelector('input[name="job"]')).toHaveValue('5 2 * * *')

    await fireEvent.update(input, '')
    expect(screen.getByText('Minute must use integer values')).toBeInTheDocument()
    expect(container.querySelector('input[name="job"]')).toHaveValue('')
    await fireEvent.blur(input)
    expect(onUpdate).toHaveBeenLastCalledWith(null)
    expect(screen.getByText('Minute must use integer values')).toBeInTheDocument()
  })

  it('supports range editing', async () => {
    const onUpdate = vi.fn()
    render(CronEditor, { props: { defaultValue: '* * * * *', 'onUpdate:modelValue': onUpdate } })

    await fireEvent.update(screen.getByLabelText('Hour mode'), 'range')
    await fireEvent.update(screen.getByLabelText('Hour range start'), '9')
    await fireEvent.update(screen.getByLabelText('Hour range end'), '18')

    expect(onUpdate).toHaveBeenLastCalledWith('* 9-18 * * *')
  })

  it('disables controls when disabled', () => {
    renderWithProps(CronEditor, { disabled: true })

    expect(screen.getByLabelText('Cron expression')).toBeDisabled()
    expect(screen.getByLabelText('Cron preset')).toBeDisabled()
  })

  it('applies size and class', () => {
    const { container } = renderWithProps(CronEditor, { class: 'job-schedule', size: 'lg' })

    expect(container.querySelector('.job-schedule')).toBeInTheDocument()
    expect(screen.getByLabelText('Cron expression').className).toContain('h-10')
  })

  it('has no accessibility violations for an invalid expression', async () => {
    const { container } = renderWithProps(CronEditor, { modelValue: '60 * * * *' })

    await expectNoA11yViolations(container)
  })

  describe('Edge Cases and Boundary', () => {
    it('hides preset select when presets are empty', () => {
      renderWithProps(CronEditor, { presets: [] })

      expect(screen.queryByLabelText('Cron preset')).not.toBeInTheDocument()
    })

    it('keeps read-only controls focusable without changing the value', async () => {
      const onUpdate = vi.fn()
      const onValidate = vi.fn()
      const { container } = render(CronEditor, {
        props: {
          readOnly: true,
          defaultValue: '* * * * *',
          name: 'job',
          'onUpdate:modelValue': onUpdate,
          onValidate
        }
      })

      const group = screen.getByRole('group', { name: 'Cron editor' })
      expect(group).not.toHaveAttribute('aria-readonly')
      expect(screen.getByLabelText('Cron expression')).toHaveAttribute('readonly')
      expect(screen.getByLabelText('Cron expression')).not.toBeDisabled()
      expect(screen.getByLabelText('Cron preset')).not.toBeDisabled()
      expect(screen.getByLabelText('Minute mode')).not.toBeDisabled()
      await fireEvent.update(screen.getByLabelText('Cron preset'), '0 0 * * *')
      expect.soft(screen.getByLabelText('Cron preset')).toHaveValue('* * * * *')
      await fireEvent.update(screen.getByLabelText('Minute mode'), 'every')
      expect.soft(screen.getByLabelText('Minute mode')).toHaveValue('any')
      expect(onUpdate).not.toHaveBeenCalled()
      expect(onValidate).not.toHaveBeenCalled()
      expect(screen.getByLabelText('Cron expression')).toHaveValue('* * * * *')
      expect(container.querySelector('input[name="job"]')).toHaveValue('* * * * *')
      const results = await axe(group, { runOnly: ['aria-allowed-attr'] })
      expect(results.violations).toEqual([])
    })

    it('keeps custom mode when switching from any', async () => {
      renderWithProps(CronEditor, { defaultValue: '* * * * *' })

      await fireEvent.update(screen.getByLabelText('Minute mode'), 'custom')
      expect(screen.getByLabelText('Minute mode')).toHaveValue('custom')
      await fireEvent.update(screen.getByLabelText('Minute custom value'), '1,15,30')
      expect(screen.getByLabelText('Cron expression')).toHaveValue('1,15,30 * * * *')
    })

    it('does not rewrite a 6-field expression when a column changes', async () => {
      const onUpdate = vi.fn()
      render(CronEditor, {
        props: { modelValue: '0 0 0 * * *', 'onUpdate:modelValue': onUpdate }
      })

      expect(screen.getByLabelText('Minute mode')).toBeDisabled()
      expect(screen.getByLabelText('Minute mode')).toHaveValue('')
      await fireEvent.update(screen.getByLabelText('Minute mode'), 'specific')
      expect(onUpdate).not.toHaveBeenCalled()
    })

    it('reports invalid custom field values', () => {
      renderWithProps(CronEditor, { modelValue: '* * * * MON' })

      expect(
        screen.getByText('Weekday must be *, a number, a range, a step, or a comma list')
      ).toBeInTheDocument()
      expect(screen.getByLabelText('Weekday custom value')).toHaveValue('MON')
    })
  })
})
