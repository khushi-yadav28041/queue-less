import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { SiteShell } from '@/components/site-shell'
import { getCurrentUser } from '@/lib/auth'
import { getCitizenDashboard } from '@/lib/db'
import { DashboardClient } from './dashboard-client'
import './dashboard.css'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dashboard',
  description: 'Track your active QueueLess token, people ahead, recent visits, and visit suggestions.',
  robots: { index: false, follow: false },
}

export default async function DashboardPage() {
  const user = await getCurrentUser()
  if (!user) {
    redirect('/login?next=/dashboard')
  }
  if (user.role !== 'CITIZEN') {
    redirect('/admin')
  }
  const dashboard = await getCitizenDashboard(user.id)

  return (
    <SiteShell>
      <DashboardClient initialData={dashboard} />
    </SiteShell>
  )
}
