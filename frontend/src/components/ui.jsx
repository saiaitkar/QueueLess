import { useEffect, useRef } from 'react'
import { CircleAlert, LoaderCircle, X } from 'lucide-react'
import { STATUS } from '../lib/format'

export function Logo({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
        <path
          fill="#0F6B52"
          d="M5 6a2 2 0 0 1 2-2h18a2 2 0 0 1 2 2v6a4 4 0 0 0 0 8v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a4 4 0 0 0 0-8z"
        />
        <path fill="#F4A300" d="M11 11h10v2.6h-3.6V22h-2.8v-8.4H11z" />
      </svg>
      <span className="font-display text-[22px] font-bold tracking-tight text-ink">QueueLess</span>
    </span>
  )
}

export function Spinner({ className = 'size-5' }) {
  return <LoaderCircle className={`animate-spin ${className}`} aria-hidden="true" />
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center gap-3 text-ink-soft" role="status">
      <Spinner />
      <span>{label}</span>
    </div>
  )
}

const TONE_CLASSES = {
  neutral: 'bg-ink/5 text-ink-soft',
  amber: 'bg-amber text-ink',
  signal: 'bg-signal-tint text-signal-dark',
  done: 'bg-signal-tint text-signal-dark',
  muted: 'bg-ink/5 text-ink-faint',
  danger: 'bg-danger-tint text-danger',
}

export function StatusBadge({ status }) {
  const meta = STATUS[status] || { label: status, tone: 'neutral' }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${TONE_CLASSES[meta.tone]}`}
    >
      {meta.label}
    </span>
  )
}

export function ActiveBadge({ active, on = 'Active', off = 'Inactive' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[13px] font-semibold ${
        active ? 'text-signal-dark' : 'text-ink-faint'
      }`}
    >
      <span className={`size-2 rounded-full ${active ? 'bg-signal' : 'bg-ink-faint/50'}`} />
      {active ? on : off}
    </span>
  )
}

export function ErrorNote({ children, onRetry }) {
  if (!children) return null
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg border border-danger/25 bg-danger-tint px-4 py-3 text-[15px] text-ink"
    >
      <CircleAlert className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden="true" />
      <div className="flex-1">{children}</div>
      {onRetry && (
        <button type="button" className="font-semibold text-danger underline" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-line bg-white/60 px-6 py-10 sm:items-center sm:text-center">
      {Icon && <Icon className="size-8 text-ink-faint" aria-hidden="true" />}
      <h3 className="text-xl font-semibold">{title}</h3>
      {children && <p className="max-w-md text-ink-soft">{children}</p>}
      {action}
    </div>
  )
}

export function PageHeader({ title, children, actions }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-4xl font-bold sm:text-[44px]">{title}</h1>
        {children && <p className="mt-2 max-w-2xl text-[17px] text-ink-soft">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Field({ label, hint, children, htmlFor }) {
  return (
    <div>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-sm text-ink-faint">{hint}</p>}
    </div>
  )
}

export function Modal({ open, title, onClose, children, footer }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const firstInput = dialogRef.current?.querySelector('input, select, textarea')
    firstInput?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-6">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="animate-flash-in relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:max-w-lg sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="text-2xl font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="btn btn-ghost btn-sm" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
      </div>
    </div>
  )
}
