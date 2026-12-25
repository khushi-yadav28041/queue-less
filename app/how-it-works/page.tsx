import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { SiteShell } from '@/components/site-shell'

export const metadata: Metadata = {
  title: 'How It Works',
  description:
    'See how QueueLess turns live queue counts and labelled demo history into clear waiting-time estimates and visit windows.',
}

const STEPS = [
  {
    num: '01',
    title: 'Choose a service',
    desc: 'Pick the desk you need from the directory by category, department, or keyword search.',
  },
  {
    num: '02',
    title: 'Check the live queue',
    desc: 'View people waiting, active counters, the currently serving token, and crowd level.',
  },
  {
    num: '03',
    title: 'Join with a citizen account',
    desc: 'Sign in or create a free citizen account to join an active queue and prevent duplicate tokens.',
  },
  {
    num: '04',
    title: 'Track your token and position',
    desc: 'Follow people ahead of you, counter calls, and updates on your personal dashboard.',
  },
  {
    num: '05',
    title: 'Review the predicted wait',
    desc: 'Predictions blend current queue conditions with 30 days of demo history into a min–max range.',
  },
  {
    num: '06',
    title: 'Choose a calmer visit window',
    desc: 'Compare current conditions against remaining 30-minute windows between 09:00 and 18:00.',
  },
]

export default function HowItWorksPage() {
  return (
    <SiteShell>
      <section className="page-hero">
        <div className="page-hero-inner">
          <span className="eyebrow">The Workflow</span>
          <h1>How QueueLess works</h1>
          <p>
            A plain, predictable flow designed to replace guesswork with clear, labelled queue
            information before you visit a service centre.
          </p>
          <div className="hero-actions">
            <Link href="/services" className="nav-primary large">
              Explore Services <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/queue" className="nav-secondary large">
              Check Queue
            </Link>
          </div>
        </div>
      </section>

      <section className="content-section">
        <div className="content-inner">
          <div className="steps-grid">
            {STEPS.map((s) => (
              <div key={s.num} className="step">
                <span className="step-number">{s.num}</span>
                <div className="step-body">
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="panel-card soft">
            <div className="panel-header">
              <h2>How estimates are calculated</h2>
              <span className="demo-pill">DEMO HISTORICAL DATA</span>
            </div>
            <p style={{ fontSize: 14.5, color: 'var(--muted)' }}>
              The live queue wait estimate uses waiting count, active (non-offline) counters, and
              each service’s average handling time. Prediction views blend that snapshot with
              trailing 30-day check-in records and show a ±20–25% buffer with a confidence score so
              uncertainty stays visible.
            </p>
          </div>
        </div>
      </section>

      <section className="final-cta">
        <div className="final-cta-inner">
          <h2>Make the queue less uncertain.</h2>
          <p>Check any demo service desk now and keep your service selection as you explore.</p>
          <div className="final-cta-actions">
            <Link href="/services" className="nav-primary teal large">
              Browse Services
            </Link>
          </div>
        </div>
      </section>
    </SiteShell>
  )
}
