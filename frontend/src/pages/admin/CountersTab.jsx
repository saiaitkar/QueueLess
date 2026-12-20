import { useCallback, useEffect, useMemo, useState } from 'react'
import { Headset, Pencil, Plus, Trash2 } from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import { useToast } from '../../context/toast-context'
import { ActiveBadge, EmptyState, ErrorNote, Field, Modal, PageLoader, Spinner } from '../../components/ui'

const EMPTY = { serviceCenter: '', service: '', counterNumber: '', name: '', assignedStaff: '' }

export default function CountersTab() {
  const toast = useToast()
  const [centers, setCenters] = useState(null)
  const [services, setServices] = useState([])
  const [counters, setCounters] = useState([])
  const [staff, setStaff] = useState([])
  const [centerFilter, setCenterFilter] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    try {
      const [c, s, k, u] = await Promise.all([
        api.get('/admin/centers'),
        api.get('/admin/services'),
        api.get('/admin/counters', { params: centerFilter ? { centerId: centerFilter } : {} }),
        api.get('/admin/users', { params: { role: 'staff' } }),
      ])
      setCenters(c.data.serviceCenters)
      setServices(s.data.services)
      setCounters(k.data.counters)
      setStaff(u.data.users.filter((user) => user.isActive))
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [centerFilter])

  useEffect(() => {
    load()
  }, [load])

  const activeCenters = useMemo(() => (centers || []).filter((c) => c.isActive), [centers])
  const servicesForForm = services.filter(
    (s) => s.serviceCenter?._id === form.serviceCenter && (s.isActive || s._id === form.service),
  )

  const open = (counter) => {
    setFormError('')
    if (counter) {
      setEditing(counter)
      setForm({
        serviceCenter: counter.serviceCenter?._id || '',
        service: counter.service?._id || '',
        counterNumber: counter.counterNumber,
        name: counter.name,
        assignedStaff: counter.assignedStaff?._id || '',
      })
    } else {
      const centerId = centerFilter || activeCenters[0]?._id || ''
      const firstService = services.find((s) => s.serviceCenter?._id === centerId && s.isActive)
      setEditing('new')
      setForm({ ...EMPTY, serviceCenter: centerId, service: firstService?._id || '' })
    }
  }

  const close = useCallback(() => setEditing(null), [])

  const update = (e) => {
    const { name, value } = e.target
    setForm((f) => {
      const next = { ...f, [name]: value }
      if (name === 'serviceCenter') {
        next.service = services.find((s) => s.serviceCenter?._id === value && s.isActive)?._id || ''
      }
      return next
    })
  }

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      if (editing === 'new') {
        await api.post('/admin/counters', {
          serviceCenter: form.serviceCenter,
          service: form.service,
          counterNumber: form.counterNumber === '' ? undefined : Number(form.counterNumber),
          name: form.name || undefined,
          assignedStaff: form.assignedStaff || undefined,
        })
        toast.success('Counter added')
      } else {
        await api.put(`/admin/counters/${editing._id}`, {
          service: form.service,
          counterNumber: Number(form.counterNumber),
          name: form.name,
          assignedStaff: form.assignedStaff || null,
        })
        toast.success('Changes saved')
      }
      setEditing(null)
      await load()
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const toggle = async (counter) => {
    try {
      await api.put(`/admin/counters/${counter._id}`, { isActive: !counter.isActive })
      toast.success(counter.isActive ? `${counter.name} closed` : `${counter.name} opened`)
      await load()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const remove = async (counter) => {
    if (!window.confirm(`Delete ${counter.name} at ${counter.serviceCenter?.name}? This can't be undone.`)) return
    try {
      await api.delete(`/admin/counters/${counter._id}`)
      toast.success(`${counter.name} deleted`)
      await load()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  if (error && !centers) return <ErrorNote onRetry={load}>{error}</ErrorNote>
  if (!centers) return <PageLoader />

  const canAdd = activeCenters.length > 0 && services.some((s) => s.isActive)

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <label className="block w-full max-w-xs">
          <span className="field-label">Center</span>
          <select className="input" value={centerFilter} onChange={(e) => setCenterFilter(e.target.value)}>
            <option value="">All centers</option>
            {centers.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => open(null)}
          disabled={!canAdd}
          title={canAdd ? undefined : 'Add a center and a service first'}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add counter
        </button>
      </div>

      {counters.length === 0 ? (
        <EmptyState icon={Headset} title="No counters yet">
          {canAdd
            ? 'A counter is a desk where a staff member serves one service. Add one and assign a staff member to it.'
            : 'Add a center and at least one service first, then create counters for them.'}
        </EmptyState>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse">
            <thead>
              <tr>
                <th className="table-head">Counter</th>
                <th className="table-head">Center</th>
                <th className="table-head">Serves</th>
                <th className="table-head">Staff</th>
                <th className="table-head">Status</th>
                <th className="table-head text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {counters.map((counter) => (
                <tr key={counter._id}>
                  <td className="table-cell font-semibold">{counter.name}</td>
                  <td className="table-cell text-ink-soft">{counter.serviceCenter?.name}</td>
                  <td className="table-cell">{counter.service?.name || '–'}</td>
                  <td className="table-cell">
                    {counter.assignedStaff ? counter.assignedStaff.name : <span className="text-danger">Nobody assigned</span>}
                  </td>
                  <td className="table-cell">
                    <ActiveBadge active={counter.isActive} on="Open" off="Closed" />
                  </td>
                  <td className="table-cell">
                    <div className="flex justify-end gap-1">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => open(counter)}>
                        <Pencil className="size-4" aria-hidden="true" />
                        Edit
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggle(counter)}>
                        {counter.isActive ? 'Close' : 'Open'}
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => remove(counter)}>
                        <Trash2 className="size-4" aria-hidden="true" />
                        <span className="sr-only">Delete {counter.name}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        title={editing === 'new' ? 'Add counter' : `Edit ${editing?.name || 'counter'}`}
        onClose={close}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={close}>
              Cancel
            </button>
            <button type="submit" form="counter-form" className="btn btn-primary" disabled={saving || !form.service}>
              {saving && <Spinner className="size-4" />}
              {editing === 'new' ? 'Add counter' : 'Save changes'}
            </button>
          </>
        }
      >
        <form id="counter-form" onSubmit={save} className="space-y-4">
          <ErrorNote>{formError}</ErrorNote>
          {editing === 'new' && (
            <Field label="Center" htmlFor="k-center">
              <select id="k-center" name="serviceCenter" className="input" value={form.serviceCenter} onChange={update}>
                {activeCenters.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Service this counter serves" htmlFor="k-service">
            <select id="k-service" name="service" className="input" value={form.service} onChange={update}>
              {servicesForForm.length === 0 && <option value="">This center has no services yet</option>}
              {servicesForForm.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Counter number"
              htmlFor="k-number"
              hint={editing === 'new' ? 'Leave empty for the next free number.' : undefined}
            >
              <input
                id="k-number"
                name="counterNumber"
                type="number"
                min={1}
                className="input"
                value={form.counterNumber}
                onChange={update}
              />
            </Field>
            <Field label="Name on screens" htmlFor="k-name" hint={editing === 'new' ? 'Default: Counter <number>' : undefined}>
              <input id="k-name" name="name" className="input" value={form.name} onChange={update} />
            </Field>
          </div>
          <Field
            label="Staff member"
            htmlFor="k-staff"
            hint="A staff member works at one counter. Choosing someone moves them here."
          >
            <select id="k-staff" name="assignedStaff" className="input" value={form.assignedStaff} onChange={update}>
              <option value="">Nobody yet</option>
              {staff.map((person) => (
                <option key={person._id} value={person._id}>
                  {person.name}
                  {person.counter && person.counter._id !== editing?._id
                    ? ` (now at ${person.counter.name}, ${person.counter.centerName})`
                    : ''}
                </option>
              ))}
            </select>
          </Field>
        </form>
      </Modal>
    </>
  )
}
