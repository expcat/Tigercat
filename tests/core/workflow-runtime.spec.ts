/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest'
import {
  assertWorkflowActionComment,
  createFullWorkflowButtonPolicy,
  FULL_WORKFLOW_BUTTONS,
  getWorkflowReturnCandidates,
  isWorkflowAddsignAfterAllowed,
  isWorkflowTaskActionable,
  listWorkflowReturnTargets,
  reduceWorkflowAction,
  resolveWorkflowButtonPolicy,
  workflowActorProgress,
  workflowButtonCommentRequired,
  workflowInstanceUsesTasks,
  type WorkflowInstance,
  type WorkflowRuntimeAction,
  type WorkflowTask,
  type WorkflowTimelineActor,
  type WorkflowTimelineStep
} from '@expcat/tigercat-core'
import { selectWorkflowConditionBranch } from '../../packages/core/src/utils/workflow-condition'

const ada: WorkflowTimelineActor = { id: 'ada', name: 'Ada' }
const lin: WorkflowTimelineActor = { id: 'lin', name: 'Lin' }
const chen: WorkflowTimelineActor = { id: 'chen', name: 'Chen' }
const wu: WorkflowTimelineActor = { id: 'wu', name: 'Wu' }
const expert: WorkflowTimelineActor = { id: 'expert', name: 'Expert' }

function task(
  partial: Pick<WorkflowTask, 'id' | 'nodeKey' | 'assignee'> & Partial<WorkflowTask>
): WorkflowTask {
  return { status: 'pending', origin: 'definition', ...partial }
}

function instance(
  partial: Partial<WorkflowInstance> & { steps: WorkflowTimelineStep[] }
): WorkflowInstance {
  return { status: 'active', history: [], ...partial }
}

function act(
  inst: WorkflowInstance,
  action: WorkflowRuntimeAction['action'],
  extra: Omit<WorkflowRuntimeAction, 'action'> = {}
): WorkflowInstance {
  return reduceWorkflowAction(inst, { action, at: '2026-09-10T00:00:00Z', ...extra })
}

function nodeOf(inst: WorkflowInstance, key: string): WorkflowTimelineStep | undefined {
  const visit = (list: WorkflowTimelineStep[]): WorkflowTimelineStep | undefined => {
    for (const step of list) {
      if (step.key === key) return step
      if (step.children) {
        const nested = visit(step.children)
        if (nested) return nested
      }
    }
    return undefined
  }
  return visit(inst.steps)
}

function tasksOf(inst: WorkflowInstance, nodeKey: string): WorkflowTask[] {
  return (inst.tasks ?? []).filter((item) => item.nodeKey === nodeKey)
}

describe('assertWorkflowActionComment', () => {
  it('passes when not required and blocks empty when required', () => {
    expect(assertWorkflowActionComment(undefined, false)).toBe(true)
    expect(assertWorkflowActionComment('  ', false)).toBe(true)
    expect(assertWorkflowActionComment(undefined, true)).toBe(false)
    expect(assertWorkflowActionComment('   ', true)).toBe(false)
    expect(assertWorkflowActionComment('looks good', true)).toBe(true)
  })

  it('reads commentRequired from button policy with reject/return defaults', () => {
    expect(workflowButtonCommentRequired(undefined, 'approve')).toBe(false)
    expect(workflowButtonCommentRequired(undefined, 'reject')).toBe(true)
    expect(workflowButtonCommentRequired(undefined, 'return')).toBe(true)
    expect(
      workflowButtonCommentRequired(
        {
          buttonPolicy: {
            buttons: [{ action: 'approve', enabled: true, commentRequired: true }]
          }
        },
        'approve'
      )
    ).toBe(true)
    expect(resolveWorkflowButtonPolicy(undefined).buttons.map((button) => button.action)).toEqual([
      'approve',
      'reject',
      'transfer',
      'cancel',
      'comment'
    ])
    expect(FULL_WORKFLOW_BUTTONS.map((button) => button.action)).toEqual([
      'approve',
      'reject',
      'transfer',
      'addsign',
      'return',
      'cancel',
      'comment',
      'request_changes'
    ])
    expect(createFullWorkflowButtonPolicy().addsign?.positions).toEqual(['before', 'after'])
  })
})

describe('isWorkflowTaskActionable', () => {
  it('exposes open-task admission including sequential blocked predecessors', () => {
    const node: WorkflowTimelineStep = {
      key: 'review',
      title: 'Review',
      status: 'active',
      signMode: 'sequential'
    }
    const active = task({ id: 'active', nodeKey: 'review', assignee: ada, status: 'active' })
    const waiting = task({ id: 'waiting', nodeKey: 'review', assignee: lin })
    const blocked = task({ id: 'blocked', nodeKey: 'review', assignee: chen, status: 'blocked' })

    expect(isWorkflowTaskActionable(node, active, [active, waiting])).toBe(true)
    expect(isWorkflowTaskActionable(node, waiting, [active, waiting])).toBe(false)
    expect(isWorkflowTaskActionable(node, waiting, [waiting, blocked])).toBe(false)
    expect(isWorkflowTaskActionable(node, waiting, [waiting])).toBe(true)
    expect(isWorkflowTaskActionable(node, { ...waiting, status: 'approved' }, [waiting])).toBe(
      false
    )
  })
})

