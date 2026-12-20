import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Headset, MonitorPlay, Megaphone, PhoneCall, Play, UserRound, UserX } from 'lucide-react'
import api, { errorMessage } from '../api/client'
import { useAuth } from '../context/auth-context'
import { useToast } from '../context/toast-context'
import useCenterRooms from '../hooks/useCenterRooms'
import useNow from '../hooks/useNow'
import { formatTime, minutesSince } from '../lib/format'
import { EmptyState, ErrorNote, PageLoader, Spinner } from '../components/ui'

const SELECTED_KEY = 'queueless.counter'

export default function StaffConsole() {
  const { user } = useAuth()
  const toast = useToast()
  const now = useNow(15000)

  const [counters, setCounters] = useState(null)
  const [selectedId, setSelectedId] = useState(() => localStorage.getItem(SELECTED_KEY) || '')
  const [details, setDetails] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  // Counters this user can operate
  const loadCounters = useCallback(async () => {
    try {
      const { data } = await api.get('/staff/counters')
      setCounters(data.counters)
      setSelectedId((current) =>
        data.counters.some((c) => c._id === current) ? current : data.counters[0]?._id || '',
      )
      if (data.counters.length === 0) setDetails(null)
    } catch (err) {
      setCounters((list) => list || [])
      setError(errorMessage(err))
    }
  }, [])

  useEffect(() => {
    loadCounters()
  }, [loadCounters])

  const loadDetails = useCallback(async () => {
    if (!selectedId) return
    try {
      const { data } = await api.get(`/staff/counters/${selectedId}`)
      setDetails(data)
      setError('')
    } catch (err) {
      // The admin moved this person to another counter, or deleted it
      if (err.response?.status === 403 || err.response?.status === 404) {
        setDetails(null)
        toast.info('Your counter assignment changed')
        loadCounters()
      } else {
        setError(errorMessage(err))
      }
    }
  }, [selectedId, loadCounters, toast])

  useEffect(() => {
    if (selectedId) localStorage.setItem(SELECTED_KEY, selectedId)
    loadDetails()
  }, [selectedId, loadDetails])

  const centerId = details?.counter?.serviceCenter?._id
  useCenterRooms(centerId ? [centerId] : [], loadDetails)

  const act = async (action, successMessage) => {
    setBusy(action)
    try {
      const { data } = await api.post(`/staff/counters/${selectedId}/${action}`)
      if (action === 'call-next' && !data.token) toast.info(data.message)
      else toast.success(successMessage ? successMessage(data) : data.message)
      await loadDetails()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy('')
    }
  }

  if (counters === null) return <PageLoader label="Loading your counter…" />

  if (counters.length === 0) {
    return (
      <EmptyState
        icon={Headset}
        title={user.role === 'admin' ? 'No counters set up yet' : 'No counter assigned to you'}
        action={
          user.role === 'admin' && (
            <Link to="/admin?tab=counters" className="btn btn-primary">
              Add a counter
            </Link>
          )
        }
      >
        {user.role === 'admin'
          ? 'Create a counter in the dashboard, then come back here to serve customers.'
          : 'Ask an admin to assign you to a counter. This page will be ready once they do.'}
      </EmptyState>
    )
  }

  const counter = details?.counter
  const current = details?.currentToken
  const stats = details?.stats

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {counters.length > 1 ? (
            <label className="block">
              <span className="field-label">Counter</span>
              <select
                className="input max-w-md text-lg font-semibold"
                value={selectedId}
                onChange={(e) => {
                  setDetails(null)
                  setSelectedId(e.target.value)
                }}
              >
                {counters.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}: {c.service?.name || 'No service'} ({c.serviceCenter?.name})
                    {c.isActive ? '' : ' [closed]'}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            counter && (
              <>
                <h1 className="text-4xl font-bold sm:text-5xl">{counter.name}</h1>
                <p className="mt-1 text-lg text-ink-soft">
                  {counter.service?.name} at {counter.serviceCenter?.name}
                </p>
              </>
            )
          )}
        </div>
        {centerId && (
          <Link to={`/display/${centerId}`} target="_blank" className="btn btn-secondary">
            <MonitorPlay className="size-4" aria-hidden="true" />
            Open display board
          </Link>
        )}
      </div>

      {error && <ErrorNote onRetry={loadDetails}>{error}</ErrorNote>}

      {!details ? (
        <PageLoader label="Loading counter…" />
      ) : (
        <>
          {!counter.isActive && (
            <ErrorNote>This counter is closed. An admin needs to open it before you can call tokens.</ErrorNote>
          )}

          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            {/* Current customer */}
            <section className="panel overflow-hidden" aria-labelledby="current-title">
              <div
                className={`px-6 py-6 sm:px-8 ${
                  current?.status === 'CALLED' ? 'bg-amber' : current ? 'bg-signal-tint' : 'bg-white'
                }`}
              >
                <h2 id="current-title" className="font-sans text-[15px] font-semibold text-ink/75">
                  {current ? 'At this counter' : 'Counter is free'}
                </h2>
                {current ? (
                  <>
                    <p className="font-display text-[88px] leading-none font-bold tabular-nums sm:text-[112px]">
                      {current.displayNumber}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px]">
                      <span className="font-semibold">
                        {current.status === 'CALLED' ? 'Waiting for the customer' : 'Being served'}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <UserRound className="size-4" aria-hidden="true" />
                        {current.customer?.name}
                      </span>
                      {current.customer?.phone && (
                        <span className="flex items-center gap-1.5">
                          <PhoneCall className="size-4" aria-hidden="true" />
                          {current.customer.phone}
                        </span>
                      )}
                      <span className="text-ink/70">
                        {current.status === 'CALLED'
                          ? `Called ${minutesSince(current.calledAt, now)} min ago`
                          : `Serving for ${minutesSince(current.serviceStartedAt, now)} min`}
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="mt-2 font-display text-5xl font-bold text-ink-faint">No one called</p>
                )}
              </div>

              <div className="flex flex-wrap gap-3 border-t border-line px-6 py-5 sm:px-8">
                {!current && (
                  <button
                    type="button"
                    className="btn btn-primary px-6 py-3.5 text-lg"
                    disabled={Boolean(busy) || !counter.isActive || stats.waitingCount === 0}
                    onClick={() => act('call-next')}
                  >
                    {busy === 'call-next' ? <Spinner /> : <Megaphone className="size-5" aria-hidden="true" />}
                    Call next token
                  </button>
                )}

                {current?.status === 'CALLED' && (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary px-6 py-3.5 text-lg"
                      disabled={Boolean(busy)}
                      onClick={() => act('start')}
                    >
                      {busy === 'start' ? <Spinner /> : <Play className="size-5" aria-hidden="true" />}
                      Start serving
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary py-3.5"
                      disabled={Boolean(busy)}
                      onClick={() => act('recall')}
                    >
                      {busy === 'recall' ? <Spinner className="size-4" /> : <Megaphone className="size-4" aria-hidden="true" />}
                      Call again
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger py-3.5"
                      disabled={Boolean(busy)}
                      onClick={() => act('skip', () => `Token ${current.displayNumber} marked as missed`)}
                    >
                      {busy === 'skip' ? <Spinner className="size-4" /> : <UserX className="size-4" aria-hidden="true" />}
                      Mark as missed
                    </button>
                  </>
                )}

                {current && (
                  <button
                    type="button"
                    className={`btn py-3.5 ${current.status === 'IN_SERVICE' ? 'btn-primary px-6 text-lg' : 'btn-secondary'}`}
                    disabled={Boolean(busy)}
                    onClick={() => act('complete')}
                  >
                    {busy === 'complete' ? <Spinner className="size-4" /> : <Check className="size-5" aria-hidden="true" />}
                    Complete
                  </button>
                )}
              </div>

              <dl className="grid grid-cols-3 border-t border-line">
                <div className="px-6 py-4 sm:px-8">
                  <dt className="text-sm text-ink-soft">Waiting</dt>
                  <dd className="font-display text-4xl font-bold tabular-nums">{stats.waitingCount}</dd>
                </div>
                <div className="border-l border-line px-6 py-4">
                  <dt className="text-sm text-ink-soft">Served today</dt>
                  <dd className="font-display text-4xl font-bold tabular-nums">{stats.servedToday}</dd>
                </div>
                <div className="border-l border-line px-6 py-4">
                  <dt className="text-sm text-ink-soft">Missed today</dt>
                  <dd className="font-display text-4xl font-bold tabular-nums">{stats.skippedToday}</dd>
                </div>
              </dl>
            </section>

            {/* Waiting line */}
            <section className="panel" aria-labelledby="waiting-title">
              <div className="flex items-baseline justify-between border-b border-line px-6 py-4">
                <h2 id="waiting-title" className="text-2xl font-semibold">
                  Waiting for {counter.service?.name}
                </h2>
                <span className="text-sm text-ink-soft">Called in this order</span>
              </div>
              {details.waiting.length === 0 ? (
                <p className="px-6 py-10 text-ink-soft">The line is empty. New bookings appear here instantly.</p>
              ) : (
                <ol className="divide-y divide-line/70">
                  {details.waiting.map((token, i) => (
                    <li key={token._id} className="flex items-center gap-4 px-6 py-3">
                      <span className="w-6 text-sm text-ink-faint tabular-nums">{i + 1}</span>
                      <span className="font-display text-2xl font-bold tabular-nums">{token.displayNumber}</span>
                      <span className="flex-1 truncate text-ink-soft">{token.customer?.name}</span>
                      <span className="text-sm text-ink-faint">{formatTime(token.issuedAt)}</span>
                    </li>
                  ))}
                </ol>
              )}
              {stats.waitingCount > details.waiting.length && (
                <p className="border-t border-line px-6 py-3 text-sm text-ink-soft">
                  and {stats.waitingCount - details.waiting.length} more
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}
