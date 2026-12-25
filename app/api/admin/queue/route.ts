import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getAdminOverview, getAdminQueues, performAdminQueueAction } from '@/lib/admin-queue'
import { handleApiError, readJsonBody } from '@/lib/api-helpers'
import { getCurrentUser, requireRole } from '@/lib/auth'

export const dynamic = 'force-dynamic'

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('call_next'),
    service_id: z.string().trim().min(1),
    counter_id: z.number().int().positive().optional(),
  }),
  z.object({
    action: z.literal('start_service'),
    queue_id: z.number().int().positive(),
    service_id: z.string().trim().optional(),
  }),
  z.object({
    action: z.literal('complete'),
    queue_id: z.number().int().positive(),
    service_id: z.string().trim().optional(),
  }),
  z.object({
    action: z.literal('no_show'),
    queue_id: z.number().int().positive(),
    service_id: z.string().trim().optional(),
  }),
  z.object({
    action: z.literal('cancel'),
    queue_id: z.number().int().positive(),
    service_id: z.string().trim().optional(),
  }),
  z.object({
    action: z.literal('set_counter_status'),
    counter_id: z.number().int().positive(),
    status: z.enum(['AVAILABLE', 'BUSY', 'OFFLINE']),
  }),
])

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser()
    requireRole(user, ['ADMIN', 'STAFF'])

    const { searchParams } = new URL(request.url)
    const serviceId = searchParams.get('service') ?? undefined
    const view = searchParams.get('view')

    if (view === 'overview') {
      const overview = await getAdminOverview()
      return NextResponse.json({ overview })
    }

    const queues = await getAdminQueues(serviceId)
    return NextResponse.json({ queues })
  } catch (err) {
    return handleApiError(err, 'admin/queue:GET')
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser()
    requireRole(user, ['ADMIN', 'STAFF'])

    const parsedBody = await readJsonBody(request)
    if (!parsedBody.ok) return parsedBody.response

    const raw = parsedBody.data as Record<string, unknown>
    const input = actionSchema.parse({
      action: raw.action,
      service_id: raw.service_id,
      queue_id: raw.queue_id,
      counter_id: raw.counter_id,
      status: raw.status,
    })

    const result = await performAdminQueueAction(user.id, input)
    const queues = await getAdminQueues(result.service_id)
    return NextResponse.json({ result, queues })
  } catch (err) {
    return handleApiError(err, 'admin/queue:POST')
  }
}
