import React, { forwardRef, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import {
  SHAKE_CLASS,
  TIGER_CHROME_ATTR,
  classNames,
  coerceTagsFormValue,
  commitTagCandidates,
  extractTagCandidates,
  formatRemoveTagLabel,
  getTagsArrowDelta,
  getTagsInputClearButtonClasses,
  getTagsInputContainerClasses,
  getTagsInputHighlightClasses,
  getTagsInputInnerInputClasses,
  getTagsInputLabels,
  mergeAriaDescribedBy,
  moveTag,
  moveTagsHighlight,
  removeTagAt,
  resolveTagsPaste,
  shouldSubmitNativeField,
  runShakeAnimation,
  isHTMLElement,
  type TagsInputProps as CoreTagsInputProps
} from '@expcat/tigercat-core'
import { useControlledState } from '../hooks/useControlledState'
import { useTigerConfig } from './tiger-config'
import { useFormItemControlContext } from './FormItemContext'
import { useInputGroupContext } from './InputGroup'
import { Icon } from './Icon'
import { Tag } from './Tag'

const TAG_DRAG_TYPE = 'application/x-tigercat-tags-input'
let nextDragId = 0

export interface TagsInputProps
  extends
    CoreTagsInputProps,
    Omit<
      React.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'defaultValue' | 'id' | 'onFocus' | 'onBlur'
    > {
  className?: string
  onChange?: (value: string[]) => void
  onAdd?: (tag: string) => void
  onRemove?: (tag: string, index: number) => void
  onClear?: () => void
  onFocus?: (event: React.FocusEvent<HTMLInputElement>) => void
  onBlur?: (event: React.FocusEvent<HTMLInputElement>) => void
  readOnly?: boolean
}

export const TagsInput = forwardRef<HTMLInputElement, TagsInputProps>(function TagsInput(
  {
    size,
    status: statusProp,
    value,
    defaultValue,
    placeholder = '',
    allowDuplicates = false,
    max,
    delimiters = [','],
    addOnBlur = false,
    beforeAdd,
    clearable = false,
    disabled = false,
    readOnly = false,
    name,
    id,
    removeTagAriaLabel,
    onChange,
    onAdd,
    onRemove,
    onClear,
    onFocus,
    onBlur,
    onClick,
    className,
    style,
    ...rest
  },
  ref
) {
  const config = useTigerConfig()
  const inputGroup = useInputGroupContext()
  const formItemControl = useFormItemControlContext()
  const inGroup = inputGroup != null
  const effectiveSize = size ?? inputGroup?.size ?? 'md'
  const status = statusProp ?? formItemControl?.status ?? 'default'
  const shakeTrigger = formItemControl?.shakeTrigger
  const effectiveDisabled = Boolean(disabled) || Boolean(formItemControl?.disabled)
  const isReadOnly = readOnly
  const effectiveId = id ?? formItemControl?.id
  const uid = useId()
  const fieldId = effectiveId ?? `tags-${uid}`
  const listId = `${fieldId}-list`
  const effectiveName = name ?? formItemControl?.name
  const formBoundValue = formItemControl?.value
  const emptyTags = useRef<string[]>([]).current
  const resolvedValue =
    value !== undefined
      ? value
      : formItemControl?.name
        ? (coerceTagsFormValue(formBoundValue) ?? emptyTags)
        : undefined
  const dir = config.direction === 'rtl' ? 'rtl' : 'ltr'
  const labels = getTagsInputLabels(config.locale)

  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const dragRef = useRef<{ id: string; tag: string; index: number } | null>(null)
  const mountedRef = useRef(false)
  const setInputRefs = (node: HTMLInputElement | null) => {
    inputRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = node
  }

  const [tags, setTags] = useControlledState<string[]>({
    value: resolvedValue,
    defaultValue: defaultValue ?? [],
    onChange: (next) => {
      onChange?.(next)
      formItemControl?.onChange?.(next)
    }
  })
  const [inputText, setInputText] = useState('')
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null)
  const [rejection, setRejection] = useState('')

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true
      return
    }
    if (status === 'error') runShakeAnimation(containerRef.current)
  }, [status, shakeTrigger])

  const isInteractive = !effectiveDisabled && !isReadOnly

  useLayoutEffect(() => {
    const drag = dragRef.current
    if (drag && (!isInteractive || tags[drag.index] !== drag.tag)) {
      dragRef.current = null
    }
  }, [isInteractive, tags])

  const commitCandidates = (candidates: string[], pendingFallback?: string) => {
    const result = commitTagCandidates(tags, candidates, {
      allowDuplicates,
      max,
      beforeAdd,
      pendingFallback
    })
    if (result.added.length > 0) {
      setTags(result.tags)
      result.added.forEach((tag) => onAdd?.(tag))
    }
    if (result.rejected.length > 0) {
      const atLimit = max !== undefined && result.tags.length >= max
      setRejection(atLimit ? labels.limitText : labels.duplicateText)
    } else if (result.added.length > 0) {
      setRejection('')
    }
    return result
  }

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!isInteractive) return
    setHighlightedIndex(null)
    const { candidates, pending } = extractTagCandidates(event.currentTarget.value, delimiters)
    if (candidates.length > 0) {
      const result = commitCandidates(candidates, pending || candidates.at(-1))
      setInputText(result.added.length > 0 ? pending : result.pending || pending)
      return
    }
    setInputText(pending)
  }

  const removeAt = (index: number) => {
    const tag = tags[index]
    if (tag === undefined) return
    setTags(removeTagAt(tags, index))
    onRemove?.(tag, index)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isInteractive) return
    if (event.key === 'Enter') {
      if (event.nativeEvent.isComposing) return
      if (!inputText.trim()) return
      event.preventDefault()
      const result = commitCandidates([inputText], inputText)
      if (result.added.length > 0) setInputText('')
      else setInputText(result.pending)
      return
    }
    if (event.key === 'Backspace' && inputText === '') {
      if (highlightedIndex !== null) {
        removeAt(highlightedIndex)
        setHighlightedIndex(null)
      } else if (tags.length > 0) {
        setHighlightedIndex(tags.length - 1)
      }
      return
    }
    if (event.key === 'Delete' && highlightedIndex !== null) {
      removeAt(highlightedIndex)
      setHighlightedIndex(null)
      return
    }
    const delta = getTagsArrowDelta(event.key, dir)
    if (delta !== null && inputText === '' && (tags.length > 0 || highlightedIndex !== null)) {
      setHighlightedIndex((prev) => moveTagsHighlight(prev, tags.length, delta))
      return
    }
    if (event.key === 'Escape' && highlightedIndex !== null) {
      setHighlightedIndex(null)
      return
    }
    if (highlightedIndex !== null) setHighlightedIndex(null)
  }

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    if (!isInteractive) return
    const text = event.clipboardData.getData('text')
    const pasted = resolveTagsPaste({
      pending: inputText,
      clipboard: text,
      delimiters,
      selectionStart: event.currentTarget.selectionStart ?? undefined,
      selectionEnd: event.currentTarget.selectionEnd ?? undefined
    })
    event.preventDefault()
    if (pasted.candidates.length === 0) {
      setInputText(pasted.pending)
      return
    }
    const result = commitCandidates(pasted.candidates, pasted.pending)
    const fallback = pasted.pending || (pasted.candidates.at(-1) ?? '')
    setInputText(result.added.length > 0 ? pasted.pending : result.pending || fallback)
  }

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    const next = event.relatedTarget as Node | null
    if (containerRef.current && next && containerRef.current.contains(next)) {
      return
    }
    setHighlightedIndex(null)
    if (addOnBlur && inputText.trim() && isInteractive) {
      const result = commitCandidates([inputText], inputText)
      if (result.added.length > 0) setInputText('')
    }
    formItemControl?.onBlur?.()
    onBlur?.(event)
  }

  const handleClear = () => {
    if (!isInteractive || tags.length === 0) return
    setTags([])
    setInputText('')
    setHighlightedIndex(null)
    onClear?.()
    inputRef.current?.focus()
  }

  const focusInput = () => inputRef.current?.focus()

  const handleContainerClick = (event: React.MouseEvent<HTMLDivElement>) => {
    onClick?.(event)
    if (event.defaultPrevented) return
    if (!(isHTMLElement(event.target) && event.target.tagName === 'BUTTON')) focusInput()
  }

  const handleClose = (index: number, event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    removeAt(index)
    focusInput()
  }

  const hasExtras = false
  const isFull = max !== undefined && tags.length >= max
  const removeLabelTemplate = removeTagAriaLabel ?? labels.removeTagLabel
  const labelledby =
    typeof rest['aria-labelledby'] === 'string' && rest['aria-labelledby'].trim()
      ? rest['aria-labelledby']
      : formItemControl?.labelId
  const describedBy = mergeAriaDescribedBy(
    mergeAriaDescribedBy(
      typeof rest['aria-describedby'] === 'string' ? rest['aria-describedby'] : undefined,
      rejection ? `${fieldId}-rejection` : undefined
    ),
    formItemControl?.describedBy
  )

  const containerNode = (
    <div
      {...rest}
      ref={containerRef}
      className={classNames(
        getTagsInputContainerClasses(effectiveSize, status, {
          disabled: effectiveDisabled,
          inGroup: inGroup && !hasExtras
        }),
        !hasExtras ? className : undefined
      )}
      style={!hasExtras ? style : undefined}
      data-state={isFull ? 'full' : undefined}
      onClick={handleContainerClick}
      onAnimationEnd={() => containerRef.current?.classList.remove(SHAKE_CLASS)}
      {...{ [TIGER_CHROME_ATTR]: '' }}>
      <span id={listId} role="list" className="contents">
        {tags.map((tag, index) => (
          <span
            key={`${tag}-${index}`}
            id={`${fieldId}-tag-${index}`}
            role="listitem"
            draggable={isInteractive}
            onDragStart={(event) => {
              if (!isInteractive || !event.dataTransfer) return
              const dragId = `${uid}-${++nextDragId}`
              event.dataTransfer.setData(TAG_DRAG_TYPE, dragId)
              dragRef.current = { id: dragId, tag, index }
            }}
            onDragEnd={() => {
              dragRef.current = null
            }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              const drag = dragRef.current
              if (
                !isInteractive ||
                !drag ||
                event.dataTransfer?.getData(TAG_DRAG_TYPE) !== drag.id
              ) {
                return
              }
              dragRef.current = null
              if (tags[drag.index] === drag.tag) setTags(moveTag(tags, drag.index, index))
            }}>
            <Tag
              size={effectiveSize === 'lg' ? 'md' : 'sm'}
              closable={isInteractive}
              closeAriaLabel={formatRemoveTagLabel(removeLabelTemplate, tag)}
              className={index === highlightedIndex ? getTagsInputHighlightClasses() : undefined}
              onClose={(event) => handleClose(index, event)}>
              {tag}
            </Tag>
          </span>
        ))}
      </span>
      <input
        ref={setInputRefs}
        className={getTagsInputInnerInputClasses()}
        type="text"
        value={inputText}
        placeholder={tags.length === 0 ? placeholder : ''}
        disabled={effectiveDisabled}
        readOnly={isReadOnly}
        id={effectiveId}
        aria-label={typeof rest['aria-label'] === 'string' ? rest['aria-label'] : undefined}
        aria-labelledby={labelledby}
        aria-invalid={status === 'error' ? true : undefined}
        aria-required={formItemControl?.required ? true : undefined}
        aria-describedby={describedBy}
        aria-owns={tags.length > 0 ? listId : undefined}
        aria-activedescendant={
          highlightedIndex !== null ? `${fieldId}-tag-${highlightedIndex}` : undefined
        }
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onFocus={onFocus}
        onBlur={handleBlur}
      />
      {clearable && tags.length > 0 && isInteractive && (
        <button
          type="button"
          className={getTagsInputClearButtonClasses()}
          onMouseDown={(event) => event.preventDefault()}
          onClick={handleClear}
          aria-label={labels.clearAllLabel}>
          <Icon name="close" size="sm" aria-hidden />
        </button>
      )}
      {shouldSubmitNativeField({ name: effectiveName, disabled: effectiveDisabled }) ? (
        tags.length > 0 ? (
          tags.map((tag, index) => (
            <input key={`hidden-${index}`} type="hidden" name={effectiveName} value={tag} />
          ))
        ) : (
          <input type="hidden" name={effectiveName} value="" />
        )
      ) : null}
      {rejection ? (
        <span id={`${fieldId}-rejection`} className="sr-only" aria-live="polite">
          {rejection}
        </span>
      ) : null}
    </div>
  )

  return containerNode
})

TagsInput.displayName = 'TagsInput'

export default TagsInput
