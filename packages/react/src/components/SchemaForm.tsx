import React, {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState
} from 'react'
import {
  classNames,
  devWarn,
  formatExportCell,
  getValueByPath,
  getSchemaFormLabels,
  narrowWidgetParams,
  mergeTigerLocale,
  type FormConditions,
  type FormFieldCondition,
  type FormHandle,
  type FormLabelPosition,
  type FormRules,
  type FormSubmitEvent,
  type FormValues,
  type SchemaFormField,
  type SchemaFormLayoutGroup,
  type SchemaFormProps as CoreSchemaFormProps,
  type SchemaFormSubmitEvent
} from '@expcat/tigercat-core'
import {
  collectSchemaFormConditions,
  collectSchemaFormRules,
  collectChangedSchemaFormPaths,
  createSchemaFormModel,
  getSchemaFormFieldSpanClasses,
  getSchemaFormFieldsClasses,
  schemaFormLabelColumnFieldStyle,
  schemaFormLabelColumnItemStyle,
  schemaFormUsesLabelColumns,
  mapSchemaFormValuesOut,
  overlaySchemaFormDirtyValues,
  resolveSchemaFormLayout,
  resolveSchemaFormWidgetType,
  schemaFormActionsClasses,
  schemaFormGroupClasses,
  schemaFormGroupDescriptionClasses,
  schemaFormGroupTitleClasses,
  schemaFormNestedGroupClasses,
  schemaFormRootClasses
} from '@expcat/tigercat-core/schema-form'
import { useTigerConfig } from './tiger-config'
import { Form, useFormContext } from './Form'
import { FormItem } from './FormItem'
import { Input } from './Input'
import { InputNumber } from './InputNumber'
import { Textarea } from './Textarea'
import { Select } from './Select'
import { Checkbox } from './Checkbox'
import { Switch } from './Switch'
import { RadioGroup } from './RadioGroup'
import { DatePicker } from './DatePicker'
import { TimePicker } from './TimePicker'
import { Cascader } from './Cascader'
import { TreeSelect } from './TreeSelect'
import { Slider } from './Slider'
import { Upload } from './Upload'
import { ColorPicker } from './ColorPicker'
import { Rate } from './Rate'
import { TagsInput } from './TagsInput'
import { Button } from './Button'

export interface SchemaFormProps
  extends
    Omit<CoreSchemaFormProps, 'style' | 'onChange' | 'onSubmit' | 'onReset'>,
    Omit<
      React.HTMLAttributes<HTMLFormElement>,
      'onChange' | 'onSubmit' | 'onReset' | 'value' | 'defaultValue' | 'content'
    > {
  renderField?: (field: SchemaFormField) => React.ReactNode
  onChange?: (values: FormValues) => void
  onSubmit?: (event: SchemaFormSubmitEvent) => void
  onReset?: () => void
  onValidate?: (fieldName: string, valid: boolean, error?: string | null) => void
  style?: React.CSSProperties
}

