/**
 * Renders open layers after the provider's children so server HTML and the
 * hydrated tree share one mount point.
 */
import {
  defineComponent,
  getCurrentInstance,
  h,
  inject,
  nextTick,
  onBeforeUnmount,
  provide,
  shallowRef,
  Teleport,
  type ComponentInternalInstance,
  type InjectionKey,
  type Ref,
  type VNodeChild
} from 'vue'
import { createRenderOutlet, isBrowser, type RenderOutlet } from '@expcat/tigercat-core'
import { trackVuePortaledNode } from './overlay'

export const OverlayOutletKey: InjectionKey<RenderOutlet<VNodeChild>> =
  Symbol('tiger-overlay-outlet')

let nextOutletId = 0

/** Root element of each mounted outlet host. Null until the host mounts, as during SSR and hydration. */
const outletHosts = new WeakMap<RenderOutlet<VNodeChild>, { element: HTMLElement | null }>()

/** The two places that can hold a layer outside the component that renders it. */
type LayerPlace = 'outlet' | 'cross'

/** Where each call site rendered its layer last time, or `moving` while its old copy unmounts. */
const lastPlaces = new WeakMap<ComponentInternalInstance, Map<string, LayerPlace | 'moving'>>()

/** Bumped when a layer that changed document may mount its new copy. */
const moveTick = shallowRef(0)

function setLastPlace(
  instance: ComponentInternalInstance | null,
  id: string,
  place: LayerPlace | 'moving' | null
): void {
  if (!instance) return
  let places = lastPlaces.get(instance)
  if (!places) {
    places = new Map()
    lastPlaces.set(instance, places)
  }
  if (place) places.set(id, place)
  else places.delete(id)
}

const OverlayOutletSlot = defineComponent({
  name: 'TigerOverlayOutletSlot',
  props: {
    store: { type: Object as () => RenderOutlet<VNodeChild>, required: true }
  },
  setup(props) {
    const items = shallowRef(props.store.getSnapshot())
    const stop = props.store.subscribe(() => {
      items.value = props.store.getSnapshot()
    })
    onBeforeUnmount(stop)
    const host: { element: HTMLElement | null } = { element: null }
    outletHosts.set(props.store, host)
    onBeforeUnmount(() => outletHosts.delete(props.store))
    // The host's document is read when a layer is placed, so a host that a
    // Teleport moves to another document later is compared where it is now.
    const setHost = (el: unknown) => {
      if (el instanceof HTMLElement) host.element = el
    }
    return () =>
      h(
        'div',
        {
          ref: setHost,
          class: 'contents',
          'data-tiger-overlay-root': '',
          'data-tiger-overlay-host': ''
        },
        items.value.map((item) => h('div', { key: item.id, class: 'contents' }, item.node as never))
      )
  }
})

export const OverlayOutletProvider = defineComponent({
  name: 'TigerOverlayOutlet',
  setup(_props, { slots }) {
    const store = createRenderOutlet<VNodeChild>()
    provide(OverlayOutletKey, store)
    return () => [slots.default?.(), h(OverlayOutletSlot, { store })]
  }
})

export function useVueOverlayOutlet(): RenderOutlet<VNodeChild> | null {
  return inject(OverlayOutletKey, null)
}

const OverlayOutletAnchor = defineComponent({
  name: 'TigerOverlayOutletAnchor',
  props: {
    layerId: { type: String, required: true }
  },
  setup(props) {
    const outlet = inject(OverlayOutletKey, null)
    onBeforeUnmount(() => outlet?.remove(props.layerId))
    return () => h('span', { class: 'contents', 'data-tiger-overlay-anchor': '' })
  }
})

function isInsideOverlayOutlet(instance: ComponentInternalInstance | null): boolean {
  let current = instance?.parent
  while (current) {
    if (current.type === OverlayOutletSlot) return true
    current = current.parent
  }
  return false
}

/** Parent overlay-host. The root outlet host is not a nesting target. */
function isNestedOverlayTarget(target: HTMLElement | null | undefined): boolean {
  if (!target?.hasAttribute('data-tiger-overlay-host')) return false
  if (target.hasAttribute('data-tiger-overlay-root')) return false
  return Boolean(target.closest('[data-tiger-overlay-layer]'))
}

/**
 * True while the rendering component mounts against server markup. Before a
 * component's first render the renderer has set its vnode's `el` to the server
 * node only when hydrating; a client-side mount gets `el` after its first patch.
 */
