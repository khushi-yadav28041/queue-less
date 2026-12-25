import type { Metadata } from 'next'
import { ServicePicker } from '@/components/service-picker'
import { SiteShell } from '@/components/site-shell'
import { findServiceAny, listServiceMenu } from '@/lib/db'
import { RecommendationClient } from './recommendation-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Visit Recommendation',
  description:
    'Find the calmest remaining 30-minute visit window today using labelled demo history and live queue conditions.',
}

export default async function RecommendationPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>
}) {
  const sp = await searchParams
  const serviceId = sp.service?.trim() ?? ''
  const [service, menu] = await Promise.all([
    serviceId ? findServiceAny(serviceId).catch(() => undefined) : Promise.resolve(undefined),
    listServiceMenu().catch(() => []),
  ])

  return (
    <SiteShell>
      <div className="queue-page">
        <section className="page-hero">
          <div className="page-hero-inner">
            <span className="eyebrow">Smart Visit Recommendation</span>
            <h1>{service ? service.service_name : 'Find a calmer visit window'}</h1>
            <p>
              {service
                ? `${service.category} · ${service.department} — comparing today's remaining 30-minute windows between 09:00 and 18:00.`
                : 'Choose a service to view its suggested less-crowded visit window.'}
            </p>
          </div>
        </section>

        {!service ? (
          <ServicePicker
            targetPath="/recommendation"
            title={serviceId ? 'Service not found' : 'Select a service first'}
            description="Pick any service from the catalog to get a recommended 30-minute visit window inside today’s operating hours."
            services={menu}
          />
        ) : (
          <RecommendationClient serviceId={service.service_id} />
        )}
      </div>
    </SiteShell>
  )
}