function renderWidget(field: SchemaFormField): React.ReactNode {
  const type = resolveSchemaFormWidgetType(field)
  const disabled = field.disabled
  const placeholder = field.placeholder
  const params = narrowWidgetParams(type ?? 'input', field.widgetParams)
  if (type === 'textarea') {
    return <Textarea placeholder={placeholder} disabled={disabled} />
  }
  if (type === 'number') {
    return (
      <InputNumber
        placeholder={placeholder}
        disabled={disabled}
        min={(params.min as number | undefined) ?? field.min}
        max={(params.max as number | undefined) ?? field.max}
        step={params.step as number | undefined}
        precision={params.precision as number | undefined}
      />
    )
  }
  if (type === 'password') {
    return <Input type="password" placeholder={placeholder} disabled={disabled} />
  }
  if (type === 'select') {
    return (
      <Select
        options={field.options ?? []}
        placeholder={placeholder}
        disabled={disabled}
        multiple={params.multiple === true}
        searchable={params.showSearch === true}
      />
    )
  }
  if (type === 'checkbox') {
    return <Checkbox disabled={disabled} />
  }
  if (type === 'switch') {
    return <Switch disabled={disabled} />
  }
  if (type === 'radio') {
    return <RadioGroup disabled={disabled} options={field.options} />
  }
  if (type === 'date') {
    return <DatePicker placeholder={placeholder} disabled={disabled} range={field.range === true} />
  }
  if (type === 'time') {
    return <TimePicker placeholder={placeholder} disabled={disabled} range={field.range === true} />
  }
  if (type === 'cascader') {
    return <Cascader options={field.options ?? []} placeholder={placeholder} disabled={disabled} />
  }
  if (type === 'tree-select') {
    return <TreeSelect treeData={field.treeData} placeholder={placeholder} disabled={disabled} />
  }
  if (type === 'slider') {
    return (
      <Slider
        disabled={disabled}
        min={(params.min as number | undefined) ?? field.min}
        max={(params.max as number | undefined) ?? field.max}
        step={params.step as number | undefined}
      />
    )
  }
  if (type === 'upload') {
    return <Upload disabled={disabled} />
  }
  if (type === 'color') {
    return <ColorPicker disabled={disabled} />
  }
  if (type === 'rate') {
    return <Rate disabled={disabled} count={field.max} />
  }
  if (type === 'tags') {
    return <TagsInput placeholder={placeholder} disabled={disabled} />
  }
  if (type == null) {
    devWarn(
      `schema-form:${field.name}`,
      `Unknown schema field type "${String(field.type)}" on "${field.name}". Pass renderField instead of a built-in control.`
    )
    return null
  }
  return (
    <Input
      placeholder={placeholder}
      disabled={disabled}
      maxLength={typeof params.maxLength === 'number' ? params.maxLength : undefined}
      prefix={typeof params.prefix === 'string' ? params.prefix : undefined}
    />
  )
}

function SchemaFormReadOnlyField({
  name,
  condition,
  children
}: {
  name: string
  condition?: FormFieldCondition
  children: React.ReactNode
}): React.ReactNode {
  const { registerFieldDisabled, clearValidate, getFieldConditionState } = useFormContext()!
  useEffect(() => {
    registerFieldDisabled(name, true)
    clearValidate(name)
    return () => registerFieldDisabled(name, null)
  }, [name, registerFieldDisabled, clearValidate])

  return getFieldConditionState(name, condition).shown ? children : null
}

function SchemaFormFieldCell({
  field,
  columns,
  labelPosition,
  renderField,
  fieldRules,
  condition,
  values
}: {
  field: SchemaFormField
  columns: 1 | 2 | 3
  labelPosition?: FormLabelPosition
  renderField?: (field: SchemaFormField) => React.ReactNode
  fieldRules?: FormRules
  condition?: FormFieldCondition
  values?: FormValues
}): React.ReactElement {
  const aligned = schemaFormUsesLabelColumns(labelPosition)
  const { name, label, readOnly, disabled } = field
  const cell = (
    <div
      className={getSchemaFormFieldSpanClasses(field.span ?? 1, columns, labelPosition)}
      style={aligned ? schemaFormLabelColumnFieldStyle : undefined}
      data-schema-field={name}
      data-schema-readonly={readOnly ? '' : undefined}>
      {readOnly ? (
        <>
          {label ? <span>{label}</span> : null}
          <span>{formatExportCell(getValueByPath(values, name), values)}</span>
        </>
      ) : (
        <FormItem
          name={name}
          label={label}
          required={disabled ? false : field.required}
          rules={disabled ? undefined : fieldRules?.[name]}
          disabled={disabled}
          condition={condition}
          extra={field.extra}
          style={aligned ? schemaFormLabelColumnItemStyle : undefined}>
          {renderField?.(field) ?? renderWidget(field)}
        </FormItem>
      )}
    </div>
  )
  return readOnly ? (
    <SchemaFormReadOnlyField name={name} condition={condition}>
      {cell}
    </SchemaFormReadOnlyField>
  ) : (
    cell
  )
}

