'use client'

import { useCallback, useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import type { AdminQueueGroup } from '@/lib/admin-queue'

export function AdminQueueClient({ initialGroups }: { initialGroups: AdminQueueGroup[] }) {
  const [groups, setGroups] = useState<AdminQueueGroup[]>(initialGroups)
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    initialGroups[0]?.service_id ?? ''
  )
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [confirmAction, setConfirmAction] = useState<{
    action: 'no_show' | 'cancel'
    queue_id: number
    token_number: string
    service_id: string
  } | null>(null)

  const current = useMemo(
    () => groups.find((g) => g.service_id === selectedServiceId) ?? groups[0] ?? null,
    [groups, selectedServiceId]
  )

  const refreshAll = useCallback(async () => {
    setPendingKey('refresh')
    try {
      const res = await fetch('/api/admin/queue', { cache: 'no-store' })
      if (!res.ok) throw new Error('failed')
      const body = (await res.json()) as { queues: AdminQueueGroup[] }
      setGroups(body.queues)
    } catch {
      setFeedback({ kind: 'err', text: 'Could not refresh queues. Please try again.' })
    } finally {
      setPendingKey(null)
    }
  }, [])

  const runAction = async (payload: Record<string, unknown>, key: string, successText: string) => {
    setPendingKey(key)
    setFeedback(null)
    setConfirmAction(null)
    try {
      const res = await fetch('/api/admin/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const body = (await res.json().catch(() => ({}))) as {
        queues?: AdminQueueGroup[]
        message?: string
      }
      if (!res.ok) {
        setFeedback({ kind: 'err', text: body.message || 'Action failed.' })
        return
      }
      if (body.queues && body.queues.length > 0) {
        setGroups((prev) => {
          const updatedMap = new Map(body.queues!.map((g) => [g.service_id, g]))
          return prev.map((g) => updatedMap.get(g.service_id) ?? g)
        })
      } else {
        await refreshAll()
      }
      setFeedback({ kind: 'ok', text: successText })
    } catch {
      setFeedback({ kind: 'err', text: 'Network error while updating queue.' })
    } finally {
      setPendingKey(null)
    }
  }

  if (groups.length === 0) {
    return (
      <div className="state-card">
        <h2>No services in the system</h2>
        <p>Add a service before managing queues and counters.</p>
      </div>
    )
  }

  return (
    <>
      <div className="admin-page-head">
        <div>
          <span className="eyebrow">Queue Operations</span>
          <h1 style={{ marginTop: 6 }}>Manage live queues</h1>
          <p>Call next tokens, transition serving status, and toggle counter availability.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <label htmlFor="admin-queue-service" className="sr-only">
            Select service
          </label>
          <select
            id="admin-queue-service"
            className="service-select"
            value={current?.service_id ?? ''}
            onChange={(e) => {
              setSelectedServiceId(e.target.value)
              setConfirmAction(null)
            }}
          >
            {groups.map((g) => (
              <option key={g.service_id} value={g.service_id}>
                {g.service_name} ({g.stats.waiting} waiting)
              </option>
            ))}
          </select>
          <button
            type="button"
            className="admin-btn"
            onClick={() => void refreshAll()}
            disabled={pendingKey !== null}
          >
            <RefreshCw size={14} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      {feedback ? (
        <div className={feedback.kind === 'ok' ? 'info-banner' : 'error-banner'} role="status">
          {feedback.text}
        </div>
      ) : null}

      {confirmAction ? (
        <div className="admin-confirm-bar" role="alertdialog" aria-label="Confirm queue action">
          <span>
            Mark token <strong>{confirmAction.token_number}</strong> as{' '}
            <strong>{confirmAction.action === 'no_show' ? 'No-show' : 'Cancelled'}</strong>?
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="admin-btn danger"
              disabled={pendingKey !== null}
              onClick={() =>
                void runAction(
                  {
                    action: confirmAction.action,
                    queue_id: confirmAction.queue_id,
                    service_id: confirmAction.service_id,
                  },
                  `${confirmAction.action}-${confirmAction.queue_id}`,
                  `Token ${confirmAction.token_number} marked as ${confirmAction.action === 'no_show' ? 'NO_SHOW' : 'CANCELLED'}.`
                )
              }
            >
              Confirm
            </button>
            <button type="button" className="admin-btn" onClick={() => setConfirmAction(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {current ? (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <span className="stat-label">Waiting</span>
              <span className="stat-value">{current.stats.waiting}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Serving</span>
              <span className="stat-value teal">{current.stats.serving}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Completed today</span>
              <span className="stat-value">{current.stats.completed_today}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Active counters</span>
              <span className="stat-value">{current.stats.active_counters}</span>
              <span className="stat-sub">
                {current.stats.available_counters} free · {current.stats.busy_counters} busy
              </span>
            </div>
          </div>

          <section className="admin-card">
            <div className="panel-header">
              <h2>Counters — {current.service_name}</h2>
              <button
                type="button"
                className="admin-btn primary"
                disabled={pendingKey !== null || current.waiting_list.length === 0}
                onClick={() =>
                  void runAction(
                    { action: 'call_next', service_id: current.service_id },
                    'call_next',
                    'Called next waiting token.'
                  )
                }
              >
                {pendingKey === 'call_next' ? 'Calling…' : 'Call next token'}
              </button>
            </div>
            {current.counters.length === 0 ? (
              <p style={{ fontSize: 14, color: 'var(--muted)' }}>No active counters</p>
            ) : (
              <div className="admin-list">
                {current.counters.map((c) => (
                  <div key={c.id} className="admin-list-row">
                    <div>
                      <strong style={{ color: 'var(--navy)' }}>{c.counter_number}</strong>{' '}
                      <span className="chip-muted" style={{ marginLeft: 8, fontSize: 11 }}>
                        {c.status}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {(['AVAILABLE', 'BUSY', 'OFFLINE'] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          className={`admin-btn ${c.status === status ? 'teal' : ''}`}
                          disabled={pendingKey !== null || c.status === status}
                          onClick={() =>
                            void runAction(
                              {
                                action: 'set_counter_status',
                                counter_id: c.id,
                                status,
                              },
                              `counter-${c.id}-${status}`,
                              `${c.counter_number} set to ${status}.`
                            )
                          }
                        >
                          {status}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="admin-grid-2">
            <section className="admin-card">
              <h2>Serving &amp; Called</h2>
              {current.serving_list.length === 0 ? (
                <p style={{ fontSize: 14, color: 'var(--muted)' }}>No active queues being served.</p>
              ) : (
                <div className="admin-list">
                  {current.serving_list.map((item) => (
                    <div key={item.id} className="admin-list-row">
                      <div>
                        <strong style={{ color: 'var(--navy)' }}>{item.token_number}</strong>{' '}
                        <span className="chip-teal" style={{ fontSize: 11, marginLeft: 6 }}>
                          {item.status}
                        </span>
                        <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                          {item.counter_number || 'Unassigned counter'}
                          {item.citizen_name ? ` · ${item.citizen_name}` : ' · Demo'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {item.status === 'CALLED' ? (
                          <button
                            type="button"
                            className="admin-btn primary"
                            disabled={pendingKey !== null}
                            onClick={() =>
                              void runAction(
                                {
                                  action: 'start_service',
                                  queue_id: item.id,
                                  service_id: item.service_id,
                                },
                                `start-${item.id}`,
                                `Started serving ${item.token_number}.`
                              )
                            }
                          >
                            Start serving
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="admin-btn teal"
                          disabled={pendingKey !== null}
                          onClick={() =>
                            void runAction(
                              {
                                action: 'complete',
                                queue_id: item.id,
                                service_id: item.service_id,
                              },
                              `complete-${item.id}`,
                              `Completed ${item.token_number} and freed counter.`
                            )
                          }
                        >
                          Complete
                        </button>
                        <button
                          type="button"
                          className="admin-btn danger"
                          disabled={pendingKey !== null}
                          onClick={() =>
                            setConfirmAction({
                              action: 'no_show',
                              queue_id: item.id,
                              token_number: item.token_number,
                              service_id: item.service_id,
                            })
                          }
                        >
                          No-show
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="admin-card">
              <h2>Waiting list</h2>
              {current.waiting_list.length === 0 ? (
                <p style={{ fontSize: 14, color: 'var(--muted)' }}>No active queues</p>
              ) : (
                <div className="admin-list">
                  {current.waiting_list.map((item) => (
                    <div key={item.id} className="admin-list-row">
                      <div>
                        <strong style={{ color: 'var(--navy)' }}>{item.token_number}</strong>{' '}
                        <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                          · #{item.position} · ~{item.estimated_wait_time}m
                        </span>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                          {item.citizen_name || 'Demo token'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="admin-btn danger"
                          disabled={pendingKey !== null}
                          onClick={() =>
                            setConfirmAction({
                              action: 'cancel',
                              queue_id: item.id,
                              token_number: item.token_number,
                              service_id: item.service_id,
                            })
                          }
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      ) : null}
    </>
  )
}