describe('reduceWorkflowAction — no tasks (2.4.2 node-level)', () => {
  const linear = (): WorkflowInstance =>
    instance({
      cursor: { nodeKey: 'mgr' },
      starter: ada,
      steps: [
        { key: 'start', kind: 'start', title: 'Start', status: 'approved', actor: ada },
        { key: 'mgr', kind: 'approve', title: 'Manager', status: 'active', actor: lin },
        { key: 'fin', kind: 'approve', title: 'Finance', status: 'pending', actor: chen },
        { key: 'end', kind: 'end', status: 'pending' }
      ]
    })

  it('approve advances the current node and does not invent tasks', () => {
    const next = act(linear(), 'approve', { actorId: 'lin', comment: 'ok' })
    expect(workflowInstanceUsesTasks(next)).toBe(false)
    expect(nodeOf(next, 'mgr')?.status).toBe('approved')
    expect(nodeOf(next, 'fin')?.status).toBe('active')
    expect(next.cursor).toEqual({ nodeKey: 'fin' })
    expect(next.status).toBe('active')
    expect(next.history?.at(-1)?.action).toBe('approve')
  })

  it('approve on the last node completes the instance', () => {
    const started = linear()
    const mid = act(started, 'approve', { actorId: 'lin' })
    const done = act(mid, 'approve', { actorId: 'chen', nodeKey: 'fin' })
    expect(done.status).toBe('approved')
    expect(nodeOf(done, 'fin')?.status).toBe('approved')
    expect(nodeOf(done, 'end')?.status).toBe('approved')
    expect(done.cursor).toEqual({ nodeKey: 'end' })
  })

  it('steers approval through condition branches by string form values', () => {
    const tree = (includeElse: boolean): WorkflowTimelineStep[] => [
      { key: 'mgr', kind: 'approve', status: 'active', actor: ada },
      {
        key: 'cond',
        kind: 'condition',
        status: 'pending',
        children: [
          ...(includeElse
            ? [
                {
                  key: 'else-branch',
                  kind: 'approve',
                  status: 'pending',
                  actor: lin
                } as WorkflowTimelineStep
              ]
            : []),
          {
            key: 'gt-branch',
            kind: 'approve',
            status: 'pending',
            actor: lin,
            condition: { field: 'expense.amount', operator: 'gt', value: 100 }
          },
          {
            key: 'gte-branch',
            kind: 'approve',
            status: 'pending',
            actor: lin,
            condition: { field: 'expense.amount', operator: 'gte', value: 100 }
          }
        ]
      },
      { key: 'end', kind: 'end', status: 'pending' }
    ]
    const start = (amount: string, includeElse = true): WorkflowInstance =>
      instance({
        cursor: { nodeKey: 'mgr' },
        formValues: { expense: { amount } },
        steps: tree(includeElse)
      })

    const cases = [
      {
        label: 'first gt branch',
        inst: start('120'),
        expectedKey: 'gt-branch',
        pendingKeys: ['else-branch', 'gte-branch']
      },
      {
        label: 'gte branch when gt does not match',
        inst: start('100'),
        expectedKey: 'gte-branch',
        pendingKeys: ['else-branch', 'gt-branch']
      },
      {
        label: 'else branch',
        inst: start('10'),
        expectedKey: 'else-branch',
        pendingKeys: ['gt-branch', 'gte-branch']
      }
    ]

    for (const item of cases) {
      const condNode = nodeOf(item.inst, 'cond')
      expect(condNode?.key).toBe('cond')
      expect(
        condNode ? selectWorkflowConditionBranch(condNode, item.inst.formValues)?.key : undefined
      ).toBe(item.expectedKey)

      const next = reduceWorkflowAction(item.inst, {
        action: 'approve',
        actorId: 'ada',
        at: '2026-09-10T00:00:00Z'
      })
      expect(next.status, item.label).toBe('active')
      expect(next.cursor, item.label).toEqual({ nodeKey: item.expectedKey })
      expect(nodeOf(next, 'mgr')?.status, item.label).toBe('approved')
      expect(nodeOf(next, 'cond')?.status, item.label).toBe('approved')
      expect(nodeOf(next, item.expectedKey)?.status, item.label).toBe('active')
      for (const key of item.pendingKeys) {
        expect(nodeOf(next, key)?.status, `${item.label} ${key}`).toBe('pending')
      }
      expect(nodeOf(next, 'end')?.status, item.label).toBe('pending')

      const done = reduceWorkflowAction(next, {
        action: 'approve',
        actorId: 'lin',
        nodeKey: item.expectedKey,
        at: '2026-09-10T00:00:01Z'
      })
      expect(done.status, item.label).toBe('approved')
      expect(done.cursor, item.label).toEqual({ nodeKey: 'end' })
      expect(nodeOf(done, item.expectedKey)?.status, item.label).toBe('approved')
      expect(nodeOf(done, 'end')?.status, item.label).toBe('approved')
      for (const key of item.pendingKeys) {
        expect(nodeOf(done, key)?.status, `${item.label} ${key}`).toBe('pending')
      }
    }

    const noElse = start('10', false)
    const stuck = reduceWorkflowAction(noElse, {
      action: 'approve',
      actorId: 'ada',
      at: '2026-09-10T00:00:00Z'
    })
    expect(stuck.status).toBe('active')
    expect(stuck.cursor).toEqual({ nodeKey: 'cond' })
    expect(nodeOf(stuck, 'mgr')?.status).toBe('approved')
    expect(nodeOf(stuck, 'cond')?.status).toBe('active')
    expect(nodeOf(stuck, 'gt-branch')?.status).toBe('pending')
    expect(nodeOf(stuck, 'gte-branch')?.status).toBe('pending')
    expect(nodeOf(stuck, 'end')?.status).toBe('pending')
  })

  it('reject terminates the instance', () => {
    const next = act(linear(), 'reject', { actorId: 'lin', comment: 'no' })
    expect(next.status).toBe('rejected')
    expect(nodeOf(next, 'mgr')?.status).toBe('rejected')
    expect(nodeOf(next, 'fin')?.status).toBe('pending')
    expect(next).not.toBe(linear())
  })

  it('transfer swaps the actor and does not advance', () => {
    const next = act(linear(), 'transfer', { actorId: 'lin', assignee: wu })
    expect(next.cursor).toEqual({ nodeKey: 'mgr' })
    expect(nodeOf(next, 'mgr')?.status).toBe('active')
    expect(nodeOf(next, 'mgr')?.actor).toMatchObject({ id: 'wu' })
    expect(nodeOf(next, 'fin')?.status).toBe('pending')
  })

  it('comment writes history only', () => {
    const src = linear()
    expect(act(src, 'comment', { actorId: 'lin' }).history).toHaveLength(1)
    src.steps[1].buttonPolicy = {
      buttons: [{ action: 'comment', enabled: true, commentRequired: true }]
    }
    expect(act(src, 'comment', { actorId: 'lin' })).toBe(src)
    expect(act(src, 'comment', { actorId: 'lin', comment: '   ' })).toBe(src)
    const next = act(src, 'comment', { actorId: 'lin', comment: 'note' })
    expect(next.status).toBe('active')
    expect(nodeOf(next, 'mgr')?.status).toBe('active')
    expect(next.history?.at(-1)).toMatchObject({ action: 'comment', comment: 'note' })
    expect(src.history).toEqual([])
  })

  it('cancel terminates when the starter withdraws', () => {
    const next = act(linear(), 'cancel', { actorId: 'ada' })
    expect(next.status).toBe('canceled')
    expect(nodeOf(next, 'mgr')?.status).toBe('canceled')
  })

  it('cancel from a non-starter is a no-op', () => {
    const src = linear()
    expect(act(src, 'cancel', { actorId: 'lin' })).toBe(src)
  })

  it('inserts a before-addsign node and restores after it passes', () => {
    const added = act(linear(), 'addsign', {
      actorId: 'lin',
      position: 'before',
      assignees: [expert],
      tempNodeKey: 'add-before'
    })
    expect(added.steps.map((step) => step.key)).toEqual([
      'start',
      'add-before',
      'mgr',
      'fin',
      'end'
    ])
    expect(nodeOf(added, 'add-before')?.temporary).toBe(true)
    expect(nodeOf(added, 'add-before')?.status).toBe('active')
    expect(nodeOf(added, 'mgr')?.status).toBe('pending')
    expect(added.cursor).toEqual({ nodeKey: 'add-before' })

    const restored = act(added, 'approve', { actorId: 'expert', nodeKey: 'add-before' })
    expect(nodeOf(restored, 'add-before')?.status).toBe('approved')
    expect(nodeOf(restored, 'mgr')?.status).toBe('active')
    expect(restored.cursor).toEqual({ nodeKey: 'mgr' })
  })

  it('inserts an after-addsign node and then continues', () => {
    const added = act(linear(), 'addsign', {
      actorId: 'lin',
      position: 'after',
      assignees: [expert],
      tempNodeKey: 'add-after'
    })
    expect(added.steps.map((step) => step.key)).toEqual(['start', 'mgr', 'add-after', 'fin', 'end'])
    expect(nodeOf(added, 'mgr')?.status).toBe('approved')
    expect(nodeOf(added, 'add-after')?.status).toBe('active')
    const done = act(added, 'approve', { actorId: 'expert', nodeKey: 'add-after' })
    expect(nodeOf(done, 'fin')?.status).toBe('active')
  })
})

