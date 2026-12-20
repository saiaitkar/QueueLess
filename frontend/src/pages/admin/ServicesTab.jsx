import { useCallback, useEffect, useState } from 'react'
import { ListOrdered, Pencil, Plus } from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import { useToast } from '../../context/toast-context'
import { ActiveBadge, EmptyState, ErrorNote, Field, Modal, PageLoader, Spinner } from '../../components/ui'

const EMPTY = { serviceCenter: '', name: '', prefix: '', averageServiceTime: 10, description: '' }

export default function ServicesTab() {
  const toast = useToast()
  const [centers, setCenters] = useState(null)
  const [services, setServices] = useState([])
  const [centerFilter, setCenterFilter] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    try {
      const [c, s] = await Promise.all([
        api.get('/admin/centers'),
        api.get('/admin/services', { params: centerFilter ? { centerId: centerFilter } : {} }),
      ])
      setCenters(c.data.serviceCenters)
      setServices(s.data.services)
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [centerFilter])

  useEffect(() => {
    load()
  }, [load])

  const activeCenters = (centers || []).filter((c) => c.isActive)

  const open = (service) => {
    setEditing(service || 'new')
    setFormError('')
    setForm(
      service
        ? {
            serviceCenter: service.serviceCenter?._id || '',
            name: service.name,
            prefix: service.prefix || '',
            averageServiceTime: service.averageServiceTime,
            description: service.description || '',
          }
        : { ...EMPTY, serviceCenter: centerFilter || activeCenters[0]?._id || '' },
    )
  }

  const close = useCallback(() => setEditing(null), [])
  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError('')
    const payload = {
      name: form.name,
      prefix: form.prefix,
      averageServiceTime: Number(form.averageServiceTime),
      description: form.description,
    }
    try {
      if (editing === 'new') {
        await api.post('/services', { ...payload, serviceCenter: form.serviceCenter })
        toast.success(`${form.name} added`)
      } else {
        await api.put(`/services/${editing._id}`, payload)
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

  const toggle = async (service) => {
    try {
      await api.put(`/services/${service._id}`, { isActive: !service.isActive })
      toast.success(service.isActive ? `${service.name} stopped taking tokens` : `${service.name} is taking tokens`)
      await load()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  if (error && !centers) return <ErrorNote onRetry={load}>{error}</ErrorNote>
  if (!centers) return <PageLoader />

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
          disabled={activeCenters.length === 0}
          title={activeCenters.length === 0 ? 'Add a center first' : undefined}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add service
        </button>
      </div>

      {services.length === 0 ? (
        <EmptyState icon={ListOrdered} title={activeCenters.length ? 'No services yet' : 'Add a center first'}>
          {activeCenters.length
            ? 'A service is something customers queue for, like "Pharmacy" or "Property Tax". Each one has its own line and token numbers.'
            : 'Services belong to a service center. Add a center in the Centers tab.'}
        </EmptyState>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse">
            <thead>
              <tr>
                <th className="table-head">Service</th>
                <th className="table-head">Center</th>
                <th className="table-head">Token letter</th>
                <th className="table-head">Time per customer</th>
                <th className="table-head">Status</th>
                <th className="table-head text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {services.map((service) => (
                <tr key={service._id}>
                  <td className="table-cell font-semibold">{service.name}</td>
                  <td className="table-cell text-ink-soft">{service.serviceCenter?.name}</td>
                  <td className="table-cell font-display text-xl font-bold">{service.prefix || '–'}</td>
                  <td className="table-cell tabular-nums">{service.averageServiceTime} min</td>
                  <td className="table-cell">
                    <ActiveBadge active={service.isActive} on="Taking tokens" off="Paused" />
                  </td>
                  <td className="table-cell">
                    <div className="flex justify-end gap-1">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => open(service)}>
                        <Pencil className="size-4" aria-hidden="true" />
                        Edit
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggle(service)}>
                        {service.isActive ? 'Pause' : 'Resume'}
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
        title={editing === 'new' ? 'Add service' : 'Edit service'}
        onClose={close}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={close}>
              Cancel
            </button>
            <button
              type="submit"
              form="service-form"
              className="btn btn-primary"
              disabled={saving || !form.name || !form.serviceCenter}
            >
              {saving && <Spinner className="size-4" />}
              {editing === 'new' ? 'Add service' : 'Save changes'}
            </button>
          </>
        }
      >
        <form id="service-form" onSubmit={save} className="space-y-4">
          <ErrorNote>{formError}</ErrorNote>
          {editing === 'new' && (
            <Field label="Center" htmlFor="s-center">
              <select id="s-center" name="serviceCenter" className="input" value={form.serviceCenter} onChange={update}>
                {activeCenters.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Service name" htmlFor="s-name">
            <input id="s-name" name="name" className="input" value={form.name} onChange={update} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Token letter" htmlFor="s-prefix" hint="Tokens look like A-001. Leave empty to use the first letter of the name.">
              <input id="s-prefix" name="prefix" maxLength={3} className="input uppercase" value={form.prefix} onChange={update} />
            </Field>
            <Field label="Minutes per customer" htmlFor="s-time" hint="Used to estimate waiting times.">
              <input
                id="s-time"
                name="averageServiceTime"
                type="number"
                min={1}
                max={480}
                className="input"
                value={form.averageServiceTime}
                onChange={update}
              />
            </Field>
          </div>
          <Field label="Description (optional)" htmlFor="s-description">
            <textarea id="s-description" name="description" rows={2} className="input" value={form.description} onChange={update} />
          </Field>
        </form>
      </Modal>
    </>
  )
}
