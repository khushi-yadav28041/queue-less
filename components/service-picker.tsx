import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { ServiceMenuRow } from '@/lib/db'
import { buildServiceHref } from '@/lib/utils'

export function ServicePicker({
  targetPath,
  title,
  description,
  services,
}: {
  targetPath: string
  title: string
  description: string
  services: ServiceMenuRow[]
}) {
  return (
    <div className="queue-main">
      <div className="state-card">
        <span className="eyebrow">Select A Service</span>
        <h2>{title}</h2>
        <p>{description}</p>
        <Link href="/services" className="nav-primary large">
          Browse All Services <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>

      {services.length > 0 ? (
        <div className="panel-card">
          <div className="panel-header">
            <h2>Quick pick</h2>
            <span className="demo-pill">DEMO / EXAMPLE STATE</span>
          </div>
          <div className="service-grid">
            {services.slice(0, 6).map((svc) => (
              <Link
                key={svc.service_id}
                href={buildServiceHref(targetPath, svc.service_id)}
                className="service-card"
                style={{ textDecoration: 'none' }}
              >
                <span className="chip-teal" style={{ alignSelf: 'flex-start' }}>
                  {svc.category}
                </span>
                <h3>{svc.service_name}</h3>
                <p>{svc.description}</p>
                <span className="text-action" style={{ fontSize: 13 }}>
                  Select <ArrowRight size={14} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
