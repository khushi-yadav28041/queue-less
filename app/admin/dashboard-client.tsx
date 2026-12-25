'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import { RefreshCw } from 'lucide-react'
import type { AdminOverviewData } from '@/lib/admin-queue'

export function AdminDashboardClient({
  initialOverview,
}: {
  initialOverview: AdminOverviewData
}) {
  const [overview, setOverview] = useState<AdminOverviewData>(initialOverview)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/queue?view=overview', { cache: 'no-store' })
      if (!res.ok) throw new Error('failed')
      const body = (await res.json()) as { overview: AdminOverviewData }
      setOverview(body.overview)
    } catch {
      setError('Dashboard unavailable')
    } finally {
      setLoading(false)
    }
  }, [])

  return (
    <>
      <div className="admin-page-head">
        <div>
          <span className="eyebrow">Office Overview</span>
          <h1 style={{ marginTop: 6 }}>Live Queue Overview</h1>
          <p>Monitor counter availability, waiting pressure, and recent queue activity.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="demo-pill">DEMO / EXAMPLE STATE</span>
          <button type="button" className="admin-btn" onClick={() => void refresh()} disabled={loading}>
            <RefreshCw size={14} aria-hidden="true" />
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
      </div>

      {error ? (
        <div className="state-card">
          <h2>Dashboard unavailable</h2>
          <p>Could not load office overview metrics right now.</p>
          <button type="button" className="nav-primary" onClick={() => void refresh()}>
            Try again
          </button>
        </div>
      ) : null}

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Active counters</span>
          <span className="stat-value">{overview.stats.active_counters}</span>
          <span className="stat-sub">
            {overview.stats.active_counters === 0 ? 'No active counters' : 'Available or busy'}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Currently serving</span>
          <span className="stat-value teal">{overview.stats.currently_serving}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Waiting now</span>
          <span className="stat-value">{overview.stats.waiting_now}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Completed today</span>
          <span className="stat-value">{overview.stats.completed_today}</span>
        </div>
      </div>

      <div className="admin-grid-2">
        <section className="admin-card">
          <div className="panel-header">
            <h2>Services under pressure</h2>
            <Link href="/admin/queue" className="text-action" style={{ fontSize: 13 }}>
              Manage queue
            </Link>
          </div>
          {overview.services_under_pressure.length === 0 ? (
            <p style={{ fontSize: 14, color: 'var(--muted)' }}>No active queues</p>
          ) : (
            <div className="admin-list">
              {overview.services_under_pressure.map((item) => (
                <div key={item.service_id} className="admin-list-row">
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--navy)' }}>{item.service_name}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                      {item.waiting} waiting · {item.active_counters} counters · ~{item.estimated_wait} min
                    </div>
                  </div>
                  <span className={`crowd-badge ${item.crowd_level.toLowerCase()}`}>
                    {item.crowd_level}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="admin-card">
          <div className="panel-header">
            <h2>Up Next</h2>
          </div>
          {overview.up_next.length === 0 ? (
            <p style={{ fontSize: 14, color: 'var(--muted)' }}>No active queues</p>
          ) : (
            <div className="admin-list">
              {overview.up_next.map((t) => (
                <div key={t.id} className="admin-list-row">
                  <div>
                    <strong style={{ color: 'var(--navy)' }}>{t.token_number}</strong>{' '}
                    <span style={{ color: 'var(--muted)', fontSize: 13 }}>· {t.service_name}</span>
                  </div>
                  <span className="chip-muted">#{t.position}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="admin-grid-2">
        <section className="admin-card">
          <h2>Operations</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <Link href="/admin/queue" className="admin-btn primary" style={{ textDecoration: 'none' }}>
              Open Queue Desk
            </Link>
            <Link href="/admin/services" className="admin-btn" style={{ textDecoration: 'none' }}>
              Manage Services
            </Link>
            <Link href="/admin/analytics" className="admin-btn" style={{ textDecoration: 'none' }}>
              Analytics Status
            </Link>
          </div>
        </section>

        <section className="admin-card">
          <h2>Queue activity</h2>
          {overview.audit_feed.length === 0 ? (
            <p style={{ fontSize: 14, color: 'var(--muted)' }}>No recent audit activity yet.</p>
          ) : (
            <div className="admin-list">
              {overview.audit_feed.slice(0, 8).map((a) => (
                <div key={a.id} className="admin-list-row">
                  <div style={{ fontSize: 13 }}>
                    <strong style={{ color: 'var(--navy)' }}>{a.action}</strong>{' '}
                    <span style={{ color: 'var(--muted)' }}>({a.entity_id})</span>
                  </div>
                  <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                    {a.actor_name || 'System'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
