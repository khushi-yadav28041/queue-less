import { Suspense } from 'react'
import type { Metadata } from 'next'
import { RegisterClient } from './register-client'

export const metadata: Metadata = {
  title: 'Create Account',
  description: 'Create a QueueLess citizen account to join service queues and track your visit.',
  robots: { index: false, follow: false },
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>Loading registration…</div>}>
      <RegisterClient />
    </Suspense>
  )
}
