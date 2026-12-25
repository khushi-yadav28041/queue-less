'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CalendarClock, RefreshCw } from 'lucide-react'
import type { CitizenDashboardData } from '@/lib/db'
import type { RecommendationResult } from '@/lib/recommendations/recommendation-service'
import { buildServiceHref } from '@/lib/utils'

function statusChipLabel(status: 'WAITING' | 'CALLED' | 'SERVING', peopleAhead: number): string {
  if (status === 'SERVING') return 'Serving'
  if (status === 'CALLED' || peopleAhead <= 1) return 'Almost Your Turn'
  return 'Joined Queue'
}

export function DashboardClient({ initialData }: { initialData: CitizenDashboardData }) {
  const router = useRouter()
  const [data, setData] = useState<CitizenDashboardData>(initialData)
  const [rec, setRec] = useState<RecommendationResult | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadDashboard = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true)
      setError(null)
      try {
        const res = await fetch('/api/dashboard', { cache: 'no-store' })
        if (res.status === 401) {
          router.replace('/login?next=/dashboard')
          return
        }
        if (!res.ok) throw new Error('failed')
        const body = (await res.json()) as { dashboard: CitizenDashboardData }
        setData(body.dashboard)
      } catch {
        if (!silent) {
          setError('Dashboard unavailable')
        }
      } finally {
        if (!silent) setRefreshing(false)
      }
    },
    [router]
  )

  useEffect(() => {
    const id = window.setInterval(() => {
      void loadDashboard(true)
    }, 20_000)
    return () => window.clearInterval(id)
  }, [loadDashboard])

  useEffect(() => {
    const sid = data.suggested_service_id
    if (!sid) return
    let active = true
    fetch(`/api/recommendation?service=${encodeURIComponent(sid)}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null
        const body = (await res.json()) as { recommendation?: RecommendationResult }
        return body.recommendation ?? null
      })
      .then((r) => {
        if (active) setRec(r)
      })
      .catch(() => {
        // Recommendation card degrades gracefully.
      })
    return () => {
      active = false
    }
  }, [data.suggested_service_id])

  const active = data.active_visit
  const progress = active
    ? active.status === 'SERVING'
      ? 100
      : Math.max(
          10,
          Math.min(
            95,
            Math.round(
              ((Math.max(active.total_in_queue, 1) - active.people_ahead) /
                Math.max(active.total_in_queue, 1)) *
                100
            )
          )
        )
    : 0

  return (
    <div className="dashboard-page">
      <div className="admin-page-head">
        <div>
          <span className="eyebrow">Citizen Dashboard</span>
          <h1 style={{ marginTop: 8 }}>Your queue visit</h1>
          <p>Live status refreshes automatically every 20 seconds while you stay on this page.</p>
        </div>
        <button
          type="button"
          className="outline-action"
          onClick={() => void loadDashboard(false)}
          disabled={refreshing}
        >
          <RefreshCw size={15} aria-hidden="true" />
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {error ? (
        <div className="state-card">
          <h2>Dashboard unavailable</h2>
          <p>Could not refresh your visit details. Check your connection and try again.</p>
          <button type="button" className="nav-primary" onClick={() => void loadDashboard(false)}>
            Try Again
          </button>
        </div>
      ) : null}

      {active ? (
        <section className="dashboard-hero-card" aria-label="Active visit">
          <div className="dashboard-token-row">
            <div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                <span className="chip-teal">{statusChipLabel(active.status, active.people_ahead)}</span>
                <span className="demo-pill">DEMO / EXAMPLE STATE</span>
              </div>
              <div className="dashboard-token-value">{active.token_number}</div>
              <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--navy)', marginTop: 6 }}>
                {active.service_name}
              </p>
            </div>
            <Link
              href={buildServiceHref('/queue', active.service_id)}
              className="nav-primary large"
            >
              Open live queue
            </Link>
          </div>

          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-label">People ahead</span>
              <span className="stat-value">{active.people_ahead}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Estimated wait</span>
              <span className="stat-value teal">{active.estimated_wait_time} min</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Currently serving</span>
              <span className="stat-value" style={{ fontSize: 22 }}>
                {active.current_token ?? '—'}
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Counter</span>
              <span className="stat-value" style={{ fontSize: 20 }}>
                {active.counter_number ?? 'Pending'}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--muted)' }}>
              <span>Queue progress</span>
              <span>{progress}%</span>
            </div>
            <div className="dashboard-progress-track" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
              <div className="dashboard-progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </section>
      ) : (
        <section className="state-card">
          <span className="eyebrow">No Active Visit</span>
          <h2>No Active Visit</h2>
          <p>
            You are not currently holding a token in any service queue. Browse the directory to
            check wait times and join a queue.
          </p>
          <Link href="/services" className="nav-primary large">
            Browse Services
          </Link>
        </section>
      )}

      <div className="dashboard-grid">
        <section className="panel-card">
          <div className="panel-header">
            <h2>Recent Visits</h2>
          </div>
          {data.recent_visits.length === 0 ? (
            <p style={{ fontSize: 14, color: 'var(--muted)' }}>
              Your completed visits will appear here after staff close your token.
            </p>
          ) : (
            <div className="admin-list">
              {data.recent_visits.map((v) => (
                <div key={v.id} className="dashboard-visit-row">
                  <div>
                    <strong style={{ color: 'var(--navy)' }}>{v.service_name}</strong>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      {v.token_number} ·{' '}
                      {new Date(v.completed_at ?? v.joined_at).toLocaleDateString('en-IN')}
                    </div>
                  </div>
                  <span className="chip-muted">Wait {v.wait_time} min</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel-card soft">
          <div className="panel-header">
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <CalendarClock size={18} color="var(--teal)" aria-hidden="true" />
              Smart visit recommendation
            </h2>
          </div>
          {rec?.recommended_window ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span className="demo-pill" style={{ alignSelf: 'flex-start' }}>
                DEMO HISTORICAL DATA
              </span>
              <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--navy)', letterSpacing: '-0.04em' }}>
                {rec.recommended_window.start}–{rec.recommended_window.end}
              </div>
              <p style={{ fontSize: 14, color: 'var(--muted)' }}>
                {rec.service_name} · Expected{' '}
                {rec.recommended_window.expected_wait_min}–{rec.recommended_window.expected_wait_max}{' '}
                min · Confidence {rec.confidence}%
              </p>
              <Link
                href={buildServiceHref('/recommendation', rec.service_id)}
                className="text-action"
              >
                Open recommendation
              </Link>
            </div>
          ) : (
            <p style={{ fontSize: 14, color: 'var(--muted)' }}>
              {rec?.no_remaining_window
                ? 'All operating windows for today (09:00–18:00) have passed.'
                : 'Select a service to view its suggested visit window.'}
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