function SchemaFormGroupView({
  group,
  nested,
  labelPosition,
  renderField,
  fieldRules,
  conditions,
  values
}: {
  group: SchemaFormLayoutGroup
  nested?: boolean
  labelPosition?: FormLabelPosition
  renderField?: (field: SchemaFormField) => React.ReactNode
  fieldRules?: FormRules
  conditions?: FormConditions
  values?: FormValues
}): React.ReactElement {
  const titleId = useId()
  const labelled = Boolean(group.title)
  const content = (
    <>
      {group.fields.length > 0 ? (
        <div className={getSchemaFormFieldsClasses(group.columns, labelPosition)}>
          {group.fields.map((field) => (
            <SchemaFormFieldCell
              key={field.name}
              field={field}
              columns={group.columns}
              labelPosition={labelPosition}
              renderField={renderField}
              fieldRules={fieldRules}
              condition={
                conditions && Object.hasOwn(conditions, field.name)
                  ? conditions[field.name]
                  : undefined
              }
              values={values}
            />
          ))}
        </div>
      ) : null}
      {group.groups.map((child) => (
        <SchemaFormGroupView
          key={child.key}
          group={child}
          nested
          labelPosition={labelPosition}
          renderField={renderField}
          fieldRules={fieldRules}
          conditions={conditions}
          values={values}
        />
      ))}
    </>
  )
  return (
    <div
      className={schemaFormGroupClasses}
      role={labelled ? 'group' : undefined}
      aria-labelledby={labelled ? titleId : undefined}
      data-schema-group={group.key}>
      {group.title ? (
        <div id={titleId} className={schemaFormGroupTitleClasses}>
          {group.title}
        </div>
      ) : null}
      {group.description ? (
        <p className={schemaFormGroupDescriptionClasses}>{group.description}</p>
      ) : null}
      {nested ? <div className={schemaFormNestedGroupClasses}>{content}</div> : content}
    </div>
  )
}

