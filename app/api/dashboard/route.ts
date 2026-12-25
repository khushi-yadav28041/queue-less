import { NextResponse } from 'next/server'
import { handleApiError } from '@/lib/api-helpers'
import { getCurrentUser, requireRole } from '@/lib/auth'
import { getCitizenDashboard } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const user = await getCurrentUser()
    requireRole(user, ['CITIZEN'])
    const dashboard = await getCitizenDashboard(user.id)
    return NextResponse.json({ dashboard })
  } catch (err) {
    return handleApiError(err, 'dashboard')
  }
}
