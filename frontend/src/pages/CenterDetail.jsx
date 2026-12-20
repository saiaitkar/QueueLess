import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Clock, Mail, MapPin, MonitorPlay, Phone, Ticket } from 'lucide-react'
import api, { errorMessage } from '../api/client'
import { useAuth } from '../context/auth-context'
import { useToast } from '../context/toast-context'
import useCenterQueue from '../hooks/useCenterQueue'
import { formatMinutes } from '../lib/format'
import { EmptyState, ErrorNote, PageLoader, Spinner } from '../components/ui'

export default function CenterDetail() {
  const { centerId } = useParams()
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const { data, error, loading, refresh } = useCenterQueue(centerId)
  const [bookingId, setBookingId] = useState(null)

  if (loading) return <PageLoader label="Loading the queue…" />
  if (error && !data) return <ErrorNote onRetry={refresh}>{error}</ErrorNote>

  const { center, services, counters, totals } = data

  const book = async (service) => {
    if (!user) {
      navigate('/login', { state: { from: location.pathname } })
      return
    }
    setBookingId(service._id)
    try {
      const { data: result } = await api.post('/tokens/book', {
        serviceCenter: center._id,
        service: service._id,
      })
      toast.success(`Token ${result.token.displayNumber} booked`)
      navigate('/my-tokens', { state: { highlight: result.token._id } })
    } catch (err) {
      toast.error(errorMessage(err))
      setBookingId(null)
    }
  }

  const canBook = !user || user.role === 'customer'

  return (
    <div className="space-y-10">
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Link to="/centers" className="text-sm font-semibold text-signal hover:underline">
            All service centers
          </Link>
          <h1 className="mt-2 text-4xl font-bold sm:text-5xl">{center.name}</h1>
          {center.description && <p className="mt-2 max-w-2xl text-lg text-ink-soft">{center.description}</p>}
          <div className="mt-4 flex flex-col gap-1.5 text-[15px] text-ink-soft sm:flex-row sm:flex-wrap sm:gap-x-6">
            <span className="flex items-center gap-2">
              <MapPin className="size-4" aria-hidden="true" />
              {center.address}
            </span>
            {center.openingHours && (
              <span className="flex items-center gap-2">
                <Clock className="size-4" aria-hidden="true" />
                {center.openingHours}
              </span>
            )}
            {center.contactNumber && (
              <span className="flex items-center gap-2">
                <Phone className="size-4" aria-hidden="true" />
                {center.contactNumber}
              </span>
            )}
            {center.email && (
              <span className="flex items-center gap-2">
                <Mail className="size-4" aria-hidden="true" />
                {center.email}
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-6">
          <div>
            <p className="font-display text-4xl leading-none font-bold tabular-nums">{totals.waiting}</p>
            <p className="text-sm text-ink-soft">waiting</p>
          </div>
          <div>
            <p className="font-display text-4xl leading-none font-bold tabular-nums">{totals.servedToday}</p>
            <p className="text-sm text-ink-soft">served today</p>
          </div>
          <Link to={`/display/${center._id}`} target="_blank" className="btn btn-secondary">
            <MonitorPlay className="size-4" aria-hidden="true" />
            Display board
          </Link>
        </div>
      </section>

      {!canBook && (
        <p className="rounded-lg bg-ink/5 px-4 py-3 text-ink-soft">
          You're logged in as {user.role}. Tokens are booked with customer accounts.
        </p>
      )}

      <section aria-labelledby="services-title">
        <h2 id="services-title" className="text-3xl font-bold">
          Services
        </h2>
        {services.length === 0 ? (
          <div className="mt-5">
            <EmptyState icon={Ticket} title="No services open">
              This center isn't taking tokens yet. Check back later.
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-5 grid gap-5 lg:grid-cols-2">
            {services.map((service) => (
              <li key={service._id} className="panel flex flex-col p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-2xl font-semibold">{service.name}</h3>
                    {service.description && <p className="mt-1 text-ink-soft">{service.description}</p>}
                  </div>
                  <span className="rounded-md bg-ink px-2.5 py-1 font-display text-xl font-bold text-white">
                    {service.prefix || '#'}
                  </span>
                </div>

                <dl className="mt-5 grid grid-cols-3 gap-4 border-y border-line py-4">
                  <div>
                    <dt className="text-sm text-ink-soft">Waiting</dt>
                    <dd className="font-display text-3xl font-bold tabular-nums">{service.waitingCount}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-ink-soft">Wait if you book now</dt>
                    <dd className="font-display text-3xl font-bold">{formatMinutes(service.estimatedWaitForNew)}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-ink-soft">Counters open</dt>
                    <dd className="font-display text-3xl font-bold tabular-nums">{service.activeCounters}</dd>
                  </div>
                </dl>

                <div className="mt-4 min-h-12 text-[15px]">
                  {service.nowServing.length > 0 ? (
                    <p>
                      <span className="text-ink-soft">Now serving </span>
                      {service.nowServing.map((t, i) => (
                        <span key={t.displayNumber}>
                          {i > 0 && ', '}
                          <span className="font-semibold">{t.displayNumber}</span>
                          {t.counterName && <span className="text-ink-soft"> at {t.counterName}</span>}
                        </span>
                      ))}
                    </p>
                  ) : (
                    <p className="text-ink-soft">No one is at a counter for this service right now.</p>
                  )}
                  {service.activeCounters === 0 && (
                    <p className="mt-1 text-danger">No counter is open for this service yet, so waits may be longer.</p>
                  )}
                </div>

                {canBook && (
                  <button
                    type="button"
                    className="btn btn-primary mt-4 w-full py-3 sm:w-auto sm:self-start"
                    onClick={() => book(service)}
                    disabled={Boolean(bookingId)}
                  >
                    {bookingId === service._id ? <Spinner className="size-4" /> : <Ticket className="size-4" aria-hidden="true" />}
                    {user ? 'Get a token' : 'Log in to get a token'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {counters.length > 0 && (
        <section aria-labelledby="counters-title">
          <h2 id="counters-title" className="text-3xl font-bold">
            Counters
          </h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {counters.map((counter) => (
              <li
                key={counter._id}
                className={`rounded-lg border px-4 py-3 ${
                  counter.currentToken?.status === 'CALLED' ? 'border-amber bg-amber-tint' : 'border-line bg-white'
                }`}
              >
                <p className="font-semibold">{counter.name}</p>
                <p className="text-sm text-ink-soft">{counter.isActive ? counter.service?.name : 'Closed'}</p>
                <p className="mt-2 font-display text-3xl font-bold tabular-nums">
                  {counter.currentToken ? counter.currentToken.displayNumber : <span className="text-ink-faint">–</span>}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
