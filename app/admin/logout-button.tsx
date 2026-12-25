'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'

export function AdminLogoutButton() {
  const router = useRouter()
  const [pending, setPending] = useState(false)

  const handleLogout = async () => {
    setPending(true)
    try {
      await fetch('/api/auth', { method: 'DELETE' })
    } finally {
      router.replace('/admin/login')
      router.refresh()
    }
  }

  return (
    <button
      type="button"
      className="admin-btn"
      onClick={handleLogout}
      disabled={pending}
    >
      <LogOut size={14} aria-hidden="true" />
      {pending ? 'Signing out…' : 'Sign out'}
    </button>
  )
}
