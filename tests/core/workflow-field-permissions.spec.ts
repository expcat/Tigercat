/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest'
import {
  applyWorkflowFieldPermissions,
  defaultWorkflowFieldPermission,
  isWorkflowFieldPermissionMode,
  listWorkflowEditableFieldNames,
  mergeWorkflowFormValues,
  resolveWorkflowFieldPermission,
  resolveWorkflowFieldPermissionMode,
  type FieldPermission,
  type WorkflowTimelineStep
} from '@expcat/tigercat-core'
import {
  collectSchemaFormRules,
  flattenSchemaFormFields,
  resolveSchemaFormLayout,
  type SchemaFormField,
  type SchemaFormSchema
} from '@expcat/tigercat-core/schema-form'

const schema: SchemaFormSchema = {
  fields: [
    { name: 'reason', label: 'Reason', required: true },
    { name: 'amount', label: 'Amount', type: 'number', required: true }
  ],
  groups: [
    {
      key: 'finance',
      title: 'Finance',
      fields: [
        { name: 'budget.code', label: 'Budget code' },
        { name: 'secretNote', label: 'Secret', hidden: true }
      ]
    }
  ]
}

const approvePermissions: Record<string, FieldPermission> = {
  reason: 'readonly',
  amount: 'hidden',
  'budget.code': 'editable'
}

describe('applyWorkflowFieldPermissions', () => {
  it('initiate applies readonly, hidden, and editable entries from the map', () => {
    const derived = applyWorkflowFieldPermissions(schema, approvePermissions, 'initiate')
    const fields = flattenSchemaFormFields(derived)
    expect(fields.map((field) => field.name)).toEqual(['reason', 'budget.code'])
    expect(fields.find((field) => field.name === 'reason')?.disabled).toBe(true)
    expect(fields.find((field) => field.name === 'budget.code')?.disabled).toBe(false)
    expect(flattenSchemaFormFields(schema).map((field) => field.name)).toEqual([
      'reason',
      'amount',
      'budget.code'
    ])
  })

  it('approve defaults unmapped visible fields to readonly without mutating the source', () => {
    const copy = structuredClone(schema)
    const derived = applyWorkflowFieldPermissions(schema, { amount: 'hidden' }, 'approve')
    const fields = flattenSchemaFormFields(derived)
    expect(fields.map((field) => field.name)).toEqual(['reason', 'budget.code'])
    expect(fields.every((field) => field.disabled)).toBe(true)
    expect(collectSchemaFormRules(derived)?.amount).toBeUndefined()
    expect(collectSchemaFormRules(derived)?.reason).toBeUndefined()
    applyWorkflowFieldPermissions(schema, approvePermissions, 'approve')
    expect(schema).toEqual(copy)
  })

  it('readonly mode forces editable permissions down to readonly and keeps hidden hidden', () => {
    const derived = applyWorkflowFieldPermissions(
      schema,
      { reason: 'editable', amount: 'hidden' },
      'readonly'
    )
    const fields = flattenSchemaFormFields(derived)
    expect(fields.map((field) => field.name)).toEqual(['reason', 'budget.code'])
    expect(fields.find((field) => field.name === 'reason')?.disabled).toBe(true)
  })

  it('prunes groups that only contain hidden fields', () => {
    const derived = applyWorkflowFieldPermissions(
      schema,
      { reason: 'hidden', amount: 'hidden', 'budget.code': 'hidden' },
      'approve'
    )
    expect(derived.groups).toBeUndefined()
    expect(resolveSchemaFormLayout(derived)).toEqual([])
  })

  it('keeps schema-hidden fields hidden when they are unmapped', () => {
    const derived = applyWorkflowFieldPermissions(schema, undefined, 'initiate')
    const fields = flattenSchemaFormFields(derived)
    expect(fields.map((field) => field.name)).toEqual(['reason', 'amount', 'budget.code'])
    expect(fields.find((field) => field.name === 'reason')?.disabled).toBe(false)
    expect(fields.find((field) => field.name === 'amount')?.disabled).toBe(false)
    expect(derived.groups?.[0]?.fields?.find((field) => field.name === 'secretNote')?.hidden).toBe(
      true
    )
  })

  it('returns an empty schema when the source is omitted', () => {
    expect(applyWorkflowFieldPermissions(undefined, undefined, 'initiate')).toEqual({})
  })

  it('reads permissions from a step', () => {
    const step: WorkflowTimelineStep = {
      key: 'manager',
      fieldPermissions: approvePermissions
    }
    const derived = applyWorkflowFieldPermissions(
      schema,
      step.fieldPermissions,
      'approve',
      step.kind
    )
    expect(flattenSchemaFormFields(derived).map((field) => field.name)).toEqual([
      'reason',
      'budget.code'
    ])
  })
})

describe('permission mode helpers', () => {
  it('defaults missing paths by mode and never upgrades readonly mode', () => {
    expect(defaultWorkflowFieldPermission('initiate')).toBe('editable')
    expect(defaultWorkflowFieldPermission('approve')).toBe('readonly')
    expect(resolveWorkflowFieldPermission('reason', undefined, 'initiate')).toBe('editable')
    expect(resolveWorkflowFieldPermission('reason', { reason: 'editable' }, 'readonly')).toBe(
      'readonly'
    )
    expect(resolveWorkflowFieldPermissionMode('nope')).toBe('readonly')
    expect(isWorkflowFieldPermissionMode('approve')).toBe(true)
    expect(isWorkflowFieldPermissionMode('write')).toBe(false)
  })
})

