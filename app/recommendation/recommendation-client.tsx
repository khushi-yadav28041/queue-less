'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { RefreshCw } from 'lucide-react'
import type { RecommendationResult } from '@/lib/recommendations/recommendation-service'
import { buildServiceHref } from '@/lib/utils'

export function RecommendationClient({ serviceId }: { serviceId: string }) {
  const [rec, setRec] = useState<RecommendationResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/recommendation?service=${encodeURIComponent(serviceId)}`, {
        cache: 'no-store',
      })
      const body = (await res.json().catch(() => ({}))) as {
        recommendation?: RecommendationResult
        message?: string
      }
      if (!res.ok || !body.recommendation) {
        setError(body.message || 'Could not load visit-window recommendation.')
        return
      }
      setRec(body.recommendation)
    } catch {
      setError('Network error while checking visit windows. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [serviceId])

  useEffect(() => {
    void load()
  }, [load])

  if (loading && !rec) {
    return (
      <div className="queue-main">
        <div className="state-card" style={{ minHeight: 220, justifyContent: 'center' }}>
          <span className="eyebrow">Smart Visit Recommendation</span>
          <h2>Finding the calmest window…</h2>
          <p>Checking remaining 30-minute windows between 09:00 and 18:00.</p>
        </div>
      </div>
    )
  }

  if (error || !rec) {
    return (
      <div className="queue-main">
        <div className="state-card">
          <h2>Recommendation unavailable</h2>
          <p>{error || 'Could not load recommendations right now.'}</p>
          <button type="button" className="nav-primary" onClick={() => void load()}>
            Try again
          </button>
        </div>
      </div>
    )
  }

  const win = rec.recommended_window

  return (
    <div className="queue-main">
      {rec.no_remaining_window || !win ? (
        <section className="state-card">
          <span className="demo-pill">DEMO / EXAMPLE STATE</span>
          <h2>No remaining window today</h2>
          <p>
            All 30-minute operating windows between 09:00 and 18:00 have already passed for today.
            Please check back tomorrow morning for fresh suggestions.
          </p>
        </section>
      ) : (
        <section
          className="panel-card"
          style={{
            background: 'linear-gradient(125deg,#f1fafb 0%,#ffffff 55%,#eef8f8 100%)',
          }}
        >
          <div className="panel-header">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <span className="eyebrow">Best Window Today</span>
              <span className="demo-pill">DEMO HISTORICAL DATA</span>
              <span className={`crowd-badge ${win.crowd_level.toLowerCase()}`}>
                {win.crowd_level} crowd
              </span>
            </div>
            <button
              type="button"
              className="outline-action"
              style={{ minHeight: 36, padding: '0 12px', fontSize: 12.5 }}
              onClick={() => void load()}
            >
              <RefreshCw size={14} aria-hidden="true" /> Refresh
            </button>
          </div>

          <div
            style={{
              fontSize: 'clamp(36px, 5vw, 56px)',
              fontWeight: 800,
              color: 'var(--navy)',
              letterSpacing: '-0.055em',
              lineHeight: 1.05,
            }}
          >
            {win.start}–{win.end}
          </div>

          <p style={{ fontSize: 16, color: 'var(--muted)' }}>
            Expected wait:{' '}
            <strong style={{ color: 'var(--teal)' }}>
              {win.expected_wait_min}–{win.expected_wait_max} min
            </strong>{' '}
            · Confidence: <strong style={{ color: 'var(--navy)' }}>{rec.confidence}%</strong>
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 460 }}>
            <div
              className="confidence-track"
              role="progressbar"
              aria-valuenow={rec.confidence}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="confidence-fill" style={{ width: `${rec.confidence}%` }} />
            </div>
          </div>
        </section>
      )}

      <div className="admin-grid-2">
        <section className="panel-card">
          <div className="panel-header">
            <h2>Current vs suggested</h2>
          </div>
          <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <div className="stat-card">
              <span className="stat-label">Now</span>
              <span className="stat-value" style={{ fontSize: 24 }}>
                {rec.current_comparison.estimated_wait_time} min
              </span>
              <span className="stat-sub">
                {rec.current_comparison.waiting_count} waiting · {rec.current_comparison.crowd_level}
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Suggested window</span>
              <span className="stat-value teal" style={{ fontSize: 24 }}>
                {win ? `${win.expected_wait_min}–${win.expected_wait_max}m` : 'Closed'}
              </span>
              <span className="stat-sub">
                {win ? `${win.start}–${win.end} · ${win.crowd_level}` : 'Next day 09:00–18:00'}
              </span>
            </div>
          </div>
        </section>

        <section className="panel-card soft">
          <div className="panel-header">
            <h2>Why this window?</h2>
          </div>
          <ul
            style={{
              margin: 0,
              paddingLeft: 20,
              color: 'var(--muted)',
              fontSize: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            {rec.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <Link href="/dashboard" className="nav-primary large">
          Continue to My Dashboard
        </Link>
        <Link href={buildServiceHref('/queue', serviceId)} className="nav-secondary large">
          Check Queue
        </Link>
        <Link href="/services" className="outline-action">
          Choose Another Service
        </Link>
      </div>
    </div>
  )
}
