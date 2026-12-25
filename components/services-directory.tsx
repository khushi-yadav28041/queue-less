'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Bookmark, BookmarkCheck, Clock, FileText, Search, X } from 'lucide-react'
import type { ServiceRow } from '@/lib/db'
import { buildServiceHref } from '@/lib/utils'

export function ServicesDirectory({
  initialServices,
  initialQuery = '',
}: {
  initialServices: ServiceRow[]
  initialQuery?: string
}) {
  const [query, setQuery] = useState(initialQuery)
  const [category, setCategory] = useState('All')
  const [department, setDepartment] = useState('All')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set())
  const [isCitizen, setIsCitizen] = useState(false)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    fetch('/api/account', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null
        return (await res.json()) as { saved?: { service_id: string }[] }
      })
      .then((data) => {
        if (!active || !data) return
        setIsCitizen(true)
        setSavedIds(new Set((data.saved ?? []).map((s) => s.service_id)))
      })
      .catch(() => {
        // Not signed in as citizen; keep save controls hidden.
      })
    return () => {
      active = false
    }
  }, [])

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const s of initialServices) set.add(s.category)
    return ['All', ...Array.from(set).sort()]
  }, [initialServices])

  const departments = useMemo(() => {
    const set = new Set<string>()
    for (const s of initialServices) set.add(s.department)
    return ['All', ...Array.from(set).sort()]
  }, [initialServices])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return initialServices.filter((svc) => {
      if (category !== 'All' && svc.category !== category) return false
      if (department !== 'All' && svc.department !== department) return false
      if (!q) return true
      return (
        svc.service_name.toLowerCase().includes(q) ||
        svc.description.toLowerCase().includes(q) ||
        svc.category.toLowerCase().includes(q) ||
        svc.keywords.toLowerCase().includes(q) ||
        svc.department.toLowerCase().includes(q)
      )
    })
  }, [initialServices, query, category, department])

  const hasFilters = query.trim().length > 0 || category !== 'All' || department !== 'All'

  const clearFilters = () => {
    setQuery('')
    setCategory('All')
    setDepartment('All')
  }

  const toggleSave = async (serviceId: string) => {
    setSavingId(serviceId)
    setFeedback(null)
    const isSaved = savedIds.has(serviceId)
    try {
      const res = isSaved
        ? await fetch(`/api/account?service=${encodeURIComponent(serviceId)}`, {
            method: 'DELETE',
          })
        : await fetch('/api/account', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ service_id: serviceId }),
          })
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string }
        setFeedback(body.message || 'Could not update saved service.')
        return
      }
      setSavedIds((prev) => {
        const next = new Set(prev)
        if (isSaved) next.delete(serviceId)
        else next.add(serviceId)
        return next
      })
    } catch {
      setFeedback('Network error while saving service. Please try again.')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className="services-content">
      <div className="service-tools">
        <div className="service-search-row">
          <div className="service-search">
            <Search size={18} color="var(--muted)" aria-hidden="true" />
            <label htmlFor="services-search-input" className="sr-only">
              Search services by name, keywords, or category
            </label>
            <input
              id="services-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, keywords, or category…"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                style={{
                  background: 'none',
                  border: 0,
                  cursor: 'pointer',
                  color: 'var(--muted)',
                  display: 'inline-flex',
                }}
                onClick={() => setQuery('')}
              >
                <X size={16} />
              </button>
            ) : null}
          </div>

          <label htmlFor="services-dept-select" className="sr-only">
            Filter by department
          </label>
          <select
            id="services-dept-select"
            className="service-select"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          >
            <option value="All">All Departments</option>
            {departments
              .filter((d) => d !== 'All')
              .map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
          </select>

          {hasFilters ? (
            <button type="button" className="outline-action" onClick={clearFilters}>
              Clear filters
            </button>
          ) : null}
        </div>

        <div className="filters" role="group" aria-label="Filter by category">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`filter-chip ${category === cat ? 'active' : ''}`}
              aria-pressed={category === cat}
              onClick={() => setCategory(cat)}
            >
              {cat === 'All' ? 'All Services' : cat}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingTop: 4,
          }}
        >
          <p style={{ fontSize: 13.5, color: 'var(--muted)', fontWeight: 600 }}>
            Showing {filtered.length} service{filtered.length === 1 ? '' : 's'}
          </p>
          <span className="demo-pill">DEMO / EXAMPLE STATE</span>
        </div>

        {feedback ? (
          <div className="error-banner" role="alert">
            {feedback}
          </div>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <div className="state-card">
          <h2>No services found</h2>
          <p>
            No services match your current search or filters. Try clearing your filters to view the
            full demo catalog.
          </p>
          <button type="button" className="nav-primary" onClick={clearFilters}>
            Clear Search
          </button>
        </div>
      ) : (
        <div className="service-grid">
          {filtered.map((svc) => {
            const expanded = expandedId === svc.service_id
            const saved = savedIds.has(svc.service_id)
            return (
              <article key={svc.service_id} className="service-card">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <span className="chip-teal">{svc.category}</span>
                  <span className="chip-muted" style={{ fontSize: 11 }}>
                    {svc.popularity_level}
                  </span>
                </div>

                <h3>{svc.service_name}</h3>
                <p>{svc.description}</p>

                <div className="service-meta-row">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Clock size={14} aria-hidden="true" />
                    ~{svc.average_service_time} min
                  </span>
                  <span>{svc.department}</span>
                </div>

                {expanded ? (
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      background: 'var(--soft)',
                      border: '1px solid var(--line)',
                      fontSize: 12.5,
                      color: 'var(--ink)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <FileText size={14} aria-hidden="true" /> Typical documents
                    </strong>
                    <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--muted)' }}>
                      {svc.required_documents.length > 0 ? (
                        svc.required_documents.map((doc) => <li key={doc}>{doc}</li>)
                      ) : (
                        <li>Valid photo ID proof</li>
                      )}
                    </ul>
                    <span style={{ color: 'var(--muted)' }}>
                      Typical peak hours: <strong>{svc.peak_hours}</strong>
                    </span>
                  </div>
                ) : null}

                <div className="service-card-actions">
                  <Link
                    href={buildServiceHref('/queue', svc.service_id)}
                    className="nav-primary"
                    style={{ fontSize: 12, letterSpacing: '0.04em' }}
                  >
                    CHECK QUEUE
                  </Link>
                  <button
                    type="button"
                    className="outline-action"
                    style={{ minHeight: 40, padding: '0 14px', fontSize: 12.5 }}
                    aria-expanded={expanded}
                    onClick={() => setExpandedId(expanded ? null : svc.service_id)}
                  >
                    {expanded ? 'Hide Details' : 'Details'}
                  </button>
                  {isCitizen ? (
                    <button
                      type="button"
                      className="outline-action"
                      style={{ minHeight: 40, padding: '0 12px' }}
                      disabled={savingId === svc.service_id}
                      aria-label={saved ? `Remove ${svc.service_name} from saved` : `Save ${svc.service_name}`}
                      onClick={() => toggleSave(svc.service_id)}
                    >
                      {saved ? <BookmarkCheck size={16} color="var(--teal)" /> : <Bookmark size={16} />}
                    </button>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <section className="before-visit" aria-label="Before you visit">
        <div>
          <h3>Required documents</h3>
          <p>
            Select Details on any service card to review typical documents before visiting the
            centre. Requirements vary by local office.
          </p>
        </div>
        <div>
          <h3>Counter hours</h3>
          <p>
            Prototype recommendation windows use 09:00–18:00 in the configured office time zone
            (default Asia/Kolkata).
          </p>
        </div>
        <div>
          <h3>Demo data disclaimer</h3>
          <p>
            QueueLess is a prototype, not an official government service. Service times, crowd
            levels, and historical checks are simulated demo data.
          </p>
        </div>
      </section>
    </div>
  )
}
