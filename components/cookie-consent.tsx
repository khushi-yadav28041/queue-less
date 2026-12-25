'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Analytics } from '@vercel/analytics/next'
import { X } from 'lucide-react'

export const CONSENT_STORAGE_KEY = 'queueless_cookie_consent_v1'
const SESSION_DISMISSED_KEY = 'queueless_cookie_consent_dismissed'

export type ConsentDecision = 'accepted' | 'rejected' | 'custom'

export interface ConsentPreferences {
  essential: true
  preferences: boolean
  analytics: boolean
}

export interface ConsentRecord {
  version: 1
  decision: ConsentDecision
  timestamp: string
  preferences: ConsentPreferences
}

function isValidConsentRecord(value: unknown): value is ConsentRecord {
  if (!value || typeof value !== 'object') return false
  const rec = value as Record<string, unknown>
  if (rec.version !== 1) return false
  if (rec.decision !== 'accepted' && rec.decision !== 'rejected' && rec.decision !== 'custom') {
    return false
  }
  if (typeof rec.timestamp !== 'string' || !rec.timestamp) return false
  if (!rec.preferences || typeof rec.preferences !== 'object') return false
  const prefs = rec.preferences as Record<string, unknown>
  return (
    prefs.essential === true &&
    typeof prefs.preferences === 'boolean' &&
    typeof prefs.analytics === 'boolean'
  )
}

function readStoredConsent(): ConsentRecord | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return isValidConsentRecord(parsed) ? parsed : null
  } catch {
    return null
  }
}

function readSessionDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

function setSessionDismissed(dismissed: boolean): void {
  try {
    if (dismissed) {
      window.sessionStorage.setItem(SESSION_DISMISSED_KEY, '1')
    } else {
      window.sessionStorage.removeItem(SESSION_DISMISSED_KEY)
    }
  } catch {
    // Storage unavailable in restricted modes; safely ignore.
  }
}

