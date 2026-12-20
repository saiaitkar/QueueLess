import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MonitorPlay, Pencil, Plus, Store } from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import { useToast } from '../../context/toast-context'
import { ActiveBadge, EmptyState, ErrorNote, Field, Modal, PageLoader, Spinner } from '../../components/ui'

const EMPTY = { name: '', description: '', address: '', contactNumber: '', email: '', openingHours: '' }

export default function CentersTab() {
  const toast = useToast()
  const [centers, setCenters] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null) // null | 'new' | center
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/centers')
      setCenters(data.serviceCenters)
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const open = (center) => {
    setEditing(center || 'new')
    setFormError('')
    setForm(center ? { ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, center[k] || ''])) } : EMPTY)
  }

  const close = useCallback(() => setEditing(null), [])

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      if (editing === 'new') {
        await api.post('/service-centers', form)
        toast.success(`${form.name} added`)
      } else {
        await api.put(`/service-centers/${editing._id}`, form)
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

  const toggle = async (center) => {
    try {
      await api.put(`/service-centers/${center._id}`, { isActive: !center.isActive })
      toast.success(center.isActive ? `${center.name} is now hidden from customers` : `${center.name} is open for tokens`)
      await load()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  if (error && !centers) return <ErrorNote onRetry={load}>{error}</ErrorNote>
  if (!centers) return <PageLoader />

  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-4">
        <p className="text-ink-soft">Inactive centers are hidden from customers and can't take tokens.</p>
        <button type="button" className="btn btn-primary shrink-0" onClick={() => open(null)}>
          <Plus className="size-4" aria-hidden="true" />
          Add center
        </button>
      </div>

      {centers.length === 0 ? (
        <EmptyState icon={Store} title="Add your first service center">
          A center is a physical place, like a hospital OPD or a municipal office. You'll add its services and counters next.
        </EmptyState>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead>
              <tr>
                <th className="table-head">Center</th>
                <th className="table-head">Address</th>
                <th className="table-head">Hours</th>
                <th className="table-head">Status</th>
                <th className="table-head text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {centers.map((center) => (
                <tr key={center._id}>
                  <td className="table-cell">
                    <span className="font-semibold">{center.name}</span>
                    {center.contactNumber && <span className="block text-sm text-ink-soft">{center.contactNumber}</span>}
                  </td>
                  <td className="table-cell max-w-xs text-ink-soft">{center.address}</td>
                  <td className="table-cell text-ink-soft">{center.openingHours || '–'}</td>
                  <td className="table-cell">
                    <ActiveBadge active={center.isActive} on="Open" off="Hidden" />
                  </td>
                  <td className="table-cell">
                    <div className="flex justify-end gap-1">
                      {center.isActive && (
                        <Link to={`/display/${center._id}`} target="_blank" className="btn btn-ghost btn-sm" title="Open display board">
                          <MonitorPlay className="size-4" aria-hidden="true" />
                          <span className="sr-only">Open display board for {center.name}</span>
                        </Link>
                      )}
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => open(center)}>
                        <Pencil className="size-4" aria-hidden="true" />
                        Edit
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggle(center)}>
                        {center.isActive ? 'Hide' : 'Open'}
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
        title={editing === 'new' ? 'Add service center' : 'Edit service center'}
        onClose={close}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={close}>
              Cancel
            </button>
            <button type="submit" form="center-form" className="btn btn-primary" disabled={saving || !form.name || !form.address}>
              {saving && <Spinner className="size-4" />}
              {editing === 'new' ? 'Add center' : 'Save changes'}
            </button>
          </>
        }
      >
        <form id="center-form" onSubmit={save} className="space-y-4">
          <ErrorNote>{formError}</ErrorNote>
          <Field label="Name" htmlFor="c-name">
            <input id="c-name" name="name" className="input" value={form.name} onChange={update} required />
          </Field>
          <Field label="Address" htmlFor="c-address">
            <input id="c-address" name="address" className="input" value={form.address} onChange={update} required />
          </Field>
          <Field label="Description (optional)" htmlFor="c-description">
            <textarea id="c-description" name="description" rows={2} className="input" value={form.description} onChange={update} />
          </Field>
          <Field label="Opening hours (optional)" htmlFor="c-hours" hint="Shown to customers, e.g. Mon-Sat, 9:00 AM - 6:00 PM">
            <input id="c-hours" name="openingHours" className="input" value={form.openingHours} onChange={update} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone (optional)" htmlFor="c-phone">
              <input id="c-phone" name="contactNumber" className="input" value={form.contactNumber} onChange={update} />
            </Field>
            <Field label="Email (optional)" htmlFor="c-email">
              <input id="c-email" name="email" type="email" className="input" value={form.email} onChange={update} />
            </Field>
          </div>
        </form>
      </Modal>
    </>
  )
}