describe('reduceWorkflowAction — countersign 2/3', () => {
  const countersign = (): WorkflowInstance =>
    instance({
      cursor: { nodeKey: 'cs' },
      starter: ada,
      steps: [
        { key: 'start', kind: 'start', status: 'approved', actor: ada },
        {
          key: 'cs',
          kind: 'approve',
          status: 'active',
          signMode: 'countersign',
          actors: [lin, chen, wu]
        },
        { key: 'end', kind: 'approve', status: 'pending', actor: ada }
      ],
      tasks: [
        task({ id: 't-lin', nodeKey: 'cs', assignee: lin }),
        task({ id: 't-chen', nodeKey: 'cs', assignee: chen }),
        task({ id: 't-wu', nodeKey: 'cs', assignee: wu })
      ]
    })

  it('keeps the node open at 2/3 and completes on the third approve', () => {
    const src = countersign()
    expect(workflowActorProgress(nodeOf(src, 'cs'), src.tasks)).toEqual({ approved: 0, total: 3 })
    const one = act(src, 'approve', { actorId: 'lin', taskId: 't-lin' })
    expect(workflowActorProgress(nodeOf(one, 'cs'), one.tasks)).toEqual({ approved: 1, total: 3 })
    expect(nodeOf(one, 'cs')?.status).toBe('active')
    const two = act(one, 'approve', { actorId: 'chen', taskId: 't-chen' })
    expect(workflowActorProgress(nodeOf(two, 'cs'), two.tasks)).toEqual({ approved: 2, total: 3 })
    expect(two.cursor).toEqual({ nodeKey: 'cs' })
    const three = act(two, 'approve', { actorId: 'wu', taskId: 't-wu' })
    expect(workflowActorProgress(nodeOf(three, 'cs'), three.tasks)).toEqual({
      approved: 3,
      total: 3
    })
    expect(nodeOf(three, 'cs')?.status).toBe('approved')
    expect(three.cursor).toEqual({ nodeKey: 'end' })
  })

  it('rejects the instance when one countersigner rejects', () => {
    const one = act(countersign(), 'approve', { actorId: 'lin', taskId: 't-lin' })
    const rejected = act(one, 'reject', { actorId: 'chen', taskId: 't-chen', comment: 'no' })
    expect(rejected.status).toBe('rejected')
    expect(tasksOf(rejected, 'cs').find((item) => item.id === 't-wu')?.status).toBe('canceled')
  })
})

describe('reduceWorkflowAction — orsign closes siblings', () => {
  it('approves the node and cancels the other pending task', () => {
    const src = instance({
      cursor: { nodeKey: 'or' },
      steps: [
        { key: 'start', kind: 'start', status: 'approved' },
        {
          key: 'or',
          kind: 'approve',
          status: 'active',
          signMode: 'orsign',
          actors: [lin, chen]
        },
        { key: 'end', kind: 'end', status: 'pending' }
      ],
      tasks: [
        task({ id: 't-lin', nodeKey: 'or', assignee: lin }),
        task({ id: 't-chen', nodeKey: 'or', assignee: chen })
      ]
    })
    const next = act(src, 'approve', { actorId: 'lin', taskId: 't-lin' })
    expect(nodeOf(next, 'or')?.status).toBe('approved')
    expect(next.status).toBe('approved')
    expect(tasksOf(next, 'or').find((item) => item.id === 't-chen')?.status).toBe('canceled')
  })
})

describe('reduceWorkflowAction — sequential', () => {
  it('wakes the next assignee and only then completes the node', () => {
    const src = instance({
      cursor: { nodeKey: 'seq' },
      steps: [
        {
          key: 'seq',
          kind: 'approve',
          status: 'active',
          signMode: 'sequential',
          actors: [lin, chen]
        },
        { key: 'end', kind: 'end', status: 'pending' }
      ],
      tasks: [
        task({ id: 't-lin', nodeKey: 'seq', assignee: lin, status: 'active' }),
        task({ id: 't-chen', nodeKey: 'seq', assignee: chen, status: 'pending' })
      ]
    })
    const first = act(src, 'approve', { actorId: 'lin', taskId: 't-lin' })
    expect(nodeOf(first, 'seq')?.status).toBe('active')
    expect(tasksOf(first, 'seq').find((item) => item.id === 't-chen')?.status).toBe('active')
    const second = act(first, 'approve', { actorId: 'chen', taskId: 't-chen' })
    expect(nodeOf(second, 'seq')?.status).toBe('approved')
    expect(second.status).toBe('approved')
  })
})

describe('reduceWorkflowAction — transfer / comment / cancel with tasks', () => {
  const pendingLin = (): WorkflowInstance =>
    instance({
      cursor: { nodeKey: 'mgr' },
      starter: ada,
      steps: [
        { key: 'start', kind: 'start', status: 'approved', actor: ada },
        { key: 'mgr', kind: 'approve', status: 'active', actors: [lin] }
      ],
      tasks: [task({ id: 't-lin', nodeKey: 'mgr', assignee: lin })]
    })

  it('transfer changes assignee and does not advance', () => {
    const next = act(pendingLin(), 'transfer', {
      actorId: 'lin',
      taskId: 't-lin',
      assignee: wu
    })
    expect(next.cursor).toEqual({ nodeKey: 'mgr' })
    expect(nodeOf(next, 'mgr')?.status).toBe('active')
    expect(tasksOf(next, 'mgr')[0]?.assignee.id).toBe('wu')
    expect(tasksOf(next, 'mgr')[0]?.origin).toBe('transfer')
  })

  it('comment does not change task status', () => {
    const next = act(pendingLin(), 'comment', { actorId: 'lin', comment: 'fyi' })
    expect(tasksOf(next, 'mgr')[0]?.status).toBe('pending')
    expect(nodeOf(next, 'mgr')?.status).toBe('active')
  })

  it('cancel from the starter cancels open tasks', () => {
    const next = act(pendingLin(), 'cancel', { actorId: 'ada' })
    expect(next.status).toBe('canceled')
    expect(tasksOf(next, 'mgr')[0]?.status).toBe('canceled')
  })
})

