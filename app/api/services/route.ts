import { NextResponse } from 'next/server'
import { handleApiError } from '@/lib/api-helpers'
import { listServices } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const services = await listServices({
      q: searchParams.get('q') ?? undefined,
      category: searchParams.get('category') ?? undefined,
      department: searchParams.get('department') ?? undefined,
    })
    return NextResponse.json({ services })
  } catch (err) {
    return handleApiError(err, 'services')
  }
}
