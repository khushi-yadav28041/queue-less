import { NextResponse } from 'next/server'
import { z } from 'zod'
import { deleteOrDeactivateService, listAdminServicesWithStats } from '@/lib/admin-queue'
import { handleApiError, readJsonBody } from '@/lib/api-helpers'
import { getCurrentUser, requireRole } from '@/lib/auth'
import db from '@/lib/db'

export const dynamic = 'force-dynamic'

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const createServiceSchema = z.object({
  service_id: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(80)
    .regex(slugRegex, 'Service slug must use lowercase letters, numbers, and hyphens only.'),
  service_name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(500),
  category: z.string().trim().min(2).max(60),
  department: z.string().trim().min(2).max(120).default('Citizen Services'),
  required_documents: z.array(z.string().trim().min(1)).max(20).optional().default([]),
  keywords: z.string().trim().max(300).optional().default(''),
  average_service_time: z.number().int().min(1).max(240),
  popularity_level: z.enum(['HIGH', 'MEDIUM', 'LOW']).optional().default('MEDIUM'),
  average_daily_visitors: z.number().int().min(1).max(5000).optional().default(40),
  peak_hours: z.string().trim().min(3).max(40).optional().default('10:00-13:00'),
  demand_profile: z
    .enum(['PEAK_MORNING', 'PEAK_MIDDAY', 'STEADY', 'HIGH_VOLUME'])
    .optional()
    .default('STEADY'),
  is_active: z.boolean().optional().default(true),
})

const patchServiceSchema = z.object({
  service_id: z.string().trim().min(1),
  service_name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(5).max(500).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  department: z.string().trim().min(2).max(120).optional(),
  required_documents: z.array(z.string().trim().min(1)).max(20).optional(),
  keywords: z.string().trim().max(300).optional(),
  average_service_time: z.number().int().min(1).max(240).optional(),
  popularity_level: z.enum(['HIGH', 'MEDIUM', 'LOW']).optional(),
  average_daily_visitors: z.number().int().min(1).max(5000).optional(),
  peak_hours: z.string().trim().min(3).max(40).optional(),
  demand_profile: z.enum(['PEAK_MORNING', 'PEAK_MIDDAY', 'STEADY', 'HIGH_VOLUME']).optional(),
  is_active: z.boolean().optional(),
})

