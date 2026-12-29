/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { h, nextTick, reactive } from 'vue'
import { render, screen, within } from '@testing-library/vue'
import { WorkflowViewer } from '@expcat/tigercat-vue/WorkflowViewer'
const viewerPerfCounts = vi.hoisted(() => ({ build: 0, layout: 0 }))
vi.mock('@expcat/tigercat-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@expcat/tigercat-core')>()
  return {
    ...actual,
    buildWorkflowViewerTree: (...args: Parameters<typeof actual.buildWorkflowViewerTree>) => {
      viewerPerfCounts.build += 1
      return actual.buildWorkflowViewerTree(...args)
    },
    layoutWorkflowViewer: (...args: Parameters<typeof actual.layoutWorkflowViewer>) => {
      viewerPerfCounts.layout += 1
      return actual.layoutWorkflowViewer(...args)
    }
  }
})
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import type { WorkflowTask, WorkflowTimelineStep } from '@expcat/tigercat-core'
import { expectNoA11yViolations } from '../utils'

const treeSteps: WorkflowTimelineStep[] = [
  {
    key: 'start',
    kind: 'start',
    title: 'Submit',
    status: 'approved',
    actor: { name: 'Ada' }
  },
  {
    key: 'manager',
    title: 'Manager',
    status: 'approved',
    signMode: 'countersign',
    actors: [
      { name: 'Lin', status: 'approved' },
      { name: 'Chen', status: 'pending' }
    ]
  },
  {
    key: 'cc',
    kind: 'cc',
    title: 'HR',
    status: 'canceled'
  },
  {
    key: 'cond',
    kind: 'condition',
    title: 'Amount',
    status: 'approved',
    children: [
      { key: 'yes', title: '<= 5000', status: 'approved' },
      { key: 'no', title: '> 5000', status: 'pending' }
    ]
  },
  {
    key: 'reject-hist',
    title: 'Prior reject',
    status: 'rejected',
    rollbackPoint: true,
    comment: 'Need receipts'
  },
  {
    key: 'director',
    title: 'Director',
    status: 'active',
    actor: { name: 'Wu' }
  },
  {
    key: 'finance',
    title: 'Finance',
    status: 'pending'
  }
]

