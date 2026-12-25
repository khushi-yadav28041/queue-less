import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AdminShell } from '@/components/admin-shell'
import { getAdminQueues } from '@/lib/admin-queue'
import { getCurrentUser } from '@/lib/auth'
import { AdminQueueClient } from './queue-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Admin Queue',
  description: 'Call tokens, update counters, and manage active QueueLess queues.',
  robots: { index: false, follow: false },
}

export default async function AdminQueuePage() {
  const user = await getCurrentUser()
  if (!user || (user.role !== 'ADMIN' && user.role !== 'STAFF')) {
    redirect('/admin/login')
  }
  const groups = await getAdminQueues()

  return (
    <AdminShell user={user} activeTab="queue">
      <AdminQueueClient initialGroups={groups} />
    </AdminShell>
  )
}