export function isHydrationMount(): boolean {
  const instance = getCurrentInstance()
  return instance != null && !instance.isMounted && instance.vnode.el != null
}

/**
 * The server cannot resolve an element target and renders the layer in place.
 * The first frame of a hydration renders the same structure, so the server
 * nodes are reused; the caller renders again once `mounted` flips and the layer
 * moves into its target. A client-side mount teleports from its first render
 * on. `mounted` is read only while hydrating, so such a mount does not track
 * it and renders once.
 */
function renderDomPortal(
  layer: VNodeChild,
  target: HTMLElement | null | undefined,
  mounted: Ref<boolean> | undefined
): VNodeChild {
  if (layer == null || typeof layer === 'boolean') return null
  if (!isBrowser() || (isHydrationMount() && mounted && !mounted.value)) return layer
  const resolved = target ?? document.body
  return h(Teleport as never, { to: resolved }, [trackVuePortaledNode(layer)])
}

/** True when the explicit target lives in another document than the mounted outlet host. */
function isCrossDocumentTarget(
  outlet: RenderOutlet<VNodeChild> | null,
  target?: HTMLElement | null
): boolean {
  const owner = target?.ownerDocument
  const host = outlet && owner ? outletHosts.get(outlet)?.element : null
  return host != null && owner !== host.ownerDocument
}

/**
 * Move `layer` into the outlet. A layer already rendered from inside the outlet
 * (nested Modal / menu) is teleported to its host instead, so it does not
 * upsert during the outlet render and restack forever.
 * A target in another document than the outlet host gets a Teleport as well, so
 * viewport layers stay in the document of their anchor.
 * A layer that moves between the outlet and such a Teleport unmounts its old
 * copy before mounting the new one, so only one copy exists and the old copy
 * has already returned focus when the new copy takes it.
 * The anchor removes the entry when the caller stops rendering it.
 * A layer without outlet renders in place during the first frame of a
 * hydration, which is what the server rendered, when the caller passes its
 * `mounted` ref and renders again once it flips. Without the ref the layer
 * teleports from the first render on.
 */
export function renderVueOverlayOutlet(
  id: string,
  layer: VNodeChild | null,
  target?: HTMLElement | null,
  disabled = false,
  mounted?: Ref<boolean>
): VNodeChild {
  const instance = getCurrentInstance()
  const outlet = inject(OverlayOutletKey, null)
  const nestInHost = isInsideOverlayOutlet(instance) || isNestedOverlayTarget(target)
  const crossDocument = isCrossDocumentTarget(outlet, target)
  const hasLayer = !disabled && layer != null && typeof layer !== 'boolean'
  // Null when the layer renders in place: without a provider or inside a nested host.
  const place: LayerPlace | null = !outlet || nestInHost ? null : crossDocument ? 'cross' : 'outlet'
  const last = instance ? lastPlaces.get(instance)?.get(id) : undefined
  const leavesOutlet = last === 'outlet' && place === 'cross'
  const entersOutlet = last === 'cross' && place === 'outlet'
  if (hasLayer && (last === 'moving' || leavesOutlet || entersOutlet)) {
    if (leavesOutlet) outlet?.remove(id)
    void moveTick.value
    if (last !== 'moving') {
      setLastPlace(instance, id, 'moving')
      // The outlet notifies its slot from a microtask, so the slot unmounts the
      // old copy in the flush after this one. That copy's focus scope returns
      // focus on unmount and again on a 0 ms timer. Timers due at the same time
      // fire in the order they were created, so the new copy mounts from a
      // timer created after that one.
      nextTick(() =>
        nextTick(() =>
          setTimeout(() => {
            setLastPlace(instance, id, null)
            moveTick.value += 1
          }, 0)
        )
      )
    }
    return h(OverlayOutletAnchor, { layerId: id })
  }
  setLastPlace(instance, id, hasLayer ? place : null)
  if (!outlet || nestInHost || crossDocument) {
    if (nestInHost || crossDocument) outlet?.remove(id)
    if (!hasLayer) return null
    return renderDomPortal(layer, target, mounted)
  }
  if (!hasLayer) {
    outlet.remove(id)
    return null
  }
  outlet.upsert(id, layer)
  return h(OverlayOutletAnchor, { layerId: id })
}

export function createOverlayOutletId(prefix: string): string {
  nextOutletId += 1
  return `${prefix}-${nextOutletId}`
}
