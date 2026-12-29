/**
 * @vitest-environment happy-dom
 */

import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { WorkflowActionBar, WorkflowTimeline } from '@expcat/tigercat-vue/WorkflowTimeline'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import type {
  WorkflowActionBarItem,
  WorkflowReturnTarget,
  WorkflowTimelineActor,
  WorkflowTimelineStep
} from '@expcat/tigercat-core'
import { expectNoA11yViolations } from '../utils'

// Counts direct sortWorkflowActionBarItems calls separately from
// splitWorkflowActionBarItems calls (which sorts once inside Core).
const actionBarSortCalls = vi.hoisted(() => ({ direct: 0, split: 0 }))
vi.mock('@expcat/tigercat-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@expcat/tigercat-core')>()
  return {
    ...actual,
    sortWorkflowActionBarItems: (...args: Parameters<typeof actual.sortWorkflowActionBarItems>) => {
      actionBarSortCalls.direct += 1
      return actual.sortWorkflowActionBarItems(...args)
    },
    splitWorkflowActionBarItems: (
      ...args: Parameters<typeof actual.splitWorkflowActionBarItems>
    ) => {
      actionBarSortCalls.split += 1
      return actual.splitWorkflowActionBarItems(...args)
    }
  }
})

const mixedSteps: WorkflowTimelineStep[] = [
  {
    key: 'submit',
    title: 'Submit',
    status: 'approved',
    actor: { name: 'Ada' },
    comment: 'Please review',
    time: '09:00'
  },
  {
    key: 'manager',
    title: 'Manager',
    status: 'active',
    actor: { name: 'Lin' },
    time: 'Now'
  },
  {
    key: 'finance',
    title: 'Finance',
    status: 'pending'
  },
  {
    key: 'reject-hist',
    title: 'Prior reject',
    status: 'rejected',
    comment: 'Need receipts'
  },
  {
    key: 'cancel-hist',
    title: 'CC',
    status: 'canceled'
  }
]

const actions: WorkflowActionBarItem[] = [
  { key: 'approve', label: 'Approve', action: 'approve' },
  { key: 'reject', label: 'Reject', action: 'reject', variant: 'danger' },
  { key: 'cancel', label: 'Cancel', action: 'cancel', disabled: true }
]

