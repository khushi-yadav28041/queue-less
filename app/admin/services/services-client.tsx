'use client'

import { useState, type FormEvent } from 'react'

interface AdminServiceItem {
  id: number
  service_id: string
  service_name: string
  description: string
  category: string
  department: string
  required_documents: string[]
  keywords: string
  average_service_time: number
  popularity_level: string
  average_daily_visitors: number
  peak_hours: string
  demand_profile: string
  is_active: boolean
  waiting_count: number
  serving_count: number
  active_counters: number
  total_queue_rows: number
}

const EMPTY_FORM = {
  service_id: '',
  service_name: '',
  description: '',
  category: 'Identity',
  department: 'Citizen Services',
  average_service_time: 12,
  keywords: '',
  peak_hours: '10:00-13:00',
  is_active: true,
}

export function AdminServicesClient({
  initialServices,
  isAdmin,
}: {
  initialServices: AdminServiceItem[]
  isAdmin: boolean
}) {
  const [services, setServices] = useState<AdminServiceItem[]>(initialServices)
  const [editingSlug, setEditingSlug] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const startEdit = (svc: AdminServiceItem) => {
    setEditingSlug(svc.service_id)
    setError(null)
    setNotice(null)
    setForm({
      service_id: svc.service_id,
      service_name: svc.service_name,
      description: svc.description,
      category: svc.category,
      department: svc.department,
      average_service_time: svc.average_service_time,
      keywords: svc.keywords,
      peak_hours: svc.peak_hours,
      is_active: svc.is_active,
    })
  }

  const resetForm = () => {
    setEditingSlug(null)
    setForm(EMPTY_FORM)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setPending(true)
    try {
      const method = editingSlug ? 'PATCH' : 'POST'
      const res = await fetch('/api/admin/services', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          average_service_time: Number(form.average_service_time),
        }),
      })
      const body = (await res.json().catch(() => ({}))) as {
        services?: AdminServiceItem[]
        message?: string
      }
      if (!res.ok) {
        setError(body.message || 'Could not save service.')
        return
      }
      if (body.services) setServices(body.services)
      setNotice(editingSlug ? `Updated ${form.service_name}.` : `Created ${form.service_name}.`)
      resetForm()
    } catch {
      setError('Network error while saving service.')
    } finally {
      setPending(false)
    }
  }

  const handleToggleActive = async (svc: AdminServiceItem) => {
    setError(null)
    setNotice(null)
    setPending(true)
    try {
      const res = await fetch('/api/admin/services', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: svc.service_id,
          is_active: !svc.is_active,
        }),
      })
      const body = (await res.json().catch(() => ({}))) as {
        services?: AdminServiceItem[]
        message?: string
      }
      if (!res.ok) {
        setError(body.message || 'Could not update status.')
        return
      }
      if (body.services) setServices(body.services)
      setNotice(`${svc.service_name} is now ${!svc.is_active ? 'active' : 'paused'}.`)
    } finally {
      setPending(false)
    }
  }

  const handleDelete = async (svc: AdminServiceItem) => {
    setError(null)
    setNotice(null)
    setPending(true)
    try {
      const res = await fetch(
        `/api/admin/services?service=${encodeURIComponent(svc.service_id)}`,
        { method: 'DELETE' }
      )
      const body = (await res.json().catch(() => ({}))) as {
        services?: AdminServiceItem[]
        deactivated?: boolean
        message?: string
      }
      if (!res.ok) {
        setError(body.message || 'Could not remove service.')
        return
      }
      if (body.services) setServices(body.services)
      setNotice(
        body.deactivated
          ? `${svc.service_name} has historical/queue references, so it was soft-disabled instead of deleted.`
          : `${svc.service_name} was permanently deleted.`
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <div className="admin-page-head">
        <div>
          <span className="eyebrow">Service Catalog</span>
          <h1 style={{ marginTop: 6 }}>Manage services</h1>
          <p>
            {isAdmin
              ? 'Create, edit, pause, or remove services. Referenced services are soft-disabled to preserve queue history.'
              : 'Read-only view for staff accounts. Only administrators can create, edit, or remove services.'}
          </p>
        </div>
      </div>

      {notice ? <div className="info-banner">{notice}</div> : null}
      {error ? (
        <div className="error-banner" role="alert">
          {error}
        </div>
      ) : null}

      {isAdmin ? (
        <section className="admin-card">
          <div className="panel-header">
            <h2>{editingSlug ? `Edit service: ${editingSlug}` : 'Create new service'}</h2>
            {editingSlug ? (
              <button type="button" className="admin-btn" onClick={resetForm}>
                Cancel edit
              </button>
            ) : null}
          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="admin-form-grid">
              <div className="admin-field">
                <label htmlFor="svc-slug">Service slug</label>
                <input
                  id="svc-slug"
                  type="text"
                  value={form.service_id}
                  disabled={Boolean(editingSlug)}
                  onChange={(e) => setForm((p) => ({ ...p, service_id: e.target.value }))}
                  placeholder="passport-renewal"
                  required
                />
              </div>
              <div className="admin-field">
                <label htmlFor="svc-name">Service name</label>
                <input
                  id="svc-name"
                  type="text"
                  value={form.service_name}
                  onChange={(e) => setForm((p) => ({ ...p, service_name: e.target.value }))}
                  placeholder="Passport Renewal"
                  required
                />
              </div>
              <div className="admin-field">
                <label htmlFor="svc-cat">Category</label>
                <input
                  id="svc-cat"
                  type="text"
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  required
                />
              </div>
              <div className="admin-field">
                <label htmlFor="svc-dept">Department</label>
                <input
                  id="svc-dept"
                  type="text"
                  value={form.department}
                  onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                  required
                />
              </div>
              <div className="admin-field">
                <label htmlFor="svc-time">Average service time (1–240 min)</label>
                <input
                  id="svc-time"
                  type="number"
                  min={1}
                  max={240}
                  value={form.average_service_time}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, average_service_time: Number(e.target.value) }))
                  }
                  required
                />
              </div>
              <div className="admin-field">
                <label htmlFor="svc-peak">Peak hours</label>
                <input
                  id="svc-peak"
                  type="text"
                  value={form.peak_hours}
                  onChange={(e) => setForm((p) => ({ ...p, peak_hours: e.target.value }))}
                />
              </div>
            </div>

            <div className="admin-field">
              <label htmlFor="svc-desc">Description</label>
              <input
                id="svc-desc"
                type="text"
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Brief citizen-friendly summary of this desk."
                required
              />
            </div>

            <div className="admin-field">
              <label htmlFor="svc-keywords">Keywords (comma-separated)</label>
              <input
                id="svc-keywords"
                type="text"
                value={form.keywords}
                onChange={(e) => setForm((p) => ({ ...p, keywords: e.target.value }))}
                placeholder="passport,renewal,travel"
              />
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <button type="submit" className="admin-btn primary" disabled={pending}>
                {pending ? 'Saving…' : editingSlug ? 'Save changes' : 'Create service'}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="admin-card">
        <h2>All services ({services.length})</h2>
        {services.length === 0 ? (
          <p style={{ fontSize: 14, color: 'var(--muted)' }}>No services in the system</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Category</th>
                  <th>Avg Time</th>
                  <th>Queue</th>
                  <th>Status</th>
                  {isAdmin ? <th>Actions</th> : null}
                </tr>
              </thead>
              <tbody>
                {services.map((svc) => (
                  <tr key={svc.service_id}>
                    <td>
                      <strong style={{ color: 'var(--navy)' }}>{svc.service_name}</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{svc.service_id}</div>
                    </td>
                    <td>{svc.category}</td>
                    <td>{svc.average_service_time} min</td>
                    <td>
                      {svc.waiting_count} waiting · {svc.active_counters} counters
                    </td>
                    <td>
                      <span className={svc.is_active ? 'chip-teal' : 'chip-muted'}>
                        {svc.is_active ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    {isAdmin ? (
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="admin-btn"
                            disabled={pending}
                            onClick={() => startEdit(svc)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="admin-btn"
                            disabled={pending}
                            onClick={() => void handleToggleActive(svc)}
                          >
                            {svc.is_active ? 'Pause' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            className="admin-btn danger"
                            disabled={pending}
                            onClick={() => void handleDelete(svc)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
