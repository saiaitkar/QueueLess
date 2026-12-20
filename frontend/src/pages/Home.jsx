import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, MonitorPlay, Users } from 'lucide-react'
import api from '../api/client'
import { homeForRole, useAuth } from '../context/auth-context'
import TokenSlip from '../components/TokenSlip'

const SAMPLE_TOKEN = {
  displayNumber: 'G-014',
  status: 'WAITING',
  position: 3,
  estimatedWaitTime: 18,
  centerName: 'City Care Hospital - OPD',
  serviceName: 'General Consultation',
}

const STEPS = [
  {
    title: 'Pick a service',
    text: 'Choose the center and the service you need. You can see how many people are waiting before you book.',
  },
  {
    title: 'Get your token',
    text: 'Your number and estimated wait appear straight away and update as the line moves.',
  },
  {
    title: 'Answer the call',
    text: 'When a counter calls your number, your phone chimes and tells you where to go.',
  },
]

export default function Home() {
  const { user } = useAuth()
  const [centers, setCenters] = useState([])

  useEffect(() => {
    api
      .get('/service-centers')
      .then(({ data }) => setCenters(data.serviceCenters.slice(0, 3)))
      .catch(() => setCenters([]))
  }, [])

  return (
    <div className="space-y-20">
      <section className="grid items-center gap-12 pt-2 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <h1 className="text-[44px] leading-[1.02] font-bold sm:text-6xl lg:text-[68px]">
            Take a token from your phone. Walk in when it's your turn.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-ink-soft">
            QueueLess shows your place in line live, estimates your wait and alerts you the moment a
            counter calls your number. No crowded waiting rooms.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/centers" className="btn btn-primary px-5 py-3 text-base">
              Find a service center
            </Link>
            {user ? (
              user.role !== 'customer' && (
                <Link to={homeForRole(user.role)} className="btn btn-secondary px-5 py-3 text-base">
                  {user.role === 'admin' ? 'Open the dashboard' : 'Open my counter'}
                </Link>
              )
            ) : (
              <Link to="/register" className="btn btn-secondary px-5 py-3 text-base">
                Create an account
              </Link>
            )}
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-sm">
          <div className="board-texture mb-[-14px] rounded-t-xl px-5 pt-4 pb-7 text-white">
            <div className="flex items-baseline justify-between text-sm text-white/60">
              <span>Now serving</span>
              <span>Counter 1</span>
            </div>
            <p className="led font-display text-5xl font-bold">G-011</p>
          </div>
          <TokenSlip token={SAMPLE_TOKEN} className="rotate-[-1.5deg]" />
        </div>
      </section>

      <section aria-labelledby="how-title">
        <h2 id="how-title" className="text-3xl font-bold sm:text-4xl">
          How it works
        </h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="border-t-2 border-ink pt-4">
              <span className="font-display text-5xl font-bold text-signal">{i + 1}</span>
              <h3 className="mt-2 text-2xl font-semibold">{step.title}</h3>
              <p className="mt-2 text-ink-soft">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-10 rounded-2xl bg-ink px-6 py-10 text-white sm:px-10 lg:grid-cols-2">
        <div>
          <h2 className="text-3xl font-bold sm:text-4xl">Run the counters from any browser</h2>
          <p className="mt-3 max-w-lg text-white/75">
            Staff call the next number with one tap. A TV in the waiting area shows who is being
            served and reads each number aloud. Admins set up centers, services and counters, and
            see today's waiting times.
          </p>
        </div>
        <ul className="grid gap-5 self-center">
          <li className="flex gap-4">
            <Users className="size-6 shrink-0 text-amber" aria-hidden="true" />
            <p>
              <span className="font-semibold">Counter console</span>
              <span className="block text-white/70">Call, start, complete or mark a no-show.</span>
            </p>
          </li>
          <li className="flex gap-4">
            <MonitorPlay className="size-6 shrink-0 text-amber" aria-hidden="true" />
            <p>
              <span className="font-semibold">Live display board</span>
              <span className="block text-white/70">Open it full-screen on any TV or monitor.</span>
            </p>
          </li>
        </ul>
      </section>

      {centers.length > 0 && (
        <section aria-labelledby="centers-title">
          <div className="flex items-end justify-between gap-4">
            <h2 id="centers-title" className="text-3xl font-bold sm:text-4xl">
              Open for tokens today
            </h2>
            <Link to="/centers" className="font-semibold text-signal hover:underline">
              See all centers
            </Link>
          </div>
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {centers.map((center) => (
              <li key={center._id}>
                <Link
                  to={`/centers/${center._id}`}
                  className="flex flex-col gap-1 py-5 hover:bg-white/70 sm:flex-row sm:items-center sm:justify-between sm:px-2"
                >
                  <span>
                    <span className="block text-xl font-semibold">{center.name}</span>
                    <span className="flex items-center gap-1.5 text-ink-soft">
                      <MapPin className="size-4" aria-hidden="true" />
                      {center.address}
                    </span>
                  </span>
                  <span className="text-ink-soft">
                    <span className="font-display text-2xl font-bold text-ink">{center.waitingCount}</span>{' '}
                    waiting now
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