describe('listWorkflowEditableFieldNames', () => {
  it('treats name and readOnly as absent when a spread would drop them', () => {
    // The list replaces the names read off the derived schema. Derivation
    // builds each field by object spread, so an inherited or non-enumerable
    // `name` or `readOnly` never reaches the derived field: a dropped
    // `readOnly` leaves the field editable, a dropped `name` is no path and
    // keeps the original value.
    const nonEnumerable = (field: SchemaFormField, key: 'name' | 'readOnly') =>
      Object.defineProperty(field, key, {
        value: field[key],
        enumerable: false,
        writable: true,
        configurable: true
      })

    class ReadOnlyOnPrototype {
      name = 'target'
      get readOnly() {
        return true
      }
    }

    class NameOnPrototype {
      label = 'Target'
      get name() {
        return 'target'
      }
    }

    const shapes = [
      {
        shape: 'readOnly is a non-enumerable own property',
        field: nonEnumerable({ name: 'target', readOnly: true }, 'readOnly'),
        names: ['target', 'other'],
        target: 'sub'
      },
      {
        shape: 'readOnly is a prototype accessor',
        field: new ReadOnlyOnPrototype(),
        names: ['target', 'other'],
        target: 'sub'
      },
      {
        shape: 'name is a non-enumerable own property',
        field: nonEnumerable({ name: 'target', label: 'Target' }, 'name'),
        names: ['other'],
        target: 'orig'
      },
      {
        shape: 'name is a prototype accessor',
        field: new NameOnPrototype(),
        names: ['other'],
        target: 'orig'
      }
    ]
    const permissions: Record<string, FieldPermission> = {
      target: 'editable',
      other: 'editable'
    }

    for (const { shape, field, names, target } of shapes) {
      const schema: SchemaFormSchema = { fields: [field, { name: 'other' }] }
      expect(
        listWorkflowEditableFieldNames(schema, permissions, 'approve', 'approve'),
        shape
      ).toEqual(names)
      expect(
        mergeWorkflowFormValues(
          { target: 'orig', other: 'orig' },
          { target: 'sub', other: 'sub' },
          schema,
          permissions,
          'approve',
          'approve'
        ),
        shape
      ).toEqual({ target, other: 'sub' })
    }
  })
})

describe('mergeWorkflowFormValues', () => {
  it('overlays only editable paths onto the original values', () => {
    const original = { reason: 'Travel', amount: 1200, budget: { code: 'A-1' } }
    const submitted = { reason: 'hacked', amount: 9, budget: { code: 'B-2' } }
    const merged = mergeWorkflowFormValues(
      original,
      submitted,
      schema,
      approvePermissions,
      'approve'
    )
    expect(merged).toEqual({ reason: 'Travel', amount: 1200, budget: { code: 'B-2' } })
    expect(listWorkflowEditableFieldNames(schema, approvePermissions, 'approve')).toEqual([
      'budget.code'
    ])
  })

  it('keeps original values when submitted is omitted', () => {
    const original = { reason: 'Travel' }
    expect(
      mergeWorkflowFormValues(original, undefined, schema, approvePermissions, 'approve')
    ).toEqual({ reason: 'Travel' })
  })

  it('keeps schema disabled and readOnly fields locked during initiate', () => {
    const locked: SchemaFormSchema = {
      fields: [
        { name: 'reason', label: 'Reason', required: true, disabled: true },
        { name: 'note', label: 'Note', readOnly: true },
        { name: 'amount', label: 'Amount', type: 'number' }
      ]
    }
    const derived = applyWorkflowFieldPermissions(locked, undefined, 'initiate')
    const fields = flattenSchemaFormFields(derived)
    expect(fields.find((field) => field.name === 'reason')?.disabled).toBe(true)
    expect(fields.find((field) => field.name === 'note')?.readOnly).toBe(true)
    expect(fields.find((field) => field.name === 'note')?.disabled).not.toBe(true)
    expect(listWorkflowEditableFieldNames(locked, undefined, 'initiate')).toEqual(['amount'])
    const reopen: Record<string, FieldPermission> = { reason: 'editable', note: 'editable' }
    expect(listWorkflowEditableFieldNames(locked, reopen, 'initiate')).toEqual(['amount'])
    expect(
      flattenSchemaFormFields(applyWorkflowFieldPermissions(locked, reopen, 'initiate')).find(
        (field) => field.name === 'reason'
      )?.disabled
    ).toBe(true)
    expect(
      mergeWorkflowFormValues(
        { reason: 'Travel', note: 'keep', amount: 100 },
        { reason: 'hacked', note: 'changed', amount: 9 },
        locked,
        undefined,
        'initiate'
      )
    ).toEqual({ reason: 'Travel', note: 'keep', amount: 9 })
    expect(locked.fields?.map((field) => field.disabled)).toEqual([true, undefined, undefined])
  })
})