export const SchemaForm = forwardRef<FormHandle, SchemaFormProps>(function SchemaForm(
  {
    schema,
    value,
    defaultValue,
    source,
    rules,
    conditions,
    labelWidth,
    labelPosition,
    labelAlign,
    size,
    inlineMessage,
    showRequiredAsterisk,
    disabled = false,
    loading = false,
    validateDebounce,
    controller,
    undoable,
    maxHistorySize,
    fieldDependencies,
    onValidate,
    showActions = true,
    submitText,
    resetText,
    locale,
    labels: labelsOverride,
    ariaLabel,
    className,
    style,
    renderField,
    onChange,
    onSubmit,
    onReset,
    ...rest
  },
  ref
) {
  const config = useTigerConfig()
  const formRef = useRef<FormHandle>(null)
  const mergedLocale = useMemo(
    () => mergeTigerLocale(config.locale, locale),
    [config.locale, locale]
  )
  const chromeLabels = useMemo(
    () => getSchemaFormLabels(mergedLocale, labelsOverride),
    [mergedLocale, labelsOverride]
  )
  const initialModel = useMemo(
    () => createSchemaFormModel(schema, defaultValue, source),
    [schema, defaultValue, source]
  )
  const [innerModel, setInnerModel] = useState<FormValues>(initialModel)
  const dirtyPathsRef = useRef(new Set<string>())
  const controlled = value !== undefined
  const formModel = controlled ? value : innerModel
  const formRules = useMemo(() => collectSchemaFormRules(schema, rules), [schema, rules])
  const formConditions = useMemo(
    () => collectSchemaFormConditions(schema, conditions),
    [schema, conditions]
  )
  const layout = useMemo(() => resolveSchemaFormLayout(schema), [schema])

  const handleChange = useCallback(
    (values: FormValues) => {
      if (!controlled) {
        setInnerModel((current) => {
          for (const path of collectChangedSchemaFormPaths(current, values)) {
            dirtyPathsRef.current.add(path)
          }
          return values
        })
      }
      onChange?.(values)
    },
    [controlled, onChange]
  )

  useEffect(() => {
    if (controlled) return
    const seed = createSchemaFormModel(schema, defaultValue, source)
    formRef.current?.setInitialValues(seed)
    setInnerModel((current) => overlaySchemaFormDirtyValues(seed, current, dirtyPathsRef.current))
  }, [controlled, schema, defaultValue, source])

  const handleSubmit = useCallback(
    (event: FormSubmitEvent) => {
      onSubmit?.({
        ...event,
        mapped: mapSchemaFormValuesOut(schema, event.values)
      })
    },
    [onSubmit, schema]
  )

  const handleReset = useCallback(() => {
    const seed = createSchemaFormModel(schema, defaultValue, source)
    dirtyPathsRef.current.clear()
    formRef.current?.setInitialValues(seed)
    if (!controlled) setInnerModel(seed)
    formRef.current?.resetFields()
    onReset?.()
  }, [controlled, defaultValue, onReset, schema, source])

  useImperativeHandle(ref, () => ({
    validate: () => formRef.current?.validate() ?? Promise.resolve(false),
    validateFields: (fieldNames) =>
      formRef.current?.validateFields(fieldNames) ?? Promise.resolve(false),
    validateField: (fieldName, rulesOverride, trigger) =>
      formRef.current?.validateField(fieldName, rulesOverride, trigger) ?? Promise.resolve(),
    clearValidate: (fieldNames) => formRef.current?.clearValidate(fieldNames),
    resetFields: () => {
      handleReset()
    },
    setInitialValues: (values) => formRef.current?.setInitialValues(values),
    addField: (fieldName, defaultValue) => formRef.current?.addField(fieldName, defaultValue),
    removeField: (fieldName) => formRef.current?.removeField(fieldName),
    insertFieldArrayItem: (path, index, item) =>
      formRef.current?.insertFieldArrayItem(path, index, item),
    removeFieldArrayItem: (path, index) => formRef.current?.removeFieldArrayItem(path, index),
    undo: () => formRef.current?.undo(),
    redo: () => formRef.current?.redo(),
    snapshotHistory: () => formRef.current?.snapshotHistory(),
    get canUndo() {
      return formRef.current?.canUndo ?? false
    },
    get canRedo() {
      return formRef.current?.canRedo ?? false
    }
  }))

  return (
    <Form
      {...rest}
      ref={formRef}
      value={formModel}
      conditions={formConditions}
      labelWidth={labelWidth}
      labelPosition={labelPosition}
      labelAlign={labelAlign}
      size={size}
      inlineMessage={inlineMessage}
      showRequiredAsterisk={showRequiredAsterisk}
      disabled={disabled}
      loading={loading}
      validateDebounce={validateDebounce}
      controller={controller}
      undoable={undoable}
      maxHistorySize={maxHistorySize}
      fieldDependencies={fieldDependencies}
      onValidate={onValidate}
      locale={locale}
      className={classNames(schemaFormRootClasses, className)}
      style={style}
      aria-label={ariaLabel ?? rest['aria-label'] ?? chromeLabels.ariaLabel}
      data-tiger-schema-form=""
      onChange={handleChange}
      onSubmit={handleSubmit}>
      {layout.map((group) => (
        <SchemaFormGroupView
          key={group.key}
          group={group}
          labelPosition={labelPosition}
          renderField={renderField}
          fieldRules={formRules}
          conditions={formConditions}
          values={formModel}
        />
      ))}
      {showActions ? (
        <div className={schemaFormActionsClasses}>
          <Button type="button" variant="outline" onClick={handleReset}>
            {resetText ?? chromeLabels.resetText}
          </Button>
          <Button type="submit" variant="primary" loading={loading}>
            {submitText ?? chromeLabels.submitText}
          </Button>
        </div>
      ) : null}
    </Form>
  )
})

SchemaForm.displayName = 'TigerSchemaForm'

export default SchemaForm
