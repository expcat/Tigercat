/**
 * @vitest-environment happy-dom
 */

import {
  Teleport,
  createApp as createClientApp,
  createSSRApp,
  defineComponent,
  h,
  nextTick,
  ref,
  type VNode
} from 'vue'
import { renderToString } from '@vue/server-renderer'
import { render } from '@testing-library/vue'
import { describe, expect, it, vi } from 'vitest'
import { Dropdown, DropdownItem, DropdownMenu } from '@expcat/tigercat-vue/Dropdown'
import { ImagePreview } from '@expcat/tigercat-vue/ImagePreview'
import { Select } from '@expcat/tigercat-vue/Select'
import {
  renderVueBodyTeleport,
  renderVueOverlayTeleport
} from '../../packages/vue/src/utils/overlay'

describe('Vue portaled overlay teardown', () => {
  it('removes a teleported layer when the host unmounts', async () => {
    const open = ref(true)
    const Host = defineComponent({
      setup() {
        return () =>
          open.value
            ? h('div', { 'data-host': '' }, [
                renderVueOverlayTeleport(h('div', { 'data-panel': '' }, 'menu'), document.body)
              ])
            : h('div', { 'data-host': '' })
      }
    })

    const view = render(Host)
    await nextTick()
    expect(document.querySelector('[data-panel]')).not.toBeNull()

    open.value = false
    await nextTick()
    expect(document.querySelector('[data-panel]')).toBeNull()
    view.unmount()
  })

  it('removes an open dropdown when the owner window is discarded', async () => {
    const view = render(Dropdown, {
      props: { trigger: 'click' },
      slots: {
        default: () => [
          h('button', null, 'Trigger'),
          h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
        ]
      }
    })
    document.querySelector('button')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(document.querySelector('[data-tiger-dropdown-menu]')).not.toBeNull()

    window.dispatchEvent(new Event('pagehide'))
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
    view.unmount()
  })

  it.each([
    {
      label: 'Select overlay layer',
      renderNode: () =>
        h(Select, {
          open: true,
          options: [{ label: 'Alpha', value: 'a' }]
        }),
      panelSelector: '[role="listbox"]'
    },
    {
      label: 'ImagePreview body layer',
      renderNode: () =>
        h(ImagePreview, {
          open: true,
          images: ['data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E']
        }),
      panelSelector: '[data-tiger-image-preview]'
    }
  ])('hydrates an initially open $label without mismatch and portals after mount', async (item) => {
    let ssrHtml = ''
    vi.stubGlobal('document', undefined)
    try {
      ssrHtml = await renderToString(
        createSSRApp({ render: () => h('div', { 'data-ssr-root': '' }, [item.renderNode()]) })
      )
    } finally {
      vi.unstubAllGlobals()
    }

    const container = document.createElement('div')
    container.innerHTML = ssrHtml
    document.body.append(container)
    const serverLayer = container.querySelector('[data-tiger-overlay-layer]')
    expect(serverLayer).not.toBeNull()

    const app = createSSRApp({
      render: () => h('div', { 'data-ssr-root': '' }, [item.renderNode()])
    })
    const warnings: string[] = []
    const errors: unknown[] = []
    app.config.warnHandler = (message) => warnings.push(message)
    app.config.errorHandler = (error) => errors.push(error)
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      app.mount(container)
      // First hydration frame reuses the server layer node in place.
      expect(container.querySelector('[data-tiger-overlay-layer]')).toBe(serverLayer)
      expect(container.querySelector(item.panelSelector)).not.toBeNull()

      await nextTick()
      await new Promise((resolve) => setTimeout(resolve, 0))
      await nextTick()

      expect(warnings).toEqual([])
      expect(consoleError).not.toHaveBeenCalled()
      expect(errors).toEqual([])
      const movedLayer = document.querySelector('[data-tiger-overlay-layer]')
      expect(movedLayer).not.toBeNull()
      expect(movedLayer?.parentElement).not.toBe(container.querySelector('[data-ssr-root]'))
      expect(container.querySelector('[data-tiger-overlay-layer]')).toBeNull()
      expect(document.querySelectorAll(item.panelSelector)).toHaveLength(1)
    } finally {
      consoleError.mockRestore()
      app.unmount()
      container.remove()
    }
  })

  it('returns in-place nodes during hydration first render and Teleport on client mounts', async () => {
    const ssrVNode = renderVueOverlayTeleport(h('div', 'x'), null, false)
    expect(ssrVNode).toBeTruthy()
    expect(isTeleportVNode(ssrVNode)).toBe(false)
    const bodyVNode = renderVueBodyTeleport(h('div', 'y'), false)
    expect(bodyVNode).toBeTruthy()

    let clientOverlayVNode: VNode | undefined
    let clientBodyVNode: VNode | undefined
    let disabledVNode: VNode | undefined
    const Host = defineComponent({
      setup() {
        return () =>
          h('div', null, [
            (clientOverlayVNode = renderVueOverlayTeleport(
              h('div', { 'data-probe-overlay': '' }, 'x'),
              document.body
            ) as VNode),
            (clientBodyVNode = renderVueBodyTeleport(
              h('div', { 'data-probe-body': '' }, 'y')
            ) as VNode),
            (disabledVNode = renderVueOverlayTeleport(
              h('div', { 'data-probe-disabled': '' }, 'z'),
              document.body,
              true
            ) as VNode)
          ])
      }
    })
    const el = document.createElement('div')
    document.body.append(el)
    const app = createClientApp(Host)
    try {
      app.mount(el)
      expect(isTeleportVNode(clientOverlayVNode)).toBe(true)
      expect(isTeleportVNode(clientBodyVNode)).toBe(true)
      expect(isTeleportVNode(disabledVNode)).toBe(false)
      expect(el.querySelector('[data-probe-overlay]')).toBeNull()
      expect(document.querySelectorAll('[data-probe-overlay]')).toHaveLength(1)
      expect(el.querySelector('[data-probe-disabled]')).not.toBeNull()
    } finally {
      app.unmount()
      el.remove()
    }
  })
})

function isTeleportVNode(node: unknown): boolean {
  return Boolean(
    node &&
    typeof node === 'object' &&
    (node as VNode).type === (Teleport as unknown as VNode['type'])
  )
}
