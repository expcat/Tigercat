import { describe, expect, it, vi } from 'vitest'
import {
  getValueByPath,
  validateRule,
  validateField,
  validateForm,
  getFieldError,
  createFormErrorMap,
  clearFieldErrors,
  getErrorFields,
  FORM_VALIDATION_PRESETS,
  createFormValidationRule,
  validateFormFields,
  createFormValidationDebouncer,
  getFormValidationLabels
} from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'

describe('form-validation', () => {
  describe('getValueByPath', () => {
    it('gets nested value with dot notation', () => {
      expect(getValueByPath({ name: 'John' }, 'name')).toBe('John')
      expect(getValueByPath({ user: { name: 'John' } }, 'user.name')).toBe('John')
      expect(getValueByPath({ a: { b: { c: 'deep' } } }, 'a.b.c')).toBe('deep')
    })

    it('returns undefined for non-existent path', () => {
      expect(getValueByPath({ name: 'John' }, 'age')).toBe(undefined)
      expect(getValueByPath({ user: {} }, 'user.name')).toBe(undefined)
      expect(getValueByPath(undefined, 'name')).toBe(undefined)
      expect(getValueByPath({ name: 'John' }, '')).toBe(undefined)
    })

    it('handles array-like paths through objects', () => {
      // Note: This is object access, not array access
      expect(getValueByPath({ items: { '0': 'first' } }, 'items.0')).toBe('first')
    })
  })

  describe('validateRule', () => {
    describe('required validation', () => {
      it('fails for empty string when required', async () => {
        const result = await validateRule('', { required: true })
        expect(result).toBe('This field is required')
      })

      it('fails for null when required', async () => {
        const result = await validateRule(null, { required: true })
        expect(result).toBe('This field is required')
      })

      it('fails for undefined when required', async () => {
        const result = await validateRule(undefined, { required: true })
        expect(result).toBe('This field is required')
      })

      it('fails for empty array when required', async () => {
        const result = await validateRule([], { required: true })
        expect(result).toBe('This field is required')
      })

      it('passes for non-empty value when required', async () => {
        const result = await validateRule('value', { required: true })
        expect(result).toBe(null)
      })

      it('uses custom message when provided', async () => {
        const result = await validateRule('', { required: true, message: 'Custom required' })
        expect(result).toBe('Custom required')
      })
    })

    describe('type validation', () => {
      it('validates string type', async () => {
        expect(await validateRule('text', { type: 'string' })).toBe(null)
        expect(await validateRule(123, { type: 'string' })).toBe('Value must be a string')
      })

      it('validates number type', async () => {
        expect(await validateRule(123, { type: 'number' })).toBe(null)
        expect(await validateRule('123', { type: 'number' })).toBe(null) // Numeric string is valid
        expect(await validateRule('abc', { type: 'number' })).toBe('Value must be a number')
        expect(await validateRule(true, { type: 'number' })).toBe('Value must be a number')
        expect(await validateRule(false, { type: 'number' })).toBe('Value must be a number')
        expect(await validateRule([1], { type: 'number' })).toBe('Value must be a number')
      })

      it('validates boolean type', async () => {
        expect(await validateRule(true, { type: 'boolean' })).toBe(null)
        expect(await validateRule(false, { type: 'boolean' })).toBe(null)
        expect(await validateRule('true', { type: 'boolean' })).toBe('Value must be a boolean')
      })

      it('validates array type', async () => {
        expect(await validateRule([1, 2, 3], { type: 'array' })).toBe(null)
        expect(await validateRule('not array', { type: 'array' })).toBe('Value must be an array')
      })

      it('validates object type', async () => {
        expect(await validateRule({ key: 'value' }, { type: 'object' })).toBe(null)
        expect(await validateRule([1, 2], { type: 'object' })).toBe('Value must be an object')
      })

      it('validates email type', async () => {
        expect(await validateRule('test@example.com', { type: 'email' })).toBe(null)
        expect(await validateRule(1, { type: 'email' })).toBe('Please enter a valid email address')
        expect(await validateRule('invalid-email', { type: 'email' })).toBe(
          'Please enter a valid email address'
        )
      })

      it('validates phone type', async () => {
        expect(await validateRule('+1 (555) 123-4567', { type: 'phone' })).toBe(null)
        expect(await validateRule('12-34', { type: 'phone' })).toBe(
          'Please enter a valid phone number'
        )
      })

      it('validates url type', async () => {
        expect(await validateRule('https://example.com', { type: 'url' })).toBe(null)
        expect(await validateRule('not-a-url', { type: 'url' })).toBe('Please enter a valid URL')
      })

      it('validates date type', async () => {
        expect(await validateRule(new Date(), { type: 'date' })).toBe(null)
        expect(await validateRule('2024-01-01', { type: 'date' })).toBe(null)
        expect(await validateRule(new Date('invalid'), { type: 'date' })).toBe(
          'Please enter a valid date'
        )
        expect(await validateRule('invalid-date', { type: 'date' })).toBe(
          'Please enter a valid date'
        )
      })

      it('validates id-card type', async () => {
        expect(await validateRule('11010519491231002X', { type: 'id-card' })).toBe(null)
        expect(await validateRule('not-an-id', { type: 'id-card' })).toBe(
          'Please enter a valid ID card number'
        )
      })
    })

    describe('validation presets', () => {
      it('exports built-in reusable rules', async () => {
        expect(FORM_VALIDATION_PRESETS.email).toEqual({ type: 'email' })
        expect(await validateRule('invalid', FORM_VALIDATION_PRESETS.email)).toBe(
          'Please enter a valid email address'
        )
      })

      it('creates preset rules with overrides', async () => {
        const rule = createFormValidationRule('phone', {
          required: true,
          message: 'Phone is required'
        })

        expect(rule).toEqual({ type: 'phone', required: true, message: 'Phone is required' })
        expect(await validateRule('', rule)).toBe('Phone is required')
      })
    })

    describe('range validation', () => {
      it('validates string min length', async () => {
        expect(await validateRule('ab', { min: 3 })).toBe('Minimum length is 3 characters')
        expect(await validateRule('abc', { min: 3 })).toBe(null)
      })

      it('validates string max length', async () => {
        expect(await validateRule('abcd', { max: 3 })).toBe('Maximum length is 3 characters')
        expect(await validateRule('abc', { max: 3 })).toBe(null)
      })

      it('validates number min value', async () => {
        expect(await validateRule(5, { min: 10 })).toBe('Minimum value is 10')
        expect(await validateRule(10, { min: 10 })).toBe(null)
      })

      it('validates number max value', async () => {
        expect(await validateRule(15, { max: 10 })).toBe('Maximum value is 10')
        expect(await validateRule(10, { max: 10 })).toBe(null)
      })

      it('validates numeric strings by value for number rules', async () => {
        expect(await validateRule(' 12 ', { type: 'number', max: 10 })).toBe('Maximum value is 10')
        expect(await validateRule('0x10', { type: 'number', min: 17 })).toBe('Minimum value is 17')
        expect(await validateRule('2e1', { type: 'number', min: 20, max: 20 })).toBe(null)
      })

      it('validates array min length', async () => {
        expect(await validateRule([1], { min: 2 })).toBe('Minimum 2 items required')
        expect(await validateRule([1, 2], { min: 2 })).toBe(null)
      })

      it('validates array max length', async () => {
        expect(await validateRule([1, 2, 3], { max: 2 })).toBe('Maximum 2 items allowed')
        expect(await validateRule([1, 2], { max: 2 })).toBe(null)
      })
    })

    describe('pattern validation', () => {
      it('validates against regex pattern', async () => {
        expect(await validateRule('abc123', { pattern: /^[a-z]+$/ })).toBe(
          'Value does not match the required pattern'
        )
        expect(await validateRule('abc', { pattern: /^[a-z]+$/ })).toBe(null)
      })

      it('does not skip matches when the pattern has a global flag', async () => {
        const pattern = /abc/g
        expect(await validateRule('abc', { pattern })).toBe(null)
        expect(await validateRule('abc', { pattern })).toBe(null)
      })

      it('uses custom message for pattern failure', async () => {
        expect(await validateRule('123', { pattern: /^[a-z]+$/, message: 'Letters only' })).toBe(
          'Letters only'
        )
      })
    })

    describe('custom validator', () => {
      it('supports sync validator function', async () => {
        const validator = (value: unknown) => {
          if (value !== 'valid') return 'Must be valid'
          return null
        }
        expect(await validateRule('invalid', { validator })).toBe('Must be valid')
        expect(await validateRule('valid', { validator })).toBe(null)
      })

      it('supports async validator function', async () => {
        const pending: Array<{
          resolve: (value: boolean | string) => void
          reject: (reason?: unknown) => void
        }> = []
        const validator = vi.fn(
          () =>
            new Promise<boolean | string>((resolve, reject) => {
              pending.push({ resolve, reject })
            })
        )

        const invalidRun = validateRule('invalid', { validator })
        expect(pending).toHaveLength(1)
        let invalidSettled = false
        void invalidRun.then(() => {
          invalidSettled = true
        })
        await Promise.resolve()
        expect(invalidSettled).toBe(false)

        pending[0]?.resolve('Must be valid')
        expect(await invalidRun).toBe('Must be valid')
        expect(invalidSettled).toBe(true)

        const rejectedRun = validateRule('rejected', { validator })
        expect(pending).toHaveLength(2)
        let rejectedSettled = false
        void rejectedRun.then(() => {
          rejectedSettled = true
        })
        await Promise.resolve()
        expect(rejectedSettled).toBe(false)

        pending[1]?.reject(new Error('network failure'))
        expect(await rejectedRun).toBe('Validation error occurred')

        const validRun = validateRule('valid', { validator })
        expect(pending).toHaveLength(3)
        pending[2]?.resolve(true)
        expect(await validRun).toBe(null)
      })

      it('receives allValues for cross-field validation', async () => {
        const validator = vi.fn((value, allValues) => {
          if (allValues?.password !== allValues?.confirmPassword) {
            return 'Passwords must match'
          }
          return null
        })

        const allValues = { password: 'secret', confirmPassword: 'different' }
        await validateRule('different', { validator }, allValues)

        expect(validator).toHaveBeenCalledWith('different', allValues)
      })
    })

    describe('transform', () => {
      it('transforms value before validation', async () => {
        const transform = (value: unknown) => String(value).trim()
        expect(await validateRule('  ', { required: true, transform })).toBe(
          'This field is required'
        )
        expect(await validateRule('  value  ', { pattern: /^value$/, transform })).toBe(null)
        expect(await validateRule('  value  ', { pattern: /^value$/ })).toBe(
          'Value does not match the required pattern'
        )
      })
    })

    describe('skip validation when not required and empty', () => {
      it('skips type and range validation for empty optional fields', async () => {
        expect(await validateRule('', { type: 'email' })).toBe(null)
        expect(await validateRule(null, { type: 'email' })).toBe(null)
        expect(await validateRule('', { min: 5 })).toBe(null)
      })
    })
  })

  describe('validateField', () => {
    it('validates field with single rule', async () => {
      const rules = { required: true }
      expect(await validateField('name', '', rules)).toBe('This field is required')
      expect(await validateField('name', 'John', rules)).toBe(null)
    })

    it('validates field with multiple rules (array)', async () => {
      const rules = [{ required: true }, { type: 'email' as const }]
      const result = await validateField('email', '', rules)
      expect(result).toBe('This field is required')
    })

    it('respects trigger option', async () => {
      const rules = [
        { required: true, trigger: 'blur' as const },
        { min: 3, trigger: 'change' as const }
      ]

      // Only blur rules should run
      const blurResult = await validateField('name', 'Jo', rules, {}, 'blur')
      expect(blurResult).toBe(null)

      // Only change rules should run
      const changeResult = await validateField('name', 'Jo', rules, {}, 'change')
      expect(changeResult).toBe('Minimum length is 3 characters')
    })

    it('returns null when rules is undefined', async () => {
      const result = await validateField('name', 'value', undefined)
      expect(result).toBe(null)
    })
  })

  describe('validateForm', () => {
    it('validates all fields in form', async () => {
      const values = { name: '', email: 'invalid' }
      const rules = {
        name: { required: true },
        email: [{ required: true }, { type: 'email' as const }]
      }

      const result = await validateForm(values, rules)

      expect(result.valid).toBe(false)
      expect(result.errors).toHaveLength(2)
      expect(getFieldError('name', result.errors)).toBe('This field is required')
      expect(getFieldError('email', result.errors)).toBe('Please enter a valid email address')
    })

    it('returns valid result when all fields pass', async () => {
      const values = { name: 'John', email: 'john@example.com' }
      const rules = {
        name: { required: true },
        email: [{ required: true }, { type: 'email' as const }]
      }

      const result = await validateForm(values, rules)

      expect(result.valid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('validates nested field paths', async () => {
      const values = { user: { name: '' } }
      const rules = { 'user.name': { required: true } }

      const result = await validateForm(values, rules)

      expect(result.valid).toBe(false)
      expect(getFieldError('user.name', result.errors)).toBe('This field is required')
    })

    it('validates only requested fields for on-demand validation', async () => {
      const values = { name: '', email: 'invalid', phone: '1234567' }
      const rules = {
        name: { required: true },
        email: { type: 'email' as const },
        phone: { type: 'phone' as const }
      }

      const result = await validateFormFields(values, rules, ['email'])

      expect(result.valid).toBe(false)
      expect(result.errors).toEqual([
        { field: 'email', message: 'Please enter a valid email address' }
      ])
    })
  })

  describe('error utilities', () => {
    const sampleErrors = [
      { field: 'name', message: 'Name is required' },
      { field: 'email', message: 'Invalid email' },
      { field: 'age', message: 'Must be a number' }
    ]

    describe('getFieldError', () => {
      it('returns error message for existing field', () => {
        expect(getFieldError('name', sampleErrors)).toBe('Name is required')
      })

      it('returns undefined for non-existent field', () => {
        expect(getFieldError('password', sampleErrors)).toBe(undefined)
      })
    })

    describe('createFormErrorMap', () => {
      it('creates an indexed error lookup for O(1) field reads', () => {
        expect(createFormErrorMap(sampleErrors)).toEqual({
          name: 'Name is required',
          email: 'Invalid email',
          age: 'Must be a number'
        })
      })

      it('keeps the latest message when a field appears more than once', () => {
        expect(
          createFormErrorMap([
            { field: 'email', message: 'Invalid email' },
            { field: 'email', message: 'Email is required' }
          ])
        ).toEqual({ email: 'Email is required' })
      })
    })

    describe('clearFieldErrors', () => {
      it('clears single field error', () => {
        const result = clearFieldErrors('name', sampleErrors)
        expect(result).toHaveLength(2)
        expect(getFieldError('name', result)).toBe(undefined)
      })

      it('clears multiple field errors', () => {
        const result = clearFieldErrors(['name', 'email'], sampleErrors)
        expect(result).toHaveLength(1)
        expect(getFieldError('age', result)).toBe('Must be a number')
      })
    })

    describe('getErrorFields', () => {
      it('returns array of field names with errors', () => {
        const fields = getErrorFields(sampleErrors)
        expect(fields).toEqual(['name', 'email', 'age'])
      })
    })
  })

  describe('createFormValidationDebouncer', () => {
    it('debounces validation per field and runs the latest task', async () => {
      const firstValidation = vi.fn()
      const latestValidation = vi.fn()
      const callbacks = new Map<number, () => void>()
      let nextHandle = 0
      const debouncer = createFormValidationDebouncer({
        delay: 200,
        setTimer: (callback) => {
          nextHandle += 1
          callbacks.set(nextHandle, callback)
          return nextHandle
        },
        clearTimer: (handle) => callbacks.delete(handle)
      })

      const firstPromise = debouncer.schedule('name', firstValidation)
      const latestPromise = debouncer.schedule('name', latestValidation)

      expect(debouncer.isPending('name')).toBe(true)
      expect(callbacks.size).toBe(1)

      callbacks.get(nextHandle)?.()
      await Promise.all([firstPromise, latestPromise])

      expect(firstValidation).not.toHaveBeenCalled()
      expect(latestValidation).toHaveBeenCalledTimes(1)
      expect(debouncer.isPending()).toBe(false)
    })

    it('flushes pending validation immediately', async () => {
      const validate = vi.fn()
      const debouncer = createFormValidationDebouncer({ delay: 200 })

      const promise = debouncer.schedule('email', validate)
      await debouncer.flush('email')
      await promise

      expect(validate).toHaveBeenCalledTimes(1)
      expect(debouncer.isPending('email')).toBe(false)
    })
  })

  describe('localized messages', () => {
    const zh = getFormValidationLabels(zhCN)

    it('uses provided messages for required/type/preset errors', async () => {
      expect(await validateRule('', { required: true }, undefined, zh)).toBe('此字段为必填项')
      expect(await validateRule(123, { type: 'string' }, undefined, zh)).toBe('值必须是字符串')
      expect(await validateRule('bad', { type: 'email' }, undefined, zh)).toBe(
        '请输入有效的邮箱地址'
      )
    })

    it('interpolates {min}/{max} in localized range messages', async () => {
      expect(await validateRule('a', { min: 3 }, undefined, zh)).toBe('长度不能少于 3 个字符')
      expect(await validateRule([1, 2, 3, 4], { type: 'array', max: 2 }, undefined, zh)).toBe(
        '最多允许 2 项'
      )
    })

    it('keeps per-rule message at the highest priority over locale', async () => {
      expect(await validateRule('', { required: true, message: 'Custom' }, undefined, zh)).toBe(
        'Custom'
      )
    })

    it('threads messages through validateField and validateForm', async () => {
      expect(await validateField('name', '', { required: true }, undefined, undefined, zh)).toBe(
        '此字段为必填项'
      )

      const result = await validateForm({ name: '' }, { name: { required: true } }, zh)
      expect(result.valid).toBe(false)
      expect(result.errors[0].message).toBe('此字段为必填项')
    })
  })
})