describe('reduceWorkflowAction — addsign insert', () => {
  const countersign = (): WorkflowInstance =>
    instance({
      cursor: { nodeKey: 'cs' },
      steps: [
        { key: 'start', kind: 'start', status: 'approved' },
        {
          key: 'cs',
          kind: 'approve',
          status: 'active',
          signMode: 'countersign',
          actors: [lin, chen, wu]
        },
        { key: 'end', kind: 'approve', status: 'pending' }
      ],
      tasks: [
        task({ id: 't-lin', nodeKey: 'cs', assignee: lin }),
        task({ id: 't-chen', nodeKey: 'cs', assignee: chen }),
        task({ id: 't-wu', nodeKey: 'cs', assignee: wu })
      ]
    })

  it('before-addsign blocks only the operator and restores that task', () => {
    const added = act(countersign(), 'addsign', {
      actorId: 'lin',
      taskId: 't-lin',
      position: 'before',
      assignees: [expert],
      tempNodeKey: 'n-star'
    })
    expect(added.steps.map((step) => step.key)).toEqual(['start', 'n-star', 'cs', 'end'])
    expect(tasksOf(added, 'cs').find((item) => item.id === 't-lin')?.status).toBe('blocked')
    expect(tasksOf(added, 'cs').find((item) => item.id === 't-chen')?.status).toBe('pending')
    expect(tasksOf(added, 'n-star')[0]?.assignee.id).toBe('expert')
    expect(nodeOf(added, 'n-star')?.origin).toMatchObject({
      type: 'addsign',
      position: 'before',
      fromTaskId: 't-lin'
    })

    const restored = act(added, 'approve', { actorId: 'expert', nodeKey: 'n-star' })
    expect(tasksOf(restored, 'cs').find((item) => item.id === 't-lin')?.status).toBe('pending')
    expect(restored.cursor).toEqual({ nodeKey: 'cs' })
    expect(nodeOf(restored, 'cs')?.status).toBe('active')
  })

  it('after-addsign from a non-last countersigner parks the intent', () => {
    const added = act(countersign(), 'addsign', {
      actorId: 'lin',
      taskId: 't-lin',
      position: 'after',
      assignees: [expert],
      tempNodeKey: 'n-after'
    })
    expect(tasksOf(added, 'cs').find((item) => item.id === 't-lin')?.status).toBe('approved')
    expect(nodeOf(added, 'cs')?.pendingAfterAddsign?.assignees[0]?.id).toBe('expert')
    expect(added.steps.map((step) => step.key)).toEqual(['start', 'cs', 'end'])

    const two = act(added, 'approve', { actorId: 'chen', taskId: 't-chen' })
    const last = act(two, 'approve', { actorId: 'wu', taskId: 't-wu' })
    expect(last.steps.map((step) => step.key)).toEqual(['start', 'cs', 'n-after', 'end'])
    expect(last.cursor).toEqual({ nodeKey: 'n-after' })
  })

  it('after-addsign from the last countersigner inserts immediately', () => {
    const src = countersign()
    const one = act(src, 'approve', { actorId: 'lin', taskId: 't-lin' })
    const two = act(one, 'approve', { actorId: 'chen', taskId: 't-chen' })
    expect(isWorkflowAddsignAfterAllowed(nodeOf(two, 'cs')!, two.tasks, 't-wu')).toBe(true)
    const added = act(two, 'addsign', {
      actorId: 'wu',
      taskId: 't-wu',
      position: 'after',
      assignees: [expert],
      tempNodeKey: 'n-last'
    })
    expect(added.steps.map((step) => step.key)).toEqual(['start', 'cs', 'n-last', 'end'])
    expect(nodeOf(added, 'cs')?.status).toBe('approved')
  })

  it('rejects after-addsign on orsign with two people', () => {
    const src = instance({
      cursor: { nodeKey: 'or' },
      steps: [
        {
          key: 'or',
          kind: 'approve',
          status: 'active',
          signMode: 'orsign',
          actors: [lin, chen]
        }
      ],
      tasks: [
        task({ id: 't-lin', nodeKey: 'or', assignee: lin }),
        task({ id: 't-chen', nodeKey: 'or', assignee: chen })
      ]
    })
    expect(isWorkflowAddsignAfterAllowed(src.steps[0]!, src.tasks, 't-lin')).toBe(false)
    expect(
      act(src, 'addsign', {
        actorId: 'lin',
        taskId: 't-lin',
        position: 'after',
        assignees: [expert]
      })
    ).toBe(src)
  })

  it('rejects addsign when the assignee is the operator', () => {
    const src = countersign()
    expect(act(src, 'addsign', { actorId: 'lin', taskId: 't-lin', assignees: [lin] })).toBe(src)
  })
})

