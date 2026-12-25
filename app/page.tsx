import Link from 'next/link'
import {
  Activity,
  ArrowDown,
  ArrowRight,
  BarChart3,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
import { HomeSearch } from '@/components/home-search'
import { SiteShell } from '@/components/site-shell'
import { getQueueSnapshot, listServices, type QueueSnapshot, type ServiceRow } from '@/lib/db'
import { buildServiceHref } from '@/lib/utils'

export const dynamic = 'force-dynamic'

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Choose a service',
    desc: 'Browse by category or search for the office desk you need.',
  },
  {
    num: '02',
    title: 'Check the live queue',
    desc: 'Review people waiting, open counters, and estimated wait time.',
  },
  {
    num: '03',
    title: 'Join the queue',
    desc: 'Reserve your place online with your citizen account.',
  },
  {
    num: '04',
    title: 'Get your token and position',
    desc: 'Receive a clear token number and track people ahead of you.',
  },
  {
    num: '05',
    title: 'See the predicted wait',
    desc: 'Review a labelled wait range, confidence score, and crowd level.',
  },
  {
    num: '06',
    title: 'Plan your visit window',
    desc: 'Pick a calmer 30-minute window inside operating hours.',
  },
]

const FEATURE_CARDS = [
  {
    href: '/queue',
    title: 'Live queue snapshot',
    desc: 'See waiting counts, active counters, and currently serving tokens before travelling.',
    icon: Activity,
  },
  {
    href: '/prediction',
    title: 'Smart wait estimates',
    desc: 'Clear min–max wait ranges and confidence scores backed by clearly labelled demo history.',
    icon: BarChart3,
  },
  {
    href: '/recommendation',
    title: 'Best-time recommendations',
    desc: 'Discover calmer 30-minute visit windows inside today’s 09:00–18:00 operating hours.',
    icon: CalendarClock,
  },
  {
    href: '/dashboard',
    title: 'Citizen dashboard',
    desc: 'Track your active token, people ahead, recent completed visits, and next steps.',
    icon: LayoutDashboard,
  },
  {
    href: '/account',
    title: 'Secure accounts',
    desc: 'Protected with bcrypt password hashing and HTTP-only signed session cookies.',
    icon: ShieldCheck,
  },
]

