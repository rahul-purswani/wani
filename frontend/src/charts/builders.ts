import { formatMoney } from '@/lib/format'
import type { ChartTokens } from './Chart'

const money = (v: unknown) => formatMoney(Number(v), { decimals: 0 })
const axisMoney = (v: number) => (v >= 1000 ? `$${v / 1000}k` : `$${v}`)
const shadow = { type: 'shadow', shadowStyle: { color: 'rgba(127,127,127,.08)' } }

/** Sorted horizontal bars in the page colour. Max 22px thick, rounded data ends, 2px surface gap. */
export function hBars(t: ChartTokens, items: [string, number][]) {
  const rows = [...items].reverse() // echarts draws the first category at the bottom
  return {
    grid: { left: 4, right: 64, top: 4, bottom: 4, containLabel: true },
    xAxis: { type: 'value', show: false },
    yAxis: { type: 'category', data: rows.map((r) => r[0]), axisLabel: { color: t.ink, fontSize: 12.5 }, axisLine: { show: false } },
    tooltip: { trigger: 'axis', axisPointer: { type: 'none' }, valueFormatter: money },
    series: [{
      type: 'bar', data: rows.map((r) => r[1]), barMaxWidth: 22, cursor: 'pointer',
      itemStyle: { color: t.role, borderRadius: [0, 4, 4, 0], borderColor: t.bg, borderWidth: 1 },
      label: { show: true, position: 'right', color: t.ink2, fontSize: 11.5, formatter: (p: { value: number }) => money(p.value) },
    }],
  }
}

/** Vertical bars over time with an average line labelled directly (no legend, single series). */
export function timeBars(t: ChartTokens, labels: string[], values: number[], avg: number, avgLabel: string) {
  return {
    grid: { left: 4, right: 12, top: 24, bottom: 4, containLabel: true },
    xAxis: { type: 'category', data: labels },
    yAxis: { type: 'value', axisLabel: { formatter: axisMoney } },
    tooltip: { trigger: 'axis', axisPointer: shadow, valueFormatter: (v: unknown) => formatMoney(Number(v)) },
    series: [{
      type: 'bar', data: values, barMaxWidth: 22,
      itemStyle: { color: t.role, borderRadius: [4, 4, 0, 0], borderColor: t.bg, borderWidth: 1 },
      markLine: {
        silent: true, symbol: 'none', lineStyle: { color: t.ink3, type: [3, 3], width: 1 },
        label: { color: t.ink2, fontSize: 11.5, position: 'insideEndTop', formatter: avgLabel },
        data: [{ yAxis: avg }],
      },
    }],
  }
}

/** Two stacked series with a legend (two series, not end-labelled). */
export function stackedBars(t: ChartTokens, labels: string[], a: [string, number[]], b: [string, number[]]) {
  const mk = (name: string, data: number[], color: string, top: boolean) => ({
    name, type: 'bar', stack: 'x', data, barMaxWidth: 22,
    itemStyle: { color, borderColor: t.bg, borderWidth: 1, borderRadius: top ? [4, 4, 0, 0] : 0 },
  })
  return {
    grid: { left: 4, right: 12, top: 32, bottom: 4, containLabel: true },
    legend: { top: 0, left: 0 },
    xAxis: { type: 'category', data: labels },
    yAxis: { type: 'value', axisLabel: { formatter: axisMoney } },
    tooltip: { trigger: 'axis', axisPointer: shadow, valueFormatter: (v: unknown) => formatMoney(Number(v)) },
    series: [mk(a[0], a[1], t.role, false), mk(b[0], b[1], t.ded1, true)],
  }
}

/** One line, 2px, round joins, a 4px dot with a surface ring at the last point only, and the value labelled at the end. */
export function lineEnd(t: ChartTokens, labels: string[], values: (number | null)[], fmt: (n: number) => string, yMin?: number) {
  const last = values.reduce<number>((acc, v, i) => (v !== null ? i : acc), -1)
  return {
    grid: { left: 4, right: 56, top: 16, bottom: 4, containLabel: true },
    xAxis: { type: 'category', data: labels, boundaryGap: false },
    yAxis: { type: 'value', min: yMin, axisLabel: { formatter: (v: number) => fmt(v) } },
    tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => fmt(Number(v)) },
    series: [{
      type: 'line', data: values, lineStyle: { width: 2, color: t.role, cap: 'round', join: 'round' },
      symbol: 'circle', symbolSize: 0, itemStyle: { color: t.role },
      markPoint: last >= 0 ? {
        silent: true, symbol: 'circle', symbolSize: 8,
        itemStyle: { color: t.role, borderColor: t.bg, borderWidth: 2 },
        label: { show: true, position: 'right', color: t.ink, fontSize: 12, fontWeight: 600, formatter: () => fmt(values[last] as number), offset: [4, 0] },
        data: [{ coord: [last, values[last]] }],
      } : undefined,
    }],
  }
}

/** Two lines with a legend: what it is worth (page colour) and what we put in (grey, dashed). */
export function twoLines(t: ChartTokens, labels: string[], worth: (number | null)[], putIn: (number | null)[], fmt: (n: number) => string) {
  const line = (name: string, data: (number | null)[], color: string, dashed: boolean) => ({
    name, type: 'line', data, symbol: 'circle', symbolSize: 0, itemStyle: { color },
    lineStyle: { width: 2, color, cap: 'round', join: 'round', type: dashed ? 'dashed' : 'solid' },
  })
  return {
    grid: { left: 4, right: 12, top: 32, bottom: 4, containLabel: true },
    legend: { top: 0, left: 0 },
    xAxis: { type: 'category', data: labels, boundaryGap: false },
    yAxis: { type: 'value', axisLabel: { formatter: (v: number) => fmt(v) } },
    tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => fmt(Number(v)) },
    series: [line('Worth', worth, t.role, false), line('Put in', putIn, t.ink3, true)],
  }
}

/** Two bar series side by side with a legend, for income against expenses. */
export function groupedBars(t: ChartTokens, labels: string[], a: [string, number[]], b: [string, number[]]) {
  const mk = (name: string, data: number[], color: string) => ({
    name, type: 'bar', data, barMaxWidth: 18, barGap: '12%',
    itemStyle: { color, borderColor: t.bg, borderWidth: 1, borderRadius: [4, 4, 0, 0] },
  })
  return {
    grid: { left: 4, right: 12, top: 32, bottom: 4, containLabel: true },
    legend: { top: 0, left: 0 },
    xAxis: { type: 'category', data: labels },
    yAxis: { type: 'value', axisLabel: { formatter: axisMoney } },
    tooltip: { trigger: 'axis', axisPointer: shadow, valueFormatter: (v: unknown) => formatMoney(Number(v)) },
    series: [mk(a[0], a[1], t.role), mk(b[0], b[1], t.ink3)],
  }
}
