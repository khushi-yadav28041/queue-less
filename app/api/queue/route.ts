import { NextResponse } from 'next/server'
import { z } from 'zod'
import { handleApiError, readJsonBody } from '@/lib/api-helpers'
import { getCurrentUser, requireRole } from '@/lib/auth'
import { getCitizenDashboard, getQueueSnapshot, joinQueue } from '@/lib/db'

export const dynamic = 'force-dynamic'

const joinSchema = z.object({
  service_id: z.string().trim().min(1, 'Please select a service.'),
})

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const serviceId = searchParams.get('service')?.trim() ?? ''
    if (!serviceId) {
      return NextResponse.json(
        { error: 'SERVICE_REQUIRED', message: 'A service query parameter is required.' },
        { status: 400 }
      )
    }

    const snapshot = await getQueueSnapshot(serviceId)
    if (!snapshot) {
      return NextResponse.json(
        { error: 'SERVICE_NOT_FOUND', message: 'Service not found.' },
        { status: 400 }
      )
    }

    const user = await getCurrentUser()
    let activeVisit = null
    if (user && user.role === 'CITIZEN') {
      const dash = await getCitizenDashboard(user.id)
      activeVisit = dash.active_visit
    }

    return NextResponse.json({ snapshot, active_visit: activeVisit })
  } catch (err) {
    return handleApiError(err, 'queue:GET')
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser()
    requireRole(user, ['CITIZEN'])

    const parsedBody = await readJsonBody(request)
    if (!parsedBody.ok) return parsedBody.response

    const raw = parsedBody.data as Record<string, unknown>
    const rawId = typeof raw.service_id === 'string' ? raw.service_id.trim() : ''
    if (!rawId) {
      return NextResponse.json(
        { error: 'SERVICE_REQUIRED', message: 'Please choose a service to join.' },
        { status: 400 }
      )
    }

    const parsed = joinSchema.parse({ service_id: rawId })
    const queue = await joinQueue(parsed.service_id, user.id)
    return NextResponse.json({ queue }, { status: 201 })
  } catch (err) {
    return handleApiError(err, 'queue:POST')
  }
}