export async function GET() {
  try {
    const user = await getCurrentUser()
    requireRole(user, ['ADMIN', 'STAFF'])
    const services = await listAdminServicesWithStats()
    return NextResponse.json({ services })
  } catch (err) {
    return handleApiError(err, 'admin/services:GET')
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser()
    requireRole(user, ['ADMIN'])

    const parsedBody = await readJsonBody(request)
    if (!parsedBody.ok) return parsedBody.response

    const raw = parsedBody.data as Record<string, unknown>
    const input = createServiceSchema.parse({
      service_id: raw.service_id,
      service_name: raw.service_name,
      description: raw.description,
      category: raw.category,
      department: raw.department ?? 'Citizen Services',
      required_documents: raw.required_documents ?? [],
      keywords: raw.keywords ?? '',
      average_service_time: Number(raw.average_service_time),
      popularity_level: raw.popularity_level ?? 'MEDIUM',
      average_daily_visitors:
        raw.average_daily_visitors !== undefined ? Number(raw.average_daily_visitors) : 40,
      peak_hours: raw.peak_hours ?? '10:00-13:00',
      demand_profile: raw.demand_profile ?? 'STEADY',
      is_active: raw.is_active !== undefined ? Boolean(raw.is_active) : true,
    })

    const existing = await db.execute({
      sql: 'SELECT id FROM services WHERE service_id = ? LIMIT 1',
      args: [input.service_id],
    })
    if (existing.rows.length > 0) {
      return NextResponse.json(
        { error: 'SLUG_EXISTS', message: 'A service with this slug already exists.' },
        { status: 409 }
      )
    }

    const nowIso = new Date().toISOString()
    await db.execute({
      sql: `INSERT INTO services (
              service_id, service_name, description, category, department,
              required_documents, keywords, average_service_time, popularity_level,
              average_daily_visitors, peak_hours, demand_profile, is_active,
              created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        input.service_id,
        input.service_name,
        input.description,
        input.category,
        input.department,
        JSON.stringify(input.required_documents),
        input.keywords,
        input.average_service_time,
        input.popularity_level,
        input.average_daily_visitors,
        input.peak_hours,
        input.demand_profile,
        input.is_active ? 1 : 0,
        nowIso,
        nowIso,
      ],
    })

    await db.execute({
      sql: `INSERT INTO counters (counter_number, service_id, status, created_at, updated_at)
            VALUES ('Counter 01', ?, 'AVAILABLE', ?, ?)`,
      args: [input.service_id, nowIso, nowIso],
    })

    await db.execute({
      sql: `INSERT INTO audit_log (user_id, action, entity_type, entity_id, created_at)
            VALUES (?, 'SERVICE_CREATE', 'service', ?, ?)`,
      args: [user.id, input.service_id, nowIso],
    })

    const services = await listAdminServicesWithStats()
    return NextResponse.json({ ok: true, service_id: input.service_id, services }, { status: 201 })
  } catch (err) {
    return handleApiError(err, 'admin/services:POST')
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser()
    requireRole(user, ['ADMIN'])

    const parsedBody = await readJsonBody(request)
    if (!parsedBody.ok) return parsedBody.response

    const raw = parsedBody.data as Record<string, unknown>
    const input = patchServiceSchema.parse({
      service_id: raw.service_id,
      service_name: raw.service_name,
      description: raw.description,
      category: raw.category,
      department: raw.department,
      required_documents: raw.required_documents,
      keywords: raw.keywords,
      average_service_time:
        raw.average_service_time !== undefined ? Number(raw.average_service_time) : undefined,
      popularity_level: raw.popularity_level,
      average_daily_visitors:
        raw.average_daily_visitors !== undefined ? Number(raw.average_daily_visitors) : undefined,
      peak_hours: raw.peak_hours,
      demand_profile: raw.demand_profile,
      is_active: raw.is_active !== undefined ? Boolean(raw.is_active) : undefined,
    })

    const sets: string[] = []
    const args: (string | number)[] = []

    if (input.service_name !== undefined) {
      sets.push('service_name = ?')
      args.push(input.service_name)
    }
    if (input.description !== undefined) {
      sets.push('description = ?')
      args.push(input.description)
    }
    if (input.category !== undefined) {
      sets.push('category = ?')
      args.push(input.category)
    }
    if (input.department !== undefined) {
      sets.push('department = ?')
      args.push(input.department)
    }
    if (input.required_documents !== undefined) {
      sets.push('required_documents = ?')
      args.push(JSON.stringify(input.required_documents))
    }
    if (input.keywords !== undefined) {
      sets.push('keywords = ?')
      args.push(input.keywords)
    }
    if (input.average_service_time !== undefined) {
      sets.push('average_service_time = ?')
      args.push(input.average_service_time)
    }
    if (input.popularity_level !== undefined) {
      sets.push('popularity_level = ?')
      args.push(input.popularity_level)
    }
    if (input.average_daily_visitors !== undefined) {
      sets.push('average_daily_visitors = ?')
      args.push(input.average_daily_visitors)
    }
    if (input.peak_hours !== undefined) {
      sets.push('peak_hours = ?')
      args.push(input.peak_hours)
    }
    if (input.demand_profile !== undefined) {
      sets.push('demand_profile = ?')
      args.push(input.demand_profile)
    }
    if (input.is_active !== undefined) {
      sets.push('is_active = ?')
      args.push(input.is_active ? 1 : 0)
    }

    if (sets.length === 0) {
      return NextResponse.json(
        { error: 'NO_CHANGES', message: 'Provide at least one field to update.' },
        { status: 400 }
      )
    }

    const nowIso = new Date().toISOString()
    sets.push('updated_at = ?')
    args.push(nowIso, input.service_id)

    const updateRes = await db.execute({
      sql: `UPDATE services SET ${sets.join(', ')} WHERE service_id = ?`,
      args,
    })
    if (updateRes.rowsAffected === 0) {
      return NextResponse.json(
        { error: 'SERVICE_NOT_FOUND', message: 'Service not found.' },
        { status: 404 }
      )
    }

    await db.execute({
      sql: `INSERT INTO audit_log (user_id, action, entity_type, entity_id, created_at)
            VALUES (?, 'SERVICE_UPDATE', 'service', ?, ?)`,
      args: [user.id, input.service_id, nowIso],
    })

    const services = await listAdminServicesWithStats()
    return NextResponse.json({ ok: true, services })
  } catch (err) {
    return handleApiError(err, 'admin/services:PATCH')
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getCurrentUser()
    requireRole(user, ['ADMIN'])

    const parsedBody = await readJsonBody(request)
    if (!parsedBody.ok) return parsedBody.response

    const raw = parsedBody.data as Record<string, unknown>
    const input = createServiceSchema.parse({
      service_id: raw.service_id,
      service_name: raw.service_name,
      description: raw.description,
      category: raw.category,
      department: raw.department ?? 'Citizen Services',
      required_documents: raw.required_documents ?? [],
      keywords: raw.keywords ?? '',
      average_service_time: Number(raw.average_service_time),
      popularity_level: raw.popularity_level ?? 'MEDIUM',
      average_daily_visitors:
        raw.average_daily_visitors !== undefined ? Number(raw.average_daily_visitors) : 40,
      peak_hours: raw.peak_hours ?? '10:00-13:00',
      demand_profile: raw.demand_profile ?? 'STEADY',
      is_active: raw.is_active !== undefined ? Boolean(raw.is_active) : true,
    })

    const nowIso = new Date().toISOString()
    const updateRes = await db.execute({
      sql: `UPDATE services
            SET service_name = ?, description = ?, category = ?, department = ?,
                required_documents = ?, keywords = ?, average_service_time = ?,
                popularity_level = ?, average_daily_visitors = ?, peak_hours = ?,
                demand_profile = ?, is_active = ?, updated_at = ?
            WHERE service_id = ?`,
      args: [
        input.service_name,
        input.description,
        input.category,
        input.department,
        JSON.stringify(input.required_documents),
        input.keywords,
        input.average_service_time,
        input.popularity_level,
        input.average_daily_visitors,
        input.peak_hours,
        input.demand_profile,
        input.is_active ? 1 : 0,
        nowIso,
        input.service_id,
      ],
    })
    if (updateRes.rowsAffected === 0) {
      return NextResponse.json(
        { error: 'SERVICE_NOT_FOUND', message: 'Service not found.' },
        { status: 404 }
      )
    }

    await db.execute({
      sql: `INSERT INTO audit_log (user_id, action, entity_type, entity_id, created_at)
            VALUES (?, 'SERVICE_REPLACE', 'service', ?, ?)`,
      args: [user.id, input.service_id, nowIso],
    })

    const services = await listAdminServicesWithStats()
    return NextResponse.json({ ok: true, services })
  } catch (err) {
    return handleApiError(err, 'admin/services:PUT')
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser()
    requireRole(user, ['ADMIN'])

    const { searchParams } = new URL(request.url)
    let serviceId = searchParams.get('service')?.trim() ?? ''

    if (!serviceId) {
      const parsedBody = await readJsonBody(request)
      if (!parsedBody.ok) return parsedBody.response
      const raw = parsedBody.data as Record<string, unknown>
      serviceId = typeof raw.service_id === 'string' ? raw.service_id.trim() : ''
    }

    if (!serviceId) {
      return NextResponse.json(
        { error: 'SERVICE_REQUIRED', message: 'service_id is required.' },
        { status: 400 }
      )
    }

    const res = await deleteOrDeactivateService(user.id, serviceId)
    const services = await listAdminServicesWithStats()
    return NextResponse.json({ ...res, services })
  } catch (err) {
    return handleApiError(err, 'admin/services:DELETE')
  }
}
