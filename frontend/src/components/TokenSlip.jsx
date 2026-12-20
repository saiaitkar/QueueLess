import { formatMinutes, formatTime } from '../lib/format'

// A queue token drawn like the paper slip you get at a counter.
export default function TokenSlip({ token, children, className = '' }) {
  const {
    displayNumber,
    status,
    position,
    estimatedWaitTime,
    issuedAt,
    serviceName,
    centerName,
    counterName,
  } = token

  return (
    <article className={`slip ${className}`} aria-label={`Token ${displayNumber}`}>
      <div className="px-6 pt-5 pb-6">
        <p className="text-sm font-medium text-ink-soft">{centerName}</p>
        <p className="font-semibold text-ink">{serviceName}</p>
        <p className="mt-3 font-display text-[64px] leading-none font-bold tracking-tight text-ink tabular-nums sm:text-[76px]">
          {displayNumber}
        </p>
        {issuedAt && <p className="mt-2 text-sm text-ink-faint">Issued at {formatTime(issuedAt)}</p>}
      </div>

      <div className="slip-tear" aria-hidden="true" />

      <SlipStatus
        status={status}
        position={position}
        estimatedWaitTime={estimatedWaitTime}
        counterName={counterName}
      />

      {children && <div className="flex flex-wrap gap-2 px-6 pb-5">{children}</div>}
    </article>
  )
}

function SlipStatus({ status, position, estimatedWaitTime, counterName }) {
  if (status === 'CALLED') {
    return (
      <div className="m-3 rounded-md bg-amber px-4 py-4">
        <p className="font-display text-3xl font-bold text-ink">Go to {counterName || 'the counter'} now</p>
        <p className="text-[15px] text-ink/80">Your number has been called.</p>
      </div>
    )
  }

  if (status === 'IN_SERVICE') {
    return (
      <div className="m-3 rounded-md bg-signal-tint px-4 py-4">
        <p className="font-display text-3xl font-bold text-signal-dark">
          Being served{counterName ? ` at ${counterName}` : ''}
        </p>
      </div>
    )
  }

  if (status === 'WAITING') {
    return (
      <dl className="grid grid-cols-2 px-6 py-5">
        <div>
          <dt className="text-sm text-ink-soft">Your place in line</dt>
          <dd className="font-display text-4xl font-bold tabular-nums">
            {position === 1 ? 'Next' : position ?? '–'}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Estimated wait</dt>
          <dd className="font-display text-4xl font-bold">{formatMinutes(estimatedWaitTime)}</dd>
        </div>
      </dl>
    )
  }

  const closed = {
    COMPLETED: 'Served. Thanks for visiting.',
    CANCELLED: 'You cancelled this token.',
    SKIPPED: 'Missed: you were called but did not reach the counter.',
    EXPIRED: 'Expired at the end of the day.',
  }

  return <p className="px-6 py-5 text-ink-soft">{closed[status] || status}</p>
}
