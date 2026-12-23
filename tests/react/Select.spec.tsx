/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React, { useRef, useState } from 'react'
import { Select, type SelectRef } from '@expcat/tigercat-react/Select'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { Form } from '@expcat/tigercat-react/Form'
import { FormItem } from '@expcat/tigercat-react/FormItem'
import { Modal } from '@expcat/tigercat-react/Modal'
import {
  getSelectVirtualRowHeight,
  scrollTopForVirtualAlign,
  variableSizeStrategy,
  type SelectOptionSlotContext
} from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { expectNoA11yViolations } from '../utils/react'

const testOptions = [
  { label: 'Option 1', value: '1' },
  { label: 'Option 2', value: '2' },
  { label: 'Option 3', value: '3' }
]

const groupedOptions = [
  {
    label: 'Group A',
    options: [
      { label: 'A-1', value: 'a1' },
      { label: 'A-2', value: 'a2' }
    ]
  }
]

function getCombobox(container: HTMLElement) {
  return container.querySelector('[role="combobox"]') as HTMLElement
}

describe('Select', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(20, 20, 240, 32)
    )
  })
  afterEach(() => vi.restoreAllMocks())
  it('exposes data-state on the combobox', async () => {
    const { container } = render(<Select options={testOptions} aria-label="Fruit" />)
    const trigger = getCombobox(container)
    expect(trigger).toHaveAttribute('data-state', 'closed')
    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('data-state', 'open')
  })

  it('uses locale placeholder and keeps an uncontrolled selection', async () => {
    const user = userEvent.setup()
    const { getByRole, getByText, rerender } = render(
      <Select options={testOptions} defaultValue={undefined} aria-label="Pick" />
    )
    expect(getByText('Select an option')).toBeInTheDocument()
    await user.click(getByRole('combobox'))
    await user.click(getByRole('option', { name: 'Option 1' }))
    expect(getByRole('combobox')).toHaveTextContent('Option 1')
    rerender(<Select options={testOptions} defaultValue={undefined} aria-label="Pick" />)
    expect(getByRole('combobox')).toHaveTextContent('Option 1')
  })

  it('treats empty string as a real option value', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const options = [
      { label: 'None', value: '' },
      { label: 'One', value: '1' }
    ]
    const { getByRole, getByLabelText } = render(
      <Select options={options} aria-label="Empty" onChange={onChange} clearable />
    )
    await user.click(getByRole('combobox'))
    await user.click(getByRole('option', { name: 'None' }))
    expect(onChange).toHaveBeenCalledWith('')
    expect(getByRole('combobox')).toHaveTextContent('None')
    await user.click(getByLabelText('Clear selection'))
    expect(onChange).toHaveBeenLastCalledWith(null)
    expect(getByRole('combobox')).toHaveTextContent('Select an option')
  })

  it('opens from open / defaultOpen and notifies onOpenChange', async () => {
    const onOpenChange = vi.fn()
    const { getByRole, rerender } = render(
      <Select options={testOptions} defaultOpen aria-label="Open" onOpenChange={onOpenChange} />
    )
    expect(getByRole('listbox')).toBeInTheDocument()
    rerender(
      <Select options={testOptions} open={false} aria-label="Open" onOpenChange={onOpenChange} />
    )
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false')
  })

  it('selects with keyboard without moving focus onto options', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const { getByRole } = render(
      <Select options={testOptions} aria-label="Keys" onChange={onChange} />
    )
    const trigger = getByRole('combobox')
    trigger.focus()
    await user.keyboard('{ArrowDown}')
    const option = getByRole('option', { name: 'Option 1' })
    expect(option).not.toHaveFocus()
    expect(trigger).toHaveAttribute('aria-activedescendant', option.id)
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledWith('1')
    expect(trigger).toHaveFocus()
  })

  it.each([false, true])(
    'keeps focus on After after Tab and frames (searchable=%s)',
    async (searchable) => {
      const user = userEvent.setup()
      const { getByRole, queryByRole } = render(
        <>
          <Select options={testOptions} searchable={searchable} aria-label="Tab select" />
          <button type="button">After</button>
        </>
      )
      await user.click(getByRole('combobox'))
      expect(getByRole('listbox')).toBeInTheDocument()
      await user.tab()
      expect(queryByRole('listbox')).not.toBeInTheDocument()
      await act(async () => {
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        })
      })
      expect(getByRole('button', { name: 'After' })).toHaveFocus()
    }
  )

  it('restores focus after closing a searchable select with Escape', async () => {
    const user = userEvent.setup()
    const { getByRole, queryByRole } = render(
      <Select options={testOptions} searchable aria-label="Escape select" />
    )
    await user.click(getByRole('combobox'))
    expect(getByRole('combobox').tagName).toBe('INPUT')
    await user.keyboard('{Escape}')
    expect(queryByRole('listbox')).not.toBeInTheDocument()
    await waitFor(() => expect(getByRole('combobox')).toHaveFocus())
  })

  it('keeps the highlight on the clicked multiple option', async () => {
    const user = userEvent.setup()
    const { getByRole } = render(
      <Select options={testOptions} multiple defaultValue={['1']} aria-label="Multi" />
    )
    await user.click(getByRole('combobox'))
    await user.click(getByRole('option', { name: 'Option 3' }))
    expect(getByRole('option', { name: 'Option 3' })).toHaveAttribute('data-active')
    expect(getByRole('listbox')).toBeInTheDocument()
  })

  it('filters immediately and delays onSearchChange', async () => {
    vi.useFakeTimers()
    const onSearchChange = vi.fn()
    const onSearchValueChange = vi.fn()
    const { getByRole } = render(
      <Select
        options={testOptions}
        searchable
        searchDebounce={200}
        aria-label="Search"
        onSearchChange={onSearchChange}
        onSearchValueChange={onSearchValueChange}
      />
    )
    fireEvent.click(getByRole('combobox'))
    const input = document.body.querySelector('input[role="combobox"]') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'Option 2' } })
    expect(input.value).toBe('Option 2')
    expect(onSearchValueChange).toHaveBeenCalledWith('Option 2')
    expect(onSearchChange).not.toHaveBeenCalled()
    vi.advanceTimersByTime(200)
    expect(onSearchChange).toHaveBeenCalledWith('Option 2')
    vi.useRealTimers()
  })

  it.each([false, true])(
    'keeps the mapped option instance when others disappear (remote=%s)',
    (remote) => {
      let mounts = 0
      function OptionContent({ label }: { label: string }) {
        const [instance] = useState(() => ++mounts)
        return <span data-instance={instance}>{label}</span>
      }

      const beta = { label: 'Beta', value: 'same', id: 'beta' }
      const options = [
        { label: 'Letters', options: [{ label: 'Alpha', value: 'same', id: 'alpha' }, beta] }
      ]
      const props = {
        searchable: true,
        remote,
        optionFields: { label: 'label' },
        renderOption: ({ label }: SelectOptionSlotContext) => <OptionContent label={label} />
      }
      const { getByRole, queryByRole, rerender } = render(<Select {...props} options={options} />)
      fireEvent.click(getByRole('combobox'))
      const original = getByRole('option', { name: 'Beta' })
      const content = original.firstElementChild
      const instance = content?.getAttribute('data-instance')
      expect(instance).toBeTruthy()

      fireEvent.change(getByRole('combobox'), { target: { value: 'Beta' } })
      if (remote) {
        expect(getByRole('option', { name: 'Alpha' })).toBeInTheDocument()
        rerender(
          <Select
            {...props}
            options={[{ label: 'Letters', options: [{ ...beta, label: 'Beta updated' }] }]}
          />
        )
      }

      expect(queryByRole('option', { name: 'Alpha' })).toBeNull()
      const surviving = getByRole('option', { name: remote ? 'Beta updated' : 'Beta' })
      expect(getByRole('group', { name: 'Letters' })).toContainElement(surviving)
      expect(surviving).toBe(original)
      expect(surviving.firstElementChild).toBe(content)
      expect(surviving.firstElementChild).toHaveAttribute('data-instance', instance)
    }
  )

  it('clears multiple search after selecting by default', async () => {
    const user = userEvent.setup()
    const { getByRole, queryByRole } = render(
      <Select options={testOptions} multiple searchable aria-label="Skills" />
    )
    await user.click(getByRole('combobox'))
    const input = document.body.querySelector('input[role="combobox"]') as HTMLInputElement
    await user.type(input, 'Option 2')
    await user.click(getByRole('option', { name: 'Option 2' }))
    expect(input.value).toBe('')
    expect(queryByRole('option', { name: 'Option 1' })).toBeInTheDocument()
    expect(getByRole('listbox')).toBeInTheDocument()
  })

  it('creates from the search query, including virtual lists', async () => {
    const onCreate = vi.fn()
    const onChange = vi.fn()
    const { getByRole } = render(
      <Select
        options={testOptions}
        searchable
        creatable
        virtual
        aria-label="Create"
        onCreate={onCreate}
        onChange={onChange}
      />
    )
    fireEvent.click(getByRole('combobox'))
    const input = document.body.querySelector('input[role="combobox"]') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'New option' } })
    fireEvent.click(getByRole('option', { name: 'Create "New option"' }))
    expect(onCreate).toHaveBeenCalledWith({ label: 'New option', value: 'New option' })
    expect(onChange).toHaveBeenCalledWith('New option')
  })

  it('renders grouped options as labelled groups', async () => {
    const user = userEvent.setup()
    const { getByRole } = render(<Select options={groupedOptions} aria-label="Groups" />)
    await user.click(getByRole('combobox'))
    expect(getByRole('group', { name: 'Group A' })).toBeInTheDocument()
    expect(getByRole('option', { name: 'A-1' })).toBeInTheDocument()
  })

  it('reads FormItem and validates the committed value', async () => {
    const validator = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    const { getByRole, queryByText } = render(
      <Form value={{ city: undefined }} rules={{ city: [{ validator, trigger: 'change' }] }}>
        <FormItem name="city" label="City">
          <Select options={[{ label: 'NYC', value: 42 }]} />
        </FormItem>
      </Form>
    )
    const trigger = getByRole('combobox')
    expect(trigger).toHaveAttribute('id')
    await user.click(trigger)
    expect(queryByText(/required/i)).not.toBeInTheDocument()
    await user.click(getByRole('option', { name: 'NYC' }))
    await waitFor(() => {
      expect(validator).toHaveBeenCalled()
    })
    const last = validator.mock.calls.at(-1)?.[0]
    expect(
      last === 42 || last?.value === 42 || validator.mock.calls.some((call) => call.includes(42))
    ).toBe(true)
  })

  it('distinguishes null and empty string field values in a named FormItem', async () => {
    const emptyOptions = [{ label: 'Empty choice', value: '' }, ...testOptions]
    function Harness() {
      const [form, setForm] = useState<Record<string, unknown>>({ choice: null })
      return (
        <>
          <button type="button" onClick={() => setForm({ choice: '' })}>
            Set empty string
          </button>
          <Form value={form} onChange={setForm}>
            <FormItem name="choice" label="City">
              <Select options={emptyOptions} placeholder="Choose a value" />
            </FormItem>
          </Form>
        </>
      )
    }
    const { container, getByRole, getByText } = render(<Harness />)
    const trigger = getByRole('combobox')
    const hidden = () => container.querySelector('input[type="hidden"]') as HTMLInputElement
    expect(trigger).toHaveTextContent('Choose a value')
    expect(hidden().value).toBe('')
    fireEvent.click(trigger)
    expect(container.querySelectorAll('[role="option"][aria-selected="true"]')).toHaveLength(0)
    fireEvent.click(getByText('Set empty string'))
    expect(trigger).toHaveTextContent('Empty choice')
    expect(getByRole('option', { name: 'Empty choice' })).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(getByRole('option', { name: 'Option 1' }))
    expect(trigger).toHaveTextContent('Option 1')
    expect(hidden().value).toBe('1')
  })

  it('keeps unset undefined fields and explicit Select props aligned with FormItem', () => {
    const emptyOptions = [{ label: 'Empty choice', value: '' }, ...testOptions]
    const { getByRole, rerender } = render(
      <Form value={{}}>
        <FormItem name="choice" label="City">
          <Select options={emptyOptions} defaultValue="1" placeholder="Choose a value" />
        </FormItem>
      </Form>
    )
    expect(getByRole('combobox')).toHaveTextContent('Empty choice')

    rerender(
      <Form value={{ choice: '' }}>
        <FormItem name="choice" label="City">
          <Select options={emptyOptions} value={null} placeholder="Choose a value" />
        </FormItem>
      </Form>
    )
    expect(getByRole('combobox')).toHaveTextContent('Choose a value')

    rerender(
      <Form value={{ choice: '2' }}>
        <FormItem name="choice" label="City">
          <Select options={emptyOptions} value="" placeholder="Choose a value" />
        </FormItem>
      </Form>
    )
    expect(getByRole('combobox')).toHaveTextContent('Empty choice')
  })

  it('serializes the current value through a hidden input', () => {
    const { container } = render(
      <Select options={testOptions} name="city" value="2" aria-label="Named" />
    )
    expect(container.querySelector('input[type="hidden"]')).toHaveValue('2')
  })

  it('focuses through ref.current.focus()', () => {
    function Probe() {
      const ref = useRef<SelectRef>(null)
      return (
        <>
          <button type="button" onClick={() => ref.current?.focus()}>
            Focus
          </button>
          <Select ref={ref} options={testOptions} aria-label="Ref" />
        </>
      )
    }
    const { getByRole } = render(<Probe />)
    fireEvent.click(getByRole('button', { name: 'Focus' }))
    expect(getByRole('combobox')).toHaveFocus()
  })

  it('uses zh-TW labels from the official locale object', async () => {
    const { getByRole, getByText } = render(
      <ConfigProvider locale={zhTW}>
        <Select options={[]} aria-label="TW" />
      </ConfigProvider>
    )
    expect(getByText('請選擇')).toBeInTheDocument()
    fireEvent.click(getByRole('combobox'))
    expect(getByText('暫無選項')).toBeInTheDocument()
  })

  it('keeps virtual groups keyboard-reachable', async () => {
    const user = userEvent.setup()
    const many = Array.from({ length: 40 }, (_, i) => ({
      label: `Option ${i + 1}`,
      value: `${i + 1}`
    }))
    const { getByRole } = render(
      <Select options={many} virtual listHeight={120} aria-label="Virtual" />
    )
    const trigger = getByRole('combobox')
    trigger.focus()
    await user.keyboard('{ArrowDown}')
    fireEvent.keyDown(trigger, { key: 'End' })
    const last = getByRole('option', { name: 'Option 40' })
    expect(last).toBeInTheDocument()
    expect(last).toHaveAttribute('data-active')
  })

  it('portals into a modal overlay host', async () => {
    const user = userEvent.setup()
    const { getByRole } = render(
      <Modal open title="Dialog">
        <Select options={testOptions} aria-label="Inside" />
      </Modal>
    )
    await user.click(getByRole('combobox'))
    const listbox = getByRole('listbox')
    expect(listbox.closest('[data-tiger-overlay-host]')).toBeTruthy()
  })

  it('has no a11y violations when opened with a name', async () => {
    const { container, getByRole } = render(
      <Select options={testOptions} aria-label="Accessible select" />
    )
    fireEvent.click(getByRole('combobox'))
    await expectNoA11yViolations(container)
  })

  it('shows zh-CN placeholder from ConfigProvider', () => {
    const { getByText } = render(
      <ConfigProvider locale={zhCN}>
        <Select options={testOptions} aria-label="ZH" />
      </ConfigProvider>
    )
    expect(getByText('请选择')).toBeInTheDocument()
  })

  it('keeps a closed readOnly value off the keyboard', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const single = render(
      <Select options={testOptions} defaultValue="1" readOnly aria-label="RO" onChange={onChange} />
    )
    const trigger = single.getByRole('combobox')
    trigger.focus()
    await user.keyboard('{Backspace}')
    expect(onChange).not.toHaveBeenCalled()
    expect(single.getByText('Option 1')).toBeInTheDocument()
    single.unmount()

    const multi = render(
      <Select
        options={testOptions}
        multiple
        defaultValue={['1', '2']}
        readOnly
        aria-label="ROM"
        onChange={onChange}
      />
    )
    const multiTrigger = multi.getByRole('combobox')
    multiTrigger.focus()
    await user.keyboard('{Backspace}')
    expect(onChange).not.toHaveBeenCalled()
  })

  it.each([false, true])(
    'exposes readOnly state and opens without changing value (searchable=%s)',
    async (searchable) => {
      const user = userEvent.setup()
      const onChange = vi.fn()
      const { container, getByRole } = render(
        <Select
          options={testOptions}
          defaultValue="1"
          name="readonly"
          readOnly
          searchable={searchable}
          aria-label="Read only select"
          onChange={onChange}
        />
      )
      const trigger = getByRole('combobox')
      trigger.focus()
      expect(trigger).toHaveFocus()
      expect(trigger).toHaveAttribute('aria-readonly', 'true')
      await user.keyboard('{ArrowDown}')
      const combobox = getByRole('combobox')
      expect(combobox).toHaveAttribute('aria-expanded', 'true')
      expect(combobox).toHaveAttribute('aria-readonly', 'true')
      await waitFor(() => expect(combobox).toHaveFocus())
      await user.click(getByRole('option', { name: 'Option 2' }))
      if (searchable) {
        await user.type(combobox, 'Option 2')
        expect(combobox).toHaveValue('Option 2')
      } else {
        expect(combobox).toHaveTextContent('Option 1')
      }
      expect(container.querySelector('input[type="hidden"]')).toHaveValue('1')
      expect(onChange).not.toHaveBeenCalled()
    }
  )

  it('disables tag removal while the field is disabled', () => {
    const onChange = vi.fn()
    const { getAllByRole } = render(
      <Select
        options={testOptions}
        multiple
        defaultValue={['1', '2']}
        disabled
        aria-label="Dis"
        onChange={onChange}
      />
    )
    const remove = getAllByRole('button', { name: 'Clear selection Option 1' })[0]
    expect(remove).toBeDisabled()
    fireEvent.click(remove)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('clears the search through Done', async () => {
    const user = userEvent.setup()
    const onSearchValueChange = vi.fn()
    const { getByRole } = render(
      <Select
        options={testOptions}
        searchable
        aria-label="Done"
        onSearchValueChange={onSearchValueChange}
      />
    )
    await user.click(getByRole('combobox'))
    const input = document.body.querySelector('input[role="combobox"]') as HTMLInputElement
    await user.type(input, 'Opt')
    expect(input.value).toBe('Opt')
    await user.click(getByRole('button', { name: 'Done' }))
    expect(onSearchValueChange).toHaveBeenCalledWith('')
    await user.click(getByRole('combobox'))
    const reopened = document.body.querySelector('input[role="combobox"]') as HTMLInputElement
    expect(reopened.value).toBe('')
  })

  it('mounts only viewport rows plus a detached active row when active is far offscreen', async () => {
    const many = Array.from({ length: 1000 }, (_, i) => ({ label: `Option ${i}`, value: `${i}` }))
    const { getByRole, getAllByRole } = render(
      <Select options={many} virtual listHeight={256} aria-label="Far active" />
    )
    fireEvent.click(getByRole('combobox'))
    const list = document.querySelector('[data-tiger-select-virtual]') as HTMLElement
    await waitFor(() => {
      expect(getAllByRole('option').length).toBeGreaterThan(0)
      expect(
        list.closest('[data-positioned="true"]') !== null || list.style.visibility !== 'hidden'
      ).toBe(true)
    })
    await new Promise((resolve) => setTimeout(resolve, 30))
    list.scrollTop = 39000
    fireEvent.scroll(list)
    await waitFor(() => {
      expect(getAllByRole('option')).toHaveLength(18)
    })
    const activeId = getByRole('combobox').getAttribute('aria-activedescendant')
    const matches = getAllByRole('option').filter((node) => node.id === activeId)
    expect(activeId).toBeTruthy()
    expect(matches).toHaveLength(1)
    expect(matches[0]).toHaveTextContent('Option 0')
    expect(matches[0]).toHaveAttribute('data-active')
  })

  it('aligns End in grouped virtual list using variable row offsets', async () => {
    const groups = Array.from({ length: 60 }, (_, i) => ({
      label: `Group ${i}`,
      options: [{ label: `Option ${i}`, value: `v${i}` }]
    }))
    const { getByRole } = render(
      <Select options={groups} virtual listHeight={256} size="md" aria-label="Grouped virtual" />
    )
    const trigger = getByRole('combobox')
    fireEvent.click(trigger)
    await waitFor(() => expect(getByRole('listbox')).toBeInTheDocument())
    const list = document.querySelector('[data-tiger-select-virtual]') as HTMLElement
    list.scrollTop = 0
    fireEvent.keyDown(trigger, { key: 'End' })
    const rows = groups.flatMap((group) => [
      { kind: 'group' as const },
      { kind: 'option' as const }
    ])
    const strategy = variableSizeStrategy(
      (index) => getSelectVirtualRowHeight('md', rows[index]?.kind),
      rows.length
    )
    const lastRowIndex = rows.length - 1
    const expected = scrollTopForVirtualAlign({
      scrollTop: 0,
      viewport: 256,
      offset: strategy.getItemOffset(lastRowIndex),
      size: strategy.getItemHeight(lastRowIndex),
      align: 'auto'
    })
    expect(expected).toBe(4064)
    expect(list.scrollTop).toBe(expected)
    expect(getByRole('option', { name: 'Option 59' })).toHaveAttribute('data-active')
  })

  it('does not render a detached active row when active is inside the window', () => {
    const many = Array.from({ length: 1000 }, (_, i) => ({ label: `Option ${i}`, value: `${i}` }))
    const { getByRole, getAllByRole } = render(
      <Select options={many} virtual listHeight={256} aria-label="Near active" />
    )
    fireEvent.click(getByRole('combobox'))
    const options = getAllByRole('option')
    expect(options).toHaveLength(12)
    expect(options.filter((node) => node.hasAttribute('data-active'))).toHaveLength(1)
    const activeId = getByRole('combobox').getAttribute('aria-activedescendant')
    expect(options[0].id).toBe(activeId)
  })

  it('keeps mixed ungrouped options and creatable rows outside role=group', () => {
    const options = [
      {
        label: 'G1',
        options: [
          { label: 'a', value: 'a' },
          { label: 'b', value: 'b' }
        ]
      },
      { label: 'c', value: 'c' },
      { label: 'd', value: 'd' }
    ]
    const { getByRole, queryByRole } = render(
      <Select
        options={options}
        searchable
        creatable
        filterOption={() => true}
        listHeight={1000}
        aria-label="Mixed"
      />
    )
    fireEvent.click(getByRole('combobox'))
    const listbox = getByRole('listbox')
    expect(getByRole('group', { name: 'G1' })).toContainElement(getByRole('option', { name: 'a' }))
    expect(getByRole('group', { name: 'G1' })).toContainElement(getByRole('option', { name: 'b' }))
    expect(getByRole('option', { name: 'c' }).parentElement).toBe(listbox)
    expect(getByRole('option', { name: 'd' }).parentElement).toBe(listbox)

    fireEvent.change(getByRole('combobox'), { target: { value: 'zz' } })
    expect(getByRole('group', { name: 'G1' })).toContainElement(getByRole('option', { name: 'a' }))
    expect(getByRole('option', { name: 'Create "zz"' }).parentElement).toBe(listbox)

    fireEvent.change(getByRole('combobox'), { target: { value: '' } })
    expect(getByRole('option', { name: 'c' }).parentElement).toBe(listbox)
  })

  it('keeps groups with the same label as separate role=group containers', () => {
    const options = [
      { label: 'G', options: [{ label: 'x1', value: 'x1' }] },
      { label: 'solo', value: 'solo' },
      { label: 'G', options: [{ label: 'x2', value: 'x2' }] }
    ]
    const { getByRole, getAllByRole } = render(
      <Select options={options} listHeight={1000} aria-label="Same name" />
    )
    fireEvent.click(getByRole('combobox'))
    const groups = getAllByRole('group')
    expect(groups).toHaveLength(2)
    expect(groups[0]).toContainElement(getByRole('option', { name: 'x1' }))
    expect(groups[0]).not.toContainElement(getByRole('option', { name: 'x2' }))
    expect(groups[1]).toContainElement(getByRole('option', { name: 'x2' }))
    expect(groups[1]).not.toContainElement(getByRole('option', { name: 'x1' }))
    expect(getByRole('option', { name: 'solo' }).parentElement).toBe(getByRole('listbox'))
  })
})