export default async function HomePage() {
  let services: ServiceRow[] = []
  let preview: QueueSnapshot | null = null

  try {
    services = await listServices()
    const targetId =
      services.find((s) => s.service_id === 'aadhaar-services')?.service_id ??
      services[0]?.service_id
    if (targetId) {
      preview = await getQueueSnapshot(targetId)
    }
  } catch {
    services = []
    preview = null
  }

  const popularServices = services.slice(0, 6)
  const fallbackPreview: QueueSnapshot = preview ?? {
    service_id: 'aadhaar-services',
    service_name: 'Aadhaar-related Services',
    category: 'Identity',
    department: 'Identity & Civil Records',
    is_active: true,
    waiting_count: 6,
    serving_count: 1,
    total_in_queue: 7,
    active_counters: 3,
    current_token: 'I-001',
    now_serving: [],
    next_tokens: [],
    average_service_time: 12,
    estimated_wait_time: 24,
    crowd_level: 'Low',
    is_demo_state: true,
    last_updated: new Date().toISOString(),
  }

  const totalDots = 12
  const filledDots = Math.min(totalDots - 1, Math.max(1, fallbackPreview.waiting_count))

  return (
    <SiteShell>
      <div className="landing">
        <section className="hero-section">
          <div className="hero-pattern" aria-hidden="true" />
          <div className="hero-inner">
            <div className="hero-copy">
              <span className="eyebrow">Plan Your Visit</span>
              <h1>
                Know the <span>Queue.</span>
              </h1>
              <p className="hero-subline">A calmer way to plan your visit.</p>
              <p className="hero-lede">
                Choose a service, check the queue, then decide when to go.
              </p>
              <div className="hero-actions">
                <Link href="/services" className="nav-primary large">
                  Explore Services <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link
                  href={buildServiceHref('/queue', fallbackPreview.service_id)}
                  className="nav-secondary large"
                >
                  Check Queue
                </Link>
              </div>
              <p className="hero-trust">
                Free to use · No waiting in line to check the line · Prototype data labelled clearly
              </p>
            </div>

            <div className="preview-wrap">
              <div className="preview-card" aria-label="Live queue preview">
                <div className="preview-top">
                  <span className="live-label">
                    <span className="pulse-dot" aria-hidden="true" />
                    Live now
                  </span>
                  <span className="demo-pill">DEMO / EXAMPLE STATE</span>
                </div>

                <div className="preview-service">
                  <span className="preview-service-icon" aria-hidden="true">
                    <Building2 size={20} />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div className="preview-service-name">{fallbackPreview.service_name}</div>
                    <div className="preview-service-meta">
                      {fallbackPreview.category} · {fallbackPreview.department}
                    </div>
                  </div>
                </div>

                <div className="preview-stats">
                  <div className="preview-stat">
                    <span className="preview-stat-label">People waiting</span>
                    <span className="preview-stat-value">{fallbackPreview.waiting_count}</span>
                  </div>
                  <div className="preview-stat">
                    <span className="preview-stat-label">Active counters</span>
                    <span className="preview-stat-value">{fallbackPreview.active_counters}</span>
                  </div>
                  <div className="preview-stat">
                    <span className="preview-stat-label">Estimated wait</span>
                    <span className="preview-stat-value teal">
                      {fallbackPreview.estimated_wait_time}m
                    </span>
                  </div>
                </div>

                <div className="queue-dots" aria-hidden="true">
                  {Array.from({ length: totalDots }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`queue-dot ${
                        idx === 0 ? 'current' : idx <= filledDots ? 'filled' : ''
                      }`}
                    />
                  ))}
                </div>

                <div className="preview-foot">
                  <span>A snapshot of the current service queue.</span>
                  <Link
                    href={buildServiceHref('/queue', fallbackPreview.service_id)}
                    className="text-action"
                    style={{ fontSize: 12.5, flexShrink: 0 }}
                  >
                    Open <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="value-strip" aria-label="Core benefits">
          <div className="value-strip-inner">
            <div className="value-item">
              <span className="value-icon" aria-hidden="true">
                <Users size={18} />
              </span>
              <div>
                <h2>Live queue transparency</h2>
                <p>See waiting counts and open counters before leaving home.</p>
              </div>
            </div>
            <div className="value-item">
              <span className="value-icon" aria-hidden="true">
                <Clock size={18} />
              </span>
              <div>
                <h2>Clear wait estimates</h2>
                <p>Prototype estimates show ranges and confidence — never guarantees.</p>
              </div>
            </div>
            <div className="value-item">
              <span className="value-icon" aria-hidden="true">
                <Sparkles size={18} />
              </span>
              <div>
                <h2>Plan around peak hours</h2>
                <p>Find calmer 30-minute visit windows inside operating hours.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="content-section">
          <div className="content-inner">
            <div className="section-intro centered">
              <span className="eyebrow">Explore</span>
              <h2>Find the service you need.</h2>
              <p>
                Useful information, not noise. Search by service name or category to inspect its
                queue snapshot.
              </p>
            </div>

            <HomeSearch
              services={services.map((s) => ({
                service_id: s.service_id,
                service_name: s.service_name,
                category: s.category,
                description: s.description,
                keywords: s.keywords,
              }))}
            />

            {popularServices.length > 0 ? (
              <div className="service-grid">
                {popularServices.map((svc) => (
                  <article key={svc.service_id} className="service-card">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <span className="chip-teal">{svc.category}</span>
                      <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>
                        ~{svc.average_service_time} min/visit
                      </span>
                    </div>
                    <h3>{svc.service_name}</h3>
                    <p>{svc.description}</p>
                    <div className="service-card-actions">
                      <Link
                        href={buildServiceHref('/queue', svc.service_id)}
                        className="text-action"
                      >
                        View queue <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="state-card">
                <h3>No services found</h3>
                <p>Run the database setup script to load the demo service catalog.</p>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <Link href="/services" className="text-action">
                View all services <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <section className="content-section soft">
          <div className="content-inner">
            <div className="section-intro">
              <span className="eyebrow">The Workflow</span>
              <h2>Six calm steps from search to visit.</h2>
              <p>Make the queue less uncertain before you even leave the house.</p>
            </div>

            <div className="steps-grid">
              {WORKFLOW_STEPS.map((step) => (
                <div key={step.num} className="step">
                  <span className="step-number">{step.num}</span>
                  <div className="step-body">
                    <h3>{step.title}</h3>
                    <p>{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="features-section">
          <div className="content-inner">
            <div className="section-intro centered">
              <span className="eyebrow">Built Around The Citizen</span>
              <h2>Everything needed to plan a visit calmly.</h2>
              <p>Prototype data stays clearly labelled across every screen.</p>
            </div>

            <div className="feature-grid">
              {FEATURE_CARDS.map((card) => {
                const Icon = card.icon
                return (
                  <Link key={card.title} href={card.href} className="feature-card">
                    <span className="feature-icon" aria-hidden="true">
                      <Icon size={20} />
                    </span>
                    <h3>{card.title}</h3>
                    <p>{card.desc}</p>
                    <span className="feature-arrow">
                      Explore <ArrowRight size={14} aria-hidden="true" />
                    </span>
                  </Link>
                )
              })}
            </div>
          </div>
        </section>

        <section className="analysis-section">
          <div className="analysis-inner">
            <div className="analysis-copy">
              <span className="eyebrow">The Platform</span>
              <h2>A calmer way to plan your visit.</h2>
              <p>
                QueueLess combines live queue signals with labelled demo historical check-ins so
                you can see an honest wait range and decide when a visit is likely to feel lighter.
              </p>
              <div style={{ marginTop: 4 }}>
                <Link href="/how-it-works" className="text-action">
                  How it works <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="data-flow" aria-label="Wait prediction data flow diagram">
              <div className="data-flow-row">
                <span className="data-flow-pill">Queue length</span>
                <span className="data-flow-pill">Active counters</span>
                <span className="data-flow-pill">Average service time</span>
                <span className="data-flow-pill">Historical check-ins</span>
              </div>
              <div className="data-flow-arrow" aria-hidden="true">
                <ArrowDown size={20} />
              </div>
              <div className="data-flow-core">Predicted Wait</div>
              <div className="data-flow-arrow" aria-hidden="true">
                <ArrowDown size={20} />
              </div>
              <div className="data-flow-row">
                <span className="data-flow-out">Wait range</span>
                <span className="data-flow-out">Crowd level</span>
                <span className="data-flow-out">Best time to visit</span>
              </div>
            </div>
          </div>
        </section>

        <section className="content-section soft" style={{ paddingTop: 64, paddingBottom: 64 }}>
          <div
            className="content-inner"
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 24,
            }}
          >
            <div style={{ maxWidth: 620, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="eyebrow">Citizen Access</span>
              <h2 style={{ fontSize: 'clamp(22px, 3vw, 30px)', fontWeight: 800 }}>
                Create a citizen account to join queues and track your visit.
              </h2>
              <p style={{ fontSize: 14, color: 'var(--muted)' }}>
                Already have an account?{' '}
                <Link href="/login" className="auth-link">
                  Sign in
                </Link>
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <Link href="/register" className="nav-primary large">
                <CheckCircle2 size={16} aria-hidden="true" /> Create Account
              </Link>
            </div>
          </div>
        </section>

        <section className="final-cta">
          <div className="final-cta-inner">
            <h2>Designed to make a public-service visit feel less uncertain.</h2>
            <p>
              Browse demo public services, check live queue snapshots, and explore honest
              rule-based waiting-time estimates.
            </p>
            <div className="final-cta-actions">
              <Link href="/services" className="nav-primary teal large">
                Explore Services
              </Link>
              <Link href="/register" className="outline-action on-dark" style={{ minHeight: 48, padding: '0 24px', fontSize: 14 }}>
                Create Account
              </Link>
            </div>
          </div>
        </section>
      </div>
    </SiteShell>
  )
}
