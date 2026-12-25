import type { Metadata } from 'next'
import Link from 'next/link'
import { SiteShell } from '@/components/site-shell'

export const metadata: Metadata = {
  title: 'About',
  description:
    'Learn about QueueLess — a civic queue-transparency prototype, why simulated data is labelled, and how cookies are handled.',
}

export default function AboutPage() {
  return (
    <SiteShell>
      <section className="page-hero">
        <div className="page-hero-inner">
          <span className="eyebrow">About QueueLess</span>
          <h1>Calm, transparent queue planning.</h1>
          <p>
            QueueLess is a citizen-facing queue transparency prototype for public service centres.
            It is not an official government service, and all simulated data is clearly labelled as
            demo data.
          </p>
        </div>
      </section>

      <section className="content-section">
        <div className="content-inner">
          <div className="admin-grid-2">
            <article className="panel-card">
              <span className="eyebrow">The Prototype</span>
              <h2 style={{ fontSize: 24, fontWeight: 800 }}>Built for clarity first</h2>
              <p style={{ fontSize: 14.5, color: 'var(--muted)' }}>
                This application demonstrates how a public-service centre could share live waiting
                counts, active counters, wait-time ranges, and quieter visit windows without
                forcing citizens to guess or wait blindly in line.
              </p>
              <p style={{ fontSize: 14.5, color: 'var(--muted)' }}>
                Seeded queues, historical wait records, and prediction outputs are simulated
                examples labelled with DEMO pills. Wait predictions are rule-based estimates, not
                real measurements or official guarantees.
              </p>
            </article>

            <article className="panel-card">
              <span className="eyebrow">The Purpose</span>
              <h2 style={{ fontSize: 24, fontWeight: 800 }}>Make the queue less uncertain</h2>
              <p style={{ fontSize: 14.5, color: 'var(--muted)' }}>
                Uncertainty makes routine civic errands stressful. By combining a clean service
                directory, transparent token tracking, and practical visit-window guidance,
                QueueLess aims to make visits calmer for citizens and more organized for staff.
              </p>
              <p style={{ fontSize: 14.5, color: 'var(--muted)' }}>
                Role-based accounts separate citizen queue tracking from counter and service
                administration.
              </p>
            </article>
          </div>

          <article id="privacy" className="panel-card soft">
            <span className="eyebrow">Privacy &amp; Cookies</span>
            <h2 style={{ fontSize: 24, fontWeight: 800 }}>How QueueLess uses cookies</h2>
            <p style={{ fontSize: 14.5, color: 'var(--muted)' }}>
              QueueLess stores only what is needed to run the prototype honestly:
            </p>
            <ul style={{ margin: 0, paddingLeft: 20, color: 'var(--muted)', fontSize: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <li>
                <strong>Essential session cookie (queueless_session):</strong> HTTP-only, signed,
                SameSite=Lax cookie used exclusively for authentication when you sign in.
              </li>
              <li>
                <strong>Cookie consent preference (queueless_cookie_consent_v1):</strong> Stored in
                your browser so your choice persists across visits without re-opening the prompt.
                Closing the dialog without saving is not treated as consent.
              </li>
              <li>
                <strong>Optional analytics:</strong> Privacy-friendly Vercel Analytics loads only
                when deployed on Vercel and only after you explicitly allow analytics cookies.
              </li>
              <li>
                <strong>No app data in localStorage:</strong> Services, queues, tokens, and
                account profiles live solely in the database.
              </li>
            </ul>
            <p style={{ fontSize: 13.5, color: 'var(--muted)' }}>
              You can update your choices at any time using the{' '}
              <strong>Cookie Settings</strong> button in the footer.
            </p>
          </article>
        </div>
      </section>

      <section className="final-cta">
        <div className="final-cta-inner">
          <h2>See the prototype in action.</h2>
          <p>Explore the demo service directory and check any queue snapshot.</p>
          <div className="final-cta-actions">
            <Link href="/services" className="nav-primary teal large">
              Explore Services
            </Link>
            <Link
              href="/how-it-works"
              className="outline-action on-dark"
              style={{ minHeight: 48, padding: '0 24px', fontSize: 14 }}
            >
              How It Works
            </Link>
          </div>
        </div>
      </section>
    </SiteShell>
  )
}
