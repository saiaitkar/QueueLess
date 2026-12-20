import { useCallback, useState } from 'react'
import { BellRing } from 'lucide-react'
import { Link } from 'react-router-dom'
import useSocketEvent from '../hooks/useSocketEvent'
import { playChime, showBrowserNotification } from '../lib/alerts'
import { useToast } from '../context/toast-context'

// Full-screen alert for customers when their token is called,
// wherever they are in the app.
export default function CallAlert() {
  const [call, setCall] = useState(null)
  const toast = useToast()

  const onCalled = useCallback((payload) => {
    setCall(payload)
    playChime()
    showBrowserNotification(
      `Token ${payload.displayNumber}: your turn`,
      `Please go to ${payload.counterName} at ${payload.centerName}.`,
    )
  }, [])

  const onUpdated = useCallback(
    (payload) => {
      if (payload.status === 'SKIPPED') {
        setCall(null)
        toast.error(`Token ${payload.displayNumber} was marked as missed. Book a new token if you still need the service.`)
      } else if (payload.status === 'IN_SERVICE' || payload.status === 'COMPLETED') {
        setCall(null)
      }
    },
    [toast],
  )

  useSocketEvent('token:called', onCalled)
  useSocketEvent('token:updated', onUpdated)

  if (!call) return null

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/60 p-4" role="alertdialog" aria-modal="true" aria-labelledby="call-title">
      <div className="animate-flash-in w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="bg-amber px-6 py-6">
          <p className="flex items-center gap-2 font-semibold text-ink">
            <BellRing className="size-5" aria-hidden="true" />
            {call.recall ? 'Called again' : "It's your turn"}
          </p>
          <p id="call-title" className="mt-2 font-display text-7xl leading-none font-bold text-ink">
            {call.displayNumber}
          </p>
        </div>
        <div className="px-6 py-5">
          <p className="font-display text-3xl font-bold">Go to {call.counterName}</p>
          <p className="mt-1 text-ink-soft">
            {call.serviceName} at {call.centerName}
          </p>
          <div className="mt-6 flex gap-2">
            <button type="button" className="btn btn-primary flex-1" onClick={() => setCall(null)}>
              I'm on my way
            </button>
            <Link to="/my-tokens" className="btn btn-secondary" onClick={() => setCall(null)}>
              My tokens
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
