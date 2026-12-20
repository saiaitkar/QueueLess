import { useCallback, useEffect, useState } from 'react'
import api, { errorMessage } from '../../api/client'
import useCenterRooms from '../../hooks/useCenterRooms'
import { formatDateTime } from '../../lib/format'
import { ErrorNote, PageLoader, StatusBadge } from '../../components/ui'

function Figure({ label, value, unit }) {
  return (
    <div className="bg-white px-5 py-4">
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className="font-display text-4xl font-bold tabular-nums">
        {value}
        {unit && <span className="ml-1 text-xl font-semibold text-ink-soft">{unit}</span>}
      </dd>
    </div>
  )
}

export default function OverviewTab() {
  const [stats, setStats] = useState(null)
  const [history, setHistory] = useState([])
  const [centerIds, setCenterIds] = useState([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const [s, h, c] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/history?limit=12'),
        api.get('/admin/centers'),
      ])
      setStats(s.data)
      setHistory(h.data.history)
      setCenterIds(c.data.serviceCenters.map((center) => center._id))
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Numbers move as tokens are booked and served
  useCenterRooms(centerIds, load)

  if (error && !stats) return <ErrorNote onRetry={load}>{error}</ErrorNote>
  if (!stats) return <PageLoader />

  const { today, totals, perService, last7Days } = stats
  const maxDay = Math.max(1, ...last7Days.map((d) => d.issued))

  return (
    <div className="space-y-8">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
        <Figure label="Tokens today" value={today.issued} />
        <Figure label="Waiting now" value={today.waiting} />
        <Figure label="At counters" value={today.atCounters} />
        <Figure label="Served" value={today.completed} />
        <Figure label="Average wait" value={today.avgWait} unit="min" />
        <Figure label="Average service" value={today.avgService} unit="min" />
      </dl>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="panel self-start" aria-labelledby="per-service-title">
          <h2 id="per-service-title" className="border-b border-line px-5 py-4 text-2xl font-semibold">
            Services today
          </h2>
          {perService.length === 0 ? (
            <p className="px-5 py-8 text-ink-soft">No tokens have been booked today yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] border-collapse">
                <thead>
                  <tr>
                    <th className="table-head">Service</th>
                    <th className="table-head text-right">Booked</th>
                    <th className="table-head text-right">Waiting</th>
                    <th className="table-head text-right">Served</th>
                    <th className="table-head text-right">Missed</th>
                    <th className="table-head text-right">Avg wait</th>
                  </tr>
                </thead>
                <tbody>
                  {perService.map((row) => (
                    <tr key={row.serviceId}>
                      <td className="table-cell">
                        <span className="font-semibold">{row.serviceName}</span>
                        <span className="block text-sm text-ink-soft">{row.centerName}</span>
                      </td>
                      <td className="table-cell text-right tabular-nums">{row.issued}</td>
                      <td className="table-cell text-right tabular-nums">{row.waiting}</td>
                      <td className="table-cell text-right tabular-nums">{row.completed}</td>
                      <td className="table-cell text-right tabular-nums">{row.skipped}</td>
                      <td className="table-cell text-right tabular-nums">{row.avgWait} min</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel px-5 py-4" aria-labelledby="week-title">
          <h2 id="week-title" className="text-2xl font-semibold">
            Last 7 days
          </h2>
          <p className="text-sm text-ink-soft">Tokens booked (light) and served (dark)</p>
          <div className="mt-5 flex h-44 gap-2" role="img" aria-label="Tokens booked and served per day">
            {last7Days.map((day) => (
              <div key={day.date} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-xs text-ink-soft tabular-nums">{day.issued}</span>
                <div className="relative w-full flex-1">
                  <div
                    className="absolute inset-x-0 bottom-0 rounded-t bg-signal-tint"
                    style={{ height: `${(day.issued / maxDay) * 100}%` }}
                  />
                  <div
                    className="absolute inset-x-1 bottom-0 rounded-t bg-signal"
                    style={{ height: `${(day.completed / maxDay) * 100}%` }}
                  />
                </div>
                <span className="text-xs text-ink-faint">
                  {new Date(`${day.date}T00:00:00`).toLocaleDateString([], { weekday: 'short' })}
                </span>
              </div>
            ))}
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-y-3 border-t border-line pt-4 text-[15px]">
            <dt className="text-ink-soft">Active centers</dt>
            <dd className="text-right font-semibold">{totals.centers}</dd>
            <dt className="text-ink-soft">Open counters</dt>
            <dd className="text-right font-semibold">{totals.counters}</dd>
            <dt className="text-ink-soft">Staff members</dt>
            <dd className="text-right font-semibold">{totals.staff}</dd>
            <dt className="text-ink-soft">Registered customers</dt>
            <dd className="text-right font-semibold">{totals.customers}</dd>
          </dl>
        </section>
      </div>

      <section className="panel" aria-labelledby="activity-title">
        <h2 id="activity-title" className="border-b border-line px-5 py-4 text-2xl font-semibold">
          Recent activity
        </h2>
        {history.length === 0 ? (
          <p className="px-5 py-8 text-ink-soft">Completed, missed and cancelled tokens will be listed here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse">
              <thead>
                <tr>
                  <th className="table-head">Token</th>
                  <th className="table-head">Customer</th>
                  <th className="table-head">Service</th>
                  <th className="table-head">Counter</th>
                  <th className="table-head">Waited</th>
                  <th className="table-head">Result</th>
                  <th className="table-head">When</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr key={row._id}>
                    <td className="table-cell font-display text-xl font-bold">{row.token?.displayNumber || '–'}</td>
                    <td className="table-cell">{row.customer?.name || '–'}</td>
                    <td className="table-cell">
                      {row.service?.name}
                      <span className="block text-sm text-ink-soft">{row.serviceCenter?.name}</span>
                    </td>
                    <td className="table-cell">{row.counter?.name || '–'}</td>
                    <td className="table-cell tabular-nums">{row.waitingTime} min</td>
                    <td className="table-cell">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="table-cell text-ink-soft">{formatDateTime(row.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
