import React from 'react'
import { act, render as renderReact, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { render as renderVue } from '@testing-library/vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { Modal as ReactModal } from '@expcat/tigercat-react/Modal'
import { Popconfirm as ReactPopconfirm } from '@expcat/tigercat-react/Popconfirm'
import { Modal as VueModal } from '@expcat/tigercat-vue/Modal'
import { Popconfirm as VuePopconfirm } from '@expcat/tigercat-vue/Popconfirm'

function renderPanel(name: string, confirm: () => Promise<void>, change: (open: boolean) => void) {
  if (name.startsWith('React')) {
    const panel = (open: boolean) =>
      name === 'React Modal' ? (
        <ReactModal open={open} showDefaultFooter onOk={confirm} onOpenChange={change} />
      ) : (
        <ReactPopconfirm open={open} onConfirm={confirm} onOpenChange={change}>
          <button>Trigger</button>
        </ReactPopconfirm>
      )
    const view = renderReact(panel(true))
    return (open: boolean) => view.rerender(panel(open))
  }

  const props = { open: true, 'onUpdate:open': change }
  const view =
    name === 'Vue Modal'
      ? renderVue(VueModal, { props: { ...props, showDefaultFooter: true, onOk: confirm } })
      : renderVue(VuePopconfirm, {
          props: { ...props, onConfirm: confirm },
          slots: { default: () => h('button', 'Trigger') }
        })
  return (open: boolean) => view.rerender({ open })
}

describe.each(['React Modal', 'React Popconfirm', 'Vue Modal', 'Vue Popconfirm'])(
  '%s confirmation',
  (name) => {
    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(20, 20, 240, 32)
      )
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('only the current confirmation can unlock or close a reopened panel', async () => {
      const user = userEvent.setup()
      const change = vi.fn()
      const finish: Array<() => void> = []
      const confirm = vi.fn(() => new Promise<void>((resolve) => finish.push(resolve)))
      const setOpen = renderPanel(name, confirm, change)
      const ok = () => screen.getByRole('button', { name: /OK/ })

      await user.click(ok())
      expect(ok()).toBeDisabled()
      await setOpen(false)
      expect(screen.queryByRole('dialog')).toBeNull()
      await setOpen(true)
      expect(ok()).toBeEnabled()
      await user.click(ok())
      await user.click(ok())
      expect(confirm).toHaveBeenCalledTimes(2)
      const cancel = screen.getByRole('button', { name: 'Cancel' })
      cancel.focus()

      await act(async () => finish[0]())
      expect(change).not.toHaveBeenCalled()
      expect(cancel).toHaveFocus()
      expect(ok()).toHaveAttribute('aria-busy', 'true')

      await act(async () => finish[1]())
      expect(change).toHaveBeenCalledExactlyOnceWith(false)
      expect(ok()).toBeEnabled()
    })

    it('ignores a successful result after the parent has closed the panel', async () => {
      const change = vi.fn()
      let finish!: () => void
      const request = new Promise<void>((resolve) => {
        finish = resolve
      })
      const setOpen = renderPanel(name, () => request, change)
      await userEvent.click(screen.getByRole('button', { name: 'OK' }))
      await setOpen(false)
      await act(async () => finish())
      expect(change).not.toHaveBeenCalled()
    })
  }
)
