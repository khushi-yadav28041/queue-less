'use client'

import { useState, type FormEvent, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { BrandMark } from '@/components/site-shell'
import { safeNextPath } from '@/lib/utils'

export function RegisterClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = safeNextPath(searchParams.get('next'), '/account')

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const validate = () => {
    const errs: Record<string, string> = {}
    if (name.trim().length < 2) errs.name = 'Full name must be at least 2 characters.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Please enter a valid email address.'
    }
    if (phone.trim() && !/^\d{10}$/.test(phone.trim())) {
      errs.phone = 'Mobile number must be exactly 10 digits.'
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      errs.password = 'Use at least 8 characters with a letter and a number.'
    }
    if (password !== confirm) {
      errs.confirm = 'Passwords do not match.'
    }
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!validate()) return

    setPending(true)
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'register',
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          remember: true,
        }),
      })
      const body = (await res.json().catch(() => ({}))) as { message?: string }
      if (!res.ok) {
        setError(body.message || 'Could not create account.')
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
          <h1>Plan every visit with less guesswork.</h1>
          <p>
            Create a free citizen account to join demo service queues, save frequently used
            services, and track your visit timeline.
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
            <h2 style={{ marginTop: 8 }}>Create your QueueLess account</h2>
            <p className="auth-card-subtitle" style={{ marginTop: 6 }}>
              Takes less than a minute. Only essential session cookies are used.
            </p>
          </div>

          <form className="auth-form" onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate>
            <div className="admin-field">
              <label htmlFor="reg-name">Full Name</label>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Asha Verma"
                required
              />
              {fieldErrors.name ? <span className="auth-inline-error">{fieldErrors.name}</span> : null}
            </div>

            <div className="admin-field">
              <label htmlFor="reg-email">Email</label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
              {fieldErrors.email ? <span className="auth-inline-error">{fieldErrors.email}</span> : null}
            </div>

            <div className="admin-field">
              <label htmlFor="reg-phone">Mobile Number (optional)</label>
              <input
                id="reg-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
              />
              {fieldErrors.phone ? <span className="auth-inline-error">{fieldErrors.phone}</span> : null}
            </div>

            <div className="admin-field">
              <label htmlFor="reg-password">Password</label>
              <div className="admin-password-field">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 chars, letter and number"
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
              {fieldErrors.password ? (
                <span className="auth-inline-error">{fieldErrors.password}</span>
              ) : null}
            </div>

            <div className="admin-field">
              <label htmlFor="reg-confirm">Confirm Password</label>
              <input
                id="reg-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Re-enter your password"
                required
              />
              {fieldErrors.confirm ? (
                <span className="auth-inline-error">{fieldErrors.confirm}</span>
              ) : null}
            </div>

            {error ? (
              <div className="error-banner" role="alert">
                {error}
              </div>
            ) : null}

            <button type="submit" className="admin-submit" disabled={pending}>
              {pending ? 'Creating account…' : 'Create your QueueLess account'}
            </button>
          </form>

          <div className="auth-footer-links">
            <span>
              Already have an account?{' '}
              <Link href="/login" className="auth-link">
                Sign in
              </Link>
            </span>
          </div>
        </div>
      </main>
    </div>
  )
}
