import type { Metadata } from 'next'
import { ServicePicker } from '@/components/service-picker'
import { SiteShell } from '@/components/site-shell'
import { findServiceAny, listServiceMenu } from '@/lib/db'
import { PredictionClient } from './prediction-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Wait Prediction',
  description:
    'Inspect rule-based waiting-time estimates, min–max ranges, and confidence scores built from labelled demo history.',
}

export default async function PredictionPage({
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
            <span className="eyebrow">AI Waiting-Time Prediction</span>
            <h1>{service ? service.service_name : 'Estimate your wait'}</h1>
            <p>
              {service
                ? `${service.category} · ${service.department} — transparent prototype estimate with uncertainty range.`
                : 'Choose a service to inspect a predicted waiting range and confidence level.'}
            </p>
          </div>
        </section>

        {!service ? (
          <ServicePicker
            targetPath="/prediction"
            title={serviceId ? 'Service not found' : 'Pick a service to predict'}
            description="Select a public service from the directory to analyze queue conditions and see a labelled wait estimate."
            services={menu}
          />
        ) : (
          <PredictionClient serviceId={service.service_id} />
        )}
      </div>
    </SiteShell>
  )
}
