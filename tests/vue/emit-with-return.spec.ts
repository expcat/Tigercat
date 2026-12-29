/**
 * @vitest-environment happy-dom
 */
import { render } from '@testing-library/vue'
import { defineComponent, getCurrentInstance, h, type ComponentInternalInstance } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { emitWithReturn } from '../../packages/vue/src/utils/emit-with-return'

/** Mount a bare component whose vnode carries `listeners` and return its instance. */
function mountProbe(
  listeners: Record<string, unknown>,
  errorHandler: (...args: unknown[]) => void = () => undefined
): ComponentInternalInstance {
  let instance: ComponentInternalInstance | null = null
  const Probe = defineComponent({
    setup() {
      instance = getCurrentInstance()
      return () => h('div')
    }
  })
  render(Probe, { props: listeners, global: { config: { errorHandler } } })
  if (!instance) throw new Error('probe did not mount')
  return instance
}

describe('emitWithReturn', () => {
  it('returns undefined without a thenable and the fulfilled thenable values in listener order', async () => {
    expect(emitWithReturn(mountProbe({}), 'load')).toBeUndefined()
    expect(emitWithReturn(mountProbe({ onLoad: () => 'sync' }), 'load')).toBeUndefined()

    const instance = mountProbe({
      onLoad: [() => 'sync', () => Promise.resolve('first'), () => Promise.resolve('second')],
      onLoadOnce: () => Promise.resolve('third')
    })
    await expect(emitWithReturn(instance, 'load')).resolves.toEqual(['first', 'second', 'third'])
  })

  it('rejects a sync error after every listener settled, behind any async rejection, and reports it through Vue', async () => {
    const syncError = new Error('sync')
    const asyncError = new Error('async')
    const errorHandler = vi.fn()
    const later = vi.fn(() => 'later')
    const mixed = mountProbe(
      {
        onLoad: [
          () => {
            throw syncError
          },
          () => Promise.reject(asyncError),
          later
        ]
      },
      errorHandler
    )
    await expect(emitWithReturn(mixed, 'load')).rejects.toBe(asyncError)
    expect(errorHandler).toHaveBeenCalledTimes(1)
    expect(errorHandler.mock.calls[0]?.[0]).toBe(syncError)
    expect(later).toHaveBeenCalledTimes(1)

    // Without an async rejection the sync error wins, once every thenable settled.
    const order: string[] = []
    let release: (value: string) => void = () => undefined
    const slow = new Promise<string>((resolve) => {
      release = resolve
    })
    void slow.then(() => order.push('listener settled'))
    const syncWithSlow = mountProbe(
      {
        onLoad: [
          () => {
            throw syncError
          },
          () => slow
        ]
      },
      errorHandler
    )
    const result = emitWithReturn(syncWithSlow, 'load')
    void result?.catch(() => order.push('emit rejected'))
    release('done')
    await expect(result).rejects.toBe(syncError)
    expect(order).toEqual(['listener settled', 'emit rejected'])

    const syncOnly = mountProbe(
      {
        onLoad: () => {
          throw syncError
        }
      },
      errorHandler
    )
    await expect(emitWithReturn(syncOnly, 'load')).rejects.toBe(syncError)
    expect(errorHandler).toHaveBeenCalledTimes(3)
  })
})
