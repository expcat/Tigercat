/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { SchemaForm } from '@expcat/tigercat-react/SchemaForm'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import type { FormHandle } from '@expcat/tigercat-react/Form'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import type { SchemaFormSchema, SchemaFormSubmitEvent } from '@expcat/tigercat-core'
import { createFormEngine, resetDevWarnCache } from '@expcat/tigercat-core'
import { expectNoA11yViolations } from '../utils/react'

const basicSchema: SchemaFormSchema = {
  fields: [
    { name: 'name', label: 'Name', required: true, placeholder: 'Your name' },
    { name: 'bio', label: 'Bio', type: 'textarea' }
  ]
}

const groupSchema: SchemaFormSchema = {
  groups: [
    {
      key: 'account',
      title: 'Account',
      fields: [{ name: 'email', label: 'Email', required: true }]
    },
    {
      key: 'address',
      title: 'Address',
      groups: [
        {
          key: 'city-block',
          title: 'City block',
          fields: [{ name: 'address.city', label: 'City', defaultValue: 'Shanghai' }]
        }
      ]
    }
  ]
}

describe('SchemaForm (React)', () => {
  it('renders fields from schema', () => {
    render(<SchemaForm schema={basicSchema} />)

    expect(screen.getByRole('form', { name: 'Schema form' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Your name')).toBeInTheDocument()
    expect(screen.getByLabelText(/Bio/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Submit' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reset' })).toBeInTheDocument()
  })

  it('edits a field and emits the form model', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    function Demo() {
      const [model, setModel] = React.useState({ name: '', bio: '' })
      return (
        <SchemaForm
          schema={basicSchema}
          value={model}
          onChange={(values) => {
            setModel(values as { name: string; bio: string })
            onChange(values)
          }}
        />
      )
    }
    render(<Demo />)

    await user.type(screen.getByPlaceholderText('Your name'), 'Ada')

    expect(onChange).toHaveBeenCalled()
    const next = onChange.mock.calls.at(-1)?.[0] as { name: string }
    expect(next.name).toBe('Ada')
  })

  it('validates required fields on submit', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<SchemaForm schema={basicSchema} onSubmit={onSubmit} />)

    await user.click(screen.getByRole('button', { name: 'Submit' }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument()
    })
    expect(onSubmit).toHaveBeenCalled()
    const event = onSubmit.mock.calls.at(-1)?.[0] as { valid: boolean; errors: unknown[] }
    expect(event.valid).toBe(false)
    expect(event.errors.length).toBeGreaterThan(0)
  })

  it('replaces the entire field condition and restores it when the override is removed', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn<(event: SchemaFormSubmitEvent) => void>()
    const staff = { field: 'role', value: 'staff' }
    const schema: SchemaFormSchema = {
      fields: [
        { name: 'role', defaultValue: 'staff' },
        { name: 'notes', label: 'Notes' }
      ],
      groups: [
        {
          fields: [{ name: 'details', label: 'Details', condition: { disabledWhen: staff } }]
        }
      ]
    }
    const { rerender } = render(<SchemaForm schema={schema} onSubmit={onSubmit} />)
    const details = () => screen.getByRole('textbox', { name: /Details/ })
    const notes = () => screen.getByRole('textbox', { name: 'Notes' })
    expect(details()).toBeDisabled()
    expect(notes()).toBeEnabled()

    rerender(
      <SchemaForm
        schema={schema}
        conditions={{ details: { requiredWhen: staff }, notes: { disabledWhen: staff } }}
        onSubmit={onSubmit}
      />
    )
    expect(details()).toBeEnabled()
    expect(details()).toHaveAttribute('aria-required', 'true')
    expect(notes()).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(onSubmit.mock.lastCall?.[0].valid).toBe(false))
    expect(onSubmit.mock.lastCall?.[0].errors.map(({ field }) => field)).toEqual(['details'])

    rerender(<SchemaForm schema={schema} onSubmit={onSubmit} />)
    expect(details()).toBeDisabled()
    expect(details()).not.toHaveAttribute('aria-required')
    expect(notes()).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(onSubmit.mock.lastCall?.[0].valid).toBe(true))
    expect(onSubmit.mock.lastCall?.[0].errors).toEqual([])
  })

  it('uses effective visibility for read-only fields and submits their mapped values', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn<(event: SchemaFormSubmitEvent) => void>()
    const staff = { field: 'role', value: 'staff' }
    const value = { role: 'staff', profile: { marker: 0, blank: '' }, reason: '' }
    const schema: SchemaFormSchema = {
      fields: [
        {
          name: 'reason',
          label: 'Reason',
          condition: { showWhen: { field: 'profile.marker', value: 0 }, requiredWhen: staff }
        }
      ],
      groups: [
        {
          fields: [
            {
              name: 'profile.marker',
              label: 'Marker',
              readOnly: true,
              condition: { showWhen: staff }
            },
            {
              name: 'profile.blank',
              label: 'Archived value',
              readOnly: true,
              condition: { requiredWhen: staff },
              valuePath: 'output.blank',
              mapOut: (input) => `[${input}]`
            }
          ]
        }
      ]
    }
    const { rerender } = render(
      <SchemaForm
        schema={schema}
        value={value}
        conditions={{ 'profile.marker': { hiddenWhen: staff } }}
        onSubmit={onSubmit}
      />
    )
    expect(screen.queryByText('Marker')).not.toBeInTheDocument()
    expect(screen.getByText('Archived value')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /Reason/ })).toHaveAttribute('aria-required', 'true')

    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.lastCall?.[0]).toMatchObject({
      valid: false,
      errors: [expect.objectContaining({ field: 'reason' })],
      values: value,
      mapped: { profile: { marker: 0 }, output: { blank: '[]' } }
    })

    rerender(
      <SchemaForm schema={schema} value={{ ...value, reason: 'Accepted' }} onSubmit={onSubmit} />
    )
    expect(screen.getByText('Marker').parentElement).toHaveTextContent('Marker0')
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(onSubmit.mock.lastCall?.[0].valid).toBe(true))
    expect(onSubmit.mock.lastCall?.[0].errors).toEqual([])
  })

  it('clears old and pending field validation on a read-only transition with a controller', async () => {
    const name = 'profile.code'
    const value = { profile: { code: 'bad' } }
    const controller = createFormEngine({
      initialValues: value,
      rules: { [name]: { pattern: /^ok$/, message: 'Invalid code' } }
    })
    const schema = (readOnly: boolean): SchemaFormSchema => ({
      fields: [{ name, label: 'Code', readOnly }]
    })
    const renderField = vi.fn(() => undefined)
    const { rerender } = render(
      <SchemaForm
        schema={schema(false)}
        value={value}
        controller={controller}
        renderField={renderField}
      />
    )
    const initialRenders = renderField.mock.calls.length
    await act(async () => expect(await controller.validateFields([name])).toBe(false))
    expect(screen.getByRole('textbox', { name: 'Code' })).toHaveAttribute('aria-invalid', 'true')
    expect(renderField).toHaveBeenCalledTimes(initialRenders)

    let resolveValidation: (message: string) => void = () => {}
    const validator = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveValidation = resolve
        })
    )
    const pending = controller.validateField(name, { validator })
    await waitFor(() => expect(validator).toHaveBeenCalledTimes(1))

    rerender(<SchemaForm schema={schema(true)} value={value} controller={controller} />)
    expect(controller.getErrors()).toEqual([])
    expect(screen.queryByRole('textbox', { name: 'Code' })).not.toBeInTheDocument()
    const readonlyValidator = vi.fn(() => 'Unexpected error')
    await act(async () => {
      resolveValidation('Stale error')
      expect(await pending).toBeNull()
      expect(await controller.validate()).toBe(true)
      expect(await controller.validateField(name, { validator: readonlyValidator })).toBeNull()
    })
    expect(readonlyValidator).not.toHaveBeenCalled()
    expect(controller.getValues()).toEqual(value)

    rerender(<SchemaForm schema={schema(false)} value={value} controller={controller} />)
    expect(screen.getByRole('textbox', { name: 'Code' })).not.toHaveAttribute(
      'aria-invalid',
      'true'
    )
    await act(async () => expect(await controller.validateFields([name])).toBe(false))
    expect(controller.getErrors()).toEqual([{ field: name, message: 'Invalid code' }])
  })

  it('paints a schema checkbox from defaultValue without a local value', () => {
    render(
      <SchemaForm
        schema={{
          fields: [{ name: 'agree', label: 'Agree', type: 'checkbox', defaultValue: true }]
        }}
        showActions={false}
      />
    )
    expect(screen.getByRole('checkbox')).toBeChecked()
  })

  it('paints schema radio options without a field slot', () => {
    render(
      <SchemaForm
        schema={{
          fields: [
            {
              name: 'plan',
              label: 'Plan',
              type: 'radio',
              defaultValue: 'pro',
              options: [
                { label: 'Free', value: 'free' },
                { label: 'Pro', value: 'pro' }
              ]
            }
          ]
        }}
        showActions={false}
      />
    )
    const radios = screen.getAllByRole('radio') as HTMLInputElement[]
    expect(radios).toHaveLength(2)
    expect(screen.getByText('Pro')).toBeInTheDocument()
    expect(radios[1].checked).toBe(true)
  })

  it('forwards undoable onto the inner Form engine', async () => {
    const user = userEvent.setup()
    const formRef = React.createRef<FormHandle>()
    render(
      <SchemaForm
        ref={formRef}
        undoable
        showActions={false}
        schema={{ fields: [{ name: 'name', label: 'Name', defaultValue: 'Ada' }] }}
      />
    )
    expect(formRef.current?.canUndo).toBe(false)
    const input = screen.getByLabelText(/Name/) as HTMLInputElement
    await user.clear(input)
    await user.type(input, 'Grace')
    expect(formRef.current?.canUndo).toBe(true)
  })

  it('forwards onValidate from the inner Form', async () => {
    const onValidate = vi.fn()
    const formRef = React.createRef<FormHandle>()
    render(
      <SchemaForm ref={formRef} schema={basicSchema} onValidate={onValidate} showActions={false} />
    )
    await act(async () => {
      await formRef.current?.validateField('name')
    })
    expect(onValidate).toHaveBeenCalledWith('name', false, expect.any(String))
  })

  it('renders nested groups and dotted paths', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SchemaForm schema={groupSchema} onChange={onChange} />)

    expect(screen.getByText('Account')).toBeInTheDocument()
    expect(screen.getByText('Address')).toBeInTheDocument()
    expect(screen.getByText('City block')).toBeInTheDocument()
    const city = screen.getByLabelText(/City$/) as HTMLInputElement
    expect(city.value).toBe('Shanghai')
    expect(document.querySelector('legend, fieldset')).toBeNull()
    const titles = [...document.querySelectorAll('.tiger-schema-form__group-title')].map(
      (node) => node.textContent
    )
    expect(titles).toEqual(['Account', 'Address', 'City block'])
    const cityGroup = document.querySelector('[data-schema-group="city-block"]')
    const cityTitle = cityGroup?.querySelector('.tiger-schema-form__group-title')
    const cityFrame = cityGroup?.querySelector('.tiger-schema-form__nested')
    expect(cityTitle?.className).toContain('w-full')
    expect(cityFrame?.contains(cityTitle ?? null)).toBe(false)
    expect(cityFrame?.querySelectorAll('.tiger-form-item__label')).toHaveLength(1)

    await user.clear(city)
    await user.type(city, 'Beijing')
    const next = onChange.mock.calls.at(-1)?.[0] as { address?: { city?: string } }
    expect(next.address?.city).toBe('Beijing')
  })

  it('uses locale overlay for actions', () => {
    render(
      <ConfigProvider locale={zhCN}>
        <SchemaForm schema={basicSchema} />
      </ConfigProvider>
    )

    expect(screen.getByRole('form', { name: '动态表单' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '提交' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '重置' })).toBeInTheDocument()
  })

  it('renders date widgets from the schema union', () => {
    render(
      <SchemaForm
        schema={{
          fields: [{ name: 'due', label: 'Due', type: 'date', placeholder: 'Pick a day' }]
        }}
        showActions={false}
      />
    )
    expect(screen.getByPlaceholderText('Pick a day')).toBeInTheDocument()
  })

  it('shows one group heading and one field label when a nested title matches the field', () => {
    render(
      <SchemaForm
        labelPosition="top"
        showActions={false}
        schema={{
          groups: [
            {
              key: 'address',
              title: '地址',
              groups: [
                {
                  key: 'city',
                  title: '城市',
                  fields: [
                    { name: 'address.city', label: '城市', required: true, defaultValue: '上海' },
                    { name: 'notify', label: '邮件通知', type: 'switch' }
                  ]
                }
              ]
            }
          ]
        }}
      />
    )

    expect(
      [...document.querySelectorAll('.tiger-schema-form__group-title')].map(
        (node) => node.textContent
      )
    ).toEqual(['地址', '城市'])
    expect(
      [...document.querySelectorAll('.tiger-form-item__label')].map((node) =>
        (node.textContent ?? '').replace(/\s+/g, '')
      )
    ).toEqual(['*城市', '邮件通知'])
    expect(document.querySelectorAll('.tiger-form-item__asterisk')).toHaveLength(1)
    const cityLabel = document.querySelector(
      '[data-tiger-field="address.city"] .tiger-form-item__label'
    )
    expect(cityLabel?.closest('.tiger-schema-form__group-title')).toBeNull()
    expect(cityLabel?.closest('[data-schema-group="city"]')).toBeTruthy()
  })

  it('passes allowed input widget params and warns for textarea rows', () => {
    resetDevWarnCache()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { container } = render(
      <SchemaForm
        showActions={false}
        schema={{
          fields: [
            {
              name: 'amount',
              label: 'Amount',
              widgetParams: { maxLength: 4, prefix: 'YEN', extra: 'nope' }
            },
            { name: 'note', label: 'Note', type: 'textarea', widgetParams: { rows: 6 } }
          ]
        }}
      />
    )

    const input = container.querySelector('input') as HTMLInputElement
    expect(input).toHaveAttribute('maxlength', '4')
    expect(screen.getByText('YEN')).toBeInTheDocument()
    expect(warn.mock.calls.map((call) => String(call[0])).join('\n')).toContain('rows')
    warn.mockRestore()
  })

  it('has no obvious a11y violations', async () => {
    const { container } = render(<SchemaForm schema={basicSchema} />)
    await expectNoA11yViolations(container)
  })

  it('has no obvious a11y violations in nested groups', async () => {
    const { container } = render(<SchemaForm schema={groupSchema} showActions={false} />)
    await expectNoA11yViolations(container)
  })

  it('emits the default model once after reset', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(
      <SchemaForm
        schema={basicSchema}
        defaultValue={{ name: 'Ada', bio: '' }}
        onChange={onChange}
      />
    )
    await user.clear(screen.getByPlaceholderText('Your name'))
    await user.type(screen.getByPlaceholderText('Your name'), 'Grace')
    onChange.mockClear()
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(onChange.mock.calls.filter((call) => call[0]?.name === 'Ada')).toHaveLength(1)
  })

  it('keeps a caller aria-label and lets ariaLabel win', () => {
    const fromAttr = render(<SchemaForm schema={basicSchema} aria-label="From attr" />)
    expect(fromAttr.container.firstElementChild).toHaveAttribute('aria-label', 'From attr')
    fromAttr.unmount()
    const named = render(<SchemaForm schema={basicSchema} ariaLabel="Named form" />)
    expect(named.container.firstElementChild).toHaveAttribute('aria-label', 'Named form')
  })

  it('does not warn about a single field control for an unknown type', () => {
    resetDevWarnCache()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { container } = render(
      <SchemaForm
        schema={{
          fields: [{ name: 'mystery', label: 'Mystery', type: 'nope' as 'input' }]
        }}
      />
    )
    expect(
      container.querySelector(
        '[data-schema-field="mystery"] input, [data-schema-field="mystery"] textarea, [data-schema-field="mystery"] select'
      )
    ).toBeNull()
    const text = warn.mock.calls.map((call) => call.map(String).join(' ')).join('\n')
    expect(text).not.toContain('FormItem supports a single field control')
    warn.mockRestore()
  })
})
