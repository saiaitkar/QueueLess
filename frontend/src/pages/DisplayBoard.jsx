import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Maximize, Minimize, Volume2, VolumeX } from 'lucide-react'
import useCenterQueue from '../hooks/useCenterQueue'
import useSocketEvent from '../hooks/useSocketEvent'
import useNow from '../hooks/useNow'
import { playChime, speak } from '../lib/alerts'
import { spokenToken } from '../lib/format'
import { Spinner } from '../components/ui'

// Full-screen "Now serving" board for a TV in the waiting area
export default function DisplayBoard() {
  const { centerId } = useParams()
  const { data, error, loading } = useCenterQueue(centerId)
  const now = useNow(1000)
  const [soundOn, setSoundOn] = useState(false)
  const [announcement, setAnnouncement] = useState(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const hideTimer = useRef(null)

  useEffect(() => {
    document.title = data ? `${data.center.name}: now serving` : 'QueueLess display'
    return () => {
      document.title = 'QueueLess'
    }
  }, [data])

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      clearTimeout(hideTimer.current)
    }
  }, [])

  const onAnnounce = useCallback(
    (payload) => {
      if (String(payload.centerId) !== String(centerId)) return
      setAnnouncement(payload)
      clearTimeout(hideTimer.current)
      hideTimer.current = setTimeout(() => setAnnouncement(null), 7000)
      if (soundOn) {
        playChime()
        setTimeout(
          () => speak(`Token ${spokenToken(payload.displayNumber)}, please go to ${payload.counterName}`),
          700,
        )
      }
    },
    [centerId, soundOn],
  )

  useSocketEvent('token:announce', onAnnounce)

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    if (next) {
      playChime()
      speak('Sound is on')
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.()
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }

  if (loading) {
    return (
      <div className="board-texture flex min-h-svh items-center justify-center gap-3 text-white/70">
        <Spinner /> Loading display…
      </div>
    )
  }

  if (!data) {
    return (
      <div className="board-texture flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center text-white">
        <p className="font-display text-4xl font-bold">This display can't load</p>
        <p className="text-white/70">{error || 'Service center not found.'}</p>
        <Link to="/centers" className="btn btn-amber">
          Choose a service center
        </Link>
      </div>
    )
  }

  const { center, counters, services, recentCalls } = data
  const openCounters = counters.filter((c) => c.isActive)
  const clock = new Date(now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const dateLabel = new Date(now).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="board-texture flex min-h-svh flex-col text-white">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-6 py-4 lg:px-10">
        <div>
          <h1 className="text-3xl font-bold lg:text-4xl">{center.name}</h1>
          <p className="text-white/60">{dateLabel}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-display text-4xl font-semibold tabular-nums lg:text-5xl">{clock}</span>
          <button
            type="button"
            onClick={toggleSound}
            className={`btn btn-sm ${soundOn ? 'bg-white/10 text-white hover:bg-white/20' : 'btn-amber'}`}
          >
            {soundOn ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
            {soundOn ? 'Sound on' : 'Turn on sound'}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="btn btn-sm bg-white/10 text-white hover:bg-white/20"
            aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'}
          >
            {isFullscreen ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
          </button>
        </div>
      </header>

      <main className="grid flex-1 gap-6 p-6 lg:grid-cols-[1fr_340px] lg:p-10">
        <section aria-label="Now serving">
          <h2 className="mb-4 font-sans text-lg font-semibold text-white/60">Now serving</h2>
          {openCounters.length === 0 ? (
            <p className="font-display text-4xl text-white/50">No counters are open right now.</p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {openCounters.map((counter) => {
                const token = counter.currentToken
                const justCalled = announcement && announcement.counterName === counter.name
                return (
                  <li
                    key={counter._id}
                    className={`rounded-lg border bg-board-panel px-6 py-5 ${
                      justCalled ? 'border-led' : 'border-white/10'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-display text-3xl font-bold">{counter.name}</span>
                      <span className="truncate text-white/55">{counter.service?.name}</span>
                    </div>
                    <p
                      className={`mt-2 font-display text-[84px] leading-none font-bold xl:text-[104px] ${
                        token ? 'led' : 'text-white/15'
                      } ${justCalled ? 'animate-blink' : ''}`}
                    >
                      {token ? token.displayNumber : '- - -'}
                    </p>
                    <p className="mt-2 text-white/60">
                      {!token ? 'Waiting for the next call' : token.status === 'CALLED' ? 'Please come to the counter' : 'Being served'}
                    </p>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <aside className="rounded-lg border border-white/10 bg-board-panel px-6 py-5" aria-label="Next up">
          <h2 className="font-sans text-lg font-semibold text-white/60">Next up</h2>
          <ul className="mt-3 space-y-5">
            {services.map((service) => (
              <li key={service._id}>
                <p className="font-semibold">{service.name}</p>
                {service.upNext.length > 0 ? (
                  <>
                    <p className="mt-1 flex flex-wrap gap-x-4 font-display text-3xl font-bold tabular-nums">
                      {service.upNext.slice(0, 4).map((n) => (
                        <span key={n}>{n}</span>
                      ))}
                    </p>
                    <p className="text-sm text-white/50">{service.waitingCount} waiting</p>
                  </>
                ) : (
                  <p className="text-white/40">No one waiting</p>
                )}
              </li>
            ))}
          </ul>
        </aside>
      </main>

      <footer className="flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-white/10 px-6 py-4 text-white/70 lg:px-10">
        <span className="font-semibold text-white">Recently called</span>
        {recentCalls.length === 0 ? (
          <span>No numbers called yet today</span>
        ) : (
          recentCalls.slice(0, 6).map((call) => (
            <span key={call._id} className="tabular-nums">
              <span className="font-display text-xl font-bold text-white">{call.displayNumber}</span> to{' '}
              {call.counterName}
            </span>
          ))
        )}
        <span className="ml-auto text-white/50">Book a token on your phone with QueueLess</span>
      </footer>

      {announcement && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-board/90 p-6"
          role="status"
          aria-live="assertive"
        >
          <div className="animate-flash-in rounded-2xl border-2 border-led bg-board-panel px-12 py-10 text-center shadow-2xl">
            <p className="text-2xl text-white/70">{announcement.recall ? 'Calling again' : 'Now calling'}</p>
            <p className="led animate-blink font-display text-[140px] leading-none font-bold sm:text-[180px]">
              {announcement.displayNumber}
            </p>
            <p className="mt-2 font-display text-5xl font-bold">Please go to {announcement.counterName}</p>
            <p className="mt-2 text-xl text-white/60">{announcement.serviceName}</p>
          </div>
        </div>
      )}
    </div>
  )
}