describe('reduceWorkflowAction — return path', () => {
  const chain = (): WorkflowInstance =>
    instance({
      cursor: { nodeKey: 'c' },
      starter: ada,
      steps: [
        { key: 'start', kind: 'start', status: 'approved', actor: ada },
        { key: 'a', kind: 'approve', status: 'approved', actors: [lin] },
        { key: 'b', kind: 'approve', status: 'approved', actors: [chen] },
        { key: 'c', kind: 'approve', status: 'active', actors: [wu] }
      ],
      tasks: [
        task({ id: 't-lin', nodeKey: 'a', assignee: lin, status: 'approved' }),
        task({ id: 't-chen', nodeKey: 'b', assignee: chen, status: 'approved' }),
        task({ id: 't-wu', nodeKey: 'c', assignee: wu, status: 'pending' })
      ]
    })

  it('lists start plus approved approve nodes as return candidates', () => {
    const keys = getWorkflowReturnCandidates(chain()).map((step) => step.key)
    expect(keys).toEqual(['start', 'a', 'b'])
    expect(listWorkflowReturnTargets(chain().steps, 'c').map((target) => target.key)).toEqual([
      'start',
      'a',
      'b'
    ])
  })

  it('returns the same instance for targets that are not return candidates', () => {
    const src = (): WorkflowInstance =>
      instance({
        cursor: { nodeKey: 'c' },
        starter: ada,
        steps: [
          { key: 'start', kind: 'start', status: 'approved', actor: ada },
          { key: 'cc', kind: 'cc', status: 'approved' },
          {
            key: 'cond',
            kind: 'condition',
            status: 'approved',
            children: [{ key: 'b', kind: 'approve', status: 'approved', actors: [lin] }]
          },
          { key: 'temp', kind: 'approve', status: 'pending', temporary: true, actors: [expert] },
          { key: 'pending', kind: 'approve', status: 'pending', actors: [chen] },
          { key: 'c', kind: 'approve', status: 'active', actors: [wu] },
          { key: 'after', kind: 'approve', status: 'approved', actors: [lin] }
        ],
        tasks: [
          task({ id: 't-lin', nodeKey: 'b', assignee: lin, status: 'approved' }),
          task({ id: 't-wu', nodeKey: 'c', assignee: wu, status: 'pending' }),
          task({ id: 't-after', nodeKey: 'after', assignee: lin, status: 'approved' })
        ]
      })
    expect(getWorkflowReturnCandidates(src()).map((step) => step.key)).toEqual(['start', 'b'])
    for (const targetNodeKey of ['cc', 'cond', 'temp', 'pending', 'after', 'missing']) {
      for (const resume of ['direct', 'resequence'] as const) {
        const inst = src()
        expect(
          act(inst, 'return', {
            actorId: 'wu',
            taskId: 't-wu',
            targetNodeKey,
            resume,
            comment: 'back'
          })
        ).toBe(inst)
      }
    }
  })

  it('resequence rebuilds pending tasks from the target through the returner', () => {
    const next = act(chain(), 'return', {
      actorId: 'wu',
      taskId: 't-wu',
      targetNodeKey: 'a',
      resume: 'resequence',
      comment: 'please redo'
    })
    expect(next.cursor).toEqual({ nodeKey: 'a' })
    expect(nodeOf(next, 'a')?.status).toBe('active')
    expect(nodeOf(next, 'b')?.status).toBe('pending')
    expect(nodeOf(next, 'c')?.status).toBe('pending')
    expect(tasksOf(next, 'a')[0]?.status).toBe('active')
    expect(tasksOf(next, 'b')[0]?.status).toBe('pending')
    expect(next.resumeToNodeKey).toBeUndefined()

    const afterA = act(next, 'approve', { actorId: 'lin', nodeKey: 'a' })
    expect(afterA.cursor).toEqual({ nodeKey: 'b' })
    const afterB = act(afterA, 'approve', { actorId: 'chen', nodeKey: 'b' })
    expect(afterB.cursor).toEqual({ nodeKey: 'c' })
  })

  it('direct return skips intermediates and jumps back to the returner', () => {
    const next = act(chain(), 'return', {
      actorId: 'wu',
      taskId: 't-wu',
      targetNodeKey: 'a',
      resume: 'direct',
      comment: 'back'
    })
    expect(next.cursor).toEqual({ nodeKey: 'a' })
    expect(next.resumeToNodeKey).toBe('c')
    expect(nodeOf(next, 'b')?.status).toBe('approved')
    expect(tasksOf(next, 'b')[0]?.status).toBe('approved')
    expect(tasksOf(next, 'c')[0]?.status).toBe('pending')

    const afterA = act(next, 'approve', { actorId: 'lin', nodeKey: 'a' })
    expect(afterA.cursor).toEqual({ nodeKey: 'c' })
    expect(nodeOf(afterA, 'b')?.status).toBe('approved')
    expect(afterA.resumeToNodeKey).toBeUndefined()
  })

  it('request_changes is return to start with direct resume', () => {
    const next = act(chain(), 'request_changes', {
      actorId: 'wu',
      taskId: 't-wu',
      comment: 'edit amount'
    })
    expect(next.cursor).toEqual({ nodeKey: 'start' })
    expect(next.resumeToNodeKey).toBe('c')
    expect(next.history?.at(-1)?.action).toBe('request_changes')
    const resubmitted = act(next, 'approve', { actorId: 'ada', nodeKey: 'start' })
    expect(resubmitted.cursor).toEqual({ nodeKey: 'c' })
  })
})

describe('workflowActorProgress prefers tasks', () => {
  it('counts tasks for a node and falls back to actors when tasks are omitted', () => {
    const step: WorkflowTimelineStep = {
      key: 'cs',
      actors: [
        { id: 'lin', name: 'Lin', status: 'approved' },
        { id: 'chen', name: 'Chen', status: 'pending' }
      ]
    }
    expect(workflowActorProgress(step)).toEqual({ approved: 1, total: 2 })
    expect(
      workflowActorProgress(step, [
        task({ id: 't-lin', nodeKey: 'cs', assignee: lin, status: 'approved' }),
        task({ id: 't-chen', nodeKey: 'cs', assignee: chen, status: 'pending' }),
        task({ id: 't-wu', nodeKey: 'cs', assignee: wu, status: 'pending' })
      ])
    ).toEqual({ approved: 1, total: 3 })
    expect(
      workflowActorProgress({
        ...step,
        tasks: [
          task({ id: 't-lin', nodeKey: 'cs', assignee: lin, status: 'approved' }),
          task({ id: 't-chen', nodeKey: 'cs', assignee: chen, status: 'approved' })
        ]
      })
    ).toEqual({ approved: 2, total: 2 })
  })
})

describe('reduceWorkflowAction — purity and no-ops', () => {
  it('does not mutate the input instance', () => {
    const src = instance({
      cursor: { nodeKey: 'mgr' },
      steps: [{ key: 'mgr', kind: 'approve', status: 'active', actor: lin }]
    })
    const snapshot = JSON.stringify(src)
    act(src, 'approve', { actorId: 'lin' })
    expect(JSON.stringify(src)).toBe(snapshot)
  })

  it('isolates nested form values after a successful action', () => {
    const src = instance({
      cursor: { nodeKey: 'mgr' },
      steps: [{ key: 'mgr', kind: 'approve', status: 'active', actor: lin }],
      formValues: { details: { amount: 100 } }
    })
    const next = act(src, 'comment', { actorId: 'lin', comment: 'note' })
    expect(next).not.toBe(src)
    expect(next.history?.at(-1)).toMatchObject({ action: 'comment', comment: 'note' })

    const details = next.formValues?.details as { amount: number }
    details.amount = 999
    expect(next.formValues?.details).toEqual({ amount: 999 })
    expect(src.formValues?.details).toEqual({ amount: 100 })
  })

  it('returns the same reference for illegal actions', () => {
    const src = instance({
      cursor: { nodeKey: 'mgr' },
      steps: [{ key: 'mgr', kind: 'approve', status: 'active', actor: lin }]
    })
    expect(act(src, 'transfer', { actorId: 'lin' })).toBe(src)
    expect(act(src, 'addsign', { actorId: 'lin', assignees: [] })).toBe(src)
    expect(act(src, 'return', { actorId: 'lin', targetNodeKey: 'missing' })).toBe(src)
  })

  it('does not run approve/reject after the instance is terminal', () => {
    const src = instance({
      status: 'rejected',
      cursor: { nodeKey: 'mgr' },
      steps: [{ key: 'mgr', kind: 'approve', status: 'rejected' }]
    })
    expect(act(src, 'approve', { actorId: 'lin' })).toBe(src)
    expect(act(src, 'comment', { actorId: 'ada', comment: 'closed' })).toBe(src)
  })
})

