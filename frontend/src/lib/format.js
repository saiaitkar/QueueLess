export const STATUS = {
  WAITING: { label: 'Waiting', tone: 'neutral' },
  CALLED: { label: 'Called', tone: 'amber' },
  IN_SERVICE: { label: 'Being served', tone: 'signal' },
  COMPLETED: { label: 'Completed', tone: 'done' },
  CANCELLED: { label: 'Cancelled', tone: 'muted' },
  SKIPPED: { label: 'Missed', tone: 'danger' },
  EXPIRED: { label: 'Expired', tone: 'muted' },
}

export const ACTIVE_STATUSES = ['WAITING', 'CALLED', 'IN_SERVICE']

export function formatMinutes(minutes) {
  const m = Math.max(0, Math.round(minutes || 0))
  if (m === 0) return 'Any moment'
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest ? `${h} h ${rest} min` : `${h} h`
}

export function formatTime(value) {
  if (!value) return ''
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function formatDateTime(value) {
  if (!value) return ''
  return new Date(value).toLocaleString([], {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function minutesSince(value, now = Date.now()) {
  if (!value) return 0
  return Math.max(0, Math.floor((now - new Date(value).getTime()) / 60000))
}

// "G-004" -> "G 4", which text-to-speech reads naturally
export function spokenToken(displayNumber = '') {
  const [prefix, number] = displayNumber.includes('-')
    ? displayNumber.split('-')
    : ['', displayNumber]
  return `${prefix.split('').join(' ')} ${Number(number) || number}`.trim()
}
