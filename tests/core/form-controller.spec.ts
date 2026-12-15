/**
 * @vitest-environment node
 */

import { describe, expect, it, vi } from 'vitest'
import {
  createFormEngine,
  cloneFormValues,
  setValueByPath,
  getValueByPath,
  createFormValidationDebouncer,
  isFormValidationCancelled,
  isFormValidationSuperseded,
  validateRule,
  getFormValidationLabels,
  extractFormChangeValue
} from '@expcat/tigercat-core'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'

describe('setValueByPath', () => {
  it('writes a top-level key', () => {
    const next = setValueByPath({ name: '' }, 'name', 'Ada')
    expect(next).toEqual({ name: 'Ada' })
  })

  it('writes a nested path without a top-level dotted key', () => {
    const next = setValueByPath({ user: { email: '' } }, 'user.email', 'a@b.c')
    expect(next.user).toEqual({ email: 'a@b.c' })
    expect(next['user.email']).toBeUndefined()
    expect(getValueByPath(next, 'user.email')).toBe('a@b.c')
  })

  it('creates missing intermediate objects', () => {
    const next = setValueByPath({}, 'user.profile.name', 'Ada')
    expect(getValueByPath(next, 'user.profile.name')).toBe('Ada')
  })
})

describe('createFormEngine', () => {
  it('setFieldValue writes nested paths', () => {
    const engine = createFormEngine({ initialValues: { user: { email: '' } } })
    engine.setFieldValue('user.email', 'a@b.c')
    expect(engine.getFieldValue('user.email')).toBe('a@b.c')
    expect(engine.values['user.email']).toBeUndefined()
  })

  it('replaces an existing Date and notifies listeners', () => {
    const onValuesChange = vi.fn()
    const engine = createFormEngine({
      initialValues: { when: new Date('2026-01-01') },
      onValuesChange
    })
    const listener = vi.fn()
    engine.subscribe(listener)

    engine.setFieldValue('when', new Date('2026-02-01'))

    expect(engine.getFieldValue('when')).toEqual(new Date('2026-02-01'))
    expect(onValuesChange).toHaveBeenCalledTimes(1)
    expect(onValuesChange.mock.calls[0][0].when).toEqual(new Date('2026-02-01'))
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('validateField does not throw on circular fieldDependencies', async () => {
    const engine = createFormEngine({
      initialValues: { a: '1', b: '2' },
      rules: {
        a: { required: true },
        b: { required: true }
      },
      fieldDependencies: { a: ['b'], b: ['a'] }
    })
    await expect(engine.validateField('a')).resolves.toBeNull()
  })

  it('accepts fieldDependencies as a plain object', async () => {
    const engine = createFormEngine({
      initialValues: { password: 'x', confirm: 'y' },
      rules: {
        confirm: {
          validator: (_value, values) =>
            values?.password === values?.confirm ? true : 'Must match'
        }
      },
      fieldDependencies: { confirm: ['password'] }
    })
    await engine.validateField('password')
    expect(engine.errorsByField.confirm).toBe('Must match')
  })

  it('clears errors on hidden fields and still revalidates dependents', async () => {
    const engine = createFormEngine({
      initialValues: { accountType: 'personal', companyName: 'Acme', city: '' },
      rules: {
        companyName: { required: true, message: 'Company required' },
        city: { required: true, message: 'City required' }
      },
      conditions: {
        companyName: { showWhen: { field: 'accountType', value: 'company' } }
      },
      fieldDependencies: { city: ['companyName'] }
    })

    await engine.validateField('companyName')
    expect(engine.errorsByField.companyName).toBeUndefined()
    expect(engine.errorsByField.city).toBe('City required')
  })

  it('snapshots on commit so undo restores nested values', () => {
    const engine = createFormEngine({
      initialValues: { user: { name: 'Ada' } },
      undoable: true
    })
    engine.setFieldValue('user.name', 'Grace')
    expect(engine.canUndo).toBe(true)
    engine.undo()
    expect(engine.getFieldValue('user.name')).toBe('Ada')
  })

  it('undo survives in-place nested mutation after snapshot', () => {
    const engine = createFormEngine({
      initialValues: { user: { name: 'Ada' } },
      undoable: true
    })
    engine.setFieldValue('user.name', 'Grace')
    const live = engine.getValues().user as { name: string }
    live.name = 'mutated'
    engine.undo()
    expect(engine.getFieldValue('user.name')).toBe('Ada')
  })

  it('does not build history when undoable is false', () => {
    const engine = createFormEngine({ initialValues: { x: 1 }, undoable: false })
    engine.setFieldValue('x', 2)
    expect(engine.canUndo).toBe(false)
  })

  it('uses locale messages for required errors', async () => {
    const engine = createFormEngine({
      initialValues: { name: '' },
      rules: { name: { required: true } },
      locale: zhTW
    })
    const error = await engine.validateField('name')
    expect(error).toBe(getFormValidationLabels(zhTW).required)
    expect(error).not.toBe('此字段为必填项')
    expect(error).not.toBe('This field is required')
  })
})

describe('cloneFormValues', () => {
  it('does not share nested references', () => {
    const source = { user: { name: 'Ada' } }
    const cloned = cloneFormValues(source)
    ;(cloned.user as { name: string }).name = 'Grace'
    expect(source.user.name).toBe('Ada')
  })
})

describe('typed validation', () => {
  it('rejects booleans and arrays for type number', async () => {
    expect(await validateRule(true, { type: 'number' })).toBe('Value must be a number')
    expect(await validateRule(false, { type: 'number' })).toBe('Value must be a number')
    expect(await validateRule([1], { type: 'number' })).toBe('Value must be a number')
    expect(await validateRule('123', { type: 'number' })).toBe(null)
  })

  it('rejects non-strings for email and Invalid Date for date', async () => {
    expect(await validateRule(1, { type: 'email' })).toBe('Please enter a valid email address')
    expect(await validateRule(new Date('invalid'), { type: 'date' })).toBe(
      'Please enter a valid date'
    )
  })
})

describe('extractFormChangeValue', () => {
  it('writes native radio value instead of checked', () => {
    const event = { target: { type: 'radio', value: 'a', checked: true } }
    expect(extractFormChangeValue(event)).toEqual({ found: true, value: 'a' })
  })

  it('writes native checkbox as boolean', () => {
    const event = { target: { type: 'checkbox', value: 'on', checked: true } }
    expect(extractFormChangeValue(event)).toEqual({ found: true, value: true })
  })

  it('does not write upload/signature payloads as field values', () => {
    expect(extractFormChangeValue({ empty: true })).toEqual({ found: false })
    expect(extractFormChangeValue({ fileList: [] })).toEqual({ found: false })
    expect(extractFormChangeValue({ originFileObj: {} })).toEqual({ found: false })
  })

  it('keeps primitives including 0 and empty string', () => {
    expect(extractFormChangeValue(0)).toEqual({ found: true, value: 0 })
    expect(extractFormChangeValue('')).toEqual({ found: true, value: '' })
    expect(extractFormChangeValue(undefined)).toEqual({ found: false })
  })
})

describe('trigger and validate generation', () => {
  it('keeps blur errors when a change trigger does not run that rule', async () => {
    const engine = createFormEngine({
      initialValues: { name: '' },
      rules: {
        name: [
          { required: true, trigger: 'blur', message: 'blur required' },
          { min: 3, trigger: 'change', message: 'too short' }
        ]
      }
    })
    expect(await engine.validateField('name', undefined, 'blur')).toBe('blur required')
    expect(await engine.validateField('name', undefined, 'change')).toBe('blur required')
    engine.setFieldValue('name', 'Ada')
    expect(await engine.validateField('name', undefined, 'change')).toBe('blur required')
    expect(await engine.validateField('name', undefined, 'blur')).toBeNull()
  })

  it('merges item rules with form rules', async () => {
    const engine = createFormEngine({
      initialValues: { name: '' },
      rules: { name: { required: true, message: 'need name' } }
    })
    engine.registerFieldRules('name', { min: 3, message: 'short' })
    expect(await engine.validateField('name')).toBe('need name')
    engine.setFieldValue('name', 'A')
    expect(await engine.validateField('name')).toBe('short')
  })

  it('supersedes an in-flight validate', async () => {
    let release: (value: boolean) => void = () => {}
    const engine = createFormEngine({
      initialValues: { name: '' },
      rules: {
        name: {
          validator: () =>
            new Promise<boolean>((resolve) => {
              release = resolve
            })
        }
      }
    })
    const first = engine.validate()
    const second = engine.validate()
    release(true)
    await expect(first).rejects.toSatisfy(isFormValidationSuperseded)
    await expect(second).resolves.toBe(true)
  })

  it('ignores an older field result after the value changes', async () => {
    const pending: Array<(result: boolean | string) => void> = []
    const engine = createFormEngine({
      initialValues: { name: 'old' },
      rules: {
        name: {
          validator: () =>
            new Promise<boolean | string>((resolve) => {
              pending.push(resolve)
            })
        }
      }
    })

    const first = engine.validateField('name')
    engine.setFieldValue('name', 'new')
    const second = engine.validateField('name')
    pending[1]?.(true)
    await expect(second).resolves.toBeNull()
    pending[0]?.('old error')
    await expect(first).resolves.toBeNull()
    expect(engine.errors).toEqual([])
  })

  it('notifies when a dependent field is superseded during validation', async () => {
    let release: (value: boolean) => void = () => {}
    const dependentValidator = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          release = resolve
        })
    )
    const engine = createFormEngine({
      initialValues: { a: '', b: 'b' },
      rules: {
        a: { required: true, message: 'A' },
        b: { validator: dependentValidator }
      },
      fieldDependencies: { b: ['a'] }
    })
    const listener = vi.fn(() => engine.getErrors())
    engine.subscribe(listener)

    const pending = engine.validateField('a')
    await vi.waitFor(() => expect(dependentValidator).toHaveBeenCalledOnce())
    engine.registerFieldRules('b', [])
    release(true)

    await expect(pending).resolves.toBe('A')
    expect(listener.mock.results.map((result) => result.value)).toEqual([
      [{ field: 'a', message: 'A' }]
    ])
  })

  it('does not notify when the initiating field itself is superseded', async () => {
    let release: (value: boolean) => void = () => {}
    const dependentValidator = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          release = resolve
        })
    )
    const trailingValidator = vi.fn(() => Promise.resolve(true))
    const engine = createFormEngine({
      initialValues: { a: '', b: 'b', d: 'd' },
      rules: {
        a: { required: true, message: 'A' },
        b: { validator: dependentValidator },
        d: { validator: trailingValidator }
      },
      fieldDependencies: { b: ['a'], d: ['a'] }
    })
    const listener = vi.fn()
    engine.subscribe(listener)

    const pending = engine.validateField('a')
    await vi.waitFor(() => expect(dependentValidator).toHaveBeenCalledOnce())
    engine.registerFieldRules('a', [{ validator: () => true }])
    engine.registerFieldRules('b', [])
    release(true)

    await expect(pending).resolves.toBe('A')
    expect(trailingValidator).not.toHaveBeenCalled()
    expect(listener).not.toHaveBeenCalled()
  })

  it('does not push history when the value is unchanged', () => {
    const engine = createFormEngine({ initialValues: { name: 'Ada' }, undoable: true })
    engine.setFieldValue('name', 'Ada')
    expect(engine.canUndo).toBe(false)
    engine.setFieldValue('name', 'Grace')
    expect(engine.canUndo).toBe(true)
  })

  it('writes a field error', () => {
    const engine = createFormEngine({ initialValues: { file: null } })
    engine.setFieldError('file', 'Too large')
    expect(engine.errorsByField.file).toBe('Too large')
    engine.setFieldError('file', null)
    expect(engine.errorsByField.file).toBeUndefined()
  })
})

describe('createFormValidationDebouncer cancel', () => {
  it('rejects pending promises instead of resolving as valid', async () => {
    const debouncer = createFormValidationDebouncer({ delay: 200 })
    const promise = debouncer.schedule('name', () => undefined)
    debouncer.cancel('name')
    await expect(promise).rejects.toSatisfy(isFormValidationCancelled)
  })
})
