import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { homeForRole, useAuth } from '../context/auth-context'
import { useToast } from '../context/toast-context'
import { ErrorNote, Field, Spinner } from '../components/ui'

export default function Register() {
  const { user, register } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const from = location.state?.from

  if (user) return <Navigate to={from || homeForRole(user.role)} replace />

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')

    if (form.password.length < 8) {
      setError('Password must contain at least 8 characters')
      return
    }
    if (form.password !== form.confirm) {
      setError('The two passwords do not match')
      return
    }

    setBusy(true)
    try {
      await register({
        name: form.name,
        email: form.email,
        phone: form.phone,
        password: form.password,
      })
      toast.success('Account created. You can book a token now.')
      navigate(from || '/centers', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-4xl font-bold">Create your account</h1>
      <p className="mt-2 text-ink-soft">You need an account to book tokens and get called.</p>

      <form onSubmit={submit} className="panel mt-8 space-y-5 p-6" noValidate>
        <ErrorNote>{error}</ErrorNote>
        <Field label="Full name" htmlFor="name">
          <input id="name" name="name" autoComplete="name" required className="input" value={form.name} onChange={update} />
        </Field>
        <Field label="Email" htmlFor="email">
          <input id="email" name="email" type="email" autoComplete="email" required className="input" value={form.email} onChange={update} />
        </Field>
        <Field label="Phone (optional)" htmlFor="phone" hint="Staff may use it to reach you if you miss your turn.">
          <input id="phone" name="phone" type="tel" autoComplete="tel" className="input" value={form.phone} onChange={update} />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 8 characters.">
          <input id="password" name="password" type="password" autoComplete="new-password" required className="input" value={form.password} onChange={update} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm">
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className="input" value={form.confirm} onChange={update} />
        </Field>
        <button
          type="submit"
          className="btn btn-primary w-full py-3"
          disabled={busy || !form.name || !form.email || !form.password || !form.confirm}
        >
          {busy && <Spinner className="size-4" />}
          Create account
        </button>
      </form>

      <p className="mt-6 text-ink-soft">
        Already registered?{' '}
        <Link to="/login" state={location.state} className="font-semibold text-signal hover:underline">
          Log in
        </Link>
      </p>
    </div>
  )
}
