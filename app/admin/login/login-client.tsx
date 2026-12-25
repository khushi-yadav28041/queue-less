'use client'

import { useState, type FormEvent, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { BrandMark } from '@/components/site-shell'

export function AdminLoginClient() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Please enter your staff email and password.')
      return
    }
    setPending(true)
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'login',
          identifier: email.trim(),
          password,
          remember: true,
          portal: 'admin',
        }),
      })
      const body = (await res.json().catch(() => ({}))) as { message?: string }
      if (!res.ok) {
        setError(body.message || 'Unable to sign in to the workspace.')
        return
      }
      router.replace('/admin')
      router.refresh()
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setPending(false)
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) {
      e.preventDefault()
    }
  }

  return (
    <div className="admin-login-page">
      <aside className="admin-login-brand">
        <BrandMark onDark />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 440 }}>
          <span className="eyebrow" style={{ color: '#66d2cd' }}>
            QueueLess Staff Workspace
          </span>
          <h1>One secure workspace</h1>
          <p>Keep every visit moving forward. Call next tokens, update counters, and maintain active services.</p>
          <p style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: '#ffffff' }}>
            <ShieldCheck size={16} color="#66d2cd" aria-hidden="true" />
            Protected by role-based access
          </p>
        </div>
        <Link
          href="/"
          style={{
            color: '#66d2cd',
            textDecoration: 'none',
            fontSize: 14,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <ArrowLeft size={15} aria-hidden="true" /> Return to citizen site
        </Link>
      </aside>

      <main className="admin-login-panel">
        <div className="admin-login-card">
          <div>
            <span className="eyebrow">Administration Portal</span>
            <h2 style={{ marginTop: 8, fontSize: 26, fontWeight: 800 }}>Staff sign in</h2>
            <p style={{ fontSize: 13.5, color: 'var(--muted)', marginTop: 4 }}>
              Only ADMIN and STAFF accounts can access office operations.
            </p>
          </div>

          <form className="auth-form" onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate>
            <div className="admin-field">
              <label htmlFor="admin-email">Staff Email</label>
              <input
                id="admin-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@queueless.demo"
                required
              />
            </div>

            <div className="admin-field">
              <label htmlFor="admin-password">Password</label>
              <div className="admin-password-field">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter workspace password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error ? (
              <div className="error-banner" role="alert">
                {error}
              </div>
            ) : null}

            <button type="submit" className="admin-submit" disabled={pending}>
              {pending ? 'Signing in…' : 'Sign in to workspace'}
            </button>
          </form>
        </div>
      </main>
    </div>
  )
}
