import React, {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import type {
  AutoCompleteOption,
  AutoCompleteProps as CoreAutoCompleteProps,
  AutoCompleteValue
} from '@expcat/tigercat-core'
import { icon20ViewBox } from '@expcat/tigercat-core/icons/picker'
import {
  classNames,
  SHAKE_CLASS,
  TIGER_CHROME_ATTR,
  autoCompleteOptionIdentity,
  filterAutoCompleteOptions,
  getAutoCompleteInputClasses,
  getAutoCompleteOptionClasses,
  getAutoCompleteOptionKey,
  getAutoCompletePanelStyle,
  getAutoCompleteVirtualItemHeight,
  shouldVirtualizeAutoCompleteList,
  getAutoCompleteRootClasses,
  getAutoCompleteKeyIntent,
  getEmptyLabels,
  getInitialPickerActiveIndex,
  getPickerComboboxAria,
  getPickerListboxAria,
  getPickerNavigationIndex,
  getPickerOptionAria,
  getPickerOptionId,
  getSelectLabels,
  isAutoCompleteEmptyValue,
  isImeCompositionEvent,
  isSameAutoCompleteValue,
  mergeAriaDescribedBy,
  mergeTigerLocale,
  resolveAutoCompleteBlurCommit,
  resolveAutoCompleteInitialQuery,
  resolveLocaleText,
  runShakeAnimation,
  sanitizeAutoCompleteExternalValue,
  shouldShowAutoCompleteClear,
  syncAutoCompleteHighlight,
  autoCompleteClearButtonClasses,
  autoCompleteClearIconClasses,
  autoCompleteDoneActionClasses,
  autoCompleteDoneButtonClasses,
  autoCompleteDropdownClasses,
  autoCompleteEmptyStateClasses,
  autoCompleteListboxClasses,
  autoCompleteTrailingSlotClasses
} from '@expcat/tigercat-core'
import { closeSolidIcon20PathD } from '@expcat/tigercat-core/icons/picker'
import { fixedPickerViewportClasses } from '../../../core/src/internal/fixed-picker-viewport'
import { useControlledState } from '../hooks/useControlledState'
import { renderOverlayPortal, useAnchoredOverlay } from '../utils/overlay'
import { useTigerConfig } from './tiger-config'
import { useFixedVirtualWindow } from './internal/useFixedVirtualWindow'
import { useFormItemControlContext } from './FormItemContext'
import { useInputGroupContext } from './InputGroup'

export type { AutoCompleteOption }

interface AutoCompleteMousePosition {
  x: number
  y: number
  target: EventTarget | null
  refresh?: { list: Element; bounds: DOMRect; scrollTop: number; row?: Element }
}

export interface AutoCompleteProps
  extends
    Omit<CoreAutoCompleteProps, 'value' | 'defaultValue'>,
    Omit<
      React.InputHTMLAttributes<HTMLInputElement>,
      'size' | 'value' | 'defaultValue' | 'onChange' | 'onSelect' | 'onFocus' | 'onBlur'
    > {
  value?: AutoCompleteValue
  defaultValue?: AutoCompleteValue
  onChange?: (value: AutoCompleteValue | undefined) => void
  onSelect?: (value: AutoCompleteValue, option: AutoCompleteOption) => void
  onSearchChange?: (value: string) => void
  onOpenChange?: (open: boolean) => void
  onFocus?: React.FocusEventHandler<HTMLInputElement>
  onBlur?: React.FocusEventHandler<HTMLInputElement>
}

function AutoCompleteClearIcon() {
  return (
    <svg
      className={autoCompleteClearIconClasses}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={icon20ViewBox}
      fill="currentColor"
      aria-hidden="true"
      focusable="false">
      <path fillRule="evenodd" d={closeSolidIcon20PathD} clipRule="evenodd" />
    </svg>
  )
}

export const AutoComplete = forwardRef<HTMLInputElement, AutoCompleteProps>(
  function AutoComplete(props, ref) {
    return <AutoCompleteView ref={ref} props={props} />
  }
)

const AutoCompleteView = forwardRef<HTMLInputElement, { props: AutoCompleteProps }>(
  function AutoCompleteView({ props }, ref) {
    const {
      value,
      defaultValue,
      options = [],
      placeholder = '',
      searchValue,
      defaultSearchValue,
      open,
      defaultOpen = false,
      size = 'md',
      disabled = false,
      clearable = false,
      emptyText,
      filterOption = true,
      defaultActiveFirstOption = true,
      allowFreeInput = true,
      locale,
      className,
      loading = false,
      readOnly = false,
      status: statusProp,
      name,
      id,
      placement = 'bottom-start',
      offset = 4,
      dropdownClassName,
      getPopupContainer,
      listHeight = 256,
      onChange,
      onSelect,
      onSearchChange,
      onOpenChange,
      onFocus,
      onBlur,
      style,
      ...rest
    } = props

    const inputGroup = useInputGroupContext()
    const formItemControl = useFormItemControlContext()
    const config = useTigerConfig()
    const mergedLocale = useMemo(
      () => mergeTigerLocale(config.locale, locale),
      [config.locale, locale]
    )
    const emptyLabels = useMemo(() => getEmptyLabels(mergedLocale), [mergedLocale])
    const selectLabels = useMemo(() => getSelectLabels(mergedLocale), [mergedLocale])
    const resolvedEmptyText = resolveLocaleText(emptyLabels.noResults, emptyText)
    const loadingText = mergedLocale?.common?.loadingText ?? 'Loading...'
    const clearAriaLabel = mergedLocale?.common?.clearText ?? 'Clear'
    const doneText = selectLabels.doneText

    const effectiveDisabled = Boolean(disabled) || Boolean(formItemControl?.disabled)
    const isReadOnly = Boolean(readOnly)
    const canEdit = !effectiveDisabled && !isReadOnly
    const status = statusProp ?? formItemControl?.status ?? 'default'
    const shakeTrigger = formItemControl?.shakeTrigger
    const effectiveId = id ?? formItemControl?.id
    const effectiveName = name ?? formItemControl?.name
    const describedBy = mergeAriaDescribedBy(
      typeof rest['aria-describedby'] === 'string' ? rest['aria-describedby'] : undefined,
      formItemControl?.describedBy
    )
    const labelledby =
      typeof rest['aria-labelledby'] === 'string' && rest['aria-labelledby'].trim()
        ? rest['aria-labelledby']
        : formItemControl?.labelId
    const ariaLabel =
      typeof rest['aria-label'] === 'string' && rest['aria-label'].trim()
        ? rest['aria-label']
        : undefined

    const formBound = value === undefined && Boolean(formItemControl?.name)
    const rawExternal = value !== undefined ? value : formBound ? formItemControl?.value : undefined
    const sanitized =
      value !== undefined || formBound ? sanitizeAutoCompleteExternalValue(rawExternal) : undefined
    const hasControlled = value !== undefined || formBound
    const [committed, setCommitted] = useControlledState<AutoCompleteValue | null>({
      value: hasControlled ? (sanitized?.value ?? null) : undefined,
      defaultValue: isAutoCompleteEmptyValue(defaultValue) ? null : (defaultValue ?? null),
      onChange: (next) => {
        const emitted = isAutoCompleteEmptyValue(next) ? undefined : next
        onChange?.(emitted)
        formItemControl?.onChange?.(emitted)
      }
    })
    const committedValue = isAutoCompleteEmptyValue(committed) ? undefined : committed

    const [isOpen, setOpen] = useControlledState({
      value: open,
      defaultValue: defaultOpen,
      onChange: onOpenChange
    })

    const [query, setQuery] = useControlledState({
      value: searchValue,
      defaultValue: resolveAutoCompleteInitialQuery({
        defaultSearchValue,
        committed: hasControlled
          ? sanitized?.value
          : isAutoCompleteEmptyValue(defaultValue)
            ? undefined
            : defaultValue,
        optionList: options
      }),
      onChange: onSearchChange
    })

    const instanceId = useId()
    const listboxId = `tiger-autocomplete-listbox-${instanceId}`
    const [activeIndex, setRenderedActiveIndex] = useState(-1)
    // Multiple key events can run before React commits the next highlight.
    const activeIndexRef = useRef(activeIndex)
    const setActiveIndex = useCallback((index: number) => {
      activeIndexRef.current = index
      setRenderedActiveIndex(index)
    }, [])
    const isEditingRef = useRef(false)
    const requestedQueryRef = useRef<string | undefined>(undefined)
    const composingRef = useRef(false)
    const rootRef = useRef<HTMLDivElement>(null)
    const inputRef = useRef<HTMLInputElement>(null)
    const dropdownRef = useRef<HTMLDivElement>(null)
    const hiddenRef = useRef<HTMLInputElement>(null)
    const mountedRef = useRef(false)
    const seededRef = useRef(false)
    const explainedRef = useRef(false)
    const keyboardKeyRef = useRef<string | undefined>(undefined)
    const hoverKeyRef = useRef<string | undefined>(undefined)
    const mouseRef = useRef<AutoCompleteMousePosition | undefined>(undefined)
    const labelMemory = useRef<{ value: AutoCompleteValue; label: string } | null>(null)
    const wasOpenRef = useRef(false)
    const hadCommittedRef = useRef(!isAutoCompleteEmptyValue(committedValue))
    const committedRef = useRef(committedValue)
    committedRef.current = committedValue
    const queryRef = useRef(query)
    queryRef.current = query
    const optionsRef = useRef(options)
    optionsRef.current = options
    const allowFreeInputRef = useRef(allowFreeInput)
    allowFreeInputRef.current = allowFreeInput

    const filteredOptions = useMemo(
      () => filterAutoCompleteOptions(options, query, filterOption),
      [filterOption, options, query]
    )
    const hasOptions = filteredOptions.length > 0
    const optionItemHeight = getAutoCompleteVirtualItemHeight(size)
    const virtualizeOptions = shouldVirtualizeAutoCompleteList(
      filteredOptions.length,
      listHeight,
      size
    )
    const optionWindow = useFixedVirtualWindow({
      enabled: virtualizeOptions,
      activeIndex,
      itemHeight: optionItemHeight,
      viewport: listHeight,
      count: filteredOptions.length
    })
    const showClear = shouldShowAutoCompleteClear({
      clearable,
      disabled: effectiveDisabled || isReadOnly,
      query,
      committed: committedValue
    })
    const filteredIdentity = useMemo(
      () => filteredOptions.map(autoCompleteOptionIdentity).join('\0'),
      // Parent renders and query changes can refresh identities with the same options reference.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [filteredOptions, props, query]
    )
    const previousResultsRef = useRef({
      options: filteredOptions,
      identity: filteredIdentity,
      query
    })

    const resetHover = useCallback(() => {
      hoverKeyRef.current = undefined
      mouseRef.current = undefined
    }, [])

    const setKeyboardOption = useCallback(
      (option?: AutoCompleteOption) => {
        resetHover()
        keyboardKeyRef.current = option && autoCompleteOptionIdentity(option)
      },
      [resetHover]
    )

    const setInputRefs = (node: HTMLInputElement | null) => {
      inputRef.current = node
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    }

    useEffect(() => {
      if (!mountedRef.current) {
        mountedRef.current = true
        return
      }
      if (status === 'error') runShakeAnimation(rootRef.current)
    }, [status, shakeTrigger])

    const rememberLabel = useCallback((next: AutoCompleteValue | undefined, label: string) => {
      if (isAutoCompleteEmptyValue(next)) {
        labelMemory.current = null
        return
      }
      labelMemory.current = { value: next as AutoCompleteValue, label }
    }, [])

    const writeNative = useCallback((next: AutoCompleteValue | undefined) => {
      if (!hiddenRef.current) return
      hiddenRef.current.value = isAutoCompleteEmptyValue(next) ? '' : String(next)
    }, [])

    useEffect(() => {
      if (seededRef.current) return
      seededRef.current = true
      if (!formItemControl?.name || value !== undefined) return
      const raw = formItemControl.value
      if (raw !== '' && raw != null) return
      if (isAutoCompleteEmptyValue(defaultValue)) return
      formItemControl.onChange?.(defaultValue)
    }, [defaultValue, formItemControl, value])

    useEffect(() => {
      if (sanitized?.invalid) {
        formItemControl?.setError?.(selectLabels.invalidValueText)
        if (!explainedRef.current) {
          explainedRef.current = true
          onChange?.(undefined)
          formItemControl?.onChange?.(undefined)
        }
        return
      }
      if (explainedRef.current && sanitized?.value !== undefined) {
        explainedRef.current = false
        formItemControl?.setError?.(null)
      }
    }, [
      formItemControl,
      onChange,
      sanitized?.invalid,
      sanitized?.value,
      selectLabels.invalidValueText
    ])

    useEffect(() => {
      if (searchValue !== undefined) return
      if (isEditingRef.current) return
      if (committedValue === undefined) {
        if (hadCommittedRef.current) setQuery('')
        hadCommittedRef.current = false
        return
      }
      hadCommittedRef.current = true
      const memory = labelMemory.current
      const label =
        memory && isSameAutoCompleteValue(memory.value, committedValue)
          ? memory.label
          : resolveAutoCompleteInitialQuery({ committed: committedValue, optionList: options })
      if (!(memory && isSameAutoCompleteValue(memory.value, committedValue))) {
        rememberLabel(committedValue, label)
      }
      setQuery(label)
    }, [committedValue, options, rememberLabel, searchValue, setQuery])

    useLayoutEffect(resetHover, [isOpen, query, resetHover])

    useLayoutEffect(() => {
      const previous = previousResultsRef.current
      const refreshed =
        previous.options !== filteredOptions || previous.identity !== filteredIdentity
      previousResultsRef.current = { options: filteredOptions, identity: filteredIdentity, query }
      if (!refreshed) resetHover()

      // Reset to the first candidate when the requested edit becomes the displayed query.
      if (query !== previous.query) {
        if (query === requestedQueryRef.current) keyboardKeyRef.current = undefined
        requestedQueryRef.current = undefined
      }
      // Keep the keyboard path's fallback up to date for an external query change.
      const keyboard = syncAutoCompleteHighlight(
        filteredOptions,
        keyboardKeyRef.current,
        defaultActiveFirstOption
      )
      keyboardKeyRef.current = keyboard.key
      const hoverKey = hoverKeyRef.current
      const next =
        hoverKey === undefined
          ? keyboard
          : syncAutoCompleteHighlight(filteredOptions, hoverKey, defaultActiveFirstOption)
      hoverKeyRef.current = hoverKey === undefined ? undefined : next.key
      setActiveIndex(next.index)

      // A result refresh can move another row under a stationary pointer. Record that hit
      // after the list (including the virtual window) has finished committing.
      const mouse = mouseRef.current
      if (hoverKey === undefined || !mouse) return
      const rowsChanged =
        previous.identity !== filteredIdentity ||
        filteredOptions.some((option, index) => option.label !== previous.options[index]?.label)
      if (!rowsChanged) return
      queueMicrotask(() => {
        const dropdown = dropdownRef.current
        if (mouseRef.current !== mouse || !dropdown) return
        const target = dropdown.ownerDocument.elementFromPoint?.(mouse.x, mouse.y)
        const list = target?.closest('[role="listbox"]')
        mouse.refresh = undefined
        if (target === mouse.target || !list || !dropdown.contains(list)) return
        // Virtual scrolling may put the spacer under the pointer until its new slice mounts.
        const row = target?.closest('[role="option"]') ?? undefined
        mouse.refresh = {
          list,
          row,
          bounds: list.getBoundingClientRect(),
          scrollTop: list.scrollTop
        }
      })
    }, [
      defaultActiveFirstOption,
      filteredIdentity,
      filteredOptions,
      query,
      resetHover,
      setActiveIndex
    ])

    useEffect(() => {
      writeNative(committedValue)
    }, [committedValue, writeNative])

    const openDropdown = useCallback(() => {
      if (!canEdit) return
      setOpen(true)
      const index = getInitialPickerActiveIndex(filteredOptions, defaultActiveFirstOption)
      setKeyboardOption(filteredOptions[index])
      setActiveIndex(index)
    }, [
      canEdit,
      defaultActiveFirstOption,
      filteredOptions,
      setActiveIndex,
      setKeyboardOption,
      setOpen
    ])

    const closeDropdown = useCallback(() => {
      setKeyboardOption()
      setActiveIndex(-1)
      setOpen(false)
    }, [setActiveIndex, setKeyboardOption, setOpen])

    const applyQuery = useCallback(
      (next: string) => {
        if (searchValue === undefined) setQuery(next)
        else if (next !== searchValue) onSearchChange?.(next)
      },
      [onSearchChange, searchValue, setQuery]
    )

    const commitValue = useCallback(
      (next: AutoCompleteValue | undefined, option?: AutoCompleteOption) => {
        const stored = isAutoCompleteEmptyValue(next) ? undefined : next
        if (option && stored !== undefined) rememberLabel(stored, option.label)
        else if (stored !== undefined) rememberLabel(stored, String(stored))
        else rememberLabel(undefined, '')
        writeNative(stored)
        setCommitted(stored ?? null)
        if (option && stored !== undefined) onSelect?.(option.value, option)
      },
      [onSelect, rememberLabel, setCommitted, writeNative]
    )

    const commitCurrentQuery = useCallback(() => {
      if (!canEdit) return
      const result = resolveAutoCompleteBlurCommit({
        query: queryRef.current,
        committed: committedRef.current,
        optionList: optionsRef.current,
        allowFreeInput: allowFreeInputRef.current
      })
      if (result.option && !isAutoCompleteEmptyValue(result.value)) {
        rememberLabel(result.value as AutoCompleteValue, result.query)
      } else if (!isAutoCompleteEmptyValue(result.value)) {
        rememberLabel(result.value as AutoCompleteValue, result.query)
      } else {
        rememberLabel(undefined, '')
      }
      applyQuery(result.query)
      writeNative(result.value)
      if (result.didCommit) commitValue(result.value, result.option)
      return result
    }, [applyQuery, canEdit, commitValue, rememberLabel, writeNative])

    const revertQuery = useCallback(() => {
      const committedNow = committedRef.current
      const memory = labelMemory.current
      const label =
        memory && isSameAutoCompleteValue(memory.value, committedNow)
          ? memory.label
          : resolveAutoCompleteInitialQuery({
              committed: committedNow,
              optionList: optionsRef.current
            })
      applyQuery(label)
    }, [applyQuery])

    const finishEdit = useCallback(() => {
      isEditingRef.current = false
      commitCurrentQuery()
      closeDropdown()
    }, [closeDropdown, commitCurrentQuery])

    const handleDismiss = useCallback(
      (reason: 'outside' | 'escape') => {
        if (reason === 'escape') {
          isEditingRef.current = false
          revertQuery()
          closeDropdown()
          return
        }
        finishEdit()
      },
      [closeDropdown, finishEdit, revertQuery]
    )

    const overlay = useAnchoredOverlay({
      enabled: isOpen,
      referenceRef: inputRef,
      floatingRef: dropdownRef,
      containerRef: rootRef,
      placement,
      offset,
      layout: 'fullscreen-sm',
      matchReferenceWidth: true,
      dismissOnOutside: true,
      dismissOnEscape: true,
      restoreFocusOnDismiss: true,
      getContainer: getPopupContainer,
      onDismiss: handleDismiss
    })

    useEffect(() => {
      if (wasOpenRef.current && !isOpen && isEditingRef.current) {
        isEditingRef.current = false
        commitCurrentQuery()
      }
      wasOpenRef.current = isOpen
    }, [commitCurrentQuery, isOpen])

    const handleSelect = (option: AutoCompleteOption) => {
      if (option.disabled || !canEdit) return
      isEditingRef.current = false
      applyQuery(isAutoCompleteEmptyValue(option.value) ? '' : option.label)
      commitValue(option.value, option)
      closeDropdown()
    }

    const handleInput = (event: React.ChangeEvent<HTMLInputElement>) => {
      if (!canEdit) return
      const next = event.target.value
      isEditingRef.current = true
      if (next !== query) requestedQueryRef.current = next
      applyQuery(next)
      if (!isOpen) openDropdown()
    }

    const handleClear = (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault()
      event.stopPropagation()
      if (!canEdit) return
      isEditingRef.current = true
      if (query !== '') requestedQueryRef.current = ''
      applyQuery('')
      commitValue(undefined)
      inputRef.current?.focus()
      if (!isOpen) openDropdown()
      else if (query === '') {
        const index = getInitialPickerActiveIndex(filteredOptions, defaultActiveFirstOption)
        setKeyboardOption(filteredOptions[index])
        setActiveIndex(index)
      }
    }

    const handleFocus = (event: React.FocusEvent<HTMLInputElement>) => {
      if (canEdit) {
        isEditingRef.current = true
        openDropdown()
      }
      onFocus?.(event)
    }

    const handleFocusOut = (event: React.FocusEvent<HTMLElement>) => {
      const next = event.relatedTarget as Node | null
      if (
        (rootRef.current && next && rootRef.current.contains(next)) ||
        (dropdownRef.current && next && dropdownRef.current.contains(next))
      ) {
        return
      }
      isEditingRef.current = false
      commitCurrentQuery()
      closeDropdown()
      formItemControl?.onBlur?.()
      onBlur?.(event as React.FocusEvent<HTMLInputElement>)
    }

    const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (composingRef.current || isImeCompositionEvent(event.nativeEvent) || !canEdit) {
        return
      }
      const intent = getAutoCompleteKeyIntent(
        event.key,
        isOpen,
        activeIndex,
        filteredOptions.length
      )
      switch (intent.type) {
        case 'open':
          event.preventDefault()
          openDropdown()
          return
        case 'navigate': {
          event.preventDefault()
          const next = getPickerNavigationIndex(filteredOptions, activeIndexRef.current, intent.key)
          optionWindow.align(next, true)
          setKeyboardOption(filteredOptions[next])
          setActiveIndex(next)
          return
        }
        case 'select-active': {
          event.preventDefault()
          const option = filteredOptions[activeIndex]
          if (option) handleSelect(option)
          return
        }
        case 'commit-query':
          if (!intent.allowDefault) event.preventDefault()
          finishEdit()
          return
        case 'close':
          event.preventDefault()
          isEditingRef.current = false
          revertQuery()
          closeDropdown()
          return
        default:
          return
      }
    }

    const listMounted = hasOptions
    const popupId = `${listboxId}-popup`
    const comboboxAria = {
      ...getPickerComboboxAria({
        expanded: isOpen,
        listboxId,
        activeIndex: listMounted && optionWindow.activeInWindow ? activeIndex : -1,
        listMounted
      }),
      'aria-controls': isOpen ? (listMounted ? listboxId : popupId) : undefined,
      'aria-autocomplete': 'list' as const,
      id: effectiveId,
      'aria-label': ariaLabel,
      'aria-labelledby': labelledby,
      'aria-describedby': describedBy,
      'aria-invalid': status === 'error' || sanitized?.invalid ? true : undefined,
      'aria-required': formItemControl?.required ? true : undefined,
      readOnly: isReadOnly || undefined
    }

    const handleMouseOption = (
      event: React.MouseEvent<HTMLDivElement>,
      option: AutoCompleteOption,
      index: number
    ) => {
      const keyboardHover = optionWindow.keyboardHover(event.nativeEvent)
      if (keyboardHover === 'rehit') return
      const { clientX: x, clientY: y, currentTarget: row } = event
      const mouse = mouseRef.current
      const refresh = mouse?.refresh
      const rehit = refresh && (refresh.row ? refresh.row === row : refresh.list.contains(row))
      if (event.type === 'mousemove') {
        // Movement within the re-hit row need not dispatch another mouseenter.
        if (!rehit && keyboardHover !== 'move') return
      } else if (refresh && rehit && mouse?.x === x && mouse.y === y) {
        const bounds = refresh.list.getBoundingClientRect()
        if (
          refresh.list.scrollTop === refresh.scrollTop &&
          bounds.left === refresh.bounds.left &&
          bounds.top === refresh.bounds.top
        ) {
          refresh.row = row
          return
        }
      }
      mouseRef.current = { x, y, target: row }
      if (option.disabled) return
      hoverKeyRef.current = autoCompleteOptionIdentity(option)
      setActiveIndex(index)
    }

    const renderAutoCompleteOption = (option: AutoCompleteOption, index: number) => {
      const selected = isSameAutoCompleteValue(option.value, committedValue)
      const isActive = index === activeIndex
      return (
        <div
          key={getAutoCompleteOptionKey(option, index)}
          id={getPickerOptionId(listboxId, index)}
          data-active={isActive || undefined}
          {...getPickerOptionAria({
            selected,
            disabled: !!option.disabled
          })}
          className={getAutoCompleteOptionClasses({
            isSelected: selected,
            isDisabled: !!option.disabled,
            isActive,
            size
          })}
          style={virtualizeOptions ? { height: optionItemHeight } : undefined}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => handleSelect(option)}
          onMouseEnter={(event) => handleMouseOption(event, option, index)}
          onMouseMove={(event) => handleMouseOption(event, option, index)}>
          {option.label}
        </div>
      )
    }

    const dropdown = isOpen ? (
      <div
        ref={dropdownRef}
        className={classNames(
          autoCompleteDropdownClasses,
          overlay.floatingClasses,
          dropdownClassName
        )}
        style={overlay.floatingStyles}
        data-positioned={overlay.positioned}
        id={popupId}
        data-tiger-autocomplete-dropdown=""
        onMouseDown={(event) => event.preventDefault()}
        onBlur={handleFocusOut}>
        {hasOptions ? (
          <div
            className={classNames(autoCompleteListboxClasses, fixedPickerViewportClasses)}
            style={getAutoCompletePanelStyle(listHeight)}
            ref={optionWindow.bindRef}
            onScroll={virtualizeOptions ? optionWindow.onScroll : undefined}
            onMouseMove={({ clientX: x, clientY: y, target }) => {
              const mouse = mouseRef.current
              if (mouse?.x !== x || mouse.y !== y) mouseRef.current = { x, y, target }
            }}
            onMouseLeave={() => {
              mouseRef.current = undefined
            }}
            data-tiger-autocomplete-virtual={virtualizeOptions ? '' : undefined}
            {...getPickerListboxAria({ id: listboxId })}>
            {virtualizeOptions && optionWindow.range
              ? [
                  <div
                    key="window"
                    style={{ height: optionWindow.range.totalHeight, position: 'relative' }}>
                    <div style={{ transform: `translateY(${optionWindow.range.offsetTop}px)` }}>
                      {filteredOptions
                        .slice(optionWindow.range.startIndex, optionWindow.range.endIndex + 1)
                        .map((option, offset) => {
                          const index = optionWindow.range!.startIndex + offset
                          return renderAutoCompleteOption(option, index)
                        })}
                    </div>
                  </div>
                ]
              : filteredOptions.map((option, index) => renderAutoCompleteOption(option, index))}
          </div>
        ) : (
          <div className={autoCompleteEmptyStateClasses} role="status" aria-live="polite">
            {loading ? loadingText : resolvedEmptyText}
          </div>
        )}
        <div className={autoCompleteDoneActionClasses}>
          <button type="button" className={autoCompleteDoneButtonClasses} onClick={finishEdit}>
            {doneText}
          </button>
        </div>
      </div>
    ) : null

    return (
      <div
        ref={rootRef}
        className={getAutoCompleteRootClasses(inputGroup != null, className)}
        style={style}
        {...{ [TIGER_CHROME_ATTR]: '' }}
        onAnimationEnd={() => rootRef.current?.classList.remove(SHAKE_CLASS)}>
        {effectiveName ? (
          <input
            ref={hiddenRef}
            type="hidden"
            name={effectiveName}
            value={committedValue === undefined ? '' : String(committedValue)}
            disabled={effectiveDisabled || undefined}
          />
        ) : null}
        {sanitized?.invalid && !formItemControl ? (
          <p role="status" aria-live="polite">
            {selectLabels.invalidValueText}
          </p>
        ) : null}
        <div className="relative">
          <input
            {...rest}
            ref={setInputRefs}
            type="text"
            className={getAutoCompleteInputClasses({
              size,
              disabled: effectiveDisabled,
              isOpen,
              status,
              hasClear: showClear
            })}
            value={query}
            placeholder={placeholder}
            disabled={effectiveDisabled}
            autoComplete="off"
            {...comboboxAria}
            onChange={handleInput}
            onFocus={handleFocus}
            onKeyDown={handleKeyDown}
            onBlur={handleFocusOut}
            onCompositionStart={() => {
              composingRef.current = true
            }}
            onCompositionEnd={() => {
              composingRef.current = false
            }}
          />
          {showClear ? (
            <span className={autoCompleteTrailingSlotClasses}>
              <button
                type="button"
                className={autoCompleteClearButtonClasses}
                data-tiger-autocomplete-clear=""
                aria-label={clearAriaLabel}
                onMouseDown={(event) => event.preventDefault()}
                onClick={handleClear}>
                <AutoCompleteClearIcon />
              </button>
            </span>
          ) : null}
        </div>
        {dropdown && renderOverlayPortal(dropdown, overlay.target)}
      </div>
    )
  }
)

AutoComplete.displayName = 'AutoComplete'
