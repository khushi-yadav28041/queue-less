import { NextResponse } from 'next/server'
import { z } from 'zod'
import {
  attachSessionCookie,
  clearSessionCookie,
  hashPassword,
  verifyPassword,
} from '@/lib/auth'
import { handleApiError, readJsonBody } from '@/lib/api-helpers'
import db, { type UserRole } from '@/lib/db'

export const dynamic = 'force-dynamic'

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .regex(/[A-Za-z]/, 'Password must include at least one letter.')
  .regex(/[0-9]/, 'Password must include at least one number.')

const registerSchema = z.object({
  mode: z.literal('register'),
  name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(160),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || /^\d{10}$/.test(v), {
      message: 'Mobile number must be exactly 10 digits.',
    }),
  password: passwordSchema,
  remember: z.boolean().optional().default(true),
})

const loginSchema = z.object({
  mode: z.literal('login'),
  identifier: z.string().trim().optional(),
  email: z.string().trim().optional(),
  password: z.string().min(1, 'Password is required.'),
  remember: z.boolean().optional().default(true),
  portal: z.enum(['citizen', 'admin']).optional().default('citizen'),
})

export async function POST(request: Request) {
  try {
    const parsedBody = await readJsonBody(request)
    if (!parsedBody.ok) return parsedBody.response

    const raw = parsedBody.data as Record<string, unknown>
    const mode = raw.mode

    if (mode === 'register') {
      const data = registerSchema.parse({
        mode: 'register',
        name: raw.name,
        email: raw.email,
        phone: typeof raw.phone === 'string' ? raw.phone : '',
        password: raw.password,
        remember: typeof raw.remember === 'boolean' ? raw.remember : true,
      })

      const existing = await db.execute({
        sql: 'SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1',
        args: [data.email],
      })
      if (existing.rows.length > 0) {
        return NextResponse.json(
          { error: 'EMAIL_EXISTS', message: 'An account with this email already exists.' },
          { status: 409 }
        )
      }

      const passwordHash = await hashPassword(data.password)
      const nowIso = new Date().toISOString()
      const insertRes = await db.execute({
        sql: `INSERT INTO users (name, email, phone, password_hash, role, created_at, updated_at)
              VALUES (?, ?, ?, ?, 'CITIZEN', ?, ?)`,
        args: [data.name, data.email, data.phone, passwordHash, nowIso, nowIso],
      })
      const userId = Number(insertRes.lastInsertRowid)
      const user = {
        id: userId,
        name: data.name,
        email: data.email,
        phone: data.phone,
        role: 'CITIZEN' as UserRole,
        created_at: nowIso,
      }
      const res = NextResponse.json({ user }, { status: 201 })
      attachSessionCookie(res, userId, 'CITIZEN', data.remember)
      return res
    }

    if (mode === 'login') {
      const data = loginSchema.parse({
        mode: 'login',
        identifier: typeof raw.identifier === 'string' ? raw.identifier : undefined,
        email: typeof raw.email === 'string' ? raw.email : undefined,
        password: raw.password,
        remember: typeof raw.remember === 'boolean' ? raw.remember : true,
        portal: raw.portal === 'admin' ? 'admin' : 'citizen',
      })

      const identifier = (data.identifier || data.email || '').trim().toLowerCase()
      if (!identifier) {
        return NextResponse.json(
          { error: 'INVALID_CREDENTIALS', message: 'Please enter your email or mobile number.' },
          { status: 400 }
        )
      }

      const userRes = await db.execute({
        sql: `SELECT id, name, email, phone, password_hash, role, created_at
              FROM users
              WHERE LOWER(email) = ? OR phone = ?
              LIMIT 1`,
        args: [identifier, identifier],
      })
      const row = userRes.rows[0]
      if (!row) {
        return NextResponse.json(
          { error: 'INVALID_CREDENTIALS', message: 'Invalid email, mobile number, or password.' },
          { status: 401 }
        )
      }

      const valid = await verifyPassword(data.password, String(row.password_hash))
      if (!valid) {
        return NextResponse.json(
          { error: 'INVALID_CREDENTIALS', message: 'Invalid email, mobile number, or password.' },
          { status: 401 }
        )
      }

      const role = String(row.role) as UserRole
      if (data.portal === 'citizen' && role !== 'CITIZEN') {
        return NextResponse.json(
          {
            error: 'WRONG_PORTAL',
            message: 'Staff and admin accounts must sign in through the Admin Portal.',
          },
          { status: 403 }
        )
      }
      if (data.portal === 'admin' && role === 'CITIZEN') {
        return NextResponse.json(
          {
            error: 'NOT_STAFF',
            message: 'This account does not have workspace access.',
          },
          { status: 403 }
        )
      }

      const user = {
        id: Number(row.id),
        name: String(row.name),
        email: String(row.email),
        phone: row.phone ? String(row.phone) : null,
        role,
        created_at: String(row.created_at),
      }
      const res = NextResponse.json({ user })
      attachSessionCookie(res, user.id, role, data.remember)
      return res
    }

    return NextResponse.json(
      { error: 'INVALID_MODE', message: 'Unsupported authentication mode.' },
      { status: 400 }
    )
  } catch (err) {
    return handleApiError(err, 'auth')
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true })
  clearSessionCookie(res)
  return res
}
