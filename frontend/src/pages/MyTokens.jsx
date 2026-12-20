import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bell, Ticket } from 'lucide-react'
import api, { errorMessage } from '../api/client'
import { useToast } from '../context/toast-context'
import useCenterRooms from '../hooks/useCenterRooms'
import useSocketEvent from '../hooks/useSocketEvent'
import { ACTIVE_STATUSES, formatDateTime } from '../lib/format'
import { notificationsSupported, requestNotificationPermission } from '../lib/alerts'
import TokenSlip from '../components/TokenSlip'
import { EmptyState, ErrorNote, PageHeader, PageLoader, Spinner, StatusBadge } from '../components/ui'

const toSlip = (token) => ({
  ...token,
  serviceName: token.service?.name || 'Service',
  centerName: token.serviceCenter?.name || 'Service center',
  counterName: token.counter?.name,
})

export default function MyTokens() {
  const toast = useToast()
  const location = useLocation()
  const highlight = location.state?.highlight
  const [tokens, setTokens] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cancelling, setCancelling] = useState(null)
  const [permission, setPermission] = useState(() =>
    notificationsSupported() ? Notification.permission : 'unsupported',
  )

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/tokens/my')
      setTokens(data.tokens)
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const active = useMemo(() => tokens.filter((t) => ACTIVE_STATUSES.includes(t.status)), [tokens])
  const past = useMemo(() => tokens.filter((t) => !ACTIVE_STATUSES.includes(t.status)), [tokens])

  // Live position updates for every center where I have a token
  useCenterRooms(
    active.map((t) => t.serviceCenter?._id),
    load,
  )
  useSocketEvent('token:called', load)
  useSocketEvent('token:updated', load)

  const cancel = async (token) => {
    if (!window.confirm(`Cancel token ${token.displayNumber}? You'll lose your place in line.`)) return
    setCancelling(token._id)
    try {
      await api.patch(`/tokens/${token._id}/cancel`)
      toast.success(`Token ${token.displayNumber} cancelled`)
      await load()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setCancelling(null)
    }
  }

  const enableAlerts = async () => {
    setPermission(await requestNotificationPermission())
  }

  if (loading) return <PageLoader label="Loading your tokens…" />

  return (
    <>
      <PageHeader
        title="My tokens"
        actions={
          <Link to="/centers" className="btn btn-primary">
            <Ticket className="size-4" aria-hidden="true" />
            Book another token
          </Link>
        }
      >
        Keep this page open. Your place in line updates on its own, and you'll get an alert when
        you're called.
      </PageHeader>

      {error && (
        <div className="mb-6">
          <ErrorNote onRetry={load}>{error}</ErrorNote>
        </div>
      )}

      {active.length > 0 && permission === 'default' && (
        <div className="mb-8 flex flex-col gap-3 rounded-lg border border-line bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-3">
            <Bell className="size-5 shrink-0 text-signal" aria-hidden="true" />
            Get a browser notification when your number is called, even in another tab.
          </p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={enableAlerts}>
            Turn on alerts
          </button>
        </div>
      )}

      {active.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title="You have no active tokens"
          action={
            <Link to="/centers" className="btn btn-primary">
              Find a service center
            </Link>
          }
        >
          Book a token at a service center and it will show up here.
        </EmptyState>
      ) : (
        <ul className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {active.map((token) => (
            <li key={token._id}>
              <TokenSlip
                token={toSlip(token)}
                className={highlight === token._id ? 'outline-2 outline-offset-4 outline-signal' : ''}
              >
                {token.status === 'WAITING' && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => cancel(token)}
                    disabled={cancelling === token._id}
                  >
                    {cancelling === token._id && <Spinner className="size-4" />}
                    Cancel token
                  </button>
                )}
                <Link to={`/centers/${token.serviceCenter?._id}`} className="btn btn-ghost btn-sm">
                  View queue
                </Link>
              </TokenSlip>
            </li>
          ))}
        </ul>
      )}

      {past.length > 0 && (
        <section className="mt-14" aria-labelledby="history-title">
          <h2 id="history-title" className="text-3xl font-bold">
            Earlier tokens
          </h2>
          <div className="panel mt-5 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse">
              <thead>
                <tr>
                  <th className="table-head">Token</th>
                  <th className="table-head">Service</th>
                  <th className="table-head">Booked</th>
                  <th className="table-head">Result</th>
                </tr>
              </thead>
              <tbody>
                {past.map((token) => (
                  <tr key={token._id}>
                    <td className="table-cell font-display text-xl font-bold">{token.displayNumber || token.tokenNumber}</td>
                    <td className="table-cell">
                      {token.service?.name}
                      <span className="block text-sm text-ink-soft">{token.serviceCenter?.name}</span>
                    </td>
                    <td className="table-cell text-ink-soft">{formatDateTime(token.issuedAt || token.createdAt)}</td>
                    <td className="table-cell">
                      <StatusBadge status={token.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  )
}
