'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react'
import type { ActiveVisit, JoinQueueResult, QueueSnapshot } from '@/lib/db'
import { buildServiceHref } from '@/lib/utils'

interface UserSummary {
  id: number
  name: string
  role: 'CITIZEN' | 'ADMIN' | 'STAFF'
}

export function QueueClient({
  serviceId,
  initialSnapshot,
  initialActiveVisit,
  initialUser,
}: {
  serviceId: string
  initialSnapshot: QueueSnapshot
  initialActiveVisit: ActiveVisit | null
  initialUser: UserSummary | null
}) {
  const [snapshot, setSnapshot] = useState<QueueSnapshot>(initialSnapshot)
  const [activeVisit, setActiveVisit] = useState<ActiveVisit | null>(initialActiveVisit)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState<string | null>(null)
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)
  const [joinedResult, setJoinedResult] = useState<JoinQueueResult | null>(null)

  const refresh = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true)
      setRefreshError(null)
      try {
        const res = await fetch(`/api/queue?service=${encodeURIComponent(serviceId)}`, {
          cache: 'no-store',
        })
        if (!res.ok) {
          throw new Error('Could not refresh queue status.')
        }
        const data = (await res.json()) as {
          snapshot: QueueSnapshot
          active_visit: ActiveVisit | null
        }
        setSnapshot(data.snapshot)
        setActiveVisit(data.active_visit)
      } catch {
        if (!silent) {
          setRefreshError('Could not refresh live queue status. Showing last snapshot.')
        }
      } finally {
        if (!silent) setRefreshing(false)
      }
    },
    [serviceId]
  )

  useEffect(() => {
    const id = window.setInterval(() => {
      void refresh(true)
    }, 25_000)
    return () => window.clearInterval(id)
  }, [refresh])

  const handleJoin = async () => {
    setJoining(true)
    setJoinError(null)
    try {
      const res = await fetch('/api/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service_id: serviceId }),
      })
      const body = (await res.json().catch(() => ({}))) as {
        queue?: JoinQueueResult
        message?: string
      }
      if (!res.ok || !body.queue) {
        setJoinError(body.message || 'Unable to join the queue right now.')
        return
      }
      setJoinedResult(body.queue)
      setSnapshot(body.queue.snapshot)
      setActiveVisit({
        id: body.queue.id,
        service_id: body.queue.service_id,
        service_name: body.queue.service_name,
        category: snapshot.category,
        department: snapshot.department,
        token_number: body.queue.token_number,
        status: 'WAITING',
        position: body.queue.position,
        people_ahead: Math.max(0, body.queue.position - 1),
        estimated_wait_time: body.queue.estimated_wait_time,
        current_token: body.queue.snapshot.current_token,
        counter_number: null,
        joined_at: body.queue.joined_at,
        total_in_queue: body.queue.snapshot.total_in_queue,
      })
    } catch {
      setJoinError('Network error while joining the queue. Please try again.')
    } finally {
      setJoining(false)
    }
  }

  const isInThisQueue = activeVisit?.service_id === serviceId
  const isInAnotherQueue = Boolean(activeVisit && activeVisit.service_id !== serviceId)
  const loginNext = `/login?next=${encodeURIComponent(buildServiceHref('/queue', serviceId))}`
  const crowdClass = snapshot.crowd_level.toLowerCase()
  const updatedTime = new Date(snapshot.last_updated).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div className="queue-main">
      {refreshError ? (
        <div className="error-banner" role="alert">
          {refreshError}
        </div>
      ) : null}

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">People waiting</span>
          <span className="stat-value">{snapshot.waiting_count}</span>
          <span className="stat-sub">Waiting &amp; called</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Active counters</span>
          <span className="stat-value">{snapshot.active_counters}</span>
          <span className="stat-sub">
            {snapshot.active_counters === 0 ? 'No active counters' : 'Open right now'}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Currently serving</span>
          <span className="stat-value" style={{ fontSize: 24 }}>
            {snapshot.current_token ?? '—'}
          </span>
          <span className="stat-sub">
            {snapshot.now_serving.find((s) => s.status === 'SERVING')?.counter_number ??
              (snapshot.current_token ? 'Assigned desk' : 'No token serving')}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Estimated wait</span>
          <span className="stat-value teal">{snapshot.estimated_wait_time} min</span>
          <span className="stat-sub">Avg {snapshot.average_service_time} min/visit</span>
        </div>
      </div>

      <section className="panel-card" aria-label="Current queue tokens">
        <div className="panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2>Current Queue</h2>
            <span className={`crowd-badge ${crowdClass}`}>{snapshot.crowd_level} crowd</span>
            <span className="demo-pill">DEMO / EXAMPLE STATE</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Updated {updatedTime}</span>
            <button
              type="button"
              className="outline-action"
              style={{ minHeight: 36, padding: '0 12px', fontSize: 12.5 }}
              onClick={() => void refresh(false)}
              disabled={refreshing}
            >
              <RefreshCw size={14} aria-hidden="true" />
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <p style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--muted)', marginBottom: 8 }}>
              Now serving &amp; called
            </p>
            {snapshot.now_serving.length === 0 ? (
              <p style={{ fontSize: 14, color: 'var(--muted)' }}>No active counters serving a token right now.</p>
            ) : (
              <div className="token-list">
                {snapshot.now_serving.map((item) => (
                  <span key={`${item.status}-${item.token_number}`} className="token-pill serving">
                    <span>{item.token_number}</span>
                    <span style={{ fontWeight: 500, fontSize: 12 }}>
                      {item.status === 'SERVING' ? 'Serving' : 'Called'}
                      {item.counter_number ? ` · ${item.counter_number}` : ''}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <p style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--muted)', marginBottom: 8 }}>
              Next tokens waiting
            </p>
            {snapshot.next_tokens.length === 0 ? (
              <p style={{ fontSize: 14, color: 'var(--muted)' }}>No active queues waiting behind the current counter.</p>
            ) : (
              <div className="token-list">
                {snapshot.next_tokens.map((item) => (
                  <span key={item.token_number} className="token-pill">
                    <span>{item.token_number}</span>
                    <span style={{ fontWeight: 500, fontSize: 12, color: 'var(--muted)' }}>
                      #{item.position}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="panel-card soft" aria-label="Join queue">
        <div className="panel-header">
          <h2>Join this queue</h2>
          <span className="live-label">
            <span className="pulse-dot" aria-hidden="true" />
            Prototype Queue
          </span>
        </div>

        {joinedResult ? (
          <div className="info-banner" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <CheckCircle2 size={18} color="var(--teal)" aria-hidden="true" />
              You joined the queue! Token {joinedResult.token_number}
            </div>
            <p style={{ fontSize: 14 }}>
              Position <strong>#{joinedResult.position}</strong> · Estimated wait{' '}
              <strong>{joinedResult.estimated_wait_time} min</strong> (demo estimate).
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <Link
                href={buildServiceHref('/prediction', serviceId)}
                className="nav-primary"
              >
                View Prediction
              </Link>
              <Link href="/dashboard" className="nav-secondary">
                My dashboard
              </Link>
            </div>
          </div>
        ) : !snapshot.is_active ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p style={{ fontSize: 14, color: 'var(--muted)' }}>
              This service queue is currently paused or inactive. Joining is disabled until an
              administrator re-enables it.
            </p>
            <button type="button" className="nav-primary large" disabled style={{ alignSelf: 'flex-start' }}>
              Queue Unavailable
            </button>
          </div>
        ) : !initialUser ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
            <p style={{ fontSize: 14, color: 'var(--muted)', maxWidth: 540 }}>
              Sign in with a citizen account to receive a token number, track your position, and
              get notifications.
            </p>
            <Link href={loginNext} className="nav-primary large">
              Sign in to join queue <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        ) : initialUser.role !== 'CITIZEN' ? (
          <p style={{ fontSize: 14, color: 'var(--muted)' }}>
            You are signed in as <strong>{initialUser.role}</strong>. Staff and admin accounts
            cannot join citizen queues — use the{' '}
            <Link href="/admin/queue" className="auth-link">
              Admin Queue Workspace
            </Link>
            .
          </p>
        ) : isInThisQueue && activeVisit ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
            <div>
              <p style={{ fontWeight: 700, color: 'var(--navy)', fontSize: 16 }}>
                You are in the queue — Token {activeVisit.token_number}
              </p>
              <p style={{ fontSize: 14, color: 'var(--muted)' }}>
                Position #{activeVisit.position} · Status: {activeVisit.status} · Est. wait{' '}
                {activeVisit.estimated_wait_time} min
              </p>
            </div>
            <Link href="/dashboard" className="nav-primary large">
              Open my queue
            </Link>
          </div>
        ) : isInAnotherQueue && activeVisit ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="info-banner">
              You currently hold an active token (<strong>{activeVisit.token_number}</strong>) for{' '}
              <strong>{activeVisit.service_name}</strong>. You can review your active visit on your
              dashboard before joining another line.
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <Link href="/dashboard" className="nav-secondary">
                Open my queue
              </Link>
              <button
                type="button"
                className="nav-primary"
                onClick={handleJoin}
                disabled={joining}
              >
                {joining ? 'Joining…' : 'Join this queue anyway'}
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
            <p style={{ fontSize: 14, color: 'var(--muted)', maxWidth: 540 }}>
              Receive the next available token number for <strong>{snapshot.service_name}</strong>{' '}
              and track your wait from the citizen dashboard.
            </p>
            <button
              type="button"
              className="nav-primary large"
              onClick={handleJoin}
              disabled={joining}
            >
              {joining ? 'Joining queue…' : 'Join queue'}
            </button>
          </div>
        )}

        {joinError ? (
          <div className="error-banner" role="alert">
            {joinError}
          </div>
        ) : null}
      </section>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <Link href="/services" className="outline-action">
          Change Service
        </Link>
        <Link
          href={buildServiceHref('/prediction', serviceId)}
          className="nav-secondary"
        >
          <BarChart3 size={16} aria-hidden="true" />
          AI-Powered Waiting-Time Prediction
        </Link>
        <Link
          href={buildServiceHref('/recommendation', serviceId)}
          className="nav-secondary"
        >
          <CalendarClock size={16} aria-hidden="true" />
          Recommendation
        </Link>
      </div>
    </div>
  )
}