describe('reduceWorkflowAction — unified admission (R14)', () => {
  const countersignBase = (): WorkflowInstance =>
    instance({
      cursor: { nodeKey: 'current' },
      steps: [
        { key: 'start', kind: 'start', status: 'approved', actor: ada },
        {
          key: 'current',
          kind: 'approve',
          status: 'active',
          signMode: 'countersign',
          actors: [lin, chen]
        },
        { key: 'future', kind: 'approve', status: 'pending', actors: [wu] },
        { key: 'end', kind: 'end', status: 'pending' }
      ],
      tasks: [
        task({ id: 't-lin', nodeKey: 'current', assignee: lin }),
        task({ id: 't-chen', nodeKey: 'current', assignee: chen }),
        task({ id: 't-wu', nodeKey: 'future', assignee: wu })
      ]
    })

  it('refuses foreign or unknown taskIds on every task action', () => {
    const src = countersignBase()
    for (const action of ['approve', 'reject', 'transfer', 'addsign', 'return'] as const) {
      for (const taskId of ['t-chen', 'missing']) {
        const next = act(src, action, {
          actorId: 'lin',
          taskId,
          comment: 'reason',
          assignee: wu,
          assignees: [wu],
          targetNodeKey: 'start'
        })
        expect(next).toBe(src)
      }
    }
  })

  it('refuses actions on pending future or completed nodes', () => {
    const src = countersignBase()
    expect(act(src, 'approve', { actorId: 'wu', nodeKey: 'future', taskId: 't-wu' })).toBe(src)
    expect(act(src, 'approve', { actorId: 'ada', nodeKey: 'start' })).toBe(src)
  })

  it('lets a transferred-in task act while the operator task is blocked', () => {
    const src = countersignBase()
    const added = act(src, 'addsign', {
      actorId: 'lin',
      taskId: 't-lin',
      position: 'before',
      assignees: [expert],
      tempNodeKey: 'temp'
    })
    const moved = act(added, 'transfer', {
      actorId: 'chen',
      taskId: 't-chen',
      nodeKey: 'current',
      assignee: lin
    })
    expect(moved.cursor).toEqual({ nodeKey: 'temp' })
    const approved = act(moved, 'approve', { actorId: 'lin', nodeKey: 'current' })
    expect(tasksOf(approved, 'current').find((item) => item.id === 't-chen')?.status).toBe(
      'approved'
    )
    expect(approved.cursor).toEqual({ nodeKey: 'temp' })
    // The still-blocked task cannot be booked explicitly either.
    expect(
      act(moved, 'return', {
        actorId: 'lin',
        taskId: 't-lin',
        nodeKey: 'current',
        targetNodeKey: 'start',
        comment: 'x'
      })
    ).toBe(moved)
  })
})

describe('reduceWorkflowAction — auto advance (R14)', () => {
  it('runs long cc and auto_pass chains to the end', () => {
    for (const kind of ['cc', 'auto'] as const) {
      const steps: WorkflowTimelineStep[] = [
        { key: 'first', kind: 'approve', status: 'active', actor: ada },
        ...Array.from({ length: 40 }, (_, index): WorkflowTimelineStep => {
          const key = `n${index}`
          return kind === 'cc'
            ? { key, kind: 'cc', status: 'pending' }
            : { key, kind: 'approve', status: 'pending', advanced: { autoDecide: 'auto_pass' } }
        }),
        { key: 'end', kind: 'end', status: 'pending' }
      ]
      const next = act(instance({ cursor: { nodeKey: 'first' }, steps }), 'approve', {
        actorId: 'ada'
      })
      expect(next.status).toBe('approved')
      expect(next.cursor).toEqual({ nodeKey: 'end' })
      expect(next.steps.every((step) => step.status !== 'pending')).toBe(true)
    }
  })
})

describe('reduceWorkflowAction — return lifecycle (R14)', () => {
  const chain = (): WorkflowInstance =>
    instance({
      cursor: { nodeKey: 'c' },
      starter: ada,
      steps: [
        { key: 'start', kind: 'start', status: 'approved', actor: ada },
        { key: 'a', kind: 'approve', status: 'approved', actors: [lin] },
        { key: 'b', kind: 'approve', status: 'approved', actors: [chen] },
        { key: 'c', kind: 'approve', status: 'active', actors: [wu] }
      ],
      tasks: [
        task({ id: 't-lin', nodeKey: 'a', assignee: lin, status: 'approved' }),
        task({ id: 't-chen', nodeKey: 'b', assignee: chen, status: 'approved' }),
        task({ id: 't-wu', nodeKey: 'c', assignee: wu })
      ]
    })

  it('suspends the direct returner and resumes it after the target', () => {
    const returned = act(chain(), 'return', {
      actorId: 'wu',
      taskId: 't-wu',
      targetNodeKey: 'a',
      resume: 'direct',
      comment: 'back'
    })
    expect(returned.cursor).toEqual({ nodeKey: 'a' })
    expect(nodeOf(returned, 'c')?.status).toBe('pending')
    // Candidates share the reducer predicate: only nodes before the current one.
    expect(getWorkflowReturnCandidates(returned).map((step) => step.key)).toEqual(['start'])
    // Explicit actions on the suspended returner are refused.
    expect(act(returned, 'approve', { actorId: 'wu', nodeKey: 'c', taskId: 't-wu' })).toBe(returned)
    const resumed = act(returned, 'approve', { actorId: 'lin', nodeKey: 'a', taskId: 't-lin' })
    expect(resumed.cursor).toEqual({ nodeKey: 'c' })
    expect(nodeOf(resumed, 'c')?.status).toBe('active')
  })

  it('re-reviewed temp follows the current resume instead of restoring a decided origin', () => {
    let inst = instance({
      cursor: { nodeKey: 'original' },
      steps: [
        { key: 'start', kind: 'start', status: 'approved', actor: ada },
        { key: 'original', kind: 'approve', status: 'active', actor: lin },
        { key: 'later', kind: 'approve', status: 'pending', actor: chen },
        { key: 'end', kind: 'end', status: 'pending' }
      ],
      tasks: [task({ id: 't-lin', nodeKey: 'original', assignee: lin })]
    })
    inst = act(inst, 'addsign', {
      actorId: 'lin',
      position: 'before',
      assignees: [expert],
      tempNodeKey: 'temp'
    })
    inst = act(inst, 'approve', { actorId: 'expert', nodeKey: 'temp' })
    inst = act(inst, 'approve', { actorId: 'lin', nodeKey: 'original' })
    inst = act(inst, 'return', {
      actorId: 'chen',
      nodeKey: 'later',
      targetNodeKey: 'temp',
      resume: 'direct',
      comment: 'redo temp'
    })
    inst = act(inst, 'approve', { actorId: 'expert', nodeKey: 'temp' })
    expect(inst.cursor).toEqual({ nodeKey: 'later' })
    expect(nodeOf(inst, 'original')?.status).toBe('approved')
    expect(inst.steps.filter((step) => step.status === 'active').map((step) => step.key)).toEqual([
      'later'
    ])
  })
})

