import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { AdminLogoutButton } from '@/app/admin/logout-button'
import { BrandMark } from '@/components/site-shell'
import type { PublicUser } from '@/lib/db'

const TABS = [
  { href: '/admin', label: 'Overview', key: 'overview' },
  { href: '/admin/queue', label: 'Queue', key: 'queue' },
  { href: '/admin/services', label: 'Services', key: 'services' },
  { href: '/admin/analytics', label: 'Analytics', key: 'analytics' },
] as const

export function AdminShell({
  user,
  activeTab,
  children,
}: {
  user: PublicUser
  activeTab: (typeof TABS)[number]['key']
  children: React.ReactNode
}) {
  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="admin-header-inner">
          <div className="admin-brand-group">
            <BrandMark />
            <span className="admin-portal-tag">Administration Portal</span>
          </div>

          <nav aria-label="Admin navigation" className="admin-tabs">
            {TABS.map((t) => (
              <Link
                key={t.key}
                href={t.href}
                className="admin-tab"
                aria-current={activeTab === t.key ? 'page' : undefined}
              >
                {t.label}
              </Link>
            ))}
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Link href="/" className="admin-btn" style={{ textDecoration: 'none' }}>
              <ArrowLeft size={14} aria-hidden="true" /> Public Site
            </Link>
            <span className="chip-muted" style={{ fontSize: 11.5 }}>
              {user.role}
            </span>
            <AdminLogoutButton />
          </div>
        </div>
      </header>

      <main className="admin-main">{children}</main>
    </div>
  )
}