describe('WorkflowViewer (Vue)', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(20, 20, 240, 32)
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders start, approval, CC, condition stub, and sign mode', () => {
    render(WorkflowViewer, { props: { steps: treeSteps } })

    expect(screen.getByText('Submit')).toBeInTheDocument()
    expect(screen.getByText('Start')).toBeInTheDocument()
    expect(screen.getByText('CC')).toBeInTheDocument()
    expect(screen.getByText('Condition')).toBeInTheDocument()
    expect(screen.getByText('Countersign')).toBeInTheDocument()
    expect(screen.getByText('<= 5000')).toBeInTheDocument()
    expect(screen.getByText('> 5000')).toBeInTheDocument()
    expect(screen.getByLabelText('Workflow')).toBeInTheDocument()
  })

  it('marks the active step and shows the rollback point', () => {
    render(WorkflowViewer, { props: { steps: treeSteps } })

    const active = screen.getByText('Director').closest('[aria-current="step"]')
    expect(active).toBeTruthy()
    expect(within(active as HTMLElement).getByText('Active')).toBeInTheDocument()
    expect(screen.getAllByText('Rollback point').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('Need receipts')).toBeInTheDocument()
  })

  it('lists countersign actors in the card with progress instead of sibling branches', () => {
    render(WorkflowViewer, { props: { steps: treeSteps } })

    const card = screen.getByText('Manager').parentElement?.parentElement
    expect(card).toBeTruthy()
    expect(within(card as HTMLElement).getByText('Lin')).toBeInTheDocument()
    expect(within(card as HTMLElement).getByText('Chen')).toBeInTheDocument()
    expect(within(card as HTMLElement).getByText('1/2 signed')).toBeInTheDocument()
    expect(screen.getByText('Lin').closest('[aria-current]')).toBeNull()
    expect(screen.getByText('<= 5000')).toBeInTheDocument()
    expect(screen.getByText('> 5000')).toBeInTheDocument()
  })

  it('renders a path legend for current, off-path, and rollback', () => {
    render(WorkflowViewer, { props: { steps: treeSteps } })

    const legend = screen.getByRole('group', { name: 'Path legend' })
    expect(legend).toHaveTextContent('Current path')
    expect(legend).toHaveTextContent('Untaken branch')
    expect(legend).toHaveTextContent('Rollback point')
  })

  it('labels a terminal CC step as notified without a sign-mode tag', () => {
    render(WorkflowViewer, { props: { steps: treeSteps } })

    const card = screen.getByText('HR').parentElement?.parentElement
    expect(card).toBeTruthy()
    expect(within(card as HTMLElement).getByText('CC sent')).toBeInTheDocument()
    expect(within(card as HTMLElement).queryByText('Countersign')).not.toBeInTheDocument()
    expect(within(card as HTMLElement).queryByText('Or-sign')).not.toBeInTheDocument()
  })

  it('uses ConfigProvider locale for kind, sign mode, and rollback copy', () => {
    render({
      render: () =>
        h(ConfigProvider, { locale: zhCN }, () => h(WorkflowViewer, { steps: treeSteps }))
    })

    expect(screen.getByText('发起')).toBeInTheDocument()
    expect(screen.getByText('抄送')).toBeInTheDocument()
    expect(screen.getByText('条件')).toBeInTheDocument()
    expect(screen.getByText('会签')).toBeInTheDocument()
    expect(screen.getAllByText('驳回回退点').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByLabelText('审批流程')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: '路径图例' })).toHaveTextContent('当前路径')
    expect(screen.getByRole('group', { name: '路径图例' })).toHaveTextContent('未走分支')
    expect(screen.getByText('已抄送')).toBeInTheDocument()
  })

  it('hides the rollback label when showRollbackPoint is false', () => {
    render(WorkflowViewer, { props: { steps: treeSteps, showRollbackPoint: false } })
    expect(screen.queryByText('Rollback point')).not.toBeInTheDocument()
    expect(screen.getByText('Prior reject')).toBeInTheDocument()
  })

  it('groups instance tasks once per render instead of scanning all tasks per card', async () => {
    let reads = 0
    const makeTrackedTask = (
      index: number,
      status: WorkflowTask['status'],
      origin?: WorkflowTask['origin']
    ): WorkflowTask => {
      const nodeKey = `node-${index}`
      const task: WorkflowTask = {
        id: `task-${index}`,
        get nodeKey() {
          reads += 1
          return nodeKey
        },
        assignee: { id: `actor-${index}`, name: `Actor ${index}` },
        status
      }
      if (origin) task.origin = origin
      return task
    }
    const fallbackTask: WorkflowTask = {
      id: 'mirror-0',
      nodeKey: 'node-0',
      assignee: { name: 'MirrorUser' },
      status: 'approved'
    }
    const steps: WorkflowTimelineStep[] = Array.from({ length: 50 }, (_, index) => ({
      key: `node-${index}`,
      title: `Node ${index}`,
      status: index === 49 ? 'active' : 'pending',
      signMode: 'countersign',
      ...(index === 0 ? { tasks: [fallbackTask] } : {})
    }))
    const tasks = steps.map((_, index) => makeTrackedTask(index, 'pending'))
    const { container, rerender } = render(WorkflowViewer, { props: { steps, tasks } })

    expect(reads).toBeLessThanOrEqual(tasks.length * 12)
    expect(
      within(container.querySelector('[data-workflow-node="node-0"]') as HTMLElement).getByText(
        '0/1 signed'
      )
    ).toBeInTheDocument()

    reads = 0
    const updatedTasks = [...tasks.slice(0, -1), makeTrackedTask(49, 'approved', 'return')]
    await rerender({
      steps,
      tasks: updatedTasks
    })
    const lastNode = container.querySelector('[data-workflow-node="node-49"]') as HTMLElement
    expect(reads).toBeLessThanOrEqual(tasks.length * 12)
    expect(within(lastNode).getByText('1/1 signed')).toBeInTheDocument()
    expect(within(lastNode).getByText('Approved')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Path legend' })).toHaveTextContent('Returned here')

    // Instance bucket empty for node-0: falls back to step.tasks (and never pulls node-1 tasks).
    reads = 0
    await rerender({
      steps,
      tasks: updatedTasks.filter((task) => task.id !== 'task-0')
    })
    const firstNode = container.querySelector('[data-workflow-node="node-0"]') as HTMLElement
    expect(within(firstNode).getByText('MirrorUser')).toBeInTheDocument()
    expect(within(firstNode).queryByText('Actor 0')).not.toBeInTheDocument()
    expect(within(firstNode).queryByText('Actor 1')).not.toBeInTheDocument()
  })

  it('reuses graph layout on shell class changes and recomputes on tree or reactive step changes', async () => {
    const reactiveSteps = reactive<WorkflowTimelineStep[]>([
      { key: 'start', kind: 'start', title: 'Submit', status: 'approved' },
      {
        key: 'group',
        title: 'Group',
        status: 'active',
        children: [{ key: 'child-0', title: 'Child 0', status: 'pending' }]
      }
    ])
    const props = reactive({
      steps: reactiveSteps,
      tasks: undefined as WorkflowTask[] | undefined,
      className: 'shell-a'
    })
    const { container } = render({
      render: () =>
        h(WorkflowViewer, {
          steps: props.steps,
          tasks: props.tasks,
          className: props.className,
          class: `${props.className}-attr`
        })
    })

    viewerPerfCounts.build = 0
    viewerPerfCounts.layout = 0
    props.className = 'shell-b'
    await nextTick()
    expect(container.firstElementChild).toHaveClass('shell-b', 'shell-b-attr')
    expect(viewerPerfCounts.build).toBe(0)
    expect(viewerPerfCounts.layout).toBe(0)

    viewerPerfCounts.build = 0
    viewerPerfCounts.layout = 0
    props.tasks = [
      {
        id: 't-0',
        nodeKey: 'child-0',
        assignee: { name: 'TaskUser' },
        status: 'approved'
      }
    ]
    await nextTick()
    expect(viewerPerfCounts.layout).toBe(1)
    expect(screen.getByText('TaskUser')).toBeInTheDocument()

    viewerPerfCounts.build = 0
    viewerPerfCounts.layout = 0
    const groupStep = props.steps[1]
    groupStep?.children?.push({
      key: 'child-1',
      title: 'Child 1',
      status: 'pending',
      loopTo: 'start'
    })
    await nextTick()
    expect(viewerPerfCounts.build).toBe(1)
    expect(viewerPerfCounts.layout).toBe(1)
    expect(container.querySelector('[data-workflow-node="child-1"]')).toBeTruthy()
    const loop = container.querySelector('[data-workflow-edge="loop"]')
    expect(loop).toHaveAttribute('data-workflow-loop-from', 'child-1')
    expect(loop).toHaveAttribute('data-workflow-loop-to', 'start')

    viewerPerfCounts.layout = 0
    const inserted = groupStep?.children?.find((step) => step.key === 'child-1')
    if (inserted) inserted.loopTo = 'child-0'
    await nextTick()
    expect(viewerPerfCounts.layout).toBe(1)
    expect(container.querySelector('[data-workflow-edge="loop"]')).toHaveAttribute(
      'data-workflow-loop-to',
      'child-0'
    )
  })

  it('renders per-actor task rows, add-sign tags, return-to, and off-path branch labels', () => {
    const steps: WorkflowTimelineStep[] = [
      { key: 'start', kind: 'start', title: 'Submit', status: 'approved' },
      {
        key: 'add',
        title: 'Expert',
        status: 'approved',
        temporary: true,
        origin: { type: 'addsign', position: 'before', fromNodeKey: 'cs' }
      },
      {
        key: 'cond',
        kind: 'condition',
        title: 'Amount',
        status: 'approved',
        children: [
          { key: 'low', title: 'Low', status: 'approved' },
          { key: 'high', title: 'High', status: 'pending' }
        ]
      },
      {
        key: 'cs',
        title: 'Finance',
        status: 'active',
        signMode: 'countersign',
        returnTarget: true
      }
    ]
    const tasks = [
      {
        id: 't1',
        nodeKey: 'cs',
        assignee: { id: 'a', name: 'Lin' },
        status: 'approved' as const,
        actedAt: '10:00',
        comment: 'ok-lin'
      },
      {
        id: 't2',
        nodeKey: 'cs',
        assignee: { id: 'b', name: 'Chen' },
        status: 'pending' as const
      },
      {
        id: 't3',
        nodeKey: 'cs',
        assignee: { id: 'c', name: 'Wu' },
        status: 'pending' as const
      }
    ]
    render(WorkflowViewer, { props: { steps, tasks } })

    const finance = screen.getByText('Finance').closest('[data-workflow-return-target="true"]')
    expect(finance).toBeTruthy()
    expect(within(finance as HTMLElement).getByText('Lin')).toBeInTheDocument()
    expect(within(finance as HTMLElement).getByText('10:00')).toBeInTheDocument()
    expect(within(finance as HTMLElement).getByText('ok-lin')).toBeInTheDocument()
    expect(within(finance as HTMLElement).getByText('1/3 signed')).toBeInTheDocument()
    expect(screen.getAllByText('Returned here').length).toBeGreaterThanOrEqual(1)

    const expert = screen.getByText('Expert').closest('[data-workflow-addsign="before"]')
    expect(expert).toBeTruthy()
    expect(within(expert as HTMLElement).getByText('Added approver')).toBeInTheDocument()
    expect(within(expert as HTMLElement).getByText('Before')).toBeInTheDocument()

    const high = screen.getByText('High').closest('[data-workflow-path="off"]')
    expect(high).toBeTruthy()
    expect(within(high as HTMLElement).getByText('Untaken branch')).toBeInTheDocument()
    const low = screen.getByText('Low').closest('[data-workflow-path="on"]')
    expect(low).toBeTruthy()
    expect(within(low as HTMLElement).getByText('Current path')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Path legend' })).toHaveTextContent('Returned here')
  })

  it('places condition branches on one row and draws a return loop', () => {
    const steps: WorkflowTimelineStep[] = [
      { key: 'start', kind: 'start', title: 'Submit', status: 'approved' },
      {
        key: 'cond',
        kind: 'condition',
        title: 'Amount',
        status: 'approved',
        children: [
          { key: 'low', title: 'Low', status: 'approved' },
          { key: 'high', title: 'High', status: 'pending' }
        ]
      },
      { key: 'end', kind: 'end', title: 'Done', status: 'pending', loopTo: 'start' }
    ]
    const { container } = render(WorkflowViewer, { props: { steps } })
    const low = container.querySelector<HTMLElement>('[data-workflow-node="low"]')
    const high = container.querySelector<HTMLElement>('[data-workflow-node="high"]')
    expect(low).toBeTruthy()
    expect(high).toBeTruthy()
    expect(low?.style.gridRow).toBe(high?.style.gridRow)
    expect(low?.style.gridColumn).not.toBe(high?.style.gridColumn)
    expect(container.querySelector('[data-workflow-edge="fork"]')).toBeTruthy()
    expect(container.querySelector('[data-workflow-edge="join"]')).toBeTruthy()
    const loop = container.querySelector('[data-workflow-edge="loop"]')
    expect(loop).toHaveAttribute('data-workflow-loop-from', 'end')
    expect(loop).toHaveAttribute('data-workflow-loop-to', 'start')
    expect(loop).toHaveAccessibleName('Returned here: Submit')
    expect(loop).toHaveClass('self-stretch')
    expect(loop).toHaveStyle({
      gridRow: '1 / 8',
      gridColumn: '1 / span 2',
      display: 'grid',
      gridTemplateRows: 'subgrid'
    })
    const arm = loop?.querySelector<HTMLElement>('[data-workflow-loop-piece="arm-start"]')
    const stem = loop?.querySelector<HTMLElement>('[data-workflow-loop-piece="stem-start"]')
    const stemEnd = loop?.querySelector<HTMLElement>('[data-workflow-loop-piece="stem-end"]')
    expect(arm).toBeTruthy()
    expect(arm?.style.alignSelf).toBe('center')
    expect(arm?.style.height).toBe('2px')
    expect(stem?.style.alignSelf).toBe('end')
    expect(stem?.style.height).toBe('50%')
    expect(stemEnd?.style.alignSelf).toBe('start')
    expect(container.querySelector('[data-workflow-edge="riser"]')).toBeTruthy()
    expect(container.querySelector('[data-workflow-edge="fork"] span')).toBeTruthy()
    expect(container.querySelector('[data-workflow-edge="join"] span')).toBeTruthy()
    expect(container.querySelector('[data-layout="graph"]')).toHaveStyle({
      gridTemplateColumns: 'repeat(2, minmax(12rem, 18rem))'
    })
    expect(container.querySelector('[data-layout="graph"]')).toHaveAttribute(
      'data-workflow-fork',
      'true'
    )
  })

  // `data-workflow-outgoing` paints the stem under a card, so a card is marked only
  // when a connector sits exactly in its (row, col, colSpan) grid cell. That is
  // not the same as "some edge starts at this node": loop edges sit at 0/0/0 and
  // never mark their source, while a connector leaving a sibling run can run
  // through a leaf's cell.
  const outgoingCases: Array<[string, WorkflowTimelineStep[], Record<string, string | undefined>]> =
    [
      [
        'a straight-chain leaf carries the connector to the next sibling',
        [
          {
            key: 'x',
            title: 'X',
            status: 'approved',
            children: [{ key: 'x2', title: 'X2', status: 'approved' }]
          },
          { key: 'y', title: 'Y', status: 'pending', loopTo: 'x' }
        ],
        // x2 owns no edge, but the x -> y connector runs in its cell. y only owns a
        // loop edge and stays unmarked.
        { x: 'true', x2: 'true' }
      ],
      [
        'fork, branch and loop-only cards',
        [
          { key: 'start', kind: 'start', title: 'Submit', status: 'approved' },
          {
            key: 'cond',
            kind: 'condition',
            title: 'Amount',
            status: 'approved',
            children: [
              { key: 'low', title: 'Low', status: 'approved' },
              { key: 'high', title: 'High', status: 'pending' }
            ]
          },
          { key: 'end', kind: 'end', title: 'Done', status: 'pending', loopTo: 'start' }
        ],
        { start: 'true', cond: 'true', low: 'true', high: 'true' }
      ],
      [
        'a riser spanning two columns does not mark a single-column leaf',
        [
          {
            key: 'f',
            title: 'F',
            status: 'approved',
            children: [
              {
                key: 'a',
                title: 'A',
                status: 'approved',
                children: [
                  { key: 'a1', title: 'A1', status: 'approved' },
                  { key: 'a2', title: 'A2', status: 'pending' }
                ]
              },
              { key: 'b', title: 'B', status: 'pending' }
            ]
          },
          { key: 'z', title: 'Z', status: 'pending' }
        ],
        // The riser leaving a spans columns 1-2 under a1 and a2, so neither leaf
        // is marked even though a connector row sits below them.
        { f: 'true', a: 'true', b: 'true' }
      ],
      [
        "a neighbour's single-column connector does not mark a side leaf",
        [
          {
            key: 'f',
            title: 'F',
            status: 'approved',
            children: [
              {
                key: 'p',
                title: 'P',
                status: 'approved',
                children: [
                  {
                    key: 'p1',
                    title: 'P1',
                    status: 'approved',
                    children: [{ key: 'p2', title: 'P2', status: 'approved' }]
                  }
                ]
              },
              {
                key: 'q',
                title: 'Q',
                status: 'approved',
                children: [
                  { key: 'q1', title: 'Q1', status: 'approved' },
                  { key: 'q2', title: 'Q2', status: 'pending' }
                ]
              }
            ]
          },
          { key: 'z', title: 'Z', status: 'pending' }
        ],
        // p1 -> p2 is the only one-column connector in the row of q1 and q2.
        { f: 'true', p: 'true', p1: 'true', p2: 'true', q: 'true' }
      ]
    ]

  it.each(outgoingCases)(
    'marks outgoing cards by their connector cell (%s)',
    (_name, steps, expected) => {
      const { container } = render(WorkflowViewer, { props: { steps } })
      const actual: Record<string, string | undefined> = {}
      for (const card of container.querySelectorAll('[data-workflow-node]')) {
        const key = card.getAttribute('data-workflow-node') ?? ''
        actual[key] = card.getAttribute('data-workflow-outgoing') ?? undefined
      }
      expect(actual).toEqual(expected)
    }
  )

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(WorkflowViewer, { props: { steps: treeSteps } })
      expect(screen.getByRole('region', { name: 'Workflow' })).toBeInTheDocument()
      await expectNoA11yViolations(container)
    })
  })

  describe('Edge Cases', () => {
    it('should handle empty or minimal props without errors', () => {
      const { container } = render(WorkflowViewer)
      expect(container.firstChild).toBeTruthy()
      expect(screen.getByLabelText('Workflow')).toBeInTheDocument()
    })
  })
})
