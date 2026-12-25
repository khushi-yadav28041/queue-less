'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Search } from 'lucide-react'
import { buildServiceHref } from '@/lib/utils'

interface SearchServiceItem {
  service_id: string
  service_name: string
  category: string
  description: string
  keywords: string
}

export function HomeSearch({ services }: { services: SearchServiceItem[] }) {
  const [query, setQuery] = useState('')

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return services
      .filter(
        (s) =>
          s.service_name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.keywords.toLowerCase().includes(q)
      )
      .slice(0, 6)
  }, [query, services])

  const trimmed = query.trim()

  return (
    <div className="home-search-wrap">
      <label htmlFor="home-service-search" className="sr-only">
        Search public services
      </label>
      <div className="home-search-box">
        <Search size={18} color="var(--muted)" aria-hidden="true" />
        <input
          id="home-service-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Aadhaar, licence, certificates, property tax…"
          autoComplete="off"
        />
        {trimmed ? (
          <button
            type="button"
            className="text-action"
            style={{ fontSize: 12 }}
            onClick={() => setQuery('')}
          >
            Clear
          </button>
        ) : null}
      </div>

      {trimmed ? (
        <div className="home-search-results" role="region" aria-label="Search suggestions">
          {matches.length === 0 ? (
            <div style={{ padding: '18px 20px', fontSize: 14, color: 'var(--muted)' }}>
              No services match that search.{' '}
              <Link href="/services" className="auth-link">
                Browse all services
              </Link>
            </div>
          ) : (
            matches.map((item) => (
              <Link
                key={item.service_id}
                href={buildServiceHref('/queue', item.service_id)}
                className="home-search-item"
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, color: 'var(--navy)', fontSize: 14.5 }}>
                    {item.service_name}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>{item.category}</div>
                </div>
                <span className="text-action" style={{ fontSize: 13, flexShrink: 0 }}>
                  Check queue <ArrowRight size={14} aria-hidden="true" />
                </span>
              </Link>
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}
