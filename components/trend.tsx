'use client'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { type DayRow, groupBy, summarise } from '@/lib/attendance/logic'
import type { DashboardTrendRow } from '@/lib/domain/types'
import { formatDate } from '@/lib/time'

export default function Trend({
  rows,
  trendRows,
  compact,
}: {
  rows?: DayRow[]
  trendRows?: DashboardTrendRow[]
  compact: boolean
}) {
  if (trendRows) {
    const byDate = groupBy(trendRows, (r) => r.date)
    const series = Array.from(byDate, ([date, items]) => {
      const onTime = items.reduce((n, item) => n + item.onTime, 0)
      const late = items.reduce((n, item) => n + item.late, 0)
      const absent = items.reduce((n, item) => n + item.absent, 0)
      return { date: formatDate(date, 'short'), rawDate: date, onTime, late, absent }
    }).sort((a, b) => a.rawDate.localeCompare(b.rawDate))

    const totalOnTime = series.reduce((n, item) => n + item.onTime, 0)
    const totalLate = series.reduce((n, item) => n + item.late, 0)
    const totalAbsent = series.reduce((n, item) => n + item.absent, 0)

    return (
      <>
        <p className="caption">
          Arrival mix: {totalOnTime} on time · {totalLate} late · {totalAbsent} absent. The table
          below gives exact counts by day.
        </p>
        {!compact && series.length > 0 && (
          <div className="chart">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={series}>
                <CartesianGrid vertical={false} stroke="#e0e0d8" />
                <XAxis dataKey="date" fontSize={11} />
                <YAxis width={28} allowDecimals={false} fontSize={11} />
                <Tooltip />
                <Legend />
                <Bar name="On time" dataKey="onTime" stackId="day" fill="#0f6b47" />
                <Bar name="Late" dataKey="late" stackId="day" fill="#a16207" />
                <Bar name="Absent" dataKey="absent" stackId="day" fill="#b42318" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </>
    )
  }

  const dayRows = rows ?? []
  const total = summarise(dayRows)
  const series = Array.from(
    groupBy(dayRows, (r) => r.date),
    ([date, day]) => ({ date: formatDate(date, 'short'), ...summarise(day) }),
  ).reverse()
  return (
    <>
      <p className="caption">
        Arrival mix: {total.onTime} on time · {total.late} late · {total.absent} absent. The table
        below gives exact counts by day.
      </p>
      {!compact && (
        <div className="chart">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={series}>
              <CartesianGrid vertical={false} stroke="#e0e0d8" />
              <XAxis dataKey="date" fontSize={11} />
              <YAxis width={28} allowDecimals={false} fontSize={11} />
              <Tooltip />
              <Legend />
              <Bar name="On time" dataKey="onTime" stackId="day" fill="#0f6b47" />
              <Bar name="Late" dataKey="late" stackId="day" fill="#a16207" />
              <Bar name="Absent" dataKey="absent" stackId="day" fill="#b42318" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </>
  )
}