export function CookieConsent({ isVercelRuntime }: { isVercelRuntime: boolean }) {
  const pathname = usePathname()
  const [initialized, setInitialized] = useState(false)
  const [savedConsent, setSavedConsent] = useState<ConsentRecord | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [showPreferences, setShowPreferences] = useState(false)
  const [storageError, setStorageError] = useState<string | null>(null)
  const [draft, setDraft] = useState<ConsentPreferences>({
    essential: true,
    preferences: false,
    analytics: false,
  })

  const dialogRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)

  const closeWithoutSaving = useCallback(() => {
    setIsOpen(false)
    setShowPreferences(false)
    setStorageError(null)
    if (!savedConsent) {
      setSessionDismissed(true)
    }
    const prev = triggerRef.current
    if (prev && typeof prev.focus === 'function') {
      prev.focus()
      triggerRef.current = null
    }
  }, [savedConsent])

  const persistChoice = useCallback(
    (decision: ConsentDecision, preferences: ConsentPreferences) => {
      const record: ConsentRecord = {
        version: 1,
        decision,
        timestamp: new Date().toISOString(),
        preferences: {
          essential: true,
          preferences: Boolean(preferences.preferences),
          analytics: Boolean(preferences.analytics),
        },
      }
      try {
        window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record))
      } catch {
        setStorageError(
          'Could not save your cookie choice in browser storage. Please check storage permissions and try again.'
        )
        return
      }
      setSessionDismissed(false)
      setStorageError(null)
      setSavedConsent(record)
      setDraft(record.preferences)
      setIsOpen(false)
      setShowPreferences(false)
      const prev = triggerRef.current
      if (prev && typeof prev.focus === 'function') {
        prev.focus()
        triggerRef.current = null
      }
    },
    []
  )

  useEffect(() => {
    const existing = readStoredConsent()
    setSavedConsent(existing)
    if (existing) {
      setDraft(existing.preferences)
    }
    setInitialized(true)
  }, [])

  // Auto-open ONLY on '/', after initialization, with no valid saved decision and no session dismissal.
  useEffect(() => {
    if (!initialized) return
    if (pathname === '/' && !savedConsent && !readSessionDismissed()) {
      setShowPreferences(false)
      setStorageError(null)
      setIsOpen(true)
    }
  }, [initialized, pathname, savedConsent])

  // Manual reopen via footer "Cookie Settings" button on any page.
  useEffect(() => {
    const handleOpen = () => {
      triggerRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
      setDraft(
        savedConsent?.preferences ?? {
          essential: true,
          preferences: false,
          analytics: false,
        }
      )
      setStorageError(null)
      setShowPreferences(true)
      setIsOpen(true)
    }
    window.addEventListener('queueless:open-cookie-settings', handleOpen)
    return () => window.removeEventListener('queueless:open-cookie-settings', handleOpen)
  }, [savedConsent])

  // Focus trap + Escape handling while open.
  useEffect(() => {
    if (!isOpen) return
    const dialog = dialogRef.current
    if (!dialog) return

    const getFocusable = () =>
      Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      )

    const focusables = getFocusable()
    focusables[0]?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeWithoutSaving()
        return
      }
      if (event.key !== 'Tab') return
      const nodes = getFocusable()
      if (nodes.length === 0) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isOpen, showPreferences, closeWithoutSaving])

  const shouldMountAnalytics =
    initialized &&
    isVercelRuntime &&
    savedConsent !== null &&
    savedConsent.preferences.analytics === true

  return (
    <>
      {shouldMountAnalytics ? <Analytics /> : null}
      {initialized && isOpen ? (
        <div
          className="consent-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeWithoutSaving()
          }}
        >
          <div
            ref={dialogRef}
            className="consent-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cookie-consent-title"
          >
            <div className="consent-head">
              <div>
                <span className="eyebrow">Privacy Choices</span>
                <h2 id="cookie-consent-title" style={{ marginTop: 6 }}>
                  Your privacy matters
                </h2>
              </div>
              <button
                type="button"
                className="consent-close"
                aria-label="Close cookie preferences without saving"
                onClick={closeWithoutSaving}
              >
                <X size={16} />
              </button>
            </div>

            <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6 }}>
              QueueLess uses an essential HTTP-only session cookie so sign-in and queue tracking
              work. Optional preference and analytics cookies stay off unless you allow them. Learn
              more in the{' '}
              <Link href="/about#privacy" className="auth-link" onClick={closeWithoutSaving}>
                About privacy section
              </Link>
              .
            </p>

            {showPreferences ? (
              <div className="consent-options">
                <label className="consent-option">
                  <div>
                    <strong>Essential Cookies</strong>
                    <span>
                      Required for sign-in sessions and core security. Always on.
                    </span>
                  </div>
                  <input type="checkbox" checked disabled aria-label="Essential cookies always on" />
                </label>

                <label className="consent-option" htmlFor="consent-pref-toggle">
                  <div>
                    <strong>Preferences</strong>
                    <span>Remember optional interface preferences in future releases.</span>
                  </div>
                  <input
                    id="consent-pref-toggle"
                    type="checkbox"
                    checked={draft.preferences}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, preferences: e.target.checked }))
                    }
                  />
                </label>

                <label className="consent-option" htmlFor="consent-analytics-toggle">
                  <div>
                    <strong>Analytics</strong>
                    <span>
                      Allow privacy-friendly Vercel Analytics page-view metrics when deployed on
                      Vercel.
                    </span>
                  </div>
                  <input
                    id="consent-analytics-toggle"
                    type="checkbox"
                    checked={draft.analytics}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, analytics: e.target.checked }))
                    }
                  />
                </label>
              </div>
            ) : null}

            {storageError ? (
              <div className="error-banner" role="alert">
                {storageError}
              </div>
            ) : null}

            <div className="consent-actions">
              <button
                type="button"
                className="outline-action"
                onClick={() =>
                  persistChoice('rejected', {
                    essential: true,
                    preferences: false,
                    analytics: false,
                  })
                }
              >
                Reject Non-Essential
              </button>

              {showPreferences ? (
                <button
                  type="button"
                  className="nav-secondary"
                  onClick={() => persistChoice('custom', draft)}
                >
                  Save Preferences
                </button>
              ) : (
                <button
                  type="button"
                  className="nav-secondary"
                  onClick={() => setShowPreferences(true)}
                >
                  Manage Preferences
                </button>
              )}

              <button
                type="button"
                className="nav-primary"
                onClick={() =>
                  persistChoice('accepted', {
                    essential: true,
                    preferences: true,
                    analytics: true,
                  })
                }
              >
                Accept All
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
