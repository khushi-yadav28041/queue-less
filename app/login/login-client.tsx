'use client'

import { useState, type FormEvent, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { BrandMark } from '@/components/site-shell'
import { safeNextPath } from '@/lib/utils'

export function LoginClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = safeNextPath(searchParams.get('next'), '/account')

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submitForm = async () => {
    setError(null)
    if (!identifier.trim() || !password) {
      setError('Please enter your email or mobile number and password.')
      return
    }
    setPending(true)
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'login',
          identifier: identifier.trim(),
          password,
          remember,
          portal: 'citizen',
        }),
      })
      const body = (await res.json().catch(() => ({}))) as { message?: string }
      if (!res.ok) {
        setError(body.message || 'Sign in failed. Please check your details.')
        return
      }
      router.replace(nextPath)
      router.refresh()
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setPending(false)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    void submitForm()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) {
      e.preventDefault()
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-brand-panel">
        <BrandMark onDark />
        <div className="auth-brand-copy">
          <h1>Calm visits start before you leave.</h1>
          <p>
            Join public-service queues, receive your token number, and check labelled wait
            estimates from one citizen account.
          </p>
          <ul className="auth-bullets">
            <li>
              <span aria-hidden="true" />
              Know the Queue.
            </li>
            <li>
              <span aria-hidden="true" />
              Plan Your Visit.
            </li>
            <li>
              <span aria-hidden="true" />
              Predict the Wait.
            </li>
          </ul>
        </div>
        <p style={{ fontSize: 12, color: '#a9bdc8' }}>
          QueueLess · Prototype · Not an official government service
        </p>
      </aside>

      <main className="auth-form-panel">
        <div className="auth-card">
          <div>
            <span className="eyebrow">Citizen Access</span>
            <h2 style={{ marginTop: 8 }}>Sign in to QueueLess</h2>
            <p className="auth-card-subtitle" style={{ marginTop: 6 }}>
              Access your active token, saved services, and visit dashboard.
            </p>
          </div>

          <form className="auth-form" onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate>
            <div className="admin-field">
              <label htmlFor="login-identifier">Email or Mobile Number</label>
              <input
                id="login-identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com or 10-digit mobile"
                required
              />
            </div>

            <div className="admin-field">
              <label htmlFor="login-password">Password</label>
              <div className="admin-password-field">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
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

            <div className="auth-row">
              <label className="auth-checkbox">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                Remember me
              </label>
              <Link href="/forgot-password" className="auth-link">
                Forgot password?
              </Link>
            </div>

            {error ? (
              <div className="error-banner" role="alert">
                {error}
              </div>
            ) : null}

            <button type="submit" className="admin-submit" disabled={pending}>
              {pending ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="auth-footer-links">
            <span>
              New to QueueLess?{' '}
              <Link
                href={
                  searchParams.get('next')
                    ? `/register?next=${encodeURIComponent(nextPath)}`
                    : '/register'
                }
                className="auth-link"
              >
                Create an account
              </Link>
            </span>
            <Link href="/admin/login" className="auth-link" style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              Admin Portal
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