describe('reduceWorkflowAction — sign modes with before-addsign (R14)', () => {
  const base = (mode: 'sequential' | 'countersign' | 'orsign'): WorkflowInstance =>
    instance({
      cursor: { nodeKey: 'current' },
      steps: [
        {
          key: 'current',
          kind: 'approve',
          status: 'active',
          signMode: mode,
          actors: [lin, chen]
        },
        { key: 'future', kind: 'approve', status: 'pending', actor: wu }
      ],
      tasks: [
        task({
          id: 't-lin',
          nodeKey: 'current',
          assignee: lin,
          status: mode === 'sequential' ? 'active' : 'pending'
        }),
        task({ id: 't-chen', nodeKey: 'current', assignee: chen })
      ]
    })

  const addBefore = (src: WorkflowInstance): WorkflowInstance =>
    act(src, 'addsign', {
      actorId: 'lin',
      taskId: 't-lin',
      position: 'before',
      assignees: [expert],
      tempNodeKey: 'temp'
    })

  it('sequential peers cannot skip a blocked predecessor', () => {
    const added = addBefore(base('sequential'))
    expect(act(added, 'approve', { actorId: 'chen', taskId: 't-chen', nodeKey: 'current' })).toBe(
      added
    )
  })

  it('countersign peers book their own task but the node waits for the blocked one', () => {
    const added = addBefore(base('countersign'))
    const peer = act(added, 'approve', { actorId: 'chen', taskId: 't-chen', nodeKey: 'current' })
    expect(tasksOf(peer, 'current').find((item) => item.id === 't-chen')?.status).toBe('approved')
    expect(nodeOf(peer, 'current')?.status).toBe('active')
    expect(nodeOf(peer, 'future')?.status).toBe('pending')
    expect(peer.cursor).toEqual({ nodeKey: 'temp' })
    const restored = act(peer, 'approve', { actorId: 'expert', nodeKey: 'temp' })
    expect(restored.cursor).toEqual({ nodeKey: 'current' })
    expect(nodeOf(restored, 'future')?.status).toBe('pending')
  })

  it('orsign peer completes the node and cancels the stale blocked temp', () => {
    const added = addBefore(base('orsign'))
    const peer = act(added, 'approve', { actorId: 'chen', taskId: 't-chen', nodeKey: 'current' })
    expect(nodeOf(peer, 'current')?.status).toBe('approved')
    expect(nodeOf(peer, 'future')?.status).toBe('active')
    expect(nodeOf(peer, 'temp')?.status).toBe('canceled')
    expect(tasksOf(peer, 'current').find((item) => item.id === 't-lin')?.status).toBe('canceled')
    // A late expert approval cannot resurrect the completed node.
    expect(act(peer, 'approve', { actorId: 'expert', nodeKey: 'temp' })).toBe(peer)
  })
})

