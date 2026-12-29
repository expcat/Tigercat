import {
  defineComponent,
  h,
  ref,
  computed,
  watch,
  onMounted,
  onBeforeUnmount,
  getCurrentInstance,
  PropType
} from 'vue'
import {
  classNames,
  coerceClassValue,
  mergeStyleValues,
  CROP_ASPECT_PRESETS,
  CROP_HANDLES,
  IMAGE_CROPPER_MASK_FILL,
  constrainCropRect,
  createCropperImageLoader,
  createDocumentDragSession,
  cropCanvas,
  formatCropperResizeAriaLabel,
  getCropperDisplaySize,
  getCropperHandleClasses,
  getCropperHandleName,
  getCropperHandleStyle,
  getImageEditorLabels,
  getInitialCropRect,
  cropAspectPresetLabelKey,
  imageCropperAspectGroupClasses,
  imageCropperContainerClasses,
  imageCropperSizeHostClasses,
  imageCropperToolButtonClasses,
  imageCropperToolbarClasses,
  planCropperDisplaySize,
  resolveCropperAvailableSize,
  imageCropperDragAreaClasses,
  imageCropperFrameClasses,
  imageCropperGuideClasses,
  imageCropperImgClasses,
  imageCropperMaskClasses,
  imageCropperSelectionClasses,
  imageErrorClasses,
  imageErrorIconPath,
  imageLoadingSpinnerClasses,
  imageLoadingSpinnerPath,
  formatCropSizeText,
  basicLabel,
  nudgeCropHandle,
  resolveCropAspectRatio,
  resolvePressedCropAspectPreset,
  mergeTigerLocale,
  moveCropRect,
  remapCropRect,
  resizeCropRect,
  type CropAspectPreset,
  type CropHandle,
  type CropRect,
  type CropResult,
  type DocumentDragSession,
  type DocumentDragSessionEvent,
  type TigerLocale
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'

export interface VueImageCropperProps {
  locale?: Partial<TigerLocale>
  src: string
  cropRect?: CropRect
  defaultCropRect?: CropRect
  aspectRatio?: number
  aspectPreset?: CropAspectPreset
  circular?: boolean
  minWidth?: number
  minHeight?: number
  outputType?: 'image/png' | 'image/jpeg' | 'image/webp'
  quality?: number
  guides?: boolean
  className?: string
  style?: Record<string, string | number>
}

export interface ImageCropperRef {
  getCropResult: () => Promise<CropResult>
}

type CropperStatus = 'loading' | 'ready' | 'error'

export const ImageCropper = defineComponent({
  name: 'TigerImageCropper',
  inheritAttrs: false,
  props: {
    locale: {
      type: Object as PropType<Partial<TigerLocale>>,
      default: undefined
    },
    src: { type: String, required: true },
    cropRect: {
      type: Object as PropType<CropRect>,
      default: undefined
    },
    defaultCropRect: {
      type: Object as PropType<CropRect>,
      default: undefined
    },
    aspectRatio: { type: Number, default: undefined },
    aspectPreset: { type: String as PropType<CropAspectPreset>, default: undefined },
    circular: { type: Boolean, default: false },
    minWidth: { type: Number, default: 20 },
    minHeight: { type: Number, default: 20 },
    outputType: {
      type: String as PropType<'image/png' | 'image/jpeg' | 'image/webp'>,
      default: 'image/png'
    },
    quality: { type: Number, default: 0.92 },
    guides: { type: Boolean, default: true },
    className: { type: String, default: undefined },
    style: {
      type: Object as PropType<Record<string, string | number>>,
      default: undefined
    }
  },
  emits: {
    'crop-change': (rect: CropRect) => Boolean(rect),
    'update:crop-rect': (rect: CropRect) => Boolean(rect),
    ready: () => true,
    error: (error: Error) => error instanceof Error
  },
  setup(props, { emit, attrs, expose }) {
    const instance = getCurrentInstance()
    const maskId = `tiger-crop-mask-${instance?.uid ?? '0'}`
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getImageEditorLabels(mergedLocale.value))
    const containerRef = ref<HTMLElement | null>(null)
    const imageRef = ref<HTMLImageElement | null>(null)
    const status = ref<CropperStatus>('loading')
    const displayWidth = ref(0)
    const displayHeight = ref(0)
    const internalCropRect = ref<CropRect>(
      props.defaultCropRect ?? { x: 0, y: 0, width: 0, height: 0 }
    )
    const loader = createCropperImageLoader()
    let dragSession: DocumentDragSession | null = null
    let resizeObserver: ResizeObserver | null = null
    let naturalWidth = 0
    let naturalHeight = 0
    const rotation = ref(0)
    const flipX = ref(false)
    const aspectChoice = ref(props.aspectPreset)
    let appliedPreset = props.aspectPreset
    watch(
      () => props.aspectPreset,
      (value) => {
        appliedPreset = value
        aspectChoice.value = value
      }
    )
    const activeAspect = () => resolveCropAspectRatio(aspectChoice.value, props.aspectRatio)
    let loadedAspect = activeAspect()

    const constrain = (rect: CropRect): CropRect =>
      constrainCropRect(
        rect,
        displayWidth.value,
        displayHeight.value,
        activeAspect(),
        props.minWidth,
        props.minHeight
      )

    const controlledCropRect = computed(() =>
      status.value === 'ready' && props.cropRect !== undefined
        ? constrain(props.cropRect)
        : undefined
    )
    const currentCropRect = (): CropRect => controlledCropRect.value ?? internalCropRect.value

    const commitCropRect = (next: CropRect): void => {
      const resolved = constrain(next)
      if (props.cropRect === undefined) {
        internalCropRect.value = resolved
      }
      emit('update:crop-rect', resolved)
      emit('crop-change', resolved)
    }

    // Dropping control keeps the displayed crop, including any size or ratio constraints.
    watch(controlledCropRect, (value, previous) => {
      if (!value && previous) internalCropRect.value = previous
    })

    const hostStyle = (): unknown =>
      mergeStyleValues((attrs as Record<string, unknown>).style, props.style)

    const availableSize = (el: HTMLElement | null): { width: number; height: number } =>
      resolveCropperAvailableSize(el?.clientWidth ?? 0, el?.clientHeight ?? 0, hostStyle())

    const applyDisplaySize = (width: number, height: number): void => {
      displayWidth.value = width
      displayHeight.value = height
      if (props.cropRect === undefined) {
        commitCropRect(
          props.defaultCropRect ??
            getInitialCropRect(width, height, activeAspect(), props.minWidth, props.minHeight)
        )
      }
    }

    const loadImage = (): void => {
      status.value = 'loading'
      imageRef.value = null
      loader.load(props.src, {
        onLoad: (img, nw, nh) => {
          const box = availableSize(containerRef.value)
          const size = getCropperDisplaySize(nw, nh, box.width, box.height)
          if (!size) {
            status.value = 'error'
            emit('error', new Error('Image not loaded'))
            return
          }
          imageRef.value = img
          naturalWidth = nw
          naturalHeight = nh
          loadedAspect = activeAspect()
          applyDisplaySize(size.width, size.height)
          status.value = 'ready'
          emit('ready')
        },
        onError: () => {
          imageRef.value = null
          status.value = 'error'
          emit('error', new Error('Image not loaded'))
        }
      })
    }

    const observeContainer = (): void => {
      resizeObserver?.disconnect()
      const container = containerRef.value
      if (!container || typeof ResizeObserver === 'undefined') return
      resizeObserver = new ResizeObserver(() => {
        if (status.value !== 'ready') return
        const box = availableSize(container)
        const next = planCropperDisplaySize(
          naturalWidth,
          naturalHeight,
          box.width,
          box.height,
          displayWidth.value,
          displayHeight.value
        )
        if (!next) return
        const mapped = remapCropRect(
          currentCropRect(),
          displayWidth.value,
          displayHeight.value,
          next.width,
          next.height,
          activeAspect(),
          props.minWidth,
          props.minHeight
        )
        displayWidth.value = next.width
        displayHeight.value = next.height
        commitCropRect(mapped)
      })
      resizeObserver.observe(container)
    }

    watch(
      () => props.src,
      () => {
        loadImage()
      }
    )

    watch([activeAspect, aspectChoice], ([value, preset]) => {
      // Only toolbar choices change the preset without first syncing it from props.
      const fromToolbar = preset !== appliedPreset
      appliedPreset = preset
      if (status.value !== 'ready') {
        loadedAspect = value
        return
      }
      if (Object.is(loadedAspect, value)) return
      loadedAspect = value
      if (props.cropRect !== undefined && !fromToolbar) return
      commitCropRect(
        getInitialCropRect(
          displayWidth.value,
          displayHeight.value,
          value,
          props.minWidth,
          props.minHeight
        )
      )
    })

    onMounted(() => {
      loadImage()
      observeContainer()
    })

    onBeforeUnmount(() => {
      loader.dispose()
      dragSession?.dispose()
      dragSession = null
      resizeObserver?.disconnect()
    })

    const startDrag = (event: PointerEvent, mode: 'move' | 'resize', handle?: CropHandle): void => {
      if (event.defaultPrevented) return
      if (event.button !== 0) return
      event.preventDefault()
      const startRect = { ...currentCropRect() }
      dragSession?.dispose()
      let last = startRect
      const updateRect = ({ event, deltaX, deltaY }: DocumentDragSessionEvent, ending = false) => {
        if (!ending && event.cancelable) event.preventDefault()
        const w = displayWidth.value
        const h = displayHeight.value
        const next =
          mode === 'resize' && handle
            ? resizeCropRect(
                startRect,
                handle,
                deltaX,
                deltaY,
                w,
                h,
                activeAspect(),
                props.minWidth,
                props.minHeight
              )
            : moveCropRect(startRect, deltaX, deltaY, w, h)
        // A controlled parent may still be displaying the initial rect.
        if (
          ending &&
          next.x === last.x &&
          next.y === last.y &&
          next.width === last.width &&
          next.height === last.height
        ) {
          return
        }
        last = next
        commitCropRect(next)
      }
      dragSession = createDocumentDragSession({
        startX: event.clientX,
        startY: event.clientY,
        ownerDocument:
          event.currentTarget instanceof Node
            ? (event.currentTarget.ownerDocument ?? undefined)
            : undefined,
        pointerId: event.pointerId,
        pointerTarget: event.currentTarget instanceof Element ? event.currentTarget : null,
        onMove: updateRect,
        onEnd: (payload) => {
          if (!payload.cancelled) updateRect(payload, true)
          dragSession = null
        }
      })
    }

    const getKeyboardDelta = (event: KeyboardEvent): { dx: number; dy: number } | null => {
      const step = event.shiftKey ? 10 : 1
      switch (event.key) {
        case 'ArrowLeft':
          return { dx: -step, dy: 0 }
        case 'ArrowRight':
          return { dx: step, dy: 0 }
        case 'ArrowUp':
          return { dx: 0, dy: -step }
        case 'ArrowDown':
          return { dx: 0, dy: step }
        default:
          return null
      }
    }

    const handleMoveKeyDown = (event: KeyboardEvent): void => {
      const delta = getKeyboardDelta(event)
      if (!delta) return
      event.preventDefault()
      commitCropRect(
        moveCropRect(currentCropRect(), delta.dx, delta.dy, displayWidth.value, displayHeight.value)
      )
    }

    const getCropResult = (): Promise<CropResult> => {
      const outputType = props.outputType
      return new Promise((resolve, reject) => {
        if (status.value !== 'ready' || !imageRef.value) {
          reject(new Error('Image not loaded'))
          return
        }
        try {
          const rect = currentCropRect()
          cropCanvas(
            imageRef.value,
            rect,
            displayWidth.value,
            displayHeight.value,
            outputType,
            props.quality,
            { rotation: rotation.value, flipX: flipX.value, circular: props.circular }
          )
            .then((blob) => {
              const extension = ((outputType ?? 'image/png').split('/')[1] || 'png').replace(
                'jpeg',
                'jpg'
              )
              const file = new File([blob], `crop.${extension}`, { type: blob.type })
              resolve({ blob, cropRect: { ...rect }, file })
            })
            .catch(reject)
          return
        } catch (error) {
          reject(error)
        }
      })
    }

    expose({ getCropResult } satisfies ImageCropperRef)

    const containerClasses = computed(() =>
      classNames(
        imageCropperSizeHostClasses,
        props.className,
        coerceClassValue((attrs as Record<string, unknown>).class)
      )
    )

    const renderErrorIcon = () =>
      h(
        'svg',
        {
          class: 'w-8 h-8',
          xmlns: 'http://www.w3.org/2000/svg',
          fill: 'none',
          viewBox: '0 0 24 24',
          stroke: 'currentColor'
        },
        [
          h('path', {
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            'stroke-width': '1.5',
            d: imageErrorIconPath
          })
        ]
      )

    const renderLoadingSpinner = () =>
      h(
        'svg',
        {
          class: imageLoadingSpinnerClasses,
          xmlns: 'http://www.w3.org/2000/svg',
          fill: 'none',
          viewBox: '0 0 24 24',
          'aria-hidden': 'true'
        },
        [
          h('circle', {
            class: 'opacity-25',
            cx: '12',
            cy: '12',
            r: '10',
            stroke: 'currentColor',
            'stroke-width': '4',
            fill: 'none'
          }),
          h('path', {
            class: 'opacity-75',
            fill: 'currentColor',
            d: imageLoadingSpinnerPath
          })
        ]
      )

    const renderToolbar = () => {
      const locale = mergedLocale.value
      const pressed = resolvePressedCropAspectPreset(aspectChoice.value, props.aspectRatio)
      return h('div', { class: imageCropperToolbarClasses, 'data-crop-tools': '' }, [
        h(
          'div',
          {
            class: imageCropperAspectGroupClasses,
            role: 'group',
            'aria-label': basicLabel(locale, 'imageCropper', 'aspect')
          },
          CROP_ASPECT_PRESETS.map((preset) =>
            h(
              'button',
              {
                type: 'button',
                class: imageCropperToolButtonClasses,
                'data-crop-preset': preset,
                'aria-pressed': pressed === preset ? 'true' : 'false',
                onClick: () => {
                  aspectChoice.value = preset
                }
              },
              basicLabel(locale, 'imageCropper', cropAspectPresetLabelKey(preset))
            )
          )
        ),
        h(
          'button',
          {
            type: 'button',
            class: imageCropperToolButtonClasses,
            'data-crop-action': 'rotate',
            onClick: () => {
              rotation.value = (rotation.value + 90) % 360
            }
          },
          basicLabel(locale, 'imageCropper', 'rotate')
        ),
        h(
          'button',
          {
            type: 'button',
            class: imageCropperToolButtonClasses,
            'data-crop-action': 'flip',
            'aria-pressed': flipX.value ? 'true' : 'false',
            onClick: () => {
              flipX.value = !flipX.value
            }
          },
          basicLabel(locale, 'imageCropper', 'flip')
        )
      ])
    }

    return () => {
      const forwardedAttrs = Object.fromEntries(
        Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style')
      )
      const mergedStyle = (mergeStyleValues(
        (attrs as Record<string, unknown>).style,
        props.style
      ) ?? {}) as Record<string, unknown>

      if (status.value !== 'ready') {
        return h(
          'div',
          {
            ...forwardedAttrs,
            ref: containerRef,
            class: classNames(containerClasses.value, 'justify-center'),
            style: {
              ...mergedStyle,
              minHeight: mergedStyle.minHeight ?? '200px'
            },
            'data-image-cropper': '',
            'data-image-cropper-status': status.value,
            'data-crop-rotation': String(rotation.value),
            'data-crop-aspect': aspectChoice.value ?? props.aspectPreset ?? '',
            role: 'img',
            'aria-label':
              status.value === 'error'
                ? labels.value.loadErrorAriaLabel
                : labels.value.loadingCropImageAriaLabel
          },
          [
            status.value === 'error'
              ? h('div', { class: imageErrorClasses }, [renderErrorIcon()])
              : renderLoadingSpinner()
          ]
        )
      }

      const cr = currentCropRect()
      const dw = displayWidth.value
      const dh = displayHeight.value

      const img = h('img', {
        src: props.src,
        crossorigin: 'anonymous',
        class: imageCropperImgClasses,
        style: {
          width: `${dw}px`,
          height: `${dh}px`,
          transform: `rotate(${rotation.value}deg) scaleX(${flipX.value ? -1 : 1})`,
          transformOrigin: 'center'
        },
        draggable: false,
        alt: labels.value.imageToCropAriaLabel
      })

      const mask = h(
        'svg',
        {
          class: imageCropperMaskClasses,
          width: dw,
          height: dh,
          xmlns: 'http://www.w3.org/2000/svg'
        },
        [
          h('defs', null, [
            h('mask', { id: maskId }, [
              h('rect', { width: dw, height: dh, fill: 'white' }),
              props.circular
                ? h('circle', {
                    cx: cr.x + cr.width / 2,
                    cy: cr.y + cr.height / 2,
                    r: Math.min(cr.width, cr.height) / 2,
                    fill: 'black'
                  })
                : h('rect', {
                    x: cr.x,
                    y: cr.y,
                    width: cr.width,
                    height: cr.height,
                    fill: 'black'
                  })
            ])
          ]),
          h('rect', {
            width: dw,
            height: dh,
            fill: IMAGE_CROPPER_MASK_FILL,
            mask: `url(#${maskId})`
          })
        ]
      )

      const frame = h(
        'div',
        {
          class: imageCropperFrameClasses,
          style: { width: `${dw}px`, height: `${dh}px` }
        },
        [img, mask]
      )

      // circular crops a true inscribed circle, so the outline follows the
      // same circle instead of the rectangular selection box
      const selectionSide = Math.min(cr.width, cr.height)
      const selection = h('div', {
        class: imageCropperSelectionClasses,
        style: props.circular
          ? {
              left: `${cr.x + (cr.width - selectionSide) / 2}px`,
              top: `${cr.y + (cr.height - selectionSide) / 2}px`,
              width: `${selectionSide}px`,
              height: `${selectionSide}px`,
              borderRadius: '50%'
            }
          : {
              left: `${cr.x}px`,
              top: `${cr.y}px`,
              width: `${cr.width}px`,
              height: `${cr.height}px`
            }
      })

      const dragArea = h('div', {
        class: imageCropperDragAreaClasses,
        style: {
          left: `${cr.x}px`,
          top: `${cr.y}px`,
          width: `${cr.width}px`,
          height: `${cr.height}px`
        },
        'data-crop-move': '',
        role: 'button',
        tabindex: 0,
        'aria-label': labels.value.moveCropAreaAriaLabel,
        onPointerdown: (event: PointerEvent) => startDrag(event, 'move'),
        onKeydown: handleMoveKeyDown
      })

      const guideLines = props.guides
        ? [
            h('div', {
              class: imageCropperGuideClasses,
              'data-guide': 'true',
              style: {
                left: `${cr.x}px`,
                top: `${cr.y + cr.height / 3}px`,
                width: `${cr.width}px`,
                height: '0px',
                borderTopWidth: '1px',
                borderTopStyle: 'dashed'
              }
            }),
            h('div', {
              class: imageCropperGuideClasses,
              'data-guide': 'true',
              style: {
                left: `${cr.x}px`,
                top: `${cr.y + (cr.height * 2) / 3}px`,
                width: `${cr.width}px`,
                height: '0px',
                borderTopWidth: '1px',
                borderTopStyle: 'dashed'
              }
            }),
            h('div', {
              class: imageCropperGuideClasses,
              'data-guide': 'true',
              style: {
                left: `${cr.x + cr.width / 3}px`,
                top: `${cr.y}px`,
                width: '0px',
                height: `${cr.height}px`,
                borderLeftWidth: '1px',
                borderLeftStyle: 'dashed'
              }
            }),
            h('div', {
              class: imageCropperGuideClasses,
              'data-guide': 'true',
              style: {
                left: `${cr.x + (cr.width * 2) / 3}px`,
                top: `${cr.y}px`,
                width: '0px',
                height: `${cr.height}px`,
                borderLeftWidth: '1px',
                borderLeftStyle: 'dashed'
              }
            })
          ]
        : []

      const handles = CROP_HANDLES.map((handle) =>
        h('div', {
          class: getCropperHandleClasses(handle),
          style: getCropperHandleStyle(handle, cr),
          'data-crop-handle': handle,
          role: 'button',
          tabindex: 0,
          'aria-label': formatCropperResizeAriaLabel(
            labels.value.resizeCropAreaAriaLabel,
            getCropperHandleName(handle, labels.value)
          ),
          onKeydown: (event: KeyboardEvent) => {
            const next = nudgeCropHandle(
              cr,
              handle,
              event.key,
              1,
              dw,
              dh,
              activeAspect(),
              props.minWidth,
              props.minHeight
            )
            if (!next) return
            event.preventDefault()
            commitCropRect(next)
          },
          onPointerdown: (event: PointerEvent) => startDrag(event, 'resize', handle)
        })
      )

      return h(
        'div',
        {
          ...forwardedAttrs,
          ref: containerRef,
          class: containerClasses.value,
          ...styleProp(mergeStyleValues((attrs as Record<string, unknown>).style, props.style)),
          'data-image-cropper': '',
          'data-image-cropper-status': 'ready',
          'data-crop-rotation': String(rotation.value),
          'data-crop-flip': flipX.value ? 'true' : 'false',
          'data-crop-circle': props.circular ? 'true' : 'false',
          'data-crop-aspect': aspectChoice.value ?? ''
        },
        [
          renderToolbar(),
          h(
            'div',
            {
              class: imageCropperContainerClasses,
              style: { width: `${dw}px`, height: `${dh}px` },
              'data-image-cropper-stage': '',
              role: 'group',
              'aria-label': labels.value.cropperDialogAriaLabel
            },
            [
              frame,
              selection,
              dragArea,
              h(
                'span',
                { class: 'sr-only', 'aria-live': 'polite' },
                formatCropSizeText(labels.value.cropSizeText, cr.width, cr.height)
              ),
              ...guideLines,
              ...handles
            ]
          )
        ]
      )
    }
  }
})

export default ImageCropper
