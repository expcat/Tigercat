/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/vue'
import { computed, defineComponent, h, nextTick } from 'vue'
import { useFormController } from '@expcat/tigercat-vue/useFormController'
import type { FormController, FormControllerOptions } from '@expcat/tigercat-core'

// Mounts a component that renders errors.length | hasErrors | errorsByField.name,
// each read through its own computed the way a template reads the controller.
function mountValidationState(options: FormControllerOptions) {
  let form!: FormController
  const view = render(
    defineComponent({
      setup() {
        form = useFormController(options)
        const errorCount = computed(() => form.errors.length)
        const hasErrors = computed(() => form.hasErrors)
        const nameError = computed(() => form.errorsByField.name)
        return () =>
          h('output', [errorCount.value, hasErrors.value, nameError.value ?? '-'].join('|'))
      }
    })
  )
  return { form, state: () => view.container.textContent }
}

describe('useFormController (Vue)', () => {
  describe('values', () => {
    it('initializes with given values', () => {
      const form = useFormController({ initialValues: { name: 'Alice', age: 30 } })
      expect(form.values).toEqual({ name: 'Alice', age: 30 })
    })

    it('defaults to empty object', () => {
      const form = useFormController()
      expect(form.values).toEqual({})
    })

    it('setFieldValue updates a single field', () => {
      const form = useFormController({ initialValues: { name: '' } })
      form.setFieldValue('name', 'Bob')
      expect(form.values.name).toBe('Bob')
    })

    it('setFieldValue writes nested dotted paths', () => {
      const form = useFormController({ initialValues: { user: { email: '' } } })
      form.setFieldValue('user.email', 'a@b.c')
      expect(form.getFieldValue('user.email')).toBe('a@b.c')
      expect(form.values['user.email']).toBeUndefined()
    })

    it('setValues updates multiple fields', () => {
      const form = useFormController({ initialValues: { a: 1, b: 2 } })
      form.setValues({ a: 10, b: 20 })
      expect(form.values.a).toBe(10)
      expect(form.values.b).toBe(20)
    })

    it('getFieldValue reads a field', () => {
      const form = useFormController({ initialValues: { x: 42 } })
      expect(form.getFieldValue('x')).toBe(42)
    })
  })

  describe('validation', () => {
    it('validate returns true when no rules', async () => {
      const form = useFormController({ initialValues: { name: '' } })
      const valid = await form.validate()
      expect(valid).toBe(true)
      expect(form.errors).toEqual([])
    })

    it('validate catches required field errors', async () => {
      const { form, state } = mountValidationState({
        initialValues: { name: '' },
        rules: { name: { required: true, message: 'Name is required' } }
      })
      expect(state()).toBe('0|false|-')

      const valid = await form.validate()
      await nextTick()
      expect(valid).toBe(false)
      expect(form.errors).toEqual([{ field: 'name', message: 'Name is required' }])
      expect(state()).toBe('1|true|Name is required')

      form.clearValidate()
      await nextTick()
      expect(state()).toBe('0|false|-')
    })

    it('rendered state follows later validations', async () => {
      const { form, state } = mountValidationState({
        initialValues: { name: '' },
        rules: { name: { required: true, message: 'Required' } }
      })
      await form.validate()
      await nextTick()
      expect(state()).toBe('1|true|Required')

      form.setFieldValue('name', 'Ada')
      await form.validate()
      await nextTick()
      expect(state()).toBe('0|false|-')

      form.setFieldValue('name', '')
      await form.validate()
      await nextTick()
      expect(state()).toBe('1|true|Required')
    })

    it('validateField validates a single field', async () => {
      const form = useFormController({
        initialValues: { email: 'bad' },
        rules: { email: { type: 'email', message: 'Invalid email' } }
      })

      const error = await form.validateField('email')
      expect(error).toBe('Invalid email')
      expect(form.errorsByField.email).toBe('Invalid email')
    })

    it('validateFields validates subset', async () => {
      const form = useFormController({
        initialValues: { a: '', b: '' },
        rules: {
          a: { required: true, message: 'A required' },
          b: { required: true, message: 'B required' }
        }
      })

      const valid = await form.validateFields(['a'])
      expect(valid).toBe(false)
      expect(form.errorsByField.a).toBe('A required')
      expect(form.errorsByField.b).toBeUndefined()
    })

    it('clearValidate clears all errors', async () => {
      const form = useFormController({
        initialValues: { name: '' },
        rules: { name: { required: true, message: 'Required' } }
      })

      await form.validate()
      expect(form.hasErrors).toBe(true)

      form.clearValidate()
      expect(form.errors).toEqual([])
    })

    it('clearValidate clears specific field', async () => {
      const form = useFormController({
        initialValues: { a: '', b: '' },
        rules: {
          a: { required: true, message: 'A' },
          b: { required: true, message: 'B' }
        }
      })

      await form.validate()
      expect(form.errors.length).toBe(2)

      form.clearValidate('a')
      expect(form.errorsByField.a).toBeUndefined()
      expect(form.errorsByField.b).toBe('B')
    })
  })

  describe('reset', () => {
    it('resets values and clears errors', async () => {
      const form = useFormController({
        initialValues: { name: 'init' },
        rules: { name: { required: true, message: 'R' } }
      })

      form.setFieldValue('name', '')
      await form.validate()
      expect(form.hasErrors).toBe(true)

      form.reset()
      expect(form.values.name).toBe('init')
      expect(form.errors).toEqual([])
    })
  })

  describe('undo/redo', () => {
    it('canUndo/canRedo are false when undoable is off', () => {
      const form = useFormController({ initialValues: { x: 1 } })
      expect(form.canUndo).toBe(false)
      expect(form.canRedo).toBe(false)
    })

    it('supports undo and redo when undoable', () => {
      const form = useFormController({ initialValues: { x: 1 }, undoable: true })

      form.setFieldValue('x', 2)
      form.setFieldValue('x', 3)
      expect(form.values.x).toBe(3)
      expect(form.canUndo).toBe(true)

      form.undo()
      expect(form.values.x).toBe(2)

      form.undo()
      expect(form.values.x).toBe(1)
      expect(form.canUndo).toBe(false)

      expect(form.canRedo).toBe(true)
      form.redo()
      expect(form.values.x).toBe(2)
    })
  })
})
