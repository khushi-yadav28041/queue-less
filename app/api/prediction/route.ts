import { NextResponse } from 'next/server'
import { handleApiError } from '@/lib/api-helpers'
import { createPrediction } from '@/lib/db'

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
    const prediction = await createPrediction(serviceId)
    return NextResponse.json({ prediction })
  } catch (err) {
    return handleApiError(err, 'prediction')
  }
}
