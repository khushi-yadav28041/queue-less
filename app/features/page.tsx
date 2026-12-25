import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarClock,
  LayoutDashboard,
  ShieldCheck,
  Tag,
} from 'lucide-react'
import { SiteShell } from '@/components/site-shell'

export const metadata: Metadata = {
  title: 'Features',
  description:
    'Explore live queue snapshots, wait predictions, visit-window recommendations, citizen dashboards, and QueueLess honesty standards.',
}

const FEATURES = [
  {
    icon: Activity,
    title: 'Live queue snapshots',
    desc: 'People waiting, active counters, current serving tokens, and crowd badges refreshed cleanly without layout jump.',
    href: '/queue',
  },
  {
    icon: BarChart3,
    title: 'AI waiting-time predictions',
    desc: 'Rule-based waiting estimates with min–max range, confidence bar, conceptual inputs, and clear reasoning bullets.',
    href: '/prediction',
  },
  {
    icon: CalendarClock,
    title: 'Smart visit recommendations',
    desc: 'Scores remaining 30-minute windows between 09:00 and 18:00 using peak-hour curves and historical hour buckets.',
    href: '/recommendation',
  },
  {
    icon: LayoutDashboard,
    title: 'Citizen visit dashboard',
    desc: 'Active token status, people ahead, estimated wait, recent visits, saved services, and unread notifications.',
    href: '/dashboard',
  },
  {
    icon: ShieldCheck,
    title: 'Role-based staff workspace',
    desc: 'Separate staff and admin portal to call tokens, start service, mark complete/no-show/cancel, and toggle counters.',
    href: '/admin/login',
  },
  {
    icon: Tag,
    title: 'Preserved service context',
    desc: 'Navigating among services, queue, prediction, and recommendation always preserves ?service={service_id}.',
    href: '/services',
  },
]

export default function FeaturesPage() {
  return (
    <SiteShell>
      <section className="page-hero">
        <div className="page-hero-inner">
          <span className="eyebrow">The Platform</span>
          <h1>Useful information, not noise.</h1>
          <p>
            Every screen in QueueLess focuses on helping citizens decide when to visit and letting
            staff keep queues moving smoothly.
          </p>
          <div className="hero-actions">
            <Link href="/services" className="nav-primary large">
              Browse Services <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="content-section">
        <div className="content-inner">
          <div className="feature-grid">
            {FEATURES.map((f) => {
              const Icon = f.icon
              return (
                <Link key={f.title} href={f.href} className="feature-card flat">
                  <span className="feature-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <h3>{f.title}</h3>
                  <p>{f.desc}</p>
                  <span className="feature-arrow">
                    Open <ArrowRight size={14} aria-hidden="true" />
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      <section className="content-section soft">
        <div className="content-inner">
          <div className="section-intro">
            <span className="eyebrow">Honest By Design</span>
            <h2>Prototype data stays clearly labelled.</h2>
            <p>
              QueueLess avoids misleading claims so citizens always know what is simulated and what
              is an estimate.
            </p>
          </div>
          <div className="before-visit" style={{ marginTop: 0 }}>
            <div>
              <h3>Demo labels everywhere</h3>
              <p>
                Simulated queues, conceptual inputs, and historical check-ins display amber pills
                such as DEMO / EXAMPLE STATE and DEMO HISTORICAL DATA.
              </p>
            </div>
            <div>
              <h3>No real personal data in seeds</h3>
              <p>
                Seeded demo queue rows and 30+ days of history are synthetic records without real
                citizen names, phone numbers, or ID documents.
              </p>
            </div>
            <div>
              <h3>Predictions are estimates</h3>
              <p>
                Wait times and best-window suggestions are rule-based estimates, never guaranteed
                waiting durations or official government scheduling.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="final-cta">
        <div className="final-cta-inner">
          <h2>Ready to explore a live queue snapshot?</h2>
          <p>Start with any public service in the demo catalog.</p>
          <div className="final-cta-actions">
            <Link href="/services" className="nav-primary teal large">
              Explore Services
            </Link>
          </div>
        </div>
      </section>
    </SiteShell>
  )
}
