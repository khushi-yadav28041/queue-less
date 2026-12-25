import type { Metadata } from 'next'
import { ForgotPasswordClient } from './forgot-password-client'

export const metadata: Metadata = {
  title: 'Account Support',
  description: 'Information about password resets in the QueueLess prototype.',
}

export default function ForgotPasswordPage() {
  return <ForgotPasswordClient />
}
