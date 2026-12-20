import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, MapPin, Search, Store } from 'lucide-react'
import api, { errorMessage } from '../api/client'
import useCenterRooms from '../hooks/useCenterRooms'
import { EmptyState, ErrorNote, PageHeader, PageLoader } from '../components/ui'

export default function Centers() {
  const [centers, setCenters] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/service-centers')
      setCenters(data.serviceCenters)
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

  // Keep the "waiting now" numbers live
  useCenterRooms(
    centers.map((c) => c._id),
    load,
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return centers
    return centers.filter((c) =>
      [c.name, c.address, c.description].some((field) => field?.toLowerCase().includes(q)),
    )
  }, [centers, query])

  return (
    <>
      <PageHeader title="Service centers">
        Pick a center to see its services, how long the line is, and to book a token.
      </PageHeader>

      {centers.length > 3 && (
        <div className="relative mb-6 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
          <input
            type="search"
            className="input pl-10"
            placeholder="Search by name or area"
            aria-label="Search service centers"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}

      {loading ? (
        <PageLoader label="Loading service centers…" />
      ) : error ? (
        <ErrorNote onRetry={load}>{error}</ErrorNote>
      ) : centers.length === 0 ? (
        <EmptyState icon={Store} title="No service centers yet">
          An admin needs to add a service center before tokens can be booked.
        </EmptyState>
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title={`Nothing matches "${query}"`}>
          Try a shorter search, or clear it to see every center.
        </EmptyState>
      ) : (
        <ul className="grid gap-5 md:grid-cols-2">
          {filtered.map((center) => (
            <li key={center._id}>
              <Link
                to={`/centers/${center._id}`}
                className="panel group flex h-full flex-col p-6 transition-colors hover:border-signal"
              >
                <div className="flex items-start justify-between gap-4">
                  <h2 className="text-2xl font-semibold group-hover:text-signal-dark">{center.name}</h2>
                  <span className="shrink-0 text-right">
                    <span className="block font-display text-4xl leading-none font-bold tabular-nums">
                      {center.waitingCount}
                    </span>
                    <span className="text-sm text-ink-soft">waiting</span>
                  </span>
                </div>
                {center.description && <p className="mt-2 text-ink-soft">{center.description}</p>}
                <div className="mt-auto space-y-1 pt-5 text-[15px] text-ink-soft">
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    {center.address}
                  </p>
                  {center.openingHours && (
                    <p className="flex items-center gap-2">
                      <Clock className="size-4 shrink-0" aria-hidden="true" />
                      {center.openingHours}
                    </p>
                  )}
                  <p className="pt-2 font-semibold text-signal">
                    {center.servicesCount} {center.servicesCount === 1 ? 'service' : 'services'} available
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
