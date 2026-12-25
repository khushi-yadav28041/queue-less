import { NextResponse } from 'next/server'
import { handleApiError } from '@/lib/api-helpers'
import { generateRecommendation } from '@/lib/recommendations/recommendation-service'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const serviceId = searchParams.get('service')?.trim() ?? ''
    if (!serviceId) {
      return NextResponse.json(
        { error: 'SERVICE_REQUIRED', message: 'Please select a service first.' },
        { status: 400 }
      )
    }
    const recommendation = await generateRecommendation(serviceId)
    return NextResponse.json({ recommendation })
  } catch (err) {
    return handleApiError(err, 'recommendation')
  }
}
