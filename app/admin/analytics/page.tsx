import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { AdminShell } from '@/components/admin-shell'
import { getCurrentUser } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Admin Analytics',
  description: 'QueueLess analytics placeholder.',
  robots: { index: false, follow: false },
}

export default async function AdminAnalyticsPage() {
  const user = await getCurrentUser()
  if (!user || (user.role !== 'ADMIN' && user.role !== 'STAFF')) {
    redirect('/admin/login')
  }

  return (
    <AdminShell user={user} activeTab="analytics">
      <section className="state-card" style={{ padding: '56px 24px' }}>
        <span className="eyebrow">QueueLess Analytics</span>
        <h1 style={{ fontSize: 'clamp(28px, 4vw, 40px)', fontWeight: 800 }}>
          Analytics are coming next.
        </h1>
        <p>
          Reporting charts are intentionally not shown in this prototype until real operational
          telemetry is connected.
        </p>
        <Link href="/admin" className="nav-primary large">
          Return to admin
        </Link>
      </section>
    </AdminShell>
  )
}
