'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { BrandMark } from '@/components/site-shell'

export function ForgotPasswordClient() {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
  }

  return (
    <div className="auth-page">
      <aside className="auth-brand-panel">
        <BrandMark onDark />
        <div className="auth-brand-copy">
          <h1>Account support for the prototype.</h1>
          <p>
            QueueLess does not send outbound email in this prototype build, so password reset links
            are not issued.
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
            <span className="eyebrow">Account Support</span>
            <h2 style={{ marginTop: 8 }}>Password reset unavailable</h2>
            <p className="auth-card-subtitle" style={{ marginTop: 6 }}>
              Automated reset emails are not part of the QueueLess prototype. No email will be sent.
            </p>
          </div>

          <form className="auth-form" onSubmit={onSubmit}>
            <div className="admin-field">
              <label htmlFor="forgot-email">Email Address</label>
              <input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            {submitted ? (
              <div className="info-banner" role="status">
                Reset emails are disabled in this prototype. To continue testing, please sign in
                with your existing credentials or create a new citizen account.
              </div>
            ) : null}

            <button type="submit" className="admin-submit">
              Show reset note
            </button>
          </form>

          <div className="auth-footer-links">
            <Link href="/login" className="auth-link">
              Back to Sign in
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
