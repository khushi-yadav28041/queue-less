import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AdminShell } from '@/components/admin-shell'
import { listAdminServicesWithStats } from '@/lib/admin-queue'
import { getCurrentUser } from '@/lib/auth'
import { AdminServicesClient } from './services-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Admin Services',
  description: 'Manage QueueLess public service records and active status.',
  robots: { index: false, follow: false },
}

export default async function AdminServicesPage() {
  const user = await getCurrentUser()
  if (!user || (user.role !== 'ADMIN' && user.role !== 'STAFF')) {
    redirect('/admin/login')
  }
  const services = await listAdminServicesWithStats()

  return (
    <AdminShell user={user} activeTab="services">
      <AdminServicesClient initialServices={services} isAdmin={user.role === 'ADMIN'} />
    </AdminShell>
  )
}
