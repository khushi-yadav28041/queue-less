'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bell, LogOut, Trash2 } from 'lucide-react'
import type { AccountData } from '@/lib/db'
import { buildServiceHref } from '@/lib/utils'

export function AccountClient({ initialData }: { initialData: AccountData }) {
  const router = useRouter()
  const [data, setData] = useState<AccountData | null>(initialData)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/account', { cache: 'no-store' })
      if (res.status === 401) {
        router.replace('/login?next=/account')
        return
      }
      if (!res.ok) throw new Error('failed')
      setData((await res.json()) as AccountData)
    } catch {
      setError('Account unavailable. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    setData(initialData)
  }, [initialData])

  const handleRemoveSaved = async (serviceId: string) => {
    setRemovingId(serviceId)
    try {
      const res = await fetch(`/api/account?service=${encodeURIComponent(serviceId)}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('failed')
      setData((prev) =>
        prev
          ? { ...prev, saved: prev.saved.filter((s) => s.service_id !== serviceId) }
          : prev
      )
    } catch {
      setError('Could not remove saved service. Please try again.')
    } finally {
      setRemovingId(null)
    }
  }

  const handleSignOut = async () => {
    await fetch('/api/auth', { method: 'DELETE' }).catch(() => undefined)
    router.replace('/login')
    router.refresh()
  }

  if (loading && !data) {
    return (
      <div className="dashboard-page">
        <div className="state-card">Loading your account…</div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="dashboard-page">
        <div className="state-card">
          <h2>Account unavailable</h2>
          <p>{error || 'Could not load your profile right now.'}</p>
          <button type="button" className="nav-primary" onClick={() => void reload()}>
            Try again
          </button>
        </div>
      </div>
    )
  }

  const memberSince = new Date(data.user.created_at).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  return (
    <div className="dashboard-page">
      <div className="admin-page-head">
        <div>
          <span className="eyebrow">Citizen Account</span>
          <h1 style={{ marginTop: 8 }}>{data.user.name}</h1>
          <p>
            {data.user.email}
            {data.user.phone ? ` · ${data.user.phone}` : ''} · Member since {memberSince}
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <span className="chip-teal">{data.user.role}</span>
          <button type="button" className="outline-action" onClick={handleSignOut}>
            <LogOut size={16} aria-hidden="true" /> Sign out
          </button>
        </div>
      </div>

      {error ? (
        <div className="error-banner" role="alert">
          {error}{' '}
          <button type="button" className="text-action" onClick={() => void reload()}>
            Try again
          </button>
        </div>
      ) : null}

      <section className="panel-card">
        <div className="panel-header">
          <h2>Current visit</h2>
          <span className="demo-pill">DEMO / EXAMPLE STATE</span>
        </div>
        {data.active ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
            <div>
              <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--navy)', letterSpacing: '-0.04em' }}>
                Token {data.active.token_number}
              </div>
              <p style={{ fontSize: 14, color: 'var(--muted)' }}>
                {data.active.service_name} · Position #{data.active.position} · Status:{' '}
                <strong>{data.active.status}</strong> · Est. wait {data.active.estimated_wait_time} min
                {data.active.counter_number ? ` · ${data.active.counter_number}` : ''}
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <Link
                href={buildServiceHref('/queue', data.active.service_id)}
                className="nav-primary"
              >
                Open live queue
              </Link>
              <Link href="/dashboard" className="nav-secondary">
                Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
            <p style={{ fontSize: 14, color: 'var(--muted)' }}>
              No active visit right now. Choose a service to view its live queue.
            </p>
            <Link href="/services" className="nav-primary">
              Find a service
            </Link>
          </div>
        )}
      </section>

      <div className="dashboard-grid">
        <section className="panel-card">
          <div className="panel-header">
            <h2>Saved services</h2>
            <Link href="/services" className="text-action" style={{ fontSize: 13 }}>
              Find a service
            </Link>
          </div>
          {data.saved.length === 0 ? (
            <p style={{ fontSize: 14, color: 'var(--muted)' }}>
              No saved services yet. Save services from the directory for quicker access.
            </p>
          ) : (
            <div className="admin-list">
              {data.saved.map((svc) => (
                <div key={svc.service_id} className="dashboard-visit-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, color: 'var(--navy)' }}>{svc.service_name}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                      {svc.category} · ~{svc.average_service_time} min
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Link
                      href={buildServiceHref('/queue', svc.service_id)}
                      className="text-action"
                      style={{ fontSize: 13 }}
                    >
                      Queue
                    </Link>
                    <button
                      type="button"
                      className="admin-btn danger"
                      aria-label={`Remove ${svc.service_name}`}
                      disabled={removingId === svc.service_id}
                      onClick={() => void handleRemoveSaved(svc.service_id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel-card">
          <div className="panel-header">
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Bell size={18} color="var(--teal)" aria-hidden="true" />
              Notifications
            </h2>
          </div>
          {data.notifications.length === 0 ? (
            <p style={{ fontSize: 14, color: 'var(--muted)' }}>No notifications yet.</p>
          ) : (
            <div className="admin-list">
              {data.notifications.map((n) => (
                <div key={n.id} className="dashboard-visit-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: 'var(--navy)' }}>
                    {!n.is_read ? (
                      <span
                        aria-label="Unread"
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 999,
                          background: 'var(--teal)',
                          display: 'inline-block',
                        }}
                      />
                    ) : null}
                    {n.title}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--muted)' }}>{n.body}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="panel-card">
        <div className="panel-header">
          <h2>Recent activity</h2>
        </div>
        {data.history.length === 0 ? (
          <p style={{ fontSize: 14, color: 'var(--muted)' }}>No completed visits recorded yet.</p>
        ) : (
          <div className="admin-list">
            {data.history.map((h) => (
              <div key={h.id} className="dashboard-visit-row">
                <div>
                  <strong style={{ color: 'var(--navy)' }}>{h.service_name}</strong>{' '}
                  <span style={{ color: 'var(--muted)' }}>· {h.token_number}</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                  Wait {h.wait_time}m · Service {h.service_time}m · {h.status}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <Link href="/dashboard" className="nav-primary">
          Citizen Dashboard
        </Link>
        <Link
          href={buildServiceHref('/prediction', data.active?.service_id ?? 'aadhaar-services')}
          className="nav-secondary"
        >
          Wait Prediction
        </Link>
        <Link
          href={buildServiceHref('/recommendation', data.active?.service_id ?? 'aadhaar-services')}
          className="nav-secondary"
        >
          Visit Recommendation
        </Link>
      </div>
    </div>
  )
}
