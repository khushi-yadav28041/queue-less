import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { SiteShell } from '@/components/site-shell'
import { getCurrentUser } from '@/lib/auth'
import { getAccountData } from '@/lib/db'
import { AccountClient } from './account-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'My Account',
  description: 'Manage your QueueLess citizen profile, saved services, and notifications.',
  robots: { index: false, follow: false },
}

export default async function AccountPage() {
  const user = await getCurrentUser()
  if (!user) {
    redirect('/login?next=/account')
  }
  if (user.role !== 'CITIZEN') {
    redirect('/admin')
  }
  const data = await getAccountData(user.id)
  if (!data) {
    redirect('/login?next=/account')
  }

  return (
    <SiteShell>
      <AccountClient initialData={data} />
    </SiteShell>
  )
}