describe('reduceWorkflowAction — addsign and stale direct-return cleanup (T27)', () => {
  it('keeps after-addsign pending while the only remaining task is blocked', () => {
    let inst = instance({
      cursor: { nodeKey: 'current' },
      steps: [
        {
          key: 'current',
          kind: 'approve',
          status: 'active',
          signMode: 'countersign',
          actors: [lin, chen, wu]
        },
        { key: 'future', kind: 'approve', status: 'pending', actor: ada }
      ],
      tasks: [
        task({ id: 't-lin', nodeKey: 'current', assignee: lin }),
        task({ id: 't-chen', nodeKey: 'current', assignee: chen }),
        task({ id: 't-wu', nodeKey: 'current', assignee: wu })
      ]
    })
    inst = act(inst, 'addsign', {
      actorId: 'lin',
      taskId: 't-lin',
      position: 'before',
      assignees: [expert],
      tempNodeKey: 'before'
    })
    inst = act(inst, 'approve', { actorId: 'chen', taskId: 't-chen', nodeKey: 'current' })
    inst = act(inst, 'addsign', {
      actorId: 'wu',
      taskId: 't-wu',
      nodeKey: 'current',
      position: 'after',
      assignees: [ada],
      tempNodeKey: 'after'
    })

    expect(nodeOf(inst, 'current')?.status).toBe('active')
    expect(nodeOf(inst, 'current')?.pendingAfterAddsign?.assignees[0]?.id).toBe('ada')
    expect(nodeOf(inst, 'after')).toBeUndefined()
    expect(inst.cursor).toEqual({ nodeKey: 'before' })

    inst = act(inst, 'approve', { actorId: 'expert', nodeKey: 'before' })
    inst = act(inst, 'approve', { actorId: 'lin', taskId: 't-lin', nodeKey: 'current' })
    expect(nodeOf(inst, 'after')?.status).toBe('active')
    expect(inst.cursor).toEqual({ nodeKey: 'after' })
  })

  it('cancels every nested before-addsign derived from a completed or-sign node', () => {
    let inst = instance({
      cursor: { nodeKey: 'current' },
      steps: [
        {
          key: 'current',
          kind: 'approve',
          status: 'active',
          signMode: 'orsign',
          actors: [lin, chen]
        },
        { key: 'future', kind: 'approve', status: 'pending', actor: ada }
      ],
      tasks: [
        task({ id: 't-lin', nodeKey: 'current', assignee: lin }),
        task({ id: 't-chen', nodeKey: 'current', assignee: chen })
      ]
    })
    inst = act(inst, 'addsign', {
      actorId: 'lin',
      taskId: 't-lin',
      position: 'before',
      assignees: [expert, ada],
      signMode: 'countersign',
      tempNodeKey: 'outer'
    })
    inst = act(inst, 'approve', {
      actorId: 'expert',
      taskId: tasksOf(inst, 'outer').find((item) => item.assignee.id === 'expert')?.id,
      nodeKey: 'outer'
    })
    inst = act(inst, 'addsign', {
      actorId: 'ada',
      taskId: tasksOf(inst, 'outer').find((item) => item.assignee.id === 'ada')?.id,
      nodeKey: 'outer',
      position: 'before',
      assignees: [wu],
      tempNodeKey: 'inner'
    })
    inst = act(inst, 'approve', { actorId: 'chen', taskId: 't-chen', nodeKey: 'current' })

    expect(nodeOf(inst, 'outer')?.status).toBe('canceled')
    expect(nodeOf(inst, 'inner')?.status).toBe('canceled')
    expect(tasksOf(inst, 'outer').find((item) => item.assignee.id === 'expert')?.status).toBe(
      'approved'
    )
    expect(tasksOf(inst, 'outer').find((item) => item.assignee.id === 'ada')?.status).toBe(
      'canceled'
    )
    expect(tasksOf(inst, 'inner').map((item) => item.status)).toEqual(['canceled'])
    expect(nodeOf(inst, 'outer')?.actors?.[0]?.status).toBe('approved')
    expect(nodeOf(inst, 'outer')?.actors?.[1]?.status).toBe('canceled')
    expect(nodeOf(inst, 'inner')?.actors?.[0]?.status).toBe('canceled')
    expect(inst.cursor).toEqual({ nodeKey: 'future' })
  })

  const returnedFromBeforeAddsign = (
    futureKind: 'approve' | 'end' = 'approve'
  ): WorkflowInstance => {
    let inst = instance({
      cursor: { nodeKey: 'gate' },
      steps: [
        { key: 'start', kind: 'start', status: 'approved', actor: ada },
        {
          key: 'target',
          kind: 'approve',
          status: 'approved',
          signMode: 'countersign',
          actors: [wu, ada]
        },
        {
          key: 'gate',
          kind: 'approve',
          status: 'active',
          signMode: 'orsign',
          actors: [lin, chen]
        },
        { key: 'future', kind: futureKind, status: 'pending', actor: ada }
      ],
      tasks: [
        task({ id: 't-target', nodeKey: 'target', assignee: wu, status: 'approved' }),
        task({ id: 't-target-ada', nodeKey: 'target', assignee: ada, status: 'approved' }),
        task({ id: 't-lin', nodeKey: 'gate', assignee: lin }),
        task({ id: 't-chen', nodeKey: 'gate', assignee: chen })
      ]
    })
    inst = act(inst, 'addsign', {
      actorId: 'lin',
      taskId: 't-lin',
      position: 'before',
      assignees: [expert],
      tempNodeKey: 'returner'
    })
    return act(inst, 'return', {
      actorId: 'expert',
      taskId: tasksOf(inst, 'returner')[0]?.id,
      nodeKey: 'returner',
      targetNodeKey: 'target',
      resume: 'direct',
      comment: 'back'
    })
  }

  const addTargetWaits = (src: WorkflowInstance): WorkflowInstance => {
    const first = act(src, 'addsign', {
      actorId: 'wu',
      taskId: 't-target',
      nodeKey: 'target',
      position: 'before',
      assignees: [expert],
      tempNodeKey: 'target-wait-1'
    })
    return act(first, 'addsign', {
      actorId: 'ada',
      taskId: 't-target-ada',
      nodeKey: 'target',
      position: 'before',
      assignees: [lin],
      tempNodeKey: 'target-wait-2'
    })
  }

  const approveGate = (src: WorkflowInstance): WorkflowInstance =>
    act(src, 'approve', { actorId: 'chen', taskId: 't-chen', nodeKey: 'gate' })

  it('parks on an actionable return target when the return point is canceled', () => {
    const returned = returnedFromBeforeAddsign('end')
    expect(returned.cursor).toEqual({ nodeKey: 'target' })
    const next = approveGate(returned)

    expect(nodeOf(next, 'returner')?.status).toBe('canceled')
    expect(next.resumeToNodeKey).toBeUndefined()
    expect(next.cursor).toEqual({ nodeKey: 'target' })
    expect(next.status).toBe('active')
    expect(nodeOf(next, 'future')?.status).toBe('pending')
    expect(tasksOf(next, 'future')).toEqual([])
  })

  it('keeps the cursor in the current return-target addsign waiting spot', () => {
    const returned = addTargetWaits(returnedFromBeforeAddsign())
    const next = approveGate(returned)

    expect(next.resumeToNodeKey).toBeUndefined()
    expect(next.cursor).toEqual({ nodeKey: 'target-wait-2' })
    expect(nodeOf(next, 'target')?.status).toBe('active')
    expect(tasksOf(next, 'target').map((item) => item.status)).toEqual(['blocked', 'blocked'])
    expect(nodeOf(next, 'future')?.status).toBe('pending')
    expect(tasksOf(next, 'future')).toEqual([])
  })

  it('uses the first return-target addsign waiting spot when the cursor is elsewhere', () => {
    const returned = addTargetWaits(returnedFromBeforeAddsign())
    returned.steps = [
      returned.steps[0]!,
      { key: 'completed-source', kind: 'approve', status: 'approved', actor: wu },
      {
        key: 'completed-after',
        kind: 'approve',
        status: 'active',
        temporary: true,
        origin: { type: 'addsign', position: 'after', fromNodeKey: 'completed-source' },
        actor: wu
      },
      ...returned.steps.slice(1)
    ]
    returned.tasks = [
      ...(returned.tasks ?? []),
      task({ id: 'completed-after-task', nodeKey: 'completed-after', assignee: wu })
    ]
    returned.cursor = { nodeKey: 'start' }
    const next = approveGate(returned)

    expect(next.resumeToNodeKey).toBeUndefined()
    expect(next.cursor).toEqual({ nodeKey: 'target-wait-1' })
    expect(nodeOf(next, 'future')?.status).toBe('pending')
    expect(tasksOf(next, 'future')).toEqual([])
  })

  it('advances normally when a canceled return point has no waiting return target', () => {
    let returned = returnedFromBeforeAddsign()
    returned = act(returned, 'addsign', {
      actorId: 'wu',
      taskId: 't-target',
      nodeKey: 'target',
      position: 'after',
      assignees: [expert],
      tempNodeKey: 'after-target'
    })
    returned = act(returned, 'approve', {
      actorId: 'ada',
      taskId: 't-target-ada',
      nodeKey: 'target'
    })
    expect(nodeOf(returned, 'target')?.status).toBe('approved')
    expect(nodeOf(returned, 'after-target')?.status).toBe('active')
    expect(returned.resumeToNodeKey).toBe('returner')
    const afterTasks = tasksOf(returned, 'after-target')
    const next = approveGate(returned)

    expect(next.resumeToNodeKey).toBeUndefined()
    expect(nodeOf(next, 'returner')?.status).toBe('canceled')
    expect(nodeOf(next, 'after-target')?.status).toBe('active')
    expect(tasksOf(next, 'after-target')).toEqual(afterTasks)
    expect(nodeOf(next, 'future')?.status).toBe('active')
    expect(next.cursor).toEqual({ nodeKey: 'future' })
    expect(next.status).toBe('active')
  })

  it('preserves normal direct resume when the return point is not a stale addsign', () => {
    let inst = instance({
      cursor: { nodeKey: 'returner' },
      steps: [
        { key: 'start', kind: 'start', status: 'approved', actor: ada },
        { key: 'target', kind: 'approve', status: 'approved', actor: wu },
        {
          key: 'gate',
          kind: 'approve',
          status: 'active',
          signMode: 'orsign',
          actors: [lin, chen]
        },
        { key: 'returner', kind: 'approve', status: 'active', actor: ada }
      ],
      tasks: [
        task({ id: 't-target', nodeKey: 'target', assignee: wu, status: 'approved' }),
        task({ id: 't-lin', nodeKey: 'gate', assignee: lin }),
        task({ id: 't-chen', nodeKey: 'gate', assignee: chen }),
        task({ id: 't-returner', nodeKey: 'returner', assignee: ada })
      ]
    })
    inst = act(inst, 'addsign', {
      actorId: 'lin',
      taskId: 't-lin',
      nodeKey: 'gate',
      position: 'before',
      assignees: [expert],
      tempNodeKey: 'stale'
    })
    inst.cursor = { nodeKey: 'returner' }
    inst = act(inst, 'return', {
      actorId: 'ada',
      taskId: 't-returner',
      nodeKey: 'returner',
      targetNodeKey: 'target',
      resume: 'direct',
      comment: 'back'
    })
    const next = approveGate(inst)

    expect(nodeOf(next, 'stale')?.status).toBe('canceled')
    expect(nodeOf(next, 'returner')?.status).toBe('active')
    expect(next.resumeToNodeKey).toBeUndefined()
    expect(next.cursor).toEqual({ nodeKey: 'returner' })
  })
})
