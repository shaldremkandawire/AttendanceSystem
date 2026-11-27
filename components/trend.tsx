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
import { formatDate } from '@/lib/time'
export default function Trend({ rows, compact }: { rows: DayRow[]; compact: boolean }) {
  const total = summarise(rows)
  const series = Array.from(
    groupBy(rows, (r) => r.date),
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
