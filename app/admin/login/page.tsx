import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth'
import { AdminLoginClient } from './login-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Admin Sign In',
  description: 'Role-based staff sign-in for QueueLess office operations.',
  robots: { index: false, follow: false },
}

export default async function AdminLoginPage() {
  const user = await getCurrentUser()
  if (user && (user.role === 'ADMIN' || user.role === 'STAFF')) {
    redirect('/admin')
  }
  return <AdminLoginClient />
}