describe('WorkflowTimeline (Vue)', () => {
  it('renders step title, status, actor, comment, and time', () => {
    render(WorkflowTimeline, { props: { steps: mixedSteps } })

    expect(screen.getByText('Submit')).toBeInTheDocument()
    expect(screen.getByText('Ada')).toBeInTheDocument()
    expect(screen.getByText('Please review')).toBeInTheDocument()
    expect(screen.getByText('09:00')).toBeInTheDocument()
    expect(screen.getByText('Approved')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
    expect(screen.getByText('Pending')).toBeInTheDocument()
    expect(screen.getByText('Rejected')).toBeInTheDocument()
    expect(screen.getByText('Canceled')).toBeInTheDocument()
    expect(screen.getByLabelText('Workflow timeline')).toBeInTheDocument()
  })

  it('uses ConfigProvider locale for status tags', () => {
    render({
      render: () =>
        h(ConfigProvider, { locale: zhCN }, () => h(WorkflowTimeline, { steps: mixedSteps }))
    })

    expect(screen.getByText('已通过')).toBeInTheDocument()
    expect(screen.getByText('进行中')).toBeInTheDocument()
    expect(screen.getByText('待处理')).toBeInTheDocument()
    expect(screen.getByText('已驳回')).toBeInTheDocument()
    expect(screen.getByText('已撤销')).toBeInTheDocument()
    expect(screen.getByLabelText('审批进度')).toBeInTheDocument()
  })

  it('lets labels override locale status tags', () => {
    render({
      render: () =>
        h(ConfigProvider, { locale: zhCN }, () =>
          h(WorkflowTimeline, { steps: mixedSteps, labels: { approved: '通过了' } })
        )
    })

    expect(screen.getByText('通过了')).toBeInTheDocument()
    expect(screen.getByText('进行中')).toBeInTheDocument()
  })

  it('shows the action bar when the current step is active', async () => {
    const user = userEvent.setup()
    const shuffled: WorkflowActionBarItem[] = [
      { key: 'comment', label: 'Comment', action: 'comment' },
      { key: 'extra-1', label: 'Extra 1', action: 'custom_x' as WorkflowActionBarItem['action'] },
      { key: 'approve', label: 'Approve', action: 'approve' },
      { key: 'extra-2', label: 'Extra 2', action: 'custom_y' as WorkflowActionBarItem['action'] },
      { key: 'reject', label: 'Reject', action: 'reject', placement: 'more' }
    ]
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(DOMRect.fromRect({ x: 20, y: 100, width: 120, height: 32 }))
    const beforeBuiltin = { ...actionBarSortCalls }
    const builtinView = render(WorkflowTimeline, {
      props: { steps: mixedSteps, actions: shuffled, viewerRole: 'approver' }
    })

    expect(screen.getByRole('toolbar', { name: 'Workflow actions' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()
    expect(
      within(screen.getByRole('toolbar'))
        .getAllByRole('button')
        .map((button) => button.textContent)
    ).toEqual(['Approve', 'Comment', 'Extra 1', 'Extra 2', 'More'])
    expect(actionBarSortCalls.direct - beforeBuiltin.direct).toBe(0)
    expect(actionBarSortCalls.split - beforeBuiltin.split).toBe(1)

    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(await screen.findByRole('menuitem', { name: 'Reject' })).toBeInTheDocument()
    rectSpy.mockRestore()
    builtinView.unmount()

    const useCustom = ref(true)
    const beforeCustom = { ...actionBarSortCalls }
    render({
      setup() {
        return () =>
          h(
            WorkflowTimeline,
            { steps: mixedSteps, actions: shuffled, viewerRole: 'approver' },
            useCustom.value
              ? {
                  actions: ({ actions: list }: { actions: WorkflowActionBarItem[] }) =>
                    h(
                      'div',
                      { 'data-testid': 'custom-actions' },
                      list.map((item) => item.key).join(',')
                    )
                }
              : {}
          )
      }
    })

    expect(screen.getByTestId('custom-actions')).toHaveTextContent(
      'approve,reject,comment,extra-1,extra-2'
    )
    expect(actionBarSortCalls.direct - beforeCustom.direct).toBe(1)
    expect(actionBarSortCalls.split - beforeCustom.split).toBe(0)

    const beforeBackToBuiltin = { ...actionBarSortCalls }
    useCustom.value = false
    await nextTick()

    expect(screen.getByRole('toolbar', { name: 'Workflow actions' })).toBeInTheDocument()
    expect(
      within(screen.getByRole('toolbar', { name: 'Workflow actions' }))
        .getAllByRole('button')
        .map((button) => button.textContent)
    ).toEqual(['Approve', 'Comment', 'Extra 1', 'Extra 2', 'More'])
    expect(actionBarSortCalls.direct - beforeBackToBuiltin.direct).toBe(0)
    expect(actionBarSortCalls.split - beforeBackToBuiltin.split).toBe(1)
  })

  it('hides the action bar when no step is active', () => {
    const pendingOnly: WorkflowTimelineStep[] = [
      { key: 'wait', title: 'Waiting', status: 'pending' }
    ]
    render(WorkflowTimeline, { props: { steps: pendingOnly, actions, viewerRole: 'approver' } })

    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
    expect(screen.getByText('Waiting')).toBeInTheDocument()
  })

  it('emits action when an enabled action is clicked', async () => {
    const { emitted } = render(WorkflowTimeline, {
      props: { steps: mixedSteps, actions, viewerRole: 'approver' }
    })

    await fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    expect(emitted().action?.[0]?.[0]).toMatchObject({ key: 'approve', action: 'approve' })
  })

  it('does not emit action from a disabled button', async () => {
    const { emitted } = render(WorkflowTimeline, {
      props: {
        steps: mixedSteps,
        viewerRole: 'approver',
        actions: [{ key: 'approve', label: 'Approve', action: 'approve', disabled: true }]
      }
    })

    await fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    expect(emitted().action).toBeFalsy()
  })

  it('lists countersign actors inline without extra timeline points', () => {
    const countersign: WorkflowTimelineStep[] = [
      {
        key: 'manager',
        title: 'Manager',
        status: 'active',
        signMode: 'countersign',
        actors: [
          { name: 'Lin', status: 'approved' },
          { name: 'Chen', status: 'pending' }
        ]
      }
    ]
    render(WorkflowTimeline, { props: { steps: countersign } })

    expect(screen.getByText('Lin')).toBeInTheDocument()
    expect(screen.getByText('Chen')).toBeInTheDocument()
    expect(screen.getByText('1/2 signed')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })

  it('keeps a single flatten Timeline while showing tasks, add-sign, and return-to', () => {
    const steps: WorkflowTimelineStep[] = [
      {
        key: 'add',
        title: 'Expert',
        status: 'approved',
        temporary: true,
        origin: { type: 'addsign', position: 'after', fromNodeKey: 'start' }
      },
      {
        key: 'cs',
        title: 'Countersign',
        status: 'active',
        signMode: 'countersign',
        returnTarget: true
      }
    ]
    render(WorkflowTimeline, {
      props: {
        steps,
        tasks: [
          {
            id: 't1',
            nodeKey: 'cs',
            assignee: { name: 'Lin' },
            status: 'approved',
            actedAt: '11:00',
            comment: 'task-ok'
          },
          {
            id: 't2',
            nodeKey: 'cs',
            assignee: { name: 'Chen' },
            status: 'pending'
          }
        ]
      }
    })

    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('Added approver')).toBeInTheDocument()
    expect(screen.getByText('After')).toBeInTheDocument()
    expect(screen.getByText('Returned here')).toBeInTheDocument()
    expect(screen.getByText('1/2 signed')).toBeInTheDocument()
    expect(screen.getByText('task-ok')).toBeInTheDocument()
    expect(screen.getByText('11:00')).toBeInTheDocument()
  })

  it('uses CC sent for a terminal carbon-copy step', () => {
    render(WorkflowTimeline, {
      props: { steps: [{ key: 'hr', kind: 'cc', title: 'HR', status: 'canceled' }] }
    })

    expect(screen.getByText('CC sent')).toBeInTheDocument()
    expect(screen.queryByText('Canceled')).not.toBeInTheDocument()
  })

  it('shows parked after-addsign people and comment, not only the position word', () => {
    render(WorkflowTimeline, {
      props: {
        steps: [
          {
            key: 'cs',
            title: 'Countersign',
            status: 'active',
            signMode: 'countersign',
            pendingAfterAddsign: {
              assignees: [{ name: '专家' }],
              comment: '稍后补签'
            }
          },
          {
            key: 'empty',
            title: 'Empty park',
            status: 'pending',
            pendingAfterAddsign: {} as WorkflowTimelineStep['pendingAfterAddsign']
          },
          {
            key: 'temp',
            title: 'Temp',
            status: 'approved',
            temporary: true,
            origin: { type: 'addsign', position: 'after', fromNodeKey: 'cs' }
          }
        ]
      }
    })

    expect(screen.getByText(/专家/)).toBeInTheDocument()
    expect(screen.getByText(/稍后补签/)).toBeInTheDocument()
    expect(screen.getAllByText('After')).toHaveLength(1)
  })

  describe('WorkflowActionBar', () => {
    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: 20, y: 100, width: 120, height: 32 })
      )
    })
    afterEach(() => vi.restoreAllMocks())

    it('renders labelled buttons and emits the clicked item', async () => {
      const { emitted } = render(WorkflowActionBar, {
        props: { viewerRole: 'approver', items: actions }
      })

      expect(screen.getByRole('toolbar', { name: 'Workflow actions' })).toBeInTheDocument()
      await fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
      expect(emitted().action?.[0]?.[0]).toMatchObject({ key: 'approve', action: 'approve' })
      expect(emitted().action?.[0]?.[1]).toBeUndefined()
    })

    it('omits direct and More addsign items when positions are explicitly empty', async () => {
      const user = userEvent.setup()
      const renderAssigneePicker = vi.fn(() => h('button', { type: 'button' }, 'Pick person'))
      const directItems: WorkflowActionBarItem[] = [
        { key: 'approve', label: 'Approve', action: 'approve' },
        { key: 'add-bar', label: 'Add on bar', action: 'addsign' },
        { key: 'add-more', label: 'Add in More', action: 'addsign', placement: 'more' },
        { key: 'comment', label: 'Comment', action: 'comment', placement: 'more' }
      ]
      const view = render(WorkflowActionBar, {
        props: {
          viewerRole: 'approver',
          items: directItems,
          addsignPositions: [],
          confirm: true,
          renderAssigneePicker
        }
      })
      expect(screen.queryByText('Add on bar')).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'More' }))
      expect(screen.queryByRole('menuitem', { name: 'Add in More' })).not.toBeInTheDocument()
      expect(await screen.findByRole('menuitem', { name: 'Comment' })).toBeInTheDocument()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(renderAssigneePicker).not.toHaveBeenCalled()

      await view.rerender({
        items: undefined,
        buttonPolicy: {
          buttons: [
            { action: 'addsign', enabled: true, label: 'Policy add' },
            { action: 'approve', enabled: true }
          ],
          addsign: { positions: ['before'] }
        },
        addsignPositions: []
      })
      expect(screen.queryByText('Policy add')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
      expect(renderAssigneePicker).not.toHaveBeenCalled()
    })

    it('sorts items approve → reject → transfer → cancel → comment and keeps variants', () => {
      const shuffled: WorkflowActionBarItem[] = [
        { key: 'comment', label: 'Comment', action: 'comment' },
        { key: 'cancel', label: 'Cancel', action: 'cancel' },
        { key: 'transfer', label: 'Transfer', action: 'transfer' },
        { key: 'reject', label: 'Reject', action: 'reject' },
        { key: 'approve', label: 'Approve', action: 'approve' }
      ]
      render(WorkflowActionBar, { props: { viewerRole: 'approver', items: shuffled } })

      const buttons = within(screen.getByRole('toolbar')).getAllByRole('button')
      expect(buttons.map((button) => button.textContent)).toEqual([
        'Approve',
        'Reject',
        'Transfer',
        'Comment'
      ])
      expect(screen.getByRole('button', { name: 'Approve' }).className).not.toContain(
        'text-[var(--tiger-error)]'
      )
      expect(screen.getByRole('button', { name: 'Reject' }).className).toContain(
        'text-[var(--tiger-error)]'
      )
    })

    it('blocks empty reject comment by default', async () => {
      const user = userEvent.setup()
      const { emitted } = render({
        render: () =>
          h(ConfigProvider, { locale: zhCN }, () =>
            h(WorkflowActionBar, { viewerRole: 'approver', items: actions, confirm: true })
          )
      })

      await user.click(screen.getByRole('button', { name: 'Reject' }))
      await waitFor(() => expect(screen.getByText('确认拒绝该申请？')).toBeVisible())
      expect(screen.getByText('意见将通知发起人。')).toBeVisible()
      expect(screen.queryByText(/该步骤/)).not.toBeInTheDocument()
      const dialog = screen.getByText('确认拒绝该申请？').closest('[role="dialog"]') as HTMLElement
      const textarea = within(dialog).getByPlaceholderText('请输入审批意见')
      expect(textarea).toHaveAttribute('aria-required', 'true')
      expect(textarea).not.toHaveAttribute('required')
      const ok = within(dialog).getByRole('button', { name: '确定' })
      expect(ok).toBeEnabled()
      await user.click(ok)
      await waitFor(() =>
        expect(within(dialog).getByRole('alert')).toHaveTextContent('请填写审批意见')
      )
      expect(emitted().action).toBeFalsy()
      expect(screen.getByText('确认拒绝该申请？')).toBeVisible()
    })

    it('passes typed comment on confirm', async () => {
      const user = userEvent.setup()
      const recipeActions: WorkflowActionBarItem[] = [
        { key: 'approve', label: 'Approve', action: 'approve' },
        { key: 'reject', label: 'Reject', action: 'reject', variant: 'danger' },
        { key: 'comment', label: 'Comment', action: 'comment' }
      ]
      const { emitted } = render(WorkflowActionBar, {
        props: { items: recipeActions, confirm: true }
      })

      expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Comment' }))
      expect(emitted().action).toHaveLength(1)
      expect(emitted().action?.[0]).toEqual([expect.objectContaining({ action: 'comment' })])
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Reject' }))
      await waitFor(() => expect(screen.getByText('Reject this request?')).toBeVisible())
      expect(screen.getByText('The requester will be notified.')).toBeVisible()
      const textarea = screen.getByPlaceholderText('Comment required')
      expect(emitted().action).toHaveLength(1)

      await user.type(textarea, 'need receipts')
      await user.click(screen.getByRole('button', { name: 'OK' }))
      await waitFor(() => expect(emitted().action).toHaveLength(2))
      expect(emitted().action?.[1]).toEqual([
        expect.objectContaining({ action: 'reject' }),
        { comment: 'need receipts' }
      ])
    })

    it('collects required Comment on the bar and in More, allowing a host opt-out', async () => {
      const user = userEvent.setup()
      const onAction = vi.fn()
      const items: WorkflowActionBarItem[] = [
        { key: 'direct', action: 'comment', label: 'Direct', confirm: false },
        {
          key: 'more',
          action: 'comment',
          label: 'In More',
          placement: 'more',
          commentRequired: true
        },
        { key: 'host', action: 'comment', label: 'Host', commentRequired: false }
      ]
      render(WorkflowActionBar, {
        props: {
          viewerRole: 'approver',
          items,
          commentRequired: true,
          commentInput: false,
          onAction
        }
      })

      await user.click(screen.getByRole('button', { name: 'Host' }))
      expect(onAction).toHaveBeenCalledExactlyOnceWith(items[2])
      for (const item of items.slice(0, 2)) {
        onAction.mockClear()
        if (item.placement === 'more')
          await user.click(screen.getByRole('button', { name: 'More' }))
        const role = item.placement === 'more' ? 'menuitem' : 'button'
        await user.click(await screen.findByRole(role, { name: item.label }))
        const dialog = await screen.findByRole('dialog', { name: 'Comment' })
        const field = within(dialog).getByRole('textbox', { name: 'Comment required' })
        expect(field).toHaveAttribute('aria-required', 'true')
        const ok = within(dialog).getByRole('button', { name: 'OK' })
        await user.type(field, '  ')
        await user.click(ok)
        expect(await within(dialog).findByRole('alert')).toHaveTextContent('A comment is required')
        expect(onAction).not.toHaveBeenCalled()
        await user.type(field, 'note')
        expect(within(dialog).queryByRole('alert')).toBeNull()
        await user.click(ok)
        expect(onAction).toHaveBeenCalledExactlyOnceWith(item, { comment: '  note' })
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      }
    })

    it('blocks empty submit when commentRequired and keeps the dialog open', async () => {
      const user = userEvent.setup()
      const { emitted } = render(WorkflowActionBar, {
        props: { viewerRole: 'approver', items: actions, confirm: true, commentRequired: true }
      })

      await user.click(screen.getByRole('button', { name: 'Reject' }))
      await waitFor(() => expect(screen.getByText('Reject this request?')).toBeVisible())
      const dialog = screen
        .getByText('Reject this request?')
        .closest('[role="dialog"]') as HTMLElement
      const textarea = within(dialog).getByPlaceholderText('Comment required')
      expect(textarea).toHaveAttribute('aria-required', 'true')
      expect(textarea).not.toHaveAttribute('required')
      await user.click(within(dialog).getByRole('button', { name: 'OK' }))
      await waitFor(() =>
        expect(within(dialog).getByRole('alert')).toHaveTextContent('A comment is required')
      )
      expect(emitted().action).toBeFalsy()
      expect(screen.getByText('Reject this request?')).toBeVisible()
    })

    it('folds more actions and collects return / addsign payload', async () => {
      const user = userEvent.setup()
      const people: WorkflowTimelineActor[] = [
        { id: 'lin', name: 'Lin' },
        { id: 'expert', name: 'Expert' }
      ]
      const full: WorkflowActionBarItem[] = [
        { key: 'approve', label: 'Approve', action: 'approve' },
        { key: 'return', label: 'Return', action: 'return', placement: 'more' },
        { key: 'addsign', label: 'Add approver', action: 'addsign', placement: 'more' }
      ]
      const targets: WorkflowReturnTarget[] = [
        { key: 'start', title: 'Start', actorName: 'Ada' },
        { key: 'manager', title: 'Manager', actorName: 'Lin' }
      ]
      const { emitted } = render(WorkflowActionBar, {
        props: {
          viewerRole: 'approver',
          items: full,
          confirm: true,
          returnTargets: targets,
          addsignPositions: ['before', 'after'],
          renderAssigneePicker: ({
            value,
            onChange
          }: {
            value?: WorkflowTimelineActor
            onChange: (actor: WorkflowTimelineActor | undefined) => void
          }) =>
            h('div', null, [
              ...people.map((person) =>
                h(
                  'button',
                  { type: 'button', onClick: () => onChange(person) },
                  `Pick ${person.name}`
                )
              ),
              value ? h('span', null, `Selected ${value.name}`) : null
            ])
        }
      })

      expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Return' })).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'More' }))
      await user.click(await screen.findByRole('menuitem', { name: 'Return' }))
      await waitFor(() => expect(screen.getByText('Return this request?')).toBeVisible())
      expect(screen.getByRole('radio', { name: /Start/ })).toBeInTheDocument()
      await user.click(screen.getByRole('radio', { name: /Manager/ }))
      await user.type(screen.getByPlaceholderText('Comment required'), 'send back')
      await user.click(screen.getByRole('button', { name: 'OK' }))
      await waitFor(() => expect(emitted().action?.[0]?.[0]).toMatchObject({ action: 'return' }))
      expect(emitted().action?.[0]?.[1]).toMatchObject({
        comment: 'send back',
        targetNodeKey: 'manager'
      })
    })

    it('keeps every add-sign assignee selected before confirm', async () => {
      const user = userEvent.setup()
      const people: WorkflowTimelineActor[] = [
        { id: 'lin', name: 'Lin' },
        { id: 'expert', name: 'Expert' }
      ]
      const { emitted } = render(WorkflowActionBar, {
        props: {
          viewerRole: 'approver',
          items: [{ key: 'addsign', label: 'Add approver', action: 'addsign' }],
          confirm: true,
          addsignPositions: ['after'],
          renderAssigneePicker: ({
            onChange
          }: {
            onChange: (actor: WorkflowTimelineActor | undefined) => void
          }) =>
            h(
              'div',
              null,
              people.map((person) =>
                h(
                  'button',
                  { type: 'button', onClick: () => onChange(person) },
                  'Pick ' + person.name
                )
              )
            )
        }
      })

      await user.click(screen.getByRole('button', { name: 'Add approver' }))
      await user.click(await screen.findByRole('button', { name: 'Pick Lin' }))
      await user.click(screen.getByRole('button', { name: 'Pick Expert' }))
      await user.click(screen.getByRole('button', { name: 'OK' }))
      await waitFor(() => expect(emitted().action?.[0]?.[0]).toMatchObject({ action: 'addsign' }))
      expect(emitted().action?.[0]?.[1]?.assignees).toEqual([
        expect.objectContaining({ id: 'lin', name: 'Lin' }),
        expect.objectContaining({ id: 'expert', name: 'Expert' })
      ])
    })

    it('disables return without a picker and addsign without an assignee slot', () => {
      const items: WorkflowActionBarItem[] = [
        { key: 'return', label: 'Return', action: 'return' },
        { key: 'addsign', label: 'Add approver', action: 'addsign' }
      ]
      render(WorkflowActionBar, { props: { viewerRole: 'approver', items, confirm: true } })
      expect(screen.getByRole('button', { name: 'Return' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Add approver' })).toBeDisabled()
    })

    it('anchors overflow confirmation to More and restores focus on dismissal', async () => {
      const user = userEvent.setup()
      const items: WorkflowActionBarItem[] = [
        { key: 'approve', label: 'Approve', action: 'approve' },
        { key: 'return', label: 'Return', action: 'return', placement: 'more' }
      ]
      render(WorkflowActionBar, {
        props: {
          viewerRole: 'approver',
          items,
          confirm: true,
          returnTargets: [{ key: 'start', title: 'Start' }]
        }
      })
      const toolbar = screen.getByRole('toolbar', { name: 'Workflow actions' })
      const buttons = within(toolbar).getAllByRole('button')
      expect(buttons.map((button) => button.textContent?.trim())).toEqual(['Approve', 'More'])
      expect(screen.queryByRole('button', { name: '' })).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'More' }))
      await user.click(await screen.findByRole('menuitem', { name: 'Return' }))
      const dialog = await screen.findByRole('dialog', { name: 'Return this request?' })
      expect(screen.getByRole('button', { name: 'More' })).toHaveAttribute(
        'aria-controls',
        dialog.id
      )
      expect(within(toolbar).getAllByRole('button')).toHaveLength(2)
      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
      await waitFor(() => expect(screen.getByRole('button', { name: 'More' })).toHaveFocus())
      await user.click(screen.getByRole('button', { name: 'More' }))
      await user.click(await screen.findByRole('menuitem', { name: 'Return' }))
      await screen.findByRole('dialog', { name: 'Return this request?' })
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(screen.getByRole('button', { name: 'More' })).toHaveFocus()
    })

    it('confirms the current More item when the same key changed underneath', async () => {
      const user = userEvent.setup()
      const approve: WorkflowActionBarItem = { key: 'approve', label: 'Approve', action: 'approve' }
      const selected: WorkflowActionBarItem = {
        key: 'selected',
        label: 'Reject',
        action: 'reject',
        placement: 'more',
        commentRequired: false
      }
      const renderAssigneePicker = ({
        onChange
      }: {
        onChange: (actor: WorkflowTimelineActor | undefined) => void
      }) =>
        h('button', { type: 'button', onClick: () => onChange({ id: 'x', name: 'X' }) }, 'Pick X')
      const { emitted, rerender } = render(WorkflowActionBar, {
        props: {
          viewerRole: 'approver',
          items: [approve, selected],
          confirm: true,
          renderAssigneePicker
        }
      })

      await user.click(screen.getByRole('button', { name: 'More' }))
      await user.click(await screen.findByRole('menuitem', { name: 'Reject' }))
      await waitFor(() => expect(screen.getByText('Reject this request?')).toBeVisible())

      await rerender({
        items: [approve, { ...selected, label: 'Transfer now', action: 'transfer' }]
      })
      await waitFor(() => expect(screen.getByText('Transfer this request?')).toBeVisible())
      await user.click(screen.getByRole('button', { name: 'Pick X' }))
      await user.click(screen.getByRole('button', { name: 'OK' }))

      await waitFor(() => expect(emitted().action).toHaveLength(1))
      expect(emitted().action?.[0]?.[0]).toMatchObject({
        action: 'transfer',
        label: 'Transfer now'
      })
      expect(emitted().action?.[0]?.[1]).toMatchObject({ assignee: { id: 'x', name: 'X' } })
    })

    it('closes the More confirm without emitting when the item is removed or disabled', async () => {
      const user = userEvent.setup()
      const approve: WorkflowActionBarItem = { key: 'approve', label: 'Approve', action: 'approve' }
      const selected: WorkflowActionBarItem = {
        key: 'selected',
        label: 'Reject',
        action: 'reject',
        placement: 'more',
        commentRequired: false
      }
      const { emitted, rerender } = render(WorkflowActionBar, {
        props: { viewerRole: 'approver', items: [approve, selected], confirm: true }
      })

      await user.click(screen.getByRole('button', { name: 'More' }))
      await user.click(await screen.findByRole('menuitem', { name: 'Reject' }))
      await screen.findByRole('dialog')

      await rerender({ items: [approve, { ...selected, disabled: true }] })
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

      // Re-adding the same key must not resurrect the closed confirm layer.
      await rerender({ items: [approve, selected] })
      expect(screen.queryByRole('dialog')).toBeNull()

      await user.click(screen.getByRole('button', { name: 'More' }))
      await user.click(await screen.findByRole('menuitem', { name: 'Reject' }))
      await screen.findByRole('dialog')
      await rerender({ items: [approve] })
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(emitted().action).toBeFalsy()
    })

    it('requires an assignee before confirming transfer', async () => {
      const user = userEvent.setup()
      const items: WorkflowActionBarItem[] = [
        { key: 'transfer', label: 'Transfer', action: 'transfer' }
      ]
      const { emitted } = render(WorkflowActionBar, {
        props: {
          viewerRole: 'approver',
          items,
          confirm: true,
          renderAssigneePicker: ({
            onChange
          }: {
            onChange: (actor: WorkflowTimelineActor | undefined) => void
          }) =>
            h(
              'button',
              { type: 'button', onClick: () => onChange({ id: 'x', name: 'X' }) },
              'Pick X'
            )
        }
      })

      await user.click(screen.getByRole('button', { name: 'Transfer' }))
      await waitFor(() => expect(screen.getByText('Transfer this request?')).toBeVisible())
      await user.click(screen.getByRole('button', { name: 'OK' }))
      await waitFor(() =>
        expect(screen.getByRole('alert')).toHaveTextContent('Select an assignee first')
      )
      expect(emitted().action).toBeFalsy()

      await user.click(screen.getByRole('button', { name: 'Pick X' }))
      await user.click(screen.getByRole('button', { name: 'OK' }))
      await waitFor(() => expect(emitted().action).toHaveLength(1))
      expect(emitted().action?.[0]?.[1]).toMatchObject({ assignee: { id: 'x', name: 'X' } })
    })
  })

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(WorkflowTimeline, {
        props: { steps: mixedSteps, actions, viewerRole: 'approver' }
      })
      expect(screen.getByRole('list', { name: 'Workflow timeline' })).toBeInTheDocument()
      expect(screen.getByRole('toolbar', { name: 'Workflow actions' })).toBeInTheDocument()
      await expectNoA11yViolations(container)
    })
  })

  describe('Edge Cases', () => {
    it('should handle empty or minimal props without errors', () => {
      const { container } = render(WorkflowTimeline)
      expect(container.firstChild).toBeTruthy()
      expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
    })
  })
})
