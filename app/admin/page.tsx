import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AdminShell } from '@/components/admin-shell'
import { getAdminOverview } from '@/lib/admin-queue'
import { getCurrentUser } from '@/lib/auth'
import { AdminDashboardClient } from './dashboard-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Admin Overview',
  description: 'QueueLess staff office overview.',
  robots: { index: false, follow: false },
}

export default async function AdminOverviewPage() {
  const user = await getCurrentUser()
  if (!user || (user.role !== 'ADMIN' && user.role !== 'STAFF')) {
    redirect('/admin/login')
  }
  const overview = await getAdminOverview()

  return (
    <AdminShell user={user} activeTab="overview">
      <AdminDashboardClient initialOverview={overview} />
    </AdminShell>
  )
}
