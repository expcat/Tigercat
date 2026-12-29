import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/vue'
import { h } from 'vue'
import { axe } from 'jest-axe'
import { FormItem } from '@expcat/tigercat-vue/FormItem'
import { RadioGroup } from '@expcat/tigercat-vue/RadioGroup'

describe('RadioGroup required semantics (Vue)', () => {
  it('inherits aria-required from a required FormItem', async () => {
    render(FormItem, {
      props: { label: 'Choice', required: true },
      slots: { default: () => h(RadioGroup, { options: [{ label: 'A', value: 'a' }] }) }
    })

    const group = screen.getByRole('radiogroup', { name: 'Choice' })
    const label = screen.getByText('Choice', { selector: 'label' })
    expect(label).not.toHaveAttribute('for')
    expect(label.id).toBeTruthy()
    expect(group).toHaveAttribute('aria-labelledby', label.id)
    expect(group).toHaveAttribute('aria-required', 'true')
    const results = await axe(group, { runOnly: ['aria-allowed-attr'] })
    expect(results.violations).toEqual([])
  })

  it('preserves explicit aria-required in a required FormItem', () => {
    render(FormItem, {
      props: { label: 'Choice', required: true },
      slots: {
        default: () =>
          h(RadioGroup, { options: [{ label: 'A', value: 'a' }], 'aria-required': false })
      }
    })

    expect(screen.getByRole('radiogroup', { name: 'Choice' })).toHaveAttribute(
      'aria-required',
      'false'
    )
  })
})

describe('RadioGroup native form ownership (Vue)', () => {
  const options = [
    { label: 'A', value: 'a' },
    { label: 'B', value: 'b' }
  ]

  it('keeps same-name RadioGroups in separate forms independent', async () => {
    const { container } = render({
      components: { RadioGroup },
      template: `<div>
        <form id="form-one"><RadioGroup name="shared" :options="options" /></form>
        <form id="form-two"><RadioGroup name="shared" :options="options" /></form>
      </div>`,
      setup: () => ({ options })
    })
    const inputs = Array.from(
      container.querySelectorAll('input[type="radio"]')
    ) as HTMLInputElement[]
    const formOne = container.querySelector('#form-one') as HTMLFormElement
    const formTwo = container.querySelector('#form-two') as HTMLFormElement

    await fireEvent.click(inputs[0])
    expect(inputs[0].checked).toBe(true)
    expect(new FormData(formOne).get('shared')).toBe('a')

    await fireEvent.click(inputs[3])
    expect(inputs.map((input) => input.checked)).toEqual([true, false, false, true])
    expect(new FormData(formOne).get('shared')).toBe('a')
    expect(new FormData(formTwo).get('shared')).toBe('b')
  })

  it('keeps native exclusivity between same-name RadioGroups in the same form', async () => {
    const { container } = render({
      components: { RadioGroup },
      template: `<form>
        <RadioGroup name="shared" :options="options" />
        <RadioGroup name="shared" :options="options" />
      </form>`,
      setup: () => ({ options })
    })
    const inputs = Array.from(
      container.querySelectorAll('input[type="radio"]')
    ) as HTMLInputElement[]

    await fireEvent.click(inputs[0])
    expect(inputs.map((input) => input.checked)).toEqual([true, false, false, false])

    await fireEvent.click(inputs[3])
    expect(inputs.map((input) => input.checked)).toEqual([false, false, false, true])
  })
})
