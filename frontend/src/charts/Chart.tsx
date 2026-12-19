import { BarChart, LineChart } from 'echarts/charts'
import { AriaComponent, GridComponent, LegendComponent, MarkLineComponent, MarkPointComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import ReactEChartsCore from 'echarts-for-react/lib/core'
import { useLayoutEffect, useRef, useState } from 'react'
import { useTheme } from '@/lib/theme'

echarts.use([BarChart, LineChart, GridComponent, TooltipComponent, LegendComponent, MarkLineComponent, MarkPointComponent, AriaComponent, CanvasRenderer])

/** Colours read from the CSS tokens (canvas cannot use var()). `role` follows the page's data-page. */
export interface ChartTokens {
  bg: string; ink: string; ink2: string; ink3: string; line: string; lineStrong: string
  role: string; neutral: string; ded1: string; ded2: string; good: string; warn: string; bad: string
  font: string
}

function readTokens(el: Element): ChartTokens {
  const cs = getComputedStyle(el)
  const v = (n: string) => cs.getPropertyValue(n).trim()
  return {
    bg: v('--bg'), ink: v('--ink'), ink2: v('--ink-2'), ink3: v('--ink-3'), line: v('--line'),
    lineStrong: v('--line-strong'), role: v('--role'), neutral: v('--neutral'),
    ded1: v('--ded1'), ded2: v('--ded2'), good: v('--good'), warn: v('--warn'), bad: v('--bad'),
    font: cs.fontFamily,
  }
}

/** One shared theme (design_system 11), registered as wani-light and wani-dark. */
function registerTheme(name: string, t: ChartTokens) {
  const axisLabel = { color: t.ink2, fontSize: 11.5, fontFamily: t.font }
  const axis = { axisLine: { show: false }, axisTick: { show: false }, axisLabel, splitLine: { show: false } }
  echarts.registerTheme(name, {
    color: [t.role, t.neutral],
    backgroundColor: 'transparent',
    textStyle: { fontFamily: t.font, color: t.ink2 },
    categoryAxis: { ...axis, axisLine: { show: true, lineStyle: { color: t.lineStrong } } },
    valueAxis: { ...axis, splitLine: { show: true, lineStyle: { color: t.line, type: 'solid' } } },
    tooltip: {
      backgroundColor: t.bg, borderColor: t.lineStrong, borderWidth: 1, padding: [8, 11],
      textStyle: { color: t.ink, fontSize: 12.5, fontFamily: t.font },
      extraCssText: 'border-radius:6px;box-shadow:0 8px 24px rgba(15,15,15,.16);min-width:150px;font-variant-numeric:tabular-nums;',
    },
    legend: { textStyle: { color: t.ink2, fontSize: 12.5 }, icon: 'roundRect', itemWidth: 10, itemHeight: 10 },
  })
}

export interface ChartTable { head: string[]; rows: (string | number)[][] }

interface Props {
  /** Builds the option from the colour tokens, so it re-themes with light and dark */
  build: (t: ChartTokens) => Record<string, unknown>
  /** Read out by screen readers */
  label: string
  /** The accessible alternative: same data as a table (design_system 11.3) */
  table: ChartTable
  height?: number
  onBarClick?: (name: string) => void
}

/** Chart plus its "View as table" toggle. Every chart gets one. */
export function Chart({ build, label, table, height = 260, onBarClick }: Props) {
  const { resolved } = useTheme()
  const host = useRef<HTMLDivElement>(null)
  const [tokens, setTokens] = useState<ChartTokens | null>(null)
  const [asTable, setAsTable] = useState(false)

  // Layout effect: the theme attribute is already set, so the CSS variables are current
  useLayoutEffect(() => {
    if (!host.current) return
    const t = readTokens(host.current)
    registerTheme(`wani-${resolved}`, t)
    setTokens(t)
  }, [resolved])

  return (
    <div>
      <div ref={host} role="img" aria-label={label} style={{ height }} className={asTable ? 'hidden' : ''}>
        {tokens && (
          <ReactEChartsCore
            echarts={echarts} theme={`wani-${resolved}`} option={build(tokens)}
            style={{ height }} notMerge lazyUpdate
            onEvents={onBarClick ? { click: (p: { name: string }) => onBarClick(p.name) } : undefined}
          />
        )}
      </div>
      {asTable && (
        <div className="overflow-x-auto" style={{ maxHeight: height + 40 }}>
          <table className="w-full text-[13.5px] tabular-nums">
            <caption className="sr-only">{label}</caption>
            <thead>
              <tr className="text-left text-[12.5px] font-medium text-ink-3">
                {table.head.map((h, i) => <th key={h} scope="col" className={`py-1.5 font-medium ${i ? 'text-right' : ''}`}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i} className="border-t border-line">
                  {r.map((c, j) => <td key={j} className={`py-1.5 ${j ? 'text-right' : ''}`}>{c}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button
        type="button" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)}
        className="mt-1 cursor-pointer text-[12.5px] text-ink-2 underline underline-offset-2 hover:text-ink"
      >
        {asTable ? 'View as chart' : 'View as table'}
      </button>
    </div>
  )
}
