'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { CalendarClock, RefreshCw } from 'lucide-react'
import type { PredictionResult } from '@/lib/db'
import { buildServiceHref } from '@/lib/utils'

export function PredictionClient({ serviceId }: { serviceId: string }) {
  const [prediction, setPrediction] = useState<PredictionResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadPrediction = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/prediction?service=${encodeURIComponent(serviceId)}`, {
        cache: 'no-store',
      })
      const body = (await res.json().catch(() => ({}))) as {
        prediction?: PredictionResult
        message?: string
      }
      if (!res.ok || !body.prediction) {
        setError(body.message || 'Could not compute wait prediction.')
        return
      }
      setPrediction(body.prediction)
    } catch {
      setError('Network error while analyzing queue conditions. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [serviceId])

  useEffect(() => {
    void loadPrediction()
  }, [loadPrediction])

  if (loading && !prediction) {
    return (
      <div className="queue-main">
        <div className="state-card" style={{ minHeight: 220, justifyContent: 'center' }}>
          <span className="eyebrow">AI Waiting-Time Prediction</span>
          <h2>Analyzing queue conditions…</h2>
          <p>Blending live queue counts with labelled 30-day demo history.</p>
        </div>
      </div>
    )
  }

  if (error || !prediction) {
    return (
      <div className="queue-main">
        <div className="state-card">
          <h2>Prediction unavailable</h2>
          <p>{error || 'Could not load prediction data.'}</p>
          <button type="button" className="nav-primary" onClick={() => void loadPrediction()}>
            Try again
          </button>
        </div>
      </div>
    )
  }

  const confidencePct = Math.round(prediction.confidence * 100)
  const crowdClass = prediction.crowd_level.toLowerCase()

  return (
    <div className="queue-main">
      <section className="panel-card" style={{ background: 'linear-gradient(125deg,#f1fafb 0%,#ffffff 55%,#eef8f8 100%)' }}>
        <div className="panel-header">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <span className="eyebrow">AI-Powered Waiting-Time Prediction</span>
            <span className="demo-pill">{prediction.prediction_source}</span>
            <span className={`crowd-badge ${crowdClass}`}>{prediction.crowd_level} crowd</span>
          </div>
          <button
            type="button"
            className="outline-action"
            style={{ minHeight: 36, padding: '0 12px', fontSize: 12.5 }}
            onClick={() => void loadPrediction()}
            disabled={loading}
          >
            <RefreshCw size={14} aria-hidden="true" /> Refresh
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 18 }}>
          <div style={{ fontSize: 'clamp(44px, 6vw, 68px)', fontWeight: 800, color: 'var(--teal)', letterSpacing: '-0.06em', lineHeight: 1 }}>
            {prediction.predicted_wait_time} min
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--navy)' }}>
            Range: {prediction.min_wait_time}–{prediction.max_wait_time} min
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 460 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600 }}>
            <span style={{ color: 'var(--muted)' }}>Estimate confidence</span>
            <span style={{ color: 'var(--navy)' }}>{confidencePct}%</span>
          </div>
          <div className="confidence-track" role="progressbar" aria-valuenow={confidencePct} aria-valuemin={0} aria-valuemax={100}>
            <div className="confidence-fill" style={{ width: `${confidencePct}%` }} />
          </div>
        </div>

        <p style={{ fontSize: 13.5, color: 'var(--muted)' }}>
          Rule-based estimate from demo historical data — not a guarantee.
        </p>
      </section>

      <section className="panel-card">
        <div className="panel-header">
          <h2>Signals used</h2>
          <span className="demo-pill">CONCEPTUAL INPUTS</span>
        </div>
        <div className="stat-grid">
          <div className="stat-card">
            <span className="stat-label">Queue length</span>
            <span className="stat-value">{prediction.inputs.waiting_count}</span>
            <span className="stat-sub">Waiting &amp; called</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Active counters</span>
            <span className="stat-value">{prediction.inputs.active_counters}</span>
            <span className="stat-sub">Currently open</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Average service time</span>
            <span className="stat-value">{prediction.inputs.average_service_time}m</span>
            <span className="stat-sub">Per token</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Crowd level</span>
            <span className="stat-value" style={{ fontSize: 22 }}>
              {prediction.inputs.crowd_level}
            </span>
            <span className="stat-sub">{prediction.inputs.historical_samples} hist. rows</span>
          </div>
        </div>
      </section>

      <section className="panel-card soft">
        <div className="panel-header">
          <h2>Why this range?</h2>
          <span className="demo-pill">DEMO HISTORICAL DATA</span>
        </div>
        <ul style={{ margin: 0, paddingLeft: 20, color: 'var(--muted)', fontSize: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {prediction.explanation.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <Link
          href={buildServiceHref('/recommendation', serviceId)}
          className="nav-primary large"
        >
          <CalendarClock size={16} aria-hidden="true" />
          View recommendation
        </Link>
        <Link href={buildServiceHref('/queue', serviceId)} className="nav-secondary large">
          Check queue
        </Link>
        <Link href="/services" className="outline-action">
          Change Service
        </Link>
      </div>
    </div>
  )
}
