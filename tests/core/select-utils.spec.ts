import { describe, expect, it, vi } from 'vitest'
import {
  buildSelectListRows,
  clearSelectValue,
  commitSelectOption,
  createSelectOptionFromQuery,
  createSelectSearchDebouncer,
  defaultSelectFilterOption,
  filterOptions,
  findSelectTypeaheadIndex,
  getCreateSelectOptionLabel,
  getSelectActiveAlignScrollTop,
  getSelectClosedHomeEndIndex,
  getSelectOptionClasses,
  getSelectRootClasses,
  getSelectSelectedValues,
  getSelectTriggerKeyIntent,
  getSelectVirtualRowHeight,
  isSelectValueEmpty,
  normalizeSelectOptions,
  normalizeSelectValue,
  pruneCreatedSelectOptions,
  rememberSelectOptions,
  resolveCreatableSelectOption,
  resolveSelectActiveIndex,
  resolveSelectDisplayText,
  resolveSelectFilteredOptions,
  serializeSelectFormValues,
  selectGroupLabelClasses,
  shouldShowSelectClear,
  type SelectModelValue,
  type SelectOptions,
  type SelectValue
} from '@expcat/tigercat-core'

const options: SelectOptions = [
  { label: 'Alpha', value: 'alpha' },
  { label: 'Beta', value: 'beta' }
]

