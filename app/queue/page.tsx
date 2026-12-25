import type { Metadata } from 'next'
import { ServicePicker } from '@/components/service-picker'
import { SiteShell } from '@/components/site-shell'
import { getCurrentUser } from '@/lib/auth'
import {
  getCitizenDashboard,
  getQueueSnapshot,
  listServiceMenu,
} from '@/lib/db'
import { QueueClient } from './queue-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Live Queue',
  description:
    'Check live queue counts, open counters, currently serving tokens, and estimated wait times.',
}

export default async function QueuePage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>
}) {
  const sp = await searchParams
  const serviceId = sp.service?.trim() ?? ''

  const [menu, user] = await Promise.all([
    listServiceMenu().catch(() => []),
    getCurrentUser(),
  ])

  const snapshot = serviceId ? await getQueueSnapshot(serviceId).catch(() => null) : null
  let activeVisit = null
  if (user && user.role === 'CITIZEN' && snapshot) {
    const dash = await getCitizenDashboard(user.id).catch(() => null)
    activeVisit = dash?.active_visit ?? null
  }

  return (
    <SiteShell>
      <div className="queue-page">
        <section className="page-hero">
          <div className="page-hero-inner">
            <span className="eyebrow">Live Queue Overview</span>
            <h1>{snapshot ? snapshot.service_name : 'Check a live queue'}</h1>
            <p>
              {snapshot
                ? `${snapshot.category} · ${snapshot.department} — live snapshot with labelled demo prototype state.`
                : 'Select a public service to view waiting counts, active counters, and estimated wait time.'}
            </p>
          </div>
        </section>

        {!snapshot ? (
          <ServicePicker
            targetPath="/queue"
            title={serviceId ? 'Service not found' : 'Choose a service first'}
            description={
              serviceId
                ? `We could not find an active or paused service matching "${serviceId}". Please pick one from the directory.`
                : 'Pick any service from the catalog to inspect its live queue and join with your citizen account.'
            }
            services={menu}
          />
        ) : (
          <QueueClient
            serviceId={snapshot.service_id}
            initialSnapshot={snapshot}
            initialActiveVisit={activeVisit}
            initialUser={
              user ? { id: user.id, name: user.name, role: user.role } : null
            }
          />
        )}
      </div>
    </SiteShell>
  )
}
