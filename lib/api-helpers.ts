import { NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { DomainError } from './db'

export async function readJsonBody(request: Request): Promise<
  { ok: true; data: unknown } | { ok: false; response: NextResponse }
> {
  const contentType = request.headers.get('content-type') ?? ''
  if (!contentType.toLowerCase().includes('application/json')) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'INVALID_CONTENT_TYPE', message: 'Request body must be JSON.' },
        { status: 415 }
      ),
    }
  }
  try {
    const data = await request.json()
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'INVALID_JSON', message: 'Expected a JSON object.' },
          { status: 400 }
        ),
      }
    }
    return { ok: true, data }
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'INVALID_JSON', message: 'Malformed JSON body.' },
        { status: 400 }
      ),
    }
  }
}

export function handleApiError(err: unknown, context: string): NextResponse {
  if (err instanceof DomainError) {
    return NextResponse.json(
      { error: err.code, message: err.message },
      { status: err.status }
    )
  }
  if (err instanceof ZodError) {
    const first = err.issues[0]
    return NextResponse.json(
      {
        error: 'VALIDATION_ERROR',
        message: first?.message || 'Invalid request data.',
        fields: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
      { status: 400 }
    )
  }
  console.error(`[API:${context}]`, err instanceof Error ? err.message : 'Unexpected error')
  return NextResponse.json(
    { error: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
    { status: 500 }
  )
}