describe('select-utils', () => {
  it('retains string IDs only on mapped options and uses the existing list keys', () => {
    const raw = [
      { title: 'First', code: 'same', id: 'first', customId: 'ignored' },
      {
        title: 'Group',
        id: 'group-id',
        items: [
          { title: 'Second', code: 'same', id: 'second' },
          { title: 'Duplicate', code: 'duplicate', id: 'first' },
          { title: 'Empty ID', code: 'empty', id: '' },
          { title: 'Numeric ID', code: 1, id: 8 },
          { title: 'Object ID', code: 2, id: { name: 'invalid' } },
          { title: 'Null ID', code: 3, id: null },
          { title: 'No ID', code: 4, customId: 'ignored' },
          { title: 'Invalid value', id: 'invalid' },
          { title: 'Nested group', items: [{ title: 'Dropped child', code: 5, id: 'child' }] }
        ]
      }
    ]
    const mapped = normalizeSelectOptions(raw, { label: 'title', value: 'code', options: 'items' })

    expect(normalizeSelectOptions(raw)).toBe(raw)
    expect(mapped).toStrictEqual([
      { label: 'First', value: 'same', id: 'first' },
      {
        label: 'Group',
        options: [
          { label: 'Second', value: 'same', id: 'second' },
          { label: 'Duplicate', value: 'duplicate', id: 'first' },
          { label: 'Empty ID', value: 'empty', id: '' },
          { label: 'Numeric ID', value: 1 },
          { label: 'Object ID', value: 2 },
          { label: 'Null ID', value: 3 },
          { label: 'No ID', value: 4 }
        ]
      }
    ])
    expect(buildSelectListRows(mapped, null).map((row) => row.key)).toEqual([
      'first',
      'group-1-Group',
      'second',
      'first',
      '3-empty',
      '4-1',
      '5-2',
      '6-3',
      '7-4'
    ])
  })

  describe('filter and creatable', () => {
    it('skips local filtering for remote search', () => {
      expect(
        resolveSelectFilteredOptions(options, 'Alpha', { searchable: true, remote: true })
      ).toBe(options)
    })

    it('matches label and value, and keeps a group when the group name matches', () => {
      const grouped: SelectOptions = [
        {
          label: 'Fruit',
          options: [
            { label: 'Apple', value: 'a' },
            { label: 'Pear', value: 'p' }
          ]
        },
        { label: 'Beta', value: 'beta' }
      ]
      expect(filterOptions(grouped, 'rui')).toEqual([grouped[0]])
      expect(filterOptions(grouped, 'ppl')).toEqual([
        { label: 'Fruit', options: [{ label: 'Apple', value: 'a' }] }
      ])
      expect(defaultSelectFilterOption('beta', { label: 'B', value: 'beta' })).toBe(true)
    })

    it('creates a new option from a unique query and follows numeric option values', () => {
      expect(resolveCreatableSelectOption(options, 'Gamma', { creatable: true })).toEqual({
        label: 'Gamma',
        value: 'Gamma'
      })
      expect(createSelectOptionFromQuery('12', [{ label: 'One', value: 1 }])).toEqual({
        label: '12',
        value: 12
      })
    })

    it('creates when the query is not an exact match', () => {
      expect(resolveCreatableSelectOption(options, 'Alpha', { creatable: true })).toBe(null)
      expect(resolveCreatableSelectOption(options, 'alpha', { creatable: true })).toBe(null)
      expect(resolveCreatableSelectOption(options, 'ALPHA', { creatable: true })).toEqual({
        label: 'ALPHA',
        value: 'ALPHA'
      })
    })

    it('formats the creatable option from a locale template', () => {
      expect(getCreateSelectOptionLabel({ label: 'Gamma', value: 'Gamma' })).toBe('Create "Gamma"')
      expect(getCreateSelectOptionLabel({ label: 'Gamma', value: 'Gamma' }, '创建“{label}”')).toBe(
        '创建“Gamma”'
      )
      expect(getCreateSelectOptionLabel({ label: 'Gamma', value: 'Gamma' }, 'Add')).toBe(
        'Add "Gamma"'
      )
    })

    it('debounces search callbacks and keeps only the latest query', () => {
      const onSearch = vi.fn()
      const callbacks = new Map<number, () => void>()
      let nextHandle = 0
      const debouncer = createSelectSearchDebouncer({
        delay: 200,
        onSearchChange: onSearch,
        setTimer: (callback) => {
          nextHandle += 1
          callbacks.set(nextHandle, callback)
          return nextHandle
        },
        clearTimer: (handle) => callbacks.delete(handle)
      })

      debouncer.schedule('a')
      debouncer.schedule('ab')

      expect(onSearch).not.toHaveBeenCalled()
      expect(callbacks.size).toBe(1)

      callbacks.get(nextHandle)?.()
      expect(onSearch).toHaveBeenCalledWith('ab')
    })
  })

  describe('value and display', () => {
    it('treats empty string as a selected value, not empty', () => {
      expect(isSelectValueEmpty('', false)).toBe(false)
      expect(isSelectValueEmpty(undefined, false)).toBe(true)
      expect(isSelectValueEmpty([], true)).toBe(true)
      expect(
        shouldShowSelectClear({ clearable: true, disabled: false, value: '', multiple: false })
      ).toBe(true)
    })

    it('normalizes a non-array multiple value to []', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      expect(normalizeSelectValue('1', true)).toEqual([])
      expect(getSelectSelectedValues('1', true)).toEqual([])
      warn.mockRestore()
    })

    it('keeps labels for selected values missing from current options', () => {
      const cache = rememberSelectOptions(new Map(), [{ label: 'Remote', value: 'r' }], ['r'])
      expect(
        resolveSelectDisplayText({
          value: 'r',
          multiple: false,
          options: [],
          optionCache: cache,
          placeholder: 'Pick'
        })
      ).toBe('Remote')
    })

    it('drops created options once they exist in options', () => {
      expect(
        pruneCreatedSelectOptions(
          [{ label: 'Gamma', value: 'Gamma' }],
          [{ label: 'Gamma', value: 'Gamma' }]
        )
      ).toEqual([])
    })

    it('formats overflow with the locale more-count template', () => {
      expect(
        resolveSelectDisplayText({
          value: ['alpha', 'beta'],
          multiple: true,
          options,
          placeholder: 'Pick',
          maxTagCount: 1,
          moreCountText: '+{count} more'
        })
      ).toBe('Alpha +1 more')
    })

    it('commits single, toggles multiple, and clears to null / []', () => {
      expect(
        commitSelectOption({ option: options[0] as never, value: undefined, multiple: false })
      ).toBe('alpha')
      expect(
        commitSelectOption({
          option: options[0] as never,
          value: ['alpha'],
          multiple: true
        })
      ).toEqual([])
      expect(clearSelectValue(false)).toBeNull()
      expect(clearSelectValue(true)).toEqual([])
    })

    it('excludes controlled single null from selected and serialized values', () => {
      expect(normalizeSelectValue(null, false)).toBeNull()
      expect({
        selected: getSelectSelectedValues(null, false),
        serialized: serializeSelectFormValues(null, false)
      }).toEqual({ selected: [], serialized: [] })
    })

    it('selects and serializes values without losing falsy options', () => {
      const singleCases: [SelectModelValue, SelectValue[], string[]][] = [
        ['a', ['a'], ['a']],
        [undefined, [], []],
        ['', [''], ['']],
        [0, [0], ['0']],
        ['null', ['null'], ['null']],
        [[], [], []],
        [['', 'x'], [''], ['']],
        [[0, 1], [0], ['0']]
      ]
      for (const [value, selected, serialized] of singleCases) {
        expect(normalizeSelectValue(value, false)).toBe(selected[0])
        expect(getSelectSelectedValues(value, false)).toEqual(selected)
        expect(serializeSelectFormValues(value, false)).toEqual(serialized)
      }

      const values = [0, '', 'null']
      expect(normalizeSelectValue(values, true)).toBe(values)
      expect(getSelectSelectedValues(values, true)).toBe(values)
      expect(serializeSelectFormValues(values, true)).toEqual(['0', '', 'null'])
      expect(serializeSelectFormValues(['a', 'b'], true)).toEqual(['a', 'b'])
    })
  })

  describe('active index and keyboard', () => {
    it('opens on the first selected enabled item, then stays on a multi-select click', () => {
      const items = [
        { label: 'A', value: 'a' },
        { label: 'B', value: 'b' },
        { label: 'C', value: 'c' }
      ]
      expect(
        resolveSelectActiveIndex({
          items,
          previousIndex: -1,
          selectedValues: ['a', 'c'],
          reason: 'open'
        })
      ).toBe(0)
      expect(
        resolveSelectActiveIndex({
          items,
          previousIndex: 0,
          selectedValues: ['a', 'c'],
          reason: 'select',
          selectedIndex: 2
        })
      ).toBe(2)
    })

    it('keeps the current option after filter when it is still visible', () => {
      const filtered = [{ label: 'Beta', value: 'beta' }]
      expect(
        resolveSelectActiveIndex({
          items: filtered,
          previousIndex: 1,
          previousValue: 'beta',
          selectedValues: [],
          reason: 'filter'
        })
      ).toBe(0)
    })

    it('maps closed and open trigger keys', () => {
      expect(
        getSelectTriggerKeyIntent({
          key: 'ArrowDown',
          open: false,
          searchable: false,
          clearable: true,
          hasValue: false
        })
      ).toEqual({ type: 'open' })
      expect(
        getSelectTriggerKeyIntent({
          key: 'Backspace',
          open: false,
          searchable: false,
          clearable: true,
          hasValue: true
        })
      ).toEqual({ type: 'clear' })
      expect(
        getSelectTriggerKeyIntent({
          key: 'ArrowDown',
          open: true,
          searchable: false,
          clearable: true,
          hasValue: false
        })
      ).toEqual({ type: 'navigate', key: 'ArrowDown' })
      expect(
        getSelectTriggerKeyIntent({
          key: ' ',
          open: true,
          searchable: true,
          clearable: true,
          hasValue: false,
          fromSearchInput: true
        })
      ).toEqual({ type: 'none' })
      expect(getSelectClosedHomeEndIndex(options as never, 'End')).toBe(1)
    })

    it('typeahead jumps to the next prefix match', () => {
      const items = [
        { label: 'Apple', value: 'a' },
        { label: 'Apricot', value: 'p' },
        { label: 'Banana', value: 'b' }
      ]
      expect(findSelectTypeaheadIndex(items, 'ap', -1)).toBe(0)
      expect(findSelectTypeaheadIndex(items, 'ap', 0)).toBe(1)
    })
  })

  describe('virtual rows and chrome', () => {
    it('keeps virtual group row height aligned with selectGroupLabelClasses', () => {
      // selectGroupLabelClasses is py-2 (16px) + text-xs (16px line-height) = 32px for every size.
      expect(selectGroupLabelClasses).toContain('py-2')
      expect(selectGroupLabelClasses).toContain('text-xs')
      const sizes = [
        { size: 'sm' as const, optionHeight: 32 },
        { size: 'md' as const, optionHeight: 40 },
        { size: 'lg' as const, optionHeight: 48 }
      ]
      for (const { size, optionHeight } of sizes) {
        expect(getSelectVirtualRowHeight(size, 'group')).toBe(32)
        expect(getSelectVirtualRowHeight(size, 'option')).toBe(optionHeight)
      }
    })

    it('flattens groups and creatable into one window', () => {
      const rows = buildSelectListRows([{ label: 'G', options: [{ label: 'A', value: 'a' }] }], {
        label: 'new',
        value: 'new'
      })
      expect(rows.map((row) => row.kind)).toEqual(['group', 'option', 'option'])
      expect(rows[2]).toMatchObject({ kind: 'option', isCreate: true, optionIndex: 1 })
      expect(
        getSelectActiveAlignScrollTop({ scrollTop: 0, listHeight: 40, rowIndex: 2, itemHeight: 40 })
      ).toBe(80)
    })

    it('uses flex-1 in a group and logical option chrome', () => {
      expect(getSelectRootClasses(true)).toContain('flex-1')
      expect(getSelectRootClasses(false)).toContain('w-full')
      expect(
        getSelectOptionClasses({ isSelected: false, isDisabled: true, isActive: false })
      ).not.toContain('cursor-pointer')
    })
  })
})
