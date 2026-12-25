import { Suspense } from 'react'
import type { Metadata } from 'next'
import { LoginClient } from './login-client'

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to your QueueLess citizen account to join queues and track visits.',
  robots: { index: false, follow: false },
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>Loading sign-in…</div>}>
      <LoginClient />
    </Suspense>
  )
}
