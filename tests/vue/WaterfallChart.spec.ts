import { render } from '@testing-library/vue'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import { WaterfallChart } from '@expcat/tigercat-vue/WaterfallChart'
import { SankeyChart } from '@expcat/tigercat-vue/SankeyChart'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import type { WaterfallChartProps } from '@expcat/tigercat-core'
import { expectNoA11yViolationsIsolated } from '../utils'

const props: WaterfallChartProps = {
  data: [
    { label: '期初', value: 120, kind: 'total' },
    { label: '新增', value: 40, kind: 'increase' }
  ],
  responsive: false,
  title: '收支'
}

describe('WaterfallChart', () => {
  it('names bars from layout labels in the DOM and SSR', async () => {
    const { container } = render(WaterfallChart, { props })
    const ssr = document.createElement('div')
    ssr.innerHTML = await renderToString(h(WaterfallChart, props))

    for (const root of [container, ssr]) {
      expect(root.querySelector('[data-waterfall-bar="total"]')).toHaveAccessibleName('期初')
      expect(root.querySelector('[data-waterfall-bar="increase"]')).toHaveAccessibleName('新增')
    }
    await expectNoA11yViolationsIsolated(container)
  })

  it('passes padding and desc to the canvas in the DOM and SSR', async () => {
    const desc = '期初与新增金额'
    const chartProps = { ...props, padding: 40, desc }
    const { container } = render(WaterfallChart, { props: chartProps })
    const ssr = document.createElement('div')
    ssr.innerHTML = await renderToString(h(WaterfallChart, chartProps))

    for (const root of [container, ssr]) {
      expect(root.querySelector('svg > g')).toHaveAttribute('transform', 'translate(40, 40)')
      expect(root.querySelector('[data-waterfall-bar="total"]')).toHaveAttribute('y', '50')
      expect(root.querySelector('svg > desc')).toHaveTextContent(desc)
    }
  })

  it('names an untitled waterfall from the zh-CN locale', () => {
    const { container } = render({
      render: () =>
        h(ConfigProvider, { locale: zhCN }, () => h(WaterfallChart, { ...props, title: undefined }))
    })
    expect(container.querySelector('svg')).toHaveAttribute('aria-label', '瀑布图')
  })

  it('uses component locale and label overrides for chart and export names', () => {
    const { container, getByRole } = render({
      render: () =>
        h(ConfigProvider, { locale: enUS }, () => [
          h(WaterfallChart, {
            ...props,
            title: undefined,
            locale: zhCN,
            labels: { waterfallChartAriaLabel: '销售瀑布图' }
          }),
          h(SankeyChart, {
            nodes: [],
            links: [],
            locale: zhCN,
            labels: { exportText: '下载流向图' }
          })
        ])
    })
    expect(getByRole('group', { name: '销售瀑布图' })).toBeInTheDocument()
    expect(getByRole('button', { name: '导出图表' })).toBeInTheDocument()
    expect(getByRole('group', { name: '图表' })).toBeInTheDocument()
    expect(getByRole('button', { name: '下载流向图' })).toBeInTheDocument()
    expect(container.querySelector('[locale], [labels]')).toBeNull()
  })

  it('computes finite waterfall extents for 400,000 bars in SSR', { timeout: 15_000 }, async () => {
    const count = 400_000
    const data: WaterfallChartProps['data'] = [{ label: 'start', value: -150, kind: 'total' }]
    for (let i = 0; i < count - 2; i++) data.push({ label: `seg-${i}`, value: 0, kind: 'increase' })
    data.push({ label: 'end', value: 240, kind: 'total' })

    const app = createSSRApp({
      render: () => h(WaterfallChart, { data, responsive: false, width: 480, height: 280 })
    })
    app.config.errorHandler = (error) => {
      throw error
    }
    app.config.warnHandler = () => undefined

    const html = await renderToString(app)
    const tags = html.match(/<rect[^>]*>/g) ?? []
    const yOf = (tag: string) => Number(/ y="([^"]+)"/.exec(tag)?.[1])
    const heightOf = (tag: string) => Number(/ height="([^"]+)"/.exec(tag)?.[1])

    expect(tags).toHaveLength(count)
    expect(html).not.toContain('NaN')
    expect(html).not.toContain('Infinity')
    expect(yOf(tags[0])).toBeCloseTo(142.76923, 4)
    expect(heightOf(tags[0])).toBeCloseTo(89.23077, 4)
    expect(yOf(tags[1])).toBe(232)
    expect(heightOf(tags[1])).toBe(1)
    expect(yOf(tags[count - 1])).toBe(0)
    expect(heightOf(tags[count - 1])).toBeCloseTo(142.76923, 4)
  })
})
