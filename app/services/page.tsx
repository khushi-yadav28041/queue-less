import type { Metadata } from 'next'
import { ServicesDirectory } from '@/components/services-directory'
import { SiteShell } from '@/components/site-shell'
import { getCurrentUser } from '@/lib/auth'
import { getAccountData, listServices, type ServiceRow } from '@/lib/db'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Services',
  description:
    'Browse public-service demo desks, filter by category or department, and open live queue snapshots.',
}

export default async function ServicesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const sp = await searchParams
  let services: ServiceRow[] = []
  let loadError = false
  let isCitizen = false
  let initialSavedIds: string[] = []

  try {
    const [svcList, user] = await Promise.all([listServices(), getCurrentUser()])
    services = svcList
    if (user && user.role === 'CITIZEN') {
      isCitizen = true
      const acct = await getAccountData(user.id).catch(() => null)
      initialSavedIds = acct?.saved.map((s) => s.service_id) ?? []
    }
  } catch {
    loadError = true
  }

  return (
    <SiteShell variant="services">
      <div className="services-page">
        <section className="services-hero" style={{ paddingTop: 56 }}>
          <div className="services-hero-inner">
            <span className="eyebrow">Live Services</span>
            <h1>Find your place in line</h1>
            <p>
              Browse the citizen-service directory, check typical documents, and open any queue
              snapshot to see current waiting counts and estimated times.
            </p>
          </div>
        </section>

        {loadError ? (
          <div className="services-content">
            <div className="state-card">
              <h2>Services unavailable</h2>
              <p>Could not load the service directory right now. Please try refreshing the page.</p>
              <a href="/services" className="nav-primary">
                Try again
              </a>
            </div>
          </div>
        ) : (
          <ServicesDirectory
            initialServices={services}
            initialQuery={sp.q ?? ''}
            isCitizen={isCitizen}
            initialSavedIds={initialSavedIds}
          />
        )}
      </div>
    </SiteShell>
  )
}
