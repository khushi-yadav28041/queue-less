'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Layers, LogOut, Menu, X } from 'lucide-react'

interface NavUser {
  id: number
  name: string
  email: string
  role: 'CITIZEN' | 'ADMIN' | 'STAFF'
}

const NAV_ITEMS = [
  { href: '/', label: 'Home' },
  { href: '/services', label: 'Services' },
  { href: '/how-it-works', label: 'How It Works' },
  { href: '/features', label: 'Features' },
  { href: '/queue', label: 'Queue' },
  { href: '/about', label: 'About' },
]

export function BrandMark({ onDark = false }: { onDark?: boolean }) {
  return (
    <Link href="/" className={`brand ${onDark ? 'brand-on-dark' : ''}`}>
      <span className="brand-mark" aria-hidden="true">
        <Layers size={16} strokeWidth={2.4} />
      </span>
      <span>
        Queue<span className="brand-accent">Less</span>
      </span>
    </Link>
  )
}

export function SiteShell({
  children,
  variant = 'default',
}: {
  children: React.ReactNode
  variant?: 'default' | 'services'
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [compact, setCompact] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [user, setUser] = useState<NavUser | null | undefined>(undefined)

  useEffect(() => {
    let active = true
    fetch('/api/auth/me', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null
        const data = (await res.json()) as { user?: NavUser | null }
        return data.user ?? null
      })
      .then((u) => {
        if (active) setUser(u)
      })
      .catch(() => {
        if (active) setUser(null)
      })
    return () => {
      active = false
    }
  }, [pathname])

  useEffect(() => {
    if (variant !== 'default') return
    const onScroll = () => {
      setCompact(window.scrollY > 18)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [variant])

  // Close mobile drawer on route change.
  useEffect(() => {
    setDrawerOpen(false)
  }, [pathname])

  // Close mobile drawer on Escape.
  useEffect(() => {
    if (!drawerOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [drawerOpen])

  const handleSignOut = async () => {
    await fetch('/api/auth', { method: 'DELETE' }).catch(() => undefined)
    setUser(null)
    setDrawerOpen(false)
    router.refresh()
  }

  const openCookieSettings = () => {
    window.dispatchEvent(new CustomEvent('queueless:open-cookie-settings'))
  }

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)

  const accountHref = user && user.role !== 'CITIZEN' ? '/admin' : '/account'
  const accountLabel = user && user.role !== 'CITIZEN' ? 'Admin Portal' : 'My Account'
  const initial = user?.name?.trim()[0]?.toUpperCase() || 'Q'

  return (
    <div className="site-shell">
      <header className={variant === 'services' ? 'services-nav' : `landing-nav ${compact ? 'compact' : ''}`}>
        <div className="landing-nav-inner" style={variant === 'services' ? { height: 70 } : undefined}>
          <BrandMark />

          <nav aria-label="Primary navigation">
            <ul className="site-nav-links">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="site-nav-link"
                    aria-current={isActive(item.href) ? 'page' : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="site-nav-actions">
            {user === undefined ? (
              <div className="site-auth-placeholder" aria-hidden="true" />
            ) : user ? (
              <>
                <Link href={accountHref} className="site-account-pill">
                  <span className="site-avatar" aria-hidden="true">
                    {initial}
                  </span>
                  <span>{accountLabel}</span>
                </Link>
                <button
                  type="button"
                  className="outline-action"
                  style={{ minHeight: 40, padding: '0 12px' }}
                  onClick={handleSignOut}
                  aria-label="Sign out"
                >
                  <LogOut size={16} />
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="nav-secondary">
                  Sign In
                </Link>
                <Link href="/register" className="nav-primary">
                  Create Account
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="menu-toggle site-menu-button"
            aria-expanded={drawerOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setDrawerOpen((prev) => !prev)}
          >
            {drawerOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {drawerOpen ? (
        <nav
          id="mobile-nav-drawer"
          className="mobile-drawer"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="mobile-drawer-link"
              aria-current={isActive(item.href) ? 'page' : undefined}
              onClick={() => setDrawerOpen(false)}
            >
              <span>{item.label}</span>
            </Link>
          ))}

          <div className="mobile-drawer-actions">
            {user ? (
              <>
                <Link
                  href={accountHref}
                  className="nav-primary large"
                  onClick={() => setDrawerOpen(false)}
                >
                  {accountLabel}
                </Link>
                {user.role === 'CITIZEN' ? (
                  <Link
                    href="/dashboard"
                    className="nav-secondary large"
                    onClick={() => setDrawerOpen(false)}
                  >
                    Visit Dashboard
                  </Link>
                ) : null}
                <button
                  type="button"
                  className="outline-action"
                  style={{ minHeight: 46 }}
                  onClick={handleSignOut}
                >
                  <LogOut size={16} />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/register"
                  className="nav-primary large"
                  onClick={() => setDrawerOpen(false)}
                >
                  Create Account
                </Link>
                <Link
                  href="/login"
                  className="nav-secondary large"
                  onClick={() => setDrawerOpen(false)}
                >
                  Sign In
                </Link>
              </>
            )}
            <Link
              href="/admin/login"
              className="mobile-drawer-link"
              style={{ fontSize: 14, color: 'var(--muted)' }}
              onClick={() => setDrawerOpen(false)}
            >
              Admin Portal
            </Link>
          </div>
        </nav>
      ) : null}

      <main className="site-main">{children}</main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div>
            <BrandMark onDark />
            <p>
              A calmer way to plan public-service visits. Check live queue snapshots, view
              labelled wait estimates, and pick a quieter visit window.
            </p>
          </div>

          <div>
            <h3>Explore</h3>
            <ul>
              <li>
                <Link href="/services">Services</Link>
              </li>
              <li>
                <Link href="/how-it-works">How It Works</Link>
              </li>
              <li>
                <Link href="/features">Features</Link>
              </li>
              <li>
                <Link href="/queue">Queue</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3>Account</h3>
            <ul>
              <li>
                <Link href="/login">Login</Link>
              </li>
              <li>
                <Link href="/register">Register</Link>
              </li>
              <li>
                <Link href="/account">My Account</Link>
              </li>
              <li>
                <Link href="/admin/login">Admin Portal</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3>Privacy</h3>
            <ul>
              <li>
                <button
                  type="button"
                  className="footer-cookie-btn"
                  onClick={openCookieSettings}
                >
                  Cookie Settings
                </button>
              </li>
              <li>
                <Link href="/about#privacy">How cookies are used</Link>
              </li>
              <li>
                <Link href="/about">About QueueLess</Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="site-footer-bottom">
          <span>QueueLess · Prototype · Not an official government service</span>
          <span>Simulated queue &amp; prediction figures are clearly labelled as demo data.</span>
        </div>
      </footer>
    </div>
  )
}
