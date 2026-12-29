/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { render, fireEvent, waitFor } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { Select } from '@expcat/tigercat-vue/Select'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { Form } from '@expcat/tigercat-vue/Form'
import { FormItem } from '@expcat/tigercat-vue/FormItem'
import { Modal } from '@expcat/tigercat-vue/Modal'
import {
  getSelectVirtualRowHeight,
  resolveSelectTags,
  scrollTopForVirtualAlign,
  variableSizeStrategy,
  type SelectOptionSlotContext
} from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { expectNoA11yViolations } from '../utils'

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

describe('Select', () => {
  it('exposes data-state on the combobox', async () => {
    const { getByRole } = render(Select, {
      props: { options: testOptions, 'aria-label': 'Fruit' }
    })
    const trigger = getByRole('combobox')
    expect(trigger).toHaveAttribute('data-state', 'closed')
    await fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('data-state', 'open')
  })

  it('keeps an uncontrolled selection after choosing an option', async () => {
    const { getByRole, getByText } = render(Select, {
      props: { options: testOptions, 'aria-label': 'Pick' }
    })
    expect(getByText('Select an option')).toBeInTheDocument()
    await fireEvent.click(getByRole('combobox'))
    await fireEvent.click(getByRole('option', { name: 'Option 1' }))
    expect(getByRole('combobox')).toHaveTextContent('Option 1')
  })

  it('treats empty string as a real option value', async () => {
    const onChange = vi.fn()
    const { getByRole, getByLabelText } = render(Select, {
      props: {
        options: [
          { label: 'None', value: '' },
          { label: 'One', value: '1' }
        ],
        'aria-label': 'Empty',
        clearable: true,
        onChange
      }
    })
    await fireEvent.click(getByRole('combobox'))
    await fireEvent.click(getByRole('option', { name: 'None' }))
    expect(onChange).toHaveBeenCalledWith('')
    expect(getByRole('combobox')).toHaveTextContent('None')
    await fireEvent.click(getByLabelText('Clear selection'))
    expect(onChange).toHaveBeenLastCalledWith(null)
    expect(getByRole('combobox')).toHaveTextContent('Select an option')
  })

  it('selects with keyboard without moving focus onto options', async () => {
    const onChange = vi.fn()
    const { getByRole } = render(Select, {
      props: { options: testOptions, 'aria-label': 'Keys', onChange }
    })
    const trigger = getByRole('combobox')
    trigger.focus()
    await fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    const option = getByRole('option', { name: 'Option 1' })
    expect(document.activeElement).not.toBe(option)
    expect(trigger).toHaveAttribute('aria-activedescendant', option.id)
    await fireEvent.keyDown(trigger, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith('1')
  })

  it.each([false, true])(
    'keeps native Tab focus after closing (searchable=%s)',
    async (searchable) => {
      const user = userEvent.setup()
      const Wrapper = defineComponent({
        setup() {
          return () =>
            h('div', [
              h(Select, { options: testOptions, searchable, 'aria-label': 'Tab select' }),
              h('button', { type: 'button' }, 'After')
            ])
        }
      })
      const { getByRole, queryByRole } = render(Wrapper)
      await user.click(getByRole('combobox'))
      expect(getByRole('listbox', { hidden: true })).toBeInTheDocument()
      await waitFor(() => expect(getByRole('combobox')).toHaveFocus())
      await user.tab()
      expect(getByRole('button', { name: 'After' })).toHaveFocus()
      await waitFor(() => expect(queryByRole('listbox', { hidden: true })).not.toBeInTheDocument())
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      })
      expect(getByRole('button', { name: 'After' })).toHaveFocus()
      expect(getByRole('combobox')).not.toHaveFocus()
    }
  )

  it('tabs past the popup of a searchable multiple select before closing', async () => {
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(20, 20, 240, 32))
    try {
      const user = userEvent.setup()
      const popupContainer = ref<HTMLElement | null>(null)
      const { findByRole, getByRole, queryByRole } = render(() =>
        h('div', [
          h(Select, {
            options: testOptions,
            searchable: true,
            multiple: true,
            getPopupContainer: () => popupContainer.value,
            'aria-label': 'Tab select'
          }),
          h('div', { ref: popupContainer }),
          h('button', { type: 'button' }, 'After')
        ])
      )
      await user.click(getByRole('combobox'))
      expect(popupContainer.value).toContainElement(
        await findByRole('button', { name: 'Select filtered' })
      )
      await waitFor(() => expect(getByRole('combobox')).toHaveFocus())

      await user.tab()

      await waitFor(() => expect(queryByRole('listbox', { hidden: true })).not.toBeInTheDocument())
      expect(getByRole('button', { name: 'After' })).toHaveFocus()
    } finally {
      rect.mockRestore()
    }
  })

  it('creates from the search query on a virtual list', async () => {
    const onCreate = vi.fn()
    const onChange = vi.fn()
    const { getByRole } = render(Select, {
      props: {
        options: testOptions,
        searchable: true,
        creatable: true,
        virtual: true,
        'aria-label': 'Create',
        onCreate,
        onChange
      }
    })
    await fireEvent.click(getByRole('combobox'))
    const input = document.body.querySelector('input[role="combobox"]') as HTMLInputElement
    await fireEvent.update(input, 'New option')
    await fireEvent.click(getByRole('option', { name: 'Create "New option"' }))
    expect(onCreate).toHaveBeenCalledWith({ label: 'New option', value: 'New option' })
    expect(onChange).toHaveBeenCalledWith('New option')
  })

  it('renders grouped options as labelled groups', async () => {
    const { getByRole } = render(Select, {
      props: { options: groupedOptions, 'aria-label': 'Groups' }
    })
    await fireEvent.click(getByRole('combobox'))
    expect(getByRole('group', { name: 'Group A' })).toBeInTheDocument()
  })

  it.each([false, true])(
    'keeps the mapped option instance when others disappear (remote=%s)',
    async (remote) => {
      let mounts = 0
      const OptionContent = defineComponent({
        props: { label: { type: String, required: true } },
        setup(props) {
          const instance = ++mounts
          return () => h('span', { 'data-instance': instance }, props.label)
        }
      })

      const beta = { label: 'Beta', value: 'same', id: 'beta' }
      const options = [
        { label: 'Letters', options: [{ label: 'Alpha', value: 'same', id: 'alpha' }, beta] }
      ]
      const { getByRole, queryByRole, rerender } = render(Select, {
        props: { options, searchable: true, remote, optionFields: { label: 'label' } },
        slots: {
          option: ({ label }: SelectOptionSlotContext) => h(OptionContent, { label })
        }
      })
      await fireEvent.click(getByRole('combobox'))
      const original = getByRole('option', { name: 'Beta' })
      const content = original.firstElementChild
      const instance = content?.getAttribute('data-instance')
      expect(instance).toBeTruthy()

      await fireEvent.update(getByRole('combobox'), 'Beta')
      if (remote) {
        expect(getByRole('option', { name: 'Alpha' })).toBeInTheDocument()
        await rerender({
          options: [{ label: 'Letters', options: [{ ...beta, label: 'Beta updated' }] }]
        })
      }

      expect(queryByRole('option', { name: 'Alpha' })).toBeNull()
      const surviving = getByRole('option', { name: remote ? 'Beta updated' : 'Beta' })
      expect(getByRole('group', { name: 'Letters' })).toContainElement(surviving)
      expect(surviving).toBe(original)
      expect(surviving.firstElementChild).toBe(content)
      expect(surviving.firstElementChild).toHaveAttribute('data-instance', instance)
    }
  )

  it('reads FormItem and validates the committed value', async () => {
    const validator = vi.fn().mockResolvedValue(true)
    const Wrapper = defineComponent({
      setup() {
        const model = ref({ city: undefined as number | undefined })
        return () =>
          h(
            Form,
            { modelValue: model.value, rules: { city: [{ validator, trigger: 'change' }] } },
            () =>
              h(FormItem, { name: 'city', label: 'City' }, () =>
                h(Select, {
                  options: [{ label: 'NYC', value: 42 }],
                  'onUpdate:modelValue': (value: number) => {
                    model.value = { city: value }
                  }
                })
              )
          )
      }
    })
    const { getByRole } = render(Wrapper)
    const trigger = getByRole('combobox')
    await fireEvent.click(trigger)
    await fireEvent.click(getByRole('option', { name: 'NYC' }))
    await waitFor(() => {
      expect(validator.mock.calls.some((call) => call[0] === 42)).toBe(true)
    })
  })

  it('distinguishes null and empty string field values in a named FormItem', async () => {
    const emptyOptions = [{ label: 'Empty choice', value: '' }, ...testOptions]
    const Wrapper = defineComponent({
      setup() {
        const model = ref<Record<string, unknown>>({ choice: null })
        return () =>
          h('div', [
            h(
              'button',
              { type: 'button', onClick: () => (model.value = { choice: '' }) },
              'Set empty string'
            ),
            h(
              Form,
              {
                modelValue: model.value,
                'onUpdate:modelValue': (next: Record<string, unknown>) => (model.value = next)
              },
              () =>
                h(FormItem, { name: 'choice', label: 'City' }, () =>
                  h(Select, { options: emptyOptions, placeholder: 'Choose a value' })
                )
            )
          ])
      }
    })
    const { container, getByRole, getByText } = render(Wrapper)
    const trigger = getByRole('combobox')
    const hidden = () => container.querySelector('input[type="hidden"]') as HTMLInputElement
    expect(trigger.textContent).toContain('Choose a value')
    expect(hidden().value).toBe('')
    await fireEvent.click(trigger)
    expect(container.querySelectorAll('[role="option"][aria-selected="true"]')).toHaveLength(0)
    await fireEvent.click(getByText('Set empty string'))
    expect(trigger.textContent).toContain('Empty choice')
    expect(getByRole('option', { name: 'Empty choice' })).toHaveAttribute('aria-selected', 'true')
    await fireEvent.click(getByRole('option', { name: 'Option 1' }))
    expect(trigger.textContent).toContain('Option 1')
    expect(hidden().value).toBe('1')
  })

  it('keeps unset undefined fields and explicit Select props aligned with FormItem', async () => {
    const emptyOptions = [{ label: 'Empty choice', value: '' }, ...testOptions]
    const model = ref<Record<string, unknown>>({})
    const propValue = ref<string | null | undefined>(undefined)
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(Form, { modelValue: model.value }, () =>
            h(FormItem, { name: 'choice', label: 'City' }, () =>
              h(Select, {
                options: emptyOptions,
                modelValue: propValue.value,
                defaultValue: '1',
                placeholder: 'Choose a value'
              })
            )
          )
      }
    })
    const { getByRole } = render(Wrapper)
    expect(getByRole('combobox').textContent).toContain('Empty choice')

    model.value = { choice: '' }
    propValue.value = null
    await nextTick()
    expect(getByRole('combobox').textContent).toContain('Choose a value')

    model.value = { choice: '2' }
    propValue.value = ''
    await nextTick()
    expect(getByRole('combobox').textContent).toContain('Empty choice')
  })

  it('exposes focus / open / close', async () => {
    const Wrapper = defineComponent({
      setup() {
        const selectRef = ref<{ focus: () => void }>()
        return () =>
          h('div', [
            h('button', { type: 'button', onClick: () => selectRef.value?.focus() }, 'Focus'),
            h(Select, {
              ref: selectRef,
              options: testOptions,
              'aria-label': 'Ref'
            })
          ])
      }
    })
    const { getByRole } = render(Wrapper)
    await fireEvent.click(getByRole('button', { name: 'Focus' }))
    expect(getByRole('combobox')).toHaveFocus()
  })

  it('uses zh-TW labels from the official locale object', async () => {
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(ConfigProvider, { locale: zhTW }, () => h(Select, { options: [], 'aria-label': 'TW' }))
      }
    })
    const { getByRole, getByText } = render(Wrapper)
    expect(getByText('請選擇')).toBeInTheDocument()
    await fireEvent.click(getByRole('combobox'))
    expect(getByText('暫無選項')).toBeInTheDocument()
  })

  it('portals into a modal overlay host', async () => {
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(Modal, { open: true, title: 'Dialog' }, () =>
            h(Select, { options: testOptions, 'aria-label': 'Inside' })
          )
      }
    })
    const { getByRole } = render(Wrapper)
    await fireEvent.click(getByRole('combobox'))
    expect(getByRole('listbox').closest('[data-tiger-overlay-host]')).toBeTruthy()
  })

  it('has no a11y violations when opened with a name', async () => {
    const { container, getByRole } = render(Select, {
      props: { options: testOptions, 'aria-label': 'Accessible select' }
    })
    await fireEvent.click(getByRole('combobox'))
    await expectNoA11yViolations(container)
  })

  it('shows zh-CN placeholder from ConfigProvider', () => {
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(ConfigProvider, { locale: zhCN }, () =>
            h(Select, { options: testOptions, 'aria-label': 'ZH' })
          )
      }
    })
    const { getByText } = render(Wrapper)
    expect(getByText('请选择')).toBeInTheDocument()
  })

  it('keeps a closed readOnly value off the keyboard', async () => {
    const onChange = vi.fn()
    const single = render(Select, {
      props: {
        options: testOptions,
        modelValue: '1',
        readOnly: true,
        'aria-label': 'RO',
        'onUpdate:modelValue': onChange
      }
    })
    const trigger = single.getByRole('combobox')
    trigger.focus()
    await fireEvent.keyDown(trigger, { key: 'Backspace' })
    expect(onChange).not.toHaveBeenCalled()
    expect(single.getByText('Option 1')).toBeInTheDocument()
    single.unmount()

    const multi = render(Select, {
      props: {
        options: testOptions,
        modelValue: ['1', '2'],
        multiple: true,
        readOnly: true,
        'aria-label': 'ROM',
        'onUpdate:modelValue': onChange
      }
    })
    const multiTrigger = multi.getByRole('combobox')
    multiTrigger.focus()
    await fireEvent.keyDown(multiTrigger, { key: 'Backspace' })
    expect(onChange).not.toHaveBeenCalled()
  })

  it.each([false, true])(
    'exposes readOnly state and opens without changing value (searchable=%s)',
    async (searchable) => {
      const onChange = vi.fn()
      const { container, getByRole } = render(Select, {
        props: {
          options: testOptions,
          defaultValue: '1',
          name: 'readonly',
          readOnly: true,
          searchable,
          'aria-label': 'Read only select',
          onChange
        }
      })
      const trigger = getByRole('combobox')
      trigger.focus()
      expect(trigger).toHaveFocus()
      expect(trigger).toHaveAttribute('aria-readonly', 'true')
      await fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      const combobox = getByRole('combobox')
      expect(combobox).toHaveAttribute('aria-expanded', 'true')
      expect(combobox).toHaveAttribute('aria-readonly', 'true')
      await waitFor(() => expect(combobox).toHaveFocus())
      await fireEvent.click(getByRole('option', { name: 'Option 2' }))
      if (searchable) {
        await fireEvent.input(combobox, { target: { value: 'Option 2' } })
        expect(combobox).toHaveValue('Option 2')
      } else {
        expect(combobox).toHaveTextContent('Option 1')
      }
      expect(container.querySelector('input[type="hidden"]')).toHaveValue('1')
      expect(onChange).not.toHaveBeenCalled()
    }
  )

  it('disables tag removal while the field is disabled', async () => {
    const onChange = vi.fn()
    const { getAllByRole } = render(Select, {
      props: {
        options: testOptions,
        modelValue: ['1', '2'],
        multiple: true,
        disabled: true,
        'aria-label': 'Dis',
        'onUpdate:modelValue': onChange
      }
    })
    const remove = getAllByRole('button', { name: 'Clear selection Option 1' })[0]
    expect(remove).toBeDisabled()
    await fireEvent.click(remove)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('clears the search through Done', async () => {
    const onSearch = vi.fn()
    const { getByRole } = render(Select, {
      props: {
        options: testOptions,
        searchable: true,
        'aria-label': 'Done',
        'onUpdate:searchValue': onSearch
      }
    })
    await fireEvent.click(getByRole('combobox'))
    const input = document.body.querySelector('input[role="combobox"]') as HTMLInputElement
    await fireEvent.update(input, 'Opt')
    expect(input.value).toBe('Opt')
    await fireEvent.click(getByRole('button', { name: 'Done' }))
    expect(onSearch).toHaveBeenCalledWith('')
    await fireEvent.click(getByRole('combobox'))
    const reopened = document.body.querySelector('input[role="combobox"]') as HTMLInputElement
    expect(reopened.value).toBe('')
  })

  it('mounts only viewport rows plus a detached active row when active is far offscreen', async () => {
    const many = Array.from({ length: 1000 }, (_, i) => ({ label: `Option ${i}`, value: `${i}` }))
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(20, 20, 240, 32))
    const { getByRole, getAllByRole } = render(Select, {
      props: { options: many, virtual: true, listHeight: 256, 'aria-label': 'Far active' }
    })
    try {
      await fireEvent.click(getByRole('combobox'))
      const list = document.querySelector('[data-tiger-select-virtual]') as HTMLElement
      await new Promise((resolve) => setTimeout(resolve, 30))
      list.scrollTop = 39000
      await fireEvent.scroll(list)
      await waitFor(() => {
        expect(getAllByRole('option')).toHaveLength(18)
      })
      const activeId = getByRole('combobox').getAttribute('aria-activedescendant')
      const matches = getAllByRole('option').filter((node) => node.id === activeId)
      expect(activeId).toBeTruthy()
      expect(matches).toHaveLength(1)
      expect(matches[0]).toHaveTextContent('Option 0')
      expect(matches[0]).toHaveAttribute('data-active')
    } finally {
      rectSpy.mockRestore()
    }
  })

  it('aligns End in grouped virtual list using variable row offsets', async () => {
    const groups = Array.from({ length: 60 }, (_, i) => ({
      label: `Group ${i}`,
      options: [{ label: `Option ${i}`, value: `v${i}` }]
    }))
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(20, 20, 240, 32))
    try {
      const { getByRole } = render(Select, {
        props: {
          options: groups,
          virtual: true,
          listHeight: 256,
          size: 'md',
          'aria-label': 'Grouped virtual'
        }
      })
      await fireEvent.click(getByRole('combobox'))
      await nextTick()
      const list = document.querySelector('[data-tiger-select-virtual]') as HTMLElement
      list.scrollTop = 0
      await fireEvent.keyDown(getByRole('combobox'), { key: 'End' })
      await nextTick()
      const rows = groups.flatMap((_group) => [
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
    } finally {
      rectSpy.mockRestore()
    }
  })

  it('does not render a detached active row when active is inside the window', async () => {
    const many = Array.from({ length: 1000 }, (_, i) => ({ label: `Option ${i}`, value: `${i}` }))
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(20, 20, 240, 32))
    const { getByRole, getAllByRole } = render(Select, {
      props: { options: many, virtual: true, listHeight: 256, 'aria-label': 'Near active' }
    })
    await fireEvent.click(getByRole('combobox'))
    const options = getAllByRole('option')
    expect(options).toHaveLength(12)
    expect(options.filter((node) => node.hasAttribute('data-active'))).toHaveLength(1)
    const activeId = getByRole('combobox').getAttribute('aria-activedescendant')
    expect(options[0].id).toBe(activeId)
    rectSpy.mockRestore()
  })

  it('keeps mixed ungrouped options and creatable rows outside role=group', async () => {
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
    const { getByRole, getAllByRole, queryByRole } = render(Select, {
      props: {
        options,
        searchable: true,
        creatable: true,
        filterOption: () => true,
        listHeight: 1000,
        'aria-label': 'Mixed'
      }
    })
    await fireEvent.click(getByRole('combobox'))
    expect(getAllByRole('group').map((node) => node.getAttribute('aria-label'))).toEqual(['G1'])
    expect(getByRole('option', { name: 'c' }).parentElement).toBe(getByRole('listbox'))
    expect(getByRole('option', { name: 'd' }).parentElement).toBe(getByRole('listbox'))

    const input = document.body.querySelector('input[role="combobox"]') as HTMLInputElement
    await fireEvent.update(input, 'zz')
    expect(getAllByRole('group').map((node) => node.getAttribute('aria-label'))).toEqual(['G1'])
    expect(getByRole('option', { name: 'Create "zz"' }).parentElement).toBe(getByRole('listbox'))
    expect(queryByRole('option', { name: 'zz' })).toBeNull()
  })

  it('keeps groups with the same label as separate role=group containers', async () => {
    const options = [
      { label: 'G', options: [{ label: 'x1', value: 'x1' }] },
      { label: 'solo', value: 'solo' },
      { label: 'G', options: [{ label: 'x2', value: 'x2' }] }
    ]
    const { getByRole, getAllByRole } = render(Select, {
      props: { options, listHeight: 1000, 'aria-label': 'Same name' }
    })
    await fireEvent.click(getByRole('combobox'))
    const groups = getAllByRole('group')
    expect(groups).toHaveLength(2)
    expect(groups[0]).toContainElement(getByRole('option', { name: 'x1' }))
    expect(groups[0]).not.toContainElement(getByRole('option', { name: 'x2' }))
    expect(groups[1]).toContainElement(getByRole('option', { name: 'x2' }))
    expect(groups[1]).not.toContainElement(getByRole('option', { name: 'x1' }))
    expect(getByRole('option', { name: 'solo' }).parentElement).toBe(getByRole('listbox'))
  })

  it('resolves multi-select tag labels once per render when tags collapse', async () => {
    const labels = ['Alpha', 'Beta', 'Gamma']
    let labelReads = 0
    const cachedOptions = labels.map((text, index) => {
      const option = { value: String(index + 1), label: '' }
      Object.defineProperty(option, 'label', {
        enumerable: true,
        get() {
          labelReads += 1
          return text
        }
      })
      return option
    })
    const options = ref(cachedOptions)
    const tick = ref(0)
    const Host = defineComponent({
      setup() {
        return () =>
          h(Select, {
            options: options.value,
            multiple: true,
            modelValue: ['1', '2', '3'],
            maxTagCount: 1,
            'aria-label': 'Cached people',
            'data-tick': tick.value
          })
      }
    })
    const { container } = render(Host)
    await nextTick()

    options.value = []
    await nextTick()

    const beforeDirect = labelReads
    resolveSelectTags({
      value: ['1', '2', '3'],
      options: [],
      optionCache: new Map(cachedOptions.map((option) => [option.value, option])),
      maxTagCount: 1
    })
    const directReads = labelReads - beforeDirect

    labelReads = 0
    tick.value += 1
    await nextTick()

    expect(labelReads).toBeLessThanOrEqual(directReads)
    expect(container.querySelector('[role="combobox"]')).toHaveTextContent('Alpha')
    expect(container.querySelector('[aria-label="+2 more"]')).toHaveTextContent('Beta, Gamma')
  })
})
