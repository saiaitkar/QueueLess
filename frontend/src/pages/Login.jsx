import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { homeForRole, useAuth } from '../context/auth-context'
import { ErrorNote, Field, Spinner } from '../components/ui'

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const from = location.state?.from

  if (user) return <Navigate to={from || homeForRole(user.role)} replace />

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const loggedIn = await login(form.email, form.password)
      navigate(from || homeForRole(loggedIn.role), { replace: true })
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-4xl font-bold">Log in</h1>
      <p className="mt-2 text-ink-soft">Customers, counter staff and admins all log in here.</p>

      <form onSubmit={submit} className="panel mt-8 space-y-5 p-6" noValidate>
        <ErrorNote>{error}</ErrorNote>
        <Field label="Email" htmlFor="email">
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="input"
            value={form.email}
            onChange={update}
          />
        </Field>
        <Field label="Password" htmlFor="password">
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="input"
            value={form.password}
            onChange={update}
          />
        </Field>
        <button type="submit" className="btn btn-primary w-full py-3" disabled={busy || !form.email || !form.password}>
          {busy && <Spinner className="size-4" />}
          Log in
        </button>
      </form>

      <p className="mt-6 text-ink-soft">
        New here?{' '}
        <Link to="/register" state={location.state} className="font-semibold text-signal hover:underline">
          Create a customer account
        </Link>
      </p>
    </div>
  )
}
