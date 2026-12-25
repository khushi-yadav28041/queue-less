import { NextResponse } from 'next/server'
import { z } from 'zod'
import { handleApiError, readJsonBody } from '@/lib/api-helpers'
import { getCurrentUser, requireRole } from '@/lib/auth'
import { getAccountData, removeSavedService, saveServiceForUser } from '@/lib/db'

export const dynamic = 'force-dynamic'

const saveSchema = z.object({
  service_id: z.string().trim().min(1, 'service_id is required.'),
})

export async function GET() {
  try {
    const user = await getCurrentUser()
    requireRole(user, ['CITIZEN'])
    const data = await getAccountData(user.id)
    if (!data) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Account not found.' },
        { status: 404 }
      )
    }
    return NextResponse.json(data)
  } catch (err) {
    return handleApiError(err, 'account:GET')
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser()
    requireRole(user, ['CITIZEN'])

    const parsedBody = await readJsonBody(request)
    if (!parsedBody.ok) return parsedBody.response

    const raw = parsedBody.data as Record<string, unknown>
    const parsed = saveSchema.parse({ service_id: raw.service_id })
    await saveServiceForUser(user.id, parsed.service_id)
    return NextResponse.json({ ok: true, service_id: parsed.service_id }, { status: 201 })
  } catch (err) {
    return handleApiError(err, 'account:POST')
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser()
    requireRole(user, ['CITIZEN'])

    const { searchParams } = new URL(request.url)
    const serviceId = searchParams.get('service')?.trim() ?? ''
    if (!serviceId) {
      return NextResponse.json(
        { error: 'SERVICE_REQUIRED', message: 'Query parameter service is required.' },
        { status: 400 }
      )
    }
    await removeSavedService(user.id, serviceId)
    return NextResponse.json({ ok: true })
  } catch (err) {
    return handleApiError(err, 'account:DELETE')
  }
}
