import { useCallback, useEffect, useState } from 'react'
import { UserPlus, Users } from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import { useAuth } from '../../context/auth-context'
import { useToast } from '../../context/toast-context'
import { formatDateTime } from '../../lib/format'
import { ActiveBadge, EmptyState, ErrorNote, Field, Modal, PageLoader, Spinner } from '../../components/ui'

const EMPTY = { name: '', email: '', phone: '', password: '', role: 'staff' }

const ROLE_FILTERS = [
  { value: 'staff', label: 'Staff' },
  { value: 'admin', label: 'Admins' },
  { value: 'customer', label: 'Customers' },
  { value: '', label: 'Everyone' },
]

export default function PeopleTab() {
  const { user: me } = useAuth()
  const toast = useToast()
  const [users, setUsers] = useState(null)
  const [role, setRole] = useState('staff')
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/users', { params: role ? { role } : {} })
      setUsers(data.users)
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [role])

  useEffect(() => {
    load()
  }, [load])

  const close = useCallback(() => setAdding(false), [])
  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      const { data } = await api.post('/admin/users', form)
      toast.success(`${data.user.name} can now log in as ${data.user.role}`)
      setAdding(false)
      await load()
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const toggle = async (person) => {
    try {
      await api.patch(`/admin/users/${person._id}`, { isActive: !person.isActive })
      toast.success(person.isActive ? `${person.name} can no longer log in` : `${person.name} can log in again`)
      await load()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Show">
          {ROLE_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={role === f.value}
              onClick={() => setRole(f.value)}
              className={`btn btn-sm ${role === f.value ? 'bg-ink text-white' : 'btn-secondary'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setForm(EMPTY)
            setFormError('')
            setAdding(true)
          }}
        >
          <UserPlus className="size-4" aria-hidden="true" />
          Add staff member
        </button>
      </div>

      {error && !users ? (
        <ErrorNote onRetry={load}>{error}</ErrorNote>
      ) : !users ? (
        <PageLoader />
      ) : users.length === 0 ? (
        <EmptyState icon={Users} title="Nobody here yet">
          {role === 'staff'
            ? 'Add staff accounts, then assign each person to a counter in the Counters tab.'
            : 'People appear here once they have an account.'}
        </EmptyState>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse">
            <thead>
              <tr>
                <th className="table-head">Name</th>
                <th className="table-head">Role</th>
                <th className="table-head">Counter</th>
                <th className="table-head">Joined</th>
                <th className="table-head">Status</th>
                <th className="table-head text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((person) => (
                <tr key={person._id}>
                  <td className="table-cell">
                    <span className="font-semibold">{person.name}</span>
                    <span className="block text-sm text-ink-soft">{person.email}</span>
                  </td>
                  <td className="table-cell capitalize">{person.role}</td>
                  <td className="table-cell text-ink-soft">
                    {person.counter ? `${person.counter.name}, ${person.counter.centerName}` : '–'}
                  </td>
                  <td className="table-cell text-ink-soft">{formatDateTime(person.createdAt)}</td>
                  <td className="table-cell">
                    <ActiveBadge active={person.isActive} on="Can log in" off="Disabled" />
                  </td>
                  <td className="table-cell text-right">
                    {person._id !== me.id && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggle(person)}>
                        {person.isActive ? 'Disable' : 'Enable'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={adding}
        title="Add staff member"
        onClose={close}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={close}>
              Cancel
            </button>
            <button
              type="submit"
              form="staff-form"
              className="btn btn-primary"
              disabled={saving || !form.name || !form.email || form.password.length < 8}
            >
              {saving && <Spinner className="size-4" />}
              Create account
            </button>
          </>
        }
      >
        <form id="staff-form" onSubmit={save} className="space-y-4">
          <ErrorNote>{formError}</ErrorNote>
          <Field label="Full name" htmlFor="p-name">
            <input id="p-name" name="name" className="input" value={form.name} onChange={update} required />
          </Field>
          <Field label="Email" htmlFor="p-email" hint="They log in with this email.">
            <input id="p-email" name="email" type="email" className="input" value={form.email} onChange={update} required />
          </Field>
          <Field label="Phone (optional)" htmlFor="p-phone">
            <input id="p-phone" name="phone" type="tel" className="input" value={form.phone} onChange={update} />
          </Field>
          <Field label="Temporary password" htmlFor="p-password" hint="At least 8 characters. Share it with them privately.">
            <input
              id="p-password"
              name="password"
              type="text"
              autoComplete="off"
              className="input"
              value={form.password}
              onChange={update}
              required
            />
          </Field>
          <Field label="Role" htmlFor="p-role">
            <select id="p-role" name="role" className="input" value={form.role} onChange={update}>
              <option value="staff">Staff: serves customers at a counter</option>
              <option value="admin">Admin: manages everything</option>
            </select>
          </Field>
        </form>
      </Modal>
    </>
  )
}
